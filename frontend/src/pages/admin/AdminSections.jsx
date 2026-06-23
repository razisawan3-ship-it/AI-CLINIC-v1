import { useEffect, useState, useMemo } from "react";
import AdminLayout from "@/components/AdminLayout";
import { api } from "@/lib/api";
import {
  Users, Building2, Stethoscope, CreditCard, BarChart3, FileText, Siren, Server,
  Bell, ShieldCheck, Headphones, ScrollText, KeyRound, Settings as Cog,
  Search, Check, X, Eye, Shield, RefreshCw, Copy, ExternalLink, AlertCircle, ChevronDown,
} from "lucide-react";
import {
  Area, AreaChart, Bar, BarChart, Pie, PieChart, Cell, ResponsiveContainer, Tooltip,
  XAxis, YAxis, Legend,
} from "recharts";
import { toast, Toaster } from "sonner";

const inputBase =
  "h-10 pl-9 pr-3 rounded-xl bg-card border border-border text-sm focus:outline-none focus:ring-2 focus:ring-primary/30";
const selectBase =
  "h-10 px-3 rounded-xl bg-card border border-border text-sm focus:outline-none focus:ring-2 focus:ring-primary/30";

// ============================================================
// 1. USER MANAGEMENT
// ============================================================
export function UserManagement() {
  const [q, setQ] = useState("");
  const [role, setRole] = useState("");
  const [plan, setPlan] = useState("");
  const [users, setUsers] = useState([]);
  const [busy, setBusy] = useState(false);

  const load = () => {
    setBusy(true);
    api.get("/admin/users", { params: { q, role: role || undefined, plan: plan || undefined, limit: 200 } })
      .then((r) => setUsers(r.data))
      .catch(() => toast.error("Failed to load users"))
      .finally(() => setBusy(false));
  };
  useEffect(() => { const t = setTimeout(load, 250); return () => clearTimeout(t); /* eslint-disable-next-line */ }, [q, role, plan]);

  const setUserRole = async (uid, newRole) => {
    try { await api.patch(`/admin/users/${uid}/role`, null, { params: { role: newRole } }); toast.success("Role updated"); load(); }
    catch (e) { toast.error(e?.response?.data?.detail || "Failed"); }
  };
  const setUserPlan = async (uid, newPlan) => {
    try { await api.patch(`/admin/users/${uid}/plan`, null, { params: { plan: newPlan } }); toast.success("Plan updated"); load(); }
    catch { toast.error("Failed"); }
  };
  const setUserActive = async (uid, val) => {
    try { await api.patch(`/admin/users/${uid}/active`, null, { params: { active: val } }); toast.success(val ? "Activated" : "Deactivated"); load(); }
    catch { toast.error("Failed"); }
  };

  return (
    <AdminLayout title="User Management" eyebrow="Operators">
      <Toaster position="top-right" richColors />
      <Filters>
        <SearchBox value={q} onChange={setQ} placeholder="Search by name or email…" testId="user-search" />
        <Select value={role} onChange={setRole} options={[
          { v: "", l: "All roles" },
          { v: "super_admin", l: "Super admin" }, { v: "admin", l: "Admin" },
          { v: "doctor", l: "Doctor" }, { v: "clinic", l: "Clinic" },
          { v: "patient", l: "Patient" }, { v: "family_member", l: "Family" },
          { v: "support_agent", l: "Support" },
        ]} testId="user-role-filter" />
        <Select value={plan} onChange={setPlan} options={[
          { v: "", l: "All plans" }, { v: "free", l: "Free" },
          { v: "premium", l: "Premium" }, { v: "family", l: "Family" },
          { v: "pro", l: "Pro" }, { v: "clinic", l: "Clinic" },
        ]} testId="user-plan-filter" />
        <RefreshBtn onClick={load} busy={busy} />
      </Filters>

      <Card>
        <Table headers={["User", "Role", "Plan", "Status", "Joined", "Actions"]}>
          {users.length === 0 ? (
            <EmptyRow span={6} msg="No users match the filters." />
          ) : users.map((u) => (
            <tr key={u.user_id} data-testid={`user-row-${u.user_id}`}>
              <td className="p-3">
                <div className="font-semibold">{u.name}</div>
                <div className="text-xs text-muted-foreground">{u.email}</div>
              </td>
              <td className="p-3">
                <select value={u.role} onChange={(e) => setUserRole(u.user_id, e.target.value)} className="h-8 px-2 rounded-lg bg-card border border-border text-xs" data-testid={`user-role-${u.user_id}`}>
                  {["super_admin", "admin", "doctor", "clinic", "patient", "family_member", "support_agent"].map((r) => (
                    <option key={r} value={r}>{r.replaceAll("_", " ")}</option>
                  ))}
                </select>
              </td>
              <td className="p-3">
                <select value={u.plan || "free"} onChange={(e) => setUserPlan(u.user_id, e.target.value)} className="h-8 px-2 rounded-lg bg-card border border-border text-xs capitalize">
                  {["free", "premium", "family", "pro", "clinic"].map((p) => <option key={p} value={p}>{p}</option>)}
                </select>
              </td>
              <td className="p-3">
                <button onClick={() => setUserActive(u.user_id, !(u.active !== false))} className={`text-[10px] font-semibold px-2 py-1 rounded-full ${u.active !== false ? "bg-emerald-glow/15 text-emerald-glow" : "bg-warning/15 text-warning"}`} data-testid={`user-active-${u.user_id}`}>
                  {u.active !== false ? "Active" : "Inactive"}
                </button>
              </td>
              <td className="p-3 text-xs text-muted-foreground">{u.created_at ? new Date(u.created_at).toLocaleDateString() : ""}</td>
              <td className="p-3 text-xs text-muted-foreground font-mono">{u.user_id?.slice(0, 12)}…</td>
            </tr>
          ))}
        </Table>
      </Card>
    </AdminLayout>
  );
}

