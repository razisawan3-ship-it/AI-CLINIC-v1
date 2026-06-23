"""Backend tests for the Guided MCQ Clinical Interview Engine (Iteration 5)."""
import os
import time
import pytest
import requests

BASE_URL = os.environ.get("REACT_APP_BACKEND_URL", "").rstrip("/")
if not BASE_URL:
    # fallback to frontend/.env
    try:
        with open("/app/frontend/.env") as f:
            for line in f:
                if line.startswith("REACT_APP_BACKEND_URL="):
                    BASE_URL = line.split("=", 1)[1].strip().rstrip("/")
                    break
    except Exception:
        pass

API = f"{BASE_URL}/api"


def _login(email, password):
    r = requests.post(f"{API}/auth/login", json={"email": email, "password": password}, timeout=30)
    assert r.status_code == 200, r.text
    return r.json()["access_token"]


@pytest.fixture(scope="module")
def patient_token():
    return _login("patient@clinic.com", "password")


@pytest.fixture(scope="module")
def doctor_token():
    return _login("doctor@clinic.com", "password")


@pytest.fixture(scope="module")
def clinic_token():
    return _login("clinic@clinic.com", "password")


@pytest.fixture(scope="module")
def admin_token():
    return _login("admin@clinic.com", "password")


def _hdr(tok):
    return {"Authorization": f"Bearer {tok}"}


# ---------------- 1. start ----------------
def test_interview_start_shape(patient_token):
    r = requests.post(f"{API}/ai/interview/start",
                      json={"module": "symptom_checker", "age": 30, "gender": "female"},
                      headers=_hdr(patient_token), timeout=60)
    assert r.status_code == 200, r.text
    data = r.json()
    assert "interview_id" in data and data["interview_id"].startswith("itv_")
    mcq = data["mcq"]
    assert mcq.get("done") is False
    assert mcq.get("step") in (1, None) or isinstance(mcq.get("step"), int)
    assert "phase" in mcq
    assert "question" in mcq and isinstance(mcq["question"], str)
    assert mcq.get("type") in ("single", "multi", "slider")
    opts = mcq.get("options", [])
    if mcq.get("type") != "slider":
        assert 3 <= len(opts) <= 8, f"options length {len(opts)}"
        for o in opts:
            assert "value" in o and "label" in o


# ---------------- 2. adaptive next ----------------
def test_interview_next_adapts(patient_token):
    r = requests.post(f"{API}/ai/interview/start",
                      json={"module": "symptom_checker", "age": 30, "gender": "female"},
                      headers=_hdr(patient_token), timeout=60)
    iid = r.json()["interview_id"]
    mcq1 = r.json()["mcq"]
    first_value = (mcq1["options"][0]["value"] if mcq1.get("options") else "head")
    answer = [{
        "question": mcq1["question"],
        "phase": mcq1.get("phase", "main_symptom"),
        "type": mcq1.get("type", "single"),
        "answer": [first_value],
        "label": [mcq1["options"][0]["label"] if mcq1.get("options") else first_value],
    }]
    r2 = requests.post(f"{API}/ai/interview/next",
                       json={"interview_id": iid, "answers": answer},
                       headers=_hdr(patient_token), timeout=60)
    assert r2.status_code == 200, r2.text
    mcq2 = r2.json()["mcq"]
    # Either done OR a new question with possibly different phase
    if not mcq2.get("done"):
        assert "question" in mcq2
        assert mcq2.get("phase") != mcq1.get("phase") or mcq2["question"] != mcq1["question"], \
            "AI didn't adapt — same question/phase returned"


# ---------------- 3. multi-turn until done ----------------
def _chain_answers(token, module="symptom_checker", forced_path=None):
    # Retry start with backoff for transient AI 503
    r = None
    for _ in range(5):
        r = requests.post(f"{API}/ai/interview/start",
                          json={"module": module, "age": 35, "gender": "female"},
                          headers=_hdr(token), timeout=60)
        if r.status_code == 200 and "interview_id" in r.json():
            break
        time.sleep(8)
    assert r.status_code == 200 and "interview_id" in r.json(), f"start failed: {r.status_code} {r.text}"
    iid = r.json()["interview_id"]
    mcq = r.json()["mcq"]
    answers = []
    path = forced_path or ["chest", "24h", "moderate", "shortness_of_breath", "rest", "none"]
    for i in range(10):
        if mcq.get("done"):
            break
        if mcq.get("type") == "slider":
            ans_val = ["6"]
            ans_lbl = ["6/10 (moderate)"]
        else:
            opts = mcq.get("options", [])
            chosen = None
            if forced_path and i < len(forced_path):
                # try exact match
                for o in opts:
                    if forced_path[i] in (o.get("value", "").lower(), o.get("label", "").lower()):
                        chosen = o
                        break
            if chosen is None and opts:
                # try keyword from path
                for kw in path:
                    for o in opts:
                        if kw in o.get("value", "").lower() or kw in o.get("label", "").lower():
                            chosen = o
                            break
                    if chosen:
                        break
            if chosen is None and opts:
                chosen = opts[0]
            if chosen is None:
                chosen = {"value": "yes", "label": "Yes"}
            ans_val = [chosen["value"]]
            ans_lbl = [chosen.get("label", chosen["value"])]
        answers.append({
            "question": mcq["question"],
            "phase": mcq.get("phase", "step"),
            "type": mcq.get("type", "single"),
            "answer": ans_val,
            "label": ans_lbl,
        })
        # Retry once on transient 503 (AI provider throttle)
        last_resp = None
        for attempt in range(3):
            rn = requests.post(f"{API}/ai/interview/next",
                               json={"interview_id": iid, "answers": answers},
                               headers=_hdr(token), timeout=60)
            last_resp = rn
            if rn.status_code == 200:
                break
            time.sleep(5)
        assert last_resp.status_code == 200, last_resp.text
        mcq = last_resp.json()["mcq"]
        time.sleep(1)
    return iid, answers, mcq


