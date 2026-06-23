import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import AdminLayout from "@/components/AdminLayout";
import { api } from "@/lib/api";
import {
  Users, Building2, Brain, Siren, TrendingUp, ArrowUpRight, ScrollText, ShieldCheck,
  CreditCard,
} from "lucide-react";
import { Area, AreaChart, Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

export default function AdminDashboard() {
  const [stats, setStats] = useState(null);
  const [series, setSeries] = useState([]);
  const [revenue, setRevenue] = useState([]);
  const [logs, setLogs] = useState([]);
  const [emergencies, setEmergencies] = useState([]);
  const [health, setHealth] = useState(null);

  useEffect(() => {
    api.get("/admin/stats").then((r) => setStats(r.data)).catch(() => {});
    api.get("/admin/usage-series", { params: { days: 7 } }).then((r) => setSeries(r.data)).catch(() => {});
    api.get("/admin/revenue-series", { params: { months: 12 } }).then((r) => setRevenue(r.data)).catch(() => {});
    api.get("/admin/audit-logs", { params: { limit: 8 } }).then((r) => setLogs(r.data)).catch(() => {});
    api.get("/admin/emergency-queue").then((r) => setEmergencies(r.data)).catch(() => {});
    api.get("/admin/system-health").then((r) => setHealth(r.data)).catch(() => {});
  }, []);

  const fmtCurrency = (v) => {
    if (v === null || v === undefined) return "—";
    if (v >= 1e6) return `$${(v / 1e6).toFixed(1)}M`;
    if (v >= 1e3) return `$${(v / 1e3).toFixed(1)}k`;
    return `$${Number(v).toFixed(0)}`;
  };
  const fmtCount = (v) => (v === null || v === undefined ? "—" : v.toLocaleString());

  return (
    <AdminLayout title="Operations overview" eyebrow="Admin Console">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Kpi label="MRR" value={fmtCurrency(stats?.mrr)} delta={`${stats?.paid_users ?? 0} paid users`} icon={CreditCard} testId="kpi-mrr" />
        <Kpi label="Active users" value={fmtCount(stats?.total_users)} delta={`${stats?.total_patients ?? 0} patients`} icon={Users} testId="kpi-users" />
        <Kpi label="AI assessments / 7d" value={fmtCount(stats?.assessments_7d)} delta={`${fmtCount(stats?.total_assessments)} total`} icon={Brain} testId="kpi-assessments" />
        <Kpi label="Doctors / Clinics" value={`${stats?.total_doctors ?? 0} / ${stats?.total_clinics ?? 0}`} delta={`${stats?.total_telemed ?? 0} consults`} icon={Building2} testId="kpi-network" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 glass-strong rounded-3xl p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <div className="text-xs font-bold uppercase tracking-widest text-primary">Revenue · last 12 months</div>
              <h3 className="text-xl font-semibold mt-1">
                {fmtCurrency((stats?.arr ?? 0))} ARR
                {revenue.length > 1 && revenue[revenue.length - 2]?.revenue > 0 ? (
                  <span className="ml-2 text-sm font-medium text-emerald-glow">
                    {(((revenue[revenue.length - 1].revenue / revenue[revenue.length - 2].revenue) - 1) * 100).toFixed(0)}% MoM
                  </span>
                ) : null}
              </h3>
            </div>
            <Link to="/admin/payments" className="text-xs font-semibold text-primary inline-flex items-center gap-1" data-testid="overview-export">
              View payments <ArrowUpRight className="size-3" />
            </Link>
          </div>
          <div className="h-64">
            <ResponsiveContainer>
              <AreaChart data={revenue}>
                <defs>
                  <linearGradient id="rg" x1="0" x2="0" y1="0" y2="1">
                    <stop offset="0%" stopColor="hsl(var(--primary))" stopOpacity={0.5} />
                    <stop offset="100%" stopColor="hsl(var(--primary))" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <XAxis dataKey="month" axisLine={false} tickLine={false} fontSize={11} />
                <YAxis axisLine={false} tickLine={false} fontSize={11} />
                <Tooltip contentStyle={{ background: "white", border: "1px solid hsl(var(--border))", borderRadius: 12, fontSize: 12 }} formatter={(v) => fmtCurrency(v)} />
                <Area type="monotone" dataKey="revenue" stroke="hsl(var(--primary))" strokeWidth={2.5} fill="url(#rg)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="glass-strong rounded-3xl p-6">
          <div className="text-xs font-bold uppercase tracking-widest text-primary">AI assessments · 7d</div>
          <div className="text-2xl font-bold mt-2">{fmtCount(stats?.assessments_7d)}</div>
          <div className="text-xs text-emerald-glow font-semibold flex items-center gap-1">
            <TrendingUp className="size-3" /> vs 7-day window
          </div>
          <div className="h-40 mt-4">
            <ResponsiveContainer>
              <BarChart data={series}>
                <XAxis dataKey="date" axisLine={false} tickLine={false} fontSize={11} />
                <Bar dataKey="total" fill="hsl(var(--primary))" radius={[6, 6, 0, 0]} />
                <Tooltip contentStyle={{ background: "white", border: "1px solid hsl(var(--border))", borderRadius: 12, fontSize: 12 }} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 glass-strong rounded-3xl overflow-hidden">
          <div className="p-6 flex items-center justify-between">
            <h3 className="text-xl font-semibold">Recent activity</h3>
            <Link to="/admin/audit" className="text-xs font-semibold text-primary" data-testid="overview-view-audit">View all</Link>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-card text-xs text-muted-foreground uppercase tracking-wider">
                <tr>
                  <th className="text-left p-3 font-semibold">Action</th>
                  <th className="text-left p-3 font-semibold hidden md:table-cell">Actor</th>
                  <th className="text-left p-3 font-semibold">Target</th>
                  <th className="text-left p-3 font-semibold hidden md:table-cell">Time</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border bg-card/40">
                {logs.length === 0 ? (
                  <tr><td colSpan={4} className="p-6 text-center text-muted-foreground text-sm">No activity yet.</td></tr>
                ) : logs.slice(0, 8).map((l) => (
                  <tr key={l.id} data-testid={`overview-audit-${l.id}`}>
                    <td className="p-3 font-medium capitalize">{(l.action || "").replaceAll(".", " · ")}</td>
                    <td className="p-3 text-muted-foreground hidden md:table-cell font-mono text-xs truncate max-w-[180px]">{l.user_id}</td>
                    <td className="p-3 text-muted-foreground font-mono text-xs truncate max-w-[160px]">{l.target || "—"}</td>
                    <td className="p-3 text-muted-foreground hidden md:table-cell">{l.created_at ? new Date(l.created_at).toLocaleString() : ""}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="space-y-6">
          <div className="glass-strong rounded-3xl p-6" data-testid="overview-health">
            <div className="text-xs font-bold uppercase tracking-widest text-primary mb-3 flex items-center gap-2"><ShieldCheck className="size-4" /> System health</div>
            <Health k="API" v={health?.db_ok ? "OK" : "Down"} ok={health?.db_ok} />
            <Health k="DB latency" v={health?.db_ping_ms !== null && health?.db_ping_ms !== undefined ? `${health.db_ping_ms} ms` : "—"} ok={true} />
            <Health k="Users coll." v={health?.collection_counts?.users?.toLocaleString() ?? "—"} ok={true} />
            <Health k="Audit log" v={health?.collection_counts?.audit_logs?.toLocaleString() ?? "—"} ok={true} />
          </div>

          <div className="rounded-3xl p-6 bg-danger/5 border border-danger/30" data-testid="overview-emergency">
            <div className="flex items-center gap-2 text-danger">
              <Siren className="size-5" />
              <h3 className="font-semibold">Emergency monitoring</h3>
            </div>
            <div className="mt-3 text-3xl font-bold">{emergencies.length}</div>
            <div className="text-xs text-muted-foreground">Active critical cases escalated</div>
            <Link to="/admin/emergency" className="mt-4 w-full h-10 rounded-xl gradient-brand text-white font-semibold inline-flex items-center justify-center gap-1.5 shadow-glow" data-testid="overview-emergency-cta">
              Open queue
            </Link>
          </div>
        </div>
      </div>
    </AdminLayout>
  );
}

function Kpi({ label, value, delta, icon: Icon, testId }) {
  return (
    <div className="glass-strong rounded-3xl p-5" data-testid={testId}>
      <div className="flex items-center justify-between">
        <div className="text-xs font-bold uppercase tracking-widest text-muted-foreground">{label}</div>
        <div className="size-9 rounded-xl bg-primary/10 grid place-items-center"><Icon className="size-4 text-primary" /></div>
      </div>
      <div className="mt-2 text-2xl sm:text-3xl font-bold">{value}</div>
      <div className="text-xs text-emerald-glow font-semibold flex items-center gap-1 mt-1">
        <TrendingUp className="size-3" /> {delta}
      </div>
    </div>
  );
}

function Health({ k, v, ok }) {
  return (
    <div className="flex items-center justify-between py-2 text-sm border-b border-border last:border-0">
      <span className="font-medium">{k}</span>
      <span className={`font-mono ${ok ? "text-emerald-glow" : "text-danger"}`}>{v}</span>
    </div>
  );
}

// (icon imports above already include CreditCard)
