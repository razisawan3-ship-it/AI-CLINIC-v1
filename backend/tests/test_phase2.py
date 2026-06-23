"""Phase 2 backend tests: Telemedicine, Prescriptions, Doctor Portal, Clinic, Billing.

Run with:
  pytest /app/backend/tests/test_phase2.py -v --tb=short \
    --junitxml=/app/test_reports/pytest/phase2_results.xml
"""
import os
import asyncio
import pytest
import requests
import websockets
import json

BASE_URL = os.environ.get("REACT_APP_BACKEND_URL", "https://clinic-ai-platform-1.preview.emergentagent.com").rstrip("/")
API = f"{BASE_URL}/api"

PATIENT = ("patient@clinic.com", "password")
DOCTOR = ("doctor@clinic.com", "password")
CLINIC = ("clinic@clinic.com", "password")


def _login(email, password):
    r = requests.post(f"{API}/auth/login", json={"email": email, "password": password}, timeout=30)
    assert r.status_code == 200, f"login {email} failed: {r.status_code} {r.text}"
    data = r.json()
    return data["access_token"], data["user"]


@pytest.fixture(scope="session")
def patient_auth():
    tok, u = _login(*PATIENT)
    return {"Authorization": f"Bearer {tok}"}, u


@pytest.fixture(scope="session")
def doctor_auth():
    tok, u = _login(*DOCTOR)
    return {"Authorization": f"Bearer {tok}"}, u


@pytest.fixture(scope="session")
def clinic_auth():
    tok, u = _login(*CLINIC)
    return {"Authorization": f"Bearer {tok}"}, u


# Shared state for inter-dependent tests
state = {}


# ---------------- TELEMEDICINE ----------------
class TestTelemed:
    def test_create_session_as_patient(self, patient_auth):
        h, _ = patient_auth
        r = requests.post(f"{API}/telemed/sessions", headers=h, json={"title": "TEST_consult"}, timeout=20)
        assert r.status_code == 200, r.text
        d = r.json()
        assert d["id"].startswith("tm_")
        assert d["status"] == "scheduled"
        assert d["title"] == "TEST_consult"
        state["sid"] = d["id"]

    def test_get_session_returns_ws_token(self, patient_auth):
        h, _ = patient_auth
        r = requests.get(f"{API}/telemed/sessions/{state['sid']}", headers=h, timeout=20)
        assert r.status_code == 200
        d = r.json()
        assert "ws_token" in d and len(d["ws_token"]) > 20
        state["ws_token"] = d["ws_token"]

    def test_list_sessions_includes_created(self, patient_auth):
        h, _ = patient_auth
        r = requests.get(f"{API}/telemed/sessions", headers=h, timeout=20)
        assert r.status_code == 200
        ids = [s["id"] for s in r.json()]
        assert state["sid"] in ids

    def test_websocket_signaling_joined(self, patient_auth):
        ws_token = state["ws_token"]
        sid = state["sid"]
        ws_url = BASE_URL.replace("https://", "wss://").replace("http://", "ws://")
        url = f"{ws_url}/api/telemed/ws/{sid}?token={ws_token}"

        async def run():
            async with websockets.connect(url, open_timeout=20) as ws:
                first = await asyncio.wait_for(ws.recv(), timeout=15)
                msg = json.loads(first)
                assert msg["type"] == "joined"
                assert "self" in msg and msg["self"]["uid"]
                assert "peers" in msg
            return True

        ok = asyncio.run(run())
        assert ok

        # Verify session became live in DB via API
        h, _ = patient_auth
        r = requests.get(f"{API}/telemed/sessions/{sid}", headers=h, timeout=10)
        assert r.json()["status"] in ("live", "ended")

    def test_end_session(self, patient_auth):
        h, _ = patient_auth
        r = requests.post(f"{API}/telemed/sessions/{state['sid']}/end", headers=h, timeout=20)
        assert r.status_code == 200
        assert r.json().get("ok") is True
        # verify status
        r2 = requests.get(f"{API}/telemed/sessions/{state['sid']}", headers=h, timeout=10)
        assert r2.json()["status"] == "ended"


# ---------------- PRESCRIPTIONS ----------------
class TestPrescriptions:
    def test_doctor_creates_prescription_for_patient(self, doctor_auth, patient_auth):
        dh, _ = doctor_auth
        _, p_user = patient_auth
        body = {
            "patient_user_id": p_user["user_id"],
            "diagnosis": "TEST_acute_bronchitis",
            "medications": [
                {"name": "Amoxicillin", "dosage": "500mg", "frequency": "TID", "duration": "7d",
                 "instructions": "After meals"},
                {"name": "Paracetamol", "dosage": "500mg", "frequency": "QID PRN", "duration": "5d"},
            ],
            "notes": "Drink fluids",
            "follow_up_in_days": 7,
        }
        r = requests.post(f"{API}/prescriptions", headers=dh, json=body, timeout=20)
        assert r.status_code == 200, r.text
        d = r.json()
        assert d["id"].startswith("rx_")
        assert d["status"] == "active"
        assert len(d["medications"]) == 2
        assert d["patient_user_id"] == p_user["user_id"]
        state["rx_id"] = d["id"]

    def test_patient_sees_own_prescription(self, patient_auth):
        h, _ = patient_auth
        r = requests.get(f"{API}/prescriptions", headers=h, timeout=20)
        assert r.status_code == 200
        ids = [rx["id"] for rx in r.json()]
        assert state["rx_id"] in ids

    def test_doctor_sees_own_issued(self, doctor_auth):
        h, _ = doctor_auth
        r = requests.get(f"{API}/prescriptions", headers=h, timeout=20)
        assert r.status_code == 200
        ids = [rx["id"] for rx in r.json()]
        assert state["rx_id"] in ids

    def test_prescription_mirrored_in_health_records(self, patient_auth):
        h, _ = patient_auth
        r = requests.get(f"{API}/records", headers=h, timeout=20)
        assert r.status_code == 200, r.text
        recs = r.json()
        # records may be list or dict — handle both
        if isinstance(recs, dict):
            recs = recs.get("items", recs.get("records", []))
        found = any(
            (rec.get("prescription_id") == state["rx_id"]) or
            (rec.get("category") == "prescription" and state["rx_id"] in str(rec))
            for rec in recs
        )
        assert found, f"Prescription not mirrored in records. Got {len(recs)} records."

    def test_pdf_download(self, patient_auth):
        h, _ = patient_auth
        r = requests.get(f"{API}/prescriptions/{state['rx_id']}/pdf", headers=h, timeout=30)
        assert r.status_code == 200
        assert "application/pdf" in r.headers.get("content-type", "")
        assert r.content[:4] == b"%PDF"

    def test_cancel_prescription(self, doctor_auth):
        h, _ = doctor_auth
        r = requests.patch(f"{API}/prescriptions/{state['rx_id']}/cancel", headers=h, timeout=20)
        assert r.status_code == 200
        # verify
        r2 = requests.get(f"{API}/prescriptions/{state['rx_id']}", headers=h, timeout=10)
        assert r2.json()["status"] == "cancelled"


