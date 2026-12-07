import { fetchDefaultOptCatalogServer } from "../../../../../lib/option-file.api";
import { WizardStepHeader } from "../_shared/wizard-step-header";
import { DraftWizard } from "./_components/draft-wizard";

export const dynamic = "force-dynamic";

export default async function FederationDraftStepPage() {
  const initialCatalog = await fetchDefaultOptCatalogServer();

  return (
    <div className="py-4 flex flex-col gap-4">
      <WizardStepHeader
        currentStep={5}
        badgeLabel="Sorteio do Draft"
        title="Sorteio do"
        highlight="Draft"
        description="Configure o modelo de distribuição dos elencos, defina a ordem dos clubes e a política de equilíbrio de Overall, audite em tempo real o cumprimento de todas as regras do Passo 01 e simule ou trave o sorteio por seed reproduzível."
      />
      <DraftWizard initialCatalog={initialCatalog} />
    </div>
  );
}
