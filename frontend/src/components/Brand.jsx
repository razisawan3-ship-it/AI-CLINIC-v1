import { Link } from "react-router-dom";
import { Activity } from "lucide-react";

export function Logo({ className = "", to = "/" }) {
  return (
    <Link to={to} className={`flex items-center gap-2 ${className}`} data-testid="brand-logo">
      <div className="relative size-8 rounded-xl gradient-brand grid place-items-center shadow-glow">
        <Activity className="size-4 text-white" strokeWidth={2.5} />
        <div className="absolute inset-0 rounded-xl bg-cyan-glow/40 blur-md -z-10 animate-pulse-glow" />
      </div>
      <span className="font-bold tracking-tight text-lg">
        AI<span className="text-primary">Clinic</span>
      </span>
    </Link>
  );
}

export function Particles({ count = 18 }) {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
      {Array.from({ length: count }).map((_, i) => {
        const size = 4 + (i % 5) * 3;
        const left = (i * 37) % 100;
        const top = (i * 53) % 100;
        const delay = (i % 7) * 0.6;
        const duration = 8 + (i % 5) * 2;
        const palette = ["bg-primary/30", "bg-cyan-glow/40", "bg-emerald-glow/40"][i % 3];
        return (
          <span
            key={i}
            className={`absolute rounded-full ${palette} blur-[2px] animate-float`}
            style={{
              width: size,
              height: size,
              left: `${left}%`,
              top: `${top}%`,
              animationDelay: `${delay}s`,
              animationDuration: `${duration}s`,
            }}
          />
        );
      })}
    </div>
  );
}

export function GlowOrbs() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden -z-10">
      <div className="absolute -top-32 -left-32 size-[480px] rounded-full bg-primary/20 blur-[120px] animate-drift" />
      <div className="absolute top-1/3 -right-40 size-[520px] rounded-full bg-emerald-glow/20 blur-[140px] animate-drift" style={{ animationDelay: "-4s" }} />
      <div className="absolute bottom-0 left-1/3 size-[420px] rounded-full bg-cyan-glow/25 blur-[120px] animate-drift" style={{ animationDelay: "-8s" }} />
    </div>
  );
}
