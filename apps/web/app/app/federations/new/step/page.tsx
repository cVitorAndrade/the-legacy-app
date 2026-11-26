import { CompetitionsWizard } from "./_components/competitions-wizard";
import { StepHeader } from "./_components/step-header";

export default function FederationCompetitionsStepPage() {
  return (
    <div className="py-4 flex flex-col gap-4">
      <StepHeader currentStep={2} />
      <CompetitionsWizard />
    </div>
  );
}
