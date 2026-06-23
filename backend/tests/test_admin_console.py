"""Admin Console (iteration 4) backend regression tests.

Covers all newly added /api/admin/* endpoints + RBAC enforcement for
patient and doctor roles. Idempotent — uses seeded credentials only.
"""
import os
import pytest
import requests

BASE = os.environ["REACT_APP_BACKEND_URL"].rstrip("/")
API = f"{BASE}/api"


def _login(email, password="password"):
    r = requests.post(f"{API}/auth/login", json={"email": email, "password": password}, timeout=20)
    assert r.status_code == 200, f"login failed for {email}: {r.status_code} {r.text}"
    return r.json()["access_token"]


@pytest.fixture(scope="module")
def admin_h():
    return {"Authorization": f"Bearer {_login('admin@clinic.com')}"}


@pytest.fixture(scope="module")
def patient_h():
    return {"Authorization": f"Bearer {_login('patient@clinic.com')}"}


@pytest.fixture(scope="module")
def doctor_h():
    return {"Authorization": f"Bearer {_login('doctor@clinic.com')}"}


# ---------- ADMIN endpoints – happy path ----------
class TestAdminEndpoints:
    def test_stats(self, admin_h):
        r = requests.get(f"{API}/admin/stats", headers=admin_h, timeout=20)
        assert r.status_code == 200
        d = r.json()
        for k in ("mrr", "arr", "paid_users", "total_clinics", "total_telemed", "total_prescriptions"):
            assert k in d, f"missing key {k}"

    def test_revenue_series(self, admin_h):
        r = requests.get(f"{API}/admin/revenue-series", params={"months": 12}, headers=admin_h, timeout=20)
        assert r.status_code == 200
        arr = r.json()
        assert isinstance(arr, list) and len(arr) == 12
        assert "month" in arr[0] and "revenue" in arr[0]

    def test_plan_distribution(self, admin_h):
        r = requests.get(f"{API}/admin/plan-distribution", headers=admin_h, timeout=20)
        assert r.status_code == 200
        arr = r.json()
        assert isinstance(arr, list) and len(arr) == 5
        plans = {x["plan"] for x in arr}
        assert plans == {"free", "premium", "family", "pro", "clinic"}

    def test_clinics(self, admin_h):
        r = requests.get(f"{API}/admin/clinics", headers=admin_h, timeout=20)
        assert r.status_code == 200
        arr = r.json()
        assert isinstance(arr, list)
        if arr:
            c = arr[0]
            for k in ("doctor_count", "appointments_total", "prescriptions_total"):
                assert k in c
        # Check Northgate Health presence
        names = [c.get("name") for c in arr]
        nh = next((c for c in arr if c.get("name") == "Northgate Health"), None)
        assert nh is not None, f"Northgate Health missing. Got: {names}"
        assert nh["doctor_count"] > 0
        assert nh["prescriptions_total"] >= 4

    def test_doctors(self, admin_h):
        r = requests.get(f"{API}/admin/doctors", headers=admin_h, timeout=20)
        assert r.status_code == 200
        arr = r.json()
        assert isinstance(arr, list)
        if arr:
            for k in ("prescriptions_total", "telemed_total", "appointments_total"):
                assert k in arr[0]

    def test_payments(self, admin_h):
        r = requests.get(f"{API}/admin/payments", params={"limit": 100}, headers=admin_h, timeout=20)
        assert r.status_code == 200
        assert isinstance(r.json(), list)

    def test_subscriptions(self, admin_h):
        r = requests.get(f"{API}/admin/subscriptions", headers=admin_h, timeout=20)
        assert r.status_code == 200
        assert isinstance(r.json(), list)

    def test_system_health(self, admin_h):
        r = requests.get(f"{API}/admin/system-health", headers=admin_h, timeout=20)
        assert r.status_code == 200
        d = r.json()
        assert "db_ok" in d and "db_ping_ms" in d and "collection_counts" in d
        assert d["db_ok"] is True
        assert len(d["collection_counts"]) >= 10

    def test_support_tickets_seed(self, admin_h):
        s = requests.post(f"{API}/admin/support-tickets/seed", headers=admin_h, timeout=20)
        assert s.status_code == 200
        r = requests.get(f"{API}/admin/support-tickets", headers=admin_h, timeout=20)
        assert r.status_code == 200
        arr = r.json()
        assert isinstance(arr, list) and len(arr) >= 2

    def test_set_user_plan(self, admin_h):
        # Find patient uid
        u = requests.get(f"{API}/admin/users", params={"q": "patient@clinic.com"}, headers=admin_h, timeout=20).json()
        assert u, "patient user not found"
        uid = u[0]["user_id"]
        original = u[0].get("plan", "free")
        r = requests.patch(f"{API}/admin/users/{uid}/plan", params={"plan": "premium"}, headers=admin_h, timeout=20)
        assert r.status_code == 200
        # verify GET
        v = requests.get(f"{API}/admin/users", params={"q": "patient@clinic.com"}, headers=admin_h, timeout=20).json()
        assert v[0]["plan"] == "premium"
        # restore
        requests.patch(f"{API}/admin/users/{uid}/plan", params={"plan": original}, headers=admin_h, timeout=20)

    def test_emergency_queue(self, admin_h):
        r = requests.get(f"{API}/admin/emergency-queue", headers=admin_h, timeout=20)
        assert r.status_code == 200
        assert isinstance(r.json(), list)

    def test_audit_logs(self, admin_h):
        r = requests.get(f"{API}/admin/audit-logs", params={"limit": 50}, headers=admin_h, timeout=20)
        assert r.status_code == 200
        assert isinstance(r.json(), list)


# ---------- RBAC ----------
ADMIN_PROTECTED_ENDPOINTS = [
    "/admin/stats", "/admin/revenue-series", "/admin/plan-distribution",
    "/admin/clinics", "/admin/doctors", "/admin/payments",
    "/admin/subscriptions", "/admin/system-health", "/admin/audit-logs",
    "/admin/users", "/admin/emergency-queue",
]


class TestRBAC:
    @pytest.mark.parametrize("ep", ADMIN_PROTECTED_ENDPOINTS)
    def test_patient_forbidden(self, patient_h, ep):
        r = requests.get(f"{API}{ep}", headers=patient_h, timeout=20)
        assert r.status_code == 403, f"{ep} should 403 for patient, got {r.status_code}"

    @pytest.mark.parametrize("ep", ADMIN_PROTECTED_ENDPOINTS)
    def test_doctor_forbidden(self, doctor_h, ep):
        r = requests.get(f"{API}{ep}", headers=doctor_h, timeout=20)
        assert r.status_code == 403, f"{ep} should 403 for doctor, got {r.status_code}"

    def test_patient_cannot_seed_tickets(self, patient_h):
        r = requests.post(f"{API}/admin/support-tickets/seed", headers=patient_h, timeout=20)
        assert r.status_code == 403
