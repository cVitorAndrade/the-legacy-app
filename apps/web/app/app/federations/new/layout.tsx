import type { ReactNode } from "react";
import { WizardOptCatalogProvider } from "./_shared/wizard-opt-catalog-provider";

/**
 * Layout compartilhado de todos os 6 passos do Wizard (`/app/federations/new/*`).
 * Mantém o catálogo OPT carregado em memória 1 única vez durante toda a jornada (`A03-12`).
 */
export default function NewFederationWizardLayout({
  children,
}: {
  children: ReactNode;
}) {
  return <WizardOptCatalogProvider>{children}</WizardOptCatalogProvider>;
}
