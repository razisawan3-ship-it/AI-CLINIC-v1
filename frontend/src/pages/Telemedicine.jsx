import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import AppLayout from "@/components/AppLayout";
import { api } from "@/lib/api";
import { Plus, Video, Calendar as CalIcon, Clock, User, ArrowRight, X } from "lucide-react";
import { toast, Toaster } from "sonner";

export default function Telemedicine() {
  const [sessions, setSessions] = useState([]);
  const [show, setShow] = useState(false);
  const [form, setForm] = useState({ title: "Video consultation", doctor_name: "", scheduled_at: "" });
  const nav = useNavigate();

  const load = async () => { const { data } = await api.get("/telemed/sessions"); setSessions(data); };
  useEffect(() => { load(); }, []);

  const create = async (e) => {
    e.preventDefault();
    try {
      const { data } = await api.post("/telemed/sessions", {
        title: form.title || "Video consultation",
        doctor_name: form.doctor_name || null,
        scheduled_at: form.scheduled_at ? new Date(form.scheduled_at).toISOString() : null,
      });
      toast.success("Session created");
      setShow(false);
      nav(`/telemedicine/${data.id}`);
    } catch { toast.error("Failed"); }
  };

  const live = sessions.filter((s) => s.status === "live");
  const scheduled = sessions.filter((s) => s.status === "scheduled");
  const ended = sessions.filter((s) => s.status === "ended");

  return (
    <AppLayout title="Telemedicine">
      <Toaster position="top-right" richColors />
      <div className="flex items-center justify-between mb-6">
        <div>
          <div className="text-xs font-bold uppercase tracking-widest text-primary">Video consultations</div>
          <h2 className="mt-1 text-3xl font-bold tracking-tight">Your <span className="gradient-text">video rooms</span></h2>
        </div>
        <button onClick={() => setShow(true)} className="inline-flex h-10 items-center gap-2 px-5 rounded-xl gradient-brand text-white font-semibold text-sm shadow-glow" data-testid="tm-new-btn"><Plus className="size-4" /> New session</button>
      </div>

      {live.length > 0 && <Section title="Live now" tone="emerald" items={live} onOpen={(s) => nav(`/telemedicine/${s.id}`)} />}
      <Section title="Scheduled" items={scheduled} onOpen={(s) => nav(`/telemedicine/${s.id}`)} empty="Nothing scheduled. Create a session to start." />
      {ended.length > 0 && <div className="mt-8"><Section title="Past" items={ended} onOpen={(s) => nav(`/telemedicine/${s.id}`)} muted /></div>}

      {show && (
        <div className="fixed inset-0 z-50 bg-foreground/30 backdrop-blur-sm grid place-items-center p-4" onClick={() => setShow(false)}>
          <form onClick={(e) => e.stopPropagation()} onSubmit={create} className="bg-card rounded-3xl shadow-elevated p-6 w-full max-w-md space-y-3">
            <div className="flex items-center justify-between">
              <div><div className="text-[10px] font-bold uppercase tracking-widest text-primary">New telemedicine</div><h3 className="mt-1 text-xl font-bold">Schedule video consult</h3></div>
              <button type="button" onClick={() => setShow(false)} className="size-8 rounded-lg hover:bg-accent"><X className="size-4 mx-auto" /></button>
            </div>
            <input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="Title" className={inp} data-testid="tm-title" />
            <input value={form.doctor_name} onChange={(e) => setForm({ ...form, doctor_name: e.target.value })} placeholder="Doctor name (optional)" className={inp} data-testid="tm-doctor" />
            <input type="datetime-local" value={form.scheduled_at} onChange={(e) => setForm({ ...form, scheduled_at: e.target.value })} className={inp} data-testid="tm-time" />
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShow(false)} className="px-4 h-10 rounded-xl bg-accent font-semibold text-sm">Cancel</button>
              <button type="submit" className="px-5 h-10 rounded-xl gradient-brand text-white font-semibold text-sm inline-flex items-center gap-2 shadow-glow" data-testid="tm-create-btn"><Video className="size-4" /> Create</button>
            </div>
          </form>
        </div>
      )}
    </AppLayout>
  );
}

function Section({ title, items, onOpen, empty, tone, muted }) {
  return (
    <div className="mb-6">
      <h3 className="text-lg font-semibold mb-3 flex items-center gap-2">{tone === "emerald" && <span className="size-2 rounded-full bg-emerald-glow animate-pulse" />}{title}</h3>
      {items.length === 0 ? <div className="glass-strong rounded-3xl p-8 text-center text-sm text-muted-foreground">{empty}</div> : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {items.map((s) => (
            <button key={s.id} onClick={() => onOpen(s)} className={`text-left glass-strong rounded-3xl p-5 hover-lift ${muted ? "opacity-70" : ""}`} data-testid={`tm-row-${s.id}`}>
              <div className="flex items-start gap-3">
                <div className={`size-11 rounded-xl ${s.status === "live" ? "bg-emerald-glow/15 text-emerald-glow" : "bg-primary/10 text-primary"} grid place-items-center`}><Video className="size-5" /></div>
                <div className="flex-1 min-w-0">
                  <div className="font-semibold truncate">{s.title}</div>
                  <div className="text-xs text-muted-foreground flex items-center gap-2"><User className="size-3" />{s.doctor_name || s.patient_name || "—"}</div>
                </div>
              </div>
              <div className="mt-4 flex items-center gap-3 text-xs text-muted-foreground">
                <span className="inline-flex items-center gap-1"><CalIcon className="size-3" />{new Date(s.scheduled_at).toLocaleString()}</span>
                {s.duration_seconds > 0 && <span className="inline-flex items-center gap-1"><Clock className="size-3" />{Math.round(s.duration_seconds / 60)}m</span>}
                <ArrowRight className="ml-auto size-3.5 text-primary" />
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

const inp = "w-full h-11 rounded-xl border border-border bg-white px-3 text-sm focus:outline-none focus:ring-2 focus:ring-primary";
