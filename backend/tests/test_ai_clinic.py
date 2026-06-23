"""End-to-end backend tests for AI Clinic.
Covers: health, auth, records, family, appointments, notifications,
AI (symptom, assessment, report, image, voice, emergency),
doctor finder, admin endpoints.
"""
import io
import os
import time
import base64
import pytest
import requests

BASE_URL = os.environ.get("REACT_APP_BACKEND_URL", "https://clinic-ai-platform-1.preview.emergentagent.com").rstrip("/")

# A small real JPEG (10x10 colored pattern) generated with PIL -> base64
# Pre-generated to avoid PIL dep; valid JPEG header + data
_JPEG_B64 = (
    "/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0a"
    "HBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/2wBDAQkJCQwLDBgNDRgyIRwhMjIyMjIy"
    "MjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjL/wAARCAAUABQDASIA"
    "AhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQA"
    "AAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3"
    "ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWm"
    "p6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/9oADAMB"
    "AAIRAxEAPwD3+iiigAooooAKKKKACiiigD//2Q=="
)


# ---------------- Health ----------------
class TestHealth:
    def test_root(self):
        r = requests.get(f"{BASE_URL}/api/", timeout=15)
        assert r.status_code == 200
        assert r.json().get("status") == "ok"

    def test_health(self):
        r = requests.get(f"{BASE_URL}/api/health", timeout=15)
        assert r.status_code == 200
        assert r.json().get("ok") is True


# ---------------- Auth ----------------
class TestAuth:
    def test_login_patient(self):
        r = requests.post(f"{BASE_URL}/api/auth/login",
                          json={"email": "patient@clinic.com", "password": "password"}, timeout=20)
        assert r.status_code == 200, r.text
        d = r.json()
        assert "access_token" in d
        assert d["user"]["role"] == "patient"

    def test_login_admin(self):
        r = requests.post(f"{BASE_URL}/api/auth/login",
                          json={"email": "admin@clinic.com", "password": "password"}, timeout=20)
        assert r.status_code == 200, r.text
        assert r.json()["user"]["role"] == "super_admin"

    def test_login_invalid(self):
        r = requests.post(f"{BASE_URL}/api/auth/login",
                          json={"email": "patient@clinic.com", "password": "wrong"}, timeout=15)
        assert r.status_code == 401

    def test_me(self, patient_client):
        r = patient_client.get(f"{BASE_URL}/api/auth/me", timeout=15)
        assert r.status_code == 200
        assert r.json()["email"] == "patient@clinic.com"


# ---------------- Records / Family / Appointments / Notifications ----------------
class TestRecords:
    def test_create_and_list_record(self, patient_client):
        payload = {"title": "TEST_Record_BP", "category": "vitals",
                   "summary": "BP 120/80", "tags": ["test"]}
        r = patient_client.post(f"{BASE_URL}/api/records", json=payload, timeout=15)
        assert r.status_code == 200, r.text
        rid = r.json()["id"]

        r2 = patient_client.get(f"{BASE_URL}/api/records", timeout=15)
        assert r2.status_code == 200
        assert any(x["id"] == rid for x in r2.json())

        patient_client.delete(f"{BASE_URL}/api/records/{rid}", timeout=15)

    def test_family_crud(self, patient_client):
        r = patient_client.post(f"{BASE_URL}/api/family", json={
            "name": "TEST_Mom", "relation": "mother", "gender": "female"
        }, timeout=15)
        assert r.status_code == 200, r.text
        fid = r.json()["id"]
        assert r.json()["name"] == "TEST_Mom"

        rl = patient_client.get(f"{BASE_URL}/api/family", timeout=15)
        assert rl.status_code == 200
        assert any(x["id"] == fid for x in rl.json())

        patient_client.delete(f"{BASE_URL}/api/family/{fid}", timeout=15)

    def test_appointments_crud(self, patient_client):
        r = patient_client.post(f"{BASE_URL}/api/appointments", json={
            "doctor_name": "Dr. TEST House",
            "specialty": "general",
            "scheduled_at": "2026-12-31T10:00:00Z",
            "mode": "in_person",
        }, timeout=15)
        assert r.status_code == 200, r.text
        aid = r.json()["id"]

        rl = patient_client.get(f"{BASE_URL}/api/appointments", timeout=15)
        assert any(x["id"] == aid for x in rl.json())

    def test_notifications_list(self, patient_client):
        r = patient_client.get(f"{BASE_URL}/api/notifications", timeout=15)
        assert r.status_code == 200
        assert isinstance(r.json(), list)

    def test_mark_all_read(self, patient_client):
        r = patient_client.post(f"{BASE_URL}/api/notifications/read-all", timeout=15)
        assert r.status_code == 200
        assert r.json().get("ok") is True


