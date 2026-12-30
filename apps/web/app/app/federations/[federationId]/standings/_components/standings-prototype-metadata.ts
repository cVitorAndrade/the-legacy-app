import { FEDERATIONS_MOCK_DATA } from "../../../_components/federation-mock-data";
import type { FederationCatalogMetadata } from "../../../../../../types/federation-dashboard";

/**
 * Helper temporário isolado ao protótipo `/standings` (removido no Bloco 7C).
 * Mantém o bundle de `/app` 100% livre de `FEDERATIONS_MOCK_DATA` (`A02-17`).
 */
export function getPrototypeStandingsCatalogMetadata(
  federationId: string,
): FederationCatalogMetadata {
  const catalogItem = FEDERATIONS_MOCK_DATA.find(
    (item) => item.id === federationId,
  );
  if (!catalogItem) {
    return {
      description: null,
      established: null,
      verified: false,
      connectionType: null,
      economyModel: null,
      scheduleCadence: null,
      competitions: [],
      rules: [],
    };
  }

  return {
    description: catalogItem.description,
    established: catalogItem.established,
    verified: catalogItem.verified,
    connectionType: catalogItem.details?.connectionType ?? null,
    economyModel: catalogItem.details?.economyModel ?? null,
    scheduleCadence: catalogItem.details?.scheduleCadence ?? null,
    competitions: catalogItem.details?.competitions ?? [],
    rules: catalogItem.details?.rules ?? [],
  };
}
