import { WizardStepHeader } from "../_shared/wizard-step-header";
import { CompetitionsWizard } from "./_components/competitions-wizard";

export default function FederationCompetitionsStepPage() {
  return (
    <div className="py-4 flex flex-col gap-4">
      <WizardStepHeader
        currentStep={2}
        badgeLabel="Configuração das Competições"
        title="Competições &"
        highlight="Formatos"
        description="Crie e estruture todas as ligas e copas oficiais da temporada. Defina divisões, formatos de pontos corridos e mata-mata, critérios de desempate, zonas de acesso e rebaixamento, regras de classificação para copas, calendário e homologação de partidas."
      />
      <CompetitionsWizard />
    </div>
  );
}
