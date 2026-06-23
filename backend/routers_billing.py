"""Billing module — Stripe Checkout subscription flow + plan limits enforcement."""
import os
from datetime import datetime, timezone, timedelta
from typing import Optional, Literal
from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import BaseModel
from emergentintegrations.payments.stripe.checkout import (
    StripeCheckout, CheckoutSessionResponse, CheckoutStatusResponse, CheckoutSessionRequest,
)

from core import db, get_current_user, audit, now_iso, new_id, logger

router = APIRouter(prefix="/billing", tags=["billing"])
webhook_router = APIRouter(prefix="/webhook", tags=["webhook"])

STRIPE_API_KEY = os.environ.get("STRIPE_API_KEY", "")

# Server-side fixed packages — frontend can only choose a key.
PACKAGES = {
    "patient_premium": {"name": "Premium", "amount": 19.00, "currency": "usd", "role_scope": "patient", "plan": "premium"},
    "patient_family":  {"name": "Family",  "amount": 39.00, "currency": "usd", "role_scope": "patient", "plan": "family"},
    "doctor_pro":      {"name": "Doctor Pro", "amount": 49.00, "currency": "usd", "role_scope": "doctor", "plan": "pro"},
    "clinic":          {"name": "Clinic",  "amount": 249.00, "currency": "usd", "role_scope": "clinic", "plan": "clinic"},
}

# Per-plan AI usage limits (rolling 30-day quotas). None = unlimited.
PLAN_LIMITS = {
    "free":     {"symptom_check": 5,   "report":  2,   "image": 2,   "voice": 2,   "assessment": 1},
    "premium":  {"symptom_check": None, "report": None, "image": None, "voice": None, "assessment": None},
    "family":   {"symptom_check": None, "report": None, "image": None, "voice": None, "assessment": None},
    "pro":      {"symptom_check": None, "report": None, "image": None, "voice": None, "assessment": None},
    "clinic":   {"symptom_check": None, "report": None, "image": None, "voice": None, "assessment": None},
}


class CheckoutIn(BaseModel):
    package_id: Literal["patient_premium", "patient_family", "doctor_pro", "clinic"]
    origin_url: str  # frontend window.location.origin


@router.get("/plans")
async def list_plans():
    return [{"id": k, **v} for k, v in PACKAGES.items()]


@router.get("/me")
async def my_billing(user: dict = Depends(get_current_user)):
    plan = user.get("plan") or "free"
    limits = PLAN_LIMITS.get(plan, PLAN_LIMITS["free"])
    cutoff = (datetime.now(timezone.utc) - timedelta(days=30)).isoformat()
    usage = {
        "symptom_check": await db.symptom_chats.count_documents({"user_id": user["user_id"], "role": "user", "created_at": {"$gte": cutoff}}),
        "report": await db.report_analyses.count_documents({"user_id": user["user_id"], "created_at": {"$gte": cutoff}}),
        "image": await db.image_analyses.count_documents({"user_id": user["user_id"], "created_at": {"$gte": cutoff}}),
        "voice": await db.voice_analyses.count_documents({"user_id": user["user_id"], "created_at": {"$gte": cutoff}}),
        "assessment": await db.assessments.count_documents({"user_id": user["user_id"], "created_at": {"$gte": cutoff}}),
    }
    last_txn = await db.payment_transactions.find_one(
        {"user_id": user["user_id"], "payment_status": "paid"}, {"_id": 0}, sort=[("updated_at", -1)],
    )
    paid_until = None
    if last_txn:
        try:
            paid_dt = datetime.fromisoformat(last_txn["updated_at"].replace("Z", "+00:00"))
            paid_until = (paid_dt + timedelta(days=30)).isoformat()
        except Exception:
            paid_until = None
    return {
        "plan": plan,
        "paid_until": paid_until,
        "limits": limits,
        "usage_30d": usage,
    }


@router.post("/checkout")
async def create_checkout(body: CheckoutIn, request: Request, user: dict = Depends(get_current_user)):
    if not STRIPE_API_KEY:
        raise HTTPException(503, "Billing not configured")
    pkg = PACKAGES.get(body.package_id)
    if not pkg:
        raise HTTPException(400, "Invalid package")
    host_url = str(request.base_url).rstrip("/")
    if host_url.endswith("/api"):
        host_url = host_url[:-4]
    fwd_host = request.headers.get("x-forwarded-host") or request.headers.get("host")
    if fwd_host:
        scheme = request.headers.get("x-forwarded-proto", "https")
        host_url = f"{scheme}://{fwd_host}"
    webhook_url = f"{host_url}/api/webhook/stripe"

    origin = body.origin_url.rstrip("/")
    success_url = f"{origin}/billing?session_id={{CHECKOUT_SESSION_ID}}"
    cancel_url = f"{origin}/billing?cancelled=1"

    metadata = {
        "user_id": user["user_id"],
        "package_id": body.package_id,
        "plan": pkg["plan"],
        "role_scope": pkg["role_scope"],
        "source": "ai_clinic_web",
    }
    stripe = StripeCheckout(api_key=STRIPE_API_KEY, webhook_url=webhook_url)
    sess: CheckoutSessionResponse = await stripe.create_checkout_session(
        CheckoutSessionRequest(
            amount=float(pkg["amount"]),
            currency=pkg["currency"],
            success_url=success_url,
            cancel_url=cancel_url,
            metadata=metadata,
        )
    )

    await db.payment_transactions.insert_one({
        "id": new_id("pt_"),
        "user_id": user["user_id"],
        "email": user["email"],
        "package_id": body.package_id,
        "plan": pkg["plan"],
        "amount": pkg["amount"],
        "currency": pkg["currency"],
        "session_id": sess.session_id,
        "payment_status": "initiated",
        "status": "pending",
        "metadata": metadata,
        "created_at": now_iso(),
        "updated_at": now_iso(),
    })
    await audit(user["user_id"], "billing.checkout.create", sess.session_id, {"plan": pkg["plan"]})
    return {"url": sess.url, "session_id": sess.session_id}


