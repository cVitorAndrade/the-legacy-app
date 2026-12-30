import {
  getTotalTargetPlayers,
  type DraftPickRecord,
  type DraftRoomAuditAction,
  type DraftRoomAuditEntry,
  type DraftRoomState,
  type DraftTurnSlot,
} from "@repo/draft-core";
import type {
  DraftRoomApiResponse,
  DraftRoomEventApi,
  DraftRoomRealtimeDeltaApi,
} from "../../../../../../types/draft";

const MAX_AUDIT_LOG_ENTRIES = 120;

const STRUCTURAL_DELTA_ACTIONS: ReadonlySet<DraftRoomAuditAction> = new Set([
  "room_initialized",
  "mode_changed",
  "lobby_config_updated",
  "room_started",
  "balanced_rerolled",
  "room_completed",
]);

export type DraftDeltaApplyFailureReason =
  | "session_mismatch"
  | "missing_delta"
  | "sequence_gap"
  | "config_version_changed"
  | "structural_action"
  | "completed_transition"
  | "schedule_mismatch"
  | "incomplete_sync";

export type DraftDeltaApplyResult =
  | {
      applied: true;
      next: DraftRoomApiResponse;
      skipped?: boolean;
    }
  | {
      applied: false;
      reason: DraftDeltaApplyFailureReason;
    };

function mergeAuditEntry(
  existing: readonly DraftRoomAuditEntry[],
  incoming: DraftRoomAuditEntry,
): DraftRoomAuditEntry[] {
  if (
    existing.some(
      (entry) =>
        entry.id === incoming.id || entry.sequence === incoming.sequence,
    )
  ) {
    return [...existing];
  }
  return [incoming, ...existing]
    .sort((a, b) => b.sequence - a.sequence)
    .slice(0, MAX_AUDIT_LOG_ENTRIES);
}

/**
 * Regra: AUC-RT-01 (A14-13) — aplica um delta leve emitido via `draft:state_changed` ou `draft:sync`
 * sobre o estado local da Sala de Draft preservando `roomState.pool` intacto em memória
 * (evitando refetch HTTP completo dos 5.000 atletas a cada lance ou escolha).
 *
 * Qualquer mudança estrutural (troca de modo/config no Lobby, início, re-sorteio, encerramento,
 * lacuna de sequence ou mudança de sessão) sinaliza `applied: false` para fallback seguro.
 */
