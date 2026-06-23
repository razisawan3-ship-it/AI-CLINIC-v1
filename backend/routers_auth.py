"""Auth router: register/login (JWT email+password) + Emergent Google OAuth."""
import os
import requests
from datetime import datetime, timezone, timedelta
from fastapi import APIRouter, HTTPException, Depends, Response, Cookie
from core import db, hash_password, verify_password, create_jwt, get_current_user, audit, now_iso, new_id
from models import RegisterIn, LoginIn, UserOut, UpdateProfileIn, GoogleSessionIn

router = APIRouter(prefix="/auth", tags=["auth"])
EMERGENT_AUTH_URL = "https://demobackend.emergentagent.com/auth/v1/env/oauth/session-data"


def _user_to_out(u: dict) -> dict:
    return {
        "user_id": u["user_id"],
        "email": u["email"],
        "name": u["name"],
        "role": u["role"],
        "picture": u.get("picture"),
        "phone": u.get("phone"),
        "dob": u.get("dob"),
        "gender": u.get("gender"),
        "country": u.get("country"),
        "bio": u.get("bio"),
        "created_at": u.get("created_at"),
        "plan": u.get("plan", "free"),
    }


@router.post("/register")
async def register(body: RegisterIn):
    existing = await db.users.find_one({"email": body.email.lower()}, {"_id": 0})
    if existing:
        raise HTTPException(409, "Email already registered")
    if body.role in ("super_admin", "admin", "support_agent"):
        raise HTTPException(403, "Cannot self-register as administrative role")
    user = {
        "user_id": f"user_{new_id()}",
        "email": body.email.lower(),
        "name": body.name,
        "role": body.role,
        "password_hash": hash_password(body.password),
        "picture": None,
        "plan": "free",
        "created_at": now_iso(),
        "active": True,
    }
    await db.users.insert_one(user)
    await audit(user["user_id"], "user.register", user["user_id"])
    token = create_jwt(user["user_id"], user["role"], user["email"])
    return {"access_token": token, "user": _user_to_out(user)}


@router.post("/login")
async def login(body: LoginIn):
    user = await db.users.find_one({"email": body.email.lower()}, {"_id": 0})
    if not user or not user.get("password_hash") or not verify_password(body.password, user["password_hash"]):
        raise HTTPException(401, "Invalid email or password")
    if not user.get("active", True):
        raise HTTPException(403, "Account disabled")
    token = create_jwt(user["user_id"], user["role"], user["email"])
    await audit(user["user_id"], "user.login")
    return {"access_token": token, "user": _user_to_out(user)}


@router.get("/me")
async def me(user: dict = Depends(get_current_user)):
    return _user_to_out(user)


@router.patch("/me")
async def update_me(body: UpdateProfileIn, user: dict = Depends(get_current_user)):
    update = {k: v for k, v in body.model_dump().items() if v is not None}
    if not update:
        return _user_to_out(user)
    await db.users.update_one({"user_id": user["user_id"]}, {"$set": update})
    updated = await db.users.find_one({"user_id": user["user_id"]}, {"_id": 0})
    return _user_to_out(updated)


# ---------- Emergent Google OAuth ----------
# REMINDER: DO NOT HARDCODE THE URL, OR ADD ANY FALLBACKS OR REDIRECT URLS, THIS BREAKS THE AUTH
@router.post("/google/session")
async def google_session(body: GoogleSessionIn, response: Response):
    """Exchange Emergent session_id for an internal session + cookie."""
    try:
        r = requests.get(EMERGENT_AUTH_URL, headers={"X-Session-ID": body.session_id}, timeout=15)
        r.raise_for_status()
        data = r.json()
    except Exception:
        raise HTTPException(401, "Invalid session")

    email = (data.get("email") or "").lower()
    if not email:
        raise HTTPException(400, "No email in OAuth response")

    user = await db.users.find_one({"email": email}, {"_id": 0})
    if not user:
        user = {
            "user_id": f"user_{new_id()}",
            "email": email,
            "name": data.get("name") or email.split("@")[0],
            "role": "patient",
            "picture": data.get("picture"),
            "password_hash": None,
            "plan": "free",
            "created_at": now_iso(),
            "active": True,
            "oauth_provider": "google",
        }
        await db.users.insert_one(user)
        await audit(user["user_id"], "user.oauth.register")
    else:
        # update picture/name
        await db.users.update_one(
            {"user_id": user["user_id"]},
            {"$set": {"picture": data.get("picture") or user.get("picture"),
                      "name": data.get("name") or user.get("name")}},
        )
        await audit(user["user_id"], "user.oauth.login")

    session_token = data["session_token"]
    await db.user_sessions.insert_one({
        "user_id": user["user_id"],
        "session_token": session_token,
        "expires_at": (datetime.now(timezone.utc) + timedelta(days=7)).isoformat(),
        "created_at": now_iso(),
    })
    response.set_cookie(
        key="session_token",
        value=session_token,
        max_age=7 * 24 * 60 * 60,
        httponly=True,
        secure=True,
        samesite="none",
        path="/",
    )
    fresh = await db.users.find_one({"user_id": user["user_id"]}, {"_id": 0})
    return {"user": _user_to_out(fresh), "session_token": session_token}


@router.post("/logout")
async def logout(response: Response, session_token: str = Cookie(None), user: dict = Depends(get_current_user)):
    if session_token:
        await db.user_sessions.delete_one({"session_token": session_token})
    response.delete_cookie("session_token", path="/")
    await audit(user["user_id"], "user.logout")
    return {"ok": True}
