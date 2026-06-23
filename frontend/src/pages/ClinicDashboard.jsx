import { useEffect, useState } from "react";
import AppLayout from "@/components/AppLayout";
import { api } from "@/lib/api";
import { Building2, Users, Plus, X, TrendingUp, Calendar, Pill, Video, UserPlus, UserMinus } from "lucide-react";
import { Area, AreaChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { toast, Toaster } from "sonner";

export default function ClinicDashboard() {
  const [clinic, setClinic] = useState(null);
  const [queue, setQueue] = useState([]);
  const [analytics, setAnalytics] = useState(null);
  const [showCreate, setShowCreate] = useState(false);
  const [showStaff, setShowStaff] = useState(false);

  const load = async () => {
    try {
      const { data } = await api.get("/clinic/me");
      setClinic(data);
      if (data) {
        api.get("/clinic/queue").then((r) => setQueue(r.data)).catch(() => {});
        api.get("/clinic/analytics").then((r) => setAnalytics(r.data)).catch(() => {});
      }
    } catch { /* */ }
  };
  useEffect(() => { load(); }, []);

  if (clinic === null) {
    return (
      <AppLayout title="Clinic Portal">
        <Toaster position="top-right" richColors />
        <div className="glass-strong rounded-3xl p-12 text-center max-w-xl mx-auto">
          <Building2 className="size-12 mx-auto text-primary" />
          <h2 className="mt-3 text-2xl font-bold">Set up your clinic</h2>
          <p className="mt-2 text-sm text-muted-foreground">Manage doctors, view a daily queue, and access clinic analytics.</p>
          <button onClick={() => setShowCreate(true)} className="mt-5 inline-flex h-11 items-center gap-2 px-5 rounded-xl gradient-brand text-white font-semibold text-sm shadow-glow" data-testid="clinic-create-btn">
            <Plus className="size-4" /> Create clinic
          </button>
        </div>
        {showCreate && <CreateClinicModal onClose={() => setShowCreate(false)} onSaved={() => { setShowCreate(false); load(); }} />}
      </AppLayout>
    );
  }

  return (
    <AppLayout title="Clinic Portal">
      <Toaster position="top-right" richColors />
      <div className="flex items-center justify-between mb-6">
        <div>
          <div className="text-xs font-bold uppercase tracking-widest text-primary">{clinic.city || "Clinic"}</div>
          <h2 className="mt-1 text-3xl font-bold tracking-tight">{clinic.name}</h2>
        </div>
        <button onClick={() => setShowStaff(true)} className="inline-flex h-10 items-center gap-2 px-5 rounded-xl gradient-brand text-white font-semibold text-sm shadow-glow" data-testid="clinic-add-staff-btn"><UserPlus className="size-4" /> Add staff</button>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <KPI icon={Users} label="Doctors" value={analytics?.doctors ?? clinic.staff_members?.length ?? 0} />
        <KPI icon={Calendar} label="Appointments" value={analytics?.total_appointments ?? "—"} />
        <KPI icon={Pill} label="Prescriptions" value={analytics?.total_prescriptions ?? "—"} />
        <KPI icon={Video} label="Telemed sessions" value={analytics?.total_telemed ?? "—"} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <div className="glass-strong rounded-3xl p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold">Today's queue</h3>
              <span className="text-xs text-muted-foreground">{queue.length} appointment{queue.length === 1 ? "" : "s"}</span>
            </div>
            {queue.length === 0 ? (
              <div className="text-sm text-muted-foreground p-3 rounded-xl border border-dashed border-border">No appointments today.</div>
            ) : (
              <div className="space-y-2">
                {queue.map((a) => (
                  <div key={a.id} className="flex items-center gap-3 p-3 rounded-2xl border border-border bg-card/60" data-testid={`clinic-queue-${a.id}`}>
                    <div className="size-10 rounded-xl bg-primary/10 text-primary grid place-items-center"><Calendar className="size-4" /></div>
                    <div className="flex-1 min-w-0"><div className="font-semibold text-sm truncate">{a.patient?.name || "Patient"}</div><div className="text-xs text-muted-foreground">{a.specialty} · {new Date(a.scheduled_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</div></div>
                    <span className="text-[10px] uppercase font-bold tracking-widest text-primary">{a.mode}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
          <div className="glass-strong rounded-3xl p-6">
            <h3 className="text-lg font-semibold mb-4">7-day activity</h3>
            <div className="h-56">
              <ResponsiveContainer>
                <AreaChart data={analytics?.series_7d || []}>
                  <defs>
                    <linearGradient id="cl1" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor="hsl(var(--primary))" stopOpacity={0.5} /><stop offset="100%" stopColor="hsl(var(--primary))" stopOpacity={0} /></linearGradient>
                    <linearGradient id="cl2" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor="hsl(var(--emerald-glow))" stopOpacity={0.5} /><stop offset="100%" stopColor="hsl(var(--emerald-glow))" stopOpacity={0} /></linearGradient>
                  </defs>
                  <XAxis dataKey="date" axisLine={false} tickLine={false} fontSize={11} />
                  <YAxis hide />
                  <Tooltip contentStyle={{ background: "white", border: "1px solid hsl(var(--border))", borderRadius: 12, fontSize: 12 }} />
                  <Area type="monotone" dataKey="appts" stroke="hsl(var(--primary))" strokeWidth={2} fill="url(#cl1)" />
                  <Area type="monotone" dataKey="rxs" stroke="hsl(var(--emerald-glow))" strokeWidth={2} fill="url(#cl2)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
        <div className="glass-strong rounded-3xl p-6">
          <h3 className="text-lg font-semibold mb-4">Staff roster</h3>
          <div className="space-y-2">
            {(clinic.staff_members || []).map((m) => (
              <div key={m.user_id} className="flex items-center gap-3 p-3 rounded-2xl border border-border bg-card/60">
                <div className="size-10 rounded-full gradient-brand text-white grid place-items-center font-semibold">{m.name?.[0]}</div>
                <div className="flex-1 min-w-0"><div className="font-semibold text-sm truncate">{m.name}</div><div className="text-xs text-muted-foreground capitalize truncate">{m.role?.replaceAll("_", " ")}</div></div>
                {m.user_id !== clinic.owner_user_id && (
                  <button onClick={async () => { try { await api.delete(`/clinic/staff/${m.user_id}`); toast.success("Removed"); load(); } catch { toast.error("Failed"); } }} className="size-8 rounded-lg hover:bg-accent text-muted-foreground"><UserMinus className="size-4 mx-auto" /></button>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>

      {showStaff && <AddStaffModal onClose={() => setShowStaff(false)} onSaved={() => { setShowStaff(false); load(); }} />}
    </AppLayout>
  );
}

function CreateClinicModal({ onClose, onSaved }) {
  const [form, setForm] = useState({ name: "", city: "", country: "", phone: "", website: "" });
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try { await api.post("/clinic", form); onSaved(); toast.success("Clinic created"); }
    catch (e) { toast.error(e?.response?.data?.detail || "Failed"); }
    finally { setBusy(false); }
  };
  const inp = "w-full h-10 rounded-xl border border-border bg-white px-3 text-sm focus:outline-none focus:ring-2 focus:ring-primary";
  return (
    <div className="fixed inset-0 z-50 bg-foreground/30 backdrop-blur-sm grid place-items-center p-4" onClick={onClose}>
      <form onClick={(e) => e.stopPropagation()} onSubmit={submit} className="bg-card rounded-3xl shadow-elevated p-6 w-full max-w-md space-y-3" data-testid="clinic-create-modal">
        <h3 className="text-xl font-bold">Create your clinic</h3>
        <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Clinic name" className={inp} data-testid="clinic-name" />
        <div className="grid grid-cols-2 gap-2">
          <input value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} placeholder="City" className={inp} />
          <input value={form.country} onChange={(e) => setForm({ ...form, country: e.target.value })} placeholder="Country" className={inp} />
        </div>
        <input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="Phone" className={inp} />
        <input value={form.website} onChange={(e) => setForm({ ...form, website: e.target.value })} placeholder="Website (optional)" className={inp} />
        <div className="flex justify-end gap-2 pt-2">
          <button type="button" onClick={onClose} className="px-4 h-10 rounded-xl bg-accent font-semibold text-sm">Cancel</button>
          <button type="submit" disabled={busy} className="px-5 h-10 rounded-xl gradient-brand text-white font-semibold text-sm shadow-glow" data-testid="clinic-create-save">{busy ? "…" : "Create"}</button>
        </div>
      </form>
    </div>
  );
}

function AddStaffModal({ onClose, onSaved }) {
  const [form, setForm] = useState({ email: "", role: "doctor" });
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault(); setBusy(true);
    try { await api.post("/clinic/staff", form); toast.success("Added"); onSaved(); }
    catch (e) { toast.error(e?.response?.data?.detail || "Failed"); }
    finally { setBusy(false); }
  };
  const inp = "w-full h-10 rounded-xl border border-border bg-white px-3 text-sm focus:outline-none focus:ring-2 focus:ring-primary";
  return (
    <div className="fixed inset-0 z-50 bg-foreground/30 backdrop-blur-sm grid place-items-center p-4" onClick={onClose}>
      <form onClick={(e) => e.stopPropagation()} onSubmit={submit} className="bg-card rounded-3xl shadow-elevated p-6 w-full max-w-md space-y-3">
        <h3 className="text-xl font-bold">Add staff member</h3>
        <p className="text-xs text-muted-foreground">User must already have an AI Clinic account. They'll be added to your clinic.</p>
        <input required type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="user@example.com" className={inp} data-testid="clinic-staff-email" />
        <select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })} className={inp}>
          <option value="doctor">Doctor</option>
          <option value="support_agent">Support agent</option>
          <option value="clinic">Clinic manager</option>
        </select>
        <div className="flex justify-end gap-2 pt-2">
          <button type="button" onClick={onClose} className="px-4 h-10 rounded-xl bg-accent font-semibold text-sm">Cancel</button>
          <button type="submit" disabled={busy} className="px-5 h-10 rounded-xl gradient-brand text-white font-semibold text-sm shadow-glow" data-testid="clinic-staff-save">{busy ? "…" : "Add"}</button>
        </div>
      </form>
    </div>
  );
}

function KPI({ icon: Icon, label, value }) {
  return <div className="glass-strong rounded-3xl p-5"><div className="flex items-center justify-between"><div className="text-xs font-bold uppercase tracking-widest text-primary">{label}</div><div className="size-9 rounded-xl bg-primary/10 grid place-items-center"><Icon className="size-4 text-primary" /></div></div><div className="mt-2 text-3xl font-bold">{value}</div></div>;
}
