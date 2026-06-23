import { useEffect, useState } from "react";
import AppLayout from "@/components/AppLayout";
import { api } from "@/lib/api";
import { Plus, Calendar as CalIcon, Video, MapPin, X } from "lucide-react";
import { toast, Toaster } from "sonner";

export default function Appointments() {
  const [list, setList] = useState([]);
  const [show, setShow] = useState(false);
  const [form, setForm] = useState({ doctor_name: "", specialty: "", scheduled_at: "", mode: "telemedicine", reason: "", location: "" });

  const load = async () => { const { data } = await api.get("/appointments"); setList(data); };
  useEffect(() => { load(); }, []);

  const submit = async (e) => {
    e.preventDefault();
    try {
      await api.post("/appointments", { ...form, scheduled_at: new Date(form.scheduled_at).toISOString() });
      setShow(false); setForm({ doctor_name: "", specialty: "", scheduled_at: "", mode: "telemedicine", reason: "", location: "" });
      load(); toast.success("Appointment scheduled");
    } catch { toast.error("Failed"); }
  };
  const cancel = async (id) => { try { await api.patch(`/appointments/${id}/cancel`); load(); toast.success("Cancelled"); } catch {} };

  const upcoming = list.filter((a) => a.status === "scheduled");
  const past = list.filter((a) => a.status !== "scheduled");

  return (
    <AppLayout title="Appointments">
      <Toaster position="top-right" richColors />
      <div className="flex items-center justify-between mb-6">
        <div>
          <div className="eyebrow">Care schedule</div>
          <h2 className="font-display text-3xl font-light tracking-tight mt-1">Your appointments</h2>
        </div>
        <button onClick={() => setShow(true)} className="inline-flex h-10 items-center gap-2 px-5 rounded-xl brand-gradient text-white font-semibold text-sm" data-testid="appt-book-btn">
          <Plus className="size-4" /> Book new
        </button>
      </div>

      <Section title="Upcoming" empty="No upcoming appointments." list={upcoming} onCancel={cancel} />
      {past.length > 0 && <div className="mt-8"><Section title="Past" empty="" list={past} onCancel={null} /></div>}

      {show && (
        <div className="fixed inset-0 z-50 bg-black/40 grid place-items-center p-4" onClick={() => setShow(false)}>
          <form onClick={(e) => e.stopPropagation()} onSubmit={submit} className="bg-white rounded-3xl p-7 w-full max-w-md space-y-3">
            <div className="eyebrow">New appointment</div>
            <input required value={form.doctor_name} onChange={(e) => setForm({ ...form, doctor_name: e.target.value })} placeholder="Doctor name" className={inputCls} data-testid="appt-doctor" />
            <input required value={form.specialty} onChange={(e) => setForm({ ...form, specialty: e.target.value })} placeholder="Specialty" className={inputCls} data-testid="appt-specialty" />
            <input required type="datetime-local" value={form.scheduled_at} onChange={(e) => setForm({ ...form, scheduled_at: e.target.value })} className={inputCls} data-testid="appt-time" />
            <select value={form.mode} onChange={(e) => setForm({ ...form, mode: e.target.value })} className={inputCls}>
              <option value="telemedicine">Telemedicine</option><option value="in_person">In-person</option>
            </select>
            <input value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} placeholder="Location (optional)" className={inputCls} />
            <textarea value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} placeholder="Reason / notes" rows={3} className={inputCls + " min-h-[80px] py-2"} />
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShow(false)} className="px-4 h-10 rounded-xl bg-[hsl(var(--bg-alt))] font-semibold text-sm">Cancel</button>
              <button type="submit" className="px-5 h-10 rounded-xl brand-gradient text-white font-semibold text-sm" data-testid="appt-save">Save</button>
            </div>
          </form>
        </div>
      )}
    </AppLayout>
  );
}

function Section({ title, empty, list, onCancel }) {
  return (
    <div>
      <h3 className="font-display text-lg font-medium mb-3">{title}</h3>
      {list.length === 0 ? (
        <div className="glass-strong rounded-3xl p-8 text-center text-sm text-[hsl(var(--text-muted))]">{empty}</div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {list.map((a) => (
            <div key={a.id} className="glass-strong rounded-3xl p-6">
              <div className="flex items-start justify-between">
                <div className="size-11 rounded-xl bg-[hsl(var(--bg-alt))] grid place-items-center">
                  {a.mode === "telemedicine" ? <Video className="size-5 text-[hsl(var(--brand))]" /> : <CalIcon className="size-5 text-[hsl(var(--brand))]" />}
                </div>
                {onCancel && a.status === "scheduled" && (
                  <button onClick={() => onCancel(a.id)} className="p-2 rounded-lg hover:bg-[hsl(var(--bg-alt))] text-[hsl(var(--text-muted))]" data-testid={`appt-cancel-${a.id}`}><X className="size-4" /></button>
                )}
              </div>
              <div className="mt-4 font-display font-medium text-lg">{a.doctor_name}</div>
              <div className="text-sm text-[hsl(var(--text-muted))]">{a.specialty}</div>
              <div className="mt-3 text-sm flex items-center gap-2 text-[hsl(var(--text-secondary))]">
                <CalIcon className="size-4" /> {new Date(a.scheduled_at).toLocaleString()}
              </div>
              {a.location && <div className="text-sm mt-1 flex items-center gap-2 text-[hsl(var(--text-secondary))]"><MapPin className="size-4" /> {a.location}</div>}
              {a.reason && <div className="mt-3 text-sm text-[hsl(var(--text-muted))]">{a.reason}</div>}
              <div className="mt-4 text-[10px] font-bold uppercase tracking-[0.2em] inline-flex items-center gap-1.5">
                <span className={`size-2 rounded-full ${a.status === "scheduled" ? "bg-[hsl(var(--success))]" : "bg-[hsl(var(--text-muted))]"}`} />
                {a.status}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

const inputCls = "w-full h-10 rounded-xl border border-[hsl(var(--border))] bg-white px-3 text-sm focus:outline-none focus:ring-2 focus:ring-[hsl(var(--brand))]";
