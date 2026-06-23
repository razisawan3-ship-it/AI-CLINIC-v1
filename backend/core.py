"""Core utilities: DB, settings, security, RBAC, AI provider factory, storage."""
import os
import uuid
import jwt
import bcrypt
import logging
import requests
from datetime import datetime, timezone, timedelta
from pathlib import Path
from typing import Optional, List
from dotenv import load_dotenv
from fastapi import HTTPException, Header, Cookie, Depends, Query
from motor.motor_asyncio import AsyncIOMotorClient
from emergentintegrations.llm.chat import LlmChat, UserMessage, FileContentWithMimeType, ImageContent

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / ".env")

logger = logging.getLogger("aiclinic")

# ---------- Database ----------
MONGO_URL = os.environ["MONGO_URL"]
DB_NAME = os.environ["DB_NAME"]
client = AsyncIOMotorClient(MONGO_URL)
db = client[DB_NAME]


# ---------- Constants ----------
ROLES = ["super_admin", "admin", "doctor", "clinic", "patient", "family_member", "support_agent"]
JWT_SECRET = os.environ.get("JWT_SECRET", "change-me")
JWT_ALGO = "HS256"
JWT_EXPIRY_DAYS = 7
EMERGENT_LLM_KEY = os.environ.get("EMERGENT_LLM_KEY", "")
APP_NAME = os.environ.get("APP_NAME", "ai-clinic")
STORAGE_URL = "https://integrations.emergentagent.com/objstore/api/v1/storage"

# ---------- Security ----------
def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode(), bcrypt.gensalt()).decode()


def verify_password(password: str, hashed: str) -> bool:
    try:
        return bcrypt.checkpw(password.encode(), hashed.encode())
    except Exception:
        return False


def create_jwt(user_id: str, role: str, email: str) -> str:
    payload = {
        "sub": user_id,
        "role": role,
        "email": email,
        "iat": datetime.now(timezone.utc),
        "exp": datetime.now(timezone.utc) + timedelta(days=JWT_EXPIRY_DAYS),
    }
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALGO)


def decode_jwt(token: str) -> dict:
    try:
        return jwt.decode(token, JWT_SECRET, algorithms=[JWT_ALGO])
    except jwt.ExpiredSignatureError:
        raise HTTPException(401, "Token expired")
    except jwt.PyJWTError:
        raise HTTPException(401, "Invalid token")


async def get_current_user(
    authorization: Optional[str] = Header(None),
    session_token: Optional[str] = Cookie(None),
) -> dict:
    """Resolve user from Bearer JWT, session cookie, or Bearer session token."""
    bearer_token = None
    if authorization and authorization.lower().startswith("bearer "):
        bearer_token = authorization.split(" ", 1)[1].strip()

    # Try JWT first
    if bearer_token:
        try:
            payload = jwt.decode(bearer_token, JWT_SECRET, algorithms=[JWT_ALGO])
            user = await db.users.find_one({"user_id": payload["sub"]}, {"_id": 0})
            if user:
                return user
        except jwt.PyJWTError:
            pass  # not a jwt, try session

    # Try session token (cookie or bearer)
    token = session_token or bearer_token
    if token:
        sess = await db.user_sessions.find_one({"session_token": token}, {"_id": 0})
        if sess:
            expires_at = sess.get("expires_at")
            if isinstance(expires_at, str):
                expires_at = datetime.fromisoformat(expires_at)
            if expires_at and expires_at.tzinfo is None:
                expires_at = expires_at.replace(tzinfo=timezone.utc)
            if expires_at and expires_at >= datetime.now(timezone.utc):
                user = await db.users.find_one({"user_id": sess["user_id"]}, {"_id": 0})
                if user:
                    return user

    raise HTTPException(401, "Not authenticated")


