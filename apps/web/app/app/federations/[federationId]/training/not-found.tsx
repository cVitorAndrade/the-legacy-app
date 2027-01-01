import { FederationRouteNotFoundCard } from "../../../../../components/federation-route-feedback";

export default function FederationTrainingNotFound() {
  return (
    <FederationRouteNotFoundCard
      title="Centro de Treinos Não Encontrado"
      description="Esta federação não foi encontrada ou você não possui permissão para acessar seu Centro de Treinos."
    />
  );
}
