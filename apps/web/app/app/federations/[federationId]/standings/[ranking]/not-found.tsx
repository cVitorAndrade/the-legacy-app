import { FederationRouteNotFoundCard } from "../../../../../../components/federation-route-feedback";

export default function FederationStandingRankingNotFound() {
  return (
    <FederationRouteNotFoundCard
      title="Ranking Não Encontrado"
      description="Este ranking individual ou federação não foi encontrado ou você não possui permissão para acessá-lo."
    />
  );
}
