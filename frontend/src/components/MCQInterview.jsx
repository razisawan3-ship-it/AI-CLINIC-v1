import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "@/lib/api";
import {
  Loader2, ArrowLeft, ArrowRight, Siren, ShieldCheck, CheckCircle2,
  AlertTriangle, Sparkle, Stethoscope, RotateCw, Save, ChevronRight,
} from "lucide-react";
import { toast, Toaster } from "sonner";
import { useAuth } from "@/lib/auth";

/**
 * Reusable Guided MCQ Interview wizard.
 *
 * Props:
 *  - module: "symptom_checker" | "assessment"
 *  - title: page eyebrow
 *  - subtitle: short tagline
 *  - chiefComplaint?: optional chief complaint string (assessment uses it)
 *  - context?: { age, gender, allergies, conditions, medications, family_member_id }
 *
 * Backend flow:
 *  POST /ai/interview/start  → { interview_id, mcq }
 *  POST /ai/interview/next   → { mcq }
 *  POST /ai/interview/finalize → { assessment }
 */
export default function MCQInterview({
  module = "symptom_checker",
  title = "Symptom Checker",
  subtitle = "A short guided interview — no typing needed.",
  chiefComplaint,
  context,
}) {
  const { user } = useAuth();
  const nav = useNavigate();
  const [phase, setPhase] = useState("loading"); // loading | running | finalizing | done | error
  const [iid, setIid] = useState(null);
  const [mcq, setMcq] = useState(null);
  const [history, setHistory] = useState([]); // [{question, phase, type, answer:[], label:[]}]
  const [selected, setSelected] = useState([]); // current step
  const [slider, setSlider] = useState(5);
  const [notes, setNotes] = useState("");
  const [assessment, setAssessment] = useState(null);
  const [busy, setBusy] = useState(false);
  const [askNotes, setAskNotes] = useState(false);

  // start interview
  useEffect(() => {
    (async () => {
      try {
        setPhase("loading");
        const { data } = await api.post("/ai/interview/start", {
          module,
          chief_complaint: chiefComplaint,
          age: context?.age,
          gender: context?.gender,
          allergies: context?.allergies || [],
          conditions: context?.conditions || [],
          medications: context?.medications || [],
          family_member_id: context?.family_member_id,
        });
        setIid(data.interview_id);
        setMcq(data.mcq);
        setPhase("running");
      } catch (e) {
        toast.error("Could not start the interview");
        setPhase("error");
      }
    })();
    // eslint-disable-next-line
  }, []);

  const total = mcq?.total_estimated || 6;
  const current = (mcq?.step || history.length + 1);
  const pct = Math.min(100, Math.round(((history.length) / total) * 100));

  const onPick = (val) => {
    if (!mcq) return;
    if (mcq.type === "multi") {
      setSelected((s) => (s.includes(val) ? s.filter((v) => v !== val) : [...s, val]));
    } else {
      setSelected([val]);
    }
  };

  const labelFor = (val) => mcq?.options?.find((o) => o.value === val)?.label || val;

  const next = async () => {
    if (!mcq || busy) return;
    // build answer
    let answer = [];
    let label = [];
    if (mcq.type === "slider") {
      answer = [String(slider)];
      const sev = slider <= 3 ? "mild" : slider <= 6 ? "moderate" : slider <= 8 ? "severe" : "extreme";
      label = [`${slider}/10 (${sev})`];
    } else {
      if (selected.length === 0) {
        toast.message("Please pick at least one option");
        return;
      }
      answer = selected;
      label = selected.map(labelFor);
    }
    const entry = {
      question: mcq.question,
      phase: mcq.phase || "step",
      type: mcq.type || "single",
      answer,
      label,
    };
    const newHistory = [...history, entry];
    setHistory(newHistory);
    setSelected([]);
    setSlider(5);

    // optimistic: if AI said done already, jump to finalize
    if (mcq.done) {
      setAskNotes(true);
      return;
    }

    setBusy(true);
    try {
      const { data } = await api.post("/ai/interview/next", {
        interview_id: iid,
        answers: newHistory,
      });
      if (data.mcq?.done) {
        setMcq(data.mcq);
        setAskNotes(true);
      } else {
        setMcq(data.mcq);
      }
    } catch {
      toast.error("AI request failed");
    } finally {
      setBusy(false);
    }
  };

  const back = () => {
    if (history.length === 0) return;
    if (askNotes) { setAskNotes(false); return; }
    const last = history[history.length - 1];
    setHistory(history.slice(0, -1));
    setSelected(last.answer);
    if (last.type === "slider") setSlider(parseInt(last.answer[0] || "5", 10));
    // Stay on the same mcq if it was returned; otherwise we can't truly rewind AI — but UX is preserved.
  };

  const finalize = async () => {
    setBusy(true); setPhase("finalizing");
    try {
      const { data } = await api.post("/ai/interview/finalize", {
        interview_id: iid,
        answers: history,
        notes: notes.trim() || null,
      });
      setAssessment(data.assessment);
      setPhase("done");
    } catch {
      toast.error("Could not finalize the assessment");
      setPhase("running");
    } finally {
      setBusy(false);
    }
  };

  const reset = () => {
    setIid(null); setMcq(null); setHistory([]); setSelected([]); setSlider(5);
    setNotes(""); setAssessment(null); setAskNotes(false); setPhase("loading");
    // re-start with the SAME context
    (async () => {
      try {
        const { data } = await api.post("/ai/interview/start", {
          module,
          chief_complaint: chiefComplaint,
          age: context?.age,
          gender: context?.gender,
          allergies: context?.allergies || [],
          conditions: context?.conditions || [],
          medications: context?.medications || [],
          family_member_id: context?.family_member_id,
        });
        setIid(data.interview_id);
        setMcq(data.mcq);
        setPhase("running");
      } catch {
        toast.error("Could not restart the interview");
        setPhase("error");
      }
    })();
  };

  // ---------- render ----------
  if (phase === "loading") {
    return (
      <Shell title={title} subtitle={subtitle}>
        <div className="glass-strong rounded-3xl p-12 text-center" data-testid="mcq-loading">
          <Loader2 className="size-8 mx-auto text-primary animate-spin" />
          <div className="mt-3 text-sm text-muted-foreground">Preparing your guided interview…</div>
        </div>
      </Shell>
    );
  }
  if (phase === "error") {
    return (
      <Shell title={title} subtitle={subtitle}>
        <div className="glass-strong rounded-3xl p-12 text-center">
          <AlertTriangle className="size-8 mx-auto text-warning" />
          <div className="mt-3 text-sm">Something went wrong. Please retry.</div>
          <button onClick={reset} className="mt-4 inline-flex h-10 items-center gap-2 px-5 rounded-xl gradient-brand text-white font-semibold text-sm shadow-glow" data-testid="mcq-retry"><RotateCw className="size-4" /> Retry</button>
        </div>
      </Shell>
    );
  }
  if (phase === "done" && assessment) {
    return (
      <Shell title={title} subtitle="Your guided AI assessment is ready">
        <ResultView assessment={assessment} onSave={() => nav("/records")} onRestart={reset} />
      </Shell>
    );
  }
  if (phase === "finalizing") {
    return (
      <Shell title={title} subtitle={subtitle}>
        <div className="glass-strong rounded-3xl p-12 text-center" data-testid="mcq-finalizing">
          <Loader2 className="size-8 mx-auto text-primary animate-spin" />
          <div className="mt-3 text-sm">Synthesising your structured intake into a clinical assessment…</div>
        </div>
      </Shell>
    );
  }

  // running OR askNotes
  return (
    <Shell title={title} subtitle={subtitle}>
      {/* progress */}
      <div className="glass rounded-2xl p-4 mb-5 flex items-center gap-4" data-testid="mcq-progress">
        <div className="size-10 rounded-xl gradient-brand grid place-items-center text-white shadow-glow">
          <Sparkle className="size-4" />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between gap-3 text-xs">
            <span className="font-bold uppercase tracking-widest text-primary">
              {askNotes ? "Final step" : `Step ${current} of ${total}`}
            </span>
            <span className="text-muted-foreground">Adaptive · MCQ guided</span>
          </div>
          <div className="mt-2 h-1.5 rounded-full bg-border overflow-hidden">
            <div className="h-full gradient-brand transition-all" style={{ width: `${askNotes ? 100 : pct}%` }} />
          </div>
        </div>
        <a href="/emergency" className="inline-flex h-10 items-center gap-1.5 px-3 rounded-xl bg-danger/10 text-danger text-xs font-semibold hover:bg-danger/15" data-testid="mcq-emergency">
          <Siren className="size-4" /> <span className="hidden sm:inline">Emergency</span>
        </a>
      </div>

      {askNotes ? (
        <NotesStep notes={notes} setNotes={setNotes} onBack={back} onFinalize={finalize} busy={busy} />
      ) : (
        <QuestionCard
          mcq={mcq}
          selected={selected}
          slider={slider}
          setSlider={setSlider}
          onPick={onPick}
          busy={busy}
          onBack={history.length > 0 ? back : null}
          onNext={next}
          isLast={mcq?.done}
        />
      )}

      <div className="mt-6 text-[11px] text-muted-foreground flex items-center gap-2">
        <ShieldCheck className="size-3.5 text-emerald-glow" />
        Your answers are encrypted and stored only in your private health timeline.
      </div>
    </Shell>
  );
}

