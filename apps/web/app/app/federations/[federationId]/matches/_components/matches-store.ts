import z from "zod";
import type { MatchFixture } from "./matches-engine";

export const FEDERATION_MATCHES_STORAGE_PREFIX =
  "the-legacy:federation-matches:v1:";

const clubMinimalSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  abbreviation: z.string().min(1),
});

const scheduleMinimalSchema = z.object({
  status: z.enum(["unscheduled", "proposed", "agreed"]),
  dateLabel: z.string(),
  timeLabel: z.string(),
  serverRoom: z.string(),
  note: z.string(),
});

const matchFixtureMinimalSchema = z
  .object({
    id: z.string().min(1),
    federationId: z.string().min(1),
    competitionId: z.string().min(1),
    competitionKind: z.enum(["league", "cup"]),
    roundId: z.string().min(1),
    roundLabel: z.string().min(1),
    roundShortLabel: z.string().min(1),
    homeClub: clubMinimalSchema,
    awayClub: clubMinimalSchema,
    status: z.enum(["scheduled", "pending_approval", "confirmed", "conflict"]),
    schedule: scheduleMinimalSchema,
    events: z.array(z.unknown()),
    auditLog: z.array(z.unknown()),
    version: z.number().int().min(1),
  })
  .passthrough();

const matchOverridesRecordSchema = z.record(
  z.string(),
  matchFixtureMinimalSchema,
);

export function loadPersistedMatchOverrides(
  federationId: string,
): Record<string, MatchFixture> {
  if (typeof window === "undefined") return {};

  try {
    const raw = window.sessionStorage.getItem(
      `${FEDERATION_MATCHES_STORAGE_PREFIX}${federationId}`,
    );
    if (!raw) return {};
    const parsed = matchOverridesRecordSchema.safeParse(JSON.parse(raw));
    if (!parsed.success) return {};
    return parsed.data as unknown as Record<string, MatchFixture>;
  } catch {
    return {};
  }
}

export function savePersistedMatchOverrides(
  federationId: string,
  overrides: Record<string, MatchFixture>,
): void {
  if (typeof window === "undefined") return;

  try {
    window.sessionStorage.setItem(
      `${FEDERATION_MATCHES_STORAGE_PREFIX}${federationId}`,
      JSON.stringify(overrides),
    );
  } catch {
    // Ignora falha de quota em storage privado
  }
}
