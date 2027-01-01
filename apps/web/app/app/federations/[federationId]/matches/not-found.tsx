import { FederationRouteNotFoundCard } from "../../../../../components/federation-route-feedback";

export default function FederationMatchesNotFound() {
  return (
    <FederationRouteNotFoundCard
      title="Central de Jogos Não Encontrada"
      description="Esta federação não foi encontrada ou você não possui permissão para acessar suas partidas."
    />
  );
}
