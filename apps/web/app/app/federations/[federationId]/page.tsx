import { Suspense } from "react";
import { getCatalogOnboardingScenarioById } from "./onboarding/_components/onboarding-mock-data";
import { FederationHubShell } from "./_components/federation-hub-shell";
import type { FederationHubTabKey } from "./_components/federation-hub-tabs-content";

interface FederationHubPageProps {
  params: Promise<{ federationId: string }>;
  searchParams: Promise<{ tab?: string }>;
}

function parseInitialTab(tab?: string): FederationHubTabKey {
  if (
    tab === "squad" ||
    tab === "matches" ||
    tab === "competitions" ||
    tab === "finances"
  ) {
    return tab;
  }
  return "overview";
}

export default async function FederationHubPage({
  params,
  searchParams,
}: FederationHubPageProps) {
  const { federationId } = await params;
  const { tab } = await searchParams;
  const initialScenario = getCatalogOnboardingScenarioById(federationId);

  return (
    <Suspense fallback={null}>
      <FederationHubShell
        federationId={federationId}
        initialScenario={initialScenario}
        initialTab={parseInitialTab(tab)}
      />
    </Suspense>
  );
}
