import { Injectable } from '@nestjs/common';
import { Prisma } from '@repo/database';
import {
  type CardCountScope,
  type CompetitionParticipantOriginType,
  type ContractMatchEventType,
  type ContractMatchGoalStyle,
  type ContractMatchOutcomeKind,
  type ContractMatchStatus,
} from '@repo/contracts';
import { CompetitionConflictError } from 'src/modules/competition/application/errors/competition-standings.errors';
import { CompetitionParticipant } from 'src/modules/competition/domain/entities/competition-participant.entity';
import {
  CompetitionRound,
  Trophy,
} from 'src/modules/competition/domain/entities/competition-round.entity';
import {
  KnockoutRound,
  KnockoutTie,
} from 'src/modules/competition/domain/entities/knockout.entities';
import {
  StageGroup,
  StageStanding,
} from 'src/modules/competition/domain/entities/stage-standing.entity';
import {
  CompetitionMatchReadRecord,
  CompetitionStandingsRepository,
  CreateScheduledMatchRecord,
  UpdateCompetitionRoundTimelineItem,
} from 'src/modules/competition/domain/repositories/competition-standings.repository';
import {
  type RankingActiveSuspensionRecord,
  type RankingAppearanceRecord,
  type RankingMatchEventRecord,
} from 'src/modules/competition/domain/services/rankings-calculator.service';
import {
  type ConfirmedStageMatchInput,
  type StageCardEventInput,
} from 'src/modules/competition/domain/services/standings-calculator.service';
import { PrismaService } from 'src/shared/infrastructure/database/prisma/prisma.service';
import { PrismaCompetitionStandingsMapper } from '../mappers/prisma-competition-standings.mapper';

function translatePrismaConflict(error: unknown, context: string): never {
  if (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === 'P2002'
  ) {
    throw new CompetitionConflictError(
      `Conflito de unicidade ao persistir ${context}. Recarregue e tente novamente.`,
      { prismaCode: error.code, target: error.meta?.target },
    );
  }
  throw error;
}

