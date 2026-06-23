"""Clinic portal — multi-doctor clinic with staff roster, appointment queue, analytics."""
from datetime import datetime, timezone, timedelta
from typing import List, Optional, Literal
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, EmailStr, Field
from core import db, require_roles, get_current_user, audit, notify, now_iso, new_id

router = APIRouter(prefix="/clinic", tags=["clinic"])


# ---------- schemas ----------
class CreateClinicIn(BaseModel):
    name: str = Field(min_length=2, max_length=120)
    city: Optional[str] = None
    country: Optional[str] = None
    phone: Optional[str] = None
    website: Optional[str] = None


class AddStaffIn(BaseModel):
    email: EmailStr
    role: Literal["doctor", "support_agent", "clinic"]


# ---------- clinic create / mine ----------
async def _my_clinic(user: dict) -> Optional[dict]:
    """Returns the clinic this user owns or is staff of."""
    return await db.clinics.find_one({
        "$or": [{"owner_user_id": user["user_id"]}, {"staff": user["user_id"]}],
    }, {"_id": 0})


@router.post("")
async def create_clinic(body: CreateClinicIn, user: dict = Depends(require_roles("clinic", "admin", "super_admin"))):
    existing = await db.clinics.find_one({"owner_user_id": user["user_id"]}, {"_id": 0})
    if existing:
        raise HTTPException(409, "You already own a clinic")
    doc = {
        "id": new_id("clinic_"),
        "owner_user_id": user["user_id"],
        "owner_name": user["name"],
        **body.model_dump(),
        "staff": [user["user_id"]],
        "created_at": now_iso(),
    }
    await db.clinics.insert_one(doc)
    await audit(user["user_id"], "clinic.create", doc["id"])
    doc.pop("_id", None)
    return doc


@router.get("/me")
async def my_clinic(user: dict = Depends(get_current_user)):
    c = await _my_clinic(user)
    if not c:
        return None
    # hydrate staff
    staff = await db.users.find({"user_id": {"$in": c.get("staff", [])}}, {"_id": 0, "password_hash": 0}).to_list(50)
    c["staff_members"] = staff
    return c


@router.post("/staff")
async def add_staff(body: AddStaffIn, user: dict = Depends(require_roles("clinic", "admin", "super_admin"))):
    c = await db.clinics.find_one({"owner_user_id": user["user_id"]}, {"_id": 0})
    if not c:
        raise HTTPException(404, "Create your clinic first")
    member = await db.users.find_one({"email": body.email.lower()}, {"_id": 0})
    if not member:
        raise HTTPException(404, "User not found — they must register first")
    if member["user_id"] in c.get("staff", []):
        raise HTTPException(409, "Already in your clinic")
    await db.clinics.update_one({"id": c["id"]}, {"$addToSet": {"staff": member["user_id"]}})
    # bump their role if needed
    if body.role and member.get("role") != body.role:
        await db.users.update_one({"user_id": member["user_id"]}, {"$set": {"role": body.role}})
    await notify(member["user_id"], "Added to clinic",
                 f"{user['name']} added you to {c['name']}.", kind="info", link="/clinic")
    await audit(user["user_id"], "clinic.staff.add", c["id"], {"member": member["user_id"]})
    return {"ok": True}


@router.delete("/staff/{member_id}")
async def remove_staff(member_id: str, user: dict = Depends(require_roles("clinic", "admin", "super_admin"))):
    c = await db.clinics.find_one({"owner_user_id": user["user_id"]}, {"_id": 0})
    if not c:
        raise HTTPException(404, "Clinic not found")
    if member_id == user["user_id"]:
        raise HTTPException(400, "Cannot remove yourself")
    await db.clinics.update_one({"id": c["id"]}, {"$pull": {"staff": member_id}})
    return {"ok": True}


@router.get("/queue")
async def clinic_queue(user: dict = Depends(get_current_user)):
    """Today's appointment queue across all clinic doctors."""
    c = await _my_clinic(user)
    if not c:
        raise HTTPException(404, "No clinic")
    doctor_ids = c.get("staff", [])
    today_start = datetime.now(timezone.utc).replace(hour=0, minute=0, second=0, microsecond=0).isoformat()
    tomorrow = (datetime.now(timezone.utc).replace(hour=0, minute=0, second=0, microsecond=0) + timedelta(days=2)).isoformat()
    appts = await db.appointments.find({
        "doctor_user_id": {"$in": doctor_ids},
        "scheduled_at": {"$gte": today_start, "$lt": tomorrow},
        "status": "scheduled",
    }, {"_id": 0}).sort("scheduled_at", 1).to_list(200)
    # hydrate patient names
    pids = list({a.get("user_id") for a in appts if a.get("user_id")})
    pats = {p["user_id"]: p for p in
            await db.users.find({"user_id": {"$in": pids}},
                                {"_id": 0, "user_id": 1, "name": 1, "email": 1}).to_list(200)}
    for a in appts:
        a["patient"] = pats.get(a.get("user_id"))
    return appts


@router.get("/analytics")
async def clinic_analytics(user: dict = Depends(get_current_user)):
    c = await _my_clinic(user)
    if not c:
        raise HTTPException(404, "No clinic")
    doctor_ids = c.get("staff", [])
    cutoff_30 = (datetime.now(timezone.utc) - timedelta(days=30)).isoformat()
    total_appts = await db.appointments.count_documents({"doctor_user_id": {"$in": doctor_ids}})
    appts_30d = await db.appointments.count_documents(
        {"doctor_user_id": {"$in": doctor_ids}, "scheduled_at": {"$gte": cutoff_30}})
    total_rx = await db.prescriptions.count_documents({"doctor_user_id": {"$in": doctor_ids}})
    total_sessions = await db.telemed_sessions.count_documents({"doctor_user_id": {"$in": doctor_ids}})
    completed_sessions = await db.telemed_sessions.count_documents(
        {"doctor_user_id": {"$in": doctor_ids}, "status": "ended"})
    series = []
    now = datetime.now(timezone.utc)
    for i in range(6, -1, -1):
        start = (now - timedelta(days=i + 1)).isoformat()
        end = (now - timedelta(days=i)).isoformat()
        appts = await db.appointments.count_documents(
            {"doctor_user_id": {"$in": doctor_ids}, "scheduled_at": {"$gte": start, "$lt": end}})
        rxs = await db.prescriptions.count_documents(
            {"doctor_user_id": {"$in": doctor_ids}, "created_at": {"$gte": start, "$lt": end}})
        series.append({"date": (now - timedelta(days=i)).strftime("%a"), "appts": appts, "rxs": rxs})
    return {
        "doctors": len(doctor_ids),
        "total_appointments": total_appts,
        "appointments_30d": appts_30d,
        "total_prescriptions": total_rx,
        "total_telemed": total_sessions,
        "telemed_completed": completed_sessions,
        "series_7d": series,
    }
