"""Seed initial accounts on app startup. Idempotent."""
import asyncio
from core import db, hash_password, now_iso, new_id, logger


SEED_USERS = [
    {"email": "admin@clinic.com", "password": "password", "name": "Super Admin", "role": "super_admin"},
    {"email": "patient@clinic.com", "password": "password", "name": "Demo Patient", "role": "patient"},
    {"email": "doctor@clinic.com", "password": "password", "name": "Dr. Lena Park", "role": "doctor"},
    {"email": "clinic@clinic.com", "password": "password", "name": "Northgate Clinic Manager", "role": "clinic"},
]


async def seed_accounts():
    for u in SEED_USERS:
        existing = await db.users.find_one({"email": u["email"]}, {"_id": 0})
        if existing:
            continue
        doc = {
            "user_id": f"user_{new_id()}",
            "email": u["email"],
            "name": u["name"],
            "role": u["role"],
            "password_hash": hash_password(u["password"]),
            "picture": None,
            "plan": "premium" if u["role"] != "patient" else "free",
            "created_at": now_iso(),
            "active": True,
        }
        await db.users.insert_one(doc)
        logger.info(f"Seeded {u['role']}: {u['email']}")
