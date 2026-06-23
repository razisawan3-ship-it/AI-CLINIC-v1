import { useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";

// REMINDER: DO NOT HARDCODE THE URL, OR ADD ANY FALLBACKS OR REDIRECT URLS, THIS BREAKS THE AUTH
export default function AuthCallback() {
  const navigate = useNavigate();
  const { setUser } = useAuth();
  const processed = useRef(false);

  useEffect(() => {
    if (processed.current) return;
    processed.current = true;
    (async () => {
      const hash = window.location.hash || "";
      const m = hash.match(/session_id=([^&]+)/);
      if (!m) {
        navigate("/login", { replace: true });
        return;
      }
      const session_id = decodeURIComponent(m[1]);
      try {
        const { data } = await api.post("/auth/google/session", { session_id });
        if (data.session_token) localStorage.setItem("ac_token", data.session_token);
        setUser(data.user);
        window.history.replaceState({}, "", "/dashboard");
        navigate("/dashboard", { replace: true, state: { user: data.user } });
      } catch (e) {
        navigate("/login?error=oauth_failed", { replace: true });
      }
    })();
  }, [navigate, setUser]);

  return (
    <div className="min-h-screen grid place-items-center bg-[hsl(var(--bg-default))]">
      <div className="text-center">
        <div className="mx-auto size-12 rounded-2xl brand-gradient grid place-items-center text-white text-xl font-bold mb-4">AC</div>
        <p className="text-sm text-[hsl(var(--text-muted))]">Completing sign-in…</p>
      </div>
    </div>
  );
}
