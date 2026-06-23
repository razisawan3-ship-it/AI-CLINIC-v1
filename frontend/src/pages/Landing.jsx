import { Link } from "react-router-dom";
import { useState } from "react";
import { motion } from "framer-motion";
import {
  ArrowRight, Brain, Stethoscope, FileText, ImageIcon, Mic, Siren, MapPin, Video,
  HeartPulse, ShieldCheck, Sparkle, Play, Check, Star, ChevronDown, Heart, Baby,
  Apple, Sun, Pill, Activity,
} from "lucide-react";
import { Logo, Particles, GlowOrbs } from "@/components/Brand";

const FEATURES = [
  { icon: Stethoscope, t: "Symptom Analysis", d: "Conversational triage trained on peer-reviewed clinical data." },
  { icon: FileText, t: "Medical Report Analysis", d: "Upload PDFs, get plain-language explanations and flagged values." },
  { icon: ImageIcon, t: "Image Analysis", d: "Skin, eye, throat & wound imaging with confidence-scored findings." },
  { icon: Mic, t: "Voice Analysis", d: "Detect respiratory and vocal anomalies from a 10-second sample." },
  { icon: Siren, t: "Emergency Detection", d: "Auto-flag stroke, cardiac, and critical vitals — escalate instantly." },
  { icon: MapPin, t: "Doctor Finder", d: "Mapped specialists, ratings, and one-tap booking near you." },
  { icon: Video, t: "Telemedicine", d: "Secure video, chat, prescriptions, and follow-ups in one room." },
  { icon: HeartPulse, t: "Health Records", d: "Unified longitudinal record for you and the entire family." },
];

const STEPS = [
  { n: "01", t: "Sign in & sync", d: "Connect wearables, labs, and prior records in one minute." },
  { n: "02", t: "Tell us how you feel", d: "Chat, speak, or upload — our AI conducts a calm clinical interview." },
  { n: "03", t: "Get guidance instantly", d: "Receive risk scoring, recommendations, and specialist routing." },
];

const CATEGORIES = [
  { i: Stethoscope, l: "General Medicine" }, { i: Sun, l: "Dermatology" }, { i: Baby, l: "Pediatrics" },
  { i: Heart, l: "Cardiology" }, { i: Brain, l: "Mental Health" }, { i: Apple, l: "Nutrition" },
  { i: Siren, l: "Emergency Care" },
];

const PLANS = [
  { name: "Free", price: "$0", blurb: "Essential triage.", features: ["5 symptom checks / mo", "Basic report scan", "Community access"] },
  { name: "Premium", price: "$19", blurb: "Unlimited intelligence.", features: ["Unlimited AI consults", "Image & voice AI", "Priority telemedicine", "Family of 1"], highlight: true },
  { name: "Family", price: "$39", blurb: "Up to 6 members.", features: ["Everything in Premium", "6 profiles", "Shared records", "Pediatric module"] },
  { name: "Clinic", price: "$249", blurb: "For private practices.", features: ["25 staff seats", "Patient management", "Clinical analytics", "EMR integration"] },
  { name: "Enterprise", price: "Custom", blurb: "Hospitals & insurers.", features: ["Unlimited seats", "HIPAA + SOC2", "Dedicated AI cluster", "24/7 SLA"] },
];

const TESTIMONIALS = [
  { n: "Dr. Amelia Chen", r: "Cardiologist, NY Presbyterian", q: "The closest thing to a clinical resident in my pocket. The report analyzer alone saves my patients hours of anxiety." },
  { n: "Marcus Holloway", r: "Patient · Premium plan", q: "I uploaded a confusing blood panel at 11pm. AI Clinic walked me through every marker like a trusted friend." },
  { n: "Lena Park, MD", r: "Director, BrightPath Clinic", q: "We replaced three separate tools with AI Clinic Enterprise. Triage time dropped 64% in the first month." },
];

const FAQ = [
  { q: "Is AI Clinic a replacement for my doctor?", a: "No. We provide clinical-grade guidance and triage, but always recommend in-person care for diagnoses, prescriptions, and emergencies." },
  { q: "How is my data protected?", a: "AES-256 encryption at rest and in transit. We are HIPAA, GDPR, and SOC 2 Type II compliant. Your data is never sold." },
  { q: "Which languages are supported?", a: "23 languages today, including English, Spanish, Mandarin, Arabic, French, and Hindi — with full medical terminology coverage." },
  { q: "Can I cancel anytime?", a: "Yes. All plans are month-to-month with no contracts. Annual plans receive a 20% discount." },
];

