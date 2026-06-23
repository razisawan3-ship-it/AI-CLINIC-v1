"""AI router: symptom checker, assessment, report analyzer, image analyzer, voice analyzer, emergency."""
import os
import json
import re
import tempfile
from typing import Optional, List
from fastapi import APIRouter, HTTPException, Depends, UploadFile, File, Form
from emergentintegrations.llm.chat import FileContentWithMimeType, ImageContent
import base64
from pypdf import PdfReader

from core import db, get_current_user, audit, notify, now_iso, new_id, put_object, AIProvider, APP_NAME, logger
from models import AssessmentStartIn, AssessmentTurnIn, SymptomCheckIn, EmergencyCheckIn

router = APIRouter(prefix="/ai", tags=["ai"])


SYSTEM_TRIAGE = """You are AI Clinic, a calm, careful medical-grade reasoning assistant. You NEVER provide a definitive diagnosis. Speak with the warmth of an experienced clinician.

For every patient interaction:
- Ask focused, one-at-a-time clarifying questions when needed.
- When you have enough information to give an assessment, RETURN STRICTLY THE FOLLOWING JSON between <ASSESSMENT> tags (no markdown, no code fences, no extra prose outside the tags):
<ASSESSMENT>
{
  "summary": "1-2 sentence calm summary of what the patient told you",
  "possible_conditions": [{"name": "string", "confidence": 0-100, "rationale": "string"}],
  "risk_score": 0-100,
  "urgency": "routine|soon|urgent|emergency",
  "recommendations": ["string", "string"],
  "red_flags": ["string"],
  "follow_up_questions": ["question1", "question2"],
  "ai_disclaimer": "AI Clinic provides informational guidance only and is not a substitute for professional medical care."
}
</ASSESSMENT>

If you do NOT yet have enough info to issue an assessment, reply in plain conversation (no JSON, no tags) — ask one clarifying question.

Rules:
- ALWAYS include the disclaimer.
- If symptoms suggest stroke, heart attack, anaphylaxis, severe breathing distress, severe head injury, suicidal ideation, severe bleeding — urgency must be "emergency".
- Never invent vitals. Stay grounded in what the user told you.
"""


SYSTEM_REPORT = """You are AI Clinic Report Analyzer. Analyze the medical report text. Return STRICTLY JSON between <REPORT> tags:
<REPORT>
{
  "report_type": "string",
  "summary": "plain-language summary in 3-4 sentences",
  "findings": [{"name": "string", "value": "string", "reference": "string", "status": "normal|low|high|critical", "explanation": "string"}],
  "abnormal_count": 0,
  "recommendations": ["string"],
  "urgency": "routine|soon|urgent|emergency",
  "disclaimer": "AI Clinic provides informational guidance only and is not a substitute for professional medical care."
}
</REPORT>
"""

SYSTEM_IMAGE = """You are AI Clinic Image Analyzer. You will be shown a medical image (skin, eye, throat, wound, x-ray etc). Provide cautious observational analysis. Return STRICTLY JSON between <IMAGE> tags:
<IMAGE>
{
  "modality": "skin|eye|throat|wound|xray|other",
  "observations": ["short observation"],
  "possible_findings": [{"name": "string", "confidence": 0-100, "rationale": "string"}],
  "urgency": "routine|soon|urgent|emergency",
  "recommendations": ["string"],
  "disclaimer": "AI Clinic provides informational guidance only and is not a substitute for professional medical care."
}
</IMAGE>
If the image is not clearly medical, return observations: ["non_medical_image"] and urgency: routine.
"""


SYSTEM_VOICE = """You are AI Clinic Voice Analyzer. You will be given a voice transcript (text) of a patient describing symptoms (or a recorded clinical sound). Analyze respiratory/vocal markers from the description and content. Return STRICTLY JSON between <VOICE> tags:
<VOICE>
{
  "transcript": "the transcript",
  "audio_observations": ["e.g. wheezing keywords, hoarseness, cough type"],
  "possible_conditions": [{"name": "string", "confidence": 0-100}],
  "urgency": "routine|soon|urgent|emergency",
  "recommendations": ["string"],
  "disclaimer": "AI Clinic provides informational guidance only and is not a substitute for professional medical care."
}
</VOICE>
"""


