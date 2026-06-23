import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import AppLayout from "@/components/AppLayout";
import { api } from "@/lib/api";
import { Users, Calendar, Video, FileText, Pill, ArrowRight, Activity, MessageSquare, Search, ShieldCheck, Brain, ImageIcon, ClipboardList } from "lucide-react";

export function DoctorDashboard() {
  const [inbox, setInbox] = useState(null);
  const [patients, setPatients] = useState([]);
  const nav = useNavigate();
  useEffect(() => {
    api.get("/doctor/inbox").then((r) => setInbox(r.data)).catch(() => {});
    api.get("/doctor/patients").then((r) => setPatients(r.data)).catch(() => {});
  }, []);

  return (
    <AppLayout title="Doctor Dashboard">
      <div className="flex items-center justify-between mb-6">
        <div>
          <div className="text-xs font-bold uppercase tracking-widest text-primary">Doctor portal</div>
          <h2 className="mt-1 text-3xl font-bold tracking-tight">Your <span className="gradient-text">consultations</span></h2>
        </div>
        <Link to="/doctor/patients" className="inline-flex h-10 items-center gap-2 px-5 rounded-xl gradient-brand text-white font-semibold text-sm shadow-glow"><Users className="size-4" /> All patients</Link>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <KPI icon={Users} label="Patients" value={patients.length} />
        <KPI icon={Calendar} label="Upcoming appts" value={inbox?.upcoming_appointments?.length ?? "—"} />
        <KPI icon={Video} label="Live / scheduled rooms" value={inbox?.telemed_sessions?.length ?? "—"} />
        <KPI icon={Pill} label="Recent prescriptions" value={inbox?.recent_prescriptions?.length ?? "—"} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <Card title="Upcoming appointments">
            {(!inbox?.upcoming_appointments?.length) ? <Empty /> :
              <div className="space-y-2">{inbox.upcoming_appointments.map((a) => (
                <div key={a.id} className="flex items-center gap-3 p-3 rounded-2xl border border-border bg-card/60">
                  <div className="size-10 rounded-xl bg-primary/10 text-primary grid place-items-center"><Calendar className="size-4" /></div>
                  <div className="flex-1"><div className="font-semibold text-sm">{a.specialty}</div><div className="text-xs text-muted-foreground">{new Date(a.scheduled_at).toLocaleString()} · {a.mode}</div></div>
                  {a.user_id && <Link to={`/doctor/patients/${a.user_id}`} className="text-xs font-semibold text-primary inline-flex items-center gap-1">Open <ArrowRight className="size-3" /></Link>}
                </div>
              ))}</div>}
          </Card>

          <Card title="Shared reports for you">
            {(!inbox?.shared_reports?.length) ? <Empty msg="No shared reports yet. Patients can email you a clinical summary from any AI analysis." /> :
              <div className="space-y-2">{inbox.shared_reports.map((s) => (
                <div key={s.id} className="flex items-center gap-3 p-3 rounded-2xl border border-border bg-card/60">
                  <div className="size-10 rounded-xl bg-primary/10 text-primary grid place-items-center"><FileText className="size-4" /></div>
                  <div className="flex-1"><div className="font-semibold text-sm capitalize">{s.source_kind} · {s.doctor_name || "shared"}</div><div className="text-xs text-muted-foreground">{new Date(s.created_at).toLocaleString()}</div></div>
                </div>
              ))}</div>}
          </Card>
        </div>

        <div className="space-y-6">
          <Card title="Telemedicine">
            {(!inbox?.telemed_sessions?.length) ? <Empty msg="No rooms scheduled." /> :
              <div className="space-y-2">{inbox.telemed_sessions.map((s) => (
                <button key={s.id} onClick={() => nav(`/telemedicine/${s.id}`)} className="w-full text-left flex items-center gap-3 p-3 rounded-2xl border border-border bg-card/60 hover-lift">
                  <div className={`size-10 rounded-xl ${s.status === "live" ? "bg-emerald-glow/15 text-emerald-glow" : "bg-primary/10 text-primary"} grid place-items-center`}><Video className="size-4" /></div>
                  <div className="flex-1"><div className="font-semibold text-sm truncate">{s.title}</div><div className="text-xs text-muted-foreground">{new Date(s.scheduled_at).toLocaleString()}</div></div>
                </button>
              ))}</div>}
          </Card>

          <Card title="Recent prescriptions">
            {(!inbox?.recent_prescriptions?.length) ? <Empty msg="None yet." /> :
              <div className="space-y-2">{inbox.recent_prescriptions.map((r) => (
                <div key={r.id} className="flex items-center gap-3 p-3 rounded-2xl border border-border bg-card/60">
                  <div className="size-10 rounded-xl bg-primary/10 text-primary grid place-items-center"><Pill className="size-4" /></div>
                  <div className="flex-1"><div className="font-semibold text-sm truncate">{r.medications[0]?.name}</div><div className="text-xs text-muted-foreground">{r.patient_name}</div></div>
                </div>
              ))}</div>}
          </Card>
        </div>
      </div>
    </AppLayout>
  );
}

