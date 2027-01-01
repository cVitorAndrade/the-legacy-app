import { FederationRouteNotFoundCard } from "../../../../../components/federation-route-feedback";

export default function FederationStandingsNotFound() {
  return (
    <FederationRouteNotFoundCard
      title="Classificação Não Encontrada"
      description="Esta federação ou competição não foi encontrada ou você não possui permissão para acessá-la."
    />
  );
}