def _extract_block(text: str, tag: str) -> Optional[dict]:
    m = re.search(rf"<{tag}>(.*?)</{tag}>", text, re.S | re.I)
    if not m:
        # try plain JSON fallback
        m2 = re.search(r"\{.*\}", text, re.S)
        if not m2:
            return None
        raw = m2.group(0)
    else:
        raw = m.group(1).strip()
    try:
        return json.loads(raw)
    except json.JSONDecodeError:
        # strip code fences and retry
        cleaned = re.sub(r"^```(?:json)?|```$", "", raw, flags=re.M).strip()
        try:
            return json.loads(cleaned)
        except Exception:
            return None


# ---------- Symptom Checker (chat) ----------
@router.post("/symptom-check")
async def symptom_check(body: SymptomCheckIn, user: dict = Depends(get_current_user)):
    session_id = body.session_id or f"symcheck_{user['user_id']}_{new_id()}"

    # persist user msg
    await db.symptom_chats.insert_one({
        "id": new_id(), "session_id": session_id, "user_id": user["user_id"],
        "role": "user", "content": body.message, "created_at": now_iso(),
    })

    # fetch history
    history = await db.symptom_chats.find(
        {"session_id": session_id}, {"_id": 0}
    ).sort("created_at", 1).to_list(50)
    convo = "\n".join([f"{h['role'].upper()}: {h['content']}" for h in history])

    raw = await AIProvider.reason(session_id, SYSTEM_TRIAGE, convo)
    assess = _extract_block(raw, "ASSESSMENT")
    reply_text = raw if not assess else (assess.get("summary") or "Here is my preliminary assessment.")

    await db.symptom_chats.insert_one({
        "id": new_id(), "session_id": session_id, "user_id": user["user_id"],
        "role": "assistant", "content": reply_text, "assessment": assess,
        "created_at": now_iso(),
    })
    if assess and assess.get("urgency") == "emergency":
        await notify(user["user_id"], "Emergency triage alert",
                     "AI detected potential emergency symptoms. Open the Emergency Center.",
                     kind="emergency", link="/emergency")
    return {"session_id": session_id, "reply": reply_text, "assessment": assess}


@router.get("/symptom-check/{session_id}")
async def symptom_history(session_id: str, user: dict = Depends(get_current_user)):
    msgs = await db.symptom_chats.find(
        {"session_id": session_id, "user_id": user["user_id"]}, {"_id": 0}
    ).sort("created_at", 1).to_list(200)
    return msgs


# ---------- Full Assessment Wizard ----------
@router.post("/assessment/start")
async def start_assessment(body: AssessmentStartIn, user: dict = Depends(get_current_user)):
    assessment_id = f"assess_{new_id()}"
    doc = {
        "id": assessment_id,
        "user_id": user["user_id"],
        "family_member_id": body.family_member_id,
        "demographics": {"age": body.age, "gender": body.gender},
        "chief_complaint": body.chief_complaint,
        "allergies": body.allergies,
        "medications": body.medications,
        "conditions": body.conditions,
        "messages": [],
        "attachments": [],
        "status": "in_progress",
        "result": None,
        "created_at": now_iso(),
    }
    await db.assessments.insert_one(doc)

    sys_prompt = SYSTEM_TRIAGE + f"\n\nPATIENT CONTEXT:\nAge: {body.age}\nGender: {body.gender}\nAllergies: {', '.join(body.allergies) or 'none'}\nMedications: {', '.join(body.medications) or 'none'}\nConditions: {', '.join(body.conditions) or 'none'}\nChief complaint: {body.chief_complaint}"

    raw = await AIProvider.reason(assessment_id, sys_prompt, "Begin the structured assessment. Ask the first clarifying question.")
    assess = _extract_block(raw, "ASSESSMENT")
    await db.assessments.update_one(
        {"id": assessment_id},
        {"$push": {"messages": {"role": "assistant", "content": raw, "at": now_iso()}}},
    )
    return {"assessment_id": assessment_id, "reply": raw, "assessment": assess}