export default function Landing() {
  return (
    <div className="relative">
      <GlowOrbs />
      <Nav />
      <Hero />
      <Stats />
      <Features />
      <HowItWorks />
      <Capabilities />
      <Categories />
      <Pricing />
      <Testimonials />
      <Faq />
      <Cta />
      <Footer />
    </div>
  );
}

function Nav() {
  return (
    <header className="sticky top-0 z-50">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pt-4">
        <div className="glass-strong rounded-2xl flex items-center justify-between px-4 sm:px-5 h-14">
          <Logo />
          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-foreground/70">
            <a href="#features" className="hover:text-foreground transition">Features</a>
            <a href="#how" className="hover:text-foreground transition">How it works</a>
            <a href="#pricing" className="hover:text-foreground transition">Pricing</a>
            <a href="#faq" className="hover:text-foreground transition">FAQ</a>
          </nav>
          <div className="flex items-center gap-2">
            <Link to="/login" className="hidden sm:inline-flex h-9 items-center px-3 rounded-xl text-sm font-medium hover:bg-accent" data-testid="landing-signin-btn">Sign in</Link>
            <Link to="/register" className="inline-flex h-9 items-center gap-1.5 px-4 rounded-xl gradient-brand text-white text-sm font-semibold shadow-glow hover:scale-[1.02] transition-transform" data-testid="landing-cta-btn">
              Launch <ArrowRight className="size-3.5" />
            </Link>
          </div>
        </div>
      </div>
    </header>
  );
}

function Hero() {
  return (
    <section className="relative pt-16 pb-24 sm:pt-24 sm:pb-32 overflow-hidden">
      <Particles count={24} />
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 relative">
        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7 }} className="max-w-3xl mx-auto text-center">
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full glass text-xs font-semibold text-primary mb-6">
            <span className="relative flex size-2">
              <span className="absolute inset-0 rounded-full bg-emerald-glow animate-ping" />
              <span className="relative size-2 rounded-full bg-emerald-glow" />
            </span>
            Medical-grade intelligence · v3.0 released
          </div>
          <h1 className="text-4xl sm:text-6xl lg:text-7xl font-bold tracking-tight leading-[1.05]">
            Your Personal <span className="gradient-text">AI Healthcare</span> Ecosystem
          </h1>
          <p className="mt-6 text-base sm:text-lg text-muted-foreground max-w-2xl mx-auto">
            Analyze symptoms, medical reports, images and voice. Receive intelligent healthcare guidance instantly — wherever you are, whenever you need it.
          </p>
          <div className="mt-10 flex flex-col sm:flex-row items-center justify-center gap-3">
            <Link to="/register" className="w-full sm:w-auto inline-flex h-12 items-center justify-center gap-2 px-6 rounded-2xl gradient-brand text-white font-semibold shadow-glow hover:scale-[1.02] transition-transform" data-testid="hero-cta-start">
              Start Health Assessment <ArrowRight className="size-4" />
            </Link>
            <Link to="/login" className="w-full sm:w-auto inline-flex h-12 items-center justify-center px-6 rounded-2xl glass font-semibold hover:shadow-elevated transition-shadow" data-testid="hero-cta-explore">
              Explore Platform
            </Link>
            <button className="w-full sm:w-auto inline-flex h-12 items-center justify-center gap-2 px-4 rounded-2xl text-sm font-medium text-foreground/70 hover:text-foreground">
              <span className="size-8 rounded-full glass grid place-items-center">
                <Play className="size-3.5 fill-primary text-primary" />
              </span>
              Watch demo
            </button>
          </div>
        </motion.div>

        <HeroVisual />
      </div>
    </section>
  );
}

