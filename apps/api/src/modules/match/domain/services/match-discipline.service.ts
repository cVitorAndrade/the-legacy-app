import {
  SECOND_YELLOW_SUSPENSION_MATCHES,
  isPlayedMatchOutcome,
  type ContractMatchOutcomeKind,
  type FullMatchPolicy,
} from '@repo/contracts';
import { type MatchEvent } from '../entities/match-event.entity';
import { type MatchPlayerAppearance } from '../entities/match-player-appearance.entity';
import { PlayerSuspension } from '../entities/player-suspension.entity';

export interface HistoricalCardEventForDiscipline {
  readonly id: string;
  readonly matchId: string;
  readonly competitionId: string;
  readonly stageId: string;
  readonly roundNumber: number | null;
  readonly clubId: string;
  readonly playerId: string;
  readonly type: 'yellow' | 'second_yellow' | 'red';
  readonly confirmedAt: Date;
}

export interface ConfirmedMatchForDisciplineTimeline {
  readonly id: string;
  readonly competitionId: string;
  readonly stageId: string;
  readonly stageType: 'LEAGUE' | 'GROUP_STAGE' | 'KNOCKOUT';
  readonly roundNumber: number | null;
  /** ID do `KnockoutRound` (ex.: Quartas, Semi) para `each_knockout_phase` não limpar amarelos entre Ida e Volta. */
  readonly knockoutRoundId?: string | null;
  readonly homeClubId: string;
  readonly awayClubId: string;
  readonly outcomeKind: ContractMatchOutcomeKind;
  readonly confirmedAt: Date;
}

export interface DisciplineMatchEvaluationResult {
  /** Suspensões que devem avançar `matchesServed + 1` (e fechar para `served` se concluídas). */
  readonly suspensionsToServe: PlayerSuspension[];
  /** Novas suspensões geradas pelos cartões desta partida. */
  readonly newSuspensions: PlayerSuspension[];
  /** IDs de jogadores suspensos que atuaram irregularmente (via eventos ou appearances). */
  readonly irregularSuspendedPlayerIds: string[];
}

export interface PlayerYellowAccumulationSnapshot {
  readonly playerId: string;
  readonly yellowCardsAccumulated: number;
  readonly isAtCardRisk: boolean;
}

/**
 * Regra: MAT-DIS-01 (A09-06, A09-07, A18-07, D4)
 * Verifica quais clubes de uma partida homologada cumprem suspensão nesta partida:
 * - Partidas jogadas (`normal | extra_time | penalties`): ambos os clubes cumprem;
 * - W.O. unilateral (`wo_home | wo_away`): **apenas o clube vencedor (inocente)** cumpre;
 * - `wo_double` e `not_played`: nenhum clube cumpre.
 */
export function resolveClubsEligibleToServeSuspensions(params: {
  readonly outcomeKind: ContractMatchOutcomeKind;
  readonly homeClubId: string;
  readonly awayClubId: string;
}): readonly string[] {
  if (isPlayedMatchOutcome(params.outcomeKind)) {
    return [params.homeClubId, params.awayClubId];
  }
  if (params.outcomeKind === 'wo_home') {
    return [params.homeClubId];
  }
  if (params.outcomeKind === 'wo_away') {
    return [params.awayClubId];
  }
  return [];
}

/**
 * Regra: MAT-DIS-01 (A18-07, D4)
 * Detecta jogadores com suspensão `active` que atuaram irregularmente na partida,
 * inspecionando tanto eventos (`goal`, `relatedPlayerId`, `yellow`, `second_yellow`, `red`, `own_goal`)
 * quanto participação em campo (`match_player_appearances` com `participated === true`).
 */
