import { Suspense } from "react";
import { getCatalogOnboardingScenarioById } from "../onboarding/_components/onboarding-mock-data";
import { MatchesPageShell } from "./_components/matches-page-shell";

interface FederationMatchesPageProps {
  params: Promise<{ federationId: string }>;
  searchParams: Promise<{ competition?: string; tab?: string }>;
}

export default async function FederationMatchesPage({
  params,
  searchParams,
}: FederationMatchesPageProps) {
  const { federationId } = await params;
  const { competition, tab } = await searchParams;
  const initialScenario = getCatalogOnboardingScenarioById(federationId);

  return (
    <Suspense
      fallback={
        <div
          aria-busy="true"
          aria-label="Carregando Central de Jogos"
          className="flex flex-col gap-5 pb-10 pt-4"
        >
          <div className="h-44 rounded-2xl border border-border/60 bg-bento-card/80 motion-safe:animate-pulse" />
        </div>
      }
    >
      <MatchesPageShell
        key={federationId}
        federationId={federationId}
        initialScenario={initialScenario}
        initialCompetitionId={competition ?? null}
        initialTab={tab ?? null}
      />
    </Suspense>
  );
}
