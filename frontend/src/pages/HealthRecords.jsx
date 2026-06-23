import { useEffect, useState } from "react";
import AppLayout from "@/components/AppLayout";
import { api } from "@/lib/api";
import { Plus, Trash2, Activity, FileText, Image as ImageIcon, Pill, Stethoscope, Syringe } from "lucide-react";
import { toast, Toaster } from "sonner";

const CATEGORIES = [
  { v: "lab", l: "Lab", icon: FileText },
  { v: "imaging", l: "Imaging", icon: ImageIcon },
  { v: "consultation", l: "Consultation", icon: Stethoscope },
  { v: "vitals", l: "Vitals", icon: Activity },
  { v: "prescription", l: "Prescription", icon: Pill },
  { v: "vaccination", l: "Vaccination", icon: Syringe },
];

export default function HealthRecords() {
  const [records, setRecords] = useState([]);
  const [filter, setFilter] = useState("all");
  const [showAdd, setShowAdd] = useState(false);
  const [form, setForm] = useState({ title: "", category: "lab", summary: "", date: new Date().toISOString().slice(0, 10), tags: "" });

  const load = async () => {
    const params = filter === "all" ? {} : { category: filter };
    const { data } = await api.get("/records", { params });
    setRecords(data);
  };
  useEffect(() => { load(); }, [filter]);

  const create = async (e) => {
    e.preventDefault();
    try {
      await api.post("/records", {
        ...form,
        date: new Date(form.date).toISOString(),
        tags: form.tags.split(",").map((s) => s.trim()).filter(Boolean),
      });
      setShowAdd(false); setForm({ title: "", category: "lab", summary: "", date: new Date().toISOString().slice(0, 10), tags: "" });
      load(); toast.success("Record added");
    } catch { toast.error("Failed to add"); }
  };
  const remove = async (id) => {
    try { await api.delete(`/records/${id}`); load(); toast.success("Deleted"); } catch { toast.error("Failed"); }
  };

  return (
    <AppLayout title="Health Records">
      <Toaster position="top-right" richColors />
      <div className="flex flex-wrap items-center gap-3 mb-6">
        <button onClick={() => setFilter("all")} className={pillCls(filter === "all")} data-testid="records-filter-all">All</button>
        {CATEGORIES.map((c) => (
          <button key={c.v} onClick={() => setFilter(c.v)} className={pillCls(filter === c.v)} data-testid={`records-filter-${c.v}`}>{c.l}</button>
        ))}
        <button onClick={() => setShowAdd(true)} className="ml-auto inline-flex h-9 items-center gap-2 px-4 rounded-xl brand-gradient text-white font-semibold text-sm" data-testid="records-add-btn">
          <Plus className="size-4" /> Add record
        </button>
      </div>

      {records.length === 0 ? (
        <div className="glass-strong rounded-3xl p-12 text-center">
          <div className="font-display text-xl">No records yet</div>
          <div className="text-sm text-[hsl(var(--text-muted))] mt-1">Upload reports, run assessments, or add records manually.</div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {records.map((r) => {
            const Icon = (CATEGORIES.find((c) => c.v === r.category) || { icon: FileText }).icon;
            return (
              <div key={r.id} className="glass-strong rounded-3xl p-6 hover-lift">
                <div className="flex items-start justify-between">
                  <div className="size-11 rounded-xl bg-[hsl(var(--bg-alt))] grid place-items-center"><Icon className="size-5 text-[hsl(var(--brand))]" /></div>
                  <button onClick={() => remove(r.id)} className="p-2 rounded-lg hover:bg-[hsl(var(--bg-alt))] text-[hsl(var(--text-muted))]" data-testid={`records-delete-${r.id}`}>
                    <Trash2 className="size-4" />
                  </button>
                </div>
                <h3 className="mt-4 font-display font-medium text-lg leading-snug">{r.title}</h3>
                <div className="text-xs text-[hsl(var(--text-muted))] mt-1">{new Date(r.date).toLocaleDateString()} · {r.category}</div>
                {r.summary && <p className="mt-3 text-sm text-[hsl(var(--text-secondary))] line-clamp-3">{r.summary}</p>}
                {r.tags?.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {r.tags.slice(0, 4).map((t) => <span key={t} className="text-[10px] font-bold uppercase tracking-[0.18em] px-2 py-1 rounded-full bg-[hsl(var(--bg-alt))] text-[hsl(var(--brand))]">{t}</span>)}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {showAdd && (
        <div className="fixed inset-0 z-50 bg-black/40 grid place-items-center p-4" onClick={() => setShowAdd(false)}>
          <form onClick={(e) => e.stopPropagation()} onSubmit={create} className="bg-white rounded-3xl p-7 w-full max-w-md space-y-3">
            <div className="eyebrow">New record</div>
            <h3 className="font-display text-xl font-medium">Add to health timeline</h3>
            <input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="Title" className={inputCls} data-testid="record-title" />
            <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className={inputCls} data-testid="record-category">
              {CATEGORIES.map((c) => <option key={c.v} value={c.v}>{c.l}</option>)}
            </select>
            <input type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} className={inputCls} />
            <textarea value={form.summary} onChange={(e) => setForm({ ...form, summary: e.target.value })} placeholder="Summary" rows={3} className={inputCls + " min-h-[80px] py-2"} />
            <input value={form.tags} onChange={(e) => setForm({ ...form, tags: e.target.value })} placeholder="Tags, comma-separated" className={inputCls} />
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowAdd(false)} className="px-4 h-10 rounded-xl bg-[hsl(var(--bg-alt))] font-semibold text-sm">Cancel</button>
              <button type="submit" className="px-5 h-10 rounded-xl brand-gradient text-white font-semibold text-sm" data-testid="record-save">Save</button>
            </div>
          </form>
        </div>
      )}
    </AppLayout>
  );
}

const pillCls = (a) => `h-9 px-4 rounded-full text-sm font-semibold border ${a ? "brand-gradient text-white border-transparent" : "bg-white border-[hsl(var(--border))]"}`;
const inputCls = "w-full h-10 rounded-xl border border-[hsl(var(--border))] bg-white px-3 text-sm focus:outline-none focus:ring-2 focus:ring-[hsl(var(--brand))]";