// ----------------------------------------------------------------
function Shell({ title, subtitle, children }) {
  return (
    <div data-testid="mcq-shell" className="max-w-3xl mx-auto">
      <div className="mb-5">
        <div className="text-xs font-bold uppercase tracking-widest text-primary">Guided AI Interview</div>
        <h2 className="mt-1 text-3xl font-bold tracking-tight">{title}</h2>
        <p className="text-sm text-muted-foreground mt-1">{subtitle}</p>
      </div>
      <Toaster position="top-right" richColors />
      {children}
    </div>
  );
}

function QuestionCard({ mcq, selected, slider, setSlider, onPick, busy, onBack, onNext, isLast }) {
  if (!mcq) return null;
  const isMulti = mcq.type === "multi";
  const isSlider = mcq.type === "slider";
  return (
    <div className="glass-strong rounded-3xl p-6 lg:p-8" data-testid="mcq-card">
      <div className="text-[10px] font-bold uppercase tracking-widest text-primary mb-1">{mcq.phase?.replaceAll("_", " ")}</div>
      <h3 className="text-xl lg:text-2xl font-bold leading-snug" data-testid="mcq-question">{mcq.question}</h3>
      {mcq.help && <div className="mt-2 text-sm text-muted-foreground">{mcq.help}</div>}

      {isSlider ? (
        <div className="mt-7" data-testid="mcq-slider">
          <input
            type="range"
            min={mcq.slider?.min ?? 0}
            max={mcq.slider?.max ?? 10}
            step={mcq.slider?.step ?? 1}
            value={slider}
            onChange={(e) => setSlider(parseInt(e.target.value, 10))}
            className="w-full accent-primary"
          />
          <div className="mt-2 flex items-center justify-between text-xs text-muted-foreground">
            <span>{mcq.slider?.minLabel || "Low"}</span>
            <span className="text-base font-bold text-foreground">{slider}/10</span>
            <span>{mcq.slider?.maxLabel || "High"}</span>
          </div>
        </div>
      ) : (
        <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-3">
          {(mcq.options || []).map((o) => {
            const isOn = selected.includes(o.value);
            return (
              <button
                key={o.value}
                onClick={() => onPick(o.value)}
                data-testid={`mcq-opt-${o.value}`}
                className={`group text-left px-4 py-4 rounded-2xl border-2 transition-all flex items-center gap-3 hover-lift ${
                  isOn ? "border-primary bg-primary/5 shadow-glow" : "border-border bg-card hover:border-primary/40"
                }`}
              >
                <div className={`size-10 rounded-xl grid place-items-center text-lg ${isOn ? "gradient-brand text-white" : "bg-primary/10 text-primary"}`}>
                  {o.emoji || (isOn ? "✓" : "•")}
                </div>
                <div className="flex-1">
                  <div className="font-semibold text-sm">{o.label}</div>
                  {o.description && <div className="text-xs text-muted-foreground">{o.description}</div>}
                </div>
                {isOn && <CheckCircle2 className="size-5 text-primary" />}
              </button>
            );
          })}
        </div>
      )}

      {isMulti && (
        <div className="mt-3 text-xs text-muted-foreground">Select all that apply.</div>
      )}

      <div className="mt-7 flex items-center gap-3">
        <button
          onClick={onBack}
          disabled={!onBack || busy}
          className="h-11 px-4 rounded-xl bg-card border border-border text-sm font-semibold inline-flex items-center gap-1.5 hover-lift disabled:opacity-40"
          data-testid="mcq-back"
        >
          <ArrowLeft className="size-4" /> Back
        </button>
        <div className="flex-1" />
        <button
          onClick={onNext}
          disabled={busy || (!isSlider && selected.length === 0)}
          className="h-11 px-6 rounded-xl gradient-brand text-white font-semibold text-sm shadow-glow inline-flex items-center gap-2 disabled:opacity-50"
          data-testid="mcq-next"
        >
          {busy ? <Loader2 className="size-4 animate-spin" /> : isLast ? "Continue to notes" : "Next"}
          {!busy && <ArrowRight className="size-4" />}
        </button>
      </div>
    </div>
  );
}

