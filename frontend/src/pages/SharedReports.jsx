import { useEffect, useState } from "react";
import AppLayout from "@/components/AppLayout";
import { api } from "@/lib/api";
import { Share2, Clock, Eye, Lock, Mail, Trash2, FileText, Activity, ImageIcon, Mic, Siren, Brain, ChevronRight, MessageSquare, ScrollText } from "lucide-react";
import { toast, Toaster } from "sonner";

const KIND_ICON = { assessment: Brain, report: FileText, image: ImageIcon, voice: Mic, emergency: Siren, record: Activity };

export default function SharedReports() {
  const [shares, setShares] = useState([]);
  const [selected, setSelected] = useState(null);
  const [audit, setAudit] = useState([]);

  const load = async () => { const { data } = await api.get("/shares"); setShares(data); };
  useEffect(() => { load(); }, []);

  const select = async (s) => {
    setSelected(s);
    try { const { data } = await api.get(`/shares/${s.id}/audit`); setAudit(data); } catch { setAudit([]); }
  };

  const revoke = async (id) => {
    if (!window.confirm("Revoke this share? The link will stop working immediately.")) return;
    try { await api.delete(`/shares/${id}`); toast.success("Revoked"); await load(); if (selected?.id === id) setSelected(null); }
    catch { toast.error("Failed"); }
  };

  const isExpired = (s) => s.expires_at && new Date(s.expires_at) < new Date();

  return (
    <AppLayout title="Shared Reports">
      <Toaster position="top-right" richColors />
      <div className="flex items-center justify-between mb-6">
        <div>
          <div className="text-xs font-bold uppercase tracking-widest text-primary">Clinical sharing</div>
          <h2 className="mt-1 text-3xl font-bold tracking-tight">All your <span className="gradient-text">shared reports</span></h2>
        </div>
      </div>

      {shares.length === 0 ? (
        <div className="glass-strong rounded-3xl p-12 text-center">
          <Share2 className="size-10 mx-auto text-primary" />
          <div className="mt-3 text-xl font-semibold">No shared reports yet</div>
          <div className="text-sm text-muted-foreground mt-1">Open any AI assessment, image, or report analysis and click "Share with doctor".</div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-1 space-y-2 max-h-[75vh] overflow-y-auto scrollbar-thin pr-1">
            {shares.map((s) => {
              const Icon = KIND_ICON[s.source_kind] || Activity;
              const expired = isExpired(s);
              return (
                <button key={s.id} onClick={() => select(s)} className={`w-full text-left rounded-2xl p-4 border transition ${selected?.id === s.id ? "border-primary bg-card shadow-elevated" : "border-border bg-card/60 hover:bg-accent/40"}`} data-testid={`share-row-${s.id}`}>
                  <div className="flex items-start gap-3">
                    <div className={`size-10 rounded-xl ${expired || s.revoked ? "bg-muted" : "bg-primary/10"} grid place-items-center shrink-0`}>
                      <Icon className={`size-4 ${expired || s.revoked ? "text-muted-foreground" : "text-primary"}`} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-semibold capitalize truncate">{s.source_kind} · {s.doctor_name || "open link"}</div>
                      <div className="text-xs text-muted-foreground flex items-center gap-2 mt-0.5">
                        <Clock className="size-3" /> {new Date(s.created_at).toLocaleDateString()}
                        {s.password_hash_set || s.password_protected ? <Lock className="size-3" /> : null}
                      </div>
                      <div className="mt-2 flex items-center gap-3 text-[11px]">
                        <span className="inline-flex items-center gap-1 font-semibold"><Eye className="size-3" />{s.access_count || 0}</span>
                        <span className="inline-flex items-center gap-1 font-semibold"><MessageSquare className="size-3" />{s.note_count || 0}</span>
                        <span className={`ml-auto text-[10px] font-bold uppercase tracking-widest ${s.revoked ? "text-danger" : expired ? "text-warning" : "text-emerald-glow"}`}>
                          {s.revoked ? "Revoked" : expired ? "Expired" : "Active"}
                        </span>
                      </div>
                    </div>
                    <ChevronRight className="size-4 text-muted-foreground" />
                  </div>
                </button>
              );
            })}
          </div>

          <div className="lg:col-span-2">
            {selected ? (
              <div className="glass-strong rounded-3xl p-7 space-y-5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-xs font-bold uppercase tracking-widest text-primary capitalize">{selected.source_kind} share</div>
                    <h3 className="mt-1 text-xl font-semibold">{selected.doctor_name || "Shared with a doctor"}</h3>
                    {selected.doctor_email && <div className="text-sm text-muted-foreground flex items-center gap-1.5 mt-1"><Mail className="size-3.5" />{selected.doctor_email}</div>}
                  </div>
                  {!selected.revoked && (
                    <button onClick={() => revoke(selected.id)} className="inline-flex h-9 items-center gap-1.5 px-3 rounded-lg bg-danger/10 text-danger font-semibold text-xs hover:bg-danger/15" data-testid="share-revoke-btn">
                      <Trash2 className="size-3.5" /> Revoke
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                  <Stat label="Status" value={selected.revoked ? "Revoked" : isExpired(selected) ? "Expired" : "Active"} tone={selected.revoked ? "danger" : isExpired(selected) ? "warning" : "emerald"} />
                  <Stat label="Views" value={selected.view_count || 0} />
                  <Stat label="Notes" value={selected.note_count || 0} />
                  <Stat label="Expires" value={selected.expires_at ? new Date(selected.expires_at).toLocaleDateString() : "—"} />
                </div>

                {selected.notes_to_doctor && (
                  <div className="rounded-2xl bg-accent border border-border p-4">
                    <div className="text-[10px] font-bold uppercase tracking-widest text-primary mb-1">Your note to the doctor</div>
                    <div className="text-sm">{selected.notes_to_doctor}</div>
                  </div>
                )}

                <div>
                  <div className="flex items-center gap-2 mb-3"><ScrollText className="size-5 text-primary" /><h4 className="font-semibold">Access audit log</h4></div>
                  {audit.length === 0 ? (
                    <div className="text-sm text-muted-foreground p-3 rounded-xl border border-border bg-card/60">No accesses yet.</div>
                  ) : (
                    <div className="space-y-2 max-h-72 overflow-y-auto scrollbar-thin">
                      {audit.map((a) => (
                        <div key={a.id} className="text-xs p-3 rounded-xl border border-border bg-card/60 flex items-center gap-3">
                          <div className={`size-8 rounded-lg grid place-items-center shrink-0 ${
                            a.status === "success" ? "bg-emerald-glow/15 text-emerald-glow" :
                            a.status === "pdf_downloaded" ? "bg-primary/15 text-primary" :
                            a.status === "note_added" ? "bg-cyan-glow/15 text-cyan-glow" :
                            "bg-danger/15 text-danger"
                          }`}>
                            <Eye className="size-3.5" />
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="font-semibold capitalize">{a.status.replaceAll("_", " ")}{a.viewer_name ? ` · ${a.viewer_name}` : ""}</div>
                            <div className="text-muted-foreground truncate">{a.ip || "—"} · {a.user_agent?.split(" ")[0] || "—"}</div>
                          </div>
                          <div className="text-muted-foreground text-[11px]">{new Date(a.at).toLocaleString()}</div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div className="glass-strong rounded-3xl p-12 text-center">
                <div className="text-sm text-muted-foreground">Select a share to see its activity, access log, and revoke option.</div>
              </div>
            )}
          </div>
        </div>
      )}
    </AppLayout>
  );
}

function Stat({ label, value, tone = "primary" }) {
  const toneClass = tone === "emerald" ? "text-emerald-glow" : tone === "warning" ? "text-warning" : tone === "danger" ? "text-danger" : "text-primary";
  return (
    <div className="rounded-2xl bg-card border border-border p-4">
      <div className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">{label}</div>
      <div className={`mt-1 text-2xl font-bold ${toneClass}`}>{value}</div>
    </div>
  );
}