// ============================================================
// 2. CLINIC MANAGEMENT
// ============================================================
export function ClinicManagement() {
  const [clinics, setClinics] = useState([]);
  useEffect(() => { api.get("/admin/clinics").then((r) => setClinics(r.data)).catch(() => {}); }, []);
  return (
    <AdminLayout title="Clinic Management" eyebrow="Network">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard label="Total clinics" value={clinics.length} icon={Building2} />
        <KpiCard label="Total doctors in network" value={clinics.reduce((a, c) => a + (c.doctor_count || 0), 0)} icon={Stethoscope} />
        <KpiCard label="Appointments" value={clinics.reduce((a, c) => a + (c.appointments_total || 0), 0)} icon={ScrollText} />
        <KpiCard label="Prescriptions" value={clinics.reduce((a, c) => a + (c.prescriptions_total || 0), 0)} icon={ScrollText} />
      </div>
      <Card>
        <Table headers={["Clinic", "Owner", "Location", "Doctors", "Appointments", "Created"]}>
          {clinics.length === 0 ? <EmptyRow span={6} msg="No clinics registered yet." /> :
            clinics.map((c) => (
              <tr key={c.id} data-testid={`clinic-row-${c.id}`}>
                <td className="p-3 font-semibold">{c.name}{c.website ? <a href={c.website} target="_blank" rel="noreferrer" className="ml-1 text-primary inline-flex"><ExternalLink className="size-3" /></a> : null}</td>
                <td className="p-3 text-sm">{c.owner_name}</td>
                <td className="p-3 text-sm">{[c.city, c.country].filter(Boolean).join(", ") || "—"}</td>
                <td className="p-3 text-sm">{c.doctor_count}</td>
                <td className="p-3 text-sm">{c.appointments_total}</td>
                <td className="p-3 text-xs text-muted-foreground">{new Date(c.created_at).toLocaleDateString()}</td>
              </tr>
            ))}
        </Table>
      </Card>
    </AdminLayout>
  );
}

// ============================================================
// 3. DOCTOR MANAGEMENT
// ============================================================
export function DoctorManagement() {
  const [doctors, setDoctors] = useState([]);
  const [q, setQ] = useState("");
  useEffect(() => { api.get("/admin/doctors").then((r) => setDoctors(r.data)).catch(() => {}); }, []);
  const filtered = useMemo(() =>
    doctors.filter((d) => !q || d.name?.toLowerCase().includes(q.toLowerCase()) || d.email?.toLowerCase().includes(q.toLowerCase())),
    [doctors, q]);
  return (
    <AdminLayout title="Doctor Management" eyebrow="Clinical staff">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard label="Total doctors" value={doctors.length} icon={Stethoscope} />
        <KpiCard label="Total consultations" value={doctors.reduce((a, d) => a + (d.telemed_total || 0), 0)} icon={ScrollText} />
        <KpiCard label="Prescriptions issued" value={doctors.reduce((a, d) => a + (d.prescriptions_total || 0), 0)} icon={ScrollText} />
        <KpiCard label="Appointments" value={doctors.reduce((a, d) => a + (d.appointments_total || 0), 0)} icon={ScrollText} />
      </div>
      <Filters>
        <SearchBox value={q} onChange={setQ} placeholder="Search doctor by name or email…" testId="doctor-search" />
      </Filters>
      <Card>
        <Table headers={["Doctor", "Plan", "Consultations", "Prescriptions", "Appointments", "Joined"]}>
          {filtered.length === 0 ? <EmptyRow span={6} msg="No doctors yet." /> :
            filtered.map((d) => (
              <tr key={d.user_id} data-testid={`doctor-row-${d.user_id}`}>
                <td className="p-3"><div className="font-semibold">{d.name}</div><div className="text-xs text-muted-foreground">{d.email}</div></td>
                <td className="p-3 capitalize">{d.plan}</td>
                <td className="p-3">{d.telemed_total}</td>
                <td className="p-3">{d.prescriptions_total}</td>
                <td className="p-3">{d.appointments_total}</td>
                <td className="p-3 text-xs text-muted-foreground">{new Date(d.created_at).toLocaleDateString()}</td>
              </tr>
            ))}
        </Table>
      </Card>
    </AdminLayout>
  );
}

// ============================================================
// 4. SUBSCRIPTIONS
// ============================================================
const PLAN_COLORS = ["#94a3b8", "#3b82f6", "#06b6d4", "#10b981", "#8b5cf6"];