export function DoctorPatients() {
  const [list, setList] = useState([]);
  const [q, setQ] = useState("");
  useEffect(() => { api.get("/doctor/patients").then((r) => setList(r.data)).catch(() => {}); }, []);
  const filtered = list.filter((p) => !q || p.name.toLowerCase().includes(q.toLowerCase()) || p.email.toLowerCase().includes(q.toLowerCase()));
  return (
    <AppLayout title="My patients">
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-3xl font-bold tracking-tight">All <span className="gradient-text">patients</span></h2>
        <div className="relative"><Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search…" className="h-10 pl-9 pr-3 rounded-xl bg-card border border-border text-sm focus:outline-none focus:ring-2 focus:ring-primary" data-testid="doc-patients-search" /></div>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filtered.map((p) => (
          <Link key={p.user_id} to={`/doctor/patients/${p.user_id}`} className="glass-strong rounded-3xl p-5 hover-lift" data-testid={`doc-patient-${p.user_id}`}>
            <div className="flex items-center gap-3">
              <div className="size-12 rounded-full gradient-brand text-white grid place-items-center font-semibold text-lg">{p.name[0]}</div>
              <div className="flex-1 min-w-0"><div className="font-semibold truncate">{p.name}</div><div className="text-xs text-muted-foreground truncate">{p.email}</div></div>
              <ArrowRight className="size-4 text-muted-foreground" />
            </div>
            <div className="mt-4 grid grid-cols-2 gap-2 text-xs">
              <div className="rounded-lg bg-accent p-2"><div className="font-bold uppercase tracking-wider text-muted-foreground">Rx</div><div>{p.prescription_count}</div></div>
              <div className="rounded-lg bg-accent p-2"><div className="font-bold uppercase tracking-wider text-muted-foreground">Last visit</div><div className="truncate">{p.last_appointment_at ? new Date(p.last_appointment_at).toLocaleDateString() : "—"}</div></div>
            </div>
          </Link>
        ))}
        {filtered.length === 0 && <div className="col-span-full glass-strong rounded-3xl p-12 text-center text-sm text-muted-foreground">No patients yet — they'll appear here after a shared report, appointment, or prescription.</div>}
      </div>
    </AppLayout>
  );
}

