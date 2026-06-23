import { Link, NavLink, useNavigate } from "react-router-dom";
import {
  LayoutDashboard, Brain, Stethoscope, FileText, ImageIcon, Mic, HeartPulse,
  Users, Calendar, MapPin, Siren, Bell, Settings, LogOut, ShieldCheck, Menu, X,
  Search, ChevronRight, Share2, Video, Pill, CreditCard, Building2, Briefcase,
} from "lucide-react";
import { useState, useEffect } from "react";
import { useAuth } from "@/lib/auth";
import { api } from "@/lib/api";
import { Logo, GlowOrbs } from "@/components/Brand";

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
  { to: "/telemedicine", label: "Telemedicine", icon: Video },
  { to: "/prescriptions", label: "Prescriptions", icon: Pill },
  { to: "/emergency", label: "Emergency", icon: Siren },
  { to: "/shares", label: "Shared Reports", icon: Share2 },
  { to: "/notifications", label: "Notifications", icon: Bell },
  { to: "/billing", label: "Plan & Billing", icon: CreditCard },
];

const DOCTOR_NAV = [
  { to: "/doctor", label: "Doctor Dashboard", icon: Briefcase },
  { to: "/doctor/patients", label: "My Patients", icon: Users },
  { to: "/telemedicine", label: "Telemedicine", icon: Video },
  { to: "/prescriptions", label: "Prescriptions", icon: Pill },
  { to: "/appointments", label: "Appointments", icon: Calendar },
  { to: "/shares", label: "Shared with me", icon: Share2 },
  { to: "/notifications", label: "Notifications", icon: Bell },
  { to: "/billing", label: "Plan & Billing", icon: CreditCard },
];

const CLINIC_NAV = [
  { to: "/clinic", label: "Clinic Portal", icon: Building2 },
  { to: "/doctor/patients", label: "Patients", icon: Users },
  { to: "/appointments", label: "Appointments", icon: Calendar },
  { to: "/prescriptions", label: "Prescriptions", icon: Pill },
  { to: "/telemedicine", label: "Telemedicine", icon: Video },
  { to: "/notifications", label: "Notifications", icon: Bell },
  { to: "/billing", label: "Plan & Billing", icon: CreditCard },
];

function navForRole(role) {
  if (role === "doctor") return DOCTOR_NAV;
  if (role === "clinic") return CLINIC_NAV;
  return PATIENT_NAV;
}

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
      } catch { /* ignore */ }
    };
    tick();
    const i = setInterval(tick, 30000);
    return () => { active = false; clearInterval(i); };
  }, []);

  const initials = (user?.name || user?.email || "AC").split(" ").map((s) => s[0]).slice(0, 2).join("").toUpperCase();
  const isAdmin = user && (user.role === "super_admin" || user.role === "admin");
  const navItems = navForRole(user?.role);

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
            <Logo to="/dashboard" />
            <button
              className="lg:hidden p-2 rounded-lg hover:bg-accent"
              onClick={() => setMobileOpen(false)}
              aria-label="Close menu"
              data-testid="sidebar-close-btn"
            >
              <X className="size-4" />
            </button>
          </div>

          <div className="px-4 py-4">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
              <input
                placeholder="Search..."
                className="w-full h-10 pl-9 pr-3 rounded-xl bg-white/60 border border-border text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/30"
                data-testid="sidebar-search"
              />
            </div>
          </div>

          <nav className="flex-1 overflow-y-auto px-3 pb-6 space-y-0.5 scrollbar-thin">
            {navItems.map((it) => {
              const Icon = it.icon;
              return (
                <NavLink
                  key={it.to}
                  to={it.to}
                  onClick={() => setMobileOpen(false)}
                  data-testid={`nav-${it.to.replace("/", "")}`}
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
                      {it.label === "Notifications" && unread > 0 && (
                        <span className="ml-auto text-[10px] font-bold bg-warning text-white rounded-full px-2 py-0.5">{unread}</span>
                      )}
                      {isActive && it.label !== "Notifications" && <ChevronRight className="ml-auto size-4" />}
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
                    isActive ? "gradient-brand text-white border-transparent shadow-glow" : "border-border text-foreground/70 hover:bg-white/70"
                  }`
                }
              >
                <ShieldCheck className="size-4 shrink-0" />
                <span>Admin Console</span>
              </NavLink>
            )}
          </nav>

          <div className="p-4 border-t border-border/50">
            <div className="glass rounded-2xl p-4 flex items-center gap-3">
              <div className="size-10 rounded-full gradient-brand grid place-items-center text-white font-semibold">{initials}</div>
              <div className="min-w-0 flex-1">
                <div className="text-sm font-semibold truncate" data-testid="sidebar-user-name">{user?.name || "Guest"}</div>
                <div className="text-[11px] text-muted-foreground capitalize truncate">{user?.role?.replaceAll("_", " ")}</div>
              </div>
              <button
                onClick={async () => { await logout(); navigate("/"); }}
                className="size-8 rounded-lg hover:bg-white text-muted-foreground"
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
          className="fixed inset-0 z-30 bg-foreground/20 backdrop-blur-sm lg:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}

      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-20 glass-strong border-b border-border/60">
          <div className="flex items-center gap-3 px-4 lg:px-8 h-16">
            <button
              className="lg:hidden p-2 rounded-xl hover:bg-accent"
              onClick={() => setMobileOpen(true)}
              aria-label="Open menu"
              data-testid="sidebar-open-btn"
            >
              <Menu className="size-5" />
            </button>
            <h1 className="text-base lg:text-lg font-semibold truncate" data-testid="page-title">{title}</h1>
            <div className="ml-auto flex items-center gap-2">
              <Link
                to="/notifications"
                className="relative size-10 rounded-xl glass grid place-items-center hover:shadow-elevated transition"
                data-testid="topbar-bell"
              >
                <Bell className="size-4" />
                {unread > 0 && <span className="absolute -top-1 -right-1 size-4 bg-warning text-white text-[10px] font-bold rounded-full grid place-items-center">{unread}</span>}
              </Link>
              <Link to="/emergency" className="hidden sm:inline-flex h-10 items-center gap-2 px-4 rounded-xl bg-danger/10 text-danger text-sm font-semibold hover:bg-danger/20" data-testid="topbar-emergency">
                <Siren className="size-4" /> Emergency
              </Link>
              <Link to="/dashboard" className="size-10 rounded-full gradient-brand grid place-items-center text-white font-semibold shadow-glow" data-testid="topbar-avatar">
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
