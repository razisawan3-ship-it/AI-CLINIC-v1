import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowUpRight, Brain, Calendar, HeartPulse, Plus, Sparkle, TrendingUp, Users, Activity,
  Pill, FileText, Mic, MapPin, Image as ImageIcon, Stethoscope
} from "lucide-react";
import { Area, AreaChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import AppLayout from "@/components/AppLayout";
import { useAuth } from "@/lib/auth";
import { api } from "@/lib/api";

const QUICK = [
  { to: "/assessment", icon: Brain, t: "New Assessment" },
  { to: "/symptom-checker", icon: Stethoscope, t: "Symptom Checker" },
  { to: "/report-analyzer", icon: FileText, t: "Analyze Report" },
  { to: "/image-analyzer", icon: ImageIcon, t: "Scan Image" },
  { to: "/voice-analyzer", icon: Mic, t: "Voice Check" },
  { to: "/doctors", icon: MapPin, t: "Find Doctor" },
];

const TREND = [
  { d: "Mon", v: 72 }, { d: "Tue", v: 78 }, { d: "Wed", v: 76 }, { d: "Thu", v: 82 },
  { d: "Fri", v: 80 }, { d: "Sat", v: 88 }, { d: "Sun", v: 92 },
];

export default function PatientDashboard() {
  const { user } = useAuth();
  const [records, setRecords] = useState([]);
  const [appts, setAppts] = useState([]);
  const [family, setFamily] = useState([]);
  const [assessments, setAssessments] = useState([]);
  const greeting = (() => {
    const h = new Date().getHours();
    if (h < 12) return "Good morning";
    if (h < 18) return "Good afternoon";
    return "Good evening";
  })();

  useEffect(() => {
    Promise.all([
      api.get("/records").then((r) => setRecords(r.data)).catch(() => {}),
      api.get("/appointments").then((r) => setAppts(r.data)).catch(() => {}),
      api.get("/family").then((r) => setFamily(r.data)).catch(() => {}),
      api.get("/ai/assessments").then((r) => setAssessments(r.data)).catch(() => {}),
    ]);
  }, []);

  const upcoming = appts.find((a) => a.status === "scheduled");
  const latestAssess = assessments[0];
  const score = latestAssess?.result?.risk_score != null ? Math.max(0, 100 - latestAssess.result.risk_score) : 92;
  const urgency = latestAssess?.result?.urgency || "routine";

  return (
    <AppLayout title="Dashboard">
      <div className="space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <div className="text-sm text-[hsl(var(--text-muted))]" data-testid="dashboard-greeting">{greeting}, {user?.name?.split(" ")[0] || "there"}</div>
            <h2 className="font-display text-3xl sm:text-4xl font-light tracking-tight">Your health looks <span className="text-[hsl(var(--brand))]">strong today</span>.</h2>
          </div>
          <Link to="/assessment" className="inline-flex h-11 items-center gap-2 px-5 rounded-xl brand-gradient text-white font-semibold shadow-md hover:scale-[1.02] transition" data-testid="dashboard-new-assessment">
            <Plus className="size-4" /> New assessment
          </Link>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {QUICK.map((q) => (
            <Link key={q.to} to={q.to} className="glass-strong rounded-2xl p-4 hover-lift flex flex-col items-start gap-2" data-testid={`quick-${q.to.replace("/", "")}`}>
              <div className="size-10 rounded-xl bg-[hsl(var(--bg-alt))] grid place-items-center"><q.icon className="size-5 text-[hsl(var(--brand))]" /></div>
              <div className="text-sm font-semibold">{q.t}</div>
            </Link>
          ))}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Health score */}
          <div className="glass-strong rounded-3xl p-7 relative overflow-hidden">
            <div className="eyebrow">Health score</div>
            <div className="mt-2 flex items-end gap-2">
              <div className="text-5xl font-display font-light">{score}</div>
              <div className="text-sm text-[hsl(var(--success))] font-semibold mb-1.5 flex items-center gap-1"><TrendingUp className="size-4" /> +4</div>
            </div>
            <div className="mt-2 text-sm text-[hsl(var(--text-muted))]">{score >= 80 ? "Excellent — keep going." : score >= 60 ? "Stable — small wins compound." : "Needs attention."}</div>
            <div className="mt-5 h-2 rounded-full bg-[hsl(var(--bg-alt))] overflow-hidden">
              <div className="h-full rounded-full brand-gradient transition-all" style={{ width: `${score}%` }} />
            </div>
          </div>

          {/* Risk level */}
          <div className="glass-strong rounded-3xl p-7">
            <div className="eyebrow">Risk level</div>
            <div className={`mt-3 inline-flex items-center gap-2 px-3 py-1 rounded-full text-sm font-semibold ${
              urgency === "emergency" ? "bg-[hsl(var(--crimson)/0.1)] text-[hsl(var(--crimson))]" :
              urgency === "urgent" ? "bg-[hsl(var(--terracotta)/0.12)] text-[hsl(var(--terracotta))]" :
              urgency === "soon" ? "bg-[hsl(var(--ochre)/0.15)] text-[hsl(var(--ochre))]" :
              "bg-[hsl(var(--success)/0.12)] text-[hsl(var(--success))]"
            }`}>
              <span className="size-2 rounded-full bg-current animate-pulse" /> {urgency === "routine" ? "Low" : urgency}
            </div>
            <div className="mt-4 grid grid-cols-3 gap-2 text-center">
              {[
                { k: "Cardio", v: "OK" }, { k: "Metabolic", v: "OK" }, { k: "Mental", v: "Watch" },
              ].map((r) => (
                <div key={r.k} className="rounded-xl bg-[hsl(var(--bg-alt))] p-2">
                  <div className="text-[10px] uppercase font-bold text-[hsl(var(--text-muted))]">{r.k}</div>
                  <div className="text-sm font-semibold mt-0.5">{r.v}</div>
                </div>
              ))}
            </div>
            <div className="mt-4 text-xs text-[hsl(var(--text-muted))]">{latestAssess ? "Latest AI assessment factored in." : "Run your first AI assessment for a tailored score."}</div>
          </div>

          {/* Next appointment */}
          <div className="rounded-3xl p-7 brand-gradient text-white relative">
            <div className="text-[10px] font-bold uppercase tracking-[0.25em] text-white/80">Upcoming</div>
            {upcoming ? (
              <>
                <div className="mt-3 text-2xl font-display font-medium">{upcoming.doctor_name}</div>
                <div className="text-sm text-white/80">{upcoming.specialty} · {upcoming.mode === "telemedicine" ? "Telemedicine" : "In-person"}</div>
                <div className="mt-5 flex items-center gap-3 text-sm"><Calendar className="size-4" /> {new Date(upcoming.scheduled_at).toLocaleString()}</div>
              </>
            ) : (
              <>
                <div className="mt-3 text-2xl font-display font-medium">No upcoming visit</div>
                <div className="text-sm text-white/80">Book a doctor when you need one.</div>
              </>
            )}
            <Link to="/appointments" className="mt-6 w-full h-10 rounded-xl bg-white text-[hsl(var(--brand))] font-semibold inline-flex items-center justify-center gap-2" data-testid="dashboard-book-appt">
              {upcoming ? "Manage" : "Book appointment"}
            </Link>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 glass-strong rounded-3xl p-7">
            <div className="flex items-center justify-between mb-3">
              <div>
                <div className="eyebrow">Health timeline</div>
                <h3 className="text-xl font-display font-medium mt-1">Wellness trend</h3>
              </div>
            </div>
            <div className="h-64">
              <ResponsiveContainer>
                <AreaChart data={TREND}>
                  <defs>
                    <linearGradient id="hg" x1="0" x2="0" y1="0" y2="1">
                      <stop offset="0%" stopColor="hsl(var(--brand))" stopOpacity={0.4} />
                      <stop offset="100%" stopColor="hsl(var(--brand))" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <XAxis dataKey="d" axisLine={false} tickLine={false} fontSize={11} stroke="hsl(var(--text-muted))" />
                  <YAxis hide domain={[60, 100]} />
                  <Tooltip contentStyle={{ background: "white", border: "1px solid hsl(var(--border))", borderRadius: 12, fontSize: 12 }} />
                  <Area type="monotone" dataKey="v" stroke="hsl(var(--brand))" strokeWidth={2.5} fill="url(#hg)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="glass-strong rounded-3xl p-7">
            <div className="flex items-center justify-between mb-3">
              <div>
                <div className="eyebrow">AI recommendations</div>
                <h3 className="text-xl font-display font-medium mt-1">For you</h3>
              </div>
              <Sparkle className="size-5 text-[hsl(var(--brand))]" />
            </div>
            <div className="space-y-2">
              {(latestAssess?.result?.recommendations || [
                "Schedule a routine cognitive check",
                "Add 20 min cardio today",
                "Refill prescriptions on schedule",
              ]).slice(0, 4).map((t, i) => (
                <div key={i} className="flex items-start gap-3 p-3 rounded-2xl hover:bg-[hsl(var(--bg-alt))] transition cursor-pointer">
                  <div className="size-9 rounded-xl bg-[hsl(var(--bg-alt))] grid place-items-center shrink-0">
                    <Brain className="size-4 text-[hsl(var(--brand))]" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-semibold">{t}</div>
                  </div>
                  <ArrowUpRight className="size-4 text-[hsl(var(--text-muted))]" />
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="glass-strong rounded-3xl p-7">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-xl font-display font-medium">Latest records</h3>
              <Link to="/records" className="text-xs font-semibold text-[hsl(var(--brand))]" data-testid="dashboard-records-link">View all</Link>
            </div>
            <div className="space-y-2">
              {records.length === 0 && <div className="text-sm text-[hsl(var(--text-muted))] p-3">No records yet. Run an assessment or upload a report.</div>}
              {records.slice(0, 4).map((r) => (
                <div key={r.id} className="flex items-center gap-3 p-3 rounded-2xl border border-[hsl(var(--border))] bg-white">
                  <div className="size-10 rounded-xl bg-[hsl(var(--bg-alt))] grid place-items-center"><Activity className="size-4 text-[hsl(var(--brand))]" /></div>
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-semibold truncate">{r.title}</div>
                    <div className="text-xs text-[hsl(var(--text-muted))]">{new Date(r.date).toLocaleDateString()} · {r.category}</div>
                  </div>
                  <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-[hsl(var(--brand))]">{r.tags?.[0] || "record"}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="glass-strong rounded-3xl p-7">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2"><Users className="size-5 text-[hsl(var(--brand))]" /><h3 className="text-xl font-display font-medium">Family</h3></div>
              <Link to="/family" className="text-xs font-semibold text-[hsl(var(--brand))]" data-testid="dashboard-family-link">Manage</Link>
            </div>
            <div className="space-y-2">
              {family.length === 0 && <div className="text-sm text-[hsl(var(--text-muted))] p-3">No family profiles yet — add one to track everyone in one place.</div>}
              {family.slice(0, 4).map((m) => (
                <div key={m.id} className="flex items-center gap-3 p-3 rounded-2xl hover:bg-[hsl(var(--bg-alt))]">
                  <div className="size-10 rounded-full brand-gradient text-white grid place-items-center font-semibold">{m.name[0]}</div>
                  <div className="flex-1 min-w-0"><div className="text-sm font-semibold">{m.name}</div><div className="text-xs text-[hsl(var(--text-muted))]">{m.relation}</div></div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </AppLayout>
  );
}
