import { Suspense } from "react";
import FederationMatchesLoading from "./loading";
import { MatchesPageShell } from "./_components/matches-page-shell";

interface FederationMatchesPageProps {
  params: Promise<{ federationId: string }>;
}

export default async function FederationMatchesPage({
  params,
}: FederationMatchesPageProps) {
  const { federationId } = await params;

  return (
    <Suspense fallback={<FederationMatchesLoading />}>
      <MatchesPageShell key={federationId} federationId={federationId} />
    </Suspense>
  );
}
