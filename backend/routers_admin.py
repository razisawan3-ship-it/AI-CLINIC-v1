"""Admin router: analytics, users, audit logs, revenue, clinics, doctors, payments, system health."""
from datetime import datetime, timezone, timedelta
from typing import Optional
from fastapi import APIRouter, Depends, Query, HTTPException
from core import db, require_roles, now_iso

router = APIRouter(prefix="/admin", tags=["admin"])


@router.get("/stats")
async def stats(user: dict = Depends(require_roles("super_admin", "admin"))):
    cutoff_24h = (datetime.now(timezone.utc) - timedelta(hours=24)).isoformat()
    cutoff_7d = (datetime.now(timezone.utc) - timedelta(days=7)).isoformat()
    cutoff_30d = (datetime.now(timezone.utc) - timedelta(days=30)).isoformat()
    total_users = await db.users.count_documents({})
    total_patients = await db.users.count_documents({"role": "patient"})
    total_doctors = await db.users.count_documents({"role": "doctor"})
    total_clinics = await db.clinics.count_documents({})
    total_assessments = await db.assessments.count_documents({})
    assessments_7d = await db.assessments.count_documents({"created_at": {"$gte": cutoff_7d}})
    total_reports = await db.report_analyses.count_documents({})
    total_images = await db.image_analyses.count_documents({})
    total_voice = await db.voice_analyses.count_documents({})
    total_appointments = await db.appointments.count_documents({})
    total_telemed = await db.telemed_sessions.count_documents({})
    total_prescriptions = await db.prescriptions.count_documents({})
    emergencies_24h = await db.emergency_checks.count_documents({
        "created_at": {"$gte": cutoff_24h},
        "result.verdict": {"$in": ["call_911", "er_now"]},
    })
    # MRR — sum of all *paid* subscription amounts in the last 30 days
    mrr_cursor = db.payment_transactions.find(
        {"payment_status": "paid", "updated_at": {"$gte": cutoff_30d}}, {"_id": 0, "amount": 1},
    )
    mrr = 0.0
    async for row in mrr_cursor:
        mrr += float(row.get("amount") or 0)
    arr = mrr * 12
    paid_users = len(set([
        t["user_id"] async for t in
        db.payment_transactions.find({"payment_status": "paid"}, {"_id": 0, "user_id": 1})
    ]))
    return {
        "total_users": total_users,
        "total_patients": total_patients,
        "total_doctors": total_doctors,
        "total_clinics": total_clinics,
        "total_assessments": total_assessments,
        "assessments_7d": assessments_7d,
        "total_reports": total_reports,
        "total_images": total_images,
        "total_voice": total_voice,
        "total_appointments": total_appointments,
        "total_telemed": total_telemed,
        "total_prescriptions": total_prescriptions,
        "emergencies_24h": emergencies_24h,
        "mrr": round(mrr, 2),
        "arr": round(arr, 2),
        "paid_users": paid_users,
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


@router.get("/revenue-series")
async def revenue_series(months: int = 12, user: dict = Depends(require_roles("super_admin", "admin"))):
    months = min(max(months, 1), 24)
    now = datetime.now(timezone.utc)
    out = []
    # bucket: month label "Jan", value: sum of paid amounts in that calendar month
    for i in range(months - 1, -1, -1):
        # start of month i months ago
        year = now.year
        month = now.month - i
        while month <= 0:
            month += 12
            year -= 1
        start = datetime(year, month, 1, tzinfo=timezone.utc)
        if month == 12:
            end = datetime(year + 1, 1, 1, tzinfo=timezone.utc)
        else:
            end = datetime(year, month + 1, 1, tzinfo=timezone.utc)
        cursor = db.payment_transactions.find(
            {"payment_status": "paid",
             "updated_at": {"$gte": start.isoformat(), "$lt": end.isoformat()}},
            {"_id": 0, "amount": 1},
        )
        total = 0.0
        async for r in cursor:
            total += float(r.get("amount") or 0)
        out.append({"month": start.strftime("%b"), "revenue": round(total, 2)})
    return out


@router.get("/plan-distribution")
async def plan_distribution(user: dict = Depends(require_roles("super_admin", "admin"))):
    plans = ["free", "premium", "family", "pro", "clinic"]
    out = []
    for p in plans:
        c = await db.users.count_documents({"plan": p})
        out.append({"plan": p, "count": c})
    return out


@router.get("/users")
async def list_users(q: str = Query("", max_length=80),
                     role: Optional[str] = None,
                     plan: Optional[str] = None,
                     active: Optional[bool] = None,
                     limit: int = 100,
                     user: dict = Depends(require_roles("super_admin", "admin"))):
    filt = {}
    if q:
        filt["$or"] = [{"email": {"$regex": q, "$options": "i"}}, {"name": {"$regex": q, "$options": "i"}}]
    if role:
        filt["role"] = role
    if plan:
        filt["plan"] = plan
    if active is not None:
        filt["active"] = active
    out = await db.users.find(filt, {"_id": 0, "password_hash": 0}).sort("created_at", -1).to_list(min(limit, 500))
    return out


@router.patch("/users/{uid}/role")
async def set_role(uid: str, role: str, user: dict = Depends(require_roles("super_admin"))):
    if role not in ("super_admin", "admin", "doctor", "clinic", "patient", "family_member", "support_agent"):
        raise HTTPException(400, "invalid role")
    await db.users.update_one({"user_id": uid}, {"$set": {"role": role}})
    return {"ok": True}


@router.patch("/users/{uid}/active")
async def set_active(uid: str, active: bool, user: dict = Depends(require_roles("super_admin", "admin"))):
    await db.users.update_one({"user_id": uid}, {"$set": {"active": active}})
    return {"ok": True}


@router.patch("/users/{uid}/plan")
async def set_plan(uid: str, plan: str, user: dict = Depends(require_roles("super_admin", "admin"))):
    if plan not in ("free", "premium", "family", "pro", "clinic"):
        raise HTTPException(400, "invalid plan")
    await db.users.update_one({"user_id": uid}, {"$set": {"plan": plan, "plan_updated_at": now_iso()}})
    return {"ok": True}


@router.get("/clinics")
async def list_clinics(user: dict = Depends(require_roles("super_admin", "admin"))):
    out = await db.clinics.find({}, {"_id": 0}).sort("created_at", -1).to_list(500)
    # hydrate staff count + appt count
    for c in out:
        c["doctor_count"] = len(c.get("staff", []))
        c["appointments_total"] = await db.appointments.count_documents(
            {"doctor_user_id": {"$in": c.get("staff", [])}})
        c["prescriptions_total"] = await db.prescriptions.count_documents(
            {"doctor_user_id": {"$in": c.get("staff", [])}})
    return out


@router.get("/doctors")
async def list_doctors(user: dict = Depends(require_roles("super_admin", "admin"))):
    docs = await db.users.find({"role": "doctor"}, {"_id": 0, "password_hash": 0}).sort("created_at", -1).to_list(500)
    for d in docs:
        d["prescriptions_total"] = await db.prescriptions.count_documents({"doctor_user_id": d["user_id"]})
        d["telemed_total"] = await db.telemed_sessions.count_documents({"doctor_user_id": d["user_id"]})
        d["appointments_total"] = await db.appointments.count_documents({"doctor_user_id": d["user_id"]})
    return docs


@router.get("/payments")
async def list_payments(limit: int = 100, user: dict = Depends(require_roles("super_admin", "admin"))):
    out = await db.payment_transactions.find({}, {"_id": 0}).sort("created_at", -1).to_list(min(limit, 500))
    return out


@router.get("/subscriptions")
async def list_subscriptions(user: dict = Depends(require_roles("super_admin", "admin"))):
    """Active subscriptions = users on paid plans, joined with most recent paid txn."""
    paid_users = await db.users.find(
        {"plan": {"$in": ["premium", "family", "pro", "clinic"]}},
        {"_id": 0, "password_hash": 0},
    ).to_list(500)
    for u in paid_users:
        last = await db.payment_transactions.find_one(
            {"user_id": u["user_id"], "payment_status": "paid"}, {"_id": 0}, sort=[("updated_at", -1)],
        )
        u["last_payment"] = last
    return paid_users


@router.get("/audit-logs")
async def audit_logs(limit: int = 100, q: str = "",
                     user: dict = Depends(require_roles("super_admin", "admin"))):
    filt = {}
    if q:
        filt["$or"] = [{"action": {"$regex": q, "$options": "i"}}, {"user_id": {"$regex": q, "$options": "i"}}]
    out = await db.audit_logs.find(filt, {"_id": 0}).sort("created_at", -1).to_list(min(limit, 500))
    return out


@router.get("/emergency-queue")
async def emergency_queue(user: dict = Depends(require_roles("super_admin", "admin"))):
    out = await db.emergency_checks.find(
        {"result.verdict": {"$in": ["call_911", "er_now"]}}, {"_id": 0}
    ).sort("created_at", -1).to_list(100)
    return out


@router.get("/system-health")
async def system_health(user: dict = Depends(require_roles("super_admin", "admin"))):
    """Live system metrics — pings the DB, counts collections."""
    import time
    t0 = time.perf_counter()
    try:
        await db.command("ping")
        ping_ms = round((time.perf_counter() - t0) * 1000, 1)
        db_ok = True
    except Exception:
        ping_ms = None; db_ok = False
    # collection counts
    counts = {}
    for name in ("users", "audit_logs", "assessments", "telemed_sessions",
                 "prescriptions", "payment_transactions", "health_records",
                 "notifications", "shares", "clinics"):
        try:
            counts[name] = await db[name].estimated_document_count()
        except Exception:
            counts[name] = 0
    # last error from audit_logs
    last_audit = await db.audit_logs.find_one({}, {"_id": 0}, sort=[("created_at", -1)])
    return {
        "db_ok": db_ok,
        "db_ping_ms": ping_ms,
        "collection_counts": counts,
        "last_audit": last_audit,
        "checked_at": now_iso(),
    }


@router.get("/support-tickets")
async def support_tickets(user: dict = Depends(require_roles("super_admin", "admin", "support_agent"))):
    out = await db.support_tickets.find({}, {"_id": 0}).sort("created_at", -1).to_list(200)
    return out


@router.post("/support-tickets/seed")
async def seed_support_tickets(user: dict = Depends(require_roles("super_admin"))):
    """Idempotent: insert a couple of starter tickets if none exist (so admin support page isn't empty)."""
    existing = await db.support_tickets.count_documents({})
    if existing:
        return {"ok": True, "skipped": True}
    from core import new_id
    samples = [
        {"id": new_id("tk_"), "subject": "Account access issue",
         "from_email": "patient@clinic.com", "status": "open", "priority": "high",
         "message": "Cannot reset 2FA on my account.", "created_at": now_iso()},
        {"id": new_id("tk_"), "subject": "Billing question",
         "from_email": "doctor@clinic.com", "status": "pending",
         "priority": "normal", "message": "When does my plan renew?", "created_at": now_iso()},
    ]
    await db.support_tickets.insert_many(samples)
    return {"ok": True, "inserted": len(samples)}


@router.patch("/support-tickets/{tid}/status")
async def set_ticket_status(tid: str, status: str,
                            user: dict = Depends(require_roles("super_admin", "admin", "support_agent"))):
    if status not in ("open", "pending", "resolved", "closed"):
        raise HTTPException(400, "invalid status")
    await db.support_tickets.update_one(
        {"id": tid}, {"$set": {"status": status, "updated_at": now_iso(), "updated_by": user["user_id"]}}
    )
    return {"ok": True}