# ---------------- AI endpoints (slow) ----------------
class TestAI:
    def test_symptom_check(self, patient_client):
        r = patient_client.post(f"{BASE_URL}/api/ai/symptom-check",
                                json={"message": "I have had a mild headache for 2 days"},
                                timeout=90)
        assert r.status_code == 200, r.text
        d = r.json()
        assert "session_id" in d
        assert "reply" in d and len(d["reply"]) > 0

    def test_assessment_start(self, patient_client):
        r = patient_client.post(f"{BASE_URL}/api/ai/assessment/start", json={
            "age": 32, "gender": "male",
            "chief_complaint": "Mild headache and fatigue for 2 days",
            "allergies": [], "medications": [], "conditions": [],
        }, timeout=90)
        assert r.status_code == 200, r.text
        d = r.json()
        assert "assessment_id" in d
        assert "reply" in d and len(d["reply"]) > 0

    def test_report_analyze(self, patient_client):
        # Send a minimal JPEG so OCR path engages with images
        jpeg = base64.b64decode(_JPEG_B64)
        files = {"file": ("report.jpg", jpeg, "image/jpeg")}
        # auth header retained on session; remove json content-type for multipart
        h = {"Authorization": patient_client.headers["Authorization"]}
        r = requests.post(f"{BASE_URL}/api/ai/report-analyze",
                          headers=h, files=files, timeout=120)
        assert r.status_code == 200, r.text
        assert "result" in r.json()

    def test_image_analyze(self, patient_client):
        jpeg = base64.b64decode(_JPEG_B64)
        files = {"file": ("skin.jpg", jpeg, "image/jpeg")}
        data = {"modality": "skin"}
        h = {"Authorization": patient_client.headers["Authorization"]}
        r = requests.post(f"{BASE_URL}/api/ai/image-analyze",
                          headers=h, files=files, data=data, timeout=120)
        assert r.status_code == 200, r.text
        body = r.json()
        assert "result" in body
        assert "observations" in body["result"] or "modality" in body["result"]

    def test_voice_analyze(self, patient_client):
        h = {"Authorization": patient_client.headers["Authorization"]}
        r = requests.post(f"{BASE_URL}/api/ai/voice-analyze",
                          headers=h,
                          data={"transcript": "I have a dry cough and sore throat for 3 days"},
                          timeout=90)
        assert r.status_code == 200, r.text
        body = r.json()
        assert "result" in body
        assert "audio_observations" in body["result"]

    def test_emergency_check_severe(self, patient_client):
        r = patient_client.post(f"{BASE_URL}/api/ai/emergency-check", json={
            "symptoms": ["Chest pain", "Shortness of breath"],
            "severity": 9,
        }, timeout=90)
        assert r.status_code == 200, r.text
        body = r.json()
        assert "verdict" in body
        # For severe chest pain + SOB at 9, expect call_911 or er_now
        assert body["verdict"] in ("call_911", "er_now", "urgent_care")


# ---------------- Doctor Finder ----------------
class TestDoctors:
    def test_nearby_nyc(self, patient_client):
        # Times Square NYC
        r = patient_client.post(f"{BASE_URL}/api/doctors/nearby", json={
            "lat": 40.7580, "lng": -73.9855, "radius_m": 3000, "kind": "any"
        }, timeout=60)
        assert r.status_code == 200, r.text
        data = r.json()
        assert isinstance(data, list)
        assert len(data) > 0, "Expected at least one place in NYC"
        assert "lat" in data[0] and "lng" in data[0] and "name" in data[0]

    def test_geocode(self, patient_client):
        r = patient_client.get(f"{BASE_URL}/api/doctors/geocode",
                               params={"q": "New York"}, timeout=30)
        assert r.status_code == 200
        assert len(r.json()) >= 1


# ---------------- Admin ----------------
class TestAdmin:
    def test_stats(self, admin_client):
        r = admin_client.get(f"{BASE_URL}/api/admin/stats", timeout=20)
        assert r.status_code == 200
        d = r.json()
        assert "total_users" in d and d["total_users"] >= 1

    def test_usage_series(self, admin_client):
        r = admin_client.get(f"{BASE_URL}/api/admin/usage-series?days=7", timeout=20)
        assert r.status_code == 200
        assert len(r.json()) == 7

    def test_users_list(self, admin_client):
        r = admin_client.get(f"{BASE_URL}/api/admin/users", timeout=20)
        assert r.status_code == 200
        assert isinstance(r.json(), list)

    def test_audit_logs(self, admin_client):
        r = admin_client.get(f"{BASE_URL}/api/admin/audit-logs", timeout=20)
        assert r.status_code == 200
        assert isinstance(r.json(), list)

    def test_admin_forbidden_for_patient(self, patient_client):
        r = patient_client.get(f"{BASE_URL}/api/admin/stats", timeout=15)
        assert r.status_code in (401, 403)