export function applyDraftRoomRealtimeDelta(params: {
  current: DraftRoomApiResponse;
  eventSessionId: string | null | undefined;
  delta: DraftRoomRealtimeDeltaApi | null | undefined;
  serverNowMs?: number;
}): DraftDeltaApplyResult {
  const { current, eventSessionId, delta, serverNowMs } = params;

  if (!current.sessionId || !eventSessionId || eventSessionId !== current.sessionId) {
    return { applied: false, reason: "session_mismatch" };
  }
  if (!delta) {
    return { applied: false, reason: "missing_delta" };
  }

  const prev = current.roomState;
  if (delta.sequence <= prev.sequence) {
    return { applied: true, next: current, skipped: true };
  }
  // Regra: AUC-RT-01 — prioriza conclusão e ações estruturais antes de sequence_gap
  // para garantir fallback completo mesmo se chegarem fora de sequência.
  if (delta.status === "completed") {
    return { applied: false, reason: "completed_transition" };
  }
  if (STRUCTURAL_DELTA_ACTIONS.has(delta.auditEntry.action)) {
    return { applied: false, reason: "structural_action" };
  }
  if (delta.configVersion !== prev.config.configVersion) {
    return { applied: false, reason: "config_version_changed" };
  }
  if (delta.sequence !== prev.sequence + 1) {
    return { applied: false, reason: "sequence_gap" };
  }

  // 1. Picks (append idempotente preservando ordem)
  let nextPicks: DraftPickRecord[] = prev.picks;
  if (delta.pick && !prev.picks.some((p) => p.id === delta.pick!.id)) {
    nextPicks = [...prev.picks, delta.pick];
  }

  // 2. Schedule (append de rodadas extras + atualização de slot concluído/pulado + próximo ativo)
  let nextSchedule: DraftTurnSlot[] = prev.schedule;
  const hasScheduleChanges =
    Boolean(delta.appendedSlots && delta.appendedSlots.length > 0) ||
    delta.slotUpdate !== undefined ||
    delta.nextActiveSlot !== undefined;

  if (hasScheduleChanges) {
    nextSchedule = [...prev.schedule];

    if (delta.appendedSlots && delta.appendedSlots.length > 0) {
      const sortedAppended = [...delta.appendedSlots].sort(
        (a, b) => a.slotIndex - b.slotIndex,
      );
      for (const slot of sortedAppended) {
        if (slot.slotIndex < nextSchedule.length) {
          nextSchedule[slot.slotIndex] = slot;
        } else if (slot.slotIndex === nextSchedule.length) {
          nextSchedule.push(slot);
        } else {
          return { applied: false, reason: "schedule_mismatch" };
        }
      }
    }

    if (delta.slotUpdate) {
      const target = nextSchedule[delta.slotUpdate.slotIndex];
      if (!target) {
        return { applied: false, reason: "schedule_mismatch" };
      }
      nextSchedule[delta.slotUpdate.slotIndex] = {
        ...target,
        status: delta.slotUpdate.status,
        pickId: delta.slotUpdate.pickId,
      };
    }

    // No opening_auction, espelha `advanceOpeningAuctionSchedule`: clubes que fecharam cota
    // têm seus slots futuros pendentes marcados como `skipped` automaticamente.
    if (
      prev.config.draftMode === "opening_auction" &&
      delta.slotUpdate !== undefined
    ) {
      const targetSquadSize = getTotalTargetPlayers(prev.config.positionCounts);
      const picksCountByClub = new Map<string, number>();
      for (const pick of nextPicks) {
        picksCountByClub.set(
          pick.clubId,
          (picksCountByClub.get(pick.clubId) ?? 0) + 1,
        );
      }
      for (
        let idx = delta.slotUpdate.slotIndex + 1;
        idx < nextSchedule.length;
        idx += 1
      ) {
        const candidate = nextSchedule[idx]!;
        if (
          candidate.status === "pending" &&
          (picksCountByClub.get(candidate.clubId) ?? 0) >= targetSquadSize
        ) {
          nextSchedule[idx] = { ...candidate, status: "skipped", pickId: null };
        }
      }
    }

    if (delta.nextActiveSlot !== undefined) {
      if (delta.nextActiveSlot === null) {
        for (let idx = 0; idx < nextSchedule.length; idx += 1) {
          const slot = nextSchedule[idx]!;
          if (slot.status === "active") {
            nextSchedule[idx] = { ...slot, status: "pending" };
          }
        }
      } else {
        const nextIdx = delta.nextActiveSlot.slotIndex;
        if (!nextSchedule[nextIdx]) {
          return { applied: false, reason: "schedule_mismatch" };
        }
        for (let idx = 0; idx < nextSchedule.length; idx += 1) {
          const slot = nextSchedule[idx]!;
          if (idx === nextIdx) {
            nextSchedule[idx] = delta.nextActiveSlot;
          } else if (slot.status === "active") {
            nextSchedule[idx] = { ...slot, status: "pending" };
          }
        }
      }
    }
  }

  // 3. Atualização incremental de saldos/escrow dos clubes impactados (opening_auction)
  let nextClubs = prev.clubs;
  if (delta.clubBudgetUpdates && delta.clubBudgetUpdates.length > 0) {
    const budgetMap = new Map(
      delta.clubBudgetUpdates.map((entry) => [entry.clubId, entry]),
    );
    nextClubs = prev.clubs.map((club) => {
      const patch = budgetMap.get(club.id);
      if (!patch) return club;
      return {
        ...club,
        remainingBudget: patch.remainingBudget,
        availableBalance: patch.availableBalance,
        escrowReserved: patch.escrowReserved,
      };
    });
  }

  // 4. Lote ativo do leilão (preservado se omitido; substituído ou limpo se explícito)
  const nextActiveAuction =
    delta.activeAuction !== undefined ? delta.activeAuction : prev.activeAuction;

  // 5. Poda de shortlists locais quando um atleta é draftado/arrematado (espelhando o backend)
  let nextShortlistsByClubId = prev.shortlistsByClubId;
  if (delta.pick) {
    const draftedPlayerId = delta.pick.playerId;
    let changed = false;
    const pruned: Record<string, string[]> = {};
    for (const [clubId, ids] of Object.entries(prev.shortlistsByClubId)) {
      if (ids.includes(draftedPlayerId)) {
        changed = true;
        pruned[clubId] = ids.filter((id) => id !== draftedPlayerId);
      } else {
        pruned[clubId] = ids;
      }
    }
    if (changed) {
      nextShortlistsByClubId = pruned;
    }
  }

  // 6. Trilha de auditoria (descendente por sequence, teto de 120 eventos)
  const nextAuditLog = mergeAuditEntry(prev.auditLog, delta.auditEntry);

  const nextRoomState: DraftRoomState = {
    ...prev,
    status: delta.status,
    sequence: delta.sequence,
    version: delta.version,
    currentSlotIndex: delta.currentSlotIndex,
    turnStartedAtMs: delta.turnStartedAtMs,
    turnEndsAtMs: delta.turnEndsAtMs,
    pausedRemainingMs: delta.pausedRemainingMs,
    picks: nextPicks,
    schedule: nextSchedule,
    clubs: nextClubs,
    activeAuction: nextActiveAuction,
    shortlistsByClubId: nextShortlistsByClubId,
    auditLog: nextAuditLog,
  };

  return {
    applied: true,
    next: {
      ...current,
      serverNowMs:
        typeof serverNowMs === "number" ? serverNowMs : current.serverNowMs,
      roomState: nextRoomState,
    },
  };
}

