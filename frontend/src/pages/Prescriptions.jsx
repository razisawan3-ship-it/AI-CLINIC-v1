import { useEffect, useState } from "react";
import AppLayout from "@/components/AppLayout";
import { api } from "@/lib/api";
import { Pill, Download, FileText, User, X, Calendar } from "lucide-react";
import { toast, Toaster } from "sonner";
import { useAuth } from "@/lib/auth";

export default function Prescriptions() {
  const { user } = useAuth();
  const [list, setList] = useState([]);
  const [selected, setSelected] = useState(null);
  const [show, setShow] = useState(false);

  const load = async () => { const { data } = await api.get("/prescriptions"); setList(data); };
  useEffect(() => { load(); }, []);

  const downloadPdf = async (rx) => {
    try {
      const res = await api.get(`/prescriptions/${rx.id}/pdf`, { responseType: "blob" });
      const url = URL.createObjectURL(res.data); const a = document.createElement("a");
      a.href = url; a.download = `prescription-${rx.id}.pdf`; a.click(); URL.revokeObjectURL(url);
    } catch { toast.error("PDF failed"); }
  };

  const isDoctor = user?.role === "doctor";

  return (
    <AppLayout title="Prescriptions">
      <Toaster position="top-right" richColors />
      <div className="flex items-center justify-between mb-6">
        <div>
          <div className="text-xs font-bold uppercase tracking-widest text-primary">ePrescriptions</div>
          <h2 className="mt-1 text-3xl font-bold tracking-tight">Digital <span className="gradient-text">prescriptions</span></h2>
        </div>
        {isDoctor && <button onClick={() => setShow(true)} className="inline-flex h-10 items-center gap-2 px-5 rounded-xl gradient-brand text-white font-semibold text-sm shadow-glow" data-testid="rx-new-btn"><Pill className="size-4" /> New prescription</button>}
      </div>

      {list.length === 0 ? (
        <div className="glass-strong rounded-3xl p-12 text-center">
          <Pill className="size-10 mx-auto text-primary" />
          <div className="mt-3 text-xl font-semibold">No prescriptions yet</div>
          <div className="text-sm text-muted-foreground mt-1">{isDoctor ? "Issue a prescription for a patient." : "Your doctor's prescriptions will appear here."}</div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {list.map((r) => (
            <div key={r.id} className="glass-strong rounded-3xl p-5 hover-lift" data-testid={`rx-row-${r.id}`}>
              <div className="flex items-start justify-between gap-3">
                <div className="size-11 rounded-xl bg-primary/10 text-primary grid place-items-center"><Pill className="size-5" /></div>
                <span className={`text-[10px] font-bold uppercase tracking-widest px-2 py-1 rounded-full ${r.status === "active" ? "bg-emerald-glow/15 text-emerald-glow" : "bg-muted text-muted-foreground"}`}>{r.status}</span>
              </div>
              <div className="mt-4 font-semibold">{r.medications[0]?.name}{r.medications.length > 1 ? ` + ${r.medications.length - 1} more` : ""}</div>
              <div className="text-xs text-muted-foreground mt-1 flex items-center gap-1"><User className="size-3" />{isDoctor ? r.patient_name : r.doctor_name}</div>
              {r.diagnosis && <div className="mt-2 text-sm line-clamp-2">{r.diagnosis}</div>}
              <div className="mt-3 text-xs text-muted-foreground flex items-center gap-1"><Calendar className="size-3" />{new Date(r.created_at).toLocaleString()}</div>
              <div className="mt-4 flex gap-2">
                <button onClick={() => setSelected(r)} className="flex-1 h-9 rounded-xl bg-card border border-border text-xs font-semibold inline-flex items-center justify-center gap-1.5" data-testid={`rx-view-${r.id}`}><FileText className="size-3.5" /> View</button>
                <button onClick={() => downloadPdf(r)} className="flex-1 h-9 rounded-xl gradient-brand text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 shadow-glow" data-testid={`rx-pdf-${r.id}`}><Download className="size-3.5" /> PDF</button>
              </div>
            </div>
          ))}
        </div>
      )}

      {selected && <DetailModal rx={selected} onClose={() => setSelected(null)} onPdf={() => downloadPdf(selected)} />}
      {show && <NewRxModal onClose={() => setShow(false)} onSaved={() => { setShow(false); load(); }} />}
    </AppLayout>
  );
}

