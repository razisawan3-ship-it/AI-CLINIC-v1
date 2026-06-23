import { Link } from "react-router-dom";
import {
  ArrowRight, Brain, Stethoscope, FileText, Image as ImageIcon, Mic, Siren,
  MapPin, HeartPulse, ShieldCheck, Sparkle, Check, Star, ChevronDown, Heart,
  Baby, Sun, Apple, Users, Activity, Play
} from "lucide-react";
import { useState } from "react";
import { motion } from "framer-motion";

const FEATURES = [
  { icon: Stethoscope, t: "Symptom Analysis", d: "Conversational triage that asks the right clarifying questions and grades urgency." },
  { icon: FileText, t: "Report Analyzer", d: "Upload blood panels and lab PDFs. Plain-language explanations, flagged values." },
  { icon: ImageIcon, t: "Image Analyzer", d: "Skin, eye, throat & wound imaging with confidence-scored findings." },
  { icon: Mic, t: "Voice Analyzer", d: "Describe symptoms by voice. Our model parses cough type, hoarseness, and more." },
  { icon: Siren, t: "Emergency Detection", d: "Auto-flag stroke, cardiac, and critical signals — escalate instantly." },
  { icon: MapPin, t: "Doctor Finder", d: "Mapped hospitals & clinics around you. Real OpenStreetMap data, no fake markers." },
  { icon: Users, t: "Family Health", d: "One profile for every person you care about — from infants to elders." },
  { icon: HeartPulse, t: "Health Timeline", d: "All your reports, assessments, vitals — unified, searchable, exportable." },
];

const STEPS = [
  { n: "01", t: "Tell us how you feel", d: "Chat, speak, or upload — our AI conducts a calm clinical interview." },
  { n: "02", t: "We analyze every signal", d: "Multimodal AI cross-references symptoms, reports, and images." },
  { n: "03", t: "Receive grounded guidance", d: "Possible conditions, confidence, urgency, recommendations — never a diagnosis." },
];

const PLANS = [
  { name: "Free", price: "$0", blurb: "Essential triage.", features: ["5 symptom checks / mo", "Basic report scan", "Community access"] },
  { name: "Premium", price: "$19", blurb: "Unlimited intelligence.", features: ["Unlimited AI consults", "Image & voice AI", "Priority telemedicine", "Family of 1"], highlight: true },
  { name: "Family", price: "$39", blurb: "Up to 6 members.", features: ["Everything in Premium", "6 profiles", "Shared records", "Pediatric module"] },
  { name: "Clinic", price: "$249", blurb: "For private practices.", features: ["25 staff seats", "Patient management", "Clinical analytics"] },
  { name: "Enterprise", price: "Custom", blurb: "Hospitals & insurers.", features: ["Unlimited seats", "HIPAA + SOC2", "Dedicated AI cluster", "24/7 SLA"] },
];

const TESTIMONIALS = [
  { n: "Dr. Amelia Chen", r: "Cardiologist · NY Presbyterian", q: "The closest thing to a clinical resident in my pocket. The report analyzer saves my patients hours of anxiety." },
  { n: "Marcus Holloway", r: "Patient · Premium", q: "I uploaded a confusing blood panel at 11pm. AI Clinic walked me through every marker like a trusted friend." },
  { n: "Lena Park, MD", r: "Director · BrightPath Clinic", q: "We replaced three separate tools with AI Clinic. Triage time dropped 64% in the first month." },
];

const FAQ = [
  { q: "Is AI Clinic a replacement for my doctor?", a: "No. We provide clinical-grade guidance and triage, but always recommend in-person care for diagnoses, prescriptions, and emergencies." },
  { q: "How is my data protected?", a: "End-to-end encryption in transit and at rest. We are designed for HIPAA, GDPR, and SOC 2 alignment. Your data is never sold." },
  { q: "Which AI models power the platform?", a: "Multimodal: Gemini 3.1 Pro is the primary engine; Claude Sonnet 4.6 handles complex medical reasoning fallbacks." },
  { q: "Can I cancel anytime?", a: "Yes — all plans are month-to-month with no contracts. Annual plans receive a 20% discount." },
];

