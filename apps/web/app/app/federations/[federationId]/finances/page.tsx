import { FederationSectionPlaceholder } from "../_components/federation-section-placeholder";
import { getCatalogOnboardingScenarioById } from "../onboarding/_components/onboarding-mock-data";

interface FederationFinancesPageProps {
  params: Promise<{ federationId: string }>;
}

export default async function FederationFinancesPage({
  params,
}: FederationFinancesPageProps) {
  const { federationId } = await params;
  const initialScenario = getCatalogOnboardingScenarioById(federationId);

  return (
    <FederationSectionPlaceholder
      federationId={federationId}
      section="finances"
      initialScenario={initialScenario}
    />
  );
}
