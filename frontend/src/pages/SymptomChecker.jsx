import { useEffect, useRef, useState } from "react";
import AppLayout from "@/components/AppLayout";
import { api } from "@/lib/api";
import { ArrowUp, Sparkle, Stethoscope, ShieldCheck, Loader2, CheckCircle2, AlertTriangle } from "lucide-react";
import { toast, Toaster } from "sonner";

export default function SymptomChecker() {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [sessionId, setSessionId] = useState(null);
  const [busy, setBusy] = useState(false);
  const [assessment, setAssessment] = useState(null);
  const bottomRef = useRef(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const send = async () => {
    const text = input.trim();
    if (!text || busy) return;
    setBusy(true);
    setMessages((m) => [...m, { role: "user", content: text }]);
    setInput("");
    try {
      const { data } = await api.post("/ai/symptom-check", { session_id: sessionId, message: text });
      setSessionId(data.session_id);
      setMessages((m) => [...m, { role: "assistant", content: data.reply, assessment: data.assessment }]);
      if (data.assessment) setAssessment(data.assessment);
    } catch (err) {
      toast.error(err?.response?.data?.detail || "AI request failed");
    } finally {
      setBusy(false);
    }
  };

  return (
    <AppLayout title="Symptom Checker">
      <Toaster position="top-right" richColors />
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 flex flex-col h-[calc(100vh-10rem)] glass-strong rounded-3xl overflow-hidden">
          <div className="px-6 py-4 border-b border-[hsl(var(--border))] flex items-center gap-3">
            <div className="size-10 rounded-xl brand-gradient grid place-items-center text-white"><Stethoscope className="size-5" /></div>
            <div className="flex-1">
              <div className="font-display font-semibold">AI Clinic Assistant</div>
              <div className="text-xs text-[hsl(var(--text-muted))] flex items-center gap-1.5"><span className="size-1.5 rounded-full bg-[hsl(var(--success))] animate-pulse" /> Listening · Gemini 3.1 Pro</div>
            </div>
            <div className="hidden sm:flex items-center gap-1 text-xs font-semibold text-[hsl(var(--text-muted))]"><ShieldCheck className="size-3.5 text-[hsl(var(--success))]" /> End-to-end encrypted</div>
          </div>

          <div className="flex-1 overflow-y-auto px-6 py-6 space-y-4 scrollbar-thin" data-testid="symptom-chat">
            {messages.length === 0 && (
              <div className="flex justify-start">
                <div className="size-8 rounded-full brand-gradient text-white grid place-items-center mr-2 shrink-0"><Sparkle className="size-3.5" /></div>
                <div className="max-w-[80%] rounded-2xl px-4 py-3 text-sm leading-relaxed bg-white border border-[hsl(var(--border))] rounded-bl-sm">
                  Hi — I'm your AI Clinic assistant. Tell me what you're feeling today, and I'll ask a few calm clarifying questions before suggesting next steps.
                </div>
              </div>
            )}
            {messages.map((m, i) => (
              <div key={i} className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}>
                {m.role === "assistant" && <div className="size-8 rounded-full brand-gradient text-white grid place-items-center mr-2 shrink-0"><Sparkle className="size-3.5" /></div>}
                <div className={`max-w-[80%] rounded-2xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap ${
                  m.role === "user" ? "brand-gradient text-white rounded-br-sm" : "bg-white border border-[hsl(var(--border))] rounded-bl-sm"
                }`}>{m.content}</div>
              </div>
            ))}
            {busy && (
              <div className="flex justify-start">
                <div className="size-8 rounded-full brand-gradient text-white grid place-items-center mr-2 shrink-0"><Sparkle className="size-3.5" /></div>
                <div className="rounded-2xl px-4 py-3 text-sm bg-white border border-[hsl(var(--border))] rounded-bl-sm"><Loader2 className="size-4 animate-spin inline" /> Thinking…</div>
              </div>
            )}
            <div ref={bottomRef} />
          </div>

          <div className="px-4 py-4 border-t border-[hsl(var(--border))] bg-[hsl(var(--bg-alt))]">
            <div className="flex items-end gap-2 rounded-2xl border border-[hsl(var(--border))] bg-white p-2">
              <textarea
                value={input} onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); } }}
                rows={1} placeholder="Describe your symptoms… (Enter to send)"
                className="flex-1 bg-transparent resize-none text-sm px-2 py-2 focus:outline-none"
                data-testid="symptom-input"
              />
              <button onClick={send} disabled={!input.trim() || busy} className="size-9 rounded-xl brand-gradient text-white grid place-items-center disabled:opacity-50" data-testid="symptom-send">
                {busy ? <Loader2 className="size-4 animate-spin" /> : <ArrowUp className="size-4" />}
              </button>
            </div>
          </div>
        </div>

        <div className="space-y-6">
          <AssessmentPanel assessment={assessment} />
        </div>
      </div>
    </AppLayout>
  );
}

