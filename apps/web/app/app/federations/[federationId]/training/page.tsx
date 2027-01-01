import { Suspense } from "react";
import FederationTrainingLoading from "./loading";
import { TrainingPageShell } from "./_components/training-page-shell";

interface FederationTrainingPageProps {
  params: Promise<{ federationId: string }>;
}

export default async function FederationTrainingPage({
  params,
}: FederationTrainingPageProps) {
  const { federationId } = await params;

  return (
    <Suspense fallback={<FederationTrainingLoading />}>
      <TrainingPageShell key={federationId} federationId={federationId} />
    </Suspense>
  );
}
