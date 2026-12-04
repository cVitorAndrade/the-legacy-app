import { FederationSectionPlaceholder } from "../_components/federation-section-placeholder";
import { getCatalogOnboardingScenarioById } from "../onboarding/_components/onboarding-mock-data";

interface FederationTrainingPageProps {
  params: Promise<{ federationId: string }>;
}

export default async function FederationTrainingPage({
  params,
}: FederationTrainingPageProps) {
  const { federationId } = await params;
  const initialScenario = getCatalogOnboardingScenarioById(federationId);

  return (
    <FederationSectionPlaceholder
      federationId={federationId}
      section="training"
      initialScenario={initialScenario}
    />
  );
}
