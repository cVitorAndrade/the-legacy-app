import type { FederationBanner } from "./federation-banners-data";
import { FederationsCatalog } from "./federations-catalog";
import type { Federation } from "./federation-types";

interface FederationsGridProps {
  federations: Federation[];
  banners?: FederationBanner[];
}

export function FederationsGrid({
  federations,
  banners = [],
}: FederationsGridProps) {
  return <FederationsCatalog federations={federations} banners={banners} />;
}
