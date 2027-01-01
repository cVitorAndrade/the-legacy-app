"use client";

import { FederationRouteErrorCard } from "../../../../../components/federation-route-feedback";

interface FederationTrainingErrorProps {
  reset: () => void;
}

export default function FederationTrainingError({
  reset,
}: FederationTrainingErrorProps) {
  return (
    <FederationRouteErrorCard
      title="Erro Inesperado no Centro de Treinos"
      description="Não foi possível carregar o Centro de Treinos desta federação neste momento. Tente novamente ou volte para suas federações."
      onRetry={reset}
    />
  );
}