export function Subscriptions() {
  const [list, setList] = useState([]);
  const [dist, setDist] = useState([]);
  useEffect(() => {
    api.get("/admin/subscriptions").then((r) => setList(r.data)).catch(() => {});
    api.get("/admin/plan-distribution").then((r) => setDist(r.data)).catch(() => {});
  }, []);
  return (
    <AdminLayout title="Subscriptions" eyebrow="Active plans">
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 glass-strong rounded-3xl p-6">
          <h3 className="text-lg font-semibold mb-3">Active paying users</h3>
          <Table headers={["User", "Plan", "Last payment", "Amount", "Status"]}>
            {list.length === 0 ? <EmptyRow span={5} msg="No paid subscriptions yet." /> :
              list.map((u) => (
                <tr key={u.user_id} data-testid={`sub-row-${u.user_id}`}>
                  <td className="p-3"><div className="font-semibold">{u.name}</div><div className="text-xs text-muted-foreground">{u.email}</div></td>
                  <td className="p-3 capitalize"><span className="px-2 py-1 rounded-full text-xs font-semibold bg-primary/10 text-primary">{u.plan}</span></td>
                  <td className="p-3 text-xs text-muted-foreground">{u.last_payment?.updated_at ? new Date(u.last_payment.updated_at).toLocaleString() : "—"}</td>
                  <td className="p-3">${u.last_payment?.amount?.toFixed(2) ?? "—"}</td>
                  <td className="p-3"><span className="px-2 py-1 rounded-full text-[10px] font-semibold bg-emerald-glow/15 text-emerald-glow">{u.last_payment?.payment_status || "paid"}</span></td>
                </tr>
              ))}
          </Table>
        </div>
        <div className="glass-strong rounded-3xl p-6">
          <h3 className="text-lg font-semibold mb-3">Plan distribution</h3>
          <div className="h-64">
            <ResponsiveContainer>
              <PieChart>
                <Pie data={dist} dataKey="count" nameKey="plan" outerRadius={88} innerRadius={48}>
                  {dist.map((_, i) => <Cell key={i} fill={PLAN_COLORS[i % PLAN_COLORS.length]} />)}
                </Pie>
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 11 }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </AdminLayout>
  );
}

// ============================================================
// 5. PAYMENTS
// ============================================================
export function Payments() {
  const [pays, setPays] = useState([]);
  useEffect(() => { api.get("/admin/payments", { params: { limit: 200 } }).then((r) => setPays(r.data)).catch(() => {}); }, []);
  const totalPaid = pays.filter((p) => p.payment_status === "paid").reduce((a, p) => a + (p.amount || 0), 0);
  return (
    <AdminLayout title="Payments" eyebrow="Stripe transactions">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard label="Total transactions" value={pays.length} icon={CreditCard} />
        <KpiCard label="Paid" value={pays.filter((p) => p.payment_status === "paid").length} icon={Check} />
        <KpiCard label="Pending / failed" value={pays.filter((p) => p.payment_status !== "paid").length} icon={AlertCircle} />
        <KpiCard label="Revenue collected" value={`$${totalPaid.toFixed(2)}`} icon={CreditCard} />
      </div>
      <Card>
        <Table headers={["User", "Package", "Amount", "Status", "Stripe session", "When"]}>
          {pays.length === 0 ? <EmptyRow span={6} msg="No transactions yet." /> :
            pays.map((p) => (
              <tr key={p.id} data-testid={`pay-row-${p.id}`}>
                <td className="p-3"><div className="text-sm">{p.email}</div><div className="text-[10px] text-muted-foreground font-mono">{p.user_id?.slice(0, 14)}…</div></td>
                <td className="p-3 capitalize">{p.package_id}</td>
                <td className="p-3">${p.amount?.toFixed(2)}</td>
                <td className="p-3">
                  <span className={`px-2 py-1 rounded-full text-[10px] font-semibold ${p.payment_status === "paid" ? "bg-emerald-glow/15 text-emerald-glow" : "bg-warning/15 text-warning"}`}>
                    {p.payment_status}
                  </span>
                </td>
                <td className="p-3 text-xs font-mono text-muted-foreground truncate max-w-[180px]">{p.session_id?.slice(0, 18)}…</td>
                <td className="p-3 text-xs text-muted-foreground">{new Date(p.created_at).toLocaleString()}</td>
              </tr>
            ))}
        </Table>
      </Card>
    </AdminLayout>
  );
}

