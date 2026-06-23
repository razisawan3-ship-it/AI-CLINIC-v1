import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "@/lib/auth";
import { ArrowRight, Loader2 } from "lucide-react";
import { toast, Toaster } from "sonner";

export default function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: "", email: "", password: "", role: "patient" });
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await register(form);
      toast.success("Account created");
      navigate("/dashboard");
    } catch (err) {
      toast.error(err?.response?.data?.detail || "Registration failed");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="grain min-h-screen grid lg:grid-cols-2">
      <Toaster position="top-right" richColors />
      <div className="hidden lg:flex relative flex-col p-12 brand-gradient text-white">
        <Link to="/" className="flex items-center gap-2.5">
          <div className="size-9 rounded-xl bg-white/15 grid place-items-center font-bold">AC</div>
          <span className="font-display font-semibold text-lg">AI Clinic</span>
        </Link>
        <div className="my-auto max-w-md">
          <div className="text-[11px] font-bold uppercase tracking-[0.25em] text-white/70 mb-4">Join 2.4M people taking control</div>
          <h1 className="font-display text-4xl xl:text-5xl font-light leading-tight tracking-tight">Calm, careful, capable healthcare AI — built for your whole family.</h1>
        </div>
      </div>
      <div className="grid place-items-center px-6 py-12 sm:px-12">
        <div className="w-full max-w-md">
          <div className="lg:hidden flex items-center gap-2.5 mb-8">
            <div className="size-9 rounded-xl brand-gradient grid place-items-center text-white font-bold">AC</div>
            <span className="font-display font-semibold text-lg">AI Clinic</span>
          </div>
          <div className="eyebrow">Create account</div>
          <h2 className="mt-2 font-display text-3xl sm:text-4xl font-light tracking-tight">Start in 30 seconds.</h2>

          <form onSubmit={submit} className="mt-8 space-y-4">
            <div>
              <label className="text-xs font-semibold text-[hsl(var(--text-secondary))]">Full name</label>
              <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="mt-1 w-full h-11 rounded-xl border border-[hsl(var(--border))] bg-white px-3.5 text-sm focus:outline-none focus:ring-2 focus:ring-[hsl(var(--brand))]"
                data-testid="register-name" />
            </div>
            <div>
              <label className="text-xs font-semibold text-[hsl(var(--text-secondary))]">Email</label>
              <input type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="mt-1 w-full h-11 rounded-xl border border-[hsl(var(--border))] bg-white px-3.5 text-sm focus:outline-none focus:ring-2 focus:ring-[hsl(var(--brand))]"
                data-testid="register-email" />
            </div>
            <div>
              <label className="text-xs font-semibold text-[hsl(var(--text-secondary))]">Password</label>
              <input type="password" required minLength={6} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })}
                className="mt-1 w-full h-11 rounded-xl border border-[hsl(var(--border))] bg-white px-3.5 text-sm focus:outline-none focus:ring-2 focus:ring-[hsl(var(--brand))]"
                data-testid="register-password" />
              <div className="mt-1 text-[11px] text-[hsl(var(--text-muted))]">Min 6 chars</div>
            </div>
            <div>
              <label className="text-xs font-semibold text-[hsl(var(--text-secondary))]">I am a</label>
              <select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}
                className="mt-1 w-full h-11 rounded-xl border border-[hsl(var(--border))] bg-white px-3 text-sm focus:outline-none focus:ring-2 focus:ring-[hsl(var(--brand))]"
                data-testid="register-role">
                <option value="patient">Patient</option>
                <option value="doctor">Doctor</option>
                <option value="clinic">Clinic operator</option>
                <option value="family_member">Family member</option>
              </select>
            </div>
            <button type="submit" disabled={busy} className="w-full h-11 rounded-xl brand-gradient text-white font-semibold inline-flex items-center justify-center gap-2 hover:scale-[1.01] transition disabled:opacity-60" data-testid="register-submit">
              {busy ? <Loader2 className="size-4 animate-spin" /> : <>Create account <ArrowRight className="size-4" /></>}
            </button>
          </form>
          <p className="mt-6 text-sm text-[hsl(var(--text-muted))] text-center">
            Already have an account? <Link to="/login" className="font-semibold text-[hsl(var(--brand))]" data-testid="register-login-link">Sign in</Link>
          </p>
        </div>
      </div>
    </div>
  );
}