export function detectIrregularSuspendedPlayers(params: {
  readonly activeSuspensions: readonly PlayerSuspension[];
  readonly events: readonly Pick<MatchEvent, 'playerId' | 'relatedPlayerId'>[];
  readonly appearances: readonly Pick<
    MatchPlayerAppearance,
    'playerId' | 'participated'
  >[];
}): string[] {
  const activeSuspendedIds = new Set(
    params.activeSuspensions
      .filter((s) => s.status === 'active')
      .map((s) => s.playerId),
  );
  if (activeSuspendedIds.size === 0) return [];

  const irregular = new Set<string>();
  for (const ev of params.events) {
    if (ev.playerId && activeSuspendedIds.has(ev.playerId)) {
      irregular.add(ev.playerId);
    }
    if (ev.relatedPlayerId && activeSuspendedIds.has(ev.relatedPlayerId)) {
      irregular.add(ev.relatedPlayerId);
    }
  }
  for (const app of params.appearances) {
    if (app.participated && activeSuspendedIds.has(app.playerId)) {
      irregular.add(app.playerId);
    }
  }
  return Array.from(irregular).sort();
}

/**
 * Regra: MAT-DIS-01 (A09-06, A09-07)
 * Calcula o acumulador efetivo de cartões amarelos simples (`type === 'yellow'`) por jogador
 * dentro do escopo configurado (`per_competition` ou `federation_wide`), respeitando:
 * - `second_yellow` NÃO soma no acumulador de amarelos (padrão FIFA/CBF);
 * - `every_x_rounds`: limpa amarelos acumulados abaixo de `yellowCardsThreshold` ao fechar bloco
 *   de `X` rodadas (em `per_competition`) ou `X` jogos oficiais do clube (em `federation_wide`);
 * - `each_knockout_phase`: (exclusivo `per_competition`) limpa amarelos acumulados abaixo de
 *   `yellowCardsThreshold` ao mudar de stage/fase de mata-mata;
 * - Atingir `yellowCardsThreshold` gera suspensão e consome aquele ciclo (mesmo na rodada de reset!).
 */
export function computeYellowCardAccumulationState(params: {
  readonly policy: FullMatchPolicy;
  readonly clubId: string;
  readonly competitionId: string;
  readonly confirmedMatchesInScope: readonly ConfirmedMatchForDisciplineTimeline[];
  readonly cardEventsInScope: readonly HistoricalCardEventForDiscipline[];
}): Map<string, PlayerYellowAccumulationSnapshot> {
  const {
    policy,
    clubId,
    competitionId,
    confirmedMatchesInScope,
    cardEventsInScope,
  } = params;

  const result = new Map<string, PlayerYellowAccumulationSnapshot>();
  if (
    policy.resultDetailLevel !== 'full_with_cards' ||
    !policy.yellowCardSuspensionEnabled
  ) {
    return result;
  }

  const threshold = policy.yellowCardsThreshold;
  const resetMode = policy.yellowCardResetMode;
  const resetRounds = policy.yellowCardResetRounds;

  const clubMatches = confirmedMatchesInScope
    .filter((m) => {
      if (m.homeClubId !== clubId && m.awayClubId !== clubId) return false;
      if (
        policy.cardCountScope === 'per_competition' &&
        m.competitionId !== competitionId
      ) {
        return false;
      }
      return isPlayedMatchOutcome(m.outcomeKind);
    })
    .sort((a, b) => {
      const timeDiff = a.confirmedAt.getTime() - b.confirmedAt.getTime();
      if (timeDiff !== 0) return timeDiff;
      return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
    });

  const yellowEventsByMatch = new Map<
    string,
    HistoricalCardEventForDiscipline[]
  >();
  for (const ev of cardEventsInScope) {
    // Regra: MAT-DIS-01 — apenas amarelos simples (`yellow`) acumulam; `second_yellow` nunca soma
    if (ev.type !== 'yellow' || ev.clubId !== clubId) continue;
    if (
      policy.cardCountScope === 'per_competition' &&
      ev.competitionId !== competitionId
    ) {
      continue;
    }
    const list = yellowEventsByMatch.get(ev.matchId) ?? [];
    list.push(ev);
    yellowEventsByMatch.set(ev.matchId, list);
  }

  const countByPlayer = new Map<string, number>();
  let clubPlayedCount = 0;
  let lastStageId: string | null = null;
  let lastKnockoutPhaseKey: string | null = null;

  for (const match of clubMatches) {
    // Regra: MAT-DIS-01 — reset pré-fase em `each_knockout_phase` (exclusivo `per_competition`)
    // Usa `knockoutRoundId` quando disponível para não zerar cartões entre Ida e Volta da mesma eliminatória
    if (
      policy.cardCountScope === 'per_competition' &&
      resetMode === 'each_knockout_phase' &&
      match.stageType === 'KNOCKOUT'
    ) {
      const currentPhaseKey =
        match.knockoutRoundId ??
        (match.roundNumber !== null ? String(match.roundNumber) : null);
      const enteredNewKnockoutStage =
        lastStageId !== null && lastStageId !== match.stageId;
      const enteredNewKnockoutPhase =
        lastStageId === match.stageId &&
        lastKnockoutPhaseKey !== null &&
        currentPhaseKey !== null &&
        currentPhaseKey !== lastKnockoutPhaseKey;

      if (enteredNewKnockoutStage || enteredNewKnockoutPhase) {
        // Limpa apenas amarelos acumulados abaixo do limiar (suspensões já geradas são imutáveis)
        countByPlayer.clear();
      }
      lastKnockoutPhaseKey = currentPhaseKey;
    }
    lastStageId = match.stageId;

    // Aplica amarelos desta partida
    const eventsInMatch = yellowEventsByMatch.get(match.id) ?? [];
    for (const ev of eventsInMatch) {
      const next = (countByPlayer.get(ev.playerId) ?? 0) + 1;
      if (next >= threshold) {
        // Ciclo atingido nesta partida (gerou suspensão → zera o contador do atleta para o próximo ciclo)
        countByPlayer.set(ev.playerId, 0);
      } else {
        countByPlayer.set(ev.playerId, next);
      }
    }

    clubPlayedCount += 1;

    // Reset pós-bloco em `every_x_rounds` (após processar os cartões da própria partida, preservando eventual suspensão atingida nela!)
    if (resetMode === 'every_x_rounds' && resetRounds >= 1) {
      const shouldReset =
        policy.cardCountScope === 'federation_wide'
          ? clubPlayedCount % resetRounds === 0
          : match.roundNumber !== null && match.roundNumber % resetRounds === 0;
      if (shouldReset) {
        countByPlayer.clear();
      }
    }
  }

  for (const [playerId, count] of countByPlayer.entries()) {
    if (count <= 0) continue;
    result.set(playerId, {
      playerId,
      yellowCardsAccumulated: count,
      isAtCardRisk: count === threshold - 1,
    });
  }

  return result;
}