function DetailModal({ rx, onClose, onPdf }) {
  return (
    <div className="fixed inset-0 z-50 bg-foreground/30 backdrop-blur-sm grid place-items-center p-4 overflow-y-auto" onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()} className="bg-card rounded-3xl shadow-elevated w-full max-w-2xl my-8" data-testid="rx-detail-modal">
        <div className="p-6 gradient-brand text-white">
          <div className="text-[10px] font-bold uppercase tracking-widest text-white/80">ePrescription · {rx.id}</div>
          <h3 className="mt-1 text-2xl font-bold">{rx.medications[0]?.name}{rx.medications.length > 1 ? ` + ${rx.medications.length - 1} more` : ""}</h3>
          <div className="text-sm text-white/85 mt-1">Issued by {rx.doctor_name} for {rx.patient_name}</div>
        </div>
        <div className="p-6 space-y-4">
          {rx.diagnosis && <div><div className="text-[10px] font-bold uppercase tracking-widest text-primary">Diagnosis</div><div className="mt-1 text-sm">{rx.diagnosis}</div></div>}
          <div>
            <div className="text-[10px] font-bold uppercase tracking-widest text-primary mb-2">Medications</div>
            <div className="space-y-2">
              {rx.medications.map((m, i) => (
                <div key={i} className="rounded-2xl border border-border p-4 bg-card">
                  <div className="flex items-center gap-2"><Pill className="size-4 text-primary" /><div className="font-semibold">{m.name}</div></div>
                  <div className="mt-2 grid grid-cols-3 gap-3 text-sm">
                    <div><div className="text-[10px] uppercase font-bold text-muted-foreground">Dosage</div>{m.dosage}</div>
                    <div><div className="text-[10px] uppercase font-bold text-muted-foreground">Frequency</div>{m.frequency}</div>
                    <div><div className="text-[10px] uppercase font-bold text-muted-foreground">Duration</div>{m.duration || "—"}</div>
                  </div>
                  {m.instructions && <div className="mt-2 text-xs text-muted-foreground">{m.instructions}</div>}
                </div>
              ))}
            </div>
          </div>
          {rx.notes && <div><div className="text-[10px] font-bold uppercase tracking-widest text-primary">Doctor notes</div><div className="mt-1 text-sm">{rx.notes}</div></div>}
          <div className="flex justify-end gap-2 pt-2">
            <button onClick={onClose} className="px-4 h-10 rounded-xl bg-accent font-semibold text-sm">Close</button>
            <button onClick={onPdf} className="px-5 h-10 rounded-xl gradient-brand text-white font-semibold text-sm inline-flex items-center gap-2 shadow-glow"><Download className="size-4" /> Download PDF</button>
          </div>
        </div>
      </div>
    </div>
  );
}

