"""Clinical Report Sharing System.

Lets a patient generate a secure, time-limited, optionally password-protected
link (and matching QR code) to share an AI assessment / analysis with a doctor.
Tokens are 256-bit random; only their SHA-256 digest is stored. Every access is
audited (who, when, IP, user-agent)."""

import os
import io
import hashlib
import secrets
import base64
from datetime import datetime, timezone, timedelta
from typing import Optional, Literal, List, Dict, Any

import qrcode
from fastapi import APIRouter, HTTPException, Depends, Request, Body, Header
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, EmailStr, Field
from reportlab.lib import colors
from reportlab.lib.pagesizes import LETTER
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.units import inch
from reportlab.platypus import (
    SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, PageBreak, KeepTogether,
)
from reportlab.lib.enums import TA_LEFT

from core import (
    db, get_current_user, hash_password, verify_password, audit, notify,
    now_iso, new_id, logger,
)

router = APIRouter(prefix="/shares", tags=["shares"])
public_router = APIRouter(prefix="/public/share", tags=["public-share"])

# Frontend URL is derived from request host (Kubernetes ingress already maps /api to backend)
# The public share page will live at /shared/{token} on the frontend.

ShareSourceKind = Literal["assessment", "report", "image", "voice", "emergency", "record"]


# ---------- helpers ----------
def _digest(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


def _gen_token() -> str:
    return secrets.token_urlsafe(32)


def _parse_dt(value) -> Optional[datetime]:
    if not value:
        return None
    if isinstance(value, datetime):
        return value if value.tzinfo else value.replace(tzinfo=timezone.utc)
    try:
        dt = datetime.fromisoformat(str(value).replace("Z", "+00:00"))
        return dt if dt.tzinfo else dt.replace(tzinfo=timezone.utc)
    except Exception:
        return None


async def _resolve_source(user_id: str, kind: str, source_id: str) -> Dict[str, Any]:
    """Load the underlying source document, enforcing ownership."""
    coll_map = {
        "assessment": "assessments",
        "report": "report_analyses",
        "image": "image_analyses",
        "voice": "voice_analyses",
        "emergency": "emergency_checks",
        "record": "health_records",
    }
    coll = coll_map.get(kind)
    if not coll:
        raise HTTPException(400, "Invalid source kind")
    doc = await db[coll].find_one({"id": source_id, "user_id": user_id}, {"_id": 0})
    if not doc:
        raise HTTPException(404, "Source not found")
    return doc


async def _build_payload(share: dict) -> dict:
    """Compose the full doctor-facing payload from share + sources + history."""
    user = await db.users.find_one({"user_id": share["user_id"]}, {"_id": 0, "password_hash": 0})
    source = await db[
        {"assessment": "assessments", "report": "report_analyses", "image": "image_analyses",
         "voice": "voice_analyses", "emergency": "emergency_checks", "record": "health_records"}[share["source_kind"]]
    ].find_one({"id": share["source_id"]}, {"_id": 0})

    # Health timeline (latest 25 records)
    timeline = await db.health_records.find(
        {"user_id": share["user_id"]}, {"_id": 0}
    ).sort("date", -1).to_list(25)

    notes = await db.share_notes.find({"share_id": share["id"]}, {"_id": 0}).sort("created_at", 1).to_list(50)

    return {
        "share": {k: v for k, v in share.items() if k not in ("password_hash", "token_hash")},
        "patient": {
            "user_id": user["user_id"],
            "name": user.get("name"),
            "email": user.get("email"),
            "dob": user.get("dob"),
            "gender": user.get("gender"),
            "phone": user.get("phone"),
            "country": user.get("country"),
        },
        "source_kind": share["source_kind"],
        "source": source,
        "timeline": timeline,
        "notes": notes,
    }


# ---------- schemas ----------
class CreateShareIn(BaseModel):
    source_kind: ShareSourceKind
    source_id: str
    expiry_hours: int = Field(default=72, ge=1, le=24 * 30)
    password: Optional[str] = Field(default=None, min_length=4, max_length=64)
    doctor_name: Optional[str] = None
    doctor_email: Optional[EmailStr] = None
    notes_to_doctor: Optional[str] = None


class AccessShareIn(BaseModel):
    token: str
    password: Optional[str] = None


class AddNoteIn(BaseModel):
    token: str
    author_name: str = Field(min_length=1, max_length=80)
    note: str = Field(min_length=1, max_length=4000)


class EmailDoctorIn(BaseModel):
    doctor_email: EmailStr
    doctor_name: Optional[str] = None
    message: Optional[str] = None


# ---------- create / list / revoke ----------
@router.post("")
async def create_share(body: CreateShareIn, request: Request, user: dict = Depends(get_current_user)):
    # ownership check
    await _resolve_source(user["user_id"], body.source_kind, body.source_id)

    token = _gen_token()
    token_hash = _digest(token)
    pwd_hash = hash_password(body.password) if body.password else None
    expires_at = (datetime.now(timezone.utc) + timedelta(hours=body.expiry_hours)).isoformat()
    share_id = new_id("share_")

    base = str(request.base_url).rstrip("/")
    if base.endswith("/api"):
        base = base[:-4]
    # Prefer X-Forwarded-Host so the URL matches the public ingress origin
    fwd = request.headers.get("x-forwarded-host") or request.headers.get("host")
    if fwd:
        scheme = request.headers.get("x-forwarded-proto", "https")
        base = f"{scheme}://{fwd}"
    path = f"/shared/{token}"
    public_url = f"{base}{path}"

    # QR
    qr = qrcode.QRCode(version=None, box_size=8, border=2,
                       error_correction=qrcode.constants.ERROR_CORRECT_M)
    qr.add_data(public_url)
    qr.make(fit=True)
    qr_img = qr.make_image(fill_color="#0F172A", back_color="white")
    buf = io.BytesIO()
    qr_img.save(buf, format="PNG")
    qr_data_url = "data:image/png;base64," + base64.b64encode(buf.getvalue()).decode()

    doc = {
        "id": share_id,
        "user_id": user["user_id"],
        "source_kind": body.source_kind,
        "source_id": body.source_id,
        "token_hash": token_hash,
        "password_hash": pwd_hash,
        "doctor_name": body.doctor_name,
        "doctor_email": body.doctor_email,
        "notes_to_doctor": body.notes_to_doctor,
        "expires_at": expires_at,
        "revoked": False,
        "view_count": 0,
        "last_viewed_at": None,
        "created_at": now_iso(),
    }
    await db.shares.insert_one(doc)
    await audit(user["user_id"], "share.create", share_id, {"kind": body.source_kind})

    return {
        "id": share_id,
        "token": token,  # only returned ONCE
        "url": public_url,
        "path": path,
        "qr": qr_data_url,
        "expires_at": expires_at,
        "password_protected": bool(pwd_hash),
    }


@router.get("")
async def list_my_shares(user: dict = Depends(get_current_user)):
    out = await db.shares.find(
        {"user_id": user["user_id"]},
        {"_id": 0, "token_hash": 0, "password_hash": 0},
    ).sort("created_at", -1).to_list(200)
    # add note count + access count for each
    for s in out:
        s["note_count"] = await db.share_notes.count_documents({"share_id": s["id"]})
        s["access_count"] = await db.share_access_logs.count_documents({"share_id": s["id"]})
    return out


@router.get("/{share_id}")
async def get_share(share_id: str, user: dict = Depends(get_current_user)):
    s = await db.shares.find_one(
        {"id": share_id, "user_id": user["user_id"]},
        {"_id": 0, "token_hash": 0, "password_hash": 0},
    )
    if not s:
        raise HTTPException(404, "Not found")
    s["note_count"] = await db.share_notes.count_documents({"share_id": share_id})
    s["access_count"] = await db.share_access_logs.count_documents({"share_id": share_id})
    return s


@router.delete("/{share_id}")
async def revoke_share(share_id: str, user: dict = Depends(get_current_user)):
    r = await db.shares.update_one(
        {"id": share_id, "user_id": user["user_id"]},
        {"$set": {"revoked": True, "revoked_at": now_iso()}},
    )
    if not r.matched_count:
        raise HTTPException(404, "Not found")
    await audit(user["user_id"], "share.revoke", share_id)
    return {"ok": True}


@router.get("/{share_id}/audit")
async def share_audit(share_id: str, user: dict = Depends(get_current_user)):
    s = await db.shares.find_one({"id": share_id, "user_id": user["user_id"]}, {"_id": 0})
    if not s:
        raise HTTPException(404, "Not found")
    logs = await db.share_access_logs.find(
        {"share_id": share_id}, {"_id": 0}
    ).sort("at", -1).to_list(200)
    return logs


@router.post("/{share_id}/email")
async def email_share(share_id: str, body: EmailDoctorIn, user: dict = Depends(get_current_user)):
    """Records the email request and updates the share doctor info. Returns
    a `mailto:` URL the frontend can open. Real SMTP is plug-and-play later
    via Resend / SendGrid integration."""
    s = await db.shares.find_one({"id": share_id, "user_id": user["user_id"]}, {"_id": 0})
    if not s:
        raise HTTPException(404, "Not found")
    await db.shares.update_one(
        {"id": share_id},
        {"$set": {
            "doctor_email": body.doctor_email,
            "doctor_name": body.doctor_name or s.get("doctor_name"),
            "email_message": body.message,
            "last_emailed_at": now_iso(),
        }},
    )
    await audit(user["user_id"], "share.email", share_id, {"to": body.doctor_email})
    return {"ok": True, "delivered": False,
            "note": "Email logged. Provider SMTP integration is pending — share the link manually for now."}


# ---------- public access ----------
async def _record_access(share_id: str, request: Request, status: str, who: Optional[str] = None):
    log_doc = {
        "id": new_id(),
        "share_id": share_id,
        "status": status,           # "success" | "denied_password" | "denied_expired" | "denied_revoked"
        "viewer_name": who,
        "ip": request.client.host if request.client else None,
        "user_agent": request.headers.get("user-agent"),
        "referer": request.headers.get("referer"),
        "at": now_iso(),
    }
    await db.share_access_logs.insert_one(log_doc)


@public_router.post("/access")
async def public_access(body: AccessShareIn, request: Request):
    th = _digest(body.token)
    s = await db.shares.find_one({"token_hash": th}, {"_id": 0})
    if not s:
        raise HTTPException(404, "Invalid link")

    # Status checks
    if s.get("revoked"):
        await _record_access(s["id"], request, "denied_revoked")
        raise HTTPException(410, "This link has been revoked by the patient.")
    expires = _parse_dt(s.get("expires_at"))
    if expires and expires < datetime.now(timezone.utc):
        await _record_access(s["id"], request, "denied_expired")
        raise HTTPException(410, "This link has expired.")

    needs_pwd = bool(s.get("password_hash"))
    if needs_pwd:
        if not body.password:
            await _record_access(s["id"], request, "denied_password")
            return {"requires_password": True}
        if not verify_password(body.password, s["password_hash"]):
            await _record_access(s["id"], request, "denied_password")
            raise HTTPException(401, "Incorrect password.")

    payload = await _build_payload(s)
    await db.shares.update_one(
        {"id": s["id"]},
        {"$inc": {"view_count": 1}, "$set": {"last_viewed_at": now_iso()}},
    )
    await _record_access(s["id"], request, "success")
    return {"requires_password": False, **payload}


@public_router.post("/note")
async def add_doctor_note(body: AddNoteIn, request: Request):
    th = _digest(body.token)
    s = await db.shares.find_one({"token_hash": th}, {"_id": 0})
    if not s:
        raise HTTPException(404, "Invalid link")
    if s.get("revoked"):
        raise HTTPException(410, "Link revoked")
    expires = _parse_dt(s.get("expires_at"))
    if expires and expires < datetime.now(timezone.utc):
        raise HTTPException(410, "Link expired")

    note_doc = {
        "id": new_id(),
        "share_id": s["id"],
        "author_name": body.author_name,
        "note": body.note,
        "ip": request.client.host if request.client else None,
        "created_at": now_iso(),
    }
    await db.share_notes.insert_one(note_doc)
    await db.share_access_logs.insert_one({
        "id": new_id(),
        "share_id": s["id"],
        "status": "note_added",
        "viewer_name": body.author_name,
        "ip": request.client.host if request.client else None,
        "user_agent": request.headers.get("user-agent"),
        "at": now_iso(),
    })
    await notify(s["user_id"], "Doctor added a note",
                 f"{body.author_name} added a note to your shared report.",
                 kind="info", link="/shares")
    note_doc.pop("_id", None)
    return note_doc


# ---------- PDF generation ----------
def _hsl_to_rgb(h, s, l):
    # used for readable doc colors
    return colors.HexColor("#1E40AF")


def _build_pdf(payload: dict) -> bytes:
    """Generate a clinically-formatted PDF report."""
    buf = io.BytesIO()
    doc = SimpleDocTemplate(
        buf, pagesize=LETTER, leftMargin=0.6 * inch, rightMargin=0.6 * inch,
        topMargin=0.55 * inch, bottomMargin=0.55 * inch,
        title="AI Clinic — Clinical Summary",
    )
    styles = getSampleStyleSheet()
    H1 = ParagraphStyle("H1", parent=styles["Heading1"], fontSize=20, leading=24,
                        textColor=colors.HexColor("#1E40AF"), spaceAfter=2, fontName="Helvetica-Bold")
    H2 = ParagraphStyle("H2", parent=styles["Heading2"], fontSize=12, leading=16,
                        textColor=colors.HexColor("#0F172A"), spaceBefore=14, spaceAfter=4,
                        fontName="Helvetica-Bold")
    P = ParagraphStyle("P", parent=styles["BodyText"], fontSize=10, leading=14,
                       textColor=colors.HexColor("#1F2937"))
    SMALL = ParagraphStyle("S", parent=P, fontSize=8.5, textColor=colors.HexColor("#6B7280"))
    EYEBROW = ParagraphStyle("EB", parent=P, fontSize=8, textColor=colors.HexColor("#1E40AF"),
                             fontName="Helvetica-Bold", spaceAfter=0)

    story = []

    # Header
    story.append(Paragraph("AI CLINIC — CLINICAL SUMMARY", EYEBROW))
    patient = payload["patient"]
    story.append(Paragraph(f"{patient.get('name') or '—'}", H1))
    meta = " · ".join(filter(None, [
        f"DOB {patient.get('dob')}" if patient.get('dob') else None,
        patient.get("gender"),
        patient.get("email"),
        patient.get("phone"),
        patient.get("country"),
    ])) or "—"
    story.append(Paragraph(meta, SMALL))
    story.append(Paragraph(
        f"Report generated: {datetime.now(timezone.utc).strftime('%Y-%m-%d %H:%M UTC')}  ·  "
        f"Share ID: <font color='#1E40AF'>{payload['share']['id']}</font>", SMALL))
    story.append(Spacer(1, 10))
    story.append(Table([[""]], colWidths=[doc.width],
                       style=TableStyle([("LINEABOVE", (0, 0), (-1, -1), 1, colors.HexColor("#E5E7EB"))])))

    source = payload.get("source") or {}
    kind = payload["source_kind"]
    ai = source.get("ai_result") or source.get("result") or {}

    # Source type
    story.append(Paragraph("REPORT TYPE", EYEBROW))
    story.append(Paragraph({
        "assessment": "Full AI Assessment",
        "report": "Medical Report Analysis",
        "image": "Medical Image Analysis",
        "voice": "Voice Analysis",
        "emergency": "Emergency Triage",
        "record": "Health Record",
    }.get(kind, kind.title()), P))

    # AI summary / verdict
    summary = ai.get("summary") or ai.get("verdict") or source.get("chief_complaint") or source.get("title") or "—"
    story.append(Paragraph("SUMMARY", EYEBROW))
    story.append(Paragraph(str(summary), P))

    # Vital metrics (risk + urgency)
    risk = ai.get("risk_score")
    urgency = ai.get("urgency") or ai.get("verdict")
    rows = []
    if risk is not None: rows.append(["Risk score", f"{risk} / 100"])
    if urgency: rows.append(["Urgency", str(urgency).title().replace('_', ' ')])
    if ai.get("modality"): rows.append(["Modality", ai["modality"].title()])
    if ai.get("report_type"): rows.append(["Report type", ai["report_type"]])
    if source.get("severity"): rows.append(["Patient-reported severity", f"{source['severity']} / 10"])
    if rows:
        story.append(Paragraph("KEY METRICS", EYEBROW))
        story.append(Table(rows, colWidths=[1.6 * inch, doc.width - 1.6 * inch], style=TableStyle([
            ("BACKGROUND", (0, 0), (0, -1), colors.HexColor("#F1F5F9")),
            ("TEXTCOLOR", (0, 0), (0, -1), colors.HexColor("#1E40AF")),
            ("FONTNAME", (0, 0), (0, -1), "Helvetica-Bold"),
            ("FONTSIZE", (0, 0), (-1, -1), 9.5),
            ("LEFTPADDING", (0, 0), (-1, -1), 8), ("RIGHTPADDING", (0, 0), (-1, -1), 8),
            ("TOPPADDING", (0, 0), (-1, -1), 6), ("BOTTOMPADDING", (0, 0), (-1, -1), 6),
            ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#E5E7EB")),
        ])))

    # Possible conditions / findings
    conds = ai.get("possible_conditions") or ai.get("possible_findings") or []
    if conds:
        story.append(Paragraph("POSSIBLE CONDITIONS · NOT A DIAGNOSIS", EYEBROW))
        rows = [["Condition", "AI confidence", "Rationale"]]
        for c in conds[:10]:
            rows.append([
                c.get("name", "—"),
                f"{c.get('confidence', '—')}%" if c.get("confidence") is not None else "—",
                Paragraph(str(c.get("rationale", ""))[:240], SMALL),
            ])
        story.append(Table(rows, colWidths=[2.0 * inch, 0.9 * inch, doc.width - 2.9 * inch], style=TableStyle([
            ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#1E40AF")),
            ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
            ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
            ("FONTSIZE", (0, 0), (-1, -1), 9),
            ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, colors.HexColor("#F8FAFC")]),
            ("LEFTPADDING", (0, 0), (-1, -1), 8), ("RIGHTPADDING", (0, 0), (-1, -1), 8),
            ("TOPPADDING", (0, 0), (-1, -1), 6), ("BOTTOMPADDING", (0, 0), (-1, -1), 6),
            ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#E5E7EB")),
            ("VALIGN", (0, 0), (-1, -1), "TOP"),
        ])))

    # Lab findings
    findings = ai.get("findings") or []
    if findings:
        story.append(Paragraph("LAB FINDINGS", EYEBROW))
        rows = [["Marker", "Value", "Reference", "Status"]]
        for f in findings[:30]:
            rows.append([f.get("name", "—"), f.get("value", "—"), f.get("reference", "—"),
                         (f.get("status") or "").title()])
        story.append(Table(rows, colWidths=[1.8 * inch, 1.3 * inch, 1.7 * inch, 1.0 * inch], style=TableStyle([
            ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#1E40AF")),
            ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
            ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
            ("FONTSIZE", (0, 0), (-1, -1), 9),
            ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, colors.HexColor("#F8FAFC")]),
            ("LEFTPADDING", (0, 0), (-1, -1), 6), ("RIGHTPADDING", (0, 0), (-1, -1), 6),
            ("TOPPADDING", (0, 0), (-1, -1), 5), ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
            ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#E5E7EB")),
        ])))

    # Observations (image / voice)
    for label, key in [("OBSERVATIONS", "observations"),
                       ("AUDIO OBSERVATIONS", "audio_observations"),
                       ("RED FLAGS", "red_flags"),
                       ("IMMEDIATE STEPS", "immediate_steps")]:
        items = ai.get(key) or []
        if items:
            story.append(Paragraph(label, EYEBROW))
            for it in items:
                story.append(Paragraph(f"• {it}", P))

    # Recommendations
    recs = ai.get("recommendations") or []
    if recs:
        story.append(Paragraph("AI RECOMMENDATIONS", EYEBROW))
        for r in recs:
            story.append(Paragraph(f"• {r}", P))

    # Transcript (voice)
    if ai.get("transcript"):
        story.append(Paragraph("PATIENT TRANSCRIPT", EYEBROW))
        story.append(Paragraph(str(ai["transcript"]), P))

    # Health timeline
    timeline = payload.get("timeline") or []
    if timeline:
        story.append(PageBreak())
        story.append(Paragraph("PATIENT HEALTH TIMELINE", EYEBROW))
        rows = [["Date", "Category", "Title"]]
        for t in timeline[:20]:
            rows.append([
                _parse_dt(t.get("date")).strftime("%Y-%m-%d") if _parse_dt(t.get("date")) else "—",
                (t.get("category") or "—").title(),
                Paragraph(t.get("title", "—"), SMALL),
            ])
        story.append(Table(rows, colWidths=[1.0 * inch, 1.3 * inch, doc.width - 2.3 * inch], style=TableStyle([
            ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#1E40AF")),
            ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
            ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
            ("FONTSIZE", (0, 0), (-1, -1), 8.5),
            ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, colors.HexColor("#F8FAFC")]),
            ("LEFTPADDING", (0, 0), (-1, -1), 6), ("RIGHTPADDING", (0, 0), (-1, -1), 6),
            ("TOPPADDING", (0, 0), (-1, -1), 5), ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
            ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#E5E7EB")),
            ("VALIGN", (0, 0), (-1, -1), "TOP"),
        ])))

    # Doctor notes if any
    notes = payload.get("notes") or []
    if notes:
        story.append(Paragraph("DOCTOR NOTES", EYEBROW))
        for n in notes:
            story.append(Paragraph(
                f"<b>{n.get('author_name', 'Doctor')}</b> &nbsp; <font color='#6B7280' size='8'>"
                f"{n.get('created_at', '')}</font><br/>{n.get('note', '')}", P))

    # Footer disclaimer
    story.append(Spacer(1, 14))
    story.append(Paragraph(
        "<b>Disclaimer.</b> This report is generated by AI Clinic's multimodal AI engine "
        "(Gemini 3.1 Pro · Claude Sonnet 4.6). It is intended as supportive clinical "
        "guidance only and is not a diagnosis or a substitute for in-person medical "
        "evaluation. Treatment decisions remain the responsibility of the attending "
        "clinician.",
        SMALL))

    doc.build(story)
    return buf.getvalue()


