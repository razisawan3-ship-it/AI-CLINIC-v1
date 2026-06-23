import { useEffect, useState, useRef } from "react";
import AppLayout from "@/components/AppLayout";
import { api } from "@/lib/api";
import { Upload, Loader2, FileText, CheckCircle2, AlertTriangle } from "lucide-react";
import { toast, Toaster } from "sonner";
import { ShareButton } from "@/components/ShareButton";

export default function ReportAnalyzer() {
  const inputRef = useRef(null);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);
  const [resultId, setResultId] = useState(null);
  const [history, setHistory] = useState([]);

  const loadHistory = async () => {
    try { const { data } = await api.get("/ai/report-analyses"); setHistory(data); } catch { /* */ }
  };
  useEffect(() => { loadHistory(); }, []);

  const upload = async (file) => {
    setBusy(true);
    setResult(null);
    const fd = new FormData(); fd.append("file", file);
    try {
      const { data } = await api.post("/ai/report-analyze", fd, { headers: { "Content-Type": "multipart/form-data" } });
      setResult(data.result);
      setResultId(data.id);
      toast.success("Report analyzed");
      loadHistory();
    } catch (e) {
      toast.error(e?.response?.data?.detail || "Analysis failed");
    } finally {
      setBusy(false);
    }
  };

  return (
    <AppLayout title="Medical Report Analyzer">
      <Toaster position="top-right" richColors />
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <div className="glass-strong rounded-3xl p-8">
            <div className="eyebrow">Upload</div>
            <h2 className="font-display text-2xl font-medium mt-1">Drop a lab report, prescription, or scan PDF</h2>
            <div
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => { e.preventDefault(); const f = e.dataTransfer.files?.[0]; if (f) upload(f); }}
              className="mt-6 rounded-2xl border-2 border-dashed border-[hsl(var(--sage-dark)/0.5)] bg-[hsl(var(--bg-alt)/0.5)] p-10 text-center cursor-pointer hover:bg-[hsl(var(--bg-alt))]"
              onClick={() => inputRef.current?.click()}
              data-testid="report-dropzone"
            >
              <div className="mx-auto size-14 rounded-2xl bg-white grid place-items-center text-[hsl(var(--brand))]"><Upload className="size-6" /></div>
              <div className="mt-4 font-display font-medium">Drop PDF or image here, or click to browse</div>
              <div className="text-xs text-[hsl(var(--text-muted))] mt-1">PDF · PNG · JPG · WEBP — up to 25MB</div>
              <input ref={inputRef} type="file" accept=".pdf,.png,.jpg,.jpeg,.webp" hidden onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])} data-testid="report-file-input" />
            </div>
            {busy && <div className="mt-4 text-sm flex items-center gap-2 text-[hsl(var(--text-muted))]"><Loader2 className="size-4 animate-spin" /> Extracting text and running AI analysis…</div>}
          </div>

          {result && (
            <div className="glass-strong rounded-3xl p-7 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <div className="eyebrow">AI analysis</div>
                  <h3 className="font-display text-xl font-medium mt-1">{result.report_type || "Report findings"}</h3>
                </div>
                <UrgencyBadge urgency={result.urgency} />
              </div>
              <p className="text-sm text-[hsl(var(--text-secondary))] leading-relaxed" data-testid="report-summary">{result.summary}</p>

              {Array.isArray(result.findings) && result.findings.length > 0 && (
                <div className="rounded-2xl border border-[hsl(var(--border))] overflow-hidden">
                  <table className="w-full text-sm">
                    <thead className="bg-[hsl(var(--bg-alt))] text-xs uppercase tracking-wider text-[hsl(var(--text-muted))]">
                      <tr>
                        <th className="text-left p-3 font-semibold">Marker</th>
                        <th className="text-left p-3 font-semibold">Value</th>
                        <th className="text-left p-3 font-semibold">Reference</th>
                        <th className="text-left p-3 font-semibold">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[hsl(var(--border))]">
                      {result.findings.map((f, i) => (
                        <tr key={i} className="bg-white">
                          <td className="p-3 font-semibold">{f.name}</td>
                          <td className="p-3">{f.value}</td>
                          <td className="p-3 text-[hsl(var(--text-muted))]">{f.reference}</td>
                          <td className="p-3"><StatusPill s={f.status} /></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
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
            <h3 className="font-display text-lg font-medium mt-1">Past analyses</h3>
            <div className="mt-3 space-y-2 max-h-96 overflow-y-auto scrollbar-thin">
              {history.length === 0 && <div className="text-sm text-[hsl(var(--text-muted))] py-3">No reports analyzed yet.</div>}
              {history.map((r) => (
                <button key={r.id} onClick={() => { setResult(r.ai_result); setResultId(r.id); }} className="w-full text-left flex items-center gap-3 p-3 rounded-xl hover:bg-[hsl(var(--bg-alt))]">
                  <div className="size-9 rounded-lg bg-[hsl(var(--bg-alt))] grid place-items-center"><FileText className="size-4 text-[hsl(var(--brand))]" /></div>
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-semibold truncate">{r.filename}</div>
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

export function StatusPill({ s }) {
  const tone = s === "critical" ? "crimson" : s === "high" || s === "low" ? "terracotta" : "success";
  return <span className={`text-[10px] font-bold uppercase tracking-[0.18em] px-2 py-1 rounded-full bg-[hsl(var(--${tone})/0.12)] text-[hsl(var(--${tone}))]`}>{s || "—"}</span>;
}
export function UrgencyBadge({ urgency }) {
  const tone = urgency === "emergency" ? "crimson" : urgency === "urgent" ? "terracotta" : urgency === "soon" ? "ochre" : "success";
  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1 rounded-full bg-[hsl(var(--${tone})/0.12)] text-[hsl(var(--${tone}))]`}>
      {urgency === "emergency" && <AlertTriangle className="size-3.5" />} {urgency || "routine"}
    </span>
  );
}