@router.post("/assessment/turn")
async def assessment_turn(body: AssessmentTurnIn, user: dict = Depends(get_current_user)):
    a = await db.assessments.find_one({"id": body.assessment_id, "user_id": user["user_id"]}, {"_id": 0})
    if not a:
        raise HTTPException(404, "Assessment not found")
    await db.assessments.update_one(
        {"id": body.assessment_id},
        {"$push": {"messages": {"role": "user", "content": body.user_message, "at": now_iso()}}},
    )
    ctx = a["demographics"]
    sys_prompt = SYSTEM_TRIAGE + f"\n\nPATIENT CONTEXT:\nAge: {ctx.get('age')}\nGender: {ctx.get('gender')}\nAllergies: {', '.join(a.get('allergies', [])) or 'none'}\nConditions: {', '.join(a.get('conditions', [])) or 'none'}"

    msgs = (a.get("messages") or []) + [{"role": "user", "content": body.user_message}]
    convo = f"Chief complaint: {a['chief_complaint']}\n" + "\n".join(
        [f"{m['role'].upper()}: {m['content']}" for m in msgs[-12:]]
    )
    raw = await AIProvider.reason(body.assessment_id, sys_prompt, convo)
    assess = _extract_block(raw, "ASSESSMENT")
    update_fields = {"$push": {"messages": {"role": "assistant", "content": raw, "at": now_iso()}}}
    if assess:
        update_fields["$set"] = {"result": assess, "status": "complete", "completed_at": now_iso()}
        if assess.get("urgency") == "emergency":
            await notify(user["user_id"], "Emergency triage alert",
                         "AI detected potential emergency symptoms. Open Emergency Center.",
                         kind="emergency", link="/emergency")
        # save to health timeline
        await db.health_records.insert_one({
            "id": new_id(),
            "user_id": user["user_id"],
            "title": f"AI Assessment — {a['chief_complaint']}",
            "category": "consultation",
            "summary": assess.get("summary"),
            "date": now_iso(),
            "ai_result": assess,
            "tags": ["ai-assessment"],
            "created_at": now_iso(),
        })
    await db.assessments.update_one({"id": body.assessment_id}, update_fields)
    await audit(user["user_id"], "ai.assessment.turn", body.assessment_id)
    return {"assessment_id": body.assessment_id, "reply": raw, "assessment": assess}


@router.get("/assessment/{aid}")
async def get_assessment(aid: str, user: dict = Depends(get_current_user)):
    a = await db.assessments.find_one({"id": aid, "user_id": user["user_id"]}, {"_id": 0})
    if not a:
        raise HTTPException(404, "Not found")
    return a


@router.get("/assessments")
async def list_assessments(user: dict = Depends(get_current_user)):
    out = await db.assessments.find({"user_id": user["user_id"]}, {"_id": 0}).sort("created_at", -1).to_list(50)
    return out


