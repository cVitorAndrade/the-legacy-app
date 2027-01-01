import { Suspense } from "react";
import { notFound } from "next/navigation";
import { isStandingRankingSlug } from "../../../../../../lib/competitions";
import FederationStandingRankingLoading from "./loading";
import { IndividualRankingShell } from "./_components/individual-ranking-shell";

interface FederationStandingRankingPageProps {
  params: Promise<{ federationId: string; ranking: string }>;
}

export default async function FederationStandingRankingPage({
  params,
}: FederationStandingRankingPageProps) {
  const { federationId, ranking } = await params;

  if (!isStandingRankingSlug(ranking)) {
    notFound();
  }

  return (
    <Suspense fallback={<FederationStandingRankingLoading />}>
      <IndividualRankingShell
        key={`${federationId}:${ranking}`}
        federationId={federationId}
        ranking={ranking}
      />
    </Suspense>
  );
}
