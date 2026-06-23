import { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { api } from "@/lib/api";
import { Logo, GlowOrbs } from "@/components/Brand";
import {
  Activity, Lock, AlertTriangle, Clock, ShieldCheck, Download, MessageSquare,
  Stethoscope, FileText, Image as ImageIcon, Mic, Siren, Brain, User, CheckCircle2, Send, Loader2,
} from "lucide-react";
import { toast, Toaster } from "sonner";

const KIND_LABEL = {
  assessment: "AI Assessment", report: "Medical Report Analysis", image: "Image Analysis",
  voice: "Voice Analysis", emergency: "Emergency Triage", record: "Health Record",
};

export default function SharedReport() {
  const { token } = useParams();
  const [state, setState] = useState({ loading: true, needsPwd: false, error: null, data: null });
  const [pwd, setPwd] = useState("");
  const [pwdSubmitting, setPwdSubmitting] = useState(false);
  const [notePanel, setNotePanel] = useState(false);
  const [noteName, setNoteName] = useState("");
  const [noteText, setNoteText] = useState("");

  const access = async (password) => {
    try {
      const { data } = await api.post("/public/share/access", { token, password });
      if (data.requires_password) {
        setState({ loading: false, needsPwd: true, error: null, data: null });
      } else {
        setState({ loading: false, needsPwd: false, error: null, data });
      }
    } catch (err) {
      const msg = err?.response?.data?.detail || "Access denied";
      setState({ loading: false, needsPwd: false, error: msg, data: null });
    }
  };

  useEffect(() => { access(null); /* eslint-disable-next-line */ }, [token]);

  const submitPwd = async (e) => {
    e.preventDefault();
    setPwdSubmitting(true);
    await access(pwd);
    setPwdSubmitting(false);
  };

  const downloadPdf = async () => {
    try {
      const res = await api.post("/public/share/pdf", { token, password: pwd }, { responseType: "blob" });
      const url = URL.createObjectURL(res.data);
      const a = document.createElement("a");
      a.href = url; a.download = "ai-clinic-report.pdf"; a.click();
      URL.revokeObjectURL(url);
    } catch { toast.error("PDF download failed"); }
  };

  const submitNote = async () => {
    if (!noteName.trim() || !noteText.trim()) { toast.error("Enter your name and note"); return; }
    try {
      await api.post("/public/share/note", { token, author_name: noteName, note: noteText });
      toast.success("Note delivered to patient");
      setNoteText("");
      // refresh
      access(pwd || null);
      setNotePanel(false);
    } catch (e) {
      toast.error(e?.response?.data?.detail || "Could not add note");
    }
  };

  if (state.loading) {
    return <Center><Loader2 className="size-6 animate-spin text-primary" /></Center>;
  }
  if (state.error) {
    return (
      <Center>
        <div className="glass-strong rounded-3xl p-10 max-w-md text-center">
          <AlertTriangle className="size-10 mx-auto text-danger" />
          <h2 className="mt-3 text-xl font-bold">Unable to open this report</h2>
          <p className="mt-2 text-sm text-muted-foreground">{state.error}</p>
          <Link to="/" className="mt-6 inline-flex h-10 items-center px-4 rounded-xl bg-card border border-border font-semibold text-sm">Back to home</Link>
        </div>
      </Center>
    );
  }
  if (state.needsPwd) {
    return (
      <Center>
        <form onSubmit={submitPwd} className="glass-strong rounded-3xl p-10 max-w-md w-full text-center">
          <Lock className="size-10 mx-auto text-primary" />
          <h2 className="mt-3 text-xl font-bold">Password protected</h2>
          <p className="mt-2 text-sm text-muted-foreground">The patient requires a password to view this clinical summary.</p>
          <input type="password" autoFocus value={pwd} onChange={(e) => setPwd(e.target.value)} required
            className="mt-5 w-full h-11 rounded-xl border border-border bg-white px-3.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
            placeholder="Enter password" data-testid="shared-password-input" />
          <button type="submit" disabled={pwdSubmitting} className="mt-3 w-full h-11 rounded-xl gradient-brand text-white font-semibold inline-flex items-center justify-center gap-2 shadow-glow disabled:opacity-60" data-testid="shared-password-submit">
            {pwdSubmitting ? <Loader2 className="size-4 animate-spin" /> : <>Unlock <CheckCircle2 className="size-4" /></>}
          </button>
        </form>
      </Center>
    );
  }

  const d = state.data;
  const ai = d.source?.ai_result || d.source?.result || {};
  const kind = d.source_kind;
  const urgency = ai.urgency || ai.verdict;

  return (
    <div className="relative min-h-screen">
      <GlowOrbs />
      <Toaster position="top-right" richColors />
      <header className="sticky top-0 z-30 glass-strong border-b border-border/60">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <Logo />
          <div className="flex items-center gap-2">
            <span className="hidden sm:inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground"><ShieldCheck className="size-3.5 text-emerald-glow" /> Audited access</span>
            <button onClick={downloadPdf} className="inline-flex h-9 items-center gap-2 px-3 rounded-xl bg-card border border-border text-sm font-semibold hover:bg-accent" data-testid="shared-pdf-btn"><Download className="size-4" /> PDF</button>
            <button onClick={() => setNotePanel(true)} className="inline-flex h-9 items-center gap-2 px-3 rounded-xl gradient-brand text-white text-sm font-semibold shadow-glow" data-testid="shared-add-note-btn"><MessageSquare className="size-4" /> Add note</button>
          </div>
        </div>
      </header>

      <main className="relative z-10 mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-10 space-y-6">
        {/* Patient summary */}
        <section className="glass-strong rounded-3xl p-7" data-testid="shared-patient-summary">
          <div className="flex flex-wrap items-start gap-6">
            <div className="size-16 rounded-2xl gradient-brand grid place-items-center text-white text-2xl font-bold shadow-glow">{(d.patient.name || "P")[0]}</div>
            <div className="flex-1 min-w-0">
              <div className="text-[10px] font-bold uppercase tracking-widest text-primary">Patient</div>
              <h1 className="mt-1 text-3xl font-bold tracking-tight">{d.patient.name || "—"}</h1>
              <div className="mt-1 text-sm text-muted-foreground flex flex-wrap items-center gap-x-4 gap-y-1">
                {d.patient.email && <span>{d.patient.email}</span>}
                {d.patient.dob && <span>DOB · {d.patient.dob}</span>}
                {d.patient.gender && <span className="capitalize">{d.patient.gender}</span>}
                {d.patient.phone && <span>{d.patient.phone}</span>}
                {d.patient.country && <span>{d.patient.country}</span>}
              </div>
            </div>
            <div className="text-right">
              <div className="text-[10px] font-bold uppercase tracking-widest text-primary">Report type</div>
              <div className="mt-1 text-base font-semibold">{KIND_LABEL[kind]}</div>
              <div className="text-xs text-muted-foreground mt-0.5">Generated {new Date(d.share.created_at).toLocaleString()}</div>
            </div>
          </div>
          {d.share.notes_to_doctor && (
            <div className="mt-5 rounded-2xl bg-accent/60 border border-border p-4">
              <div className="text-[10px] font-bold uppercase tracking-widest text-primary">Note from the patient</div>
              <p className="mt-1 text-sm">{d.share.notes_to_doctor}</p>
            </div>
          )}
        </section>

        {/* AI analysis */}
        <section className="glass-strong rounded-3xl p-7 space-y-5" data-testid="shared-ai-analysis">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-[10px] font-bold uppercase tracking-widest text-primary">AI analysis</div>
              <h2 className="mt-1 text-2xl font-bold">{ai.report_type || (kind === "image" ? `${(ai.modality || "Image").toString()} scan` : KIND_LABEL[kind])}</h2>
            </div>
            {urgency && (
              <span className={`inline-flex items-center gap-2 text-sm font-semibold px-4 py-2 rounded-full ${
                urgency === "emergency" || urgency === "call_911" || urgency === "er_now" ? "bg-danger/15 text-danger" :
                urgency === "urgent" || urgency === "urgent_care" ? "bg-warning/15 text-warning" :
                urgency === "soon" ? "bg-warning/15 text-warning" :
                "bg-emerald-glow/15 text-emerald-glow"
              }`} data-testid="shared-urgency">
                {(urgency === "emergency" || urgency === "call_911") && <AlertTriangle className="size-4" />}
                {urgency.toString().replaceAll("_", " ").toUpperCase()}
              </span>
            )}
          </div>

          {(ai.summary || ai.chief_complaint || d.source?.chief_complaint) && (
            <p className="text-base leading-relaxed">{ai.summary || d.source?.chief_complaint}</p>
          )}

          {/* Risk + key metrics */}
          {(ai.risk_score != null || ai.modality || ai.report_type) && (
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              {ai.risk_score != null && (
                <Metric label="Risk score" value={`${ai.risk_score}/100`} bar={ai.risk_score} />
              )}
              {ai.modality && <Metric label="Modality" value={ai.modality} />}
              {ai.report_type && <Metric label="Report type" value={ai.report_type} />}
              {d.source?.severity != null && <Metric label="Reported severity" value={`${d.source.severity}/10`} />}
            </div>
          )}

          {/* Possible conditions */}
          {(ai.possible_conditions || ai.possible_findings) && (
            <div>
              <div className="text-[10px] font-bold uppercase tracking-widest text-primary mb-2">Possible conditions — not a diagnosis</div>
              <div className="space-y-2">
                {(ai.possible_conditions || ai.possible_findings).map((c, i) => (
                  <div key={i} className="flex items-center gap-3 p-3 rounded-xl border border-border bg-card">
                    <div className="relative size-10">
                      <svg viewBox="0 0 36 36" className="size-10 -rotate-90">
                        <circle cx="18" cy="18" r="15" fill="none" stroke="hsl(var(--border))" strokeWidth="3" />
                        <circle cx="18" cy="18" r="15" fill="none" stroke="hsl(var(--primary))" strokeWidth="3" strokeDasharray={`${Math.PI * 30 * (c.confidence || 0) / 100} 999`} strokeLinecap="round" />
                      </svg>
                      <div className="absolute inset-0 grid place-items-center text-[10px] font-bold">{c.confidence ?? "?"}%</div>
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="font-semibold">{c.name}</div>
                      <div className="text-xs text-muted-foreground line-clamp-2">{c.rationale}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Findings table */}
          {ai.findings?.length > 0 && (
            <div>
              <div className="text-[10px] font-bold uppercase tracking-widest text-primary mb-2">Lab findings</div>
              <div className="rounded-2xl border border-border overflow-hidden">
                <table className="w-full text-sm">
                  <thead className="bg-accent text-xs uppercase tracking-wider text-muted-foreground">
                    <tr><th className="text-left p-3">Marker</th><th className="text-left p-3">Value</th><th className="text-left p-3">Reference</th><th className="text-left p-3">Status</th></tr>
                  </thead>
                  <tbody className="divide-y divide-border bg-white">
                    {ai.findings.map((f, i) => (
                      <tr key={i}>
                        <td className="p-3 font-semibold">{f.name}</td>
                        <td className="p-3">{f.value}</td>
                        <td className="p-3 text-muted-foreground">{f.reference}</td>
                        <td className="p-3"><StatusPill s={f.status} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Observations */}
          {ai.observations?.length > 0 && (
            <div>
              <div className="text-[10px] font-bold uppercase tracking-widest text-primary mb-2">Observations</div>
              <ul className="space-y-1 text-sm">{ai.observations.map((o, i) => <li key={i}>• {o}</li>)}</ul>
            </div>
          )}
          {ai.audio_observations?.length > 0 && (
            <div>
              <div className="text-[10px] font-bold uppercase tracking-widest text-primary mb-2">Audio observations</div>
              <ul className="space-y-1 text-sm">{ai.audio_observations.map((o, i) => <li key={i}>• {o}</li>)}</ul>
            </div>
          )}
          {ai.red_flags?.length > 0 && (
            <div className="rounded-2xl p-4 bg-danger/5 border border-danger/30">
              <div className="text-[10px] font-bold uppercase tracking-widest text-danger flex items-center gap-1.5"><AlertTriangle className="size-3.5" /> Red flags</div>
              <ul className="mt-2 space-y-1 text-sm">{ai.red_flags.map((r, i) => <li key={i}>• {r}</li>)}</ul>
            </div>
          )}

          {ai.recommendations?.length > 0 && (
            <div>
              <div className="text-[10px] font-bold uppercase tracking-widest text-primary mb-2">AI recommendations</div>
              <ul className="space-y-1.5 text-sm">{ai.recommendations.map((r, i) => <li key={i} className="flex items-start gap-2"><CheckCircle2 className="size-4 text-emerald-glow mt-0.5" />{r}</li>)}</ul>
            </div>
          )}

          {ai.immediate_steps?.length > 0 && (
            <div>
              <div className="text-[10px] font-bold uppercase tracking-widest text-primary mb-2">Immediate steps</div>
              <ol className="list-decimal list-inside space-y-1 text-sm">{ai.immediate_steps.map((s, i) => <li key={i}>{s}</li>)}</ol>
            </div>
          )}

          {ai.transcript && (
            <div className="rounded-2xl bg-accent/50 border border-border p-4">
              <div className="text-[10px] font-bold uppercase tracking-widest text-primary mb-1">Patient transcript</div>
              <p className="text-sm italic">"{ai.transcript}"</p>
            </div>
          )}

          <div className="text-[11px] text-muted-foreground">{ai.disclaimer || ai.ai_disclaimer || "AI Clinic provides informational guidance only and is not a substitute for professional medical care."}</div>
        </section>

        {/* Timeline */}
        {d.timeline?.length > 0 && (
          <section className="glass-strong rounded-3xl p-7" data-testid="shared-timeline">
            <div className="text-[10px] font-bold uppercase tracking-widest text-primary mb-3">Patient health timeline</div>
            <div className="relative pl-6 before:absolute before:left-2 before:top-2 before:bottom-2 before:w-px before:bg-border">
              {d.timeline.map((t) => {
                const Icon = { lab: FileText, imaging: ImageIcon, consultation: Stethoscope, vitals: Activity, prescription: Activity, vaccination: Activity }[t.category] || Activity;
                return (
                  <div key={t.id} className="relative pb-4">
                    <div className="absolute -left-[19px] top-0 size-4 rounded-full bg-primary border-4 border-background" />
                    <div className="flex items-start gap-3">
                      <div className="size-8 rounded-lg bg-primary/10 text-primary grid place-items-center shrink-0"><Icon className="size-4" /></div>
                      <div className="flex-1 min-w-0">
                        <div className="text-sm font-semibold">{t.title}</div>
                        <div className="text-xs text-muted-foreground">{new Date(t.date).toLocaleDateString()} · {t.category}</div>
                        {t.summary && <div className="mt-1 text-sm text-foreground/80 line-clamp-2">{t.summary}</div>}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* Doctor notes */}
        {d.notes?.length > 0 && (
          <section className="glass-strong rounded-3xl p-7" data-testid="shared-notes">
            <div className="text-[10px] font-bold uppercase tracking-widest text-primary mb-3">Doctor notes</div>
            <div className="space-y-3">
              {d.notes.map((n) => (
                <div key={n.id} className="rounded-2xl border border-border bg-card p-4">
                  <div className="flex items-center gap-2 text-sm font-semibold"><User className="size-4 text-primary" />{n.author_name}<span className="text-xs text-muted-foreground font-normal ml-auto">{new Date(n.created_at).toLocaleString()}</span></div>
                  <p className="mt-2 text-sm leading-relaxed">{n.note}</p>
                </div>
              ))}
            </div>
          </section>
        )}

        <footer className="text-center text-xs text-muted-foreground pt-8 pb-4">
          <Clock className="size-3 inline mr-1" /> This link expires {new Date(d.share.expires_at).toLocaleString()} · 
          <ShieldCheck className="size-3 inline mx-1" /> Access logged for the patient
        </footer>
      </main>

      {notePanel && (
        <div className="fixed inset-0 z-50 bg-foreground/30 backdrop-blur-sm grid place-items-center p-4" onClick={() => setNotePanel(false)}>
          <div onClick={(e) => e.stopPropagation()} className="bg-card rounded-3xl shadow-elevated w-full max-w-lg p-6 space-y-4" data-testid="shared-note-modal">
            <div>
              <div className="text-[10px] font-bold uppercase tracking-widest text-primary">Add doctor note</div>
              <h3 className="mt-1 text-xl font-bold">Send a note to the patient</h3>
              <p className="mt-1 text-xs text-muted-foreground">Patient will be notified instantly. Your IP and timestamp are recorded.</p>
            </div>
            <input value={noteName} onChange={(e) => setNoteName(e.target.value)} placeholder="Your name (e.g. Dr. Lena Park)"
              className="w-full h-11 rounded-xl border border-border bg-white px-3 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
              data-testid="shared-note-name" />
            <textarea value={noteText} onChange={(e) => setNoteText(e.target.value)} rows={5} placeholder="Your note to the patient"
              className="w-full rounded-xl border border-border bg-white p-3 text-sm focus:outline-none focus:ring-2 focus:ring-primary min-h-[120px]"
              data-testid="shared-note-text" />
            <div className="flex justify-end gap-2">
              <button onClick={() => setNotePanel(false)} className="px-4 h-10 rounded-xl bg-accent font-semibold text-sm">Cancel</button>
              <button onClick={submitNote} className="px-5 h-10 rounded-xl gradient-brand text-white font-semibold text-sm inline-flex items-center gap-2 shadow-glow" data-testid="shared-note-send"><Send className="size-4" /> Send</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function Center({ children }) {
  return <div className="min-h-screen relative grid place-items-center bg-background"><GlowOrbs />{children}</div>;
}

function Metric({ label, value, bar }) {
  return (
    <div className="rounded-2xl bg-card border border-border p-4">
      <div className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">{label}</div>
      <div className="mt-1 text-xl font-bold capitalize">{value}</div>
      {bar != null && (
        <div className="mt-2 h-1.5 rounded-full bg-border overflow-hidden">
          <div className={`h-full rounded-full ${bar >= 70 ? "bg-danger" : bar >= 40 ? "bg-warning" : "bg-emerald-glow"}`} style={{ width: `${bar}%` }} />
        </div>
      )}
    </div>
  );
}

function StatusPill({ s }) {
  const tone = s === "critical" ? "bg-danger/15 text-danger" : s === "high" || s === "low" ? "bg-warning/15 text-warning" : "bg-emerald-glow/15 text-emerald-glow";
  return <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-1 rounded-full ${tone}`}>{s || "—"}</span>;
}