const CATEGORIES = [
  { i: Stethoscope, l: "General Medicine" },
  { i: Sun, l: "Dermatology" },
  { i: Baby, l: "Pediatrics" },
  { i: Heart, l: "Cardiology" },
  { i: Brain, l: "Mental Health" },
  { i: Apple, l: "Nutrition" },
  { i: Siren, l: "Emergency Care" },
];

export default function Landing() {
  return (
    <div className="grain relative min-h-screen overflow-hidden">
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
        <div className="glass rounded-2xl flex items-center justify-between px-4 sm:px-5 h-14">
          <Link to="/" className="flex items-center gap-2.5" data-testid="landing-brand">
            <div className="size-8 rounded-xl brand-gradient grid place-items-center text-white text-sm font-bold">AC</div>
            <span className="font-display font-semibold tracking-tight">AI Clinic</span>
          </Link>
          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-[hsl(var(--text-secondary))]">
            <a href="#features" className="hover:text-[hsl(var(--text-primary))] transition">Features</a>
            <a href="#how" className="hover:text-[hsl(var(--text-primary))] transition">How it works</a>
            <a href="#pricing" className="hover:text-[hsl(var(--text-primary))] transition">Pricing</a>
            <a href="#faq" className="hover:text-[hsl(var(--text-primary))] transition">FAQ</a>
          </nav>
          <div className="flex items-center gap-2">
            <Link to="/login" className="hidden sm:inline-flex h-9 items-center px-3 rounded-xl text-sm font-medium hover:bg-[hsl(var(--bg-alt))]" data-testid="landing-signin-btn">Sign in</Link>
            <Link to="/register" className="inline-flex h-9 items-center gap-1.5 px-4 rounded-xl brand-gradient text-white text-sm font-semibold shadow-sm hover:scale-[1.02] transition" data-testid="landing-cta-btn">
              Get started <ArrowRight className="size-3.5" />
            </Link>
          </div>
        </div>
      </div>
    </header>
  );
}

function Hero() {
  return (
    <section className="relative pt-12 pb-20 sm:pt-20 sm:pb-28">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 relative">
        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7 }} className="max-w-3xl">
          <div className="eyebrow mb-5 flex items-center gap-2">
            <span className="size-1.5 rounded-full bg-[hsl(var(--terracotta))]" /> Medical-grade intelligence · v3.0
          </div>
          <h1 className="font-display text-4xl sm:text-5xl lg:text-7xl font-light tracking-tighter text-[hsl(var(--text-primary))] leading-[1.02]">
            Calm, careful{" "}
            <em className="not-italic font-medium text-[hsl(var(--brand))]">healthcare</em>{" "}
            <br className="hidden sm:block" />
            powered by deep multimodal AI.
          </h1>
          <p className="mt-6 text-base sm:text-lg text-[hsl(var(--text-secondary))] max-w-2xl leading-relaxed">
            Analyze symptoms, medical reports, images and voice with Gemini 3.1 Pro and Claude Sonnet 4.6. Receive grounded guidance — never a diagnosis — wherever you are, whenever you need it.
          </p>
          <div className="mt-10 flex flex-col sm:flex-row gap-3">
            <Link to="/register" className="inline-flex h-12 items-center justify-center gap-2 px-6 rounded-2xl brand-gradient text-white font-semibold shadow-md hover:scale-[1.02] transition" data-testid="hero-cta-start">
              Start free assessment <ArrowRight className="size-4" />
            </Link>
            <Link to="/login" className="inline-flex h-12 items-center justify-center px-6 rounded-2xl bg-white border border-[hsl(var(--border))] font-semibold hover:shadow-md transition" data-testid="hero-cta-explore">
              Sign in to your account
            </Link>
          </div>
          <div className="mt-8 flex items-center gap-2 text-xs text-[hsl(var(--text-muted))]">
            <ShieldCheck className="size-3.5 text-[hsl(var(--success))]" /> HIPAA · SOC 2 · GDPR aligned · End-to-end encrypted
          </div>
        </motion.div>

        <HeroVisual />
      </div>
    </section>
  );
}