@router.get("/status/{session_id}")
async def checkout_status(session_id: str, request: Request, user: dict = Depends(get_current_user)):
    if not STRIPE_API_KEY:
        raise HTTPException(503, "Billing not configured")
    host_url = str(request.base_url).rstrip("/")
    if host_url.endswith("/api"):
        host_url = host_url[:-4]
    stripe = StripeCheckout(api_key=STRIPE_API_KEY, webhook_url=f"{host_url}/api/webhook/stripe")
    status_resp: CheckoutStatusResponse = await stripe.get_checkout_status(session_id)

    txn = await db.payment_transactions.find_one({"session_id": session_id}, {"_id": 0})
    if not txn:
        raise HTTPException(404, "Transaction not found")
    if txn["user_id"] != user["user_id"]:
        raise HTTPException(403, "Forbidden")

    # idempotent update: if already paid, don't re-credit
    if txn["payment_status"] == "paid":
        return {"status": status_resp.status, "payment_status": status_resp.payment_status,
                "plan": txn["plan"], "already_applied": True}

    update = {
        "$set": {
            "status": status_resp.status,
            "payment_status": status_resp.payment_status,
            "amount_total": status_resp.amount_total,
            "currency_response": status_resp.currency,
            "updated_at": now_iso(),
        }
    }
    await db.payment_transactions.update_one({"session_id": session_id}, update)

    applied = False
    if status_resp.payment_status == "paid":
        # Update user's plan
        await db.users.update_one(
            {"user_id": user["user_id"]},
            {"$set": {"plan": txn["plan"], "plan_updated_at": now_iso()}},
        )
        applied = True
        await audit(user["user_id"], "billing.paid", session_id, {"plan": txn["plan"]})
    return {"status": status_resp.status, "payment_status": status_resp.payment_status,
            "plan": txn["plan"], "applied": applied}


@router.post("/usage-check")
async def usage_check(kind: Literal["symptom_check", "report", "image", "voice", "assessment"],
                     user: dict = Depends(get_current_user)):
    """Returns whether the user can perform another AI action of this kind today."""
    plan = user.get("plan") or "free"
    limit = PLAN_LIMITS.get(plan, PLAN_LIMITS["free"]).get(kind)
    if limit is None:
        return {"allowed": True, "limit": None, "used": None}
    cutoff = (datetime.now(timezone.utc) - timedelta(days=30)).isoformat()
    coll_map = {"symptom_check": "symptom_chats", "report": "report_analyses",
                "image": "image_analyses", "voice": "voice_analyses", "assessment": "assessments"}
    q = {"user_id": user["user_id"], "created_at": {"$gte": cutoff}}
    if kind == "symptom_check":
        q["role"] = "user"
    used = await db[coll_map[kind]].count_documents(q)
    return {"allowed": used < limit, "limit": limit, "used": used}


@webhook_router.post("/stripe")
async def stripe_webhook(request: Request):
    if not STRIPE_API_KEY:
        return {"received": False}
    host_url = str(request.base_url).rstrip("/")
    if host_url.endswith("/api"):
        host_url = host_url[:-4]
    stripe = StripeCheckout(api_key=STRIPE_API_KEY, webhook_url=f"{host_url}/api/webhook/stripe")
    body = await request.body()
    sig = request.headers.get("Stripe-Signature", "")
    try:
        resp = await stripe.handle_webhook(body, sig)
    except Exception as e:
        logger.warning(f"stripe webhook verify failed: {e}")
        raise HTTPException(400, "Invalid signature")
    if resp.event_type in ("checkout.session.completed", "payment_intent.succeeded"):
        txn = await db.payment_transactions.find_one({"session_id": resp.session_id}, {"_id": 0})
        if txn and txn["payment_status"] != "paid":
            await db.payment_transactions.update_one(
                {"session_id": resp.session_id},
                {"$set": {"payment_status": resp.payment_status, "status": "complete",
                          "updated_at": now_iso(), "webhook_event_id": resp.event_id}},
            )
            await db.users.update_one(
                {"user_id": txn["user_id"]},
                {"$set": {"plan": txn["plan"], "plan_updated_at": now_iso()}},
            )
    return {"received": True}
