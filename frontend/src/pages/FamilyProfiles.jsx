import { useEffect, useState } from "react";
import AppLayout from "@/components/AppLayout";
import { api } from "@/lib/api";
import { Plus, Trash2, Users } from "lucide-react";
import { toast, Toaster } from "sonner";

export default function FamilyProfiles() {
  const [family, setFamily] = useState([]);
  const [show, setShow] = useState(false);
  const [form, setForm] = useState({ name: "", relation: "", dob: "", gender: "female", blood_group: "", allergies: "", conditions: "", notes: "" });

  const load = async () => { const { data } = await api.get("/family"); setFamily(data); };
  useEffect(() => { load(); }, []);

  const submit = async (e) => {
    e.preventDefault();
    try {
      await api.post("/family", {
        ...form,
        allergies: form.allergies.split(",").map((s) => s.trim()).filter(Boolean),
        conditions: form.conditions.split(",").map((s) => s.trim()).filter(Boolean),
      });
      setShow(false); setForm({ name: "", relation: "", dob: "", gender: "female", blood_group: "", allergies: "", conditions: "", notes: "" });
      load(); toast.success("Family member added");
    } catch { toast.error("Failed"); }
  };

  const remove = async (id) => { try { await api.delete(`/family/${id}`); load(); } catch {} };

  return (
    <AppLayout title="Family Profiles">
      <Toaster position="top-right" richColors />
      <div className="flex items-center justify-between mb-6">
        <div>
          <div className="eyebrow">Care for everyone</div>
          <h2 className="font-display text-3xl font-light tracking-tight mt-1">Family health, in one place</h2>
        </div>
        <button onClick={() => setShow(true)} className="inline-flex h-10 items-center gap-2 px-5 rounded-xl brand-gradient text-white font-semibold text-sm" data-testid="family-add-btn">
          <Plus className="size-4" /> Add member
        </button>
      </div>

      {family.length === 0 ? (
        <div className="glass-strong rounded-3xl p-12 text-center">
          <Users className="size-10 mx-auto text-[hsl(var(--brand))]" />
          <div className="font-display text-xl mt-3">No family profiles yet</div>
          <div className="text-sm text-[hsl(var(--text-muted))]">Add the people you care for to track their health alongside yours.</div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {family.map((m) => (
            <div key={m.id} className="glass-strong rounded-3xl p-6 hover-lift">
              <div className="flex items-start gap-3">
                <div className="size-12 rounded-full brand-gradient grid place-items-center text-white font-semibold text-lg">{m.name[0]}</div>
                <div className="flex-1 min-w-0">
                  <div className="font-display font-medium text-lg truncate">{m.name}</div>
                  <div className="text-sm text-[hsl(var(--text-muted))]">{m.relation}</div>
                </div>
                <button onClick={() => remove(m.id)} className="p-2 rounded-lg hover:bg-[hsl(var(--bg-alt))] text-[hsl(var(--text-muted))]" data-testid={`family-delete-${m.id}`}><Trash2 className="size-4" /></button>
              </div>
              <div className="mt-4 grid grid-cols-2 gap-2 text-xs">
                {m.dob && <div className="rounded-lg bg-[hsl(var(--bg-alt))] p-2"><div className="font-bold uppercase tracking-[0.18em] text-[hsl(var(--text-muted))]">DOB</div><div className="mt-0.5">{m.dob}</div></div>}
                {m.blood_group && <div className="rounded-lg bg-[hsl(var(--bg-alt))] p-2"><div className="font-bold uppercase tracking-[0.18em] text-[hsl(var(--text-muted))]">Blood</div><div className="mt-0.5">{m.blood_group}</div></div>}
              </div>
              {m.allergies?.length > 0 && <div className="mt-3 text-xs"><span className="font-bold uppercase tracking-[0.18em] text-[hsl(var(--terracotta))]">Allergies</span> · {m.allergies.join(", ")}</div>}
              {m.conditions?.length > 0 && <div className="mt-1 text-xs"><span className="font-bold uppercase tracking-[0.18em] text-[hsl(var(--brand))]">Conditions</span> · {m.conditions.join(", ")}</div>}
            </div>
          ))}
        </div>
      )}

      {show && (
        <div className="fixed inset-0 z-50 bg-black/40 grid place-items-center p-4" onClick={() => setShow(false)}>
          <form onClick={(e) => e.stopPropagation()} onSubmit={submit} className="bg-white rounded-3xl p-7 w-full max-w-md space-y-3">
            <div className="eyebrow">New family member</div>
            <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Name" className={inputCls} data-testid="family-name" />
            <input required value={form.relation} onChange={(e) => setForm({ ...form, relation: e.target.value })} placeholder="Relationship (e.g. Spouse, Daughter)" className={inputCls} data-testid="family-relation" />
            <div className="grid grid-cols-2 gap-2">
              <input type="date" value={form.dob} onChange={(e) => setForm({ ...form, dob: e.target.value })} className={inputCls} />
              <select value={form.gender} onChange={(e) => setForm({ ...form, gender: e.target.value })} className={inputCls}>
                <option value="female">Female</option><option value="male">Male</option><option value="other">Other</option>
              </select>
            </div>
            <input value={form.blood_group} onChange={(e) => setForm({ ...form, blood_group: e.target.value })} placeholder="Blood group (optional)" className={inputCls} />
            <input value={form.allergies} onChange={(e) => setForm({ ...form, allergies: e.target.value })} placeholder="Allergies, comma-separated" className={inputCls} />
            <input value={form.conditions} onChange={(e) => setForm({ ...form, conditions: e.target.value })} placeholder="Conditions, comma-separated" className={inputCls} />
            <textarea value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} placeholder="Notes" rows={2} className={inputCls + " min-h-[60px] py-2"} />
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShow(false)} className="px-4 h-10 rounded-xl bg-[hsl(var(--bg-alt))] font-semibold text-sm">Cancel</button>
              <button type="submit" className="px-5 h-10 rounded-xl brand-gradient text-white font-semibold text-sm" data-testid="family-save">Save</button>
            </div>
          </form>
        </div>
      )}
    </AppLayout>
  );
}

const inputCls = "w-full h-10 rounded-xl border border-[hsl(var(--border))] bg-white px-3 text-sm focus:outline-none focus:ring-2 focus:ring-[hsl(var(--brand))]";