# ---------- Medical Report Analyzer (PDF or image) ----------
@router.post("/report-analyze")
async def report_analyze(file: UploadFile = File(...), user: dict = Depends(get_current_user)):
    data = await file.read()
    if len(data) > 25 * 1024 * 1024:
        raise HTTPException(413, "File too large (max 25MB)")
    ext = (file.filename.rsplit(".", 1)[-1] if "." in file.filename else "bin").lower()
    storage_path = f"{APP_NAME}/reports/{user['user_id']}/{new_id()}.{ext}"
    result = put_object(storage_path, data, file.content_type or "application/octet-stream")

    text_content = ""
    images = []
    if ext == "pdf":
        try:
            with tempfile.NamedTemporaryFile(suffix=".pdf", delete=False) as tmp:
                tmp.write(data)
                tmp.flush()
                reader = PdfReader(tmp.name)
                for page in reader.pages[:15]:
                    text_content += (page.extract_text() or "") + "\n"
            os.unlink(tmp.name)
        except Exception as e:
            logger.warning(f"PDF parse failed: {e}")
    elif ext in ("png", "jpg", "jpeg", "webp"):
        images.append(ImageContent(image_base64=base64.b64encode(data).decode()))
    else:
        try:
            text_content = data.decode("utf-8", errors="ignore")
        except Exception:
            text_content = ""

    user_text = "Analyze the following medical report carefully.\n\n" + (text_content[:8000] if text_content else "(no text extracted — see image)")
    raw = await AIProvider.reason(f"report_{new_id()}", SYSTEM_REPORT, user_text, images=images or None)
    parsed = _extract_block(raw, "REPORT") or {"summary": raw[:500], "findings": [], "abnormal_count": 0,
                                                "recommendations": [], "urgency": "routine",
                                                "disclaimer": "AI guidance only."}

    record_id = new_id()
    await db.report_analyses.insert_one({
        "id": record_id,
        "user_id": user["user_id"],
        "filename": file.filename,
        "storage_path": result["path"],
        "content_type": file.content_type,
        "size": result["size"],
        "raw_text": text_content[:20000],
        "ai_result": parsed,
        "created_at": now_iso(),
    })
    # save to health timeline
    await db.health_records.insert_one({
        "id": new_id(),
        "user_id": user["user_id"],
        "title": f"Report: {file.filename}",
        "category": "lab",
        "summary": parsed.get("summary"),
        "date": now_iso(),
        "file_path": result["path"],
        "ai_result": parsed,
        "tags": ["report"],
        "created_at": now_iso(),
    })
    await audit(user["user_id"], "ai.report.analyze", record_id)
    return {"id": record_id, "result": parsed}


@router.get("/report-analyses")
async def list_reports(user: dict = Depends(get_current_user)):
    out = await db.report_analyses.find(
        {"user_id": user["user_id"]}, {"_id": 0, "raw_text": 0}
    ).sort("created_at", -1).to_list(50)
    return out


# ---------- Image Analyzer ----------
@router.post("/image-analyze")
async def image_analyze(
    modality: str = Form("skin"),
    file: UploadFile = File(...),
    user: dict = Depends(get_current_user),
):
    data = await file.read()
    if len(data) > 10 * 1024 * 1024:
        raise HTTPException(413, "Image too large (max 10MB)")
    ext = (file.filename.rsplit(".", 1)[-1] if "." in file.filename else "png").lower()
    if ext not in ("png", "jpg", "jpeg", "webp"):
        raise HTTPException(415, "Only PNG/JPG/WEBP images supported")
    storage_path = f"{APP_NAME}/images/{user['user_id']}/{new_id()}.{ext}"
    result = put_object(storage_path, data, file.content_type or "image/png")
    img = ImageContent(image_base64=base64.b64encode(data).decode())

    prompt = f"Analyze this {modality} image. Provide observations only."
    raw = await AIProvider.reason(f"img_{new_id()}", SYSTEM_IMAGE, prompt, images=[img])
    parsed = _extract_block(raw, "IMAGE") or {"modality": modality, "observations": [raw[:500]],
                                              "possible_findings": [], "urgency": "routine",
                                              "recommendations": [], "disclaimer": "AI guidance only."}

    record_id = new_id()
    await db.image_analyses.insert_one({
        "id": record_id,
        "user_id": user["user_id"],
        "modality": modality,
        "filename": file.filename,
        "storage_path": result["path"],
        "ai_result": parsed,
        "created_at": now_iso(),
    })
    await db.health_records.insert_one({
        "id": new_id(),
        "user_id": user["user_id"],
        "title": f"Image scan: {modality}",
        "category": "imaging",
        "summary": ", ".join(parsed.get("observations", []))[:300] if isinstance(parsed.get("observations"), list) else None,
        "date": now_iso(),
        "file_path": result["path"],
        "ai_result": parsed,
        "tags": ["image", modality],
        "created_at": now_iso(),
    })
    if parsed.get("urgency") == "emergency":
        await notify(user["user_id"], "Image AI flagged emergency",
                     "Your medical image shows urgent indicators. Please seek immediate care.",
                     kind="emergency", link="/emergency")
    await audit(user["user_id"], "ai.image.analyze", record_id)
    return {"id": record_id, "result": parsed}