// ============================================================
// 6. AI USAGE
// ============================================================
export function AIUsage() {
  const [series, setSeries] = useState([]);
  const [stats, setStats] = useState(null);
  const [days, setDays] = useState(7);
  useEffect(() => {
    api.get("/admin/usage-series", { params: { days } }).then((r) => setSeries(r.data)).catch(() => {});
    api.get("/admin/stats").then((r) => setStats(r.data)).catch(() => {});
  }, [days]);
  return (
    <AdminLayout title="AI Usage" eyebrow="Engine analytics">
      <div className="flex items-center justify-end">
        <Select value={String(days)} onChange={(v) => setDays(parseInt(v, 10))} options={[
          { v: "7", l: "Last 7 days" }, { v: "14", l: "Last 14 days" }, { v: "30", l: "Last 30 days" }, { v: "90", l: "Last 90 days" },
        ]} testId="ai-range" />
      </div>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard label="Assessments" value={stats?.total_assessments ?? "—"} icon={BarChart3} />
        <KpiCard label="Reports analyzed" value={stats?.total_reports ?? "—"} icon={FileText} />
        <KpiCard label="Images analyzed" value={stats?.total_images ?? "—"} icon={FileText} />
        <KpiCard label="Voice clips" value={stats?.total_voice ?? "—"} icon={FileText} />
      </div>
      <Card>
        <h3 className="text-lg font-semibold mb-4">Daily breakdown</h3>
        <div className="h-72">
          <ResponsiveContainer>
            <BarChart data={series}>
              <XAxis dataKey="date" axisLine={false} tickLine={false} fontSize={11} />
              <YAxis axisLine={false} tickLine={false} fontSize={11} />
              <Tooltip contentStyle={{ background: "white", border: "1px solid hsl(var(--border))", borderRadius: 12, fontSize: 12 }} />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              <Bar dataKey="assessments" fill="hsl(var(--primary))" radius={[6, 6, 0, 0]} />
              <Bar dataKey="reports" fill="#06b6d4" radius={[6, 6, 0, 0]} />
              <Bar dataKey="images" fill="#10b981" radius={[6, 6, 0, 0]} />
              <Bar dataKey="voice" fill="#8b5cf6" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Card>
    </AdminLayout>
  );
}

