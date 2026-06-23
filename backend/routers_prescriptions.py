"""ePrescription module — structured digital prescriptions with downloadable PDF.

A prescription can be created by a doctor for one of their patients. Patients see
their own prescriptions on /prescriptions. PDF rendering uses reportlab."""
import io
from datetime import datetime, timezone
from typing import Optional, List
from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field
from reportlab.lib import colors
from reportlab.lib.pagesizes import LETTER
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.units import inch
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle

from core import db, get_current_user, require_roles, audit, notify, now_iso, new_id

router = APIRouter(prefix="/prescriptions", tags=["prescriptions"])


# ---------- schemas ----------
class MedicationIn(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    dosage: str = Field(min_length=1, max_length=80)
    frequency: str = Field(min_length=1, max_length=80)
    duration: Optional[str] = None
    instructions: Optional[str] = None


class PrescriptionIn(BaseModel):
    patient_user_id: str
    diagnosis: Optional[str] = None
    medications: List[MedicationIn] = Field(min_length=1, max_length=20)
    notes: Optional[str] = None
    follow_up_in_days: Optional[int] = Field(default=None, ge=0, le=365)


@router.post("")
async def create_prescription(body: PrescriptionIn,
                              user: dict = Depends(require_roles("doctor", "admin", "super_admin"))):
    patient = await db.users.find_one({"user_id": body.patient_user_id}, {"_id": 0})
    if not patient:
        raise HTTPException(404, "Patient not found")

    rx_id = new_id("rx_")
    doc = {
        "id": rx_id,
        "patient_user_id": body.patient_user_id,
        "patient_name": patient.get("name"),
        "doctor_user_id": user["user_id"],
        "doctor_name": user["name"],
        "diagnosis": body.diagnosis,
        "medications": [m.model_dump() for m in body.medications],
        "notes": body.notes,
        "follow_up_in_days": body.follow_up_in_days,
        "status": "active",
        "created_at": now_iso(),
    }
    await db.prescriptions.insert_one(doc)
    # Also drop into patient's health timeline
    await db.health_records.insert_one({
        "id": new_id(),
        "user_id": body.patient_user_id,
        "title": f"ePrescription — {body.medications[0].name}{(' + ' + str(len(body.medications) - 1) + ' more') if len(body.medications) > 1 else ''}",
        "category": "prescription",
        "summary": body.diagnosis or "Issued by " + user["name"],
        "date": now_iso(),
        "tags": ["prescription", "doctor:" + user["name"]],
        "prescription_id": rx_id,
        "created_at": now_iso(),
    })
    await notify(body.patient_user_id, "New prescription issued",
                 f"{user['name']} issued a prescription. Open it from Prescriptions.",
                 kind="info", link="/prescriptions")
    await audit(user["user_id"], "rx.create", rx_id, {"patient": body.patient_user_id})
    doc.pop("_id", None)
    return doc


@router.get("")
async def list_prescriptions(user: dict = Depends(get_current_user)):
    role = user.get("role")
    if role == "doctor":
        q = {"doctor_user_id": user["user_id"]}
    elif role in ("admin", "super_admin"):
        q = {}
    else:
        q = {"patient_user_id": user["user_id"]}
    out = await db.prescriptions.find(q, {"_id": 0}).sort("created_at", -1).to_list(200)
    return out


@router.get("/{rx_id}")
async def get_prescription(rx_id: str, user: dict = Depends(get_current_user)):
    rx = await db.prescriptions.find_one({"id": rx_id}, {"_id": 0})
    if not rx:
        raise HTTPException(404, "Not found")
    if user.get("role") not in ("admin", "super_admin") and user["user_id"] not in (rx["patient_user_id"], rx["doctor_user_id"]):
        raise HTTPException(403, "Forbidden")
    return rx


@router.patch("/{rx_id}/cancel")
async def cancel_prescription(rx_id: str, user: dict = Depends(require_roles("doctor", "admin", "super_admin"))):
    rx = await db.prescriptions.find_one({"id": rx_id}, {"_id": 0})
    if not rx:
        raise HTTPException(404, "Not found")
    if user.get("role") == "doctor" and rx["doctor_user_id"] != user["user_id"]:
        raise HTTPException(403, "Forbidden")
    await db.prescriptions.update_one({"id": rx_id}, {"$set": {"status": "cancelled", "cancelled_at": now_iso()}})
    await notify(rx["patient_user_id"], "Prescription cancelled",
                 f"Your prescription from {rx['doctor_name']} was cancelled.",
                 kind="info", link="/prescriptions")
    return {"ok": True}


# ---------- PDF ----------
def _rx_pdf(rx: dict, patient: dict) -> bytes:
    buf = io.BytesIO()
    doc = SimpleDocTemplate(buf, pagesize=LETTER, leftMargin=0.6 * inch, rightMargin=0.6 * inch,
                            topMargin=0.6 * inch, bottomMargin=0.55 * inch,
                            title="AI Clinic ePrescription")
    styles = getSampleStyleSheet()
    H1 = ParagraphStyle("H1", parent=styles["Heading1"], fontSize=20, textColor=colors.HexColor("#1E40AF"),
                        fontName="Helvetica-Bold")
    EYE = ParagraphStyle("E", parent=styles["BodyText"], fontSize=8, textColor=colors.HexColor("#1E40AF"),
                         fontName="Helvetica-Bold")
    P = ParagraphStyle("P", parent=styles["BodyText"], fontSize=10, leading=14, textColor=colors.HexColor("#1F2937"))
    SMALL = ParagraphStyle("S", parent=P, fontSize=8.5, textColor=colors.HexColor("#6B7280"))

    story = [
        Paragraph("AI CLINIC · ePRESCRIPTION", EYE),
        Paragraph(f"Issued by {rx['doctor_name']}", H1),
        Paragraph(f"{datetime.now(timezone.utc).strftime('%Y-%m-%d %H:%M UTC')}  ·  Rx ID: <font color='#1E40AF'>{rx['id']}</font>", SMALL),
        Spacer(1, 12),
        Table([[""]], colWidths=[7.0 * inch],
              style=TableStyle([("LINEABOVE", (0, 0), (-1, -1), 1, colors.HexColor("#E5E7EB"))])),
        Paragraph("PATIENT", EYE),
        Paragraph(f"<b>{patient.get('name') or rx['patient_name']}</b>  ·  "
                  f"{patient.get('email') or ''}  ·  DOB {patient.get('dob') or '—'}", P),
    ]
    if rx.get("diagnosis"):
        story += [Spacer(1, 8), Paragraph("DIAGNOSIS / INDICATION", EYE),
                  Paragraph(rx["diagnosis"], P)]

    story += [Spacer(1, 12), Paragraph("MEDICATIONS", EYE)]
    rows = [["#", "Medication", "Dosage", "Frequency", "Duration", "Instructions"]]
    for i, m in enumerate(rx["medications"], 1):
        rows.append([
            str(i),
            m.get("name", "—"),
            m.get("dosage", "—"),
            m.get("frequency", "—"),
            m.get("duration", "—"),
            Paragraph(m.get("instructions") or "—", SMALL),
        ])
    story.append(Table(rows, colWidths=[0.3 * inch, 1.5 * inch, 1.1 * inch, 1.3 * inch, 1.0 * inch, 2.0 * inch],
                       style=TableStyle([
                           ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#1E40AF")),
                           ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                           ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
                           ("FONTSIZE", (0, 0), (-1, -1), 9),
                           ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, colors.HexColor("#F8FAFC")]),
                           ("LEFTPADDING", (0, 0), (-1, -1), 6), ("RIGHTPADDING", (0, 0), (-1, -1), 6),
                           ("TOPPADDING", (0, 0), (-1, -1), 5), ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
                           ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#E5E7EB")),
                           ("VALIGN", (0, 0), (-1, -1), "TOP"),
                       ])))

    if rx.get("notes"):
        story += [Spacer(1, 10), Paragraph("DOCTOR NOTES", EYE), Paragraph(rx["notes"], P)]
    if rx.get("follow_up_in_days"):
        story += [Spacer(1, 6),
                  Paragraph(f"<b>Follow-up</b>: in {rx['follow_up_in_days']} days.", P)]

    story += [
        Spacer(1, 18),
        Paragraph(f"<b>{rx['doctor_name']}</b>", P),
        Paragraph(f"Attending Clinician  ·  Issued via AI Clinic on {rx.get('created_at', '')[:10]}", SMALL),
        Spacer(1, 16),
        Paragraph(
            "<b>Disclaimer.</b> This electronic prescription is generated by AI Clinic on behalf of "
            "the attending clinician above. Verify dosages and contraindications with your pharmacist. "
            "Do not exceed the dosage prescribed.",
            SMALL),
    ]
    doc.build(story)
    return buf.getvalue()


@router.get("/{rx_id}/pdf")
async def prescription_pdf(rx_id: str, user: dict = Depends(get_current_user)):
    rx = await db.prescriptions.find_one({"id": rx_id}, {"_id": 0})
    if not rx:
        raise HTTPException(404, "Not found")
    if user.get("role") not in ("admin", "super_admin") and user["user_id"] not in (rx["patient_user_id"], rx["doctor_user_id"]):
        raise HTTPException(403, "Forbidden")
    patient = await db.users.find_one({"user_id": rx["patient_user_id"]}, {"_id": 0}) or {}
    pdf = _rx_pdf(rx, patient)
    return StreamingResponse(io.BytesIO(pdf), media_type="application/pdf",
                             headers={"Content-Disposition": f'attachment; filename="prescription-{rx_id}.pdf"'})
