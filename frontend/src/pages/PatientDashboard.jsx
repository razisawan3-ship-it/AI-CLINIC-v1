import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowUpRight, Brain, Calendar, HeartPulse, Plus, Sparkle, TrendingUp, Users, Activity,
  Pill, FileText, Mic, MapPin, Image as ImageIcon, Stethoscope, Video,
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
            <div className="text-sm text-muted-foreground" data-testid="dashboard-greeting">{greeting}, {user?.name?.split(" ")[0] || "there"}</div>
            <h2 className="text-3xl font-bold tracking-tight">Your health looks <span className="gradient-text">strong today</span>.</h2>
          </div>
          <Link to="/assessment" className="inline-flex h-11 items-center gap-2 px-5 rounded-xl gradient-brand text-white font-semibold shadow-glow hover:scale-[1.02] transition" data-testid="dashboard-new-assessment">
            <Plus className="size-4" /> New assessment
          </Link>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {QUICK.map((q) => (
            <Link key={q.to} to={q.to} className="glass-strong rounded-2xl p-4 hover-lift flex flex-col items-start gap-2" data-testid={`quick-${q.to.replace("/", "")}`}>
              <div className="size-10 rounded-xl bg-primary/10 grid place-items-center"><q.icon className="size-5 text-primary" /></div>
              <div className="text-sm font-semibold">{q.t}</div>
            </Link>
          ))}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="glass-strong rounded-3xl p-6 relative overflow-hidden">
            <div className="absolute -top-10 -right-10 size-40 rounded-full bg-emerald-glow/20 blur-2xl" />
            <div className="text-xs font-bold uppercase tracking-widest text-primary">Health score</div>
            <div className="mt-2 flex items-end gap-2">
              <div className="text-5xl font-bold">{score}</div>
              <div className="text-sm text-emerald-glow font-semibold mb-1.5 flex items-center gap-1"><TrendingUp className="size-4" /> +4</div>
            </div>
            <div className="mt-2 text-sm text-muted-foreground">{score >= 80 ? "Excellent — top 8% of your cohort." : score >= 60 ? "Stable — small wins compound." : "Needs attention."}</div>
            <div className="mt-5 h-2 rounded-full bg-border overflow-hidden">
              <div className="h-full rounded-full gradient-brand transition-all" style={{ width: `${score}%` }} />
            </div>
          </div>

          <div className="glass-strong rounded-3xl p-6 relative overflow-hidden">
            <div className="text-xs font-bold uppercase tracking-widest text-primary">Risk level</div>
            <div className={`mt-3 inline-flex items-center gap-2 px-3 py-1 rounded-full text-sm font-semibold ${
              urgency === "emergency" ? "bg-danger/15 text-danger" :
              urgency === "urgent" ? "bg-warning/15 text-warning" :
              urgency === "soon" ? "bg-warning/15 text-warning" :
              "bg-emerald-glow/15 text-emerald-glow"
            }`}>
              <span className="size-2 rounded-full bg-current animate-pulse" /> {urgency === "routine" ? "Low" : urgency}
            </div>
            <div className="mt-4 grid grid-cols-3 gap-3 text-center">
              {[{ k: "Cardio", v: "OK" }, { k: "Metabolic", v: "OK" }, { k: "Mental", v: "Watch" }].map((r) => (
                <div key={r.k} className="rounded-xl bg-card border border-border p-2">
                  <div className="text-[10px] uppercase font-bold text-muted-foreground">{r.k}</div>
                  <div className="text-sm font-semibold mt-0.5">{r.v}</div>
                </div>
              ))}
            </div>
            <div className="mt-4 text-xs text-muted-foreground">{latestAssess ? "Latest AI assessment factored in." : "Run your first AI assessment for a tailored score."}</div>
          </div>

          <div className="rounded-3xl p-6 gradient-brand text-white shadow-glow relative overflow-hidden">
            <div className="text-xs font-bold uppercase tracking-widest text-white/80">Upcoming</div>
            {upcoming ? (
              <>
                <div className="mt-3 text-2xl font-semibold">{upcoming.doctor_name}</div>
                <div className="text-sm text-white/80">{upcoming.specialty} · {upcoming.mode === "telemedicine" ? "Telemedicine" : "In-person"}</div>
                <div className="mt-5 flex items-center gap-3 text-sm"><Calendar className="size-4" /> {new Date(upcoming.scheduled_at).toLocaleString()}</div>
              </>
            ) : (
              <>
                <div className="mt-3 text-2xl font-semibold">No upcoming visit</div>
                <div className="text-sm text-white/80">Book a doctor when you need one.</div>
              </>
            )}
            <Link to="/appointments" className="mt-6 w-full h-10 rounded-xl bg-white text-primary font-semibold inline-flex items-center justify-center gap-2" data-testid="dashboard-book-appt">
              {upcoming ? <><Video className="size-4" /> Manage</> : "Book appointment"}
            </Link>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 glass-strong rounded-3xl p-6">
            <div className="flex items-center justify-between mb-4">
              <div>
                <div className="text-xs font-bold uppercase tracking-widest text-primary">Health timeline</div>
                <h3 className="text-xl font-semibold mt-1">Wellness trend</h3>
              </div>
              <div className="flex gap-1 rounded-xl bg-card border border-border p-1 text-xs">
                {["7d", "30d", "90d", "All"].map((t, i) => (
                  <button key={t} className={`px-3 py-1 rounded-lg font-semibold ${i === 0 ? "gradient-brand text-white" : "text-muted-foreground hover:text-foreground"}`}>{t}</button>
                ))}
              </div>
            </div>
            <div className="h-64">
              <ResponsiveContainer>
                <AreaChart data={TREND}>
                  <defs>
                    <linearGradient id="hg" x1="0" x2="0" y1="0" y2="1">
                      <stop offset="0%" stopColor="hsl(var(--primary))" stopOpacity={0.5} />
                      <stop offset="100%" stopColor="hsl(var(--primary))" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <XAxis dataKey="d" axisLine={false} tickLine={false} fontSize={11} />
                  <YAxis hide domain={[60, 100]} />
                  <Tooltip contentStyle={{ background: "white", border: "1px solid hsl(var(--border))", borderRadius: 12, fontSize: 12 }} />
                  <Area type="monotone" dataKey="v" stroke="hsl(var(--primary))" strokeWidth={2.5} fill="url(#hg)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="glass-strong rounded-3xl p-6">
            <div className="flex items-center justify-between mb-4">
              <div>
                <div className="text-xs font-bold uppercase tracking-widest text-primary">AI recommendations</div>
                <h3 className="text-xl font-semibold mt-1">For you</h3>
              </div>
              <Sparkle className="size-5 text-primary" />
            </div>
            <div className="space-y-3">
              {(latestAssess?.result?.recommendations || [
                "Schedule a follow-up cognitive check",
                "Add 20 min cardio today",
                "Refill prescription · Lisinopril",
              ]).slice(0, 4).map((t, i) => (
                <div key={i} className="flex items-start gap-3 p-3 rounded-2xl hover:bg-accent/50 transition cursor-pointer">
                  <div className="size-9 rounded-xl bg-primary/10 text-primary grid place-items-center shrink-0"><Brain className="size-4" /></div>
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-semibold">{t}</div>
                  </div>
                  <ArrowUpRight className="size-4 text-muted-foreground" />
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="glass-strong rounded-3xl p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-xl font-semibold">Latest records</h3>
              <Link to="/records" className="text-xs font-semibold text-primary" data-testid="dashboard-records-link">View all</Link>
            </div>
            <div className="space-y-2">
              {records.length === 0 && <div className="text-sm text-muted-foreground p-3">No records yet. Run an assessment or upload a report.</div>}
              {records.slice(0, 4).map((r) => (
                <div key={r.id} className="flex items-center gap-3 p-3 rounded-2xl border border-border bg-card/60 hover-lift">
                  <div className="size-10 rounded-xl bg-primary/10 text-primary grid place-items-center"><Activity className="size-4" /></div>
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-semibold truncate">{r.title}</div>
                    <div className="text-xs text-muted-foreground">{new Date(r.date).toLocaleDateString()} · {r.category}</div>
                  </div>
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-primary">{r.tags?.[0] || "record"}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="glass-strong rounded-3xl p-6">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2"><Users className="size-5 text-primary" /><h3 className="text-xl font-semibold">Family</h3></div>
              <Link to="/family" className="text-xs font-semibold text-primary" data-testid="dashboard-family-link">Manage</Link>
            </div>
            <div className="space-y-2">
              {family.length === 0 && <div className="text-sm text-muted-foreground p-3">No family profiles yet — add one to track everyone in one place.</div>}
              {family.slice(0, 4).map((m) => (
                <div key={m.id} className="flex items-center gap-3 p-3 rounded-2xl hover:bg-accent/50">
                  <div className="size-10 rounded-full gradient-brand text-white grid place-items-center font-semibold">{m.name[0]}</div>
                  <div className="flex-1 min-w-0"><div className="text-sm font-semibold">{m.name}</div><div className="text-xs text-muted-foreground">{m.relation}</div></div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </AppLayout>
  );
}
