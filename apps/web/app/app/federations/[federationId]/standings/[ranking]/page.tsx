import { notFound } from "next/navigation";
import { getCatalogOnboardingScenarioById } from "../../onboarding/_components/onboarding-mock-data";
import { isStandingRankingSlug } from "../_components/standings-engine";
import { IndividualRankingShell } from "./_components/individual-ranking-shell";

interface FederationStandingRankingPageProps {
  params: Promise<{ federationId: string; ranking: string }>;
  searchParams: Promise<{ competition?: string; division?: string }>;
}

export default async function FederationStandingRankingPage({
  params,
  searchParams,
}: FederationStandingRankingPageProps) {
  const { federationId, ranking } = await params;
  const { competition, division } = await searchParams;

  if (!isStandingRankingSlug(ranking)) {
    notFound();
  }

  const initialScenario = getCatalogOnboardingScenarioById(federationId);

  return (
    <IndividualRankingShell
      federationId={federationId}
      ranking={ranking}
      initialScenario={initialScenario}
      initialCompetitionId={competition ?? division ?? null}
    />
  );
}
