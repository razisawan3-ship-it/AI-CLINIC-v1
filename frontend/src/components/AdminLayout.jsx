import { useEffect, useState } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import {
  Users, Building2, Stethoscope, CreditCard, BarChart3, FileText, Siren,
  Server, Bell, ShieldCheck, Headphones, ScrollText, KeyRound,
  LayoutDashboard, Settings, Menu, X, LogOut, ChevronRight,
} from "lucide-react";
import { useAuth } from "@/lib/auth";
import { Logo, GlowOrbs } from "@/components/Brand";

export const ADMIN_NAV = [
  { to: "/admin", label: "Overview", icon: LayoutDashboard, end: true },
  { to: "/admin/users", label: "User Management", icon: Users },
  { to: "/admin/clinics", label: "Clinic Management", icon: Building2 },
  { to: "/admin/doctors", label: "Doctor Management", icon: Stethoscope },
  { to: "/admin/subscriptions", label: "Subscriptions", icon: CreditCard },
  { to: "/admin/payments", label: "Payments", icon: CreditCard },
  { to: "/admin/ai-usage", label: "AI Usage", icon: BarChart3 },
  { to: "/admin/reports", label: "Reports", icon: FileText },
  { to: "/admin/emergency", label: "Emergency Monitoring", icon: Siren },
  { to: "/admin/system", label: "System", icon: Server },
  { to: "/admin/notifications", label: "Notifications", icon: Bell },
  { to: "/admin/content", label: "Content", icon: ScrollText },
  { to: "/admin/support", label: "Support Tickets", icon: Headphones },
  { to: "/admin/audit", label: "Audit Logs", icon: ScrollText },
  { to: "/admin/security", label: "Security Center", icon: ShieldCheck },
  { to: "/admin/api", label: "API", icon: KeyRound },
  { to: "/admin/settings", label: "Settings", icon: Settings },
];

export default function AdminLayout({ children, title = "Admin Console", eyebrow = "Admin Console" }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);
  const initials = (user?.name || "AD").split(" ").map((s) => s[0]).slice(0, 2).join("").toUpperCase();

  return (
    <div className="relative min-h-screen flex">
      <GlowOrbs />
      <aside
        className={`fixed lg:sticky top-0 inset-y-0 left-0 z-40 w-72 shrink-0 transform transition-transform lg:transform-none ${
          mobileOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
        }`}
      >
        <div className="h-screen flex flex-col glass-strong lg:rounded-r-3xl border-r border-border/60">
          <div className="px-6 py-5 border-b border-border/50 flex items-center justify-between">
            <Logo to="/admin" />
            <span className="text-[10px] font-bold uppercase tracking-widest text-primary bg-primary/10 px-2 py-1 rounded-full" data-testid="admin-badge">Admin</span>
            <button
              className="lg:hidden p-2 rounded-lg hover:bg-accent"
              onClick={() => setMobileOpen(false)}
              aria-label="Close menu"
              data-testid="admin-sidebar-close"
            >
              <X className="size-4" />
            </button>
          </div>

          <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-0.5 scrollbar-thin">
            {ADMIN_NAV.map((it) => {
              const Icon = it.icon;
              return (
                <NavLink
                  key={it.to}
                  to={it.to}
                  end={it.end}
                  onClick={() => setMobileOpen(false)}
                  data-testid={`adminnav-${it.label.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`}
                  className={({ isActive }) =>
                    `group flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all ${
                      isActive ? "gradient-brand text-white shadow-glow" : "text-foreground/70 hover:bg-white/70 hover:text-foreground"
                    }`
                  }
                >
                  {({ isActive }) => (
                    <>
                      <Icon className={`size-4 shrink-0 ${isActive ? "text-white" : "text-primary"}`} />
                      <span className="truncate">{it.label}</span>
                      {isActive && <ChevronRight className="ml-auto size-4" />}
                    </>
                  )}
                </NavLink>
              );
            })}
          </nav>

          <div className="p-4 border-t border-border/50 space-y-2">
            <Link
              to="/dashboard"
              className="text-xs font-semibold text-primary inline-flex items-center gap-1"
              data-testid="admin-switch-patient"
            >
              ← Switch to user app
            </Link>
            <div className="glass rounded-2xl p-3 flex items-center gap-3">
              <div className="size-9 rounded-full gradient-brand grid place-items-center text-white text-sm font-semibold">{initials}</div>
              <div className="flex-1 min-w-0">
                <div className="text-sm font-semibold truncate" data-testid="admin-user-name">{user?.name || "Admin"}</div>
                <div className="text-[11px] text-muted-foreground capitalize truncate">{user?.role?.replaceAll("_", " ")}</div>
              </div>
              <button
                onClick={async () => { await logout(); navigate("/"); }}
                className="size-8 rounded-lg hover:bg-white text-muted-foreground"
                title="Sign out"
                data-testid="admin-logout-btn"
              >
                <LogOut className="size-4 mx-auto" />
              </button>
            </div>
          </div>
        </div>
      </aside>

      {mobileOpen && (
        <button
          aria-label="Close menu"
          className="fixed inset-0 z-30 bg-foreground/20 backdrop-blur-sm lg:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}

      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-20 glass-strong border-b border-border/60">
          <div className="flex items-center gap-3 px-4 lg:px-10 h-16">
            <button
              className="lg:hidden p-2 rounded-xl hover:bg-accent"
              onClick={() => setMobileOpen(true)}
              aria-label="Open menu"
              data-testid="admin-sidebar-open"
            >
              <Menu className="size-5" />
            </button>
            <div>
              <div className="text-xs font-bold uppercase tracking-widest text-primary">{eyebrow}</div>
              <h1 className="text-base lg:text-lg font-semibold" data-testid="admin-page-title">{title}</h1>
            </div>
            <div className="ml-auto flex items-center gap-2">
              <span className="hidden sm:inline-flex items-center gap-2 px-3 h-9 rounded-xl bg-emerald-glow/15 text-emerald-glow text-xs font-semibold">
                <span className="size-2 rounded-full bg-emerald-glow animate-pulse" /> All systems operational
              </span>
              <Link to="/admin" className="size-10 rounded-full gradient-brand grid place-items-center text-white font-semibold shadow-glow" data-testid="admin-avatar">{initials}</Link>
            </div>
          </div>
        </header>
        <main className="flex-1 px-4 lg:px-10 py-8 relative z-10 space-y-6">{children}</main>
      </div>
    </div>
  );
}
