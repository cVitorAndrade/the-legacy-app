import { fetchDefaultOptCatalogServer } from "../../../../../lib/option-file.api";
import { WizardStepHeader } from "../_shared/wizard-step-header";
import { FinancesWizard } from "./_components/finances-wizard";

export const dynamic = "force-dynamic";

export default async function FederationFinancesStepPage() {
  const initialCatalog = await fetchDefaultOptCatalogServer();

  return (
    <div className="py-4 flex flex-col gap-4">
      <WizardStepHeader
        currentStep={3}
        badgeLabel="Economia da Federação"
        title="Orçamento &"
        highlight="Premiações"
        description="Estruture o orçamento inicial dos clubes, gastos e saldo, salários por Overall, bônus por partida, premiações de fim de temporada, regras de controle e parâmetros avançados da economia."
      />
      <FinancesWizard initialCatalog={initialCatalog} />
    </div>
  );
}
