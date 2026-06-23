"""Health records, family profiles, prescriptions, appointments, notifications."""
from fastapi import APIRouter, HTTPException, Depends, Query
from core import db, get_current_user, audit, notify, now_iso, new_id
from models import HealthRecordIn, FamilyMemberIn, AppointmentIn

router = APIRouter(tags=["records"])


# ---------- Health Records ----------
@router.get("/records")
async def list_records(user: dict = Depends(get_current_user), category: str = Query(None)):
    q = {"user_id": user["user_id"]}
    if category:
        q["category"] = category
    out = await db.health_records.find(q, {"_id": 0}).sort("date", -1).to_list(200)
    return out


@router.post("/records")
async def create_record(body: HealthRecordIn, user: dict = Depends(get_current_user)):
    doc = {
        "id": new_id(),
        "user_id": user["user_id"],
        **body.model_dump(),
        "date": body.date or now_iso(),
        "created_at": now_iso(),
    }
    await db.health_records.insert_one(doc)
    await audit(user["user_id"], "record.create", doc["id"])
    doc.pop("_id", None)
    return doc


@router.delete("/records/{rid}")
async def delete_record(rid: str, user: dict = Depends(get_current_user)):
    r = await db.health_records.delete_one({"id": rid, "user_id": user["user_id"]})
    if not r.deleted_count:
        raise HTTPException(404, "Not found")
    return {"ok": True}


# ---------- Family ----------
@router.get("/family")
async def list_family(user: dict = Depends(get_current_user)):
    out = await db.family_members.find({"user_id": user["user_id"]}, {"_id": 0}).sort("created_at", 1).to_list(50)
    return out


@router.post("/family")
async def add_family(body: FamilyMemberIn, user: dict = Depends(get_current_user)):
    doc = {"id": new_id(), "user_id": user["user_id"], **body.model_dump(), "created_at": now_iso()}
    await db.family_members.insert_one(doc)
    await audit(user["user_id"], "family.add", doc["id"])
    doc.pop("_id", None)
    return doc


@router.delete("/family/{fid}")
async def remove_family(fid: str, user: dict = Depends(get_current_user)):
    r = await db.family_members.delete_one({"id": fid, "user_id": user["user_id"]})
    if not r.deleted_count:
        raise HTTPException(404, "Not found")
    return {"ok": True}


# ---------- Appointments ----------
@router.get("/appointments")
async def list_appointments(user: dict = Depends(get_current_user)):
    out = await db.appointments.find({"user_id": user["user_id"]}, {"_id": 0}).sort("scheduled_at", 1).to_list(100)
    return out


@router.post("/appointments")
async def create_appointment(body: AppointmentIn, user: dict = Depends(get_current_user)):
    doc = {
        "id": new_id(),
        "user_id": user["user_id"],
        **body.model_dump(),
        "status": "scheduled",
        "created_at": now_iso(),
    }
    await db.appointments.insert_one(doc)
    await notify(user["user_id"], "Appointment scheduled",
                 f"{body.doctor_name} ({body.specialty}) on {body.scheduled_at}",
                 link="/app/appointments")
    await audit(user["user_id"], "appointment.create", doc["id"])
    doc.pop("_id", None)
    return doc


@router.patch("/appointments/{aid}/cancel")
async def cancel_appointment(aid: str, user: dict = Depends(get_current_user)):
    r = await db.appointments.update_one(
        {"id": aid, "user_id": user["user_id"]},
        {"$set": {"status": "cancelled", "cancelled_at": now_iso()}},
    )
    if not r.matched_count:
        raise HTTPException(404, "Not found")
    return {"ok": True}


# ---------- Notifications ----------
@router.get("/notifications")
async def list_notifications(user: dict = Depends(get_current_user)):
    out = await db.notifications.find({"user_id": user["user_id"]}, {"_id": 0}).sort("created_at", -1).to_list(100)
    return out


@router.post("/notifications/{nid}/read")
async def mark_read(nid: str, user: dict = Depends(get_current_user)):
    await db.notifications.update_one({"id": nid, "user_id": user["user_id"]}, {"$set": {"read": True}})
    return {"ok": True}


@router.post("/notifications/read-all")
async def mark_all_read(user: dict = Depends(get_current_user)):
    await db.notifications.update_many({"user_id": user["user_id"], "read": False}, {"$set": {"read": True}})
    return {"ok": True}
