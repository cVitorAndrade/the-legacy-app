import { Suspense } from "react";
import FederationStandingsLoading from "./loading";
import { StandingsPageShell } from "./_components/standings-page-shell";

interface FederationStandingsPageProps {
  params: Promise<{ federationId: string }>;
}

export default async function FederationStandingsPage({
  params,
}: FederationStandingsPageProps) {
  const { federationId } = await params;

  return (
    <Suspense fallback={<FederationStandingsLoading />}>
      <StandingsPageShell key={federationId} federationId={federationId} />
    </Suspense>
  );
}
