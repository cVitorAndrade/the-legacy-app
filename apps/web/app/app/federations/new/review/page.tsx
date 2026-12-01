import { WizardStepHeader } from "../_shared/wizard-step-header";
import { ReviewWizard } from "./_components/review-wizard";

export default function FederationReviewStepPage() {
  return (
    <div className="flex flex-col gap-4 py-4">
      <WizardStepHeader
        currentStep={6}
        badgeLabel="Revisão & Deploy"
        title="Revisão &"
        highlight="Deploy"
        description="Defina a identidade pública e o modo de lançamento da federação, audite em um dossiê unificado todas as regras dos passos anteriores, valide a integridade cruzada da temporada e publique sua liga de PES 6."
      />
      <ReviewWizard />
    </div>
  );
}
