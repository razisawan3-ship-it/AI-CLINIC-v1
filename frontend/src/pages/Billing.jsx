import { useEffect, useState, useCallback } from "react";
import { useSearchParams } from "react-router-dom";
import AppLayout from "@/components/AppLayout";
import { api } from "@/lib/api";
import { CreditCard, Check, Loader2, Sparkle, AlertTriangle, TrendingUp, ArrowRight } from "lucide-react";
import { toast, Toaster } from "sonner";

const KIND_LABELS = { symptom_check: "Symptom checks", report: "Reports analyzed", image: "Images analyzed", voice: "Voice analyses", assessment: "Full assessments" };

export default function Billing() {
  const [plans, setPlans] = useState([]);
  const [me, setMe] = useState(null);
  const [params] = useSearchParams();
  const sessionId = params.get("session_id");
  const cancelled = params.get("cancelled");
  const [polling, setPolling] = useState(false);

  const load = useCallback(async () => {
    api.get("/billing/plans").then((r) => setPlans(r.data));
    api.get("/billing/me").then((r) => setMe(r.data));
  }, []);
  useEffect(() => { load(); }, [load]);

  // Poll status when returning from Stripe
  useEffect(() => {
    if (!sessionId) return;
    let attempts = 0; let cancel = false;
    setPolling(true);
    const tick = async () => {
      if (cancel) return;
      attempts += 1;
      try {
        const { data } = await api.get(`/billing/status/${sessionId}`);
        if (data.payment_status === "paid") {
          toast.success(`You're now on ${data.plan}!`);
          setPolling(false); load(); return;
        }
        if (data.status === "expired") {
          toast.error("Checkout expired");
          setPolling(false); return;
        }
        if (attempts >= 10) { setPolling(false); toast.message("Still processing — refresh in a few seconds."); return; }
        setTimeout(tick, 2000);
      } catch { if (attempts >= 5) setPolling(false); else setTimeout(tick, 2000); }
    };
    tick();
    return () => { cancel = true; };
  }, [sessionId, load]);

  const checkout = async (pkg) => {
    try {
      const { data } = await api.post("/billing/checkout", { package_id: pkg.id, origin_url: window.location.origin });
      window.location.href = data.url;
    } catch (e) { toast.error(e?.response?.data?.detail || "Could not start checkout"); }
  };

  return (
    <AppLayout title="Billing">
      <Toaster position="top-right" richColors />
      <div className="mb-6">
        <div className="text-xs font-bold uppercase tracking-widest text-primary">Plans & usage</div>
        <h2 className="mt-1 text-3xl font-bold tracking-tight">Your <span className="gradient-text">AI Clinic</span> plan</h2>
      </div>

      {cancelled && (
        <div className="mb-6 rounded-2xl bg-warning/10 border border-warning/30 p-4 text-sm flex items-center gap-2"><AlertTriangle className="size-4 text-warning" /> Checkout was cancelled. No charges were made.</div>
      )}
      {polling && (
        <div className="mb-6 rounded-2xl glass-strong p-4 text-sm flex items-center gap-2"><Loader2 className="size-4 animate-spin text-primary" /> Confirming payment…</div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-6">
        <div className="glass-strong rounded-3xl p-6 lg:col-span-2">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-semibold">Current plan</h3>
            <span className="text-[10px] font-bold uppercase tracking-widest px-3 py-1 rounded-full bg-primary/10 text-primary">{me?.plan || "free"}</span>
          </div>
          {me?.paid_until && <div className="text-xs text-muted-foreground mb-4">Paid until {new Date(me.paid_until).toLocaleDateString()}</div>}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {Object.entries(me?.limits || {}).map(([k, limit]) => {
              const used = me?.usage_30d?.[k] || 0;
              const pct = limit ? Math.min(100, (used / limit) * 100) : 0;
              return (
                <div key={k} className="rounded-2xl bg-card border border-border p-4">
                  <div className="text-[10px] uppercase font-bold tracking-widest text-muted-foreground">{KIND_LABELS[k]}</div>
                  <div className="mt-1 font-bold text-lg">{used} <span className="text-sm text-muted-foreground font-normal">/ {limit ?? "∞"}</span></div>
                  {limit && (
                    <div className="mt-2 h-1.5 rounded-full bg-border overflow-hidden">
                      <div className={`h-full ${pct >= 80 ? "bg-warning" : "bg-primary"}`} style={{ width: `${pct}%` }} />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
        <div className="rounded-3xl p-6 gradient-brand text-white shadow-glow">
          <div className="text-[10px] font-bold uppercase tracking-widest text-white/80">Test mode</div>
          <h3 className="mt-1 text-xl font-bold">Stripe Checkout</h3>
          <p className="text-sm text-white/85 mt-2">All transactions are in Stripe test mode. Use card 4242 4242 4242 4242, any future expiry, any CVC.</p>
          <div className="mt-4 flex items-center gap-2 text-xs text-white/80"><Sparkle className="size-4" /> Plans renew monthly · cancel anytime</div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {plans.map((p) => {
          const current = me?.plan === p.plan;
          return (
            <div key={p.id} className={`rounded-3xl p-6 flex flex-col ${current ? "gradient-brand text-white shadow-glow ring-glow" : "glass"}`} data-testid={`billing-plan-${p.id}`}>
              <div className={`text-xs font-bold uppercase tracking-widest ${current ? "text-white/80" : "text-primary"}`}>{p.name}</div>
              <div className="mt-3 flex items-baseline gap-1">
                <span className="text-4xl font-bold">${p.amount.toFixed(0)}</span>
                <span className={`text-sm ${current ? "text-white/70" : "text-muted-foreground"}`}>/mo</span>
              </div>
              <div className={`text-xs mt-1 ${current ? "text-white/80" : "text-muted-foreground"} capitalize`}>{p.role_scope} plan</div>
              <ul className="mt-5 space-y-2 text-sm flex-1">
                {(p.plan === "premium" ? ["Unlimited AI assessments", "Unlimited reports/images/voice", "Priority telemedicine"] :
                  p.plan === "family" ? ["Everything in Premium", "Up to 6 family profiles", "Shared records"] :
                  p.plan === "pro" ? ["Unlimited consultations", "Issue unlimited prescriptions", "Clinical analytics"] :
                  p.plan === "clinic" ? ["Up to 25 staff seats", "Clinic queue & analytics", "Shared patient view"] :
                  []).map((f) => <li key={f} className="flex items-start gap-2"><Check className={`size-4 mt-0.5 ${current ? "text-white" : "text-emerald-glow"}`} />{f}</li>)}
              </ul>
              {current ? (
                <div className="mt-6 h-11 rounded-xl bg-white text-primary font-semibold text-sm inline-flex items-center justify-center gap-1.5"><Check className="size-4" /> Active</div>
              ) : (
                <button onClick={() => checkout(p)} className="mt-6 h-11 rounded-xl gradient-brand text-white font-semibold text-sm inline-flex items-center justify-center gap-2 shadow-glow" data-testid={`billing-upgrade-${p.id}`}>
                  <CreditCard className="size-4" /> Upgrade <ArrowRight className="size-3" />
                </button>
              )}
            </div>
          );
        })}
      </div>
    </AppLayout>
  );
}