function NotesStep({ notes, setNotes, onBack, onFinalize, busy }) {
  return (
    <div className="glass-strong rounded-3xl p-6 lg:p-8" data-testid="mcq-notes">
      <div className="text-[10px] font-bold uppercase tracking-widest text-primary mb-1">Optional</div>
      <h3 className="text-xl lg:text-2xl font-bold">Anything else you'd like the AI to consider?</h3>
      <p className="mt-2 text-sm text-muted-foreground">You can skip this. Add free-text only if it helps clarify (e.g. "the pain wakes me up at night").</p>
      <textarea
        value={notes}
        onChange={(e) => setNotes(e.target.value)}
        placeholder="Optional — keep it short."
        rows={5}
        maxLength={1500}
        className="mt-5 w-full rounded-2xl border border-border bg-card px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30"
        data-testid="mcq-notes-input"
      />
      <div className="mt-2 text-[11px] text-muted-foreground text-right">{notes.length}/1500</div>
      <div className="mt-5 flex items-center gap-3">
        <button onClick={onBack} disabled={busy} className="h-11 px-4 rounded-xl bg-card border border-border text-sm font-semibold inline-flex items-center gap-1.5 disabled:opacity-40" data-testid="mcq-notes-back">
          <ArrowLeft className="size-4" /> Back
        </button>
        <div className="flex-1" />
        <button onClick={onFinalize} disabled={busy} className="h-11 px-6 rounded-xl gradient-brand text-white font-semibold text-sm shadow-glow inline-flex items-center gap-2 disabled:opacity-60" data-testid="mcq-finish">
          {busy ? <Loader2 className="size-4 animate-spin" /> : <><Stethoscope className="size-4" /> Get my assessment</>}
        </button>
      </div>
    </div>
  );
}

