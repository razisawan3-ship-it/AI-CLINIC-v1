import { useRef, useState, useEffect } from "react";
import AppLayout from "@/components/AppLayout";
import { api } from "@/lib/api";
import { Mic, Square, Loader2, CheckCircle2, FileAudio } from "lucide-react";
import { toast, Toaster } from "sonner";
import { UrgencyBadge } from "./ReportAnalyzer";
import { ShareButton } from "@/components/ShareButton";

export default function VoiceAnalyzer() {
  const [recording, setRecording] = useState(false);
  const [audioBlob, setAudioBlob] = useState(null);
  const [audioUrl, setAudioUrl] = useState(null);
  const [transcript, setTranscript] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);
  const [resultId, setResultId] = useState(null);
  const [history, setHistory] = useState([]);
  const mediaRef = useRef(null);
  const chunksRef = useRef([]);

  const loadHistory = async () => { try { const { data } = await api.get("/ai/voice-analyses"); setHistory(data); } catch { /* */ } };
  useEffect(() => { loadHistory(); }, []);

  const start = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mr = new MediaRecorder(stream);
      chunksRef.current = [];
      mr.ondataavailable = (e) => chunksRef.current.push(e.data);
      mr.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: "audio/webm" });
        setAudioBlob(blob); setAudioUrl(URL.createObjectURL(blob));
        stream.getTracks().forEach((t) => t.stop());
      };
      mediaRef.current = mr; mr.start(); setRecording(true);
    } catch { toast.error("Microphone permission denied"); }
  };
  const stop = () => { mediaRef.current?.stop(); setRecording(false); };

  const submit = async () => {
    if (!transcript.trim() && !audioBlob) { toast.error("Provide transcript or recording"); return; }
    setBusy(true); setResult(null);
    const fd = new FormData();
    fd.append("transcript", transcript);
    if (audioBlob) fd.append("file", new File([audioBlob], "recording.webm", { type: "audio/webm" }));
    try {
      const { data } = await api.post("/ai/voice-analyze", fd, { headers: { "Content-Type": "multipart/form-data" } });
      setResult(data.result); setResultId(data.id); toast.success("Voice analyzed");
      loadHistory();
    } catch (e) {
      toast.error(e?.response?.data?.detail || "Analysis failed");
    } finally { setBusy(false); }
  };

  return (
    <AppLayout title="Voice Analyzer">
      <Toaster position="top-right" richColors />
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <div className="glass-strong rounded-3xl p-8">
            <div className="eyebrow">Record · 10–30 seconds</div>
            <h2 className="font-display text-2xl font-medium mt-1">Describe your symptoms aloud</h2>

            <div className="mt-6 rounded-2xl bg-[hsl(var(--bg-alt))] p-8 grid place-items-center">
              <button onClick={recording ? stop : start} className={`size-24 rounded-full grid place-items-center text-white ${recording ? "bg-[hsl(var(--crimson))] pulse-ring" : "brand-gradient"} shadow-lg hover:scale-105 transition`} data-testid="voice-record-btn">
                {recording ? <Square className="size-8 fill-white" /> : <Mic className="size-8" />}
              </button>
              <div className="mt-4 flex items-center gap-1 h-8">
                {recording
                  ? Array.from({ length: 12 }).map((_, i) => <span key={i} className="w-1.5 rounded-full bg-[hsl(var(--brand))] wave-bar" style={{ height: 18 + (i % 4) * 6, animationDelay: `${i * 0.07}s` }} />)
                  : <span className="text-xs text-[hsl(var(--text-muted))]">{audioBlob ? "Recording captured" : "Tap to start"}</span>}
              </div>
              {audioUrl && (
                <audio src={audioUrl} controls className="mt-3 max-w-full" data-testid="voice-audio" />
              )}
            </div>

            <div className="mt-6">
              <label className="text-xs font-semibold text-[hsl(var(--text-secondary))]">Or type a transcript of what you'd say</label>
              <textarea value={transcript} onChange={(e) => setTranscript(e.target.value)} rows={4} placeholder="My cough is dry, started 3 days ago, worse at night…" className="mt-1 w-full rounded-xl border border-[hsl(var(--border))] bg-white p-3 text-sm focus:outline-none focus:ring-2 focus:ring-[hsl(var(--brand))]" data-testid="voice-transcript" />
            </div>

            <div className="mt-6 flex justify-end">
              <button onClick={submit} disabled={busy} className="inline-flex h-11 items-center gap-2 px-5 rounded-xl brand-gradient text-white font-semibold disabled:opacity-60" data-testid="voice-analyze-btn">
                {busy ? <Loader2 className="size-4 animate-spin" /> : <>Analyze voice</>}
              </button>
            </div>
          </div>

          {result && (
            <div className="glass-strong rounded-3xl p-7 space-y-4">
              <div className="flex items-center justify-between">
                <div><div className="eyebrow">AI voice analysis</div><h3 className="font-display text-xl font-medium mt-1">Voice + symptom inference</h3></div>
                <div className="flex items-center gap-2">
                  <UrgencyBadge urgency={result.urgency} />
                  {resultId && <ShareButton sourceKind="voice" sourceId={resultId} label="Share" testId="share-voice-btn" />}
                </div>
              </div>
              {result.transcript && <p className="text-sm text-[hsl(var(--text-secondary))] italic">"{result.transcript}"</p>}
              {Array.isArray(result.audio_observations) && result.audio_observations.length > 0 && (
                <ul className="space-y-1 text-sm">{result.audio_observations.map((o, i) => <li key={i}>• {o}</li>)}</ul>
              )}
              {Array.isArray(result.possible_conditions) && result.possible_conditions.length > 0 && (
                <div>
                  <div className="eyebrow">Possible conditions</div>
                  <ul className="mt-2 space-y-2">
                    {result.possible_conditions.map((c, i) => (
                      <li key={i} className="flex items-center gap-3 p-3 rounded-xl border border-[hsl(var(--border))] bg-white">
                        <div className="size-9 rounded-lg bg-[hsl(var(--bg-alt))] grid place-items-center text-[hsl(var(--brand))] text-sm font-bold">{c.confidence ?? "-"}%</div>
                        <div className="text-sm font-semibold">{c.name}</div>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {Array.isArray(result.recommendations) && result.recommendations.length > 0 && (
                <div>
                  <div className="eyebrow">Recommendations</div>
                  <ul className="mt-2 space-y-1.5">{result.recommendations.map((r, i) => <li key={i} className="flex items-start gap-2 text-sm"><CheckCircle2 className="size-4 text-[hsl(var(--success))] mt-0.5" />{r}</li>)}</ul>
                </div>
              )}
              <div className="text-[11px] text-[hsl(var(--text-muted))]">{result.disclaimer}</div>
            </div>
          )}
        </div>

        <div className="space-y-6">
          <div className="glass-strong rounded-3xl p-7">
            <div className="eyebrow">History</div>
            <h3 className="font-display text-lg font-medium mt-1">Past recordings</h3>
            <div className="mt-3 space-y-2 max-h-96 overflow-y-auto scrollbar-thin">
              {history.length === 0 && <div className="text-sm text-[hsl(var(--text-muted))] py-3">Nothing yet.</div>}
              {history.map((r) => (
                <button key={r.id} onClick={() => { setResult(r.ai_result); setResultId(r.id); }} className="w-full text-left flex items-center gap-3 p-3 rounded-xl hover:bg-[hsl(var(--bg-alt))]">
                  <div className="size-9 rounded-lg bg-[hsl(var(--bg-alt))] grid place-items-center"><FileAudio className="size-4 text-[hsl(var(--brand))]" /></div>
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-semibold truncate">{r.transcript?.slice(0, 40) || "Recording"}</div>
                    <div className="text-xs text-[hsl(var(--text-muted))]">{new Date(r.created_at).toLocaleString()}</div>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </AppLayout>
  );
}
