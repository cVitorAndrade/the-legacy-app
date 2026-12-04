import { FederationSectionPlaceholder } from "../_components/federation-section-placeholder";
import { getCatalogOnboardingScenarioById } from "../onboarding/_components/onboarding-mock-data";

interface FederationMatchesPageProps {
  params: Promise<{ federationId: string }>;
}

export default async function FederationMatchesPage({
  params,
}: FederationMatchesPageProps) {
  const { federationId } = await params;
  const initialScenario = getCatalogOnboardingScenarioById(federationId);

  return (
    <FederationSectionPlaceholder
      federationId={federationId}
      section="matches"
      initialScenario={initialScenario}
    />
  );
}