function ResultView({ assessment, onSave, onRestart }) {
  const tone = (assessment.urgency || "routine").toLowerCase();
  const toneCls = tone === "emergency" ? "bg-danger/10 text-danger border-danger/30" :
                  tone === "urgent" ? "bg-warning/10 text-warning border-warning/30" :
                  tone === "soon" ? "bg-primary/10 text-primary border-primary/30" :
                  "bg-emerald-glow/10 text-emerald-glow border-emerald-glow/30";
  return (
    <div className="space-y-5" data-testid="mcq-result">
      <div className={`rounded-3xl p-6 border ${toneCls}`}>
        <div className="text-[10px] font-bold uppercase tracking-widest">Urgency · {assessment.urgency || "routine"}</div>
        <div className="mt-1 text-xl font-bold">{assessment.summary || "Preliminary assessment"}</div>
        {(assessment.red_flags || []).length > 0 && (
          <div className="mt-3 flex flex-wrap gap-2">
            {assessment.red_flags.map((f, i) => (
              <span key={i} className="text-xs px-2 py-1 rounded-full bg-white/60 font-semibold">⚠ {f}</span>
            ))}
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 glass-strong rounded-3xl p-6">
          <h3 className="text-lg font-semibold mb-3">Possible conditions</h3>
          <div className="space-y-3" data-testid="mcq-conditions">
            {(assessment.possible_conditions || []).slice(0, 6).map((c, i) => (
              <div key={i} className="rounded-2xl border border-border bg-card p-4" data-testid={`mcq-condition-${i}`}>
                <div className="flex items-center justify-between gap-3">
                  <div className="font-semibold">{c.name}</div>
                  <span className="text-xs font-bold text-primary">{c.confidence}%</span>
                </div>
                <div className="mt-1 h-1.5 rounded-full bg-border overflow-hidden">
                  <div className="h-full gradient-brand" style={{ width: `${Math.min(100, c.confidence || 0)}%` }} />
                </div>
                {c.rationale && <div className="mt-2 text-xs text-muted-foreground">{c.rationale}</div>}
              </div>
            ))}
          </div>
        </div>
        <div className="space-y-5">
          <div className="glass-strong rounded-3xl p-6">
            <h3 className="text-lg font-semibold mb-3">Risk score</h3>
            <div className="text-4xl font-bold">{assessment.risk_score ?? "—"}<span className="text-base text-muted-foreground font-normal">/100</span></div>
            <div className="mt-3 h-2 rounded-full bg-border overflow-hidden">
              <div className="h-full gradient-brand" style={{ width: `${Math.min(100, assessment.risk_score || 0)}%` }} />
            </div>
          </div>
          <div className="glass-strong rounded-3xl p-6">
            <h3 className="text-lg font-semibold mb-3">Recommendations</h3>
            <ul className="space-y-2 text-sm">
              {(assessment.recommendations || []).map((r, i) => (
                <li key={i} className="flex items-start gap-2"><ChevronRight className="size-4 text-primary mt-0.5 shrink-0" /><span>{r}</span></li>
              ))}
            </ul>
          </div>
        </div>
      </div>

      <div className="rounded-2xl p-4 bg-card border border-border text-xs text-muted-foreground" data-testid="mcq-disclaimer">
        {assessment.ai_disclaimer || "AI Clinic provides informational guidance only and is not a substitute for professional medical care."}
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <button onClick={onSave} className="h-11 px-5 rounded-xl gradient-brand text-white font-semibold text-sm shadow-glow inline-flex items-center gap-2" data-testid="mcq-save">
          <Save className="size-4" /> View in health timeline
        </button>
        {tone === "emergency" && (
          <a href="/emergency" className="h-11 px-5 rounded-xl bg-danger text-white font-semibold text-sm inline-flex items-center gap-2" data-testid="mcq-go-emergency">
            <Siren className="size-4" /> Open Emergency Center
          </a>
        )}
        <button onClick={onRestart} className="h-11 px-5 rounded-xl bg-card border border-border text-sm font-semibold inline-flex items-center gap-2" data-testid="mcq-restart">
          <RotateCw className="size-4" /> Start a new interview
        </button>
      </div>
    </div>
  );
}
