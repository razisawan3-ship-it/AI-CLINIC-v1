import { useState } from "react";
import AppLayout from "@/components/AppLayout";
import { api } from "@/lib/api";
import { AssessmentPanel } from "./SymptomChecker";
import { ArrowRight, Loader2, ArrowUp, Sparkle, CheckCircle2 } from "lucide-react";
import { toast, Toaster } from "sonner";
import { ShareButton } from "@/components/ShareButton";

const STEPS = ["Demographics", "Chief complaint", "History", "Dialogue"];

export default function Assessment() {
  const [step, setStep] = useState(0);
  const [demo, setDemo] = useState({ age: 30, gender: "female", chief_complaint: "", allergies: "", medications: "", conditions: "" });
  const [assessmentId, setAssessmentId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);

  const startAssessment = async () => {
    setBusy(true);
    try {
      const payload = {
        age: parseInt(demo.age, 10),
        gender: demo.gender,
        chief_complaint: demo.chief_complaint,
        allergies: demo.allergies.split(",").map((s) => s.trim()).filter(Boolean),
        medications: demo.medications.split(",").map((s) => s.trim()).filter(Boolean),
        conditions: demo.conditions.split(",").map((s) => s.trim()).filter(Boolean),
      };
      const { data } = await api.post("/ai/assessment/start", payload);
      setAssessmentId(data.assessment_id);
      setMessages([{ role: "assistant", content: data.reply }]);
      if (data.assessment) setResult(data.assessment);
      setStep(3);
    } catch (err) {
      toast.error(err?.response?.data?.detail || "Could not start assessment");
    } finally {
      setBusy(false);
    }
  };

  const turn = async () => {
    if (!input.trim() || !assessmentId) return;
    setBusy(true);
    setMessages((m) => [...m, { role: "user", content: input.trim() }]);
    const msg = input.trim();
    setInput("");
    try {
      const { data } = await api.post("/ai/assessment/turn", { assessment_id: assessmentId, user_message: msg });
      setMessages((m) => [...m, { role: "assistant", content: data.reply }]);
      if (data.assessment) setResult(data.assessment);
    } catch (err) {
      toast.error("AI request failed");
    } finally {
      setBusy(false);
    }
  };

  return (
    <AppLayout title="AI Assessment">
      <Toaster position="top-right" richColors />
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          {/* Step indicator */}
          <div className="glass-strong rounded-3xl p-5 flex items-center gap-3 overflow-x-auto">
            {STEPS.map((s, i) => (
              <div key={s} className="flex items-center gap-3">
                <div className={`size-7 rounded-full grid place-items-center text-xs font-bold ${i <= step ? "brand-gradient text-white" : "bg-[hsl(var(--bg-alt))] text-[hsl(var(--text-muted))]"}`}>{i < step ? <CheckCircle2 className="size-3.5" /> : i + 1}</div>
                <div className={`text-sm font-semibold whitespace-nowrap ${i <= step ? "" : "text-[hsl(var(--text-muted))]"}`}>{s}</div>
                {i < STEPS.length - 1 && <div className="w-8 h-px bg-[hsl(var(--border))]" />}
              </div>
            ))}
          </div>

          {step < 3 ? (
            <div className="glass-strong rounded-3xl p-7 space-y-4">
              {step === 0 && (
                <>
                  <div className="eyebrow">Step 1 · Demographics</div>
                  <h2 className="font-display text-2xl font-medium">Tell us about you</h2>
                  <div className="grid grid-cols-2 gap-3">
                    <Field label="Age"><input type="number" min={0} max={120} value={demo.age} onChange={(e) => setDemo({ ...demo, age: e.target.value })} className={inputCls} data-testid="assess-age" /></Field>
                    <Field label="Gender">
                      <select value={demo.gender} onChange={(e) => setDemo({ ...demo, gender: e.target.value })} className={inputCls} data-testid="assess-gender">
                        <option value="female">Female</option><option value="male">Male</option><option value="other">Other</option>
                      </select>
                    </Field>
                  </div>
                  <div className="flex justify-end pt-2">
                    <button onClick={() => setStep(1)} className={primaryBtn} data-testid="assess-next-1">Next <ArrowRight className="size-4" /></button>
                  </div>
                </>
              )}
              {step === 1 && (
                <>
                  <div className="eyebrow">Step 2 · Chief complaint</div>
                  <h2 className="font-display text-2xl font-medium">What's bothering you today?</h2>
                  <Field label="Describe your main symptom">
                    <textarea rows={4} value={demo.chief_complaint} onChange={(e) => setDemo({ ...demo, chief_complaint: e.target.value })}
                      placeholder="e.g. Sharp pain in my lower right abdomen for 4 hours, worse on movement."
                      className={inputCls + " py-3 min-h-[120px]"}
                      data-testid="assess-complaint" />
                  </Field>
                  <div className="flex justify-between pt-2">
                    <button onClick={() => setStep(0)} className={secondaryBtn}>Back</button>
                    <button disabled={!demo.chief_complaint.trim()} onClick={() => setStep(2)} className={primaryBtn} data-testid="assess-next-2">Next <ArrowRight className="size-4" /></button>
                  </div>
                </>
              )}
              {step === 2 && (
                <>
                  <div className="eyebrow">Step 3 · Health history</div>
                  <h2 className="font-display text-2xl font-medium">Helps the AI reason better</h2>
                  <Field label="Allergies (comma separated)">
                    <input value={demo.allergies} onChange={(e) => setDemo({ ...demo, allergies: e.target.value })} placeholder="penicillin, peanuts" className={inputCls} data-testid="assess-allergies" />
                  </Field>
                  <Field label="Current medications">
                    <input value={demo.medications} onChange={(e) => setDemo({ ...demo, medications: e.target.value })} placeholder="lisinopril, vitamin D" className={inputCls} data-testid="assess-meds" />
                  </Field>
                  <Field label="Known conditions">
                    <input value={demo.conditions} onChange={(e) => setDemo({ ...demo, conditions: e.target.value })} placeholder="hypertension, asthma" className={inputCls} data-testid="assess-conditions" />
                  </Field>
                  <div className="flex justify-between pt-2">
                    <button onClick={() => setStep(1)} className={secondaryBtn}>Back</button>
                    <button onClick={startAssessment} disabled={busy} className={primaryBtn} data-testid="assess-start">
                      {busy ? <Loader2 className="size-4 animate-spin" /> : <>Start AI assessment <ArrowRight className="size-4" /></>}
                    </button>
                  </div>
                </>
              )}
            </div>
          ) : (
            <div className="glass-strong rounded-3xl h-[calc(100vh-16rem)] flex flex-col overflow-hidden">
              <div className="flex-1 overflow-y-auto px-6 py-6 space-y-4 scrollbar-thin">
                {messages.map((m, i) => (
                  <div key={i} className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}>
                    {m.role === "assistant" && <div className="size-8 rounded-full brand-gradient text-white grid place-items-center mr-2 shrink-0"><Sparkle className="size-3.5" /></div>}
                    <div className={`max-w-[82%] rounded-2xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap ${
                      m.role === "user" ? "brand-gradient text-white rounded-br-sm" : "bg-white border border-[hsl(var(--border))] rounded-bl-sm"
                    }`}>{cleanText(m.content)}</div>
                  </div>
                ))}
                {busy && <div className="text-xs text-[hsl(var(--text-muted))] flex items-center gap-2"><Loader2 className="size-3.5 animate-spin" /> Thinking…</div>}
              </div>
              <div className="px-4 py-4 border-t border-[hsl(var(--border))] bg-[hsl(var(--bg-alt))]">
                <div className="flex items-end gap-2 rounded-2xl border border-[hsl(var(--border))] bg-white p-2">
                  <textarea value={input} onChange={(e) => setInput(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); turn(); } }} rows={1} placeholder="Answer the AI's question…" className="flex-1 bg-transparent resize-none text-sm px-2 py-2 focus:outline-none" data-testid="assess-input" />
                  <button onClick={turn} disabled={!input.trim() || busy} className="size-9 rounded-xl brand-gradient text-white grid place-items-center disabled:opacity-50" data-testid="assess-send">
                    {busy ? <Loader2 className="size-4 animate-spin" /> : <ArrowUp className="size-4" />}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="space-y-6">
          <AssessmentPanel assessment={result} />
          {result && assessmentId && (
            <ShareButton sourceKind="assessment" sourceId={assessmentId} label="Share with doctor" className="w-full justify-center" testId="share-assessment-btn" />
          )}
        </div>
      </div>
    </AppLayout>
  );
}

function Field({ label, children }) {
  return (
    <label className="block">
      <div className="text-xs font-semibold text-[hsl(var(--text-secondary))] mb-1">{label}</div>
      {children}
    </label>
  );
}
function cleanText(t) { return (t || "").replace(/<ASSESSMENT>[\s\S]*?<\/ASSESSMENT>/g, "").trim() || "(see assessment panel)"; }

const inputCls = "w-full h-11 rounded-xl border border-[hsl(var(--border))] bg-white px-3.5 text-sm focus:outline-none focus:ring-2 focus:ring-[hsl(var(--brand))]";
const primaryBtn = "inline-flex h-11 items-center gap-2 px-5 rounded-xl brand-gradient text-white font-semibold disabled:opacity-60 hover:scale-[1.02] transition";
const secondaryBtn = "inline-flex h-11 items-center gap-2 px-5 rounded-xl bg-white border border-[hsl(var(--border))] font-semibold hover:bg-[hsl(var(--bg-alt))]";
