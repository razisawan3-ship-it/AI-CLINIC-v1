# AI Clinic — Product Requirements

## Original Problem Statement
Production-ready full-stack SaaS "AI Clinic" — a global AI Healthcare Ecosystem with 21+ modules: Landing, Auth, Patient/Doctor/Clinic/Admin dashboards, AI Assessment, Symptom Checker, Medical Report Analyzer, Image Analyzer, Voice Analyzer, Health Records, Family Profiles, Doctor Finder, Appointments, Telemedicine, Emergency Center, Prescriptions, Notifications, Billing, Audit Logs, Support, and a modular AI engine that NEVER gives definitive diagnoses (returns possible conditions + confidence + urgency + recommendations + emergency escalation).

## User Choices
- **Stack**: React + FastAPI + MongoDB (not Next.js/PostgreSQL as originally listed).
- **AI**: Gemini 3.1 Pro primary, Claude Sonnet 4.6 fallback, via Emergent Universal LLM Key.
- **Auth**: JWT email/password + Emergent-managed Google OAuth, with RBAC across 7 roles.
- **Maps**: OpenStreetMap (Leaflet + Nominatim + Overpass) behind a provider abstraction so Google Maps can be swapped in later.
- **Storage**: Emergent object storage (S3-compatible) for reports/images/voice.
- **Phase-1 deferred**: Video telemedicine, payments (Stripe scaffolding only), push notifications, white-label clinic portal.

## User Personas
- **Patient** — runs AI assessments, manages own + family records, books appointments.
- **Family member** — read access to assigned profiles.
- **Doctor** — sees own patients & appointments.
- **Clinic operator** — manages doctors/staff.
- **Admin / Super Admin** — platform analytics, user management, audit, emergency monitoring.
- **Support Agent** — handles tickets.

## What's Implemented (2026-02)
- Landing page (Organic & Earthy palette: deep forest green + sand + terracotta accents, Outfit + Manrope fonts).
- JWT auth + Emergent Google OAuth with httpOnly cookies, RBAC dependency.
- Seeded accounts: admin@clinic.com, patient@clinic.com, doctor@clinic.com (all "password").
- Patient Dashboard: greeting, quick actions, health score, risk level, upcoming appointment, AI recommendations, wellness trend chart, latest records, family overview.
- AI Assessment Wizard: 3-step demographics → chief complaint → history → AI dialogue; auto-saves to health timeline.
- Symptom Checker: chat UI with live assessment side-panel (risk score, possible conditions, recommendations, red flags).
- Medical Report Analyzer: PDF + image upload (Emergent storage); pypdf text extract; AI returns findings table + abnormal counts + urgency.
- Image Analyzer: skin/eye/throat/wound/xray/other modalities; AI vision (Gemini) → possible findings + confidence + urgency.
- Voice Analyzer: in-browser MediaRecorder + transcript fallback; AI returns audio_observations + possible conditions.
- Health Records: CRUD + category filters.
- Family Profiles: CRUD with allergies/conditions/blood group.
- Doctor Finder: real OSM Overpass nearby (multiple mirror fallback), Nominatim geocoding, Leaflet map + sortable list, OSM/OSRM directions.
- Appointments: book/cancel; notification on booking.
- Emergency Center: red-themed UI; AI emergency triage returns call_911/er_now/urgent_care/self_care verdict + immediate steps.
- Notifications inbox.
- Admin Dashboard: KPIs, 7-day usage bar chart, user search/list, audit log feed, emergency queue, system health.
- Audit logs on all key actions.
- 24/24 backend pytest tests passing.

## Prioritized Backlog (P0/P1/P2)
### P0 — Next iteration
- Telemedicine video room (LiveKit / Daily.co).
- Stripe billing for plan upgrades.
- Doctor portal (patient list, telemedicine joins, prescriptions).
- Clinic portal (staff seats, patient management, analytics).
- 2FA for admin and doctor accounts.

### P1
- Health timeline view with rich filters & PDF export.
- Push notifications (web push + email digests via SendGrid/Resend).
- Family-member shared records ACL.
- Prescription module with refill reminders.
- Internationalization (i18n) — 5 languages.

### P2
- Wearables / Apple Health integration.
- Insurance integration.
- White-label/enterprise theming.
- AI confidence calibration dashboard for admins.
