import AppLayout from "@/components/AppLayout";
import MCQInterview from "@/components/MCQInterview";

export default function SymptomChecker() {
  return (
    <AppLayout title="Symptom Checker">
      <MCQInterview
        module="symptom_checker"
        title="Symptom Checker"
        subtitle="A short guided interview — pick the choices that apply. No typing required."
      />
    </AppLayout>
  );
}
