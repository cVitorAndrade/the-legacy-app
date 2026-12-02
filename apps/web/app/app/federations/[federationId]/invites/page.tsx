import { getCatalogOnboardingScenarioById } from "../onboarding/_components/onboarding-mock-data";
import { FederationInvitesShell } from "./_components/federation-invites-shell";

interface FederationInvitesPageProps {
  params: Promise<{ federationId: string }>;
}

export default async function FederationInvitesPage({
  params,
}: FederationInvitesPageProps) {
  const { federationId } = await params;
  const initialScenario = getCatalogOnboardingScenarioById(federationId);

  return (
    <FederationInvitesShell
      federationId={federationId}
      initialScenario={initialScenario}
    />
  );
}
