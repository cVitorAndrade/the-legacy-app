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