function NewRxModal({ onClose, onSaved }) {
  const [patients, setPatients] = useState([]);
  const [form, setForm] = useState({ patient_user_id: "", diagnosis: "", notes: "", follow_up_in_days: 14 });
  const [meds, setMeds] = useState([{ name: "", dosage: "", frequency: "", duration: "", instructions: "" }]);
  const [busy, setBusy] = useState(false);

  useEffect(() => { api.get("/doctor/patients").then((r) => setPatients(r.data)).catch(() => {}); }, []);

  const submit = async (e) => {
    e.preventDefault();
    if (!form.patient_user_id) { toast.error("Select a patient"); return; }
    setBusy(true);
    try {
      await api.post("/prescriptions", { ...form, follow_up_in_days: parseInt(form.follow_up_in_days, 10) || null, medications: meds.filter((m) => m.name.trim()) });
      toast.success("Prescription issued");
      onSaved();
    } catch (e) { toast.error(e?.response?.data?.detail || "Failed"); }
    finally { setBusy(false); }
  };

  return (
    <div className="fixed inset-0 z-50 bg-foreground/30 backdrop-blur-sm grid place-items-center p-4 overflow-y-auto" onClick={onClose}>
      <form onClick={(e) => e.stopPropagation()} onSubmit={submit} className="bg-card rounded-3xl shadow-elevated p-6 w-full max-w-2xl my-8 space-y-3" data-testid="rx-new-modal">
        <div className="flex items-center justify-between">
          <div><div className="text-[10px] font-bold uppercase tracking-widest text-primary">New prescription</div><h3 className="mt-1 text-xl font-bold">Issue ePrescription</h3></div>
          <button type="button" onClick={onClose} className="size-8 rounded-lg hover:bg-accent"><X className="size-4 mx-auto" /></button>
        </div>
        <select required value={form.patient_user_id} onChange={(e) => setForm({ ...form, patient_user_id: e.target.value })} className={inp} data-testid="rx-patient">
          <option value="">Select patient…</option>
          {patients.map((p) => <option key={p.user_id} value={p.user_id}>{p.name} · {p.email}</option>)}
        </select>
        <input value={form.diagnosis} onChange={(e) => setForm({ ...form, diagnosis: e.target.value })} placeholder="Diagnosis / indication" className={inp} data-testid="rx-diagnosis" />
        <div className="space-y-2">
          <div className="text-xs font-semibold text-foreground/70 flex items-center justify-between">Medications <button type="button" onClick={() => setMeds([...meds, { name: "", dosage: "", frequency: "", duration: "", instructions: "" }])} className="text-primary font-semibold" data-testid="rx-add-med">+ Add</button></div>
          {meds.map((m, i) => (
            <div key={i} className="rounded-xl border border-border bg-white p-3 space-y-2">
              <div className="flex items-center gap-2">
                <input required value={m.name} onChange={(e) => setMeds(meds.map((x, j) => j === i ? { ...x, name: e.target.value } : x))} placeholder="Drug name" className={inp + " flex-1"} data-testid={`rx-med-name-${i}`} />
                {meds.length > 1 && <button type="button" onClick={() => setMeds(meds.filter((_, j) => j !== i))} className="size-9 rounded-lg bg-accent"><X className="size-4 mx-auto" /></button>}
              </div>
              <div className="grid grid-cols-3 gap-2">
                <input required value={m.dosage} onChange={(e) => setMeds(meds.map((x, j) => j === i ? { ...x, dosage: e.target.value } : x))} placeholder="Dosage (10mg)" className={inp} />
                <input required value={m.frequency} onChange={(e) => setMeds(meds.map((x, j) => j === i ? { ...x, frequency: e.target.value } : x))} placeholder="Frequency (twice daily)" className={inp} />
                <input value={m.duration} onChange={(e) => setMeds(meds.map((x, j) => j === i ? { ...x, duration: e.target.value } : x))} placeholder="Duration (7 days)" className={inp} />
              </div>
              <input value={m.instructions} onChange={(e) => setMeds(meds.map((x, j) => j === i ? { ...x, instructions: e.target.value } : x))} placeholder="Instructions (with food)" className={inp} />
            </div>
          ))}
        </div>
        <textarea value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} placeholder="Doctor notes (optional)" rows={2} className={inp + " min-h-[60px] py-2"} />
        <div className="grid grid-cols-2 gap-2">
          <input type="number" min={0} max={365} value={form.follow_up_in_days} onChange={(e) => setForm({ ...form, follow_up_in_days: e.target.value })} placeholder="Follow-up in days" className={inp} />
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <button type="button" onClick={onClose} className="px-4 h-10 rounded-xl bg-accent font-semibold text-sm">Cancel</button>
          <button type="submit" disabled={busy} className="px-5 h-10 rounded-xl gradient-brand text-white font-semibold text-sm inline-flex items-center gap-2 shadow-glow disabled:opacity-60" data-testid="rx-save-btn">{busy ? "Saving…" : <>Issue prescription</>}</button>
        </div>
      </form>
    </div>
  );
}

const inp = "w-full h-10 rounded-xl border border-border bg-white px-3 text-sm focus:outline-none focus:ring-2 focus:ring-primary";
