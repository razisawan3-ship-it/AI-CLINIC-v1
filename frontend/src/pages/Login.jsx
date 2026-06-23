import { useState } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import { useAuth } from "@/lib/auth";
import { ArrowRight, Eye, EyeOff, Loader2, ShieldCheck } from "lucide-react";
import { toast, Toaster } from "sonner";

// REMINDER: DO NOT HARDCODE THE URL, OR ADD ANY FALLBACKS OR REDIRECT URLS, THIS BREAKS THE AUTH
export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const { state } = useLocation();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const user = await login(email, password);
      toast.success(`Welcome back, ${user.name.split(" ")[0]}`);
      navigate(state?.from || "/dashboard", { replace: true });
    } catch (err) {
      toast.error(err?.response?.data?.detail || "Sign-in failed");
    } finally {
      setBusy(false);
    }
  };

  const google = () => {
    const redirectUrl = window.location.origin + "/auth/callback";
    window.location.href = `https://auth.emergentagent.com/?redirect=${encodeURIComponent(redirectUrl)}`;
  };

  return (
    <div className="grain min-h-screen grid lg:grid-cols-2">
      <Toaster position="top-right" richColors />
      <div className="hidden lg:flex relative flex-col p-12 brand-gradient text-white overflow-hidden">
        <Link to="/" className="flex items-center gap-2.5" data-testid="login-brand-link">
          <div className="size-9 rounded-xl bg-white/15 grid place-items-center font-bold">AC</div>
          <span className="font-display font-semibold text-lg">AI Clinic</span>
        </Link>
        <div className="my-auto max-w-md">
          <div className="text-[11px] font-bold uppercase tracking-[0.25em] text-white/70 mb-4">For people who deserve calmer care</div>
          <h1 className="font-display text-4xl xl:text-5xl font-light leading-tight tracking-tight">"AI Clinic translated my blood panel into language I could finally understand."</h1>
          <p className="mt-6 text-white/70">— Marcus, premium member · New York</p>
        </div>
        <div className="flex items-center gap-2 text-xs text-white/60">
          <ShieldCheck className="size-4" /> HIPAA · SOC 2 · GDPR aligned
        </div>
      </div>
      <div className="grid place-items-center px-6 py-12 sm:px-12 bg-[hsl(var(--bg-default))]">
        <div className="w-full max-w-md">
          <div className="lg:hidden flex items-center gap-2.5 mb-8">
            <div className="size-9 rounded-xl brand-gradient grid place-items-center text-white font-bold">AC</div>
            <span className="font-display font-semibold text-lg">AI Clinic</span>
          </div>
          <div className="eyebrow">Welcome back</div>
          <h2 className="mt-2 font-display text-3xl sm:text-4xl font-light tracking-tight">Sign in to AI Clinic.</h2>
          <p className="mt-2 text-sm text-[hsl(var(--text-muted))]">Use the seeded admin or patient demo to explore.</p>

          <form onSubmit={submit} className="mt-8 space-y-4">
            <div>
              <label className="text-xs font-semibold text-[hsl(var(--text-secondary))]">Email</label>
              <input
                type="email" required value={email} onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="mt-1 w-full h-11 rounded-xl border border-[hsl(var(--border))] bg-white px-3.5 text-sm focus:outline-none focus:ring-2 focus:ring-[hsl(var(--brand))]"
                data-testid="login-email"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-[hsl(var(--text-secondary))]">Password</label>
              <div className="mt-1 relative">
                <input
                  type={show ? "text" : "password"} required value={password} onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full h-11 rounded-xl border border-[hsl(var(--border))] bg-white pl-3.5 pr-10 text-sm focus:outline-none focus:ring-2 focus:ring-[hsl(var(--brand))]"
                  data-testid="login-password"
                />
                <button type="button" onClick={() => setShow(!show)} className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 rounded-lg hover:bg-[hsl(var(--bg-alt))]" data-testid="login-show-pwd">
                  {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                </button>
              </div>
            </div>
            <button type="submit" disabled={busy} className="w-full h-11 rounded-xl brand-gradient text-white font-semibold inline-flex items-center justify-center gap-2 hover:scale-[1.01] transition disabled:opacity-60" data-testid="login-submit">
              {busy ? <Loader2 className="size-4 animate-spin" /> : <>Sign in <ArrowRight className="size-4" /></>}
            </button>
          </form>

          <div className="my-6 flex items-center gap-3 text-[10px] uppercase tracking-[0.25em] text-[hsl(var(--text-muted))] font-bold">
            <div className="flex-1 h-px bg-[hsl(var(--border))]" />or<div className="flex-1 h-px bg-[hsl(var(--border))]" />
          </div>

          <button onClick={google} className="w-full h-11 rounded-xl bg-white border border-[hsl(var(--border))] font-semibold inline-flex items-center justify-center gap-3 hover:bg-[hsl(var(--bg-alt))]" data-testid="login-google">
            <svg className="size-4" viewBox="0 0 48 48"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3c-1.6 4.7-6.1 8-11.3 8c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.1 7.9 3l5.7-5.7C34 6.1 29.3 4 24 4C12.9 4 4 12.9 4 24s8.9 20 20 20s20-8.9 20-20c0-1.2-.1-2.3-.4-3.5z"/><path fill="#FF3D00" d="m6.3 14.7l6.6 4.8C14.7 16 19 13 24 13c3.1 0 5.8 1.1 7.9 3l5.7-5.7C34 6.1 29.3 4 24 4C16.3 4 9.7 8.4 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 10-2 13.6-5.2l-6.3-5.2C29.2 35.2 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.3-2.3 4.3-4.3 5.7l6.3 5.2C41 35.7 44 30.3 44 24c0-1.2-.1-2.3-.4-3.5z"/></svg>
            Continue with Google
          </button>

          <p className="mt-6 text-sm text-[hsl(var(--text-muted))] text-center">
            No account? <Link to="/register" className="font-semibold text-[hsl(var(--brand))]" data-testid="login-register-link">Create one</Link>
          </p>

          <div className="mt-8 p-4 rounded-2xl bg-[hsl(var(--bg-alt))] text-xs text-[hsl(var(--text-secondary))]">
            <div className="font-semibold mb-1">Demo credentials</div>
            <div>Admin: <code>admin@clinic.com</code> / <code>password</code></div>
            <div>Patient: <code>patient@clinic.com</code> / <code>password</code></div>
          </div>
        </div>
      </div>
    </div>
  );
}
