"""Telemedicine module — WebRTC video rooms + in-session chat + file sharing.

Architecture:
- A "telemed_session" doc is created by patient or doctor (id, patient_id, doctor_user_id_or_name,
  scheduled_at, status, room_token, created_at, started_at, ended_at).
- WebRTC signaling happens via WebSocket at /api/telemed/ws/{session_id}?token=...
- Chat messages are persisted in telemed_chat and also broadcast through the same WebSocket.
"""
import json
import asyncio
from datetime import datetime, timezone
from typing import Dict, List, Optional, Literal
from fastapi import APIRouter, Depends, HTTPException, WebSocket, WebSocketDisconnect, Query
from pydantic import BaseModel, Field
import jwt
import secrets

from core import (
    db, get_current_user, audit, notify, now_iso, new_id, JWT_SECRET, JWT_ALGO, logger,
)

router = APIRouter(prefix="/telemed", tags=["telemedicine"])


# ---------- schemas ----------
class CreateSessionIn(BaseModel):
    appointment_id: Optional[str] = None
    doctor_user_id: Optional[str] = None
    doctor_name: Optional[str] = None
    title: str = "Video consultation"
    scheduled_at: Optional[str] = None  # ISO


class ChatMessageIn(BaseModel):
    text: str = Field(min_length=1, max_length=2000)


# ---------- helpers ----------
def _is_participant(user: dict, session: dict) -> bool:
    return user["user_id"] in (session.get("patient_id"), session.get("doctor_user_id"))


# ---------- session CRUD ----------
@router.post("/sessions")
async def create_session(body: CreateSessionIn, user: dict = Depends(get_current_user)):
    role = user.get("role")
    sid = f"tm_{new_id()}"
    room_token = secrets.token_urlsafe(24)
    patient_id = user["user_id"] if role in ("patient", "family_member") else None
    doctor_user_id = user["user_id"] if role == "doctor" else body.doctor_user_id

    doc = {
        "id": sid,
        "title": body.title,
        "patient_id": patient_id,
        "patient_name": user["name"] if patient_id else None,
        "doctor_user_id": doctor_user_id,
        "doctor_name": body.doctor_name or (user["name"] if role == "doctor" else None),
        "appointment_id": body.appointment_id,
        "scheduled_at": body.scheduled_at or now_iso(),
        "status": "scheduled",   # scheduled | live | ended
        "room_token": room_token,
        "created_by": user["user_id"],
        "created_at": now_iso(),
        "started_at": None,
        "ended_at": None,
        "duration_seconds": 0,
    }
    await db.telemed_sessions.insert_one(doc)
    await audit(user["user_id"], "telemed.create", sid)
    if doctor_user_id and doctor_user_id != user["user_id"]:
        await notify(doctor_user_id, "Telemedicine session scheduled",
                     f"{user['name']} scheduled a video consult.",
                     kind="info", link="/telemedicine")
    return _serialize_session(doc)


def _serialize_session(s: dict) -> dict:
    return {k: v for k, v in s.items() if k not in ("_id", "room_token")}


@router.get("/sessions")
async def list_sessions(user: dict = Depends(get_current_user)):
    q = {"$or": [{"patient_id": user["user_id"]}, {"doctor_user_id": user["user_id"]}]}
    out = await db.telemed_sessions.find(q, {"_id": 0, "room_token": 0}).sort("scheduled_at", -1).to_list(100)
    return out


@router.get("/sessions/{sid}")
async def get_session(sid: str, user: dict = Depends(get_current_user)):
    s = await db.telemed_sessions.find_one({"id": sid}, {"_id": 0})
    if not s or not _is_participant(user, s):
        raise HTTPException(404, "Not found")
    # Issue a short-lived WS token for this user+session
    ws_token = jwt.encode(
        {"sid": sid, "uid": user["user_id"], "name": user["name"],
         "role": user.get("role"), "exp": datetime.now(timezone.utc).timestamp() + 3600},
        JWT_SECRET, algorithm=JWT_ALGO,
    )
    out = _serialize_session(s)
    out["ws_token"] = ws_token
    return out


@router.post("/sessions/{sid}/end")
async def end_session(sid: str, user: dict = Depends(get_current_user)):
    s = await db.telemed_sessions.find_one({"id": sid}, {"_id": 0})
    if not s or not _is_participant(user, s):
        raise HTTPException(404, "Not found")
    if s["status"] != "ended":
        started = s.get("started_at")
        duration = 0
        if started:
            try:
                started_dt = datetime.fromisoformat(started.replace("Z", "+00:00"))
                duration = int((datetime.now(timezone.utc) - started_dt).total_seconds())
            except Exception:
                duration = 0
        await db.telemed_sessions.update_one(
            {"id": sid},
            {"$set": {"status": "ended", "ended_at": now_iso(), "duration_seconds": duration}},
        )
        await audit(user["user_id"], "telemed.end", sid, {"duration": duration})
    return {"ok": True}


@router.get("/sessions/{sid}/chat")
async def get_chat(sid: str, user: dict = Depends(get_current_user)):
    s = await db.telemed_sessions.find_one({"id": sid}, {"_id": 0})
    if not s or not _is_participant(user, s):
        raise HTTPException(404, "Not found")
    msgs = await db.telemed_chat.find({"session_id": sid}, {"_id": 0}).sort("at", 1).to_list(500)
    return msgs


