import { FederationSectionPlaceholder } from "../_components/federation-section-placeholder";
import { getCatalogOnboardingScenarioById } from "../onboarding/_components/onboarding-mock-data";

interface FederationSquadPageProps {
  params: Promise<{ federationId: string }>;
}

export default async function FederationSquadPage({
  params,
}: FederationSquadPageProps) {
  const { federationId } = await params;
  const initialScenario = getCatalogOnboardingScenarioById(federationId);

  return (
    <FederationSectionPlaceholder
      federationId={federationId}
      section="squad"
      initialScenario={initialScenario}
    />
  );
}