@router.get("/{share_id}/pdf")
async def owner_pdf(share_id: str, user: dict = Depends(get_current_user)):
    s = await db.shares.find_one({"id": share_id, "user_id": user["user_id"]}, {"_id": 0})
    if not s:
        raise HTTPException(404, "Not found")
    payload = await _build_payload(s)
    pdf = _build_pdf(payload)
    return StreamingResponse(
        io.BytesIO(pdf),
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="ai-clinic-report-{share_id}.pdf"'},
    )


@public_router.post("/pdf")
async def public_pdf(body: AccessShareIn, request: Request):
    th = _digest(body.token)
    s = await db.shares.find_one({"token_hash": th}, {"_id": 0})
    if not s:
        raise HTTPException(404, "Invalid link")
    if s.get("revoked"):
        raise HTTPException(410, "Revoked")
    expires = _parse_dt(s.get("expires_at"))
    if expires and expires < datetime.now(timezone.utc):
        raise HTTPException(410, "Expired")
    if s.get("password_hash"):
        if not body.password or not verify_password(body.password, s["password_hash"]):
            raise HTTPException(401, "Password required")
    payload = await _build_payload(s)
    pdf = _build_pdf(payload)
    await db.share_access_logs.insert_one({
        "id": new_id(), "share_id": s["id"], "status": "pdf_downloaded",
        "ip": request.client.host if request.client else None,
        "user_agent": request.headers.get("user-agent"),
        "at": now_iso(),
    })
    return StreamingResponse(io.BytesIO(pdf), media_type="application/pdf",
                             headers={"Content-Disposition": f'attachment; filename="ai-clinic-report.pdf"'})
