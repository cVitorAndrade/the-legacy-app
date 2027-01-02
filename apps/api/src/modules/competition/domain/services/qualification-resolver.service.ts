import {
  type CompetitionParticipantOriginType,
  type MissingOriginContingency,
  type QualificationEntryStage,
  type TiebreakerId,
} from '@repo/contracts';
import { CompetitionQualificationRule } from '../entities/competition-qualification-rule.entity';
import { CompetitionParticipant } from '../entities/competition-participant.entity';
import { Competition } from '../entities/competition.entity';
import {
  deterministicSha256Hex,
  deterministicShuffle,
} from './fixture-generator.service';

export interface FinishedLeagueRankingSource {
  readonly competitionId: string;
  readonly seriesId: string;
  /** Clubes ordenados estritamente pela classificação final (índice 0 = 1º colocado). */
  readonly rankedClubIds: readonly string[];
}

export interface FinishedCupOutcomeSource {
  readonly competitionId: string;
  readonly seriesId: string;
  readonly championClubId: string | null;
  readonly runnerUpClubId: string | null;
}

export interface ResolvedCupSlot {
  readonly clubId: string;
  readonly qualificationRuleId: string | null;
  readonly originType: CompetitionParticipantOriginType;
  readonly originPosition: number | null;
  readonly manualOrder: number | null;
  readonly entryStage: QualificationEntryStage;
  readonly rulePriority: number;
  readonly drawSeed: string | null;
}

export interface ResolveCupQualificationInput {
  readonly competition: Competition;
  readonly qualificationRules: readonly CompetitionQualificationRule[];
  readonly allSeasonClubIds: readonly string[];
  readonly clubIdsByDivisionCompetitionId: ReadonlyMap<
    string,
    readonly string[]
  >;
  /** Tabelas finais encerradas elegíveis (temporada atual ou T-1 pela mesma seriesId). */
  readonly finishedLeagueByCompetitionId: ReadonlyMap<
    string,
    FinishedLeagueRankingSource
  >;
  readonly finishedLeagueBySeriesId: ReadonlyMap<
    string,
    FinishedLeagueRankingSource
  >;
  readonly finishedCupByCompetitionId: ReadonlyMap<
    string,
    FinishedCupOutcomeSource
  >;
  readonly finishedCupBySeriesId: ReadonlyMap<string, FinishedCupOutcomeSource>;
  readonly skippedCompetitionIds: ReadonlySet<string>;
  readonly existingParticipants: readonly CompetitionParticipant[];
}

export interface CupQualificationResolutionResult {
  readonly effectiveStatus: 'skipped' | 'ready' | 'pending_participants';
  readonly missingOriginContingency: MissingOriginContingency | null;
  readonly hasPendingOrigins: boolean;
  readonly pendingOriginReasons: readonly string[];
  readonly resolvedSlots: readonly ResolvedCupSlot[];
  readonly totalSlots: number;
  readonly resolvedCount: number;
  readonly missingManualInviteSlots: number;
  readonly missingContingencySlots: number;
  readonly missingContingencyInitial: number;
  readonly missingContingencyBye: number;
  readonly missingInitialSlots: number;
  readonly missingByeSlots: number;
  readonly needsManualSelection: boolean;
  readonly needsRandomDraw: boolean;
  readonly canStart: boolean;
}

function readStartReferenceCompetitionIds(
  competition: Competition,
): ReadonlySet<string> {
  const result = new Set<string>();
  if (competition.scheduleConfig['startTrigger'] !== 'after_competition') {
    return result;
  }
  const raw = competition.scheduleConfig['startReferenceCompetitionIds'];
  if (Array.isArray(raw)) {
    for (const item of raw) {
      if (typeof item === 'string' && item.trim().length > 0) {
        result.add(item.trim());
      }
    }
  }
  return result;
}

function readMissingOriginContingency(
  competition: Competition,
): MissingOriginContingency | null {
  const raw = competition.scheduleConfig['missingOriginContingency'];
  if (raw === 'SKIP' || raw === 'MANUAL' || raw === 'RANDOM') {
    return raw;
  }
  return null;
}