# ---------------- DOCTOR PORTAL ----------------
class TestDoctorPortal:
    def test_inbox(self, doctor_auth):
        h, _ = doctor_auth
        r = requests.get(f"{API}/doctor/inbox", headers=h, timeout=20)
        assert r.status_code == 200
        d = r.json()
        for k in ("upcoming_appointments", "telemed_sessions", "shared_reports", "recent_prescriptions"):
            assert k in d, f"missing key {k} in inbox; got {list(d.keys())}"

    def test_patients_list_contains_demo(self, doctor_auth, patient_auth):
        h, _ = doctor_auth
        _, p_user = patient_auth
        r = requests.get(f"{API}/doctor/patients", headers=h, timeout=20)
        assert r.status_code == 200
        patients = r.json()
        ids = [p.get("user_id") for p in patients]
        assert p_user["user_id"] in ids

    def test_patient_dossier(self, doctor_auth, patient_auth):
        h, _ = doctor_auth
        _, p_user = patient_auth
        r = requests.get(f"{API}/doctor/patients/{p_user['user_id']}", headers=h, timeout=30)
        assert r.status_code == 200
        d = r.json()
        for k in ("patient", "records", "assessments", "reports", "images", "appointments", "prescriptions", "family"):
            assert k in d, f"missing key {k}; got {list(d.keys())}"


# ---------------- CLINIC PORTAL ----------------
class TestClinic:
    def test_clinic_me_initial(self, clinic_auth):
        h, _ = clinic_auth
        r = requests.get(f"{API}/clinic/me", headers=h, timeout=20)
        assert r.status_code == 200
        state["clinic_me_initial"] = r.json()

    def test_create_clinic_idempotent(self, clinic_auth):
        h, _ = clinic_auth
        body = {"name": "TEST_City_Clinic", "address": "100 Test St", "phone": "+10000000000"}
        r = requests.post(f"{API}/clinic", headers=h, json=body, timeout=20)
        assert r.status_code in (200, 201, 409), r.text

    def test_clinic_me_after_create(self, clinic_auth):
        h, _ = clinic_auth
        r = requests.get(f"{API}/clinic/me", headers=h, timeout=20)
        assert r.status_code == 200
        c = r.json()
        assert c is not None

    def test_queue_and_analytics(self, clinic_auth):
        h, _ = clinic_auth
        for path in ("queue", "analytics"):
            r = requests.get(f"{API}/clinic/{path}", headers=h, timeout=20)
            assert r.status_code == 200, f"{path}: {r.status_code} {r.text}"
            assert r.json() is not None

    def test_add_doctor_to_staff(self, clinic_auth):
        h, _ = clinic_auth
        body = {"email": "doctor@clinic.com", "role": "doctor"}
        r = requests.post(f"{API}/clinic/staff", headers=h, json=body, timeout=20)
        # 200/201 = added; 409 = already member (idempotent)
        assert r.status_code in (200, 201, 409), r.text


# ---------------- BILLING ----------------
class TestBilling:
    def test_plans(self, patient_auth):
        h, _ = patient_auth
        r = requests.get(f"{API}/billing/plans", headers=h, timeout=20)
        assert r.status_code == 200
        plans = r.json()
        ids = {p["id"] for p in plans}
        assert {"patient_premium", "patient_family", "doctor_pro", "clinic"}.issubset(ids)

    def test_billing_me(self, patient_auth):
        h, _ = patient_auth
        r = requests.get(f"{API}/billing/me", headers=h, timeout=20)
        assert r.status_code == 200
        d = r.json()
        assert d["plan"] == "free"
        assert "limits" in d and "usage_30d" in d

    def test_checkout(self, patient_auth):
        h, _ = patient_auth
        body = {"package_id": "patient_premium",
                "origin_url": "https://clinic-ai-platform-1.preview.emergentagent.com"}
        r = requests.post(f"{API}/billing/checkout", headers=h, json=body, timeout=30)
        assert r.status_code == 200, r.text
        d = r.json()
        assert "checkout.stripe.com" in d["url"], d
        assert d["session_id"].startswith("cs_test_")

    def test_usage_check(self, patient_auth):
        h, _ = patient_auth
        r = requests.post(f"{API}/billing/usage-check?kind=symptom_check", headers=h, timeout=20)
        assert r.status_code == 200
        d = r.json()
        assert "allowed" in d
