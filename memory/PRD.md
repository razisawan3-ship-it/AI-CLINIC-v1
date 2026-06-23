# AI Clinic — Product Requirements Document

## Original Problem Statement
Build a production-ready full-stack SaaS platform "AI Clinic" — an AI Healthcare Ecosystem for global deployment. Phase 2 brief: extend Phase 1 with Telemedicine (WebRTC), ePrescriptions, Doctor Portal, Clinic Portal, and Stripe Billing — no mocks, no placeholders, fully production-testable. Do NOT modify Phase 1 modules.

## Tech Stack
- **Frontend**: React 19 + TailwindCSS + ShadCN UI + Framer Motion + Recharts + Sonner + lucide-react
- **Backend**: FastAPI + Motor (async MongoDB) + emergentintegrations (LLM + Stripe) + reportlab
- **Database**: MongoDB (`MONGO_URL`, `DB_NAME=test_database`)
- **AI**: Emergent LLM key (Gemini 3.1 Pro + Claude Sonnet 4.6)
- **Real-time**: FastAPI WebSocket signaling, native browser RTCPeerConnection
- **Payments**: Stripe Checkout (test mode `sk_test_emergent`)
- **Storage**: Emergent object storage

## User Personas
- **Patient**: tracks records, gets AI assessments, books appointments, joins video consults, downloads prescriptions, manages plan & billing.
- **Family Member**: shared profile, same patient surface.
- **Doctor**: dedicated portal — inbox, patient list, consultation timeline, quick-Rx, telemed room.
- **Clinic Manager**: clinic CRUD, staff roster, daily appointment queue, 7-day analytics.
- **Super Admin / Admin**: oversight of users, AI usage, revenue, audit logs.

## Architecture
```
/app/backend
  server.py                  # FastAPI app, /api prefix, CORS
  core.py                    # Mongo, JWT auth, RBAC require_roles, storage init
  models.py                  # Pydantic models
  seed.py                    # Idempotent seed of admin/patient/doctor/clinic
  routers_auth.py            # JWT email/pw + Emergent Google OAuth
  routers_ai.py              # Symptom/Report/Image/Voice analyzers
  routers_records.py         # Health records timeline
  routers_doctors.py         # OSM doctor finder
  routers_admin.py           # Admin analytics
  routers_uploads.py         # /api/files/upload + serve
  routers_shares.py          # Clinical-report share links + QR + doctor view
  routers_telemed.py         # PHASE 2 — WS Hub + session CRUD + chat
  routers_prescriptions.py   # PHASE 2 — Rx CRUD + ReportLab PDF
  routers_doctor.py          # PHASE 2 — doctor inbox, patients, dossier
  routers_clinic.py          # PHASE 2 — clinic CRUD, queue, analytics
  routers_billing.py         # PHASE 2 — Stripe Checkout + plan limits + webhook
/app/frontend/src
  App.js                     # Routes (Phase 1 + Phase 2)
  components/AppLayout.jsx   # Role-aware nav (PATIENT/DOCTOR/CLINIC)
  components/ProtectedRoute  # JWT gate + role gate
  pages/                     # 25 page components
  lib/api.js, auth.jsx       # Axios client + auth context
```

## What's Implemented (✓ done)

### Phase 1 — Foundation [Completed Jun 2026]
- Landing, JWT + Google login (Emergent OAuth), 7-role RBAC
- Patient dashboard, AI Assessment Center (Symptom, Report, Image, Voice analyzers)
- Health Records timeline, Family Profiles
- Doctor Finder (OpenStreetMap Overpass), Appointments
- Emergency Center, Notifications, Admin Dashboard
- Clinical-report Share System (QR + password + time-limit + public doctor view)
- Glass-morphism blue/cyan/emerald theme

### Phase 2 — Clinical Operations [Completed Jun 2026]
- **Telemedicine** — WebRTC signaling via FastAPI WebSocket (`/api/telemed/ws/{sid}?token=…`), `_Hub` per-session room registry with offer/answer/ICE relay, native browser PeerConnection, in-session chat persisted to `telemed_chat`, file share via existing `/api/files/upload`, session lifecycle (scheduled → live → ended) with duration tracking.
- **ePrescription** — structured medication schema (name/dosage/frequency/duration/instructions), auto-mirrored into patient `health_records`, downloadable A4 PDF via ReportLab with branded header + medication table, cancel flow with patient notification.
- **Doctor Portal** — `/doctor` dashboard with KPI cards + 4 panels (upcoming appts, shared reports, telemed sessions, recent Rx); `/doctor/patients` searchable list; `/doctor/patients/{id}` full consultation dossier (timeline, AI activity stats, appointments, prescriptions) + quick-Rx modal.
- **Clinic Portal** — create-clinic empty state, staff roster (add doctors by email, role bump), today's queue across all clinic doctors, 7-day appts+Rx area chart (recharts), KPI grid.
- **Billing** — Stripe Checkout via `emergentintegrations.payments.stripe.checkout`; 4 server-side fixed packages (Premium $19, Family $39, Doctor Pro $49, Clinic $249); 30-day rolling per-plan AI usage quotas; secure status polling on return from Stripe; idempotent webhook at `/api/webhook/stripe`; `payment_transactions` collection.

## Test Coverage
- `/app/backend/tests/test_phase2.py` — 23 tests covering all 5 Phase 2 modules + WebSocket signaling
- Iteration 1 + 2 (Phase 1) and iteration 3 (Phase 2): all green

## Seeded Test Accounts
| Role | Email | Password |
|---|---|---|
| Super Admin | admin@clinic.com | password |
| Patient | patient@clinic.com | password |
| Doctor | doctor@clinic.com | password |
| Clinic Manager | clinic@clinic.com | password |

Stripe test card: `4242 4242 4242 4242` · any future expiry · any CVC.

## Prioritised Backlog

### P0 (next sprint)
- **Real-time notifications via WebSocket** (currently 30s poll — already structurally ready).
- **Cron + webhook plan-renewal** — re-validate `paid_until` and re-charge or downgrade.

### P1
- **Doctor calendar with availability slots** — replace ad-hoc scheduled_at with a proper booking grid.
- **Insurance / claim attachment** on prescriptions and consultations.
- **Multi-language i18n** for global deployment (currently English-only).
- **Push notifications** (web push API + service worker).

### P2
- **Whitelabel** — per-clinic branding (logo, primary color) for Enterprise plan.
- **Two-factor auth** (TOTP) per the original spec.
- **Compliance hardening** — HIPAA/GDPR audit logging export, BAA-ready S3 storage tier.
- **Horizontal-scale WebSocket** — swap in-process telemed `_Hub` for Redis pub/sub.

## Operational Notes
- Backend ALWAYS prefixed with `/api`; frontend uses `process.env.REACT_APP_BACKEND_URL`.
- Backend binds `0.0.0.0:8001`; supervised by supervisord (`sudo supervisorctl restart backend`).
- WS URL pattern: `wss://<host>/api/telemed/ws/{sid}?token=<jwt>`.
- Stripe webhook at `POST /api/webhook/stripe` (idempotent on `session_id`).
- Object-storage uploads at `POST /api/files/upload`, served via `GET /api/files/{id}/download`.
