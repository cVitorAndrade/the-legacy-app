"use client";

import { FederationRouteErrorCard } from "../../../../../components/federation-route-feedback";

interface FederationMatchesErrorProps {
  reset: () => void;
}

export default function FederationMatchesError({
  reset,
}: FederationMatchesErrorProps) {
  return (
    <FederationRouteErrorCard
      title="Erro Inesperado na Central de Jogos"
      description="Não foi possível carregar os dados de partidas desta federação neste momento. Tente novamente ou volte para suas federações."
      onRetry={reset}
    />
  );
}