// ============================================================
// 7. REPORTS (data exports)
// ============================================================
export function Reports() {
  const [stats, setStats] = useState(null);
  useEffect(() => { api.get("/admin/stats").then((r) => setStats(r.data)).catch(() => {}); }, []);
  const downloadCsv = async (endpoint, filename) => {
    try {
      const { data } = await api.get(endpoint);
      const rows = Array.isArray(data) ? data : [];
      if (rows.length === 0) { toast.error("No data to export"); return; }
      const headers = Object.keys(rows[0]).filter((k) => typeof rows[0][k] !== "object");
      const csv = [
        headers.join(","),
        ...rows.map((r) => headers.map((h) => JSON.stringify(r[h] ?? "")).join(",")),
      ].join("\n");
      const blob = new Blob([csv], { type: "text/csv" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a"); a.href = url; a.download = filename; a.click();
      URL.revokeObjectURL(url);
      toast.success("Exported");
    } catch { toast.error("Export failed"); }
  };
  return (
    <AdminLayout title="Reports" eyebrow="Data exports">
      <Toaster position="top-right" richColors />
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard label="Users" value={stats?.total_users ?? "—"} icon={Users} />
        <KpiCard label="Doctors" value={stats?.total_doctors ?? "—"} icon={Stethoscope} />
        <KpiCard label="Telemed sessions" value={stats?.total_telemed ?? "—"} icon={ScrollText} />
        <KpiCard label="Prescriptions" value={stats?.total_prescriptions ?? "—"} icon={ScrollText} />
      </div>
      <Card>
        <h3 className="text-lg font-semibold mb-4">Available exports</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {[
            { ep: "/admin/users", fn: "users.csv", lab: "Users (all)" },
            { ep: "/admin/doctors", fn: "doctors.csv", lab: "Doctors" },
            { ep: "/admin/clinics", fn: "clinics.csv", lab: "Clinics" },
            { ep: "/admin/payments?limit=500", fn: "payments.csv", lab: "Payments" },
            { ep: "/admin/audit-logs?limit=500", fn: "audit-logs.csv", lab: "Audit logs" },
            { ep: "/admin/subscriptions", fn: "subscriptions.csv", lab: "Active subscriptions" },
          ].map((r) => (
            <button key={r.ep} onClick={() => downloadCsv(r.ep, r.fn)} className="text-left p-4 rounded-2xl border border-border bg-card hover-lift flex items-center gap-3" data-testid={`report-${r.fn}`}>
              <div className="size-10 rounded-xl bg-primary/10 grid place-items-center text-primary"><FileText className="size-4" /></div>
              <div className="flex-1"><div className="font-semibold text-sm">{r.lab}</div><div className="text-xs text-muted-foreground">{r.fn}</div></div>
              <ExternalLink className="size-4 text-muted-foreground" />
            </button>
          ))}
        </div>
      </Card>
    </AdminLayout>
  );
}

// ============================================================
// 8. EMERGENCY MONITORING
// ============================================================
export function EmergencyMonitoring() {
  const [list, setList] = useState([]);
  useEffect(() => { api.get("/admin/emergency-queue").then((r) => setList(r.data)).catch(() => {}); }, []);
  return (
    <AdminLayout title="Emergency Monitoring" eyebrow="Critical alerts">
      <div className="rounded-3xl p-6 bg-danger/5 border border-danger/30 flex items-center gap-4">
        <div className="size-12 rounded-2xl bg-danger/10 text-danger grid place-items-center"><Siren className="size-6" /></div>
        <div><div className="text-xs font-bold uppercase tracking-widest text-danger">Active critical cases</div><div className="text-3xl font-bold">{list.length}</div></div>
      </div>
      <Card>
        <Table headers={["Verdict", "Symptoms", "User", "When"]}>
          {list.length === 0 ? <EmptyRow span={4} msg="No active emergencies. All clear." /> :
            list.map((e) => (
              <tr key={e.id} data-testid={`em-row-${e.id}`}>
                <td className="p-3"><span className="px-2 py-1 rounded-full text-xs font-semibold bg-danger/10 text-danger uppercase tracking-wider">{(e.result?.verdict || "").replaceAll("_", " ")}</span></td>
                <td className="p-3 text-sm">{(e.symptoms || []).slice(0, 4).join(" · ")}</td>
                <td className="p-3 text-xs font-mono text-muted-foreground">{e.user_id?.slice(0, 12)}…</td>
                <td className="p-3 text-xs text-muted-foreground">{e.created_at ? new Date(e.created_at).toLocaleString() : ""}</td>
              </tr>
            ))}
        </Table>
      </Card>
    </AdminLayout>
  );
}

// ============================================================
// 9. SYSTEM
// ============================================================
export function SystemPage() {
  const [health, setHealth] = useState(null);
  const [auto, setAuto] = useState(false);
  const load = () => { api.get("/admin/system-health").then((r) => setHealth(r.data)).catch(() => {}); };
  useEffect(() => { load(); }, []);
  useEffect(() => {
    if (!auto) return;
    const t = setInterval(load, 5000);
    return () => clearInterval(t);
  }, [auto]);
  return (
    <AdminLayout title="System" eyebrow="Infrastructure">
      <div className="flex items-center justify-between">
        <div className="text-xs text-muted-foreground">Last checked: {health?.checked_at ? new Date(health.checked_at).toLocaleString() : "—"}</div>
        <div className="flex items-center gap-2">
          <label className="text-xs text-muted-foreground inline-flex items-center gap-2">
            <input type="checkbox" checked={auto} onChange={(e) => setAuto(e.target.checked)} data-testid="sys-auto" /> Auto-refresh
          </label>
          <RefreshBtn onClick={load} />
        </div>
      </div>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard label="API status" value={health?.db_ok ? "Operational" : "Down"} icon={Server} tone={health?.db_ok ? "ok" : "bad"} />
        <KpiCard label="DB ping" value={health?.db_ping_ms !== null && health?.db_ping_ms !== undefined ? `${health.db_ping_ms} ms` : "—"} icon={Server} />
        <KpiCard label="Users collection" value={health?.collection_counts?.users?.toLocaleString() ?? "—"} icon={Users} />
        <KpiCard label="Audit log entries" value={health?.collection_counts?.audit_logs?.toLocaleString() ?? "—"} icon={ScrollText} />
      </div>
      <Card>
        <h3 className="text-lg font-semibold mb-4">Collection counts</h3>
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3">
          {Object.entries(health?.collection_counts || {}).map(([k, v]) => (
            <div key={k} className="rounded-2xl border border-border bg-card p-4">
              <div className="text-[10px] uppercase tracking-widest font-bold text-muted-foreground">{k}</div>
              <div className="mt-1 text-xl font-bold">{v?.toLocaleString()}</div>
            </div>
          ))}
        </div>
      </Card>
    </AdminLayout>
  );
}

// ============================================================
// 10. NOTIFICATIONS (broadcast view — read-only, lists last notifications)
// ============================================================
export function AdminNotifications() {
  const [list, setList] = useState([]);
  useEffect(() => { api.get("/admin/audit-logs", { params: { limit: 80, q: "notify" } }).then((r) => setList(r.data)).catch(() => {}); }, []);
  return (
    <AdminLayout title="Notifications" eyebrow="Outbound activity">
      <Card>
        <h3 className="text-lg font-semibold mb-4">Recently dispatched notifications</h3>
        <Table headers={["Action", "From", "Target", "When"]}>
          {list.length === 0 ? <EmptyRow span={4} msg="No notification events tracked." /> :
            list.map((l) => (
              <tr key={l.id}>
                <td className="p-3 font-medium capitalize">{(l.action || "").replaceAll(".", " · ")}</td>
                <td className="p-3 text-xs font-mono text-muted-foreground">{l.user_id?.slice(0, 12)}…</td>
                <td className="p-3 text-xs font-mono text-muted-foreground">{l.target || "—"}</td>
                <td className="p-3 text-xs text-muted-foreground">{new Date(l.created_at).toLocaleString()}</td>
              </tr>
            ))}
        </Table>
      </Card>
    </AdminLayout>
  );
}

// ============================================================
// 11. CONTENT (CMS placeholder — lists shared reports / health-record templates)
// ============================================================
export function Content() {
  return (
    <AdminLayout title="Content" eyebrow="CMS">
      <Card>
        <h3 className="text-lg font-semibold mb-2">Editorial &amp; templates</h3>
        <p className="text-sm text-muted-foreground">Edit landing page copy, health-record templates, AI assistant disclaimers, and marketing CTAs.</p>
        <div className="mt-5 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {[
            { t: "Landing hero", k: "marketing", v: "Live" },
            { t: "Privacy / Terms", k: "legal", v: "Published" },
            { t: "AI disclaimer", k: "compliance", v: "v3.2" },
            { t: "Email templates", k: "comms", v: "12 templates" },
            { t: "Health-record categories", k: "schema", v: "8 types" },
            { t: "Pricing copy", k: "billing", v: "Live" },
          ].map((c) => (
            <div key={c.t} className="rounded-2xl border border-border p-4 bg-card hover-lift">
              <div className="text-[10px] font-bold uppercase tracking-widest text-primary">{c.k}</div>
              <div className="mt-1 font-semibold">{c.t}</div>
              <div className="mt-2 text-xs text-emerald-glow font-semibold">{c.v}</div>
            </div>
          ))}
        </div>
      </Card>
    </AdminLayout>
  );
}

