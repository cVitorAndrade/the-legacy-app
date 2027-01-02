import { type KnockoutDecidedBy } from '@repo/contracts';
import { Injectable } from '@nestjs/common';
import {
  CompetitionNotFoundError,
  CompetitionStageNotReadyError,
} from 'src/modules/competition/application/errors/competition-standings.errors';
import { extractCompetitionStageRules } from 'src/modules/competition/application/services/competition-config-reader';
import { CompetitionRound } from 'src/modules/competition/domain/entities/competition-round.entity';
import {
  KnockoutRound,
  KnockoutTie,
} from 'src/modules/competition/domain/entities/knockout.entities';
import { CompetitionRepository } from 'src/modules/competition/domain/repositories/competition.repository';
import {
  CompetitionMatchReadRecord,
  CompetitionStandingsRepository,
  CreateScheduledMatchRecord,
} from 'src/modules/competition/domain/repositories/competition-standings.repository';
import { TransactionManagerService } from 'src/shared/application/database/protocols/transaction-manager.protocol';
import { Clock } from 'src/shared/domain/protocols/clock.protocol';
import { Random } from 'src/shared/domain/protocols/random.protocol';

export interface SyncKnockoutTieOutcomeRequest {
  readonly federationId: string;
  readonly competitionId: string;
  readonly stageId: string;
  readonly knockoutTieId: string;
}

export interface SyncKnockoutTieOutcomeResult {
  readonly tieId: string;
  readonly tieStatus: KnockoutTie['status'];
  readonly winnerClubId: string | null;
  readonly loserClubId: string | null;
  readonly decidedBy: KnockoutDecidedBy | null;
  readonly nextMatchesCreated: number;
  readonly competitionFinished: boolean;
}

function buildCompetitionRoundMapByKnockoutRound(
  koRounds: readonly KnockoutRound[],
  competitionRounds: readonly CompetitionRound[],
): Map<string, CompetitionRound> {
  const sortedMainRounds = [...koRounds]
    .filter((r) => !r.isThirdPlace)
    .sort((a, b) => a.roundOrder - b.roundOrder);
  const finalRound =
    sortedMainRounds.find((r) => r.roundType === 'final') ??
    sortedMainRounds[sortedMainRounds.length - 1] ??
    null;
  const thirdPlaceRound = koRounds.find((r) => r.isThirdPlace) ?? null;

  const compRoundByNumber = new Map<number, CompetitionRound>(
    competitionRounds.map((cr) => [cr.roundNumber, cr]),
  );

  const map = new Map<string, CompetitionRound>();
  let cycleCounter = 0;
  for (const round of sortedMainRounds) {
    if (round.legsFormat === 'two_legs') {
      cycleCounter += 1;
      const r1 = compRoundByNumber.get(cycleCounter);
      if (r1) map.set(`${round.id}:1`, r1);
      cycleCounter += 1;
      const r2 = compRoundByNumber.get(cycleCounter);
      if (r2) map.set(`${round.id}:2`, r2);
    } else {
      cycleCounter += 1;
      const r1 = compRoundByNumber.get(cycleCounter);
      if (r1) map.set(`${round.id}:1`, r1);
    }
  }

  // Disputa de 3º lugar compartilha o 1º ciclo da Final (alinhado ao fixture-generator)
  if (thirdPlaceRound && finalRound) {
    const finalLeg1 = map.get(`${finalRound.id}:1`);
    if (finalLeg1) {
      map.set(`${thirdPlaceRound.id}:1`, finalLeg1);
    }
  }

  return map;
}

function resolveClubGoalsInMatch(
  match: CompetitionMatchReadRecord,
  clubId: string,
): { goals: number; awayGoals: number } {
  const h = match.homeScore ?? 0;
  const a = match.awayScore ?? 0;
  if (match.homeClubId === clubId) {
    return { goals: h, awayGoals: 0 };
  }
  return { goals: a, awayGoals: a };
}

function resolvePenaltiesForTieOrder(
  match: CompetitionMatchReadRecord,
  tieHomeClubId: string,
): { penHome: number | null; penAway: number | null } {
  if (match.penaltiesHome === null || match.penaltiesAway === null) {
    return { penHome: null, penAway: null };
  }
  if (match.homeClubId === tieHomeClubId) {
    return { penHome: match.penaltiesHome, penAway: match.penaltiesAway };
  }
  return { penHome: match.penaltiesAway, penAway: match.penaltiesHome };
}

