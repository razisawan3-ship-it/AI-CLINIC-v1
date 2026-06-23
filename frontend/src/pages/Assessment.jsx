import { useState } from "react";
import AppLayout from "@/components/AppLayout";
import MCQInterview from "@/components/MCQInterview";
import { ArrowRight, Sparkle, ChevronRight, ChevronLeft, Stethoscope } from "lucide-react";

const STEPS = ["About you", "Reason", "History"];

export default function Assessment() {
  const [step, setStep] = useState(0);
  const [demo, setDemo] = useState({
    age: 30, gender: "female", chief_complaint: "",
    allergies: "", medications: "", conditions: "",
  });
  const [launched, setLaunched] = useState(false);

  if (launched) {
    return (
      <AppLayout title="AI Assessment">
        <MCQInterview
          module="assessment"
          title="AI Clinical Assessment"
          subtitle="A guided interview tailored to your context. Pick options — no typing needed until the optional final step."
          chiefComplaint={demo.chief_complaint}
          context={{
            age: parseInt(demo.age, 10),
            gender: demo.gender,
            allergies: demo.allergies.split(",").map((s) => s.trim()).filter(Boolean),
            medications: demo.medications.split(",").map((s) => s.trim()).filter(Boolean),
            conditions: demo.conditions.split(",").map((s) => s.trim()).filter(Boolean),
          }}
        />
      </AppLayout>
    );
  }

  const canNext =
    (step === 0 && demo.age && demo.gender) ||
    (step === 1 && demo.chief_complaint.trim().length > 2) ||
    step === 2;

  return (
    <AppLayout title="AI Assessment">
      <div className="max-w-3xl mx-auto">
        <div className="mb-5">
          <div className="text-xs font-bold uppercase tracking-widest text-primary">Pre-interview intake</div>
          <h2 className="mt-1 text-3xl font-bold tracking-tight">Set up your <span className="gradient-text">AI assessment</span></h2>
          <p className="text-sm text-muted-foreground mt-1">Three quick steps so the AI has clinical context. The actual interview is multiple-choice.</p>
        </div>

        {/* progress */}
        <div className="glass rounded-2xl p-4 mb-5 flex items-center gap-3">
          {STEPS.map((s, i) => (
            <div key={s} className={`flex-1 h-1.5 rounded-full ${i <= step ? "gradient-brand" : "bg-border"}`} />
          ))}
          <div className="text-[10px] font-bold uppercase tracking-widest text-primary ml-3 whitespace-nowrap">Step {step + 1} of {STEPS.length}</div>
        </div>

        <div className="glass-strong rounded-3xl p-6 lg:p-8" data-testid="assess-intake">
          {step === 0 && (
            <div>
              <div className="text-[10px] font-bold uppercase tracking-widest text-primary mb-1">About you</div>
              <h3 className="text-xl lg:text-2xl font-bold">Tell the AI about yourself</h3>
              <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Field label="Age">
                  <input type="number" min={1} max={120} value={demo.age} onChange={(e) => setDemo({ ...demo, age: e.target.value })} className={inp} data-testid="assess-age" />
                </Field>
                <Field label="Sex assigned at birth">
                  <select value={demo.gender} onChange={(e) => setDemo({ ...demo, gender: e.target.value })} className={inp} data-testid="assess-gender">
                    <option value="female">Female</option>
                    <option value="male">Male</option>
                    <option value="intersex">Intersex / Other</option>
                    <option value="prefer_not_to_say">Prefer not to say</option>
                  </select>
                </Field>
              </div>
            </div>
          )}

          {step === 1 && (
            <div>
              <div className="text-[10px] font-bold uppercase tracking-widest text-primary mb-1">Reason for visit</div>
              <h3 className="text-xl lg:text-2xl font-bold">In one short line — what brings you here?</h3>
              <p className="mt-2 text-sm text-muted-foreground">Just a phrase. Example: "chest pain since this morning", "rash on right arm", "persistent cough".</p>
              <input
                value={demo.chief_complaint}
                onChange={(e) => setDemo({ ...demo, chief_complaint: e.target.value })}
                placeholder="Chief complaint…"
                className="mt-5 w-full rounded-2xl border border-border bg-card px-4 h-12 text-base focus:outline-none focus:ring-2 focus:ring-primary/30"
                data-testid="assess-complaint"
              />
            </div>
          )}

          {step === 2 && (
            <div>
              <div className="text-[10px] font-bold uppercase tracking-widest text-primary mb-1">Medical history</div>
              <h3 className="text-xl lg:text-2xl font-bold">Anything ongoing the AI should know?</h3>
              <p className="mt-2 text-sm text-muted-foreground">Optional. Comma-separated. Leave blank if none.</p>
              <div className="mt-5 space-y-3">
                <Field label="Allergies">
                  <input value={demo.allergies} onChange={(e) => setDemo({ ...demo, allergies: e.target.value })} className={inp} placeholder="e.g. penicillin, peanuts" data-testid="assess-allergies" />
                </Field>
                <Field label="Current medications">
                  <input value={demo.medications} onChange={(e) => setDemo({ ...demo, medications: e.target.value })} className={inp} placeholder="e.g. metformin 500mg, aspirin" data-testid="assess-medications" />
                </Field>
                <Field label="Chronic conditions">
                  <input value={demo.conditions} onChange={(e) => setDemo({ ...demo, conditions: e.target.value })} className={inp} placeholder="e.g. asthma, hypertension" data-testid="assess-conditions" />
                </Field>
              </div>
            </div>
          )}

          <div className="mt-7 flex items-center gap-3">
            <button onClick={() => setStep((s) => Math.max(0, s - 1))} disabled={step === 0} className="h-11 px-4 rounded-xl bg-card border border-border text-sm font-semibold inline-flex items-center gap-1.5 disabled:opacity-40" data-testid="assess-back">
              <ChevronLeft className="size-4" /> Back
            </button>
            <div className="flex-1" />
            {step < STEPS.length - 1 ? (
              <button onClick={() => setStep((s) => s + 1)} disabled={!canNext} className="h-11 px-6 rounded-xl gradient-brand text-white font-semibold text-sm shadow-glow inline-flex items-center gap-2 disabled:opacity-50" data-testid="assess-next">
                Next <ChevronRight className="size-4" />
              </button>
            ) : (
              <button onClick={() => setLaunched(true)} className="h-11 px-6 rounded-xl gradient-brand text-white font-semibold text-sm shadow-glow inline-flex items-center gap-2" data-testid="assess-launch">
                <Stethoscope className="size-4" /> Start guided interview <ArrowRight className="size-4" />
              </button>
            )}
          </div>
        </div>

        <div className="mt-6 glass rounded-2xl p-4 flex items-start gap-3 text-sm">
          <div className="size-9 rounded-xl gradient-brand grid place-items-center text-white shrink-0"><Sparkle className="size-4" /></div>
          <div>
            <div className="font-semibold">What happens next</div>
            <div className="text-xs text-muted-foreground mt-0.5">The AI will ask 5-7 short multiple-choice questions tailored to your reason. You can add an optional note only at the end.</div>
          </div>
        </div>
      </div>
    </AppLayout>
  );
}

function Field({ label, children }) {
  return (
    <label className="block">
      <div className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground mb-1">{label}</div>
      {children}
    </label>
  );
}

const inp = "w-full h-11 rounded-xl border border-border bg-card px-3 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30";