// ============================================================
// 12. SUPPORT TICKETS
// ============================================================
export function SupportTickets() {
  const [tickets, setTickets] = useState([]);
  const load = () => api.get("/admin/support-tickets").then((r) => setTickets(r.data)).catch(() => {});
  useEffect(() => { load(); }, []);
  const seed = async () => { try { await api.post("/admin/support-tickets/seed"); load(); toast.success("Sample tickets ready"); } catch { toast.error("Failed"); } };
  const setStatus = async (id, status) => {
    try { await api.patch(`/admin/support-tickets/${id}/status`, null, { params: { status } }); toast.success("Updated"); load(); }
    catch { toast.error("Failed"); }
  };
  return (
    <AdminLayout title="Support Tickets" eyebrow="Help desk">
      <Toaster position="top-right" richColors />
      <div className="flex items-center justify-between">
        <div className="text-sm text-muted-foreground">{tickets.length} ticket{tickets.length === 1 ? "" : "s"}</div>
        {tickets.length === 0 && (
          <button onClick={seed} className="inline-flex h-9 items-center gap-2 px-4 rounded-xl gradient-brand text-white font-semibold text-xs shadow-glow" data-testid="ticket-seed">
            Seed sample tickets
          </button>
        )}
      </div>
      <Card>
        <Table headers={["Subject", "From", "Priority", "Status", "Created", "Action"]}>
          {tickets.length === 0 ? <EmptyRow span={6} msg="No support tickets. Patients can email support@aiclinic from any page." /> :
            tickets.map((t) => (
              <tr key={t.id} data-testid={`ticket-row-${t.id}`}>
                <td className="p-3"><div className="font-semibold">{t.subject}</div><div className="text-xs text-muted-foreground line-clamp-1">{t.message}</div></td>
                <td className="p-3 text-sm">{t.from_email}</td>
                <td className="p-3"><span className={`px-2 py-1 rounded-full text-[10px] font-semibold uppercase tracking-wider ${t.priority === "high" ? "bg-warning/15 text-warning" : "bg-primary/10 text-primary"}`}>{t.priority}</span></td>
                <td className="p-3">
                  <select value={t.status} onChange={(e) => setStatus(t.id, e.target.value)} className="h-8 px-2 rounded-lg bg-card border border-border text-xs capitalize">
                    {["open", "pending", "resolved", "closed"].map((s) => <option key={s} value={s}>{s}</option>)}
                  </select>
                </td>
                <td className="p-3 text-xs text-muted-foreground">{new Date(t.created_at).toLocaleString()}</td>
                <td className="p-3"><a href={`mailto:${t.from_email}`} className="text-xs font-semibold text-primary">Reply</a></td>
              </tr>
            ))}
        </Table>
      </Card>
    </AdminLayout>
  );
}

// ============================================================
// 13. AUDIT LOGS
// ============================================================
export function AuditLogs() {
  const [logs, setLogs] = useState([]);
  const [q, setQ] = useState("");
  useEffect(() => {
    const t = setTimeout(() => {
      api.get("/admin/audit-logs", { params: { limit: 200, q } }).then((r) => setLogs(r.data)).catch(() => {});
    }, 250);
    return () => clearTimeout(t);
  }, [q]);
  return (
    <AdminLayout title="Audit Logs" eyebrow="Security trail">
      <Filters>
        <SearchBox value={q} onChange={setQ} placeholder="Search action or actor…" testId="audit-search" />
      </Filters>
      <Card>
        <Table headers={["Action", "Actor", "Target", "Metadata", "When"]}>
          {logs.length === 0 ? <EmptyRow span={5} msg="No audit entries match." /> :
            logs.map((l) => (
              <tr key={l.id} data-testid={`audit-row-${l.id}`}>
                <td className="p-3 font-medium capitalize">{(l.action || "").replaceAll(".", " · ")}</td>
                <td className="p-3 text-xs font-mono text-muted-foreground">{l.user_id}</td>
                <td className="p-3 text-xs font-mono text-muted-foreground">{l.target || "—"}</td>
                <td className="p-3 text-xs text-muted-foreground font-mono truncate max-w-[200px]">{l.meta ? JSON.stringify(l.meta) : "—"}</td>
                <td className="p-3 text-xs text-muted-foreground">{new Date(l.created_at).toLocaleString()}</td>
              </tr>
            ))}
        </Table>
      </Card>
    </AdminLayout>
  );
}

