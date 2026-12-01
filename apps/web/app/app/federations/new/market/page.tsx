import { WizardStepHeader } from "../_shared/wizard-step-header";
import { OperationsWizard } from "./_components/operations-wizard";

export default function FederationOperationsStepPage() {
  return (
    <div className="py-4 flex flex-col gap-4">
      <WizardStepHeader
        currentStep={4}
        badgeLabel="Operação & Mercado"
        title="Operação &"
        highlight="Mercado"
        description="Centralize as regras operacionais e de mercado da federação: registro de resultados, prazos e W.O., disciplina, treinos, propostas e listagens, janelas de transferências, padrões de leilão, empréstimos e cláusula de rescisão."
      />
      <OperationsWizard />
    </div>
  );
}