/**
 * Regra: CMP-QLF-01, CMP-QLF-02, CMP-QLF-03 (A06-01/04/06/07, A17-03/05)
 * Motor puro de resolução dinâmica de participantes de Copa:
 * - Processa `knockout_bye` antes de `initial` (respeitando `priority ASC`), garantindo que
 *   `knockout_bye` sempre vence `initial` em vaga duplicada;
 * - Nunca lê tabela parcial de liga em andamento (`league_positions` exige liga encerrada);
 * - Em vaga duplicada multi-via (`CMP-QLF-03`): escorrega na liga para o próximo elegível;
 *   em dobradinha sem faixa de liga (ex.: Supercopa), cai para o Vice da Liga (fallback Vice da Copa);
 * - Suporta as 3 contingências de `CMP-QLF-02` (`SKIP`, `MANUAL`, `RANDOM`).
 */
export function resolveCupQualification(
  input: ResolveCupQualificationInput,
): CupQualificationResolutionResult {
  const totalSlots = input.competition.clubsCount;
  const contingency = readMissingOriginContingency(input.competition);

  if (input.competition.status === 'skipped') {
    return {
      effectiveStatus: 'skipped',
      missingOriginContingency: contingency ?? 'SKIP',
      hasPendingOrigins: true,
      pendingOriginReasons: [
        'Edição marcada como pulada ("SKIP") nesta temporada.',
      ],
      resolvedSlots: [],
      totalSlots,
      resolvedCount: 0,
      missingManualInviteSlots: 0,
      missingContingencySlots: 0,
      missingContingencyInitial: 0,
      missingContingencyBye: 0,
      missingInitialSlots: 0,
      missingByeSlots: 0,
      needsManualSelection: false,
      needsRandomDraw: false,
      canStart: false,
    };
  }

  const seasonClubSet = new Set(input.allSeasonClubIds);
  // Regra: CMP-QLF-02 — em T2+, se a copa aguarda explicitamente via startTrigger='after_competition'
  // o término de uma competição da temporada atual, não deve antecipar resultado de T-1 via seriesId.
  const currentSeasonWaitIds = readStartReferenceCompetitionIds(
    input.competition,
  );
  // Ordenação determinística: knockout_bye primeiro (precedência CMP-QLF-03), depois priority ASC
  const orderedRules = [...input.qualificationRules].sort((a, b) => {
    const stageWeightA = a.entryStage === 'knockout_bye' ? 0 : 1;
    const stageWeightB = b.entryStage === 'knockout_bye' ? 0 : 1;
    if (stageWeightA !== stageWeightB) {
      return stageWeightA - stageWeightB;
    }
    return a.priority - b.priority;
  });

  // Referências de ligas encerradas envolvidas na copa (por priority ASC) para fallback de dobradinha
  const leagueSourcesOrdered: FinishedLeagueRankingSource[] = [];
  const seenLeagueSources = new Set<string>();
  const finishedByeCupRunnerUps: string[] = [];
  for (const rule of [...input.qualificationRules].sort(
    (a, b) => a.priority - b.priority,
  )) {
    if (
      rule.sourceType === 'league_positions' ||
      rule.sourceType === 'league_all'
    ) {
      const waitCurrentOnly =
        rule.sourceCompetitionId !== null &&
        currentSeasonWaitIds.has(rule.sourceCompetitionId);
      const finishedLeague =
        (rule.sourceCompetitionId
          ? input.finishedLeagueByCompetitionId.get(rule.sourceCompetitionId)
          : undefined) ??
        (!waitCurrentOnly && rule.sourceSeriesId
          ? input.finishedLeagueBySeriesId.get(rule.sourceSeriesId)
          : undefined);
      if (
        finishedLeague &&
        !seenLeagueSources.has(finishedLeague.competitionId)
      ) {
        seenLeagueSources.add(finishedLeague.competitionId);
        leagueSourcesOrdered.push(finishedLeague);
      }
    } else if (
      rule.sourceType === 'cup_champion' &&
      rule.entryStage === 'knockout_bye'
    ) {
      const waitCurrentOnly =
        rule.sourceCompetitionId !== null &&
        currentSeasonWaitIds.has(rule.sourceCompetitionId);
      const finishedCup =
        (rule.sourceCompetitionId
          ? input.finishedCupByCompetitionId.get(rule.sourceCompetitionId)
          : undefined) ??
        (!waitCurrentOnly && rule.sourceSeriesId
          ? input.finishedCupBySeriesId.get(rule.sourceSeriesId)
          : undefined);
      if (
        finishedCup?.runnerUpClubId &&
        seasonClubSet.has(finishedCup.runnerUpClubId)
      ) {
        finishedByeCupRunnerUps.push(finishedCup.runnerUpClubId);
      }
    }
  }

  const selectedClubIds = new Set<string>();
  const resolvedSlots: ResolvedCupSlot[] = [];
  const pendingOriginReasons: string[] = [];
  let missingManualInviteInitial = 0;
  let missingManualInviteBye = 0;
  let missingContingencyInitial = 0;
  let missingContingencyBye = 0;

  // Pré-indexa participantes persistidos para manual_invite / contingency_manual / contingency_random
  const manualInviteParticipants = input.existingParticipants
    .filter(
      (p) => p.originType === 'manual_invite' && seasonClubSet.has(p.clubId),
    )
    .sort(
      (a, b) =>
        (a.manualOrder ?? Number.MAX_SAFE_INTEGER) -
        (b.manualOrder ?? Number.MAX_SAFE_INTEGER),
    );
  const contingencyParticipants = input.existingParticipants
    .filter(
      (p) =>
        (p.originType === 'contingency_manual' ||
          p.originType === 'contingency_random') &&
        seasonClubSet.has(p.clubId),
    )
    .sort(
      (a, b) =>
        (a.manualOrder ?? Number.MAX_SAFE_INTEGER) -
        (b.manualOrder ?? Number.MAX_SAFE_INTEGER),
    );

  const addContingencyShortfall = (
    entryStage: QualificationEntryStage,
    count: number,
  ) => {
    if (entryStage === 'knockout_bye') {
      missingContingencyBye += count;
    } else {
      missingContingencyInitial += count;
    }
  };

  for (const rule of orderedRules) {
    if (rule.sourceType === 'all_federation') {
      let orderCounter = 0;
      for (const clubId of input.allSeasonClubIds) {
        if (selectedClubIds.has(clubId)) continue;
        orderCounter += 1;
        selectedClubIds.add(clubId);
        resolvedSlots.push({
          clubId,
          qualificationRuleId: rule.id,
          originType: 'qualification_rule',
          originPosition: null,
          manualOrder: orderCounter,
          entryStage: rule.entryStage,
          rulePriority: rule.priority,
          drawSeed: null,
        });
      }
      continue;
    }

    if (rule.sourceType === 'league_all') {
      const divClubs = rule.sourceCompetitionId
        ? (input.clubIdsByDivisionCompetitionId.get(rule.sourceCompetitionId) ??
          [])
        : [];
      let orderCounter = 0;
      for (const clubId of divClubs) {
        if (!seasonClubSet.has(clubId) || selectedClubIds.has(clubId)) continue;
        orderCounter += 1;
        selectedClubIds.add(clubId);
        resolvedSlots.push({
          clubId,
          qualificationRuleId: rule.id,
          originType: 'qualification_rule',
          originPosition: null,
          manualOrder: orderCounter,
          entryStage: rule.entryStage,
          rulePriority: rule.priority,
          drawSeed: null,
        });
      }
      // Regra: CMP-QLF-03 — se knockout_bye (ex.: cup_champion) consumiu clube de league_all,
      // tenta herdar Vice da copa em duplicate_fallback; se ainda faltar vaga, registra shortfall
      // para evitar deadlock silencioso.
      let remaining = rule.slotsCount - orderCounter;
      if (remaining > 0) {
        for (const runnerUpId of finishedByeCupRunnerUps) {
          if (remaining <= 0) break;
          if (
            !seasonClubSet.has(runnerUpId) ||
            selectedClubIds.has(runnerUpId)
          ) {
            continue;
          }
          orderCounter += 1;
          selectedClubIds.add(runnerUpId);
          resolvedSlots.push({
            clubId: runnerUpId,
            qualificationRuleId: rule.id,
            originType: 'duplicate_fallback',
            originPosition: 2,
            manualOrder: orderCounter,
            entryStage: rule.entryStage,
            rulePriority: rule.priority,
            drawSeed: null,
          });
          remaining -= 1;
        }
      }
      if (remaining > 0) {
        addContingencyShortfall(rule.entryStage, remaining);
      }
      continue;
    }

    if (rule.sourceType === 'manual_invite') {
      const matchingExisting = manualInviteParticipants.filter(
        (p) =>
          !selectedClubIds.has(p.clubId) &&
          (p.qualificationRuleId === rule.id ||
            (p.qualificationRuleId === null &&
              p.entryStage === rule.entryStage)),
      );
      let taken = 0;
      for (const item of matchingExisting) {
        if (taken >= rule.slotsCount) break;
        selectedClubIds.add(item.clubId);
        resolvedSlots.push({
          clubId: item.clubId,
          qualificationRuleId: rule.id,
          originType: 'manual_invite',
          originPosition: null,
          manualOrder: item.manualOrder ?? taken + 1,
          entryStage: rule.entryStage,
          rulePriority: rule.priority,
          drawSeed: null,
        });
        taken += 1;
      }
      const remaining = rule.slotsCount - taken;
      if (remaining > 0) {
        if (rule.entryStage === 'knockout_bye') {
          missingManualInviteBye += remaining;
        } else {
          missingManualInviteInitial += remaining;
        }
      }
      continue;
    }

    if (rule.sourceType === 'league_positions') {
      const waitCurrentOnly =
        rule.sourceCompetitionId !== null &&
        currentSeasonWaitIds.has(rule.sourceCompetitionId);
      const finishedLeague =
        (rule.sourceCompetitionId
          ? input.finishedLeagueByCompetitionId.get(rule.sourceCompetitionId)
          : undefined) ??
        (!waitCurrentOnly && rule.sourceSeriesId
          ? input.finishedLeagueBySeriesId.get(rule.sourceSeriesId)
          : undefined);

      if (!finishedLeague || finishedLeague.rankedClubIds.length === 0) {
        pendingOriginReasons.push(
          'Classificação final da liga de origem ainda não está encerrada.',
        );
        addContingencyShortfall(rule.entryStage, rule.slotsCount);
        continue;
      }

      // Regra: CMP-QLF-03 — percorre a partir de positionFrom e escorrega automaticamente em caso de duplicidade
      let filled = 0;
      const startIndex = Math.max(0, rule.positionFrom - 1);
      const expectedEndPos = rule.positionFrom + rule.slotsCount - 1;
      for (
        let idx = startIndex;
        idx < finishedLeague.rankedClubIds.length && filled < rule.slotsCount;
        idx += 1
      ) {
        const candidateClubId = finishedLeague.rankedClubIds[idx];
        if (
          !seasonClubSet.has(candidateClubId) ||
          selectedClubIds.has(candidateClubId)
        ) {
          continue;
        }
        const position = idx + 1;
        const isSlipFallback = position > expectedEndPos;
        selectedClubIds.add(candidateClubId);
        resolvedSlots.push({
          clubId: candidateClubId,
          qualificationRuleId: rule.id,
          originType: isSlipFallback
            ? 'duplicate_fallback'
            : 'qualification_rule',
          originPosition: position,
          manualOrder: null,
          entryStage: rule.entryStage,
          rulePriority: rule.priority,
          drawSeed: null,
        });
        filled += 1;
      }

      if (filled < rule.slotsCount) {
        addContingencyShortfall(rule.entryStage, rule.slotsCount - filled);
      }
      continue;
    }

    // cup_champion
    if (
      rule.sourceCompetitionId &&
      input.skippedCompetitionIds.has(rule.sourceCompetitionId)
    ) {
      pendingOriginReasons.push(
        'A copa de origem foi pulada ("SKIP") nesta temporada.',
      );
      addContingencyShortfall(rule.entryStage, rule.slotsCount);
      continue;
    }

    const waitCurrentCupOnly =
      rule.sourceCompetitionId !== null &&
      currentSeasonWaitIds.has(rule.sourceCompetitionId);
    const finishedCup =
      (rule.sourceCompetitionId
        ? input.finishedCupByCompetitionId.get(rule.sourceCompetitionId)
        : undefined) ??
      (!waitCurrentCupOnly && rule.sourceSeriesId
        ? input.finishedCupBySeriesId.get(rule.sourceSeriesId)
        : undefined);

    if (!finishedCup || !finishedCup.championClubId) {
      pendingOriginReasons.push(
        'A copa de origem ainda não possui campeão oficial definido.',
      );
      addContingencyShortfall(rule.entryStage, rule.slotsCount);
      continue;
    }

    const directCandidates: Array<{ clubId: string; pos: number }> = [];
    if (seasonClubSet.has(finishedCup.championClubId)) {
      directCandidates.push({ clubId: finishedCup.championClubId, pos: 1 });
    }
    if (
      rule.slotsCount >= 2 &&
      finishedCup.runnerUpClubId &&
      seasonClubSet.has(finishedCup.runnerUpClubId)
    ) {
      directCandidates.push({ clubId: finishedCup.runnerUpClubId, pos: 2 });
    }

    let filled = 0;
    for (const candidate of directCandidates) {
      if (filled >= rule.slotsCount) break;
      if (!selectedClubIds.has(candidate.clubId)) {
        selectedClubIds.add(candidate.clubId);
        resolvedSlots.push({
          clubId: candidate.clubId,
          qualificationRuleId: rule.id,
          originType: 'qualification_rule',
          originPosition: candidate.pos,
          manualOrder: null,
          entryStage: rule.entryStage,
          rulePriority: rule.priority,
          drawSeed: null,
        });
        filled += 1;
      } else {
        // Regra: CMP-QLF-03 (A06 Decisão #3) — dobradinha:
        // 1) Vice-campeão (próximo elegível) da liga envolvida na copa;
        // 2) Fallback: Vice-campeão da copa de origem se não houver liga elegível.
        let fallbackClubId: string | null = null;
        let fallbackPos: number | null = null;

        for (const leagueSource of leagueSourcesOrdered) {
          for (let idx = 0; idx < leagueSource.rankedClubIds.length; idx += 1) {
            const clubId = leagueSource.rankedClubIds[idx];
            if (seasonClubSet.has(clubId) && !selectedClubIds.has(clubId)) {
              fallbackClubId = clubId;
              fallbackPos = idx + 1;
              break;
            }
          }
          if (fallbackClubId) break;
        }

        if (
          !fallbackClubId &&
          finishedCup.runnerUpClubId &&
          seasonClubSet.has(finishedCup.runnerUpClubId) &&
          !selectedClubIds.has(finishedCup.runnerUpClubId)
        ) {
          fallbackClubId = finishedCup.runnerUpClubId;
          fallbackPos = 2;
        }

        if (fallbackClubId) {
          selectedClubIds.add(fallbackClubId);
          resolvedSlots.push({
            clubId: fallbackClubId,
            qualificationRuleId: rule.id,
            originType: 'duplicate_fallback',
            originPosition: fallbackPos,
            manualOrder: null,
            entryStage: rule.entryStage,
            rulePriority: rule.priority,
            drawSeed: null,
          });
          filled += 1;
        }
      }
    }

    if (filled < rule.slotsCount) {
      addContingencyShortfall(rule.entryStage, rule.slotsCount - filled);
    }
  }

  const hasPendingOrigins = pendingOriginReasons.length > 0;
  if (hasPendingOrigins && contingency === 'SKIP') {
    return {
      effectiveStatus: 'skipped',
      missingOriginContingency: 'SKIP',
      hasPendingOrigins: true,
      pendingOriginReasons: Array.from(new Set(pendingOriginReasons)),
      resolvedSlots: [],
      totalSlots,
      resolvedCount: 0,
      missingManualInviteSlots: 0,
      missingContingencySlots: 0,
      missingContingencyInitial: 0,
      missingContingencyBye: 0,
      missingInitialSlots: 0,
      missingByeSlots: 0,
      needsManualSelection: false,
      needsRandomDraw: false,
      canStart: false,
    };
  }

  // Aplica participantes persistidos de contingência (MANUAL ou RANDOM) sem duplicar clubes já classificados
  if (missingContingencyBye > 0 || missingContingencyInitial > 0) {
    const consumeContingency = (
      entryStage: QualificationEntryStage,
      needed: number,
    ): number => {
      let taken = 0;
      for (const participant of contingencyParticipants) {
        if (taken >= needed) break;
        if (
          participant.entryStage !== entryStage ||
          selectedClubIds.has(participant.clubId)
        ) {
          continue;
        }
        selectedClubIds.add(participant.clubId);
        resolvedSlots.push({
          clubId: participant.clubId,
          qualificationRuleId: participant.qualificationRuleId,
          originType: participant.originType,
          originPosition: participant.originPosition,
          manualOrder: participant.manualOrder ?? taken + 1,
          entryStage,
          rulePriority: 1_000 + taken,
          drawSeed: participant.drawSeed,
        });
        taken += 1;
      }
      return needed - taken;
    };

    missingContingencyBye = consumeContingency(
      'knockout_bye',
      missingContingencyBye,
    );
    missingContingencyInitial = consumeContingency(
      'initial',
      missingContingencyInitial,
    );
  }

  const missingManualInviteSlots =
    missingManualInviteInitial + missingManualInviteBye;
  const missingContingencySlots =
    missingContingencyInitial + missingContingencyBye;
  const missingInitialSlots =
    missingManualInviteInitial + missingContingencyInitial;
  const missingByeSlots = missingManualInviteBye + missingContingencyBye;

  const needsRandomDraw =
    missingContingencySlots > 0 && contingency === 'RANDOM';
  // Regra: CMP-QLF-02/03 — exige seleção manual quando há manual_invite pendente, contingência MANUAL,
  // ou shortfall residual por sobreposição (sem origens pendentes de after_competition) para evitar deadlock.
  const needsManualSelection =
    missingManualInviteSlots > 0 ||
    (missingContingencySlots > 0 &&
      (contingency === 'MANUAL' ||
        (!hasPendingOrigins && contingency !== 'RANDOM')));

  const canStart =
    resolvedSlots.length === totalSlots &&
    missingManualInviteSlots === 0 &&
    missingContingencySlots === 0;

  return {
    effectiveStatus: canStart ? 'ready' : 'pending_participants',
    missingOriginContingency: contingency,
    hasPendingOrigins,
    pendingOriginReasons: Array.from(new Set(pendingOriginReasons)),
    resolvedSlots,
    totalSlots,
    resolvedCount: resolvedSlots.length,
    missingManualInviteSlots,
    missingContingencySlots,
    missingContingencyInitial,
    missingContingencyBye,
    missingInitialSlots,
    missingByeSlots,
    needsManualSelection,
    needsRandomDraw,
    canStart,
  };
}

