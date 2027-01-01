"use client";

import { FederationRouteErrorCard } from "../../../../../components/federation-route-feedback";

interface FederationStandingsErrorProps {
  reset: () => void;
}

export default function FederationStandingsError({
  reset,
}: FederationStandingsErrorProps) {
  return (
    <FederationRouteErrorCard
      title="Erro Inesperado na Classificação"
      description="Não foi possível carregar as competições e tabelas desta federação neste momento. Tente novamente ou volte para suas federações."
      onRetry={reset}
    />
  );
}
