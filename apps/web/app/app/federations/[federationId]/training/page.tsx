import { Suspense } from "react";
import { getCatalogOnboardingScenarioById } from "../onboarding/_components/onboarding-mock-data";
import { TrainingPageShell } from "./_components/training-page-shell";

interface FederationTrainingPageProps {
  params: Promise<{ federationId: string }>;
  searchParams: Promise<{ tab?: string }>;
}

export default async function FederationTrainingPage({
  params,
  searchParams,
}: FederationTrainingPageProps) {
  const { federationId } = await params;
  const { tab } = await searchParams;
  const initialScenario = getCatalogOnboardingScenarioById(federationId);

  return (
    <Suspense
      fallback={
        <div
          aria-busy="true"
          aria-label="Carregando Centro de Treinos"
          className="flex flex-col gap-5 pb-10 pt-4"
        >
          <div className="h-44 rounded-2xl border border-border/60 bg-bento-card/80 motion-safe:animate-pulse" />
        </div>
      }
    >
      <TrainingPageShell
        key={federationId}
        federationId={federationId}
        initialScenario={initialScenario}
        initialTab={tab ?? null}
      />
    </Suspense>
  );
}