export interface DrawContingencyParticipantsInput {
  readonly allSeasonClubIds: readonly string[];
  readonly alreadySelectedClubIds: ReadonlySet<string>;
  readonly neededByeSlots: number;
  readonly neededInitialSlots: number;
  readonly drawSeed: string;
}

export interface DrawnContingencyParticipant {
  readonly clubId: string;
  readonly entryStage: QualificationEntryStage;
  readonly manualOrder: number;
  readonly drawSeed: string;
}

/**
 * Regra: CMP-QLF-02 — Executa sorteio determinístico auditável (`RANDOM`) para preencher
 * vagas pendentes sem duplicar clubes já classificados pelas regras resolvíveis.
 */
export function drawRandomContingencyParticipants(
  input: DrawContingencyParticipantsInput,
): DrawnContingencyParticipant[] {
  const totalNeeded = input.neededByeSlots + input.neededInitialSlots;
  if (totalNeeded <= 0) {
    return [];
  }

  const eligiblePool = input.allSeasonClubIds.filter(
    (clubId) => !input.alreadySelectedClubIds.has(clubId),
  );
  const shuffled = deterministicShuffle(eligiblePool, input.drawSeed);
  const drawn = shuffled.slice(0, totalNeeded);

  const result: DrawnContingencyParticipant[] = [];
  let order = 0;
  for (let i = 0; i < input.neededByeSlots && i < drawn.length; i += 1) {
    order += 1;
    result.push({
      clubId: drawn[i],
      entryStage: 'knockout_bye',
      manualOrder: order,
      drawSeed: input.drawSeed,
    });
  }
  for (
    let i = input.neededByeSlots;
    i < drawn.length && result.length < totalNeeded;
    i += 1
  ) {
    order += 1;
    result.push({
      clubId: drawn[i],
      entryStage: 'initial',
      manualOrder: order,
      drawSeed: input.drawSeed,
    });
  }

  return result;
}

