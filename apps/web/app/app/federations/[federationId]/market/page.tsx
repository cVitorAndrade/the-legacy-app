import { Suspense } from "react";
import FederationMarketLoading from "./loading";
import { MarketPageShell } from "./_components/market-page-shell";

interface FederationMarketPageProps {
  params: Promise<{ federationId: string }>;
}

export default async function MarketPage({
  params,
}: FederationMarketPageProps) {
  const { federationId } = await params;

  return (
    <Suspense fallback={<FederationMarketLoading />}>
      <MarketPageShell key={federationId} federationId={federationId} />
    </Suspense>
  );
}
