import { useState } from "react";
import AppLayout from "@/components/AppLayout";
import { api } from "@/lib/api";
import { Siren, AlertTriangle, PhoneCall, MapPin, Loader2, X, Plus } from "lucide-react";
import { toast, Toaster } from "sonner";
import { Link } from "react-router-dom";

const COMMON = [
  "Chest pain", "Shortness of breath", "Severe headache", "Sudden weakness on one side",
  "Slurred speech", "Severe bleeding", "Loss of consciousness", "Vision loss",
  "Severe abdominal pain", "Anaphylaxis", "Suicidal thoughts", "High fever in infant",
];

export default function EmergencyCenter() {
  const [symptoms, setSymptoms] = useState([]);
  const [custom, setCustom] = useState("");
  const [severity, setSeverity] = useState(6);
  const [extra, setExtra] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);

  const toggle = (s) => setSymptoms((arr) => arr.includes(s) ? arr.filter((x) => x !== s) : [...arr, s]);
  const addCustom = () => { const v = custom.trim(); if (v && !symptoms.includes(v)) { setSymptoms([...symptoms, v]); setCustom(""); } };

  const submit = async () => {
    if (symptoms.length === 0) { toast.error("Select at least one symptom"); return; }
    setBusy(true); setResult(null);
    try {
      const { data } = await api.post("/ai/emergency-check", { symptoms, severity: parseInt(severity, 10), extra });
      setResult(data);
    } catch (e) { toast.error("Triage failed"); }
    finally { setBusy(false); }
  };

  const verdictTone = (v) => v === "call_911" ? "crimson" : v === "er_now" ? "crimson" : v === "urgent_care" ? "terracotta" : "success";

  return (
    <AppLayout title="Emergency Center">
      <Toaster position="top-right" richColors />
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <div className="rounded-3xl p-8 bg-[hsl(var(--crimson))] text-white relative overflow-hidden">
            <div className="absolute -top-12 -right-12 size-48 rounded-full bg-white/10 blur-3xl" />
            <div className="relative flex items-start gap-4">
              <div className="size-14 rounded-2xl bg-white/15 grid place-items-center"><Siren className="size-7" /></div>
              <div>
                <div className="text-[10px] font-bold uppercase tracking-[0.25em] text-white/70">In a life-threatening emergency</div>
                <h2 className="font-display text-3xl font-light tracking-tight mt-1">Call your local emergency number now.</h2>
                <p className="mt-2 text-white/80 max-w-lg">Do not wait for an AI assessment if you or someone you're with shows critical symptoms. AI Clinic is supportive guidance, not a substitute for emergency services.</p>
                <div className="mt-5 flex flex-wrap gap-2">
                  <a href="tel:911" className="inline-flex h-11 items-center gap-2 px-5 rounded-xl bg-white text-[hsl(var(--crimson))] font-semibold" data-testid="emergency-call-911"><PhoneCall className="size-4" /> Call 911 (US)</a>
                  <a href="tel:112" className="inline-flex h-11 items-center gap-2 px-5 rounded-xl bg-white/15 text-white font-semibold backdrop-blur"><PhoneCall className="size-4" /> Call 112 (EU)</a>
                  <Link to="/doctors" className="inline-flex h-11 items-center gap-2 px-5 rounded-xl bg-white/15 text-white font-semibold backdrop-blur" data-testid="emergency-find-er"><MapPin className="size-4" /> Find nearest ER</Link>
                </div>
              </div>
            </div>
          </div>

          <div className="glass-strong rounded-3xl p-7">
            <div className="eyebrow">AI emergency triage</div>
            <h3 className="font-display text-xl font-medium mt-1">Tell us what's happening</h3>
            <p className="text-sm text-[hsl(var(--text-muted))] mt-1">Select all current symptoms. The AI will return a verdict in seconds — call 911 / go to ER / urgent care / self-care.</p>

            <div className="mt-5 flex flex-wrap gap-2">
              {COMMON.map((s) => (
                <button key={s} onClick={() => toggle(s)} className={`px-3 h-9 rounded-full text-sm font-semibold border ${symptoms.includes(s) ? "bg-[hsl(var(--crimson))] text-white border-transparent" : "bg-white border-[hsl(var(--border))]"}`} data-testid={`emergency-sym-${s.replace(/\s+/g, "-").toLowerCase()}`}>{s}</button>
              ))}
            </div>
            <div className="mt-3 flex gap-2">
              <input value={custom} onChange={(e) => setCustom(e.target.value)} onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), addCustom())} placeholder="Custom symptom" className="flex-1 h-10 rounded-xl border border-[hsl(var(--border))] bg-white px-3 text-sm" data-testid="emergency-custom" />
              <button onClick={addCustom} className="h-10 px-3 rounded-xl bg-[hsl(var(--bg-alt))] text-sm font-semibold inline-flex items-center gap-1"><Plus className="size-4" /> Add</button>
            </div>
            {symptoms.length > 0 && (
              <div className="mt-4 flex flex-wrap gap-2">
                {symptoms.map((s) => (
                  <span key={s} className="inline-flex items-center gap-1 px-3 h-8 rounded-full bg-[hsl(var(--bg-alt))] text-xs font-semibold">{s}<button onClick={() => toggle(s)} className="ml-1"><X className="size-3" /></button></span>
                ))}
              </div>
            )}

            <div className="mt-5">
              <label className="text-xs font-semibold text-[hsl(var(--text-secondary))]">Severity (1–10)</label>
              <input type="range" min={1} max={10} value={severity} onChange={(e) => setSeverity(e.target.value)} className="mt-2 w-full accent-[hsl(var(--crimson))]" data-testid="emergency-severity" />
              <div className="text-sm font-semibold">{severity} / 10</div>
            </div>

            <textarea value={extra} onChange={(e) => setExtra(e.target.value)} rows={3} placeholder="Any other context (age, recent injuries, medication, etc.)" className="mt-3 w-full rounded-xl border border-[hsl(var(--border))] bg-white p-3 text-sm" data-testid="emergency-extra" />

            <div className="mt-5 flex justify-end">
              <button onClick={submit} disabled={busy} className="inline-flex h-11 items-center gap-2 px-5 rounded-xl bg-[hsl(var(--crimson))] text-white font-semibold disabled:opacity-60" data-testid="emergency-analyze-btn">
                {busy ? <Loader2 className="size-4 animate-spin" /> : <>Run emergency triage</>}
              </button>
            </div>
          </div>
        </div>

        <div className="space-y-6">
          {result ? (
            <>
              <div className={`rounded-3xl p-7 bg-[hsl(var(--${verdictTone(result.verdict)}))] text-white`}>
                <div className="text-[10px] font-bold uppercase tracking-[0.25em] text-white/80">Verdict</div>
                <div className="mt-2 font-display text-3xl font-light tracking-tight" data-testid="emergency-verdict">{(result.verdict || "").replaceAll("_", " ")}</div>
                <p className="mt-3 text-white/85 text-sm leading-relaxed">{result.summary}</p>
                {result.wait_no_more_than && <div className="mt-4 text-xs text-white/80">Wait no more than: <b>{result.wait_no_more_than}</b></div>}
              </div>
              {Array.isArray(result.immediate_steps) && result.immediate_steps.length > 0 && (
                <div className="glass-strong rounded-3xl p-7">
                  <div className="eyebrow">Immediate steps</div>
                  <ol className="mt-3 space-y-2 text-sm list-decimal list-inside">
                    {result.immediate_steps.map((s, i) => <li key={i} className="leading-relaxed">{s}</li>)}
                  </ol>
                </div>
              )}
              {Array.isArray(result.red_flags) && result.red_flags.length > 0 && (
                <div className="rounded-3xl p-6 bg-[hsl(var(--crimson)/0.05)] border border-[hsl(var(--crimson)/0.3)]">
                  <div className="flex items-center gap-2 text-[hsl(var(--crimson))]"><AlertTriangle className="size-5" /><span className="font-semibold">Red flags</span></div>
                  <ul className="mt-3 space-y-1 text-sm">{result.red_flags.map((r, i) => <li key={i}>• {r}</li>)}</ul>
                </div>
              )}
              <div className="text-[11px] text-[hsl(var(--text-muted))]">{result.disclaimer}</div>
            </>
          ) : (
            <div className="glass-strong rounded-3xl p-7">
              <div className="eyebrow">Result</div>
              <p className="mt-2 text-sm text-[hsl(var(--text-muted))]">Select your symptoms and run the triage to see an AI verdict here.</p>
            </div>
          )}
        </div>
      </div>
    </AppLayout>
  );
}
