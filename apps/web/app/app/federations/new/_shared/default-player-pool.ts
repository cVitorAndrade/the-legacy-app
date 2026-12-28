import { MAX_OVR, MIN_OVR, resolvePes6PositionCategory } from "@repo/contracts";
import type { PositionCategory } from "../../../../../types/players";

// Regra: A04-05 (Decisão #3) — padrão inicial de 16 clubes no Passo 01 (mínimo editável = 2)
export const DEFAULT_INITIAL_CLUBS_COUNT = 16;

interface DefaultPoolCandidate {
  id: string;
  position: string;
  overall: number;
}

/**
 * Cotas de seleção inicial calibradas para cobrir confortavelmente o padrão de
 * 16 clubes × 20 atletas (320 vagas = 32 GK, 96 DEF, 128 MID, 64 FWD) + 40 extras
 * para leilão/mercado (`>= 20` recomendado) alinhadas às faixas `1..99` (`SQD-OVR-01`, `A04-03`, `A04-05`).
 */
const DEFAULT_TIER_QUOTAS: ReadonlyArray<{
  min: number;
  max: number;
  byCategory: Record<PositionCategory, number>;
}> = [
  {
    min: 90,
    max: MAX_OVR,
    byCategory: { GK: 4, DEF: 10, MID: 14, FWD: 12 }, // 40 (mín. 32)
  },
  {
    min: 80,
    max: 89,
    byCategory: { GK: 12, DEF: 38, MID: 48, FWD: 24 }, // 122 (mín. 96)
  },
  {
    min: 75,
    max: 79,
    byCategory: { GK: 10, DEF: 32, MID: 42, FWD: 20 }, // 104 (mín. 64)
  },
  {
    min: MIN_OVR,
    max: 74,
    byCategory: { GK: 10, DEF: 28, MID: 40, FWD: 16 }, // 94 (mín. 64)
  },
];

export const TARGET_TOTAL_BY_CATEGORY: Readonly<Record<PositionCategory, number>> = {
  GK: 36,
  DEF: 108,
  MID: 144,
  FWD: 72,
};

export const TARGET_LARGE_POOL_SIZE =
  TARGET_TOTAL_BY_CATEGORY.GK +
  TARGET_TOTAL_BY_CATEGORY.DEF +
  TARGET_TOTAL_BY_CATEGORY.MID +
  TARGET_TOTAL_BY_CATEGORY.FWD;

export function selectDefaultCatalogClubIds(
  clubs: ReadonlyArray<{ id: string }>,
  targetCount = DEFAULT_INITIAL_CLUBS_COUNT,
): string[] {
  if (clubs.length === 0) return [];
  return clubs
    .slice(0, Math.min(targetCount, clubs.length))
    .map((club) => club.id);
}

/**
 * Seleciona uma fatia inicial balanceada e determinística de jogadores a partir
 * de um catálogo OPT completo na faixa integral `1..99` (`SQD-OVR-01`, Premissa #10, `A03-11`, `A04-05`).
 * Em catálogos compactos (`<= TARGET_LARGE_POOL_SIZE`), seleciona toda a base disponível;
 * em catálogos grandes, preenche as faixas de OVR e completa automaticamente por setor
 * (`GK/DEF/MID/FWD`) na faixa integral `1..99`.
 */
export function selectDefaultCatalogPlayerIds<T extends DefaultPoolCandidate>(
  allPlayers: readonly T[],
): string[] {
  if (allPlayers.length === 0) return [];

  if (allPlayers.length <= TARGET_LARGE_POOL_SIZE) {
    return allPlayers.map((player) => player.id);
  }

  const sorted = [...allPlayers].sort((a, b) => {
    if (b.overall !== a.overall) return b.overall - a.overall;
    return a.id.localeCompare(b.id, "en", { numeric: true });
  });

  const selectedIds: string[] = [];
  const selectedSet = new Set<string>();
  const selectedByCategory: Record<PositionCategory, number> = {
    GK: 0,
    DEF: 0,
    MID: 0,
    FWD: 0,
  };

  const addCandidate = (player: T, category: PositionCategory | null) => {
    selectedSet.add(player.id);
    selectedIds.push(player.id);
    if (category) {
      selectedByCategory[category] += 1;
    }
  };

  for (const tier of DEFAULT_TIER_QUOTAS) {
    const remaining: Record<PositionCategory, number> = { ...tier.byCategory };
    const tierOverflow: Array<{ player: T; category: PositionCategory }> = [];

    for (const player of sorted) {
      if (selectedSet.has(player.id)) continue;
      if (player.overall < tier.min || player.overall > tier.max) continue;

      const category = resolvePes6PositionCategory(player.position);
      if (!category) continue;

      if (remaining[category] > 0) {
        addCandidate(player, category);
        remaining[category] -= 1;
      } else {
        tierOverflow.push({ player, category });
      }
    }

    const missingInTier =
      remaining.GK + remaining.DEF + remaining.MID + remaining.FWD;
    if (missingInTier > 0) {
      for (const item of tierOverflow.slice(0, missingInTier)) {
        addCandidate(item.player, item.category);
      }
    }
  }

  // Fallback global na faixa 1..99 (A03-11): garante preenchimento por categoria mesmo em patches < 70 OVR
  if (selectedIds.length < TARGET_LARGE_POOL_SIZE) {
    const remainingByCategory: Record<PositionCategory, number> = {
      GK: Math.max(0, TARGET_TOTAL_BY_CATEGORY.GK - selectedByCategory.GK),
      DEF: Math.max(0, TARGET_TOTAL_BY_CATEGORY.DEF - selectedByCategory.DEF),
      MID: Math.max(0, TARGET_TOTAL_BY_CATEGORY.MID - selectedByCategory.MID),
      FWD: Math.max(0, TARGET_TOTAL_BY_CATEGORY.FWD - selectedByCategory.FWD),
    };

    const fallbackOverflow: Array<{ player: T; category: PositionCategory }> =
      [];

    for (const player of sorted) {
      if (selectedIds.length >= TARGET_LARGE_POOL_SIZE) break;
      if (selectedSet.has(player.id)) continue;

      const category = resolvePes6PositionCategory(player.position);
      if (!category) continue;

      if (remainingByCategory[category] > 0) {
        addCandidate(player, category);
        remainingByCategory[category] -= 1;
      } else {
        fallbackOverflow.push({ player, category });
      }
    }

    for (const item of fallbackOverflow) {
      if (selectedIds.length >= TARGET_LARGE_POOL_SIZE) break;
      addCandidate(item.player, item.category);
    }
  }

  return selectedIds;
}