function HeroVisual() {
  return (
    <motion.div
      initial={{ opacity: 0, y: 30 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.8, delay: 0.2 }}
      className="relative mt-16 grid lg:grid-cols-12 gap-6"
    >
      <div className="lg:col-span-8 glass-strong rounded-[32px] p-6 sm:p-8 relative overflow-hidden">
        <div className="grid grid-cols-3 gap-4 mb-6">
          <Stat label="Health Score" value="92" sub="+4 this week" />
          <Stat label="Risk Level" value="Low" sub="No alerts" />
          <Stat label="Vitals" value="Stable" sub="HR 68 · BP 118/76" />
        </div>
        <div className="rounded-2xl bg-[hsl(var(--bg-alt))] p-5 relative">
          <div className="flex items-center justify-between mb-3">
            <div className="text-[11px] font-bold uppercase tracking-[0.22em] text-[hsl(var(--brand))]">Symptom thread</div>
            <span className="size-2 rounded-full bg-[hsl(var(--success))] animate-pulse" />
          </div>
          <Bubble role="ai">Hi Sarah — what's bothering you today?</Bubble>
          <Bubble role="user">Dull headache for 3 days, worse near the screen.</Bubble>
          <Bubble role="ai">Top considerations: <b>tension headache (62%)</b>, eye strain (24%), dehydration (9%). Want self-care steps or a telemed visit?</Bubble>
        </div>
      </div>
      <div className="lg:col-span-4 grid grid-rows-2 gap-6">
        <div className="glass-strong rounded-[28px] p-6">
          <div className="eyebrow">Risk score</div>
          <div className="mt-4 flex items-end gap-2">
            <div className="text-5xl font-display font-light">32</div>
            <div className="text-sm text-[hsl(var(--success))] font-semibold mb-1.5">Low concern</div>
          </div>
          <div className="mt-4 h-2 rounded-full bg-[hsl(var(--bg-alt))] overflow-hidden">
            <div className="h-full rounded-full bg-[hsl(var(--success))]" style={{ width: "32%" }} />
          </div>
        </div>
        <div className="glass-strong rounded-[28px] p-6">
          <div className="eyebrow">Recommendations</div>
          <ul className="mt-3 space-y-2 text-sm">
            {["Hydrate (2L today)", "Screen breaks every 30 min", "Telemed within 24h if pain worsens"].map((t) => (
              <li key={t} className="flex items-start gap-2"><Check className="size-4 text-[hsl(var(--success))] mt-0.5" />{t}</li>
            ))}
          </ul>
        </div>
      </div>
    </motion.div>
  );
}

function Stat({ label, value, sub }) {
  return (
    <div className="rounded-2xl bg-white p-4 border border-[hsl(var(--border))]">
      <div className="text-[10px] font-bold uppercase tracking-[0.22em] text-[hsl(var(--terracotta))]">{label}</div>
      <div className="mt-2 text-2xl font-display font-medium">{value}</div>
      <div className="text-xs text-[hsl(var(--text-muted))] mt-0.5">{sub}</div>
    </div>
  );
}