# ---------- WebSocket signaling + chat relay ----------
class _Hub:
    """In-process room registry. Per-session map of {user_id -> [WebSocket]}."""
    def __init__(self):
        self.rooms: Dict[str, Dict[str, List[WebSocket]]] = {}
        self.lock = asyncio.Lock()

    async def add(self, sid: str, uid: str, ws: WebSocket):
        async with self.lock:
            self.rooms.setdefault(sid, {}).setdefault(uid, []).append(ws)

    async def remove(self, sid: str, uid: str, ws: WebSocket):
        async with self.lock:
            try:
                self.rooms.get(sid, {}).get(uid, []).remove(ws)
                if not self.rooms.get(sid, {}).get(uid):
                    self.rooms[sid].pop(uid, None)
                if not self.rooms.get(sid):
                    self.rooms.pop(sid, None)
            except (ValueError, KeyError):
                pass

    def peers(self, sid: str, exclude_uid: Optional[str] = None) -> List[WebSocket]:
        out = []
        for uid, conns in self.rooms.get(sid, {}).items():
            if exclude_uid and uid == exclude_uid:
                continue
            out.extend(conns)
        return out

    def participant_ids(self, sid: str) -> List[str]:
        return list(self.rooms.get(sid, {}).keys())


hub = _Hub()


@router.websocket("/ws/{sid}")
async def telemed_ws(ws: WebSocket, sid: str, token: str = Query(...)):
    """WebRTC signaling + chat. The client uses a JWT issued by GET /sessions/{sid}."""
    try:
        payload = jwt.decode(token, JWT_SECRET, algorithms=[JWT_ALGO])
    except jwt.PyJWTError:
        await ws.close(code=4401)
        return
    if payload.get("sid") != sid:
        await ws.close(code=4403)
        return
    uid = payload["uid"]
    uname = payload.get("name") or "User"
    urole = payload.get("role") or "patient"

    session = await db.telemed_sessions.find_one({"id": sid}, {"_id": 0})
    if not session:
        await ws.close(code=4404)
        return
    if uid not in (session.get("patient_id"), session.get("doctor_user_id")):
        # Allow ad-hoc joining for doctors not yet assigned (booked via doctor portal)
        if urole == "doctor" and not session.get("doctor_user_id"):
            await db.telemed_sessions.update_one(
                {"id": sid}, {"$set": {"doctor_user_id": uid, "doctor_name": uname}}
            )
        else:
            await ws.close(code=4403)
            return

    await ws.accept()
    await hub.add(sid, uid, ws)

    # mark live on first join
    if session["status"] == "scheduled":
        await db.telemed_sessions.update_one(
            {"id": sid}, {"$set": {"status": "live", "started_at": now_iso()}}
        )

    # Announce peers
    others = hub.participant_ids(sid)
    await ws.send_json({"type": "joined", "self": {"uid": uid, "name": uname, "role": urole},
                        "peers": [p for p in others if p != uid]})
    for peer in hub.peers(sid, exclude_uid=uid):
        try:
            await peer.send_json({"type": "peer-joined", "uid": uid, "name": uname, "role": urole})
        except Exception:
            pass

    try:
        while True:
            raw = await ws.receive_text()
            try:
                msg = json.loads(raw)
            except Exception:
                continue
            mtype = msg.get("type")

            if mtype in ("offer", "answer", "ice", "renegotiate"):
                # WebRTC signal; relay to peers
                msg["from"] = uid
                msg["from_name"] = uname
                for peer in hub.peers(sid, exclude_uid=uid):
                    try:
                        await peer.send_json(msg)
                    except Exception:
                        pass

            elif mtype == "chat":
                text = (msg.get("text") or "").strip()[:2000]
                if not text:
                    continue
                doc = {
                    "id": new_id(), "session_id": sid, "user_id": uid,
                    "name": uname, "role": urole, "kind": "text", "text": text,
                    "at": now_iso(),
                }
                await db.telemed_chat.insert_one(doc)
                doc.pop("_id", None)
                broadcast = {"type": "chat", **doc}
                # send to everyone including self for confirmation
                for peer in hub.peers(sid):
                    try:
                        await peer.send_json(broadcast)
                    except Exception:
                        pass

            elif mtype == "file":
                # File "share": just records a file_id reference in chat. Files themselves
                # are uploaded via the existing /api/files/upload endpoint.
                doc = {
                    "id": new_id(), "session_id": sid, "user_id": uid,
                    "name": uname, "role": urole, "kind": "file",
                    "file_id": msg.get("file_id"),
                    "filename": (msg.get("filename") or "file")[:240],
                    "content_type": msg.get("content_type"),
                    "size": msg.get("size"),
                    "at": now_iso(),
                }
                await db.telemed_chat.insert_one(doc)
                doc.pop("_id", None)
                broadcast = {"type": "chat", **doc}
                for peer in hub.peers(sid):
                    try:
                        await peer.send_json(broadcast)
                    except Exception:
                        pass

            elif mtype == "leave":
                break

    except WebSocketDisconnect:
        pass
    except Exception as e:
        logger.warning(f"telemed ws error: {e}")
    finally:
        await hub.remove(sid, uid, ws)
        for peer in hub.peers(sid, exclude_uid=uid):
            try:
                await peer.send_json({"type": "peer-left", "uid": uid, "name": uname})
            except Exception:
                pass
        # If room empty, mark session ended
        if not hub.participant_ids(sid):
            s = await db.telemed_sessions.find_one({"id": sid}, {"_id": 0})
            if s and s["status"] == "live":
                started = s.get("started_at")
                duration = 0
                if started:
                    try:
                        started_dt = datetime.fromisoformat(started.replace("Z", "+00:00"))
                        duration = int((datetime.now(timezone.utc) - started_dt).total_seconds())
                    except Exception:
                        duration = 0
                await db.telemed_sessions.update_one(
                    {"id": sid},
                    {"$set": {"status": "ended", "ended_at": now_iso(), "duration_seconds": duration}},
                )
