import { useEffect, useState } from "react";
import AppLayout from "@/components/AppLayout";
import { api } from "@/lib/api";
import { Bell, CheckCheck, AlertTriangle, Sparkle, Calendar } from "lucide-react";

const ICONS = { emergency: AlertTriangle, info: Sparkle, appointment: Calendar };

export default function Notifications() {
  const [list, setList] = useState([]);
  const load = async () => { const { data } = await api.get("/notifications"); setList(data); };
  useEffect(() => { load(); }, []);

  const markAll = async () => { await api.post("/notifications/read-all"); load(); };
  const markOne = async (id) => { await api.post(`/notifications/${id}/read`); load(); };

  return (
    <AppLayout title="Notifications">
      <div className="flex items-center justify-between mb-6">
        <div>
          <div className="eyebrow">Inbox</div>
          <h2 className="font-display text-3xl font-light tracking-tight mt-1">Notifications</h2>
        </div>
        <button onClick={markAll} className="inline-flex h-10 items-center gap-2 px-4 rounded-xl bg-[hsl(var(--bg-alt))] font-semibold text-sm" data-testid="notif-mark-all"><CheckCheck className="size-4" /> Mark all read</button>
      </div>
      {list.length === 0 ? (
        <div className="glass-strong rounded-3xl p-12 text-center"><Bell className="size-10 mx-auto text-[hsl(var(--brand))]" /><div className="font-display text-xl mt-3">All clear.</div><div className="text-sm text-[hsl(var(--text-muted))]">We'll let you know when something needs your attention.</div></div>
      ) : (
        <div className="space-y-2">
          {list.map((n) => {
            const Icon = ICONS[n.kind] || Sparkle;
            const tone = n.kind === "emergency" ? "crimson" : n.kind === "appointment" ? "ochre" : "brand";
            return (
              <button key={n.id} onClick={() => markOne(n.id)} className={`w-full text-left flex items-start gap-3 p-4 rounded-2xl border ${n.read ? "bg-white border-[hsl(var(--border))]" : "bg-white border-[hsl(var(--terracotta)/0.4)] shadow-sm"}`} data-testid={`notif-${n.id}`}>
                <div className={`size-10 rounded-xl bg-[hsl(var(--${tone})/0.12)] text-[hsl(var(--${tone}))] grid place-items-center`}><Icon className="size-5" /></div>
                <div className="flex-1 min-w-0">
                  <div className="font-semibold">{n.title}</div>
                  <div className="text-sm text-[hsl(var(--text-secondary))]">{n.body}</div>
                  <div className="text-xs text-[hsl(var(--text-muted))] mt-1">{new Date(n.created_at).toLocaleString()}</div>
                </div>
                {!n.read && <span className="size-2 rounded-full bg-[hsl(var(--terracotta))] mt-2" />}
              </button>
            );
          })}
        </div>
      )}
    </AppLayout>
  );
}