/**
 * Regra: MAT-DIS-01 (A09-06, A09-07, A18-07)
 * Avalia todos os efeitos disciplinares de uma partida recém-homologada:
 * 1. Detecta atletas suspensos escalados irregularmente (eventos + appearances);
 * 2. Avança cumprimento (`matchesServed + 1`) de suspensões ativas dos clubes elegíveis
 *    (excluindo suspensões criadas pela própria partida e excluindo atletas que jogaram irregularmente);
 * 3. Gera novas suspensões por `direct_red`, `second_yellow` (1 jogo, sem somar em amarelos)
 *    e `yellow_accumulation` (quando o contador atinge `yellowCardsThreshold`).
 */
export function evaluateMatchDisciplineEffects(params: {
  readonly policy: FullMatchPolicy;
  readonly federationId: string;
  readonly seasonId: string;
  readonly competitionId: string;
  readonly matchId: string;
  readonly homeClubId: string;
  readonly awayClubId: string;
  readonly outcomeKind: ContractMatchOutcomeKind;
  readonly events: readonly MatchEvent[];
  readonly appearances: readonly MatchPlayerAppearance[];
  readonly activeSuspensionsBeforeMatch: readonly PlayerSuspension[];
  readonly yellowCountBeforeMatchByPlayer: ReadonlyMap<string, number>;
  readonly now: Date;
  readonly generateId: () => string;
}): DisciplineMatchEvaluationResult {
  const {
    policy,
    federationId,
    seasonId,
    competitionId,
    matchId,
    homeClubId,
    awayClubId,
    outcomeKind,
    events,
    appearances,
    activeSuspensionsBeforeMatch,
    yellowCountBeforeMatchByPlayer,
    now,
    generateId,
  } = params;

  const scopeCompetitionId =
    policy.cardCountScope === 'per_competition' ? competitionId : null;

  const scopedActiveSuspensions = activeSuspensionsBeforeMatch.filter((s) => {
    if (s.status !== 'active') return false;
    if (s.sourceMatchId === matchId) return false;
    if (policy.cardCountScope === 'per_competition') {
      return (
        s.cardScopeApplied === 'per_competition' &&
        s.competitionId === competitionId
      );
    }
    return true;
  });

  // 1. Detecção de escalação irregular (eventos + appearances)
  const irregularSuspendedPlayerIds = detectIrregularSuspendedPlayers({
    activeSuspensions: scopedActiveSuspensions,
    events,
    appearances,
  });
  const irregularSet = new Set(irregularSuspendedPlayerIds);

  // 2. Cumprimento de suspensões ativas (somente clubes elegíveis e atletas que NÃO atuaram irregularmente)
  const eligibleClubIds = new Set(
    resolveClubsEligibleToServeSuspensions({
      outcomeKind,
      homeClubId,
      awayClubId,
    }),
  );

  const suspensionsToServe: PlayerSuspension[] = [];
  for (const susp of scopedActiveSuspensions) {
    if (!eligibleClubIds.has(susp.clubId)) continue;
    if (irregularSet.has(susp.playerId)) continue;
    suspensionsToServe.push(susp.serveOneMatch(now));
  }

  // 3. Geração de novas suspensões a partir dos cartões da partida
  const newSuspensions: PlayerSuspension[] = [];
  if (
    policy.resultDetailLevel === 'full_with_cards' &&
    isPlayedMatchOutcome(outcomeKind)
  ) {
    const runningYellowByPlayer = new Map<string, number>(
      yellowCountBeforeMatchByPlayer,
    );

    for (const ev of events) {
      if (!ev.playerId) continue;

      if (ev.type === 'red' && policy.redCardSuspensionEnabled) {
        newSuspensions.push(
          new PlayerSuspension(
            {
              federationId,
              seasonId,
              competitionId: scopeCompetitionId,
              playerId: ev.playerId,
              clubId: ev.clubId,
              sourceMatchId: matchId,
              sourceEventId: ev.id,
              reason: 'direct_red',
              cardScopeApplied: policy.cardCountScope,
              matchesRequired: policy.redCardSuspensionMatches,
              matchesServed: 0,
              status: 'active',
              createdAt: now,
              updatedAt: now,
            },
            generateId(),
          ),
        );
      } else if (
        ev.type === 'second_yellow' &&
        policy.redCardSuspensionEnabled
      ) {
        // Regra: MAT-DIS-01 — 2º amarelo gera exatamente 1 jogo e NÃO soma no acumulador de amarelos
        newSuspensions.push(
          new PlayerSuspension(
            {
              federationId,
              seasonId,
              competitionId: scopeCompetitionId,
              playerId: ev.playerId,
              clubId: ev.clubId,
              sourceMatchId: matchId,
              sourceEventId: ev.id,
              reason: 'second_yellow',
              cardScopeApplied: policy.cardCountScope,
              matchesRequired: SECOND_YELLOW_SUSPENSION_MATCHES,
              matchesServed: 0,
              status: 'active',
              createdAt: now,
              updatedAt: now,
            },
            generateId(),
          ),
        );
      } else if (ev.type === 'yellow' && policy.yellowCardSuspensionEnabled) {
        const nextYellows = (runningYellowByPlayer.get(ev.playerId) ?? 0) + 1;
        if (nextYellows >= policy.yellowCardsThreshold) {
          runningYellowByPlayer.set(ev.playerId, 0);
          newSuspensions.push(
            new PlayerSuspension(
              {
                federationId,
                seasonId,
                competitionId: scopeCompetitionId,
                playerId: ev.playerId,
                clubId: ev.clubId,
                sourceMatchId: matchId,
                sourceEventId: ev.id,
                reason: 'yellow_accumulation',
                cardScopeApplied: policy.cardCountScope,
                matchesRequired: 1,
                matchesServed: 0,
                status: 'active',
                createdAt: now,
                updatedAt: now,
              },
              generateId(),
            ),
          );
        } else {
          runningYellowByPlayer.set(ev.playerId, nextYellows);
        }
      }
    }
  }

  return {
    suspensionsToServe,
    newSuspensions,
    irregularSuspendedPlayerIds,
  };
}