export function DoctorConsultation() {
  const { patientId } = useParams();
  const [data, setData] = useState(null);
  const [showRx, setShowRx] = useState(false);
  const load = () => api.get(`/doctor/patients/${patientId}`).then((r) => setData(r.data)).catch(() => {});
  useEffect(() => { load(); /* eslint-disable-next-line */ }, [patientId]);

  if (!data) return <AppLayout title="Patient"><div className="glass-strong rounded-3xl p-12 text-center text-sm text-muted-foreground">Loading…</div></AppLayout>;
  const p = data.patient;

  return (
    <AppLayout title={p.name}>
      <div className="glass-strong rounded-3xl p-6 flex flex-wrap items-start gap-6 mb-6">
        <div className="size-16 rounded-2xl gradient-brand text-white grid place-items-center font-bold text-2xl shadow-glow">{p.name[0]}</div>
        <div className="flex-1 min-w-0">
          <div className="text-[10px] font-bold uppercase tracking-widest text-primary">Patient</div>
          <h2 className="mt-1 text-3xl font-bold tracking-tight">{p.name}</h2>
          <div className="mt-1 text-sm text-muted-foreground flex flex-wrap gap-x-4 gap-y-1">
            {p.email && <span>{p.email}</span>}{p.dob && <span>DOB · {p.dob}</span>}{p.gender && <span className="capitalize">{p.gender}</span>}
          </div>
        </div>
        <button onClick={() => setShowRx(true)} className="inline-flex h-10 items-center gap-2 px-4 rounded-xl gradient-brand text-white font-semibold text-sm shadow-glow" data-testid="doc-issue-rx-btn"><Pill className="size-4" /> Issue prescription</button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <Card title="Health timeline">
            {data.records.length === 0 ? <Empty msg="No records yet." /> :
              <div className="relative pl-6 before:absolute before:left-2 before:top-2 before:bottom-2 before:w-px before:bg-border">
                {data.records.slice(0, 25).map((r) => (
                  <div key={r.id} className="relative pb-4">
                    <div className="absolute -left-[19px] top-0 size-4 rounded-full bg-primary border-4 border-background" />
                    <div className="text-sm font-semibold">{r.title}</div>
                    <div className="text-xs text-muted-foreground">{new Date(r.date).toLocaleDateString()} · {r.category}</div>
                    {r.summary && <div className="mt-1 text-sm text-foreground/80 line-clamp-2">{r.summary}</div>}
                  </div>
                ))}
              </div>}
          </Card>

          <Card title="AI activity">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Stat icon={Brain} label="Assessments" value={data.assessments.length} />
              <Stat icon={FileText} label="Reports analyzed" value={data.reports.length} />
              <Stat icon={ImageIcon} label="Images analyzed" value={data.images.length} />
              <Stat icon={Pill} label="Prescriptions" value={data.prescriptions.length} />
            </div>
          </Card>
        </div>
        <div className="space-y-6">
          <Card title="Appointments">
            {data.appointments.length === 0 ? <Empty msg="None." /> :
              <div className="space-y-2">{data.appointments.slice(0, 8).map((a) => (
                <div key={a.id} className="flex items-center gap-3 p-3 rounded-2xl border border-border bg-card/60">
                  <div className="size-9 rounded-lg bg-primary/10 text-primary grid place-items-center"><Calendar className="size-4" /></div>
                  <div className="flex-1 min-w-0"><div className="text-sm font-semibold truncate">{a.specialty}</div><div className="text-xs text-muted-foreground">{new Date(a.scheduled_at).toLocaleString()}</div></div>
                </div>
              ))}</div>}
          </Card>
          <Card title="Prescriptions">
            {data.prescriptions.length === 0 ? <Empty msg="None issued yet." /> :
              <div className="space-y-2">{data.prescriptions.slice(0, 6).map((r) => (
                <div key={r.id} className="p-3 rounded-2xl border border-border bg-card/60">
                  <div className="font-semibold text-sm">{r.medications[0]?.name}{r.medications.length > 1 ? ` + ${r.medications.length - 1}` : ""}</div>
                  <div className="text-xs text-muted-foreground">{new Date(r.created_at).toLocaleString()}</div>
                </div>
              ))}</div>}
          </Card>
        </div>
      </div>

      {showRx && <QuickRxModal patientId={patientId} onClose={() => setShowRx(false)} onSaved={() => { setShowRx(false); load(); }} />}
    </AppLayout>
  );
}

