import { Step1Header } from "./_components/step1-header";
import { DraftSetupWizard } from "./_components/draft-setup-wizard";

export default function CreateNewFederationPage() {
  return (
    <div className="py-4 flex flex-col gap-4">
      <Step1Header currentStep={1} />
      <DraftSetupWizard />
    </div>
  );
}
