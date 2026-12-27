import { WizardStepHeader } from "../_shared/wizard-step-header";
import { DraftSetupWizard } from "./_components/draft-setup-wizard";

export default function FederationSetupStepPage() {
  return (
    <div className="py-4 flex flex-col gap-4">
      <WizardStepHeader
        currentStep={1}
        badgeLabel="Preparação do Draft"
        title="Setup de Base &"
        highlight="Regras"
        description="Importe o Option File para carregar os clubes e a pool de jogadores participantes. Configure a estrutura tática dos plantéis, estabeleça restrições de distribuição por Overall e valide o cenário ideal antes de avançar para as competições e executar o sorteio oficial."
      />
      <DraftSetupWizard />
    </div>
  );
}