export function AssessmentPanel({ assessment }) {
  if (!assessment) {
    return (
      <div className="glass-strong rounded-3xl p-7">
        <div className="eyebrow">Live assessment</div>
        <div className="mt-3 text-sm text-[hsl(var(--text-muted))]">As you describe symptoms, our AI will surface possible conditions, urgency, and recommendations here — never a diagnosis.</div>
      </div>
    );
  }
  const urgency = assessment.urgency || "routine";
  const urgencyTone = urgency === "emergency" ? "crimson" : urgency === "urgent" ? "terracotta" : urgency === "soon" ? "ochre" : "success";
  return (
    <>
      <div className="glass-strong rounded-3xl p-7">
        <div className="eyebrow">Risk score</div>
        <div className="mt-3 flex items-end gap-2">
          <div className="text-5xl font-display font-light" data-testid="assess-risk-score">{assessment.risk_score ?? 0}</div>
          <div className={`text-sm font-semibold mb-1.5 capitalize text-[hsl(var(--${urgencyTone}))]`}>{urgency}</div>
        </div>
        <div className="mt-4 h-3 rounded-full bg-[hsl(var(--bg-alt))] overflow-hidden">
          <div className={`h-full bg-[hsl(var(--${urgencyTone}))]`} style={{ width: `${assessment.risk_score ?? 0}%` }} />
        </div>
      </div>
      {Array.isArray(assessment.possible_conditions) && assessment.possible_conditions.length > 0 && (
        <div className="glass-strong rounded-3xl p-7">
          <div className="eyebrow">Possible conditions</div>
          <ul className="mt-3 space-y-2">
            {assessment.possible_conditions.slice(0, 5).map((c, i) => (
              <li key={i} className="flex items-center gap-3 p-3 rounded-xl border border-[hsl(var(--border))] bg-white">
                <div className="size-9 rounded-lg bg-[hsl(var(--bg-alt))] grid place-items-center text-[hsl(var(--brand))] text-sm font-bold">{c.confidence ?? "-"}%</div>
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-semibold truncate">{c.name}</div>
                  <div className="text-xs text-[hsl(var(--text-muted))] line-clamp-2">{c.rationale}</div>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
      {Array.isArray(assessment.recommendations) && assessment.recommendations.length > 0 && (
        <div className="glass-strong rounded-3xl p-7">
          <div className="eyebrow">Recommendations</div>
          <ul className="mt-3 space-y-2">
            {assessment.recommendations.map((r, i) => (
              <li key={i} className="flex items-start gap-2 text-sm">
                <CheckCircle2 className="size-4 text-[hsl(var(--success))] mt-0.5 shrink-0" />{r}
              </li>
            ))}
          </ul>
        </div>
      )}
      {Array.isArray(assessment.red_flags) && assessment.red_flags.length > 0 && (
        <div className="rounded-3xl p-6 bg-[hsl(var(--crimson)/0.05)] border border-[hsl(var(--crimson)/0.3)]">
          <div className="flex items-center gap-2 text-[hsl(var(--crimson))]"><AlertTriangle className="size-5" /><span className="font-semibold">Red flags</span></div>
          <ul className="mt-3 space-y-1 text-sm">
            {assessment.red_flags.map((r, i) => <li key={i}>• {r}</li>)}
          </ul>
        </div>
      )}
      <div className="text-[11px] text-[hsl(var(--text-muted))] leading-relaxed px-2">
        {assessment.ai_disclaimer || assessment.disclaimer || "AI Clinic provides informational guidance only and is not a substitute for professional medical care."}
      </div>
    </>
  );
}