def test_interview_done_within_10_turns(patient_token):
    iid, answers, mcq = _chain_answers(patient_token)
    assert mcq.get("done") is True, f"interview never reached done in 10 turns: {mcq}"
    assert len(answers) <= 10


# ---------------- 4. finalize ----------------
def test_interview_finalize_with_and_without_notes(patient_token):
    iid, answers, mcq = _chain_answers(patient_token)
    # finalize without notes
    rf = requests.post(f"{API}/ai/interview/finalize",
                       json={"interview_id": iid, "answers": answers},
                       headers=_hdr(patient_token), timeout=120)
    assert rf.status_code == 200, rf.text
    ass = rf.json().get("assessment")
    assert ass is not None, f"assessment missing in finalize: {rf.json()}"
    for key in ("summary", "possible_conditions", "risk_score", "urgency", "recommendations", "ai_disclaimer"):
        assert key in ass, f"missing key {key} in assessment"
    assert ass["urgency"] in ("routine", "soon", "urgent", "emergency")
    assert isinstance(ass["risk_score"], (int, float))
    assert 0 <= ass["risk_score"] <= 100
    assert isinstance(ass["possible_conditions"], list)
    if ass["possible_conditions"]:
        c = ass["possible_conditions"][0]
        for k in ("name", "confidence", "rationale"):
            assert k in c

    # finalize again WITH notes (fresh interview)
    iid2, answers2, _ = _chain_answers(patient_token)
    rf2 = requests.post(f"{API}/ai/interview/finalize",
                        json={"interview_id": iid2, "answers": answers2,
                              "notes": "wakes me up at night"},
                        headers=_hdr(patient_token), timeout=120)
    assert rf2.status_code == 200
    assert rf2.json().get("assessment") is not None


# ---------------- 5. health record + admin stats ----------------
def test_finalize_creates_health_record_and_increments_admin_stats(patient_token, admin_token):
    # baseline admin stats
    r_stats0 = requests.get(f"{API}/admin/stats", headers=_hdr(admin_token), timeout=30)
    assert r_stats0.status_code == 200
    before = r_stats0.json().get("total_assessments", 0)

    iid, answers, _ = _chain_answers(patient_token)
    rf = requests.post(f"{API}/ai/interview/finalize",
                       json={"interview_id": iid, "answers": answers},
                       headers=_hdr(patient_token), timeout=120)
    assert rf.status_code == 200
    assert rf.json().get("assessment") is not None

    # records
    rec = requests.get(f"{API}/records/", headers=_hdr(patient_token), timeout=30)
    assert rec.status_code == 200
    records = rec.json()
    found = [r for r in records if "ai-interview" in (r.get("tags") or [])
             and r.get("category") == "consultation"]
    assert found, "No health_record tagged ai-interview found after finalize"

    # admin stats incremented
    r_stats1 = requests.get(f"{API}/admin/stats", headers=_hdr(admin_token), timeout=30)
    after = r_stats1.json().get("total_assessments", 0)
    assert after >= before + 1, f"total_assessments did not increment ({before} -> {after})"


# ---------------- 6. GET endpoints ----------------
def test_get_interview_and_list(patient_token):
    r = None
    for _ in range(5):
        r = requests.post(f"{API}/ai/interview/start",
                          json={"module": "symptom_checker", "age": 30, "gender": "female"},
                          headers=_hdr(patient_token), timeout=60)
        if r.status_code == 200 and "interview_id" in r.json():
            break
        time.sleep(8)
    iid = r.json()["interview_id"]
    g = requests.get(f"{API}/ai/interview/{iid}", headers=_hdr(patient_token), timeout=30)
    assert g.status_code == 200
    data = g.json()
    assert data["id"] == iid
    assert "answers" in data

    lst = requests.get(f"{API}/ai/interviews", headers=_hdr(patient_token), timeout=30)
    assert lst.status_code == 200
    assert any(x.get("id") == iid for x in lst.json())


# ---------------- 7. RBAC ----------------
def test_unauthenticated_blocked():
    r = requests.post(f"{API}/ai/interview/start", json={"module": "symptom_checker"}, timeout=15)
    assert r.status_code in (401, 403)


def test_doctor_and_clinic_can_start_interview(doctor_token, clinic_token):
    for tok in (doctor_token, clinic_token):
        r = None
        for _ in range(5):
            r = requests.post(f"{API}/ai/interview/start",
                              json={"module": "symptom_checker", "age": 40, "gender": "male"},
                              headers=_hdr(tok), timeout=60)
            if r.status_code == 200:
                break
            time.sleep(8)
        assert r.status_code == 200, f"non-patient role got {r.status_code}: {r.text}"
        assert r.json()["interview_id"].startswith("itv_")