def require_roles(*roles):
    """RBAC dependency factory."""
    async def _dep(user: dict = Depends(get_current_user)):
        if user.get("role") not in roles:
            raise HTTPException(403, f"Forbidden — requires role in {list(roles)}")
        return user
    return _dep


# ---------- Audit Log ----------
async def audit(user_id: str, action: str, target: str = "", meta: Optional[dict] = None):
    await db.audit_logs.insert_one({
        "id": str(uuid.uuid4()),
        "user_id": user_id,
        "action": action,
        "target": target,
        "meta": meta or {},
        "created_at": datetime.now(timezone.utc).isoformat(),
    })


# ---------- Notifications ----------
async def notify(user_id: str, title: str, body: str, kind: str = "info", link: Optional[str] = None):
    await db.notifications.insert_one({
        "id": str(uuid.uuid4()),
        "user_id": user_id,
        "title": title,
        "body": body,
        "kind": kind,
        "link": link,
        "read": False,
        "created_at": datetime.now(timezone.utc).isoformat(),
    })


# ---------- Object Storage ----------
_storage_key: Optional[str] = None


def init_storage() -> str:
    global _storage_key
    if _storage_key:
        return _storage_key
    if not EMERGENT_LLM_KEY:
        raise RuntimeError("EMERGENT_LLM_KEY not configured")
    resp = requests.post(f"{STORAGE_URL}/init", json={"emergent_key": EMERGENT_LLM_KEY}, timeout=30)
    resp.raise_for_status()
    _storage_key = resp.json()["storage_key"]
    logger.info("Object storage initialized")
    return _storage_key


def put_object(path: str, data: bytes, content_type: str) -> dict:
    key = init_storage()
    resp = requests.put(
        f"{STORAGE_URL}/objects/{path}",
        headers={"X-Storage-Key": key, "Content-Type": content_type},
        data=data,
        timeout=120,
    )
    resp.raise_for_status()
    return resp.json()


def get_object(path: str):
    key = init_storage()
    resp = requests.get(
        f"{STORAGE_URL}/objects/{path}",
        headers={"X-Storage-Key": key},
        timeout=60,
    )
    resp.raise_for_status()
    return resp.content, resp.headers.get("Content-Type", "application/octet-stream")


# ---------- AI Provider Factory ----------
class AIProvider:
    """Wraps Gemini (primary) + Claude (fallback)."""

    @staticmethod
    def chat(session_id: str, system_message: str, prefer: str = "gemini") -> LlmChat:
        c = LlmChat(api_key=EMERGENT_LLM_KEY, session_id=session_id, system_message=system_message)
        if prefer == "claude":
            return c.with_model("anthropic", "claude-sonnet-4-6")
        return c.with_model("gemini", "gemini-3.1-pro-preview")

    @staticmethod
    async def reason(session_id: str, system: str, user_text: str,
                     files: Optional[List[FileContentWithMimeType]] = None,
                     images: Optional[List[ImageContent]] = None,
                     prefer: str = "gemini") -> str:
        """Non-streaming reasoning helper. Falls back to Claude if primary fails."""
        attachments = (files or []) + (images or [])
        msg = UserMessage(text=user_text, file_contents=attachments if attachments else None)
        try:
            chat = AIProvider.chat(session_id, system, prefer)
            return await chat.send_message(msg)
        except Exception as e:
            logger.warning(f"Primary AI ({prefer}) failed: {e}; falling back to Claude")
            try:
                chat = AIProvider.chat(session_id + ":fb", system, "claude")
                return await chat.send_message(msg)
            except Exception as e2:
                logger.error(f"Fallback AI failed: {e2}")
                raise HTTPException(503, "AI service temporarily unavailable")


# ---------- Helpers ----------
def now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def new_id(prefix: str = "") -> str:
    return f"{prefix}{uuid.uuid4().hex[:16]}" if prefix else uuid.uuid4().hex


def serialize(doc: dict) -> dict:
    if not doc:
        return doc
    doc.pop("_id", None)
    return doc