function HeroVisual() {
  return (
    <motion.div initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8, delay: 0.2 }} className="relative mt-20 max-w-5xl mx-auto">
      <div className="absolute inset-0 -m-8 bg-gradient-to-b from-cyan-glow/20 via-primary/10 to-emerald-glow/15 blur-3xl rounded-[40px]" />
      <div className="relative glass-strong rounded-[32px] p-4 sm:p-6 shadow-elevated">
        <div className="aspect-[16/10] rounded-2xl bg-gradient-to-br from-background via-card to-accent/40 border border-border relative overflow-hidden">
          <div className="absolute inset-0 grid grid-cols-12 gap-3 p-4 sm:p-6">
            <div className="col-span-3 hidden md:flex flex-col gap-2">
              {[Brain, Stethoscope, FileText, ImageIcon, Heart, Video].map((Icon, i) => (
                <div key={i} className={`flex items-center gap-2 p-2 rounded-xl ${i === 0 ? "gradient-brand text-white shadow-glow" : "bg-card/60 text-foreground/70"}`}>
                  <Icon className="size-4" />
                  <div className="h-2 w-16 rounded-full bg-current/30" />
                </div>
              ))}
            </div>
            <div className="col-span-12 md:col-span-9 flex flex-col gap-3">
              <div className="grid grid-cols-3 gap-3">
                <Stat label="Health Score" value="92" sub="+4 this week" tone="emerald" />
                <Stat label="Risk Level" value="Low" sub="No alerts" tone="primary" />
                <Stat label="Vitals" value="Stable" sub="HR 68 · BP 118/76" tone="cyan" />
              </div>
              <div className="flex-1 rounded-2xl bg-card/70 border border-border p-4 relative overflow-hidden">
                <div className="flex items-center justify-between">
                  <div className="text-xs font-semibold text-foreground/70">Vitals · 30 days</div>
                  <div className="text-xs text-muted-foreground">Live</div>
                </div>
                <FauxChart />
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="absolute -bottom-6 -left-4 sm:-left-10 glass-strong rounded-2xl p-4 shadow-elevated hidden sm:flex items-center gap-3 animate-float">
        <div className="size-10 rounded-xl gradient-brand grid place-items-center text-white"><ShieldCheck className="size-5" /></div>
        <div>
          <div className="text-[10px] uppercase tracking-widest text-muted-foreground font-semibold">HIPAA · SOC 2</div>
          <div className="text-sm font-semibold">End-to-end encrypted</div>
        </div>
      </div>

      <div className="absolute -top-6 -right-4 sm:-right-10 glass-strong rounded-2xl p-4 shadow-elevated hidden sm:flex items-center gap-3 animate-float" style={{ animationDelay: "-2s" }}>
        <div className="size-10 rounded-xl bg-emerald-glow/20 text-emerald-glow grid place-items-center"><Sparkle className="size-5" /></div>
        <div>
          <div className="text-[10px] uppercase tracking-widest text-muted-foreground font-semibold">Confidence</div>
          <div className="text-sm font-semibold">99.6% diagnostic</div>
        </div>
      </div>
    </motion.div>
  );
}

function Stat({ label, value, sub, tone }) {
  const dot = tone === "emerald" ? "bg-emerald-glow" : tone === "cyan" ? "bg-cyan-glow" : "bg-primary";
  return (
    <div className="rounded-2xl bg-card/70 border border-border p-3 backdrop-blur">
      <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
        <span className={`size-1.5 rounded-full ${dot}`} />{label}
      </div>
      <div className="mt-2 text-xl sm:text-2xl font-bold">{value}</div>
      <div className="text-[10px] text-muted-foreground mt-0.5">{sub}</div>
    </div>
  );
}

function FauxChart() {
  const points = [12, 22, 16, 28, 22, 36, 30, 44, 38, 50, 42, 58, 48, 64, 56, 70];
  const max = 70, w = 100, h = 40;
  const d = points.map((p, i) => `${i === 0 ? "M" : "L"} ${(i / (points.length - 1)) * w} ${h - (p / max) * h}`).join(" ");
  return (
    <div className="mt-3 relative h-32">
      <svg viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" className="absolute inset-0 w-full h-full">
        <defs>
          <linearGradient id="fg" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor="hsl(var(--primary))" stopOpacity="0.4" />
            <stop offset="100%" stopColor="hsl(var(--primary))" stopOpacity="0" />
          </linearGradient>
        </defs>
        <path d={`${d} L ${w} ${h} L 0 ${h} Z`} fill="url(#fg)" />
        <path d={d} fill="none" stroke="hsl(var(--primary))" strokeWidth="0.6" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </div>
  );
}

