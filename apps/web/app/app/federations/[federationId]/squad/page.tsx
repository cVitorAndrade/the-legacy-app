import { Suspense } from "react";
import FederationSquadLoading from "./loading";
import { SquadPageShell } from "./_components/squad-page-shell";

interface FederationSquadPageProps {
  params: Promise<{ federationId: string }>;
}

export default async function FederationSquadPage({
  params,
}: FederationSquadPageProps) {
  const { federationId } = await params;

  return (
    <Suspense fallback={<FederationSquadLoading />}>
      <SquadPageShell key={federationId} federationId={federationId} />
    </Suspense>
  );
}
