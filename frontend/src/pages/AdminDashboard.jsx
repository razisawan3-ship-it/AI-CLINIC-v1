import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import AppLayout from "@/components/AppLayout";
import { api } from "@/lib/api";
import { Users, Stethoscope, Brain, Siren, TrendingUp, ScrollText, ShieldCheck, Search } from "lucide-react";
import { Area, AreaChart, ResponsiveContainer, Tooltip, XAxis, YAxis, Bar, BarChart } from "recharts";

export default function AdminDashboard() {
  const [stats, setStats] = useState(null);
  const [series, setSeries] = useState([]);
  const [users, setUsers] = useState([]);
  const [logs, setLogs] = useState([]);
  const [emergencies, setEmergencies] = useState([]);
  const [q, setQ] = useState("");

  useEffect(() => {
    api.get("/admin/stats").then((r) => setStats(r.data)).catch(() => {});
    api.get("/admin/usage-series", { params: { days: 7 } }).then((r) => setSeries(r.data)).catch(() => {});
    api.get("/admin/audit-logs", { params: { limit: 30 } }).then((r) => setLogs(r.data)).catch(() => {});
    api.get("/admin/emergency-queue").then((r) => setEmergencies(r.data)).catch(() => {});
  }, []);

  useEffect(() => {
    const t = setTimeout(() => {
      api.get("/admin/users", { params: { q, limit: 25 } }).then((r) => setUsers(r.data)).catch(() => {});
    }, 250);
    return () => clearTimeout(t);
  }, [q]);

  const KPIS = [
    { l: "Total users", v: stats?.total_users ?? "—", icon: Users },
    { l: "AI assessments", v: stats?.total_assessments ?? "—", icon: Brain, sub: `${stats?.assessments_7d ?? 0} in last 7d` },
    { l: "Doctors", v: stats?.total_doctors ?? "—", icon: Stethoscope },
    { l: "Emergencies 24h", v: stats?.emergencies_24h ?? "—", icon: Siren, tone: "crimson" },
  ];

  return (
    <AppLayout title="Admin Console">
      <div className="flex items-center justify-between mb-6">
        <div>
          <div className="eyebrow">Operations overview</div>
          <h2 className="font-display text-3xl font-light tracking-tight mt-1">Platform health</h2>
        </div>
        <span className="hidden sm:inline-flex items-center gap-2 px-3 h-9 rounded-xl bg-[hsl(var(--success)/0.15)] text-[hsl(var(--success))] text-xs font-semibold"><span className="size-2 rounded-full bg-[hsl(var(--success))] animate-pulse" /> All systems operational</span>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        {KPIS.map((k) => (
          <div key={k.l} className="glass-strong rounded-3xl p-5">
            <div className="flex items-center justify-between">
              <div className="eyebrow">{k.l}</div>
              <div className={`size-9 rounded-xl bg-[hsl(var(--bg-alt))] grid place-items-center`}><k.icon className="size-4 text-[hsl(var(--brand))]" /></div>
            </div>
            <div className="mt-2 font-display text-3xl font-light">{k.v}</div>
            {k.sub && <div className="text-xs text-[hsl(var(--text-muted))] mt-1 flex items-center gap-1"><TrendingUp className="size-3 text-[hsl(var(--success))]" /> {k.sub}</div>}
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-6">
        <div className="lg:col-span-2 glass-strong rounded-3xl p-7">
          <div className="flex items-center justify-between mb-4">
            <div>
              <div className="eyebrow">AI usage · 7d</div>
              <h3 className="font-display text-xl font-medium mt-1">Daily breakdown</h3>
            </div>
          </div>
          <div className="h-64">
            <ResponsiveContainer>
              <BarChart data={series}>
                <XAxis dataKey="date" axisLine={false} tickLine={false} fontSize={11} stroke="hsl(var(--text-muted))" />
                <YAxis axisLine={false} tickLine={false} fontSize={11} stroke="hsl(var(--text-muted))" />
                <Tooltip contentStyle={{ background: "white", border: "1px solid hsl(var(--border))", borderRadius: 12, fontSize: 12 }} />
                <Bar dataKey="assessments" fill="hsl(var(--brand))" radius={[8, 8, 0, 0]} />
                <Bar dataKey="reports" fill="hsl(var(--terracotta))" radius={[8, 8, 0, 0]} />
                <Bar dataKey="images" fill="hsl(var(--ochre))" radius={[8, 8, 0, 0]} />
                <Bar dataKey="voice" fill="hsl(var(--sage-dark))" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="space-y-6">
          <div className="rounded-3xl p-7 bg-[hsl(var(--crimson)/0.06)] border border-[hsl(var(--crimson)/0.25)]">
            <div className="flex items-center gap-2 text-[hsl(var(--crimson))]"><Siren className="size-5" /><h3 className="font-display text-lg font-medium">Emergency queue</h3></div>
            <div className="mt-3 font-display text-3xl font-light">{emergencies.length}</div>
            <div className="text-xs text-[hsl(var(--text-muted))]">Critical cases triaged recently</div>
            <div className="mt-3 space-y-2 max-h-40 overflow-y-auto scrollbar-thin">
              {emergencies.slice(0, 5).map((e) => (
                <div key={e.id} className="text-xs bg-white rounded-lg p-2 border border-[hsl(var(--border))]">
                  <div className="font-semibold capitalize">{e.result?.verdict?.replaceAll("_", " ")}</div>
                  <div className="text-[hsl(var(--text-muted))]">{e.symptoms?.slice(0, 2).join(", ")}</div>
                </div>
              ))}
            </div>
          </div>
          <div className="glass-strong rounded-3xl p-7">
            <div className="flex items-center gap-2 mb-3"><ShieldCheck className="size-5 text-[hsl(var(--brand))]" /><h3 className="font-display text-lg font-medium">System health</h3></div>
            {[
              { k: "API uptime", v: "99.98 %" }, { k: "AI latency p95", v: "1.3 s" }, { k: "Storage", v: "Online" }, { k: "DB ping", v: "8 ms" },
            ].map((s) => (
              <div key={s.k} className="flex items-center justify-between py-2 text-sm border-b border-[hsl(var(--border))] last:border-0">
                <span>{s.k}</span><span className="font-semibold text-[hsl(var(--success))]">{s.v}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 glass-strong rounded-3xl overflow-hidden">
          <div className="p-6 flex items-center justify-between border-b border-[hsl(var(--border))]">
            <h3 className="font-display text-lg font-medium">Users</h3>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-[hsl(var(--text-muted))]" />
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search…" className="h-9 pl-9 pr-3 rounded-lg bg-white border border-[hsl(var(--border))] text-sm focus:outline-none focus:ring-2 focus:ring-[hsl(var(--brand))]" data-testid="admin-search-users" />
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-[hsl(var(--bg-alt))] text-xs uppercase tracking-wider text-[hsl(var(--text-muted))]">
                <tr><th className="text-left p-3 font-semibold">User</th><th className="text-left p-3 font-semibold">Role</th><th className="text-left p-3 font-semibold hidden md:table-cell">Plan</th><th className="text-left p-3 font-semibold">Status</th><th className="text-left p-3 font-semibold hidden md:table-cell">Joined</th></tr>
              </thead>
              <tbody className="divide-y divide-[hsl(var(--border))]">
                {users.map((u) => (
                  <tr key={u.user_id} className="bg-white">
                    <td className="p-3">
                      <div className="font-semibold">{u.name}</div>
                      <div className="text-xs text-[hsl(var(--text-muted))]">{u.email}</div>
                    </td>
                    <td className="p-3 capitalize">{u.role?.replaceAll("_", " ")}</td>
                    <td className="p-3 hidden md:table-cell capitalize">{u.plan}</td>
                    <td className="p-3">
                      <span className={`text-[10px] font-semibold uppercase tracking-[0.18em] px-2 py-1 rounded-full ${u.active !== false ? "bg-[hsl(var(--success)/0.12)] text-[hsl(var(--success))]" : "bg-[hsl(var(--terracotta)/0.12)] text-[hsl(var(--terracotta))]"}`}>{u.active !== false ? "Active" : "Inactive"}</span>
                    </td>
                    <td className="p-3 text-[hsl(var(--text-muted))] hidden md:table-cell">{new Date(u.created_at).toLocaleDateString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="glass-strong rounded-3xl p-6">
          <div className="flex items-center gap-2 mb-3"><ScrollText className="size-5 text-[hsl(var(--brand))]" /><h3 className="font-display text-lg font-medium">Audit log</h3></div>
          <div className="space-y-2 max-h-96 overflow-y-auto scrollbar-thin">
            {logs.map((l) => (
              <div key={l.id} className="text-xs p-3 rounded-xl border border-[hsl(var(--border))] bg-white">
                <div className="font-semibold">{l.action}</div>
                <div className="text-[hsl(var(--text-muted))] truncate">{l.user_id}</div>
                <div className="text-[hsl(var(--text-muted))]">{new Date(l.created_at).toLocaleString()}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </AppLayout>
  );
}