@Injectable()
export class PrismaCompetitionStandingsRepository
  implements CompetitionStandingsRepository
{
  constructor(private readonly prismaService: PrismaService) {}

  async findParticipantsByCompetition(
    federationId: string,
    competitionId: string,
  ): Promise<CompetitionParticipant[]> {
    const rows = await this.prismaService.competitionParticipant.findMany({
      where: { federationId, competitionId },
      orderBy: [
        { seedRank: 'asc' },
        { manualOrder: 'asc' },
        { originPosition: 'asc' },
        { id: 'asc' },
      ],
    });
    return rows.map((row) =>
      PrismaCompetitionStandingsMapper.toParticipantDomain(row),
    );
  }

  async findParticipantsBySeason(
    federationId: string,
    seasonId: string,
  ): Promise<CompetitionParticipant[]> {
    const rows = await this.prismaService.competitionParticipant.findMany({
      where: { federationId, seasonId },
      orderBy: [
        { competitionId: 'asc' },
        { seedRank: 'asc' },
        { manualOrder: 'asc' },
        { id: 'asc' },
      ],
    });
    return rows.map((row) =>
      PrismaCompetitionStandingsMapper.toParticipantDomain(row),
    );
  }

  async createManyParticipants(
    participants: CompetitionParticipant[],
  ): Promise<void> {
    if (participants.length === 0) return;
    try {
      await this.prismaService.competitionParticipant.createMany({
        data: participants.map((p) =>
          PrismaCompetitionStandingsMapper.toParticipantPersistence(p),
        ),
      });
    } catch (error: unknown) {
      translatePrismaConflict(error, 'participantes da competição');
    }
  }

  async replaceParticipantsByOriginTypes(
    federationId: string,
    competitionId: string,
    originTypesToReplace: readonly CompetitionParticipantOriginType[],
    nextParticipants: CompetitionParticipant[],
  ): Promise<void> {
    try {
      if (originTypesToReplace.length > 0) {
        await this.prismaService.competitionParticipant.deleteMany({
          where: {
            federationId,
            competitionId,
            originType: { in: [...originTypesToReplace] },
          },
        });
      }
      if (nextParticipants.length > 0) {
        await this.prismaService.competitionParticipant.createMany({
          data: nextParticipants.map((p) =>
            PrismaCompetitionStandingsMapper.toParticipantPersistence(p),
          ),
        });
      }
    } catch (error: unknown) {
      translatePrismaConflict(error, 'participantes da competição');
    }
  }

  async replaceAllCompetitionParticipants(
    federationId: string,
    competitionId: string,
    nextParticipants: CompetitionParticipant[],
  ): Promise<void> {
    try {
      await this.prismaService.competitionParticipant.deleteMany({
        where: { federationId, competitionId },
      });
      if (nextParticipants.length > 0) {
        await this.prismaService.competitionParticipant.createMany({
          data: nextParticipants.map((p) =>
            PrismaCompetitionStandingsMapper.toParticipantPersistence(p),
          ),
        });
      }
    } catch (error: unknown) {
      translatePrismaConflict(error, 'participantes da competição');
    }
  }

  async updateParticipantSeedRanks(
    federationId: string,
    competitionId: string,
    seeds: ReadonlyArray<{
      readonly clubId: string;
      readonly seedRank: number;
    }>,
    updatedAt: Date,
  ): Promise<void> {
    if (seeds.length === 0) return;
    try {
      // Limpa seedRank anterior antes de gravar novos para evitar colisão temporária no índice parcial único
      await this.prismaService.competitionParticipant.updateMany({
        where: { federationId, competitionId },
        data: { seedRank: null, updatedAt },
      });
      for (const item of seeds) {
        await this.prismaService.competitionParticipant.updateMany({
          where: {
            federationId,
            competitionId,
            clubId: item.clubId,
          },
          data: { seedRank: item.seedRank, updatedAt },
        });
      }
    } catch (error: unknown) {
      translatePrismaConflict(error, 'seeds dos participantes');
    }
  }

  async findGroupsByStage(
    federationId: string,
    stageId: string,
  ): Promise<StageGroup[]> {
    const rows = await this.prismaService.stageGroup.findMany({
      where: { federationId, stageId },
      orderBy: [{ order: 'asc' }, { id: 'asc' }],
    });
    return rows.map((r) =>
      PrismaCompetitionStandingsMapper.toStageGroupDomain(r),
    );
  }

  async createManyGroups(groups: StageGroup[]): Promise<void> {
    if (groups.length === 0) return;
    try {
      await this.prismaService.stageGroup.createMany({
        data: groups.map((g) =>
          PrismaCompetitionStandingsMapper.toStageGroupPersistence(g),
        ),
      });
    } catch (error: unknown) {
      translatePrismaConflict(error, 'grupos da fase');
    }
  }

  async findStandingsByStage(
    federationId: string,
    stageId: string,
  ): Promise<StageStanding[]> {
    const rows = await this.prismaService.stageStanding.findMany({
      where: { federationId, stageId },
      orderBy: [{ groupId: 'asc' }, { position: 'asc' }, { id: 'asc' }],
    });
    return rows.map((r) =>
      PrismaCompetitionStandingsMapper.toStageStandingDomain(r),
    );
  }

  async findStandingsBySeason(
    federationId: string,
    seasonId: string,
  ): Promise<StageStanding[]> {
    const rows = await this.prismaService.stageStanding.findMany({
      where: { federationId, seasonId },
      orderBy: [
        { competitionId: 'asc' },
        { stageId: 'asc' },
        { groupId: 'asc' },
        { position: 'asc' },
        { id: 'asc' },
      ],
    });
    return rows.map((r) =>
      PrismaCompetitionStandingsMapper.toStageStandingDomain(r),
    );
  }

  async upsertManyStandings(standings: StageStanding[]): Promise<void> {
    try {
      for (const standing of standings) {
        const data =
          PrismaCompetitionStandingsMapper.toStageStandingPersistence(standing);
        // Regra: PLT-TEN-01 — update sempre escopado explicitamente por federationId
        const updated = await this.prismaService.stageStanding.updateMany({
          where: {
            federationId: standing.federationId,
            stageId: standing.stageId,
            clubId: standing.clubId,
          },
          data: {
            groupId: data.groupId,
            position: data.position,
            previousRank: data.previousRank,
            played: data.played,
            won: data.won,
            drawn: data.drawn,
            lost: data.lost,
            goalsFor: data.goalsFor,
            goalsAgainst: data.goalsAgainst,
            goalDifference: data.goalDifference,
            points: data.points,
            pointsDeduction: data.pointsDeduction,
            yellowCards: data.yellowCards,
            secondYellowCards: data.secondYellowCards,
            redCards: data.redCards,
            formJson: data.formJson,
            homePlayed: data.homePlayed,
            homeWon: data.homeWon,
            homeDrawn: data.homeDrawn,
            homeLost: data.homeLost,
            homeGoalsFor: data.homeGoalsFor,
            homeGoalsAgainst: data.homeGoalsAgainst,
            homePoints: data.homePoints,
            homeFormJson: data.homeFormJson,
            awayPlayed: data.awayPlayed,
            awayWon: data.awayWon,
            awayDrawn: data.awayDrawn,
            awayLost: data.awayLost,
            awayGoalsFor: data.awayGoalsFor,
            awayGoalsAgainst: data.awayGoalsAgainst,
            awayPoints: data.awayPoints,
            awayFormJson: data.awayFormJson,
            version: data.version,
            updatedAt: data.updatedAt,
          },
        });
        if (updated.count === 0) {
          await this.prismaService.stageStanding.create({ data });
        }
      }
    } catch (error: unknown) {
      translatePrismaConflict(error, 'classificação da fase');
    }
  }

  async findKnockoutRoundsByStage(
    federationId: string,
    stageId: string,
  ): Promise<KnockoutRound[]> {
    const rows = await this.prismaService.knockoutRound.findMany({
      where: { federationId, stageId },
      orderBy: [{ roundOrder: 'asc' }, { id: 'asc' }],
    });
    return rows.map((r) =>
      PrismaCompetitionStandingsMapper.toKnockoutRoundDomain(r),
    );
  }

  async findKnockoutTiesByStage(
    federationId: string,
    stageId: string,
  ): Promise<KnockoutTie[]> {
    const rows = await this.prismaService.knockoutTie.findMany({
      where: { federationId, stageId },
      orderBy: [{ slotOrder: 'asc' }, { id: 'asc' }],
    });
    return rows.map((r) =>
      PrismaCompetitionStandingsMapper.toKnockoutTieDomain(r),
    );
  }

  async findFinalTiesBySeason(
    federationId: string,
    seasonId: string,
  ): Promise<Map<string, KnockoutTie>> {
    const finalRounds = await this.prismaService.knockoutRound.findMany({
      where: { federationId, seasonId, roundType: 'final' },
      include: {
        ties: {
          orderBy: { slotOrder: 'asc' },
        },
      },
    });
    const map = new Map<string, KnockoutTie>();
    for (const round of finalRounds) {
      const firstTie = round.ties[0];
      if (firstTie) {
        map.set(
          round.competitionId,
          PrismaCompetitionStandingsMapper.toKnockoutTieDomain(firstTie),
        );
      }
    }
    return map;
  }

  async createManyKnockoutRounds(rounds: KnockoutRound[]): Promise<void> {
    if (rounds.length === 0) return;
    try {
      await this.prismaService.knockoutRound.createMany({
        data: rounds.map((r) =>
          PrismaCompetitionStandingsMapper.toKnockoutRoundPersistence(r),
        ),
      });
    } catch (error: unknown) {
      translatePrismaConflict(error, 'rodadas eliminatórias');
    }
  }

  async createManyKnockoutTies(ties: KnockoutTie[]): Promise<void> {
    if (ties.length === 0) return;

    try {
      // Insere sem self-FKs (nextTieId / loserNextTieId) primeiro para satisfazer integridade referencial
      await this.prismaService.knockoutTie.createMany({
        data: ties.map((tie) => ({
          ...PrismaCompetitionStandingsMapper.toKnockoutTiePersistence(tie),
          nextTieId: null,
          nextTieSlot: null,
          loserNextTieId: null,
          loserNextTieSlot: null,
        })),
      });

      const withLinks = ties.filter(
        (tie) => tie.nextTieId !== null || tie.loserNextTieId !== null,
      );
      for (const tie of withLinks) {
        // Regra: PLT-TEN-01 — atualização escopada por federationId
        await this.prismaService.knockoutTie.updateMany({
          where: { id: tie.id, federationId: tie.federationId },
          data: {
            nextTieId: tie.nextTieId,
            nextTieSlot: tie.nextTieSlot,
            loserNextTieId: tie.loserNextTieId,
            loserNextTieSlot: tie.loserNextTieSlot,
          },
        });
      }
    } catch (error: unknown) {
      translatePrismaConflict(error, 'confrontos eliminatórios');
    }
  }

  async findKnockoutTieById(
    federationId: string,
    tieId: string,
  ): Promise<KnockoutTie | null> {
    const row = await this.prismaService.knockoutTie.findFirst({
      where: { federationId, id: tieId },
    });
    return row
      ? PrismaCompetitionStandingsMapper.toKnockoutTieDomain(row)
      : null;
  }

  async lockKnockoutTiesForUpdate(
    federationId: string,
    tieIds: readonly string[],
  ): Promise<KnockoutTie[]> {
    const sortedIds = Array.from(new Set(tieIds)).sort();
    if (sortedIds.length === 0) return [];
    // Regra: consistencia-e-concorrencia, PLT-TEN-01 — lock pessimista em ordem determinística sem deadlock
    await this.prismaService.$queryRaw<Array<{ id: string }>>(
      Prisma.sql`SELECT "id" FROM "knockout_ties" WHERE "federationId" = ${federationId} AND "id" IN (${Prisma.join(sortedIds)}) ORDER BY "id" ASC FOR UPDATE`,
    );
    const rows = await this.prismaService.knockoutTie.findMany({
      where: { federationId, id: { in: sortedIds } },
      orderBy: { id: 'asc' },
    });
    return rows.map((row) =>
      PrismaCompetitionStandingsMapper.toKnockoutTieDomain(row),
    );
  }

  async updateKnockoutTie(
    tie: KnockoutTie,
    expectedVersion?: number,
  ): Promise<boolean> {
    try {
      const data =
        PrismaCompetitionStandingsMapper.toKnockoutTiePersistence(tie);
      const result = await this.prismaService.knockoutTie.updateMany({
        where: {
          id: tie.id,
          federationId: tie.federationId,
          ...(expectedVersion !== undefined
            ? { version: expectedVersion }
            : {}),
        },
        data: {
          status: data.status,
          homeClubId: data.homeClubId,
          awayClubId: data.awayClubId,
          aggregateHome: data.aggregateHome,
          aggregateAway: data.aggregateAway,
          penaltiesHome: data.penaltiesHome,
          penaltiesAway: data.penaltiesAway,
          winnerClubId: data.winnerClubId,
          loserClubId: data.loserClubId,
          decidedBy: data.decidedBy,
          version: data.version,
          updatedAt: data.updatedAt,
        },
      });
      return result.count > 0;
    } catch (error: unknown) {
      translatePrismaConflict(error, 'confronto eliminatório');
      return false;
    }
  }

  async findMatchesByKnockoutTie(
    federationId: string,
    tieId: string,
  ): Promise<CompetitionMatchReadRecord[]> {
    const rows = await this.prismaService.match.findMany({
      where: { federationId, knockoutTieId: tieId },
      select: {
        id: true,
        stageId: true,
        competitionRoundId: true,
        groupId: true,
        knockoutTieId: true,
        legNumber: true,
        roundNumber: true,
        homeClubId: true,
        awayClubId: true,
        homeScore: true,
        awayScore: true,
        penaltiesHome: true,
        penaltiesAway: true,
        outcomeKind: true,
        status: true,
        motmPlayerId: true,
        confirmedAt: true,
      },
      orderBy: [{ legNumber: 'asc' }, { id: 'asc' }],
    });
    return rows.map((r) => ({
      ...r,
      outcomeKind: r.outcomeKind as ContractMatchOutcomeKind,
      status: r.status as ContractMatchStatus,
    }));
  }

  async deleteScheduledMatchesByKnockoutTie(
    federationId: string,
    tieId: string,
  ): Promise<void> {
    await this.prismaService.match.deleteMany({
      where: {
        federationId,
        knockoutTieId: tieId,
        status: 'scheduled',
      },
    });
  }

  async findRoundsByStage(
    federationId: string,
    stageId: string,
  ): Promise<CompetitionRound[]> {
    const rows = await this.prismaService.competitionRound.findMany({
      where: { federationId, stageId },
      orderBy: [{ roundNumber: 'asc' }, { id: 'asc' }],
    });
    return rows.map((r) =>
      PrismaCompetitionStandingsMapper.toCompetitionRoundDomain(r),
    );
  }

  async createManyRounds(rounds: CompetitionRound[]): Promise<void> {
    if (rounds.length === 0) return;
    try {
      await this.prismaService.competitionRound.createMany({
        data: rounds.map((r) =>
          PrismaCompetitionStandingsMapper.toCompetitionRoundPersistence(r),
        ),
      });
    } catch (error: unknown) {
      translatePrismaConflict(error, 'rodadas da competição');
    }
  }

  async updateRoundsTimeline(
    federationId: string,
    updates: readonly UpdateCompetitionRoundTimelineItem[],
  ): Promise<void> {
    for (const item of updates) {
      await this.prismaService.competitionRound.updateMany({
        where: { id: item.id, federationId },
        data: {
          status: item.status,
          opensAt: item.opensAt,
          closesAt: item.closesAt,
          graceEndsAt: item.graceEndsAt,
          updatedAt: item.updatedAt,
          version: { increment: 1 },
        },
      });
    }
  }

  async countMatchesByStage(
    federationId: string,
    stageId: string,
  ): Promise<number> {
    return this.prismaService.match.count({
      where: { federationId, stageId },
    });
  }

  async countUnconfirmedMatchesByStage(
    federationId: string,
    stageId: string,
  ): Promise<number> {
    return this.prismaService.match.count({
      where: {
        federationId,
        stageId,
        status: { not: 'confirmed' },
      },
    });
  }

  async createManyScheduledMatches(
    matches: readonly CreateScheduledMatchRecord[],
  ): Promise<void> {
    if (matches.length === 0) return;
    try {
      await this.prismaService.match.createMany({
        data: matches.map((m) => ({
          id: m.id,
          federationId: m.federationId,
          seasonId: m.seasonId,
          competitionId: m.competitionId,
          stageId: m.stageId,
          competitionRoundId: m.competitionRoundId,
          groupId: m.groupId,
          knockoutTieId: m.knockoutTieId,
          legNumber: m.legNumber,
          roundNumber: m.roundNumber,
          homeClubId: m.homeClubId,
          awayClubId: m.awayClubId,
          outcomeKind: 'normal',
          status: 'scheduled',
          scheduleStatus: 'unscheduled',
          version: 1,
          createdAt: m.createdAt,
          updatedAt: m.createdAt,
        })),
      });
    } catch (error: unknown) {
      translatePrismaConflict(error, 'partidas agendadas');
    }
  }

  async findMatchesByCompetition(
    federationId: string,
    competitionId: string,
  ): Promise<CompetitionMatchReadRecord[]> {
    const rows = await this.prismaService.match.findMany({
      where: { federationId, competitionId },
      select: {
        id: true,
        stageId: true,
        competitionRoundId: true,
        groupId: true,
        knockoutTieId: true,
        legNumber: true,
        roundNumber: true,
        homeClubId: true,
        awayClubId: true,
        homeScore: true,
        awayScore: true,
        penaltiesHome: true,
        penaltiesAway: true,
        outcomeKind: true,
        status: true,
        motmPlayerId: true,
        confirmedAt: true,
      },
      orderBy: [{ roundNumber: 'asc' }, { legNumber: 'asc' }, { id: 'asc' }],
    });

    return rows.map((r) => ({
      ...r,
      outcomeKind: r.outcomeKind as ContractMatchOutcomeKind,
      status: r.status as ContractMatchStatus,
    }));
  }

  async findConfirmedMatchesByStage(
    federationId: string,
    stageId: string,
  ): Promise<ConfirmedStageMatchInput[]> {
    const rows = await this.prismaService.match.findMany({
      where: {
        federationId,
        stageId,
        status: 'confirmed',
      },
      select: {
        id: true,
        groupId: true,
        roundNumber: true,
        homeClubId: true,
        awayClubId: true,
        homeScore: true,
        awayScore: true,
        outcomeKind: true,
        confirmedAt: true,
      },
      orderBy: [{ roundNumber: 'asc' }, { confirmedAt: 'asc' }, { id: 'asc' }],
    });

    return rows.map((r) => ({
      id: r.id,
      groupId: r.groupId,
      roundNumber: r.roundNumber,
      homeClubId: r.homeClubId,
      awayClubId: r.awayClubId,
      homeScore: r.homeScore,
      awayScore: r.awayScore,
      outcomeKind: r.outcomeKind as ContractMatchOutcomeKind,
      confirmedAt: r.confirmedAt ?? new Date(0),
    }));
  }

  async findCardEventsByStage(
    federationId: string,
    stageId: string,
  ): Promise<StageCardEventInput[]> {
    const rows = await this.prismaService.matchEvent.findMany({
      where: {
        federationId,
        type: { in: ['yellow', 'second_yellow', 'red'] },
        match: {
          federationId,
          stageId,
          status: 'confirmed',
        },
      },
      select: {
        clubId: true,
        type: true,
      },
    });

    return rows.map((r) => ({
      clubId: r.clubId,
      type: r.type as 'yellow' | 'second_yellow' | 'red',
    }));
  }

  async findMatchEventsByCompetition(
    federationId: string,
    competitionId: string,
  ): Promise<RankingMatchEventRecord[]> {
    const rows = await this.prismaService.matchEvent.findMany({
      where: {
        federationId,
        match: {
          federationId,
          competitionId,
          status: 'confirmed',
        },
      },
      select: {
        id: true,
        matchId: true,
        clubId: true,
        playerId: true,
        relatedPlayerId: true,
        type: true,
        goalStyle: true,
      },
    });

    return rows.map((r) => ({
      id: r.id,
      matchId: r.matchId,
      clubId: r.clubId,
      playerId: r.playerId,
      relatedPlayerId: r.relatedPlayerId,
      type: r.type as ContractMatchEventType,
      goalStyle: r.goalStyle as ContractMatchGoalStyle | null,
    }));
  }

  async findAppearancesByCompetition(
    federationId: string,
    competitionId: string,
  ): Promise<RankingAppearanceRecord[]> {
    const rows = await this.prismaService.matchPlayerAppearance.findMany({
      where: {
        federationId,
        match: {
          federationId,
          competitionId,
          status: 'confirmed',
        },
      },
      select: {
        matchId: true,
        clubId: true,
        playerId: true,
        isStarter: true,
        participated: true,
        isGoalkeeperAppearance: true,
        rating: true,
        isMotm: true,
      },
    });

    return rows.map((r) => ({
      matchId: r.matchId,
      clubId: r.clubId,
      playerId: r.playerId,
      isStarter: r.isStarter,
      participated: r.participated,
      isGoalkeeperAppearance: r.isGoalkeeperAppearance,
      rating: r.rating !== null ? Number(r.rating) : null,
      isMotm: r.isMotm,
    }));
  }

  async findActiveSuspensionsBySeason(
    federationId: string,
    seasonId: string,
  ): Promise<RankingActiveSuspensionRecord[]> {
    const rows = await this.prismaService.playerSuspension.findMany({
      where: {
        federationId,
        seasonId,
        status: 'active',
      },
      select: {
        playerId: true,
        competitionId: true,
        cardScopeApplied: true,
      },
    });

    return rows.map((r) => ({
      playerId: r.playerId,
      competitionId: r.competitionId,
      cardScopeApplied: r.cardScopeApplied as CardCountScope,
    }));
  }

  async findTrophiesBySeason(
    federationId: string,
    seasonId: string,
  ): Promise<Trophy[]> {
    const rows = await this.prismaService.trophy.findMany({
      where: { federationId, seasonId },
      orderBy: [{ awardedAt: 'desc' }, { id: 'asc' }],
    });
    return rows.map((r) => PrismaCompetitionStandingsMapper.toTrophyDomain(r));
  }

  async findTrophiesByCompetition(
    federationId: string,
    competitionId: string,
  ): Promise<Trophy[]> {
    const rows = await this.prismaService.trophy.findMany({
      where: { federationId, competitionId },
      orderBy: [{ awardedAt: 'desc' }, { id: 'asc' }],
    });
    return rows.map((r) => PrismaCompetitionStandingsMapper.toTrophyDomain(r));
  }
}