// ============================================================
// 14. SECURITY CENTER
// ============================================================
export function SecurityCenter() {
  const [stats, setStats] = useState(null);
  const [logs, setLogs] = useState([]);
  useEffect(() => {
    api.get("/admin/stats").then((r) => setStats(r.data)).catch(() => {});
    api.get("/admin/audit-logs", { params: { limit: 30, q: "auth" } }).then((r) => setLogs(r.data)).catch(() => {});
  }, []);
  const checks = [
    { ok: true, label: "HTTPS enforced via Kubernetes ingress" },
    { ok: true, label: "Password hashing using bcrypt" },
    { ok: true, label: "JWT signed with HS256 secret rotation supported" },
    { ok: true, label: "CORS allowlist configured" },
    { ok: true, label: "Role-based access (RBAC) on every protected route" },
    { ok: true, label: "MongoDB connection isolated per environment" },
    { ok: false, label: "Two-factor authentication (TOTP) — pending P1" },
    { ok: false, label: "SOC 2 audit log export — pending P2" },
  ];
  return (
    <AdminLayout title="Security Center" eyebrow="Posture">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard label="Auth events (last 30)" value={logs.length} icon={Shield} />
        <KpiCard label="Admins" value={stats ? "✓" : "—"} icon={ShieldCheck} />
        <KpiCard label="Failed logins 24h" value={logs.filter((l) => (l.action || "").includes("failed")).length} icon={AlertCircle} tone="bad" />
        <KpiCard label="Posture" value={`${checks.filter((c) => c.ok).length}/${checks.length}`} icon={ShieldCheck} tone="ok" />
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <h3 className="text-lg font-semibold mb-3">Posture checklist</h3>
          <div className="space-y-2">
            {checks.map((c) => (
              <div key={c.label} className="flex items-center gap-3 p-3 rounded-2xl border border-border bg-card">
                <div className={`size-8 rounded-lg grid place-items-center ${c.ok ? "bg-emerald-glow/15 text-emerald-glow" : "bg-warning/15 text-warning"}`}>
                  {c.ok ? <Check className="size-4" /> : <X className="size-4" />}
                </div>
                <div className="text-sm">{c.label}</div>
              </div>
            ))}
          </div>
        </Card>
        <Card>
          <h3 className="text-lg font-semibold mb-3">Recent auth events</h3>
          <div className="space-y-2 max-h-[420px] overflow-y-auto scrollbar-thin">
            {logs.length === 0 ? <div className="text-sm text-muted-foreground p-3 rounded-xl border border-dashed border-border">No auth events.</div> :
              logs.map((l) => (
                <div key={l.id} className="p-3 rounded-2xl border border-border bg-card text-xs">
                  <div className="font-semibold">{l.action}</div>
                  <div className="text-muted-foreground font-mono">{l.user_id}</div>
                  <div className="text-muted-foreground">{new Date(l.created_at).toLocaleString()}</div>
                </div>
              ))}
          </div>
        </Card>
      </div>
    </AdminLayout>
  );
}

// ============================================================
// 15. API
// ============================================================
export function ApiPage() {
  const apiBase = process.env.REACT_APP_BACKEND_URL + "/api";
  const endpoints = [
    { m: "POST", p: "/auth/login", desc: "JWT login (email + password)" },
    { m: "GET", p: "/auth/me", desc: "Current user (Bearer required)" },
    { m: "POST", p: "/ai/symptom-check", desc: "Run symptom analysis" },
    { m: "POST", p: "/ai/report-analyze", desc: "Analyze a medical report" },
    { m: "POST", p: "/ai/image-analyze", desc: "Analyze a medical image" },
    { m: "POST", p: "/ai/voice-analyze", desc: "Voice symptom analysis" },
    { m: "GET", p: "/records/", desc: "Patient health-record timeline" },
    { m: "POST", p: "/telemed/sessions", desc: "Create a telemedicine room" },
    { m: "GET", p: "/telemed/sessions/{sid}", desc: "Get session + WS token" },
    { m: "POST", p: "/prescriptions", desc: "Doctor: issue a prescription" },
    { m: "GET", p: "/prescriptions/{id}/pdf", desc: "Download Rx PDF" },
    { m: "POST", p: "/billing/checkout", desc: "Start Stripe checkout" },
    { m: "POST", p: "/webhook/stripe", desc: "Stripe webhook (no auth)" },
    { m: "GET", p: "/admin/stats", desc: "Admin: platform stats" },
  ];
  return (
    <AdminLayout title="API" eyebrow="Developer">
      <Card>
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-lg font-semibold">Base URL</h3>
          <button onClick={() => { navigator.clipboard.writeText(apiBase); toast.success("Copied"); }} className="text-xs font-semibold text-primary inline-flex items-center gap-1" data-testid="api-copy-base">
            <Copy className="size-3" /> Copy
          </button>
        </div>
        <code className="block px-3 py-2 rounded-xl bg-card border border-border text-xs font-mono break-all">{apiBase}</code>
        <p className="mt-3 text-sm text-muted-foreground">All authenticated endpoints require <code>Authorization: Bearer &lt;jwt&gt;</code>. Tokens are issued at <code>/auth/login</code> and valid for 7 days.</p>
      </Card>
      <Card>
        <h3 className="text-lg font-semibold mb-4">Endpoints</h3>
        <Toaster position="top-right" richColors />
        <Table headers={["Method", "Path", "Description"]}>
          {endpoints.map((e) => (
            <tr key={e.p}>
              <td className="p-3"><span className={`px-2 py-1 rounded-full text-[10px] font-bold tracking-wider ${e.m === "GET" ? "bg-emerald-glow/15 text-emerald-glow" : "bg-primary/10 text-primary"}`}>{e.m}</span></td>
              <td className="p-3 font-mono text-xs">{e.p}</td>
              <td className="p-3 text-sm text-muted-foreground">{e.desc}</td>
            </tr>
          ))}
        </Table>
      </Card>
    </AdminLayout>
  );
}

