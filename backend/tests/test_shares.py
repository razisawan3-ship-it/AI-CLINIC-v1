"""Clinical Report Sharing System backend tests."""
import os
import time
import requests
import pytest

BASE_URL = os.environ.get("REACT_APP_BACKEND_URL", "https://clinic-ai-platform-1.preview.emergentagent.com").rstrip("/")
API = f"{BASE_URL}/api"


# --- helpers ------------------------------------------------------------------
def _login(email, password):
    r = requests.post(f"{API}/auth/login", json={"email": email, "password": password}, timeout=20)
    r.raise_for_status()
    return r.json()["access_token"]


@pytest.fixture(scope="module")
def token():
    return _login("patient@clinic.com", "password")


@pytest.fixture(scope="module")
def auth(token):
    return {"Authorization": f"Bearer {token}", "Content-Type": "application/json"}


@pytest.fixture(scope="module")
def image_source(auth):
    """Ensure there is an image_analysis to share. Try existing first then create one."""
    # Look at history endpoints — fallback: run a tiny image-analyze.
    # Try a known list endpoint pattern
    for path in ["/ai/image-analyses", "/ai/history/image", "/image-analyses"]:
        r = requests.get(f"{API}{path}", headers=auth, timeout=15)
        if r.status_code == 200 and isinstance(r.json(), list) and r.json():
            return r.json()[0]["id"]
    # Otherwise: small 1x1 png base64
    import base64
    tiny_png = base64.b64decode(
        "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII="
    )
    files = {"file": ("t.png", tiny_png, "image/png")}
    r = requests.post(f"{API}/ai/image-analyze", headers={"Authorization": auth["Authorization"]},
                      files=files, data={"modality": "skin", "notes": "TEST_shares"}, timeout=120)
    assert r.status_code == 200, f"Could not create image analysis: {r.status_code} {r.text[:200]}"
    return r.json()["id"]


# --- 1: create share (no password) -------------------------------------------
def test_create_share_no_password(auth, image_source):
    body = {"source_kind": "image", "source_id": image_source, "expiry_hours": 24,
            "doctor_name": "Dr. Tester"}
    r = requests.post(f"{API}/shares", headers=auth, json=body, timeout=20)
    assert r.status_code == 200, r.text
    j = r.json()
    for k in ("id", "token", "url", "path", "qr", "expires_at", "password_protected"):
        assert k in j, f"missing {k}"
    assert j["password_protected"] is False
    assert j["url"].startswith("https://") and "/shared/" in j["url"]
    assert j["qr"].startswith("data:image/png;base64,")
    pytest.no_pwd = j


def test_create_share_with_password(auth, image_source):
    body = {"source_kind": "image", "source_id": image_source, "expiry_hours": 24,
            "password": "doc1234", "doctor_name": "Dr. Tester"}
    r = requests.post(f"{API}/shares", headers=auth, json=body, timeout=20)
    assert r.status_code == 200, r.text
    j = r.json()
    assert j["password_protected"] is True
    pytest.with_pwd = j


# --- 2: public access ---------------------------------------------------------
def test_public_access_no_password():
    s = pytest.no_pwd
    r = requests.post(f"{API}/public/share/access", json={"token": s["token"]}, timeout=20)
    assert r.status_code == 200, r.text
    j = r.json()
    assert j.get("requires_password") is False
    assert "patient" in j and "source" in j and "timeline" in j and "notes" in j


def test_public_access_password_required():
    s = pytest.with_pwd
    # without password
    r = requests.post(f"{API}/public/share/access", json={"token": s["token"]}, timeout=20)
    assert r.status_code == 200, r.text
    assert r.json().get("requires_password") is True

    # wrong password
    r2 = requests.post(f"{API}/public/share/access",
                       json={"token": s["token"], "password": "wrong"}, timeout=20)
    assert r2.status_code == 401, r2.text

    # correct password
    r3 = requests.post(f"{API}/public/share/access",
                       json={"token": s["token"], "password": "doc1234"}, timeout=20)
    assert r3.status_code == 200, r3.text
    j = r3.json()
    assert j.get("requires_password") is False
    assert "patient" in j and "source" in j


# --- 3: expired share returns 410 ---------------------------------------------
def test_expired_share_returns_410(auth, image_source):
    # create one with 1h then mutate expires_at backwards via revoke trick? Simplest: create then call DB directly?
    # We don't have direct DB. Instead create with min 1h then patch via revoking is different.
    # Trick: create then use a past expires_at? API enforces >=1. So we revoke and check 410, expired tested via revoke path covered separately.
    # We'll simulate expired by creating then calling DELETE? No, that's revoked, different status string.
    # Use direct mongo via the backend? No access. Skip if cannot manipulate.
    pytest.skip("Cannot force expiry without direct DB write; revocation 410 covered in test_revoke_share")


# --- 4: revoked share -> access 410 -------------------------------------------
def test_revoke_then_access_410(auth, image_source):
    # make a throwaway share
    body = {"source_kind": "image", "source_id": image_source, "expiry_hours": 2}
    r = requests.post(f"{API}/shares", headers=auth, json=body, timeout=20)
    j = r.json()
    sid, tok = j["id"], j["token"]
    rev = requests.delete(f"{API}/shares/{sid}", headers=auth, timeout=15)
    assert rev.status_code == 200, rev.text
    r2 = requests.post(f"{API}/public/share/access", json={"token": tok}, timeout=15)
    assert r2.status_code == 410, r2.text


# --- 5: add doctor note + notify ---------------------------------------------
def test_add_doctor_note():
    s = pytest.no_pwd
    r = requests.post(f"{API}/public/share/note",
                      json={"token": s["token"], "author_name": "Dr. Tester",
                            "note": "TEST_note please call back."}, timeout=15)
    assert r.status_code == 200, r.text
    j = r.json()
    assert j["author_name"] == "Dr. Tester"
    assert j["note"].startswith("TEST_note")
    # verify share.note_count incremented via list
    # (auth not in scope here; covered indirectly by audit + reload via access)


# --- 6: PDF download ---------------------------------------------------------
def test_public_pdf():
    s = pytest.no_pwd
    r = requests.post(f"{API}/public/share/pdf", json={"token": s["token"]}, timeout=60)
    assert r.status_code == 200, r.text[:200]
    assert r.headers.get("content-type", "").startswith("application/pdf")
    assert len(r.content) > 1024


# --- 7: audit log -----------------------------------------------------------
def test_audit_log(auth):
    s = pytest.no_pwd
    r = requests.get(f"{API}/shares/{s['id']}/audit", headers=auth, timeout=15)
    assert r.status_code == 200, r.text
    logs = r.json()
    statuses = {x.get("status") for x in logs}
    assert "success" in statuses
    assert "note_added" in statuses
    assert "pdf_downloaded" in statuses


# --- 8: list shows note_count ------------------------------------------------
def test_list_shares_has_counts(auth):
    r = requests.get(f"{API}/shares", headers=auth, timeout=15)
    assert r.status_code == 200, r.text
    items = r.json()
    ids = {x["id"] for x in items}
    assert pytest.no_pwd["id"] in ids
    for x in items:
        if x["id"] == pytest.no_pwd["id"]:
            assert x.get("note_count", 0) >= 1
            assert x.get("access_count", 0) >= 1