/**
 * Aplica em sequência os eventos retornados por `draft:sync` para catch-up leve após
 * reconexão, troca de aba ou pequeno gap de `sequence`, evitando refetch completo dos 5k atletas.
 */
export function applyDraftRoomSyncEvents(params: {
  current: DraftRoomApiResponse;
  sessionId: string | null | undefined;
  events: readonly DraftRoomEventApi[] | undefined;
  currentSequence?: number;
  serverNowMs?: number;
}): DraftDeltaApplyResult {
  const { current, sessionId, events, currentSequence, serverNowMs } = params;

  if (!current.sessionId || !sessionId || sessionId !== current.sessionId) {
    return { applied: false, reason: "session_mismatch" };
  }

  const orderedEvents = [...(events ?? [])]
    .filter((ev) => ev.sequence > current.roomState.sequence)
    .sort((a, b) => a.sequence - b.sequence);

  if (orderedEvents.length === 0) {
    if (
      typeof currentSequence === "number" &&
      currentSequence > current.roomState.sequence
    ) {
      return { applied: false, reason: "incomplete_sync" };
    }
    return {
      applied: true,
      next:
        typeof serverNowMs === "number"
          ? { ...current, serverNowMs }
          : current,
      skipped: true,
    };
  }

  let acc = current;
  for (const ev of orderedEvents) {
    const step = applyDraftRoomRealtimeDelta({
      current: acc,
      eventSessionId: sessionId,
      delta: ev.delta,
      serverNowMs,
    });
    if (!step.applied) {
      return step;
    }
    acc = step.next;
  }

  if (
    typeof currentSequence === "number" &&
    acc.roomState.sequence < currentSequence
  ) {
    return { applied: false, reason: "incomplete_sync" };
  }

  return { applied: true, next: acc };
}
