import { DomainError } from 'src/shared/domain/errors/domain.error';
import { CompetitionParticipant } from 'src/modules/competition/domain/entities/competition-participant.entity';
import { CompetitionRound } from 'src/modules/competition/domain/entities/competition-round.entity';
import {
  KnockoutRound,
  KnockoutTie,
} from 'src/modules/competition/domain/entities/knockout.entities';
import {
  StageGroup,
  StageStanding,
} from 'src/modules/competition/domain/entities/stage-standing.entity';
import { PrismaCompetitionStandingsMapper } from './prisma-competition-standings.mapper';

describe('PrismaCompetitionStandingsMapper', () => {
  const now = new Date('2026-06-01T12:00:00.000Z');

  it('realiza round-trip completo de CompetitionParticipant, StageGroup, StageStanding, KnockoutRound, KnockoutTie, CompetitionRound e Trophy', () => {
    const participant = new CompetitionParticipant(
      {
        federationId: 'fed-1',
        seasonId: 'season-1',
        competitionId: 'cup-1',
        clubId: 'club-1',
        qualificationRuleId: 'rule-1',
        originType: 'qualification_rule',
        originPosition: 2,
        manualOrder: null,
        seedRank: 1,
        entryStage: 'knockout_bye',
        drawSeed: 'seed-xyz',
        confirmedByUserId: 'user-1',
        confirmedAt: now,
        createdAt: now,
        updatedAt: now,
      },
      'part-1',
    );
    const pPers =
      PrismaCompetitionStandingsMapper.toParticipantPersistence(participant);
    const pDom = PrismaCompetitionStandingsMapper.toParticipantDomain({
      ...pPers,
      qualificationRuleId: pPers.qualificationRuleId ?? null,
      originPosition: pPers.originPosition ?? null,
      manualOrder: pPers.manualOrder ?? null,
      seedRank: pPers.seedRank ?? null,
      entryStage: pPers.entryStage ?? 'initial',
      drawSeed: pPers.drawSeed ?? null,
      confirmedByUserId: pPers.confirmedByUserId ?? null,
    });
    expect(pDom.id).toBe('part-1');
    expect(pDom.entryStage).toBe('knockout_bye');

    const group = new StageGroup(
      {
        federationId: 'fed-1',
        seasonId: 'season-1',
        competitionId: 'cup-1',
        stageId: 'st-1',
        name: 'Grupo A',
        shortName: 'A',
        order: 1,
        createdAt: now,
        updatedAt: now,
      },
      'grp-1',
    );
    const gDom = PrismaCompetitionStandingsMapper.toStageGroupDomain(
      PrismaCompetitionStandingsMapper.toStageGroupPersistence(group),
    );
    expect(gDom.name).toBe('Grupo A');

    const standing = new StageStanding(
      {
        federationId: 'fed-1',
        seasonId: 'season-1',
        competitionId: 'comp-1',
        stageId: 'st-1',
        groupId: null,
        clubId: 'club-1',
        position: 1,
        previousRank: 2,
        homeWon: 1,
        homeGoalsFor: 2,
        homeGoalsAgainst: 0,
        homePoints: 3,
        form: ['W'],
        homeForm: ['W'],
        createdAt: now,
        updatedAt: now,
      },
      'std-1',
    );
    const sPers =
      PrismaCompetitionStandingsMapper.toStageStandingPersistence(standing);
    const sDom = PrismaCompetitionStandingsMapper.toStageStandingDomain({
      ...sPers,
      groupId: sPers.groupId ?? null,
      previousRank: sPers.previousRank ?? null,
      played: sPers.played ?? 0,
      won: sPers.won ?? 0,
      drawn: sPers.drawn ?? 0,
      lost: sPers.lost ?? 0,
      goalsFor: sPers.goalsFor ?? 0,
      goalsAgainst: sPers.goalsAgainst ?? 0,
      goalDifference: sPers.goalDifference ?? 0,
      points: sPers.points ?? 0,
      pointsDeduction: sPers.pointsDeduction ?? 0,
      yellowCards: sPers.yellowCards ?? 0,
      secondYellowCards: sPers.secondYellowCards ?? 0,
      redCards: sPers.redCards ?? 0,
      formJson: ['W', 'INVALID'],
      homePlayed: sPers.homePlayed ?? 0,
      homeWon: sPers.homeWon ?? 0,
      homeDrawn: sPers.homeDrawn ?? 0,
      homeLost: sPers.homeLost ?? 0,
      homeGoalsFor: sPers.homeGoalsFor ?? 0,
      homeGoalsAgainst: sPers.homeGoalsAgainst ?? 0,
      homePoints: sPers.homePoints ?? 0,
      homeFormJson: ['W'],
      awayPlayed: sPers.awayPlayed ?? 0,
      awayWon: sPers.awayWon ?? 0,
      awayDrawn: sPers.awayDrawn ?? 0,
      awayLost: sPers.awayLost ?? 0,
      awayGoalsFor: sPers.awayGoalsFor ?? 0,
      awayGoalsAgainst: sPers.awayGoalsAgainst ?? 0,
      awayPoints: sPers.awayPoints ?? 0,
      awayFormJson: [],
      version: sPers.version ?? 1,
    });
    expect(sDom.form).toEqual(['W']);
    expect(sDom.points).toBe(3);

    const koRound = new KnockoutRound(
      {
        federationId: 'fed-1',
        seasonId: 'season-1',
        competitionId: 'cup-1',
        stageId: 'st-2',
        name: 'Final',
        shortName: 'FIN',
        roundOrder: 1,
        roundType: 'final',
        legsFormat: 'single_leg',
        createdAt: now,
        updatedAt: now,
      },
      'kr-1',
    );
    const krPers =
      PrismaCompetitionStandingsMapper.toKnockoutRoundPersistence(koRound);
    const krDom = PrismaCompetitionStandingsMapper.toKnockoutRoundDomain({
      ...krPers,
      isThirdPlace: krPers.isThirdPlace ?? false,
      version: krPers.version ?? 1,
    });
    expect(krDom.roundType).toBe('final');

    const koTie = new KnockoutTie(
      {
        federationId: 'fed-1',
        seasonId: 'season-1',
        competitionId: 'cup-1',
        stageId: 'st-2',
        roundId: 'kr-1',
        tieCode: 'FIN-1',
        slotOrder: 1,
        status: 'scheduled',
        homeClubId: 'c1',
        awayClubId: 'c2',
        homeSeedLabel: 'A',
        awaySeedLabel: 'B',
        createdAt: now,
        updatedAt: now,
      },
      'kt-1',
    );
    const ktPers =
      PrismaCompetitionStandingsMapper.toKnockoutTiePersistence(koTie);
    const ktDom = PrismaCompetitionStandingsMapper.toKnockoutTieDomain({
      ...ktPers,
      status: ktPers.status ?? 'tbd',
      isBye: ktPers.isBye ?? false,
      homeClubId: ktPers.homeClubId ?? null,
      awayClubId: ktPers.awayClubId ?? null,
      nextTieId: ktPers.nextTieId ?? null,
      nextTieSlot: ktPers.nextTieSlot ?? null,
      loserNextTieId: ktPers.loserNextTieId ?? null,
      loserNextTieSlot: ktPers.loserNextTieSlot ?? null,
      aggregateHome: ktPers.aggregateHome ?? null,
      aggregateAway: ktPers.aggregateAway ?? null,
      penaltiesHome: ktPers.penaltiesHome ?? null,
      penaltiesAway: ktPers.penaltiesAway ?? null,
      winnerClubId: ktPers.winnerClubId ?? null,
      loserClubId: ktPers.loserClubId ?? null,
      decidedBy: ktPers.decidedBy ?? null,
      version: ktPers.version ?? 1,
    });
    expect(ktDom.tieCode).toBe('FIN-1');

    const compRound = new CompetitionRound(
      {
        federationId: 'fed-1',
        seasonId: 'season-1',
        competitionId: 'comp-1',
        stageId: 'st-1',
        roundNumber: 1,
        label: 'Rodada 1',
        status: 'pending',
        createdAt: now,
        updatedAt: now,
      },
      'cr-1',
    );
    const crPers =
      PrismaCompetitionStandingsMapper.toCompetitionRoundPersistence(compRound);
    const crDom = PrismaCompetitionStandingsMapper.toCompetitionRoundDomain({
      ...crPers,
      opensAt: crPers.opensAt ?? null,
      closesAt: crPers.closesAt ?? null,
      graceEndsAt: crPers.graceEndsAt ?? null,
      extendedClosesAt: crPers.extendedClosesAt ?? null,
      status: crPers.status ?? 'pending',
      closedAt: crPers.closedAt ?? null,
      payrollBilledAt: crPers.payrollBilledAt ?? null,
      trainingProcessedAt: crPers.trainingProcessedAt ?? null,
      version: crPers.version ?? 1,
    });
    expect(crDom.label).toBe('Rodada 1');

    const trophy = PrismaCompetitionStandingsMapper.toTrophyDomain({
      id: 'tr-1',
      federationId: 'fed-1',
      seasonId: 'season-1',
      competitionSeriesId: 'ser-1',
      competitionId: 'comp-1',
      clubId: 'c1',
      managerMemberId: null,
      userId: null,
      playerId: null,
      category: 'champion',
      title: 'Campeão',
      trophyAssetUrl: null,
      snapshotMeta: { pts: 70 },
      awardedAt: now,
      createdAt: now,
    });
    expect(trophy.title).toBe('Campeão');
  });

  it('rejeita registros corrompidos de banco com DomainError', () => {
    expect(() =>
      PrismaCompetitionStandingsMapper.toParticipantDomain({
        id: 'p1',
        federationId: 'fed-1',
        seasonId: 'season-1',
        competitionId: 'cup-1',
        clubId: 'c1',
        qualificationRuleId: null,
        originType: 'corrupted_origin',
        originPosition: null,
        manualOrder: null,
        seedRank: null,
        entryStage: 'initial',
        drawSeed: null,
        confirmedByUserId: null,
        confirmedAt: now,
        createdAt: now,
        updatedAt: now,
      }),
    ).toThrow(DomainError);

    expect(() =>
      PrismaCompetitionStandingsMapper.toTrophyDomain({
        id: 'tr-1',
        federationId: 'fed-1',
        seasonId: 'season-1',
        competitionSeriesId: null,
        competitionId: null,
        clubId: 'c1',
        managerMemberId: null,
        userId: null,
        playerId: null,
        category: 'invalid_category',
        title: 'X',
        trophyAssetUrl: null,
        snapshotMeta: {},
        awardedAt: now,
        createdAt: now,
      }),
    ).toThrow(DomainError);
  });
});
