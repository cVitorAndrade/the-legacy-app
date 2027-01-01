"use client";

import { FederationRouteErrorCard } from "../../../../../../components/federation-route-feedback";

interface FederationStandingRankingErrorProps {
  reset: () => void;
}

export default function FederationStandingRankingError({
  reset,
}: FederationStandingRankingErrorProps) {
  return (
    <FederationRouteErrorCard
      title="Erro Inesperado nos Rankings"
      description="Não foi possível carregar os rankings individuais desta federação neste momento. Tente novamente ou volte para suas federações."
      onRetry={reset}
    />
  );
}
