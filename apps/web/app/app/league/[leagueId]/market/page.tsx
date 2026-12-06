import { Suspense } from "react";
import { getCatalogOnboardingScenarioById } from "../../../federations/[federationId]/onboarding/_components/onboarding-mock-data";
import { MarketPageShell } from "./_components/market-page-shell";

interface LeagueMarketPageProps {
  params: Promise<{ leagueId: string }>;
  searchParams: Promise<{ tab?: string }>;
}

export default async function MarketPage({
  params,
  searchParams,
}: LeagueMarketPageProps) {
  const { leagueId } = await params;
  const { tab } = await searchParams;
  const initialScenario = getCatalogOnboardingScenarioById(leagueId);

  return (
    <Suspense
      fallback={
        <div
          aria-busy="true"
          aria-label="Carregando Mercado e Leilões"
          className="flex flex-col gap-5 pb-10"
        >
          <div className="h-56 rounded-2xl border border-border/60 bg-bento-card/80 motion-safe:animate-pulse" />
        </div>
      }
    >
      <MarketPageShell
        key={leagueId}
        leagueId={leagueId}
        initialScenario={initialScenario}
        initialTab={tab ?? null}
      />
    </Suspense>
  );
}