function Stats() {
  const data = [{ k: "2.4M", v: "Active users" }, { k: "18M+", v: "Assessments" }, { k: "12k", v: "Partner clinics" }, { k: "140+", v: "Countries" }];
  return (
    <section className="py-10 sm:py-16">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="glass-strong rounded-3xl grid grid-cols-2 lg:grid-cols-4 divide-x divide-y lg:divide-y-0 divide-border/60">
          {data.map((d) => (
            <div key={d.k} className="p-6 sm:p-8 text-center">
              <div className="text-3xl sm:text-4xl font-bold gradient-text">{d.k}</div>
              <div className="mt-1 text-[11px] sm:text-xs font-semibold uppercase tracking-widest text-muted-foreground">{d.v}</div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function SectionHeader({ eyebrow, title, subtitle, center }) {
  return (
    <div className={`max-w-2xl ${center ? "mx-auto text-center" : ""}`}>
      <div className="text-xs font-bold uppercase tracking-widest text-primary">{eyebrow}</div>
      <h2 className="mt-3 text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight">{title}</h2>
      {subtitle && <p className="mt-4 text-base text-muted-foreground">{subtitle}</p>}
    </div>
  );
}

function Features() {
  return (
    <section id="features" className="py-20 sm:py-28">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <SectionHeader eyebrow="AI Capabilities" title="Eight clinical engines. One calm interface."
          subtitle="From a 30-second symptom triage to imaging-grade analysis — every tool is medical-grade and explainable." />
        <div className="mt-14 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {FEATURES.map((f, i) => (
            <div key={f.t} className={`group relative rounded-3xl p-6 hover-lift overflow-hidden ${i === 0 ? "gradient-brand text-white shadow-glow" : "glass"}`}>
              <div className={`size-11 rounded-2xl grid place-items-center mb-5 ${i === 0 ? "bg-white/20" : "bg-primary/10 text-primary"}`}>
                <f.icon className="size-5" />
              </div>
              <h3 className={`text-lg font-semibold ${i === 0 ? "text-white" : ""}`}>{f.t}</h3>
              <p className={`mt-2 text-sm leading-relaxed ${i === 0 ? "text-white/80" : "text-muted-foreground"}`}>{f.d}</p>
              <div className={`mt-5 inline-flex items-center gap-1 text-xs font-semibold ${i === 0 ? "text-white" : "text-primary"}`}>
                Learn more <ArrowRight className="size-3" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function HowItWorks() {
  return (
    <section id="how" className="py-20 sm:py-28">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <SectionHeader eyebrow="How it works" title="From symptom to guidance in 60 seconds." />
        <div className="mt-14 grid grid-cols-1 md:grid-cols-3 gap-6">
          {STEPS.map((s) => (
            <div key={s.n} className="glass rounded-3xl p-7 hover-lift">
              <div className="text-5xl font-bold gradient-text">{s.n}</div>
              <h3 className="mt-4 text-xl font-semibold">{s.t}</h3>
              <p className="mt-2 text-sm text-muted-foreground leading-relaxed">{s.d}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function Capabilities() {
  return (
    <section className="py-20 sm:py-28">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <SectionHeader eyebrow="Interactive showcase" title="Watch the AI reason in real time." />
        <div className="mt-14 grid grid-cols-1 lg:grid-cols-5 gap-6">
          <div className="lg:col-span-3 glass-strong rounded-3xl p-6 sm:p-8 relative overflow-hidden">
            <div className="absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-primary/60 to-transparent animate-scan" />
            <div className="text-xs font-semibold uppercase tracking-widest text-primary">Symptom thread</div>
            <h3 className="mt-2 text-2xl font-semibold">"I have a sharp pain in my lower right abdomen."</h3>
            <div className="mt-6 space-y-3">
              <Bubble role="ai">Got it. On a scale of 1–10, how severe is the pain right now?</Bubble>
              <Bubble role="user">Maybe a 6, worse when I press on it.</Bubble>
              <Bubble role="ai">Two possibilities lead my list: appendicitis (likelihood 38%) and ovarian cyst (24%). I'd recommend in-person evaluation within 4 hours. Want me to find an ER nearby?</Bubble>
            </div>
          </div>
          <div className="lg:col-span-2 grid grid-rows-2 gap-6">
            <div className="glass-strong rounded-3xl p-6 relative">
              <div className="text-xs font-semibold uppercase tracking-widest text-primary">Risk score</div>
              <div className="mt-4 flex items-end gap-2">
                <div className="text-5xl font-bold">78</div>
                <div className="text-sm text-warning mb-1.5">Moderate</div>
              </div>
              <div className="mt-4 h-2 rounded-full bg-border overflow-hidden">
                <div className="h-full rounded-full gradient-brand" style={{ width: "78%" }} />
              </div>
              <div className="mt-3 text-xs text-muted-foreground">Updated 2 minutes ago · 14 signals analyzed</div>
            </div>
            <div className="glass-strong rounded-3xl p-6">
              <div className="text-xs font-semibold uppercase tracking-widest text-primary">Recommendations</div>
              <ul className="mt-4 space-y-2 text-sm">
                {["Visit ER within 4 hours", "Hydrate, avoid solid food", "Bring recent CBC results"].map((t) => (
                  <li key={t} className="flex items-start gap-2"><Check className="size-4 text-emerald-glow mt-0.5" />{t}</li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function Bubble({ role, children }) {
  return (
    <div className={`flex ${role === "user" ? "justify-end" : "justify-start"}`}>
      <div className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${role === "user" ? "gradient-brand text-white rounded-br-sm" : "bg-card border border-border rounded-bl-sm"}`}>
        {children}
      </div>
    </div>
  );
}

function Categories() {
  return (
    <section className="py-20 sm:py-28">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <SectionHeader eyebrow="Health categories" title="Specialists for every concern." />
        <div className="mt-12 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-7 gap-3">
          {CATEGORIES.map((c) => (
            <div key={c.l} className="glass rounded-2xl p-4 text-center hover-lift">
              <div className="mx-auto size-11 rounded-xl bg-primary/10 text-primary grid place-items-center">
                <c.i className="size-5" />
              </div>
              <div className="mt-3 text-xs sm:text-sm font-semibold">{c.l}</div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function Pricing() {
  return (
    <section id="pricing" className="py-20 sm:py-28">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <SectionHeader eyebrow="Plans" title="From personal to enterprise." />
        <div className="mt-14 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
          {PLANS.map((p) => (
            <div key={p.name} className={`rounded-3xl p-6 flex flex-col ${p.highlight ? "gradient-brand text-white shadow-glow ring-glow" : "glass"}`}>
              {p.highlight && <span className="self-start text-[10px] font-bold uppercase tracking-widest bg-white/20 text-white px-2 py-1 rounded-full mb-4">Most popular</span>}
              <div className={`text-xs font-bold uppercase tracking-widest ${p.highlight ? "text-white/80" : "text-primary"}`}>{p.name}</div>
              <div className="mt-3 flex items-baseline gap-1">
                <span className="text-4xl font-bold">{p.price}</span>
                {p.price !== "Custom" && <span className={`text-sm ${p.highlight ? "text-white/70" : "text-muted-foreground"}`}>/mo</span>}
              </div>
              <p className={`mt-2 text-sm ${p.highlight ? "text-white/80" : "text-muted-foreground"}`}>{p.blurb}</p>
              <ul className="mt-6 space-y-2 text-sm flex-1">
                {p.features.map((f) => (
                  <li key={f} className="flex items-start gap-2"><Check className={`size-4 mt-0.5 ${p.highlight ? "text-white" : "text-emerald-glow"}`} />{f}</li>
                ))}
              </ul>
              <Link to="/register" className={`mt-6 h-11 rounded-xl text-sm font-semibold inline-flex items-center justify-center ${p.highlight ? "bg-white text-primary hover:bg-white/90" : "border border-border bg-card hover:bg-accent"}`} data-testid={`plan-${p.name.toLowerCase()}-cta`}>
                {p.price === "Custom" ? "Contact sales" : "Choose plan"}
              </Link>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function Testimonials() {
  return (
    <section className="py-20 sm:py-28">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <SectionHeader eyebrow="Loved by clinicians" title="Trusted by doctors and patients alike." />
        <div className="mt-14 grid grid-cols-1 md:grid-cols-3 gap-6">
          {TESTIMONIALS.map((t) => (
            <div key={t.n} className="glass rounded-3xl p-7 hover-lift">
              <div className="flex gap-0.5 text-warning">{Array.from({ length: 5 }).map((_, i) => <Star key={i} className="size-4 fill-current" />)}</div>
              <p className="mt-5 text-base leading-relaxed">"{t.q}"</p>
              <div className="mt-6 flex items-center gap-3">
                <div className="size-10 rounded-full gradient-brand grid place-items-center text-white font-semibold">{t.n.split(" ").map((x) => x[0]).slice(0, 2).join("")}</div>
                <div>
                  <div className="text-sm font-semibold">{t.n}</div>
                  <div className="text-xs text-muted-foreground">{t.r}</div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function Faq() {
  const [open, setOpen] = useState(0);
  return (
    <section id="faq" className="py-20 sm:py-28">
      <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8">
        <SectionHeader eyebrow="FAQ" title="Frequently asked." center />
        <div className="mt-12 space-y-3">
          {FAQ.map((f, i) => {
            const isOpen = open === i;
            return (
              <div key={f.q} className="glass rounded-2xl overflow-hidden">
                <button onClick={() => setOpen(isOpen ? null : i)} className="w-full flex items-center justify-between p-5 text-left" data-testid={`faq-${i}`}>
                  <span className="font-semibold">{f.q}</span>
                  <ChevronDown className={`size-4 transition-transform ${isOpen ? "rotate-180" : ""}`} />
                </button>
                <div className={`grid transition-all ${isOpen ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"}`}>
                  <div className="overflow-hidden">
                    <p className="px-5 pb-5 text-sm text-muted-foreground leading-relaxed">{f.a}</p>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

function Cta() {
  return (
    <section className="py-20 sm:py-28">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="relative overflow-hidden rounded-[40px] p-10 sm:p-16 gradient-brand text-white shadow-glow">
          <Particles count={18} />
          <div className="relative max-w-2xl">
            <h2 className="text-3xl sm:text-5xl font-bold tracking-tight">Take five minutes. Get clarity for life.</h2>
            <p className="mt-4 text-white/80 text-lg">Join 2.4M people who use AI Clinic every week to make calmer, smarter health decisions.</p>
            <div className="mt-8 flex flex-col sm:flex-row gap-3">
              <Link to="/register" className="inline-flex h-12 items-center justify-center gap-2 px-6 rounded-2xl bg-white text-primary font-semibold hover:scale-[1.02] transition-transform" data-testid="cta-register">
                Start free assessment <ArrowRight className="size-4" />
              </Link>
              <Link to="/login" className="inline-flex h-12 items-center justify-center px-6 rounded-2xl border border-white/30 bg-white/10 font-semibold backdrop-blur hover:bg-white/20">Talk to sales</Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function Footer() {
  return (
    <footer className="pt-20 pb-10">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="glass-strong rounded-3xl p-10 grid grid-cols-2 md:grid-cols-5 gap-8">
          <div className="col-span-2">
            <Logo />
            <p className="mt-4 text-sm text-muted-foreground max-w-xs">The premium AI healthcare ecosystem. Calm. Clinical. Always with you.</p>
            <div className="mt-6 flex items-center gap-2 text-xs text-muted-foreground">
              <ShieldCheck className="size-4 text-emerald-glow" /> HIPAA · SOC 2 · GDPR compliant
            </div>
          </div>
          {[
            { h: "Product", items: ["Assessments", "Reports", "Imaging", "Telemedicine"] },
            { h: "Company", items: ["About", "Clinical team", "Careers", "Press"] },
            { h: "Legal", items: ["Privacy", "Terms", "Security", "Contact"] },
          ].map((col) => (
            <div key={col.h}>
              <div className="text-xs font-bold uppercase tracking-widest text-foreground">{col.h}</div>
              <ul className="mt-4 space-y-2 text-sm text-muted-foreground">
                {col.items.map((i) => <li key={i} className="hover:text-foreground cursor-pointer">{i}</li>)}
              </ul>
            </div>
          ))}
        </div>
        <div className="mt-6 text-center text-xs text-muted-foreground">© 2026 AI Clinic Systems · Built for a calmer way to be healthy.</div>
      </div>
    </footer>
  );
}