export interface KnockoutByeSeedEntry {
  readonly clubId: string;
  readonly rulePriority: number;
  readonly originPosition: number | null;
  readonly manualOrder: number | null;
  readonly label?: string;
}

export interface Stage1QualifierSeedEntry {
  readonly clubId: string;
  /** Em `groups_knockout`: posição no grupo (1º, 2º...); em `league_knockout`/`points_knockout`: posição geral. */
  readonly rankInGroupOrLeague: number;
  readonly points: number;
  readonly won: number;
  readonly goalDifference: number;
  readonly goalsFor: number;
  readonly goalsAgainst: number;
  readonly yellowCards: number;
  readonly secondYellowCards: number;
  readonly redCards: number;
  readonly label?: string;
}

export interface AssignedKnockoutSeed {
  readonly clubId: string;
  readonly seedRank: number;
  readonly seedLabel: string;
}

/**
 * Regra: CMP-FMT-01 (A06 Decisão #4) — Convenção determinística oficial de seeding da Stage 2:
 * - `knockout_bye` recebem seeds `1..B`, ordenados estritamente pela ordem de criação das regras (`rulePriority ASC`),
 *   desempatando por `originPosition ASC` ou `manualOrder ASC` (nunca `divisionLevel` ou UUID);
 * - Classificados da Stage 1 recebem seeds `B+1..N`:
 *   - `league_knockout` / `points_knockout`: pela posição final na Stage 1;
 *   - `groups_knockout`: pela posição conquistada no grupo (todos os 1ºs, depois 2ºs...)
 *     desempatando pelos `tiebreakers` da copa (com `head_to_head` tratado como neutro entre grupos distintos).
 */
