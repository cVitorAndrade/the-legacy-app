import { FederationRouteNotFoundCard } from "../../../../../components/federation-route-feedback";

export default function FederationMarketNotFound() {
  return (
    <FederationRouteNotFoundCard
      title="Mercado Não Encontrado"
      description="Esta federação não foi encontrada ou você não possui permissão para acessar seu mercado."
    />
  );
}