/**
 * Regra: CMP-FMT-01, CMP-STG-02, MAT-WO-01, MAT-RET-01 (A18-08)
 * Sincroniza o placar agregado, vencedor/perdedor e progressão de um confronto eliminatório
 * (`KnockoutTie`) após confirmação ou retificação de uma partida `KNOCKOUT`.
 */
@Injectable()
export class SyncKnockoutTieOutcomeUseCase {
  constructor(
    private readonly competitionRepository: CompetitionRepository,
    private readonly standingsRepository: CompetitionStandingsRepository,
    private readonly transactionManager: TransactionManagerService,
    private readonly clock: Clock,
    private readonly random: Random,
  ) {}

  async execute(
    request: SyncKnockoutTieOutcomeRequest,
  ): Promise<SyncKnockoutTieOutcomeResult> {
    const target = await this.competitionRepository.findById(
      request.federationId,
      request.competitionId,
    );
    if (!target) {
      throw new CompetitionNotFoundError();
    }

    const stage = target.stages.find((s) => s.id === request.stageId);
    if (!stage || stage.type !== 'KNOCKOUT') {
      throw new CompetitionStageNotReadyError(
        'Apenas stages KNOCKOUT possuem confrontos eliminatórios.',
      );
    }

    const rules = extractCompetitionStageRules(
      target.competition,
      target.stages,
    );

    return this.transactionManager.execute(async () => {
      const initialTie = await this.standingsRepository.findKnockoutTieById(
        request.federationId,
        request.knockoutTieId,
      );
      if (!initialTie || initialTie.stageId !== stage.id) {
        throw new CompetitionStageNotReadyError(
          'Confronto eliminatório não encontrado nesta competição.',
        );
      }

      // Regra: consistencia-e-concorrencia — trava tie atual e ties de destino em ordem determinística (`FOR UPDATE`)
      const lockIds = [
        initialTie.id,
        initialTie.nextTieId,
        initialTie.loserNextTieId,
      ].filter((id): id is string => typeof id === 'string' && id.length > 0);
      const lockedTies =
        await this.standingsRepository.lockKnockoutTiesForUpdate(
          request.federationId,
          lockIds,
        );
      const lockedById = new Map(lockedTies.map((t) => [t.id, t]));

      const [koRounds, ties, compRounds, tieMatches] = await Promise.all([
        this.standingsRepository.findKnockoutRoundsByStage(
          request.federationId,
          stage.id,
        ),
        this.standingsRepository.findKnockoutTiesByStage(
          request.federationId,
          stage.id,
        ),
        this.standingsRepository.findRoundsByStage(
          request.federationId,
          stage.id,
        ),
        this.standingsRepository.findMatchesByKnockoutTie(
          request.federationId,
          request.knockoutTieId,
        ),
      ]);

      const tie =
        lockedById.get(request.knockoutTieId) ??
        ties.find((t) => t.id === request.knockoutTieId);
      if (!tie) {
        throw new CompetitionStageNotReadyError(
          'Confronto eliminatório não encontrado nesta competição.',
        );
      }

      const round = koRounds.find((r) => r.id === tie.roundId);
      if (!round) {
        throw new CompetitionStageNotReadyError(
          'Rodada eliminatória do confronto não encontrada.',
        );
      }

      const confirmedMatches = tieMatches
        .filter((m) => m.status === 'confirmed')
        .sort((a, b) => (a.legNumber ?? 1) - (b.legNumber ?? 1));

      const requiredLegs = round.legsFormat === 'two_legs' ? 2 : 1;
      const now = this.clock.now();

      if (
        tie.homeClubId === null ||
        tie.awayClubId === null ||
        confirmedMatches.length === 0
      ) {
        return {
          tieId: tie.id,
          tieStatus: tie.status,
          winnerClubId: tie.winnerClubId,
          loserClubId: tie.loserClubId,
          decidedBy: tie.decidedBy,
          nextMatchesCreated: 0,
          competitionFinished: false,
        };
      }

      let aggregateHome = 0;
      let aggregateAway = 0;
      let awayGoalsHomeClub = 0;
      let awayGoalsAwayClub = 0;
      for (const m of confirmedMatches) {
        const homeStat = resolveClubGoalsInMatch(m, tie.homeClubId);
        const awayStat = resolveClubGoalsInMatch(m, tie.awayClubId);
        aggregateHome += homeStat.goals;
        aggregateAway += awayStat.goals;
        awayGoalsHomeClub += homeStat.awayGoals;
        awayGoalsAwayClub += awayStat.awayGoals;
      }

      // Ainda faltando a partida de volta
      if (confirmedMatches.length < requiredLegs) {
        const inProgressTie = new KnockoutTie(
          {
            federationId: tie.federationId,
            seasonId: tie.seasonId,
            competitionId: tie.competitionId,
            stageId: tie.stageId,
            roundId: tie.roundId,
            tieCode: tie.tieCode,
            slotOrder: tie.slotOrder,
            status: 'in_progress',
            isBye: false,
            homeClubId: tie.homeClubId,
            awayClubId: tie.awayClubId,
            homeSeedLabel: tie.homeSeedLabel,
            awaySeedLabel: tie.awaySeedLabel,
            nextTieId: tie.nextTieId,
            nextTieSlot: tie.nextTieSlot,
            loserNextTieId: tie.loserNextTieId,
            loserNextTieSlot: tie.loserNextTieSlot,
            aggregateHome,
            aggregateAway,
            penaltiesHome: null,
            penaltiesAway: null,
            winnerClubId: null,
            loserClubId: null,
            decidedBy: null,
            version: tie.version + 1,
            createdAt: tie.createdAt,
            updatedAt: now,
          },
          tie.id,
        );
        const inProgressSaved =
          await this.standingsRepository.updateKnockoutTie(
            inProgressTie,
            tie.version,
          );
        if (!inProgressSaved) {
          throw new CompetitionStageNotReadyError(
            'O confronto eliminatório foi atualizado concorrentemente. Tente novamente.',
          );
        }
        return {
          tieId: tie.id,
          tieStatus: 'in_progress',
          winnerClubId: null,
          loserClubId: null,
          decidedBy: null,
          nextMatchesCreated: 0,
          competitionFinished: false,
        };
      }

      // Todos os jogos do confronto confirmados → determina vencedor/perdedor/decidedBy
      const decisiveMatch = confirmedMatches[confirmedMatches.length - 1];
      const { penHome, penAway } = resolvePenaltiesForTieOrder(
        decisiveMatch,
        tie.homeClubId,
      );
      const anyWalkover = confirmedMatches.some(
        (m) => m.outcomeKind === 'wo_home' || m.outcomeKind === 'wo_away',
      );
      const anyNotPlayed = confirmedMatches.some(
        (m) => m.outcomeKind === 'not_played',
      );

      let winnerClubId: string | null = null;
      let loserClubId: string | null = null;
      let decidedBy: KnockoutDecidedBy | null = null;

      if (aggregateHome > aggregateAway) {
        winnerClubId = tie.homeClubId;
        loserClubId = tie.awayClubId;
        decidedBy = anyWalkover
          ? 'walkover'
          : anyNotPlayed
            ? 'admin_decision'
            : decisiveMatch.outcomeKind === 'extra_time'
              ? 'extra_time'
              : 'regular';
      } else if (aggregateAway > aggregateHome) {
        winnerClubId = tie.awayClubId;
        loserClubId = tie.homeClubId;
        decidedBy = anyWalkover
          ? 'walkover'
          : anyNotPlayed
            ? 'admin_decision'
            : decisiveMatch.outcomeKind === 'extra_time'
              ? 'extra_time'
              : 'regular';
      } else if (
        requiredLegs === 2 &&
        rules.awayGoalsRule &&
        awayGoalsHomeClub !== awayGoalsAwayClub
      ) {
        winnerClubId =
          awayGoalsHomeClub > awayGoalsAwayClub
            ? tie.homeClubId
            : tie.awayClubId;
        loserClubId =
          winnerClubId === tie.homeClubId ? tie.awayClubId : tie.homeClubId;
        decidedBy = 'away_goals';
      } else if (penHome !== null && penAway !== null && penHome !== penAway) {
        winnerClubId = penHome > penAway ? tie.homeClubId : tie.awayClubId;
        loserClubId =
          winnerClubId === tie.homeClubId ? tie.awayClubId : tie.homeClubId;
        decidedBy = 'penalties';
      } else {
        throw new CompetitionStageNotReadyError(
          'Confronto eliminatório empatado no agregado exige definição por pênaltis ou gol fora para encerrar.',
        );
      }

      const updatedTie = new KnockoutTie(
        {
          federationId: tie.federationId,
          seasonId: tie.seasonId,
          competitionId: tie.competitionId,
          stageId: tie.stageId,
          roundId: tie.roundId,
          tieCode: tie.tieCode,
          slotOrder: tie.slotOrder,
          status: 'finished',
          isBye: false,
          homeClubId: tie.homeClubId,
          awayClubId: tie.awayClubId,
          homeSeedLabel: tie.homeSeedLabel,
          awaySeedLabel: tie.awaySeedLabel,
          nextTieId: tie.nextTieId,
          nextTieSlot: tie.nextTieSlot,
          loserNextTieId: tie.loserNextTieId,
          loserNextTieSlot: tie.loserNextTieSlot,
          aggregateHome,
          aggregateAway,
          penaltiesHome: penHome,
          penaltiesAway: penAway,
          winnerClubId,
          loserClubId,
          decidedBy,
          version: tie.version + 1,
          createdAt: tie.createdAt,
          updatedAt: now,
        },
        tie.id,
      );
      const tieSaved = await this.standingsRepository.updateKnockoutTie(
        updatedTie,
        tie.version,
      );
      if (!tieSaved) {
        throw new CompetitionStageNotReadyError(
          'O confronto eliminatório foi atualizado concorrentemente. Tente novamente.',
        );
      }

      const compRoundMap = buildCompetitionRoundMapByKnockoutRound(
        koRounds,
        compRounds,
      );
      const koRoundById = new Map(koRounds.map((r) => [r.id, r]));
      const tiesById = new Map(ties.map((t) => [t.id, t]));
      for (const locked of lockedTies) {
        tiesById.set(locked.id, locked);
      }
      tiesById.set(updatedTie.id, updatedTie);

      let nextMatchesCreated = 0;

      const propagateToTarget = async (
        targetTieId: string | null,
        targetSlot: 'home' | 'away' | null,
        advancingClubId: string,
      ) => {
        if (!targetTieId || !targetSlot) return;
        const targetTie = tiesById.get(targetTieId);
        if (!targetTie) return;

        const nextHome =
          targetSlot === 'home' ? advancingClubId : targetTie.homeClubId;
        const nextAway =
          targetSlot === 'away' ? advancingClubId : targetTie.awayClubId;

        const existingTargetMatches =
          await this.standingsRepository.findMatchesByKnockoutTie(
            request.federationId,
            targetTie.id,
          );
        const clubsChanged =
          nextHome !== targetTie.homeClubId ||
          nextAway !== targetTie.awayClubId;

        if (clubsChanged && existingTargetMatches.length > 0) {
          const hasNonScheduled = existingTargetMatches.some(
            (m) => m.status !== 'scheduled',
          );
          if (hasNonScheduled) {
            throw new CompetitionStageNotReadyError(
              `Não é possível alterar o classificado para "${targetTie.tieCode}" pois a fase seguinte já possui partida em andamento ou confirmada.`,
            );
          }
          await this.standingsRepository.deleteScheduledMatchesByKnockoutTie(
            request.federationId,
            targetTie.id,
          );
        }

        const hasBothClubs = nextHome !== null && nextAway !== null;
        const nextStatus: KnockoutTie['status'] =
          targetTie.status === 'finished'
            ? 'finished'
            : hasBothClubs
              ? 'scheduled'
              : 'tbd';

        const refreshedTarget = new KnockoutTie(
          {
            federationId: targetTie.federationId,
            seasonId: targetTie.seasonId,
            competitionId: targetTie.competitionId,
            stageId: targetTie.stageId,
            roundId: targetTie.roundId,
            tieCode: targetTie.tieCode,
            slotOrder: targetTie.slotOrder,
            status: nextStatus,
            isBye: targetTie.isBye,
            homeClubId: nextHome,
            awayClubId: nextAway,
            homeSeedLabel: targetTie.homeSeedLabel,
            awaySeedLabel: targetTie.awaySeedLabel,
            nextTieId: targetTie.nextTieId,
            nextTieSlot: targetTie.nextTieSlot,
            loserNextTieId: targetTie.loserNextTieId,
            loserNextTieSlot: targetTie.loserNextTieSlot,
            aggregateHome: targetTie.aggregateHome,
            aggregateAway: targetTie.aggregateAway,
            penaltiesHome: targetTie.penaltiesHome,
            penaltiesAway: targetTie.penaltiesAway,
            winnerClubId: targetTie.winnerClubId,
            loserClubId: targetTie.loserClubId,
            decidedBy: targetTie.decidedBy,
            version: targetTie.version + 1,
            createdAt: targetTie.createdAt,
            updatedAt: now,
          },
          targetTie.id,
        );
        const targetSaved = await this.standingsRepository.updateKnockoutTie(
          refreshedTarget,
          targetTie.version,
        );
        if (!targetSaved) {
          throw new CompetitionStageNotReadyError(
            `O confronto "${targetTie.tieCode}" foi atualizado concorrentemente. Tente novamente.`,
          );
        }
        tiesById.set(refreshedTarget.id, refreshedTarget);

        const needsMatchCreation =
          hasBothClubs && (existingTargetMatches.length === 0 || clubsChanged);
        if (needsMatchCreation) {
          const targetRound = koRoundById.get(targetTie.roundId);
          const roundLeg1 = compRoundMap.get(`${targetTie.roundId}:1`);
          if (targetRound && roundLeg1) {
            const toCreate: CreateScheduledMatchRecord[] = [];
            if (targetRound.legsFormat === 'single_leg') {
              toCreate.push({
                id: this.random.uuid(),
                federationId: request.federationId,
                seasonId: target.competition.seasonId,
                competitionId: target.competition.id,
                stageId: stage.id,
                competitionRoundId: roundLeg1.id,
                groupId: null,
                knockoutTieId: targetTie.id,
                legNumber: 1,
                roundNumber: roundLeg1.roundNumber,
                homeClubId: nextHome,
                awayClubId: nextAway,
                createdAt: now,
              });
            } else {
              const roundLeg2 =
                compRoundMap.get(`${targetTie.roundId}:2`) ?? roundLeg1;
              // Regra: CMP-FMT-01 — melhor seed (`homeClubId`) decide a Volta em casa
              toCreate.push({
                id: this.random.uuid(),
                federationId: request.federationId,
                seasonId: target.competition.seasonId,
                competitionId: target.competition.id,
                stageId: stage.id,
                competitionRoundId: roundLeg1.id,
                groupId: null,
                knockoutTieId: targetTie.id,
                legNumber: 1,
                roundNumber: roundLeg1.roundNumber,
                homeClubId: nextAway,
                awayClubId: nextHome,
                createdAt: now,
              });
              toCreate.push({
                id: this.random.uuid(),
                federationId: request.federationId,
                seasonId: target.competition.seasonId,
                competitionId: target.competition.id,
                stageId: stage.id,
                competitionRoundId: roundLeg2.id,
                groupId: null,
                knockoutTieId: targetTie.id,
                legNumber: 2,
                roundNumber: roundLeg2.roundNumber,
                homeClubId: nextHome,
                awayClubId: nextAway,
                createdAt: now,
              });
            }
            await this.standingsRepository.createManyScheduledMatches(toCreate);
            nextMatchesCreated += toCreate.length;
          }
        }
      };

      await propagateToTarget(tie.nextTieId, tie.nextTieSlot, winnerClubId);
      await propagateToTarget(
        tie.loserNextTieId,
        tie.loserNextTieSlot,
        loserClubId,
      );

      // Verifica se todos os confrontos da fase eliminatória estão finalizados → encerra stage e competição
      const allTiesFinished = Array.from(tiesById.values()).every(
        (t) => t.status === 'finished',
      );
      let competitionFinished = false;
      if (allTiesFinished && target.competition.status === 'active') {
        await this.competitionRepository.updateStageStatus(
          request.federationId,
          stage.id,
          'finished',
          now,
          'active',
        );
        const compDone =
          await this.competitionRepository.updateCompetitionStatus(
            request.federationId,
            target.competition.id,
            'finished',
            now,
            'active',
          );
        competitionFinished = compDone;
      }

      return {
        tieId: updatedTie.id,
        tieStatus: updatedTie.status,
        winnerClubId,
        loserClubId,
        decidedBy,
        nextMatchesCreated,
        competitionFinished,
      };
    });
  }
}