export function assignKnockoutSeedRanks(params: {
  readonly stageId: string;
  readonly stage1Type: 'LEAGUE' | 'GROUP_STAGE' | null;
  readonly tiebreakers: readonly TiebreakerId[];
  readonly hasCards: boolean;
  readonly byeEntries: readonly KnockoutByeSeedEntry[];
  readonly stage1Qualifiers: readonly Stage1QualifierSeedEntry[];
}): AssignedKnockoutSeed[] {
  const orderedByes = [...params.byeEntries].sort((a, b) => {
    if (a.rulePriority !== b.rulePriority) {
      return a.rulePriority - b.rulePriority;
    }
    const posA = a.originPosition ?? Number.MAX_SAFE_INTEGER;
    const posB = b.originPosition ?? Number.MAX_SAFE_INTEGER;
    if (posA !== posB) {
      return posA - posB;
    }
    const manualA = a.manualOrder ?? Number.MAX_SAFE_INTEGER;
    const manualB = b.manualOrder ?? Number.MAX_SAFE_INTEGER;
    if (manualA !== manualB) {
      return manualA - manualB;
    }
    return deterministicSha256Hex(
      `${params.stageId}:bye:${a.clubId}`,
    ).localeCompare(
      deterministicSha256Hex(`${params.stageId}:bye:${b.clubId}`),
    );
  });

  const orderedStage1 = [...params.stage1Qualifiers].sort((a, b) => {
    if (a.rankInGroupOrLeague !== b.rankInGroupOrLeague) {
      return a.rankInGroupOrLeague - b.rankInGroupOrLeague;
    }
    if (params.stage1Type !== 'GROUP_STAGE') {
      return 0;
    }
    if (a.points !== b.points) {
      return b.points - a.points;
    }
    for (const tb of params.tiebreakers) {
      if (tb === 'wins' && a.won !== b.won) {
        return b.won - a.won;
      }
      if (tb === 'goal_diff' && a.goalDifference !== b.goalDifference) {
        return b.goalDifference - a.goalDifference;
      }
      if (tb === 'goals_for' && a.goalsFor !== b.goalsFor) {
        return b.goalsFor - a.goalsFor;
      }
      if (tb === 'goals_against' && a.goalsAgainst !== b.goalsAgainst) {
        return a.goalsAgainst - b.goalsAgainst;
      }
      // Regra: A06 Decisão #4 — confronto direto tratado como neutro entre grupos distintos
      if (tb === 'head_to_head') {
        continue;
      }
      if (tb === 'yellow_cards' && params.hasCards) {
        if (a.yellowCards !== b.yellowCards) {
          return a.yellowCards - b.yellowCards;
        }
      }
      if (tb === 'red_cards' && params.hasCards) {
        const expA = a.redCards + a.secondYellowCards;
        const expB = b.redCards + b.secondYellowCards;
        if (expA !== expB) {
          return expA - expB;
        }
      }
    }
    return deterministicSha256Hex(
      `${params.stageId}:s1:${a.clubId}`,
    ).localeCompare(deterministicSha256Hex(`${params.stageId}:s1:${b.clubId}`));
  });

  const seeds: AssignedKnockoutSeed[] = [];
  let rank = 0;

  for (const bye of orderedByes) {
    rank += 1;
    seeds.push({
      clubId: bye.clubId,
      seedRank: rank,
      seedLabel: bye.label ?? `Cabeça #${rank} (Bye)`,
    });
  }

  for (const qualifier of orderedStage1) {
    rank += 1;
    seeds.push({
      clubId: qualifier.clubId,
      seedRank: rank,
      seedLabel: qualifier.label ?? `Seed #${rank}`,
    });
  }

  return seeds;
}
