import { getCatalogOnboardingScenarioById } from "../onboarding/_components/onboarding-mock-data";
import { StandingsPageShell } from "./_components/standings-page-shell";

interface FederationStandingsPageProps {
  params: Promise<{ federationId: string }>;
  searchParams: Promise<{ competition?: string; division?: string }>;
}

export default async function FederationStandingsPage({
  params,
  searchParams,
}: FederationStandingsPageProps) {
  const { federationId } = await params;
  const { competition, division } = await searchParams;
  const initialScenario = getCatalogOnboardingScenarioById(federationId);

  return (
    <StandingsPageShell
      federationId={federationId}
      initialScenario={initialScenario}
      initialCompetitionId={competition ?? division ?? null}
    />
  );
}
