"use client";

import { FederationRouteErrorCard } from "../../../../../components/federation-route-feedback";

interface FederationMarketErrorProps {
  reset: () => void;
}

export default function FederationMarketError({
  reset,
}: FederationMarketErrorProps) {
  return (
    <FederationRouteErrorCard
      title="Erro Inesperado no Mercado"
      description="Não foi possível carregar o Mercado e Leilões desta federação neste momento. Tente novamente ou volte para suas federações."
      onRetry={reset}
    />
  );
}
