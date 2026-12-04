import { Suspense } from "react";
import { getCatalogOnboardingScenarioById } from "../onboarding/_components/onboarding-mock-data";
import { FinancesPageShell } from "./_components/finances-page-shell";

interface FederationFinancesPageProps {
  params: Promise<{ federationId: string }>;
  searchParams: Promise<{ tab?: string }>;
}

export default async function FederationFinancesPage({
  params,
  searchParams,
}: FederationFinancesPageProps) {
  const { federationId } = await params;
  const { tab } = await searchParams;
  const initialScenario = getCatalogOnboardingScenarioById(federationId);

  return (
    <Suspense
      fallback={
        <div
          aria-busy="true"
          aria-label="Carregando Gestão Financeira"
          className="flex flex-col gap-5 pb-10 pt-4"
        >
          <div className="h-44 rounded-2xl border border-border/60 bg-bento-card/80 motion-safe:animate-pulse" />
        </div>
      }
    >
      <FinancesPageShell
        key={federationId}
        federationId={federationId}
        initialScenario={initialScenario}
        initialTab={tab ?? null}
      />
    </Suspense>
  );
}
