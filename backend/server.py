"""AI Clinic — FastAPI entry point."""
import os
import logging
from fastapi import FastAPI, APIRouter
from starlette.middleware.cors import CORSMiddleware

from core import db, init_storage, logger
from seed import seed_accounts
from routers_auth import router as auth_router
from routers_ai import router as ai_router
from routers_records import router as records_router
from routers_doctors import router as doctors_router
from routers_admin import router as admin_router
from routers_uploads import router as uploads_router
from routers_shares import router as shares_router, public_router as shares_public_router
from routers_telemed import router as telemed_router
from routers_prescriptions import router as prescriptions_router
from routers_doctor import router as doctor_router
from routers_clinic import router as clinic_router
from routers_billing import router as billing_router, webhook_router as billing_webhook_router

logging.basicConfig(level=logging.INFO, format="%(asctime)s - %(name)s - %(levelname)s - %(message)s")

app = FastAPI(title="AI Clinic API", version="1.0.0")

api = APIRouter(prefix="/api")


@api.get("/")
async def root():
    return {"name": "AI Clinic API", "version": "1.0.0", "status": "ok"}


@api.get("/health")
async def health():
    try:
        await db.command("ping")
        return {"ok": True}
    except Exception as e:
        return {"ok": False, "error": str(e)}


api.include_router(auth_router)
api.include_router(ai_router)
api.include_router(records_router)
api.include_router(doctors_router)
api.include_router(admin_router)
api.include_router(uploads_router)
api.include_router(shares_router)
api.include_router(shares_public_router)
api.include_router(telemed_router)
api.include_router(prescriptions_router)
api.include_router(doctor_router)
api.include_router(clinic_router)
api.include_router(billing_router)
api.include_router(billing_webhook_router)

app.include_router(api)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get("CORS_ORIGINS", "*").split(","),
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("startup")
async def startup():
    try:
        await db.users.create_index("email", unique=True)
        await db.users.create_index("user_id", unique=True)
        await db.user_sessions.create_index("session_token", unique=True)
        await db.health_records.create_index([("user_id", 1), ("created_at", -1)])
        await db.audit_logs.create_index([("created_at", -1)])
        await db.notifications.create_index([("user_id", 1), ("created_at", -1)])
    except Exception as e:
        logger.warning(f"Index creation: {e}")
    try:
        init_storage()
    except Exception as e:
        logger.warning(f"Storage init failed (non-fatal): {e}")
    try:
        await seed_accounts()
    except Exception as e:
        logger.warning(f"Seed failed: {e}")
    logger.info("AI Clinic backend ready")


@app.on_event("shutdown")
async def shutdown():
    logger.info("AI Clinic shutting down")