@router.get("/image-analyses")
async def list_images(user: dict = Depends(get_current_user)):
    out = await db.image_analyses.find({"user_id": user["user_id"]}, {"_id": 0}).sort("created_at", -1).to_list(50)
    return out


# ---------- Voice Analyzer ----------
@router.post("/voice-analyze")
async def voice_analyze(
    transcript: str = Form(""),
    file: Optional[UploadFile] = File(None),
    user: dict = Depends(get_current_user),
):
    storage_path = None
    if file is not None:
        data = await file.read()
        if len(data) > 5 * 1024 * 1024:
            raise HTTPException(413, "Audio too large (max 5MB)")
        ext = (file.filename.rsplit(".", 1)[-1] if "." in file.filename else "webm").lower()
        storage_path = f"{APP_NAME}/voice/{user['user_id']}/{new_id()}.{ext}"
        put_object(storage_path, data, file.content_type or "audio/webm")

    if not transcript and not storage_path:
        raise HTTPException(400, "Provide a transcript or an audio file")

    prompt = f"Patient voice transcript:\n{transcript or '(audio uploaded — analyze the described symptoms)'}"
    raw = await AIProvider.reason(f"voice_{new_id()}", SYSTEM_VOICE, prompt)
    parsed = _extract_block(raw, "VOICE") or {
        "transcript": transcript,
        "audio_observations": [], "possible_conditions": [],
        "urgency": "routine", "recommendations": [],
        "disclaimer": "AI guidance only.",
    }

    record_id = new_id()
    await db.voice_analyses.insert_one({
        "id": record_id,
        "user_id": user["user_id"],
        "transcript": transcript,
        "storage_path": storage_path,
        "ai_result": parsed,
        "created_at": now_iso(),
    })
    await audit(user["user_id"], "ai.voice.analyze", record_id)
    return {"id": record_id, "result": parsed}


@router.get("/voice-analyses")
async def list_voice(user: dict = Depends(get_current_user)):
    out = await db.voice_analyses.find({"user_id": user["user_id"]}, {"_id": 0}).sort("created_at", -1).to_list(50)
    return out


# ---------- Emergency Triage ----------
@router.post("/emergency-check")
async def emergency_check(body: EmergencyCheckIn, user: dict = Depends(get_current_user)):
    sys = """You are AI Clinic Emergency Triage. Given a list of acute symptoms and severity, return STRICTLY JSON between <EMERGENCY> tags:
<EMERGENCY>
{
  "verdict": "call_911|er_now|urgent_care|self_care",
  "summary": "1-2 sentences",
  "red_flags": ["string"],
  "immediate_steps": ["step1", "step2"],
  "wait_no_more_than": "0 min|30 min|2 hours|24 hours",
  "disclaimer": "AI Clinic provides informational guidance only — call your local emergency number for life-threatening symptoms."
}
</EMERGENCY>"""
    text = f"Symptoms: {', '.join(body.symptoms)}\nSeverity (1-10): {body.severity}\nExtra: {body.extra or 'none'}"
    raw = await AIProvider.reason(f"er_{new_id()}", sys, text)
    parsed = _extract_block(raw, "EMERGENCY") or {
        "verdict": "urgent_care", "summary": raw[:400], "red_flags": [],
        "immediate_steps": [], "wait_no_more_than": "2 hours",
        "disclaimer": "Call your local emergency number for life-threatening symptoms.",
    }
    await db.emergency_checks.insert_one({
        "id": new_id(), "user_id": user["user_id"],
        "symptoms": body.symptoms, "severity": body.severity,
        "extra": body.extra, "result": parsed, "created_at": now_iso(),
    })
    if parsed.get("verdict") in ("call_911", "er_now"):
        await notify(user["user_id"], "Emergency triage: act now",
                     parsed.get("summary", "Seek care immediately."),
                     kind="emergency", link="/emergency")
    return parsed
