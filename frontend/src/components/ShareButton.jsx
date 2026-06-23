import { useState, useEffect } from "react";
import { QRCodeSVG } from "qrcode.react";
import { Share2, Copy, Mail, Link as LinkIcon, X, Loader2, Check, ShieldCheck, Clock, Eye, QrCode, Download, Lock } from "lucide-react";
import { api } from "@/lib/api";
import { toast } from "sonner";

const SOURCE_LABEL = {
  assessment: "AI Assessment",
  report: "Medical Report Analysis",
  image: "Image Analysis",
  voice: "Voice Analysis",
  emergency: "Emergency Triage",
  record: "Health Record",
};

export function ShareButton({ sourceKind, sourceId, label = "Share with doctor", className = "", testId = "share-btn" }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button onClick={() => setOpen(true)} className={`inline-flex h-10 items-center gap-2 px-4 rounded-xl gradient-brand text-white font-semibold text-sm shadow-glow hover:scale-[1.02] transition ${className}`} data-testid={testId}>
        <Share2 className="size-4" /> {label}
      </button>
      {open && <ShareModal sourceKind={sourceKind} sourceId={sourceId} onClose={() => setOpen(false)} />}
    </>
  );
}

export function ShareModal({ sourceKind, sourceId, onClose }) {
  const [step, setStep] = useState("config"); // config | success
  const [expiry, setExpiry] = useState(72);
  const [usePwd, setUsePwd] = useState(false);
  const [pwd, setPwd] = useState("");
  const [doctorName, setDoctorName] = useState("");
  const [doctorEmail, setDoctorEmail] = useState("");
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);
  const fullUrl = result ? `${window.location.origin}${result.path}` : "";

  const create = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const { data } = await api.post("/shares", {
        source_kind: sourceKind,
        source_id: sourceId,
        expiry_hours: parseInt(expiry, 10),
        password: usePwd && pwd ? pwd : null,
        doctor_name: doctorName || null,
        doctor_email: doctorEmail || null,
        notes_to_doctor: notes || null,
      });
      setResult(data);
      setStep("success");
      toast.success("Secure link generated");
    } catch (err) {
      toast.error(err?.response?.data?.detail || "Share creation failed");
    } finally {
      setBusy(false);
    }
  };

  const copy = async (text, label = "Link") => {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
      } else {
        // Fallback for non-secure / sandboxed contexts
        const ta = document.createElement("textarea");
        ta.value = text;
        ta.style.position = "fixed";
        ta.style.opacity = "0";
        document.body.appendChild(ta);
        ta.focus(); ta.select();
        document.execCommand("copy");
        document.body.removeChild(ta);
      }
      toast.success(`${label} copied`);
    } catch {
      toast.message(`Copy unavailable — select and copy manually: ${text}`);
    }
  };

  const emailDoctor = async () => {
    if (!doctorEmail) { toast.error("Enter doctor email above"); return; }
    try {
      await api.post(`/shares/${result.id}/email`, {
        doctor_email: doctorEmail, doctor_name: doctorName, message: notes,
      });
      const subject = encodeURIComponent("Your patient's AI Clinic clinical summary");
      const body = encodeURIComponent(
        `Hello${doctorName ? " Dr. " + doctorName : ""},\n\n` +
        `My AI Clinic clinical summary is available at the secure link below.\n\n` +
        `${fullUrl}\n\n` +
        (usePwd ? `Access password: ${pwd}\n\n` : "") +
        (notes ? `Notes: ${notes}\n\n` : "") +
        `This link expires in ${expiry} hours and access is logged. Thank you.`
      );
      window.location.href = `mailto:${doctorEmail}?subject=${subject}&body=${body}`;
      toast.success("Email draft opened");
    } catch { toast.error("Could not log email"); }
  };

  const downloadPdf = async () => {
    try {
      const res = await api.get(`/shares/${result.id}/pdf`, { responseType: "blob" });
      const url = URL.createObjectURL(res.data);
      const a = document.createElement("a");
      a.href = url; a.download = `ai-clinic-report-${result.id}.pdf`; a.click();
      URL.revokeObjectURL(url);
    } catch { toast.error("PDF download failed"); }
  };

  return (
    <div className="fixed inset-0 z-50 bg-foreground/30 backdrop-blur-sm grid place-items-center p-4 overflow-y-auto" onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()} className="bg-card rounded-3xl shadow-elevated w-full max-w-2xl my-8 overflow-hidden" data-testid="share-modal">
        <div className="gradient-brand text-white p-6 flex items-start justify-between">
          <div>
            <div className="text-[10px] font-bold uppercase tracking-widest text-white/80">{SOURCE_LABEL[sourceKind] || "Report"}</div>
            <h3 className="mt-1 text-2xl font-bold">Share with your doctor</h3>
            <p className="mt-1 text-sm text-white/85">Generate a secure, time-limited link with optional password. Every access is logged.</p>
          </div>
          <button onClick={onClose} className="size-8 rounded-lg hover:bg-white/15 grid place-items-center" data-testid="share-close-btn"><X className="size-4" /></button>
        </div>

        {step === "config" && (
          <form onSubmit={create} className="p-6 space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="text-xs font-semibold text-foreground/70">Link expiry</label>
                <select value={expiry} onChange={(e) => setExpiry(e.target.value)} className={inputCls} data-testid="share-expiry">
                  <option value="2">2 hours</option><option value="24">24 hours</option>
                  <option value="72">3 days</option><option value="168">1 week</option>
                  <option value="720">30 days</option>
                </select>
              </div>
              <div>
                <label className="text-xs font-semibold text-foreground/70">Doctor name <span className="text-muted-foreground font-normal">(optional)</span></label>
                <input value={doctorName} onChange={(e) => setDoctorName(e.target.value)} placeholder="Dr. Lena Park" className={inputCls} data-testid="share-doctor-name" />
              </div>
            </div>
            <div>
              <label className="text-xs font-semibold text-foreground/70">Doctor email <span className="text-muted-foreground font-normal">(optional)</span></label>
              <input type="email" value={doctorEmail} onChange={(e) => setDoctorEmail(e.target.value)} placeholder="lena.park@hospital.org" className={inputCls} data-testid="share-doctor-email" />
            </div>
            <div>
              <label className="text-xs font-semibold text-foreground/70">Notes to the doctor</label>
              <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={3} placeholder="A short context note your doctor will see at the top" className={inputCls + " min-h-[80px] py-2"} data-testid="share-notes" />
            </div>
            <label className="flex items-start gap-3 p-4 rounded-2xl border border-border cursor-pointer hover:bg-accent/40">
              <input type="checkbox" checked={usePwd} onChange={(e) => setUsePwd(e.target.checked)} className="mt-1 accent-primary" data-testid="share-use-pwd" />
              <div className="flex-1">
                <div className="text-sm font-semibold flex items-center gap-2"><Lock className="size-4 text-primary" /> Password protection</div>
                <div className="text-xs text-muted-foreground mt-0.5">Doctor will be prompted for a password before viewing.</div>
                {usePwd && (
                  <input type="text" value={pwd} onChange={(e) => setPwd(e.target.value)} minLength={4} maxLength={64} placeholder="Set a 4+ char password" className={inputCls + " mt-2"} data-testid="share-pwd" />
                )}
              </div>
            </label>
            <div className="flex items-center gap-2 text-xs text-muted-foreground bg-emerald-glow/10 text-foreground rounded-xl p-3">
              <ShieldCheck className="size-4 text-emerald-glow" />
              Tokens are 256-bit random and stored hashed. The link is never indexed. Each access is audited.
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={onClose} className="px-4 h-11 rounded-xl bg-accent font-semibold text-sm">Cancel</button>
              <button type="submit" disabled={busy} className="px-5 h-11 rounded-xl gradient-brand text-white font-semibold text-sm shadow-glow inline-flex items-center gap-2 disabled:opacity-60" data-testid="share-create-btn">
                {busy ? <Loader2 className="size-4 animate-spin" /> : <><LinkIcon className="size-4" /> Generate secure link</>}
              </button>
            </div>
          </form>
        )}

        {step === "success" && result && (
          <div className="p-6 space-y-5">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              <div className="md:col-span-2 space-y-3">
                <div>
                  <div className="text-[10px] font-bold uppercase tracking-widest text-primary">Secure link</div>
                  <div className="mt-2 flex items-center gap-2 p-3 rounded-xl bg-accent border border-border">
                    <code className="text-xs flex-1 truncate" data-testid="share-success-url">{fullUrl}</code>
                    <button onClick={() => copy(fullUrl)} className="size-8 rounded-lg hover:bg-white grid place-items-center" data-testid="share-copy-link"><Copy className="size-4" /></button>
                  </div>
                </div>
                {result.password_protected && (
                  <div>
                    <div className="text-[10px] font-bold uppercase tracking-widest text-primary">Password</div>
                    <div className="mt-2 flex items-center gap-2 p-3 rounded-xl bg-accent border border-border">
                      <code className="text-xs flex-1" data-testid="share-success-pwd">{pwd}</code>
                      <button onClick={() => copy(pwd, "Password")} className="size-8 rounded-lg hover:bg-white grid place-items-center"><Copy className="size-4" /></button>
                    </div>
                  </div>
                )}
                <div className="flex items-center gap-4 text-xs text-muted-foreground">
                  <span className="inline-flex items-center gap-1"><Clock className="size-3.5" /> Expires {new Date(result.expires_at).toLocaleString()}</span>
                  <span className="inline-flex items-center gap-1"><Eye className="size-3.5" /> Audited</span>
                </div>
              </div>
              <div className="rounded-2xl bg-white border border-border p-3 grid place-items-center" data-testid="share-qr-wrapper">
                <QRCodeSVG value={fullUrl} size={140} bgColor="#ffffff" fgColor="#0F172A" level="M" includeMargin={false} />
                <div className="mt-2 text-[10px] font-bold uppercase tracking-widest text-muted-foreground flex items-center gap-1"><QrCode className="size-3" /> Scan</div>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <button onClick={emailDoctor} className="h-11 rounded-xl bg-card border border-border font-semibold text-sm inline-flex items-center justify-center gap-2 hover:bg-accent" data-testid="share-email-btn"><Mail className="size-4" /> Email doctor</button>
              <button onClick={downloadPdf} className="h-11 rounded-xl bg-card border border-border font-semibold text-sm inline-flex items-center justify-center gap-2 hover:bg-accent" data-testid="share-pdf-btn"><Download className="size-4" /> Download PDF</button>
              <button onClick={onClose} className="h-11 rounded-xl gradient-brand text-white font-semibold text-sm inline-flex items-center justify-center gap-2 shadow-glow" data-testid="share-done-btn"><Check className="size-4" /> Done</button>
            </div>
            <div className="text-xs text-muted-foreground">Manage all shared reports any time at <a href="/shares" className="text-primary font-semibold">Shared Reports</a>.</div>
          </div>
        )}
      </div>
    </div>
  );
}

const inputCls = "mt-1 w-full h-11 rounded-xl border border-border bg-white px-3 text-sm focus:outline-none focus:ring-2 focus:ring-primary";
