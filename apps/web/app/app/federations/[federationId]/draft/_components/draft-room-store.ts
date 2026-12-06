import z from "zod";
import type { ClubRosterStar } from "../../../_shared/club-assignment";
import { WIZARD_STORAGE_KEYS } from "../../../new/_shared/wizard-steps";
import type {
  DraftRoomConfigSnapshot,
  DraftRoomState,
} from "./draft-room-engine";

export const FEDERATION_DRAFT_ROOM_STORAGE_PREFIX =
  "the-legacy:federation-draft-room:v1:";

export const DRAFT_ROOM_UPDATED_EVENT = "the-legacy:draft-room-updated";

export interface CompletedDraftClubRosterPatch {
  clubId: string;
  averageOvr: number | null;
  squadCount: number;
  remainingBudget: number;
  highlightPlayers: ClubRosterStar[];
}

export interface CompletedDraftSummarySnapshot {
  federationId: string;
  completedAtMs: number;
  seed: string;
  configVersion: number;
  clubs: CompletedDraftClubRosterPatch[];
}

const positionCountsSchema = z.object({
  goalkeepers: z.number().int().min(1),
  defenders: z.number().int().min(1),
  midfielders: z.number().int().min(1),
  forwards: z.number().int().min(1),
});

const overallRuleSchema = z.object({
  id: z.string().min(1),
  range: z.object({
    min: z.number().int().min(60).max(99),
    max: z.number().int().min(60).max(99),
  }),
  quantity: z.number().int().min(1),
});

const persistedDraftRoomConfigSchema = z.object({
  configVersion: z.number().int().min(1),
  engineVersion: z.string().min(1),
  federationId: z.string().min(1),
  draftMode: z.enum([
    "balanced_auto",
    "snake",
    "position_snake",
    "opening_auction",
  ]),
  seed: z.string().min(1),
  positionCounts: positionCountsSchema,
  overallRules: z.array(overallRuleSchema),
});

const persistedPickTenantCheckSchema = z.object({
  id: z.string().min(1),
  federationId: z.string().min(1),
  clubId: z.string().min(1),
  playerId: z.string().min(1),
  overall: z.number().int().min(1).max(99),
});

const persistedDraftRoomStateCheckSchema = z.object({
  federationId: z.string().min(1),
  status: z.enum(["lobby", "live", "paused", "completed"]),
  config: persistedDraftRoomConfigSchema,
  clubs: z.array(z.object({ id: z.string().min(1) })),
  pool: z.array(z.object({ id: z.string().min(1) })),
  schedule: z.array(z.object({ slotIndex: z.number().int().min(0) })),
  picks: z.array(persistedPickTenantCheckSchema),
  shortlistsByClubId: z.record(z.string(), z.array(z.string())),
  auditLog: z.array(
    z.object({
      id: z.string().min(1),
      action: z.string().min(1),
      timestampMs: z.number(),
    }),
  ),
  sequence: z.number().int().min(0),
  version: z.number().int().min(1),
});

const persistedDraftRoomEnvelopeSchema = z.object({
  federationId: z.string().min(1),
  status: z.enum(["lobby", "live", "paused", "completed"]),
  sequence: z.number().int().min(0),
  version: z.number().int().min(1),
  state: z.unknown(),
});

const deployedManifestDraftSchema = z.object({
  receipt: z.object({
    federationId: z.string().min(1),
  }),
  manifestSnapshot: z.object({
    baseSetup: z.object({
      positionCounts: positionCountsSchema,
      overallRules: z.array(overallRuleSchema),
    }),
    finances: z.object({
      currencySymbol: z.string().min(1),
    }),
    draft: z.object({
      draftMode: z.enum([
        "balanced_auto",
        "snake",
        "position_snake",
        "opening_auction",
      ]),
      seed: z.string().min(1),
      clubOrderMode: z.enum(["random_seed", "manual", "by_division"]),
      balanceOvrEnabled: z.boolean(),
      maxOvrSpreadTenths: z.number().int().min(1),
      surplusPolicy: z.enum(["auction_pool", "free_agents", "excluded"]),
    }),
  }),
});

/**
 * Valida estruturalmente e garante isolamento multi-tenant de um envelope persistido.
 */
export function parsePersistedDraftRoomPayload(
  federationId: string,
  rawJson: string,
): DraftRoomState | null {
  try {
    const parsedEnvelope = persistedDraftRoomEnvelopeSchema.safeParse(
      JSON.parse(rawJson),
    );
    if (!parsedEnvelope.success) return null;
    if (parsedEnvelope.data.federationId !== federationId) return null;

    const stateCheck = persistedDraftRoomStateCheckSchema.safeParse(
      parsedEnvelope.data.state,
    );
    if (!stateCheck.success) return null;

    // Isolamento multi-tenant estrito em estado, configuração e cada pick
    if (
      stateCheck.data.federationId !== federationId ||
      stateCheck.data.config.federationId !== federationId
    ) {
      return null;
    }
    if (
      stateCheck.data.picks.some((pick) => pick.federationId !== federationId)
    ) {
      return null;
    }

    return parsedEnvelope.data.state as DraftRoomState;
  } catch {
    return null;
  }
}