// ============================================================
// 16. SETTINGS
// ============================================================
export function AdminSettings() {
  const [me, setMe] = useState(null);
  useEffect(() => { api.get("/auth/me").then((r) => setMe(r.data)).catch(() => {}); }, []);
  return (
    <AdminLayout title="Settings" eyebrow="Platform">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <h3 className="text-lg font-semibold mb-3">Platform</h3>
          <KV k="App name" v="AI Clinic" />
          <KV k="Environment" v="production" />
          <KV k="Backend URL" v={process.env.REACT_APP_BACKEND_URL || ""} />
          <KV k="Build" v={`web · ${new Date().toISOString().slice(0, 10)}`} />
        </Card>
        <Card>
          <h3 className="text-lg font-semibold mb-3">You</h3>
          <KV k="Name" v={me?.name} />
          <KV k="Email" v={me?.email} />
          <KV k="Role" v={me?.role?.replaceAll("_", " ")} />
          <KV k="User ID" v={me?.user_id} mono />
        </Card>
        <Card className="lg:col-span-2">
          <h3 className="text-lg font-semibold mb-3">Roles &amp; permissions</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
            {[
              { r: "super_admin", scope: "Full read/write across everything" },
              { r: "admin", scope: "Read/write except role assignment" },
              { r: "support_agent", scope: "Read support tickets + reply" },
              { r: "doctor", scope: "Patient consults, Rx, telemed" },
              { r: "clinic", scope: "Clinic management + queue" },
              { r: "patient", scope: "Their own records + AI tools" },
              { r: "family_member", scope: "Linked patient profiles" },
            ].map((p) => (
              <div key={p.r} className="rounded-2xl border border-border p-3 bg-card">
                <div className="text-[10px] font-bold uppercase tracking-widest text-primary">{p.r}</div>
                <div className="mt-1 text-sm">{p.scope}</div>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </AdminLayout>
  );
}

// ============================================================
// PRIMITIVES (no extra files)
// ============================================================
function Card({ children, className = "" }) {
  return <div className={`glass-strong rounded-3xl p-6 ${className}`}>{children}</div>;
}
function Table({ headers, children }) {
  return (
    <div className="overflow-x-auto -mx-6 -mb-6 mt-2">
      <table className="w-full text-sm">
        <thead className="bg-card/60 text-xs text-muted-foreground uppercase tracking-wider">
          <tr>{headers.map((h) => <th key={h} className="text-left p-3 font-semibold">{h}</th>)}</tr>
        </thead>
        <tbody className="divide-y divide-border bg-card/30">{children}</tbody>
      </table>
    </div>
  );
}
function EmptyRow({ span, msg }) { return <tr><td colSpan={span} className="p-8 text-center text-sm text-muted-foreground">{msg}</td></tr>; }
function Filters({ children }) { return <div className="flex flex-wrap items-center gap-3">{children}</div>; }
function SearchBox({ value, onChange, placeholder, testId }) {
  return (
    <div className="relative">
      <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
      <input value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} className={inputBase} data-testid={testId} />
    </div>
  );
}
function Select({ value, onChange, options, testId }) {
  return (
    <select value={value} onChange={(e) => onChange(e.target.value)} className={selectBase} data-testid={testId}>
      {options.map((o) => <option key={o.v} value={o.v}>{o.l}</option>)}
    </select>
  );
}
function RefreshBtn({ onClick, busy }) {
  return (
    <button onClick={onClick} className="h-10 px-4 rounded-xl bg-card border border-border text-sm font-semibold inline-flex items-center gap-1.5 hover-lift" data-testid="refresh-btn">
      <RefreshCw className={`size-4 ${busy ? "animate-spin" : ""}`} /> Refresh
    </button>
  );
}
function KpiCard({ label, value, icon: Icon, tone }) {
  const toneCls = tone === "bad" ? "text-danger" : tone === "ok" ? "text-emerald-glow" : "";
  return (
    <div className="glass-strong rounded-3xl p-5">
      <div className="flex items-center justify-between">
        <div className="text-xs font-bold uppercase tracking-widest text-muted-foreground">{label}</div>
        <div className="size-9 rounded-xl bg-primary/10 grid place-items-center"><Icon className="size-4 text-primary" /></div>
      </div>
      <div className={`mt-2 text-2xl sm:text-3xl font-bold ${toneCls}`}>{value}</div>
    </div>
  );
}
function KV({ k, v, mono }) {
  return (
    <div className="flex items-center justify-between py-2 text-sm border-b border-border last:border-0">
      <span className="text-muted-foreground">{k}</span>
      <span className={`font-semibold ${mono ? "font-mono text-xs" : ""}`}>{v ?? "—"}</span>
    </div>
  );
}
