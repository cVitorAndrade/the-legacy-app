import type { PositionCategory } from "../../../../../types/players";
import { resolveDraftPositionCategory } from "../draft/_components/draft-types";

export const DEFAULT_EXCLUDED_POOL_IDS: ReadonlySet<string> = new Set([
  "166",
  "167",
  "168",
  "169",
  "170",
  "171",
  "172",
  "173",
  "174",
  "175",
]);

export const DEFAULT_INITIAL_CLUBS_COUNT = 6;
const LARGE_OPT_CATALOG_THRESHOLD = 300;

interface DefaultPoolCandidate {
  id: string;
  position: string;
  overall: number;
}

const DEFAULT_TIER_QUOTAS: ReadonlyArray<{
  min: number;
  max: number;
  byCategory: Record<PositionCategory, number>;
}> = [
  {
    min: 90,
    max: 99,
    byCategory: { GK: 4, DEF: 6, MID: 8, FWD: 6 },
  },
  {
    min: 85,
    max: 89,
    byCategory: { GK: 6, DEF: 14, MID: 18, FWD: 10 },
  },
  {
    min: 80,
    max: 84,
    byCategory: { GK: 6, DEF: 18, MID: 24, FWD: 12 },
  },
  {
    min: 70,
    max: 79,
    byCategory: { GK: 8, DEF: 22, MID: 26, FWD: 12 },
  },
];

export function selectDefaultCatalogClubIds(
  clubs: ReadonlyArray<{ id: string }>,
  targetCount = DEFAULT_INITIAL_CLUBS_COUNT,
): string[] {
  if (clubs.length === 0) return [];
  return clubs.slice(0, Math.min(targetCount, clubs.length)).map((club) => club.id);
}

/**
 * Seleciona uma fatia inicial balanceada e determinística de jogadores a partir
 * de um catálogo OPT completo (ex: 4.690 atletas do PES 6) para que o Passo 01
 * inicie 100% válido nas cotas de posição e faixas de OVR com folga para leilão.
 * Para catálogos pequenos (fixtures/testes), mantém o comportamento clássico.
 */
export function selectDefaultCatalogPlayerIds<T extends DefaultPoolCandidate>(
  allPlayers: readonly T[],
): string[] {
  if (allPlayers.length === 0) return [];

  if (allPlayers.length <= LARGE_OPT_CATALOG_THRESHOLD) {
    return allPlayers
      .filter((player) => !DEFAULT_EXCLUDED_POOL_IDS.has(player.id))
      .map((player) => player.id);
  }

  const sorted = [...allPlayers].sort((a, b) => {
    if (b.overall !== a.overall) return b.overall - a.overall;
    return a.id.localeCompare(b.id, "en", { numeric: true });
  });

  const selectedIds: string[] = [];
  const selectedSet = new Set<string>();

  for (const tier of DEFAULT_TIER_QUOTAS) {
    const remaining: Record<PositionCategory, number> = { ...tier.byCategory };
    const tierOverflow: T[] = [];

    for (const player of sorted) {
      if (selectedSet.has(player.id)) continue;
      if (player.overall < tier.min || player.overall > tier.max) continue;

      const category = resolveDraftPositionCategory(player.position);
      if (!category) continue;

      if (remaining[category] > 0) {
        selectedSet.add(player.id);
        selectedIds.push(player.id);
        remaining[category] -= 1;
      } else {
        tierOverflow.push(player);
      }
    }

    // Se alguma posição específica faltou nessa faixa de OVR, completa a cota da faixa com atletas da mesma faixa
    const missingInTier =
      remaining.GK + remaining.DEF + remaining.MID + remaining.FWD;
    if (missingInTier > 0) {
      for (const player of tierOverflow.slice(0, missingInTier)) {
        selectedSet.add(player.id);
        selectedIds.push(player.id);
      }
    }
  }

  return selectedIds;
}

export function getDefaultSelectedPlayers<T extends { id: string }>(
  allPlayers: readonly T[],
): T[] {
  return allPlayers.filter(
    (player) => !DEFAULT_EXCLUDED_POOL_IDS.has(player.id),
  );
}

export function getDefaultSelectedPlayerIds<T extends { id: string }>(
  allPlayers: readonly T[],
): string[] {
  return getDefaultSelectedPlayers(allPlayers).map((player) => player.id);
}