function QuickRxModal({ patientId, onClose, onSaved }) {
  const [form, setForm] = useState({ diagnosis: "", notes: "", follow_up_in_days: 14 });
  const [meds, setMeds] = useState([{ name: "", dosage: "", frequency: "", duration: "", instructions: "" }]);
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await api.post("/prescriptions", {
        patient_user_id: patientId,
        diagnosis: form.diagnosis,
        notes: form.notes,
        follow_up_in_days: parseInt(form.follow_up_in_days, 10) || null,
        medications: meds.filter((m) => m.name.trim()),
      });
      onSaved();
    } catch { /* */ } finally { setBusy(false); }
  };
  const inp = "w-full h-10 rounded-xl border border-border bg-white px-3 text-sm focus:outline-none focus:ring-2 focus:ring-primary";
  return (
    <div className="fixed inset-0 z-50 bg-foreground/30 backdrop-blur-sm grid place-items-center p-4 overflow-y-auto" onClick={onClose}>
      <form onClick={(e) => e.stopPropagation()} onSubmit={submit} className="bg-card rounded-3xl shadow-elevated p-6 w-full max-w-xl my-8 space-y-3">
        <h3 className="text-xl font-bold">Issue prescription</h3>
        <input value={form.diagnosis} onChange={(e) => setForm({ ...form, diagnosis: e.target.value })} placeholder="Diagnosis" className={inp} />
        {meds.map((m, i) => (
          <div key={i} className="rounded-xl border border-border p-3 space-y-2">
            <input required value={m.name} onChange={(e) => setMeds(meds.map((x, j) => j === i ? { ...x, name: e.target.value } : x))} placeholder="Drug" className={inp} />
            <div className="grid grid-cols-3 gap-2">
              <input required value={m.dosage} onChange={(e) => setMeds(meds.map((x, j) => j === i ? { ...x, dosage: e.target.value } : x))} placeholder="Dosage" className={inp} />
              <input required value={m.frequency} onChange={(e) => setMeds(meds.map((x, j) => j === i ? { ...x, frequency: e.target.value } : x))} placeholder="Frequency" className={inp} />
              <input value={m.duration} onChange={(e) => setMeds(meds.map((x, j) => j === i ? { ...x, duration: e.target.value } : x))} placeholder="Duration" className={inp} />
            </div>
          </div>
        ))}
        <button type="button" onClick={() => setMeds([...meds, { name: "", dosage: "", frequency: "", duration: "", instructions: "" }])} className="text-xs font-semibold text-primary">+ Add medication</button>
        <textarea value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} placeholder="Notes" rows={2} className={inp + " py-2 min-h-[60px]"} />
        <div className="flex justify-end gap-2 pt-2">
          <button type="button" onClick={onClose} className="px-4 h-10 rounded-xl bg-accent font-semibold text-sm">Cancel</button>
          <button type="submit" disabled={busy} className="px-5 h-10 rounded-xl gradient-brand text-white font-semibold text-sm shadow-glow inline-flex items-center gap-2">{busy ? "Saving…" : "Issue"}</button>
        </div>
      </form>
    </div>
  );
}

function Card({ title, children }) {
  return <div className="glass-strong rounded-3xl p-6"><h3 className="text-lg font-semibold mb-3">{title}</h3>{children}</div>;
}
function Empty({ msg = "Nothing yet." }) { return <div className="text-sm text-muted-foreground p-3 rounded-xl border border-dashed border-border">{msg}</div>; }
function KPI({ icon: Icon, label, value }) {
  return <div className="glass-strong rounded-3xl p-5"><div className="flex items-center justify-between"><div className="text-xs font-bold uppercase tracking-widest text-primary">{label}</div><div className="size-9 rounded-xl bg-primary/10 grid place-items-center"><Icon className="size-4 text-primary" /></div></div><div className="mt-2 text-3xl font-bold">{value}</div></div>;
}
function Stat({ icon: Icon, label, value }) {
  return <div className="rounded-2xl bg-card border border-border p-4 flex items-center gap-3"><div className="size-10 rounded-xl bg-primary/10 text-primary grid place-items-center"><Icon className="size-4" /></div><div><div className="text-[10px] uppercase font-bold text-muted-foreground">{label}</div><div className="font-bold">{value}</div></div></div>;
}