export function loadPersistedDraftRoomState(
  federationId: string,
): DraftRoomState | null {
  if (typeof window === "undefined") return null;

  try {
    const raw = window.sessionStorage.getItem(
      `${FEDERATION_DRAFT_ROOM_STORAGE_PREFIX}${federationId}`,
    );
    if (!raw) return null;
    return parsePersistedDraftRoomPayload(federationId, raw);
  } catch {
    return null;
  }
}

export function savePersistedDraftRoomState(state: DraftRoomState): void {
  if (typeof window === "undefined") return;

  try {
    const envelope = {
      federationId: state.federationId,
      status: state.status,
      sequence: state.sequence,
      version: state.version,
      state,
    };

    window.sessionStorage.setItem(
      `${FEDERATION_DRAFT_ROOM_STORAGE_PREFIX}${state.federationId}`,
      JSON.stringify(envelope),
    );
    window.dispatchEvent(
      new CustomEvent(DRAFT_ROOM_UPDATED_EVENT, {
        detail: {
          federationId: state.federationId,
          status: state.status,
        },
      }),
    );
  } catch {
    // Ignora falha de quota em storage privado
  }
}

export function clearPersistedDraftRoomState(federationId: string): void {
  if (typeof window === "undefined") return;

  try {
    window.sessionStorage.removeItem(
      `${FEDERATION_DRAFT_ROOM_STORAGE_PREFIX}${federationId}`,
    );
    window.dispatchEvent(
      new CustomEvent(DRAFT_ROOM_UPDATED_EVENT, {
        detail: { federationId, status: "reset" },
      }),
    );
  } catch {
    // Ignora falha em storage privado
  }
}

/**
 * Extrai o resumo de elencos de um draft concluído para desbloquear automaticamente
 * `isLiveDraftPending` e atualizar OVR/destaques no dashboard, elenco e classificação.
 */
export function buildCompletedDraftSummary(
  state: DraftRoomState,
): CompletedDraftSummarySnapshot | null {
  if (state.status !== "completed") return null;

  const clubs: CompletedDraftClubRosterPatch[] = state.clubs.map((club) => {
    const clubPicks = state.picks.filter((pick) => pick.clubId === club.id);
    const avgOvr =
      clubPicks.length > 0
        ? Number(
            (
              clubPicks.reduce((sum, item) => sum + item.overall, 0) /
              clubPicks.length
            ).toFixed(1),
          )
        : null;

    const topStars: ClubRosterStar[] = [...clubPicks]
      .sort((a, b) => b.overall - a.overall)
      .slice(0, 3)
      .map((pick) => ({
        id: pick.playerId,
        name: pick.playerName,
        position: pick.playerPosition,
        overall: pick.overall,
        isPreAllocated: pick.source === "pre_allocated",
      }));

    return {
      clubId: club.id,
      averageOvr: avgOvr,
      squadCount: clubPicks.length,
      remainingBudget: club.remainingBudget,
      highlightPlayers: topStars,
    };
  });

  const completedAudit = state.auditLog.find(
    (entry) => entry.action === "room_completed",
  );

  return {
    federationId: state.federationId,
    completedAtMs: completedAudit?.timestampMs ?? 0,
    seed: state.config.seed,
    configVersion: state.config.configVersion,
    clubs,
  };
}

export function loadCompletedDraftSummary(
  federationId: string,
): CompletedDraftSummarySnapshot | null {
  const persisted = loadPersistedDraftRoomState(federationId);
  if (!persisted) return null;
  return buildCompletedDraftSummary(persisted);
}

/**
 * Carrega overrides de configuração exclusivamente do manifesto provisionado
 * para aquele `federationId` específico (validado por Zod, sem ler chaves globais
 * de rascunho de outra federação).
 */
export function loadWizardDraftConfigOverride(
  federationId: string,
): Partial<DraftRoomConfigSnapshot> | null {
  if (typeof window === "undefined") return null;

  try {
    const rawDeployed = window.sessionStorage.getItem(
      WIZARD_STORAGE_KEYS.deployedFederation,
    );
    if (!rawDeployed) return null;

    const parsed = deployedManifestDraftSchema.safeParse(
      JSON.parse(rawDeployed),
    );
    if (!parsed.success) return null;
    if (parsed.data.receipt.federationId !== federationId) return null;

    const { manifestSnapshot } = parsed.data;
    return {
      draftMode: manifestSnapshot.draft.draftMode,
      seed: manifestSnapshot.draft.seed,
      clubOrderMode: manifestSnapshot.draft.clubOrderMode,
      balanceOvrEnabled: manifestSnapshot.draft.balanceOvrEnabled,
      maxOvrSpreadTenths: manifestSnapshot.draft.maxOvrSpreadTenths,
      surplusPolicy: manifestSnapshot.draft.surplusPolicy,
      positionCounts: manifestSnapshot.baseSetup.positionCounts,
      overallRules: manifestSnapshot.baseSetup.overallRules,
      currencySymbol: manifestSnapshot.finances.currencySymbol,
    };
  } catch {
    return null;
  }
}
