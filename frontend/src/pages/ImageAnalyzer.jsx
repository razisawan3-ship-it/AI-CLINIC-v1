import { useRef, useState, useEffect } from "react";
import AppLayout from "@/components/AppLayout";
import { api } from "@/lib/api";
import { Upload, Loader2, Image as ImageIcon, CheckCircle2 } from "lucide-react";
import { toast, Toaster } from "sonner";
import { UrgencyBadge } from "./ReportAnalyzer";
import { ShareButton } from "@/components/ShareButton";

const MODALITIES = [
  { v: "skin", l: "Skin" }, { v: "eye", l: "Eye" }, { v: "throat", l: "Throat" },
  { v: "wound", l: "Wound" }, { v: "xray", l: "X-Ray" }, { v: "other", l: "Other" },
];

export default function ImageAnalyzer() {
  const inputRef = useRef(null);
  const [modality, setModality] = useState("skin");
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState(null);
  const [result, setResult] = useState(null);
  const [resultId, setResultId] = useState(null);
  const [history, setHistory] = useState([]);

  const loadHistory = async () => { try { const { data } = await api.get("/ai/image-analyses"); setHistory(data); } catch { /* */ } };
  useEffect(() => { loadHistory(); }, []);

  const upload = async (file) => {
    if (!file) return;
    setPreview(URL.createObjectURL(file));
    setBusy(true);
    setResult(null);
    const fd = new FormData(); fd.append("file", file); fd.append("modality", modality);
    try {
      const { data } = await api.post("/ai/image-analyze", fd, { headers: { "Content-Type": "multipart/form-data" } });
      setResult(data.result); setResultId(data.id); toast.success("Image analyzed");
      loadHistory();
    } catch (e) {
      toast.error(e?.response?.data?.detail || "Analysis failed");
    } finally { setBusy(false); }
  };

  return (
    <AppLayout title="Image Analyzer">
      <Toaster position="top-right" richColors />
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <div className="glass-strong rounded-3xl p-8">
            <div className="eyebrow">Step 1 · Pick modality</div>
            <div className="mt-3 flex flex-wrap gap-2">
              {MODALITIES.map((m) => (
                <button key={m.v} onClick={() => setModality(m.v)} className={`px-4 h-9 rounded-full text-sm font-semibold border ${modality === m.v ? "brand-gradient text-white border-transparent" : "bg-white border-[hsl(var(--border))]"}`} data-testid={`img-modality-${m.v}`}>{m.l}</button>
              ))}
            </div>
            <div className="eyebrow mt-6">Step 2 · Upload</div>
            <div
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => { e.preventDefault(); upload(e.dataTransfer.files?.[0]); }}
              onClick={() => inputRef.current?.click()}
              className="mt-3 rounded-2xl border-2 border-dashed border-[hsl(var(--sage-dark)/0.5)] bg-[hsl(var(--bg-alt)/0.5)] p-8 text-center cursor-pointer hover:bg-[hsl(var(--bg-alt))]"
              data-testid="img-dropzone"
            >
              <div className="mx-auto size-14 rounded-2xl bg-white grid place-items-center text-[hsl(var(--brand))]"><Upload className="size-6" /></div>
              <div className="mt-3 font-display font-medium">Drop a {modality} image or click to browse</div>
              <div className="text-xs text-[hsl(var(--text-muted))] mt-1">PNG · JPG · WEBP — up to 10MB</div>
              <input ref={inputRef} type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={(e) => upload(e.target.files?.[0])} data-testid="img-file-input" />
            </div>
            {preview && (
              <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-4 items-start">
                <img src={preview} alt="preview" className="rounded-2xl border border-[hsl(var(--border))] object-cover w-full max-h-72" />
                {busy && <div className="text-sm flex items-center gap-2 text-[hsl(var(--text-muted))]"><Loader2 className="size-4 animate-spin" /> Analyzing image with multimodal AI…</div>}
              </div>
            )}
          </div>

          {result && (
            <div className="glass-strong rounded-3xl p-7 space-y-4">
              <div className="flex items-center justify-between">
                <div><div className="eyebrow">AI observations</div><h3 className="font-display text-xl font-medium mt-1 capitalize">{result.modality} scan</h3></div>
                <div className="flex items-center gap-2">
                  <UrgencyBadge urgency={result.urgency} />
                  {resultId && <ShareButton sourceKind="image" sourceId={resultId} label="Share" testId="share-image-btn" />}
                </div>
              </div>
              {Array.isArray(result.observations) && result.observations.length > 0 && (
                <ul className="space-y-1.5 text-sm">
                  {result.observations.map((o, i) => <li key={i} className="flex items-start gap-2"><span className="size-1.5 rounded-full bg-[hsl(var(--brand))] mt-2" /> {o}</li>)}
                </ul>
              )}
              {Array.isArray(result.possible_findings) && result.possible_findings.length > 0 && (
                <div>
                  <div className="eyebrow">Possible findings</div>
                  <ul className="mt-2 space-y-2">
                    {result.possible_findings.map((c, i) => (
                      <li key={i} className="flex items-center gap-3 p-3 rounded-xl border border-[hsl(var(--border))] bg-white">
                        <div className="size-9 rounded-lg bg-[hsl(var(--bg-alt))] grid place-items-center text-[hsl(var(--brand))] text-sm font-bold">{c.confidence ?? "-"}%</div>
                        <div className="flex-1"><div className="text-sm font-semibold">{c.name}</div><div className="text-xs text-[hsl(var(--text-muted))]">{c.rationale}</div></div>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {Array.isArray(result.recommendations) && result.recommendations.length > 0 && (
                <div>
                  <div className="eyebrow">Recommendations</div>
                  <ul className="mt-2 space-y-1.5">
                    {result.recommendations.map((r, i) => <li key={i} className="flex items-start gap-2 text-sm"><CheckCircle2 className="size-4 text-[hsl(var(--success))] mt-0.5" />{r}</li>)}
                  </ul>
                </div>
              )}
              <div className="text-[11px] text-[hsl(var(--text-muted))]">{result.disclaimer}</div>
            </div>
          )}
        </div>

        <div className="space-y-6">
          <div className="glass-strong rounded-3xl p-7">
            <div className="eyebrow">History</div>
            <h3 className="font-display text-lg font-medium mt-1">Past scans</h3>
            <div className="mt-3 space-y-2 max-h-96 overflow-y-auto scrollbar-thin">
              {history.length === 0 && <div className="text-sm text-[hsl(var(--text-muted))] py-3">No scans yet.</div>}
              {history.map((r) => (
                <button key={r.id} onClick={() => { setResult(r.ai_result); setResultId(r.id); }} className="w-full text-left flex items-center gap-3 p-3 rounded-xl hover:bg-[hsl(var(--bg-alt))]">
                  <div className="size-9 rounded-lg bg-[hsl(var(--bg-alt))] grid place-items-center"><ImageIcon className="size-4 text-[hsl(var(--brand))]" /></div>
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-semibold truncate capitalize">{r.modality} · {r.filename}</div>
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