function Bubble({ role, children }) {
  return (
    <div className={`flex ${role === "user" ? "justify-end" : "justify-start"} mb-2`}>
      <div className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${
        role === "user" ? "brand-gradient text-white rounded-br-sm" : "bg-white border border-[hsl(var(--border))] rounded-bl-sm"
      }`}>{children}</div>
    </div>
  );
}

function Stats() {
  const data = [{ k: "2.4M", v: "Active users" }, { k: "18M+", v: "AI assessments" }, { k: "12k", v: "Partner clinics" }, { k: "140+", v: "Countries" }];
  return (
    <section className="py-12">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="glass-strong rounded-3xl grid grid-cols-2 lg:grid-cols-4">
          {data.map((d) => (
            <div key={d.k} className="p-8 text-center border-r last:border-r-0 border-[hsl(var(--border))] [&:nth-child(2n)]:border-r-0 lg:[&:nth-child(2n)]:border-r lg:last:border-r-0">
              <div className="text-3xl sm:text-4xl font-display font-light text-[hsl(var(--brand))]">{d.k}</div>
              <div className="mt-1 text-[10px] font-bold uppercase tracking-[0.25em] text-[hsl(var(--text-muted))]">{d.v}</div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function SectionHeader({ eyebrow, title, subtitle }) {
  return (
    <div className="max-w-2xl">
      <div className="eyebrow">{eyebrow}</div>
      <h2 className="mt-3 font-display text-3xl sm:text-4xl lg:text-5xl font-light tracking-tighter text-[hsl(var(--text-primary))]">{title}</h2>
      {subtitle && <p className="mt-4 text-base text-[hsl(var(--text-secondary))]">{subtitle}</p>}
    </div>
  );
}

function Features() {
  return (
    <section id="features" className="py-20">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <SectionHeader eyebrow="Capabilities" title="Eight clinical engines. One calm interface." subtitle="From a 30-second symptom triage to imaging-grade analysis — every tool is medical-grade and explainable." />
        <div className="mt-12 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {FEATURES.map((f, i) => (
            <div key={f.t} className={`rounded-3xl p-7 hover-lift ${i === 0 ? "brand-gradient text-white" : "bg-white border border-[hsl(var(--border))]"}`}>
              <div className={`size-11 rounded-2xl grid place-items-center mb-5 ${i === 0 ? "bg-white/20" : "bg-[hsl(var(--bg-alt))]"}`}>
                <f.icon className={`size-5 ${i === 0 ? "text-white" : "text-[hsl(var(--brand))]"}`} />
              </div>
              <h3 className={`text-lg font-display font-medium ${i === 0 ? "text-white" : ""}`}>{f.t}</h3>
              <p className={`mt-2 text-sm leading-relaxed ${i === 0 ? "text-white/80" : "text-[hsl(var(--text-muted))]"}`}>{f.d}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function HowItWorks() {
  return (
    <section id="how" className="py-20">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <SectionHeader eyebrow="How it works" title="From symptom to clarity in 60 seconds." />
        <div className="mt-12 grid grid-cols-1 md:grid-cols-3 gap-6">
          {STEPS.map((s) => (
            <div key={s.n} className="bg-white border border-[hsl(var(--border))] rounded-3xl p-8 hover-lift">
              <div className="text-5xl font-display font-light text-[hsl(var(--brand))]">{s.n}</div>
              <h3 className="mt-3 text-xl font-display font-medium">{s.t}</h3>
              <p className="mt-2 text-sm text-[hsl(var(--text-muted))] leading-relaxed">{s.d}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function Capabilities() {
  return (
    <section className="py-20">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <SectionHeader eyebrow="Live demo" title="Watch the AI reason in real time." />
        <div className="mt-12 grid grid-cols-1 lg:grid-cols-5 gap-6">
          <div className="lg:col-span-3 glass-strong rounded-3xl p-8">
            <div className="eyebrow">Symptom thread</div>
            <h3 className="mt-2 text-2xl font-display font-medium">"Sharp pain in my lower right abdomen."</h3>
            <div className="mt-6 space-y-3">
              <Bubble role="ai">Got it. On a scale of 1–10, how severe is the pain right now?</Bubble>
              <Bubble role="user">Maybe a 6, worse when I press on it.</Bubble>
              <Bubble role="ai">Two possibilities lead my list: <b>appendicitis (38%)</b> and <b>ovarian cyst (24%)</b>. I'd recommend in-person evaluation within 4 hours. Want me to find an ER nearby?</Bubble>
            </div>
          </div>
          <div className="lg:col-span-2 grid grid-rows-2 gap-6">
            <div className="glass-strong rounded-3xl p-7">
              <div className="eyebrow">Risk score</div>
              <div className="mt-3 flex items-end gap-2">
                <div className="text-5xl font-display font-light">78</div>
                <div className="text-sm text-[hsl(var(--terracotta))] font-semibold mb-1.5">Moderate</div>
              </div>
              <div className="mt-4 h-2 rounded-full bg-[hsl(var(--bg-alt))] overflow-hidden">
                <div className="h-full rounded-full bg-[hsl(var(--terracotta))]" style={{ width: "78%" }} />
              </div>
            </div>
            <div className="glass-strong rounded-3xl p-7">
              <div className="eyebrow">Recommendations</div>
              <ul className="mt-3 space-y-2 text-sm">
                {["Visit ER within 4 hours", "Hydrate, avoid solid food", "Bring recent CBC results"].map((t) => (
                  <li key={t} className="flex items-start gap-2"><Check className="size-4 text-[hsl(var(--success))] mt-0.5" />{t}</li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function Categories() {
  return (
    <section className="py-20">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <SectionHeader eyebrow="Health categories" title="A specialist for every concern." />
        <div className="mt-10 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-7 gap-3">
          {CATEGORIES.map((c) => (
            <div key={c.l} className="bg-white border border-[hsl(var(--border))] rounded-2xl p-5 text-center hover-lift">
              <div className="mx-auto size-11 rounded-xl bg-[hsl(var(--bg-alt))] grid place-items-center">
                <c.i className="size-5 text-[hsl(var(--brand))]" />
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
    <section id="pricing" className="py-20">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <SectionHeader eyebrow="Plans" title="From personal to enterprise." />
        <div className="mt-12 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
          {PLANS.map((p) => (
            <div key={p.name} className={`rounded-3xl p-7 flex flex-col ${p.highlight ? "brand-gradient text-white" : "bg-white border border-[hsl(var(--border))]"}`}>
              {p.highlight && <span className="self-start text-[10px] font-bold uppercase tracking-[0.22em] bg-white/20 text-white px-2 py-1 rounded-full mb-4">Most popular</span>}
              <div className={`text-[10px] font-bold uppercase tracking-[0.22em] ${p.highlight ? "text-white/80" : "text-[hsl(var(--terracotta))]"}`}>{p.name}</div>
              <div className="mt-3 flex items-baseline gap-1">
                <span className="text-4xl font-display font-light">{p.price}</span>
                {p.price !== "Custom" && <span className={`text-sm ${p.highlight ? "text-white/70" : "text-[hsl(var(--text-muted))]"}`}>/mo</span>}
              </div>
              <p className={`mt-2 text-sm ${p.highlight ? "text-white/80" : "text-[hsl(var(--text-muted))]"}`}>{p.blurb}</p>
              <ul className="mt-6 space-y-2 text-sm flex-1">
                {p.features.map((f) => (
                  <li key={f} className="flex items-start gap-2">
                    <Check className={`size-4 mt-0.5 ${p.highlight ? "text-white" : "text-[hsl(var(--success))]"}`} />{f}
                  </li>
                ))}
              </ul>
              <Link to="/register" className={`mt-6 h-11 rounded-xl text-sm font-semibold inline-flex items-center justify-center ${p.highlight ? "bg-white text-[hsl(var(--brand))]" : "border border-[hsl(var(--border))] hover:bg-[hsl(var(--bg-alt))]"}`} data-testid={`plan-${p.name.toLowerCase()}-cta`}>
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
    <section className="py-20">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <SectionHeader eyebrow="Loved by clinicians" title="Trusted by doctors and patients alike." />
        <div className="mt-12 grid grid-cols-1 md:grid-cols-3 gap-6">
          {TESTIMONIALS.map((t) => (
            <div key={t.n} className="bg-white border border-[hsl(var(--border))] rounded-3xl p-7 hover-lift">
              <div className="flex gap-0.5 text-[hsl(var(--ochre))]">{Array.from({ length: 5 }).map((_, i) => <Star key={i} className="size-4 fill-current" />)}</div>
              <p className="mt-5 text-base leading-relaxed">"{t.q}"</p>
              <div className="mt-6 flex items-center gap-3">
                <div className="size-10 rounded-full brand-gradient grid place-items-center text-white font-semibold">{t.n.split(" ").map((x) => x[0]).slice(0, 2).join("")}</div>
                <div>
                  <div className="text-sm font-semibold">{t.n}</div>
                  <div className="text-xs text-[hsl(var(--text-muted))]">{t.r}</div>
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
    <section id="faq" className="py-20">
      <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8">
        <div className="text-center">
          <div className="eyebrow">FAQ</div>
          <h2 className="mt-3 font-display text-3xl sm:text-4xl lg:text-5xl font-light tracking-tighter">Frequently asked.</h2>
        </div>
        <div className="mt-10 space-y-3">
          {FAQ.map((f, i) => {
            const isOpen = open === i;
            return (
              <div key={f.q} className="bg-white border border-[hsl(var(--border))] rounded-2xl overflow-hidden">
                <button onClick={() => setOpen(isOpen ? null : i)} className="w-full flex items-center justify-between p-5 text-left" data-testid={`faq-${i}`}>
                  <span className="font-semibold">{f.q}</span>
                  <ChevronDown className={`size-4 transition-transform ${isOpen ? "rotate-180" : ""}`} />
                </button>
                {isOpen && <div className="px-5 pb-5 text-sm text-[hsl(var(--text-muted))] leading-relaxed">{f.a}</div>}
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
    <section className="py-20">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="relative overflow-hidden rounded-[40px] p-12 sm:p-16 brand-gradient text-white">
          <h2 className="font-display text-3xl sm:text-5xl font-light tracking-tighter max-w-2xl">Take five minutes. Get clarity for life.</h2>
          <p className="mt-4 text-white/80 text-lg max-w-2xl">Join millions who use AI Clinic every week to make calmer, smarter health decisions.</p>
          <div className="mt-8 flex flex-col sm:flex-row gap-3">
            <Link to="/register" className="inline-flex h-12 items-center justify-center gap-2 px-6 rounded-2xl bg-white text-[hsl(var(--brand))] font-semibold hover:scale-[1.02] transition" data-testid="cta-register">
              Create free account <ArrowRight className="size-4" />
            </Link>
            <a href="#features" className="inline-flex h-12 items-center justify-center px-6 rounded-2xl border border-white/30 bg-white/10 font-semibold backdrop-blur hover:bg-white/20">Tour the platform</a>
          </div>
        </div>
      </div>
    </section>
  );
}

function Footer() {
  return (
    <footer className="pt-12 pb-10">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="glass-strong rounded-3xl p-10 grid grid-cols-2 md:grid-cols-5 gap-8">
          <div className="col-span-2">
            <div className="flex items-center gap-2.5">
              <div className="size-9 rounded-xl brand-gradient grid place-items-center text-white font-bold">AC</div>
              <span className="font-display font-semibold text-lg">AI Clinic</span>
            </div>
            <p className="mt-4 text-sm text-[hsl(var(--text-muted))] max-w-xs">The premium AI healthcare ecosystem. Calm. Clinical. Always with you.</p>
            <div className="mt-6 flex items-center gap-2 text-xs text-[hsl(var(--text-muted))]">
              <ShieldCheck className="size-4 text-[hsl(var(--success))]" /> HIPAA · SOC 2 · GDPR
            </div>
          </div>
          {[
            { h: "Product", items: ["Assessments", "Reports", "Imaging", "Telemedicine"] },
            { h: "Company", items: ["About", "Clinical team", "Careers", "Press"] },
            { h: "Legal", items: ["Privacy", "Terms", "Security", "Contact"] },
          ].map((col) => (
            <div key={col.h}>
              <div className="text-[10px] font-bold uppercase tracking-[0.25em] text-[hsl(var(--text-primary))]">{col.h}</div>
              <ul className="mt-4 space-y-2 text-sm text-[hsl(var(--text-muted))]">{col.items.map((i) => <li key={i} className="hover:text-[hsl(var(--text-primary))] cursor-pointer">{i}</li>)}</ul>
            </div>
          ))}
        </div>
        <div className="mt-6 text-center text-xs text-[hsl(var(--text-muted))]">© 2026 AI Clinic Systems · Built for a calmer way to be healthy.</div>
      </div>
    </footer>
  );
}
