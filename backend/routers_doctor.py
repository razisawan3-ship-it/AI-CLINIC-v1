"""Doctor portal — inbox, patient list, consultation detail, notes & prescriptions."""
from fastapi import APIRouter, Depends, HTTPException
from core import db, require_roles, now_iso

router = APIRouter(prefix="/doctor", tags=["doctor"])


@router.get("/inbox")
async def inbox(user: dict = Depends(require_roles("doctor"))):
    """Aggregates the doctor's actionable items: upcoming appointments,
    telemed sessions, recently shared reports (only if doctor's user_id was
    referenced), and pending prescription requests."""
    uid = user["user_id"]
    name = user.get("name")
    appts = await db.appointments.find(
        {"$or": [{"doctor_user_id": uid}, {"doctor_name": name}], "status": "scheduled"},
        {"_id": 0},
    ).sort("scheduled_at", 1).to_list(50)
    sessions = await db.telemed_sessions.find(
        {"doctor_user_id": uid, "status": {"$in": ["scheduled", "live"]}}, {"_id": 0, "room_token": 0},
    ).sort("scheduled_at", 1).to_list(50)
    # Shares list — doctor sees shares where doctor_email matches their email
    shares_to_me = await db.shares.find(
        {"doctor_email": user.get("email")}, {"_id": 0, "token_hash": 0, "password_hash": 0},
    ).sort("created_at", -1).to_list(30)
    rxs = await db.prescriptions.find(
        {"doctor_user_id": uid}, {"_id": 0},
    ).sort("created_at", -1).to_list(20)
    return {
        "upcoming_appointments": appts,
        "telemed_sessions": sessions,
        "shared_reports": shares_to_me,
        "recent_prescriptions": rxs,
    }


@router.get("/patients")
async def my_patients(user: dict = Depends(require_roles("doctor"))):
    """Patients = unique patient_user_ids found across the doctor's appointments,
    prescriptions, and telemed sessions, plus any shares emailed to the doctor's address."""
    uid = user["user_id"]
    pids = set()
    async for a in db.appointments.find({"doctor_user_id": uid}, {"_id": 0, "user_id": 1}):
        pids.add(a["user_id"])
    async for r in db.prescriptions.find({"doctor_user_id": uid}, {"_id": 0, "patient_user_id": 1}):
        pids.add(r["patient_user_id"])
    async for s in db.telemed_sessions.find({"doctor_user_id": uid}, {"_id": 0, "patient_id": 1}):
        if s.get("patient_id"):
            pids.add(s["patient_id"])
    # plus shares emailed to me
    async for sh in db.shares.find({"doctor_email": user.get("email")}, {"_id": 0, "user_id": 1}):
        pids.add(sh["user_id"])

    if not pids:
        return []
    out = []
    async for u in db.users.find({"user_id": {"$in": list(pids)}}, {"_id": 0, "password_hash": 0}):
        last_appt = await db.appointments.find_one(
            {"user_id": u["user_id"], "doctor_user_id": uid},
            {"_id": 0}, sort=[("scheduled_at", -1)],
        )
        last_rx = await db.prescriptions.find_one(
            {"patient_user_id": u["user_id"], "doctor_user_id": uid},
            {"_id": 0}, sort=[("created_at", -1)],
        )
        rx_count = await db.prescriptions.count_documents({"patient_user_id": u["user_id"], "doctor_user_id": uid})
        out.append({
            "user_id": u["user_id"],
            "name": u["name"],
            "email": u["email"],
            "dob": u.get("dob"),
            "gender": u.get("gender"),
            "picture": u.get("picture"),
            "last_appointment_at": last_appt.get("scheduled_at") if last_appt else None,
            "last_prescription_at": last_rx.get("created_at") if last_rx else None,
            "prescription_count": rx_count,
        })
    out.sort(key=lambda x: x.get("last_appointment_at") or x.get("last_prescription_at") or "", reverse=True)
    return out


@router.get("/patients/{patient_id}")
async def patient_detail(patient_id: str, user: dict = Depends(require_roles("doctor", "admin", "super_admin"))):
    p = await db.users.find_one({"user_id": patient_id}, {"_id": 0, "password_hash": 0})
    if not p:
        raise HTTPException(404, "Patient not found")
    records = await db.health_records.find({"user_id": patient_id}, {"_id": 0}).sort("date", -1).to_list(100)
    assessments = await db.assessments.find({"user_id": patient_id}, {"_id": 0}).sort("created_at", -1).to_list(20)
    reports = await db.report_analyses.find({"user_id": patient_id}, {"_id": 0, "raw_text": 0}).sort("created_at", -1).to_list(20)
    images = await db.image_analyses.find({"user_id": patient_id}, {"_id": 0}).sort("created_at", -1).to_list(20)
    appointments = await db.appointments.find({"user_id": patient_id}, {"_id": 0}).sort("scheduled_at", -1).to_list(20)
    prescriptions = await db.prescriptions.find({"patient_user_id": patient_id}, {"_id": 0}).sort("created_at", -1).to_list(20)
    family = await db.family_members.find({"user_id": patient_id}, {"_id": 0}).to_list(20)
    return {
        "patient": p,
        "records": records,
        "assessments": assessments,
        "reports": reports,
        "images": images,
        "appointments": appointments,
        "prescriptions": prescriptions,
        "family": family,
    }
