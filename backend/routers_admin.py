"""Admin router: analytics, users, audit logs."""
from datetime import datetime, timezone, timedelta
from fastapi import APIRouter, Depends, Query
from core import db, require_roles

router = APIRouter(prefix="/admin", tags=["admin"])


@router.get("/stats")
async def stats(user: dict = Depends(require_roles("super_admin", "admin"))):
    cutoff_24h = (datetime.now(timezone.utc) - timedelta(hours=24)).isoformat()
    cutoff_7d = (datetime.now(timezone.utc) - timedelta(days=7)).isoformat()
    total_users = await db.users.count_documents({})
    total_patients = await db.users.count_documents({"role": "patient"})
    total_doctors = await db.users.count_documents({"role": "doctor"})
    total_assessments = await db.assessments.count_documents({})
    assessments_7d = await db.assessments.count_documents({"created_at": {"$gte": cutoff_7d}})
    total_reports = await db.report_analyses.count_documents({})
    total_images = await db.image_analyses.count_documents({})
    total_voice = await db.voice_analyses.count_documents({})
    total_appointments = await db.appointments.count_documents({})
    emergencies_24h = await db.emergency_checks.count_documents({
        "created_at": {"$gte": cutoff_24h},
        "result.verdict": {"$in": ["call_911", "er_now"]},
    })
    return {
        "total_users": total_users,
        "total_patients": total_patients,
        "total_doctors": total_doctors,
        "total_assessments": total_assessments,
        "assessments_7d": assessments_7d,
        "total_reports": total_reports,
        "total_images": total_images,
        "total_voice": total_voice,
        "total_appointments": total_appointments,
        "emergencies_24h": emergencies_24h,
    }


@router.get("/usage-series")
async def usage_series(days: int = 7, user: dict = Depends(require_roles("super_admin", "admin"))):
    days = min(max(days, 1), 90)
    out = []
    now = datetime.now(timezone.utc)
    for i in range(days - 1, -1, -1):
        start = (now - timedelta(days=i + 1)).isoformat()
        end = (now - timedelta(days=i)).isoformat()
        assessments = await db.assessments.count_documents({"created_at": {"$gte": start, "$lt": end}})
        reports = await db.report_analyses.count_documents({"created_at": {"$gte": start, "$lt": end}})
        images = await db.image_analyses.count_documents({"created_at": {"$gte": start, "$lt": end}})
        voice = await db.voice_analyses.count_documents({"created_at": {"$gte": start, "$lt": end}})
        out.append({
            "date": (now - timedelta(days=i)).strftime("%a"),
            "assessments": assessments, "reports": reports, "images": images, "voice": voice,
            "total": assessments + reports + images + voice,
        })
    return out


@router.get("/users")
async def list_users(q: str = Query("", max_length=80),
                     limit: int = 50,
                     user: dict = Depends(require_roles("super_admin", "admin"))):
    filt = {}
    if q:
        filt = {"$or": [{"email": {"$regex": q, "$options": "i"}}, {"name": {"$regex": q, "$options": "i"}}]}
    out = await db.users.find(filt, {"_id": 0, "password_hash": 0}).sort("created_at", -1).to_list(limit)
    return out


@router.patch("/users/{uid}/role")
async def set_role(uid: str, role: str, user: dict = Depends(require_roles("super_admin"))):
    if role not in ("super_admin", "admin", "doctor", "clinic", "patient", "family_member", "support_agent"):
        return {"error": "invalid role"}
    await db.users.update_one({"user_id": uid}, {"$set": {"role": role}})
    return {"ok": True}


@router.patch("/users/{uid}/active")
async def set_active(uid: str, active: bool, user: dict = Depends(require_roles("super_admin", "admin"))):
    await db.users.update_one({"user_id": uid}, {"$set": {"active": active}})
    return {"ok": True}


@router.get("/audit-logs")
async def audit_logs(limit: int = 100, user: dict = Depends(require_roles("super_admin", "admin"))):
    out = await db.audit_logs.find({}, {"_id": 0}).sort("created_at", -1).to_list(min(limit, 500))
    return out


@router.get("/emergency-queue")
async def emergency_queue(user: dict = Depends(require_roles("super_admin", "admin"))):
    out = await db.emergency_checks.find(
        {"result.verdict": {"$in": ["call_911", "er_now"]}}, {"_id": 0}
    ).sort("created_at", -1).to_list(100)
    return out
