import { Suspense } from "react";
import FederationFinancesLoading from "./loading";
import { FinancesPageShell } from "./_components/finances-page-shell";

interface FederationFinancesPageProps {
  params: Promise<{ federationId: string }>;
}

export default async function FederationFinancesPage({
  params,
}: FederationFinancesPageProps) {
  const { federationId } = await params;

  return (
    <Suspense fallback={<FederationFinancesLoading />}>
      <FinancesPageShell key={federationId} federationId={federationId} />
    </Suspense>
  );
}
