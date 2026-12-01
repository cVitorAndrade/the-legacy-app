import { ClubOnboardingShell } from "./_components/club-onboarding-shell";
import { getCatalogOnboardingScenarioById } from "./_components/onboarding-mock-data";

interface FederationClubOnboardingPageProps {
  params: Promise<{ federationId: string }>;
}

export default async function FederationClubOnboardingPage({
  params,
}: FederationClubOnboardingPageProps) {
  const { federationId } = await params;
  const initialScenario = getCatalogOnboardingScenarioById(federationId);

  return (
    <ClubOnboardingShell
      federationId={federationId}
      initialScenario={initialScenario}
    />
  );
}
