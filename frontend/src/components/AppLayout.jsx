import { Link, NavLink, useNavigate } from "react-router-dom";
import {
  LayoutDashboard, Brain, Stethoscope, FileText, ImageIcon, Mic, HeartPulse,
  Users, Calendar, MapPin, Siren, Bell, Settings, LogOut, ShieldCheck, Menu, X
} from "lucide-react";
import { useState, useEffect } from "react";
import { useAuth } from "@/lib/auth";
import { api } from "@/lib/api";

const PATIENT_NAV = [
  { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { to: "/assessment", label: "AI Assessment", icon: Brain },
  { to: "/symptom-checker", label: "Symptom Checker", icon: Stethoscope },
  { to: "/report-analyzer", label: "Report Analyzer", icon: FileText },
  { to: "/image-analyzer", label: "Image Analyzer", icon: ImageIcon },
  { to: "/voice-analyzer", label: "Voice Analyzer", icon: Mic },
  { to: "/records", label: "Health Records", icon: HeartPulse },
  { to: "/family", label: "Family Profiles", icon: Users },
  { to: "/doctors", label: "Doctor Finder", icon: MapPin },
  { to: "/appointments", label: "Appointments", icon: Calendar },
  { to: "/emergency", label: "Emergency", icon: Siren },
  { to: "/notifications", label: "Notifications", icon: Bell },
];

export default function AppLayout({ children, title = "Dashboard" }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [unread, setUnread] = useState(0);

  useEffect(() => {
    let active = true;
    const tick = async () => {
      try {
        const { data } = await api.get("/notifications");
        if (active) setUnread(data.filter((n) => !n.read).length);
      } catch {}
    };
    tick();
    const i = setInterval(tick, 30000);
    return () => { active = false; clearInterval(i); };
  }, []);

  const initials = (user?.name || user?.email || "AC").split(" ").map((s) => s[0]).slice(0, 2).join("").toUpperCase();
  const isAdmin = user && (user.role === "super_admin" || user.role === "admin");

  return (
    <div className="grain min-h-screen flex bg-[hsl(var(--bg-default))]">
      {/* Sidebar */}
      <aside
        className={`fixed lg:sticky top-0 inset-y-0 left-0 z-40 w-72 shrink-0 transform transition-transform lg:transform-none ${
          mobileOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
        }`}
      >
        <div className="h-screen flex flex-col glass-strong lg:rounded-r-[28px] border-r border-[hsl(var(--border))]">
          <div className="px-6 py-5 flex items-center justify-between border-b border-[hsl(var(--border))]">
            <Link to="/dashboard" className="flex items-center gap-2.5" data-testid="brand-link">
              <div className="size-9 rounded-xl brand-gradient grid place-items-center text-white font-bold">AC</div>
              <div>
                <div className="font-display font-semibold text-[15px] leading-none">AI Clinic</div>
                <div className="text-[10px] uppercase tracking-[0.25em] text-[hsl(var(--terracotta))] mt-1">Healthcare ecosystem</div>
              </div>
            </Link>
            <button
              className="lg:hidden p-2 rounded-lg hover:bg-[hsl(var(--bg-alt))]"
              onClick={() => setMobileOpen(false)}
              aria-label="Close menu"
              data-testid="sidebar-close-btn"
            >
              <X className="size-4" />
            </button>
          </div>

          <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-0.5 scrollbar-thin">
            {PATIENT_NAV.map((it) => {
              const Icon = it.icon;
              return (
                <NavLink
                  key={it.to}
                  to={it.to}
                  onClick={() => setMobileOpen(false)}
                  data-testid={`nav-${it.to.replace("/", "")}`}
                  className={({ isActive }) =>
                    `flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all ${
                      isActive
                        ? "brand-gradient text-white shadow-md"
                        : "text-[hsl(var(--text-secondary))] hover:bg-[hsl(var(--bg-alt))]"
                    }`
                  }
                >
                  {({ isActive }) => (
                    <>
                      <Icon className={`size-4 shrink-0 ${isActive ? "text-white" : "text-[hsl(var(--brand))]"}`} />
                      <span className="truncate">{it.label}</span>
                      {it.label === "Notifications" && unread > 0 && (
                        <span className="ml-auto text-[10px] font-bold bg-[hsl(var(--terracotta))] text-white rounded-full px-2 py-0.5">
                          {unread}
                        </span>
                      )}
                    </>
                  )}
                </NavLink>
              );
            })}
            {isAdmin && (
              <NavLink
                to="/admin"
                data-testid="nav-admin"
                className={({ isActive }) =>
                  `mt-3 flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all border border-dashed ${
                    isActive
                      ? "brand-gradient text-white border-transparent shadow-md"
                      : "border-[hsl(var(--border))] text-[hsl(var(--text-secondary))] hover:bg-[hsl(var(--bg-alt))]"
                  }`
                }
              >
                <ShieldCheck className="size-4 shrink-0" />
                <span>Admin Console</span>
              </NavLink>
            )}
          </nav>

          <div className="p-4 border-t border-[hsl(var(--border))]">
            <div className="rounded-2xl bg-[hsl(var(--bg-alt))] p-4 flex items-center gap-3">
              <div className="size-10 rounded-full brand-gradient grid place-items-center text-white font-semibold">{initials}</div>
              <div className="min-w-0 flex-1">
                <div className="text-sm font-semibold truncate" data-testid="sidebar-user-name">{user?.name || "Guest"}</div>
                <div className="text-[11px] text-[hsl(var(--text-muted))] capitalize truncate">{user?.role?.replaceAll("_", " ")}</div>
              </div>
              <button
                onClick={async () => { await logout(); navigate("/"); }}
                className="size-8 rounded-lg hover:bg-white text-[hsl(var(--text-muted))]"
                title="Sign out"
                data-testid="sidebar-logout-btn"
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
          className="fixed inset-0 z-30 bg-black/30 backdrop-blur-sm lg:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}

      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-20 glass-strong border-b border-[hsl(var(--border))]">
          <div className="flex items-center gap-3 px-4 lg:px-8 h-16">
            <button
              className="lg:hidden p-2 rounded-xl hover:bg-[hsl(var(--bg-alt))]"
              onClick={() => setMobileOpen(true)}
              aria-label="Open menu"
              data-testid="sidebar-open-btn"
            >
              <Menu className="size-5" />
            </button>
            <h1 className="text-base lg:text-lg font-display font-semibold truncate" data-testid="page-title">{title}</h1>
            <div className="ml-auto flex items-center gap-2">
              <Link
                to="/notifications"
                className="relative size-10 rounded-xl glass grid place-items-center hover:shadow-md transition"
                data-testid="topbar-bell"
              >
                <Bell className="size-4" />
                {unread > 0 && <span className="absolute -top-1 -right-1 size-4 bg-[hsl(var(--terracotta))] text-white text-[10px] font-bold rounded-full grid place-items-center">{unread}</span>}
              </Link>
              <Link to="/emergency" className="hidden sm:inline-flex h-10 items-center gap-2 px-4 rounded-xl bg-[hsl(var(--crimson))/0.08] text-[hsl(var(--crimson))] text-sm font-semibold hover:bg-[hsl(var(--crimson))/0.15]" data-testid="topbar-emergency">
                <Siren className="size-4" /> Emergency
              </Link>
              <Link to="/dashboard" className="size-10 rounded-full brand-gradient grid place-items-center text-white font-semibold shadow-md" data-testid="topbar-avatar">
                {initials}
              </Link>
            </div>
          </div>
        </header>
        <main className="flex-1 px-4 lg:px-8 py-6 lg:py-10 relative z-10">{children}</main>
      </div>
    </div>
  );
}
