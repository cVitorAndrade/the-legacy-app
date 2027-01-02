import {
  COMPETITION_PARTICIPANT_ORIGIN_TYPES,
  COMPETITION_ROUND_STATUSES,
  KNOCKOUT_DECIDED_BY_VALUES,
  KNOCKOUT_LEGS_FORMATS,
  KNOCKOUT_ROUND_TYPES,
  KNOCKOUT_TIE_SLOTS,
  KNOCKOUT_TIE_STATUSES,
  QUALIFICATION_ENTRY_STAGES,
  TROPHY_CATEGORIES,
  type CompetitionParticipantOriginType,
  type CompetitionRoundStatus,
  type KnockoutDecidedBy,
  type KnockoutLegsFormat,
  type KnockoutRoundType,
  type KnockoutTieSlot,
  type KnockoutTieStatus,
  type QualificationEntryStage,
  type TrophyCategory,
} from '@repo/contracts';
import {
  CompetitionParticipant as PrismaCompetitionParticipant,
  CompetitionRound as PrismaCompetitionRound,
  KnockoutRound as PrismaKnockoutRound,
  KnockoutTie as PrismaKnockoutTie,
  Prisma,
  StageGroup as PrismaStageGroup,
  StageStanding as PrismaStageStanding,
  Trophy as PrismaTrophy,
} from '@repo/database';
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
  type StandingFormOutcome,
} from 'src/modules/competition/domain/entities/stage-standing.entity';
import { DomainError } from 'src/shared/domain/errors/domain.error';
import { JsonObject } from 'src/shared/domain/types/json.type';

const VALID_ORIGINS = new Set<string>(COMPETITION_PARTICIPANT_ORIGIN_TYPES);
const VALID_ENTRIES = new Set<string>(QUALIFICATION_ENTRY_STAGES);
const VALID_ROUND_STATUSES = new Set<string>(COMPETITION_ROUND_STATUSES);
const VALID_KO_ROUND_TYPES = new Set<string>(KNOCKOUT_ROUND_TYPES);
const VALID_KO_LEGS = new Set<string>(KNOCKOUT_LEGS_FORMATS);
const VALID_KO_TIE_STATUSES = new Set<string>(KNOCKOUT_TIE_STATUSES);
const VALID_KO_TIE_SLOTS = new Set<string>(KNOCKOUT_TIE_SLOTS);
const VALID_KO_DECIDED_BY = new Set<string>(KNOCKOUT_DECIDED_BY_VALUES);
const VALID_TROPHY_CATEGORIES = new Set<string>(TROPHY_CATEGORIES);

function parseFormArray(raw: Prisma.JsonValue): StandingFormOutcome[] {
  if (!Array.isArray(raw)) return [];
  const result: StandingFormOutcome[] = [];
  for (const item of raw) {
    if (item === 'W' || item === 'D' || item === 'L') {
      result.push(item);
    }
  }
  return result;
}

function parseJsonObject(raw: Prisma.JsonValue): JsonObject {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return {};
  }
  return raw as JsonObject;
}

export class PrismaCompetitionStandingsMapper {
  static toParticipantPersistence(
    entity: CompetitionParticipant,
  ): Prisma.CompetitionParticipantCreateManyInput {
    return {
      id: entity.id,
      federationId: entity.federationId,
      seasonId: entity.seasonId,
      competitionId: entity.competitionId,
      clubId: entity.clubId,
      qualificationRuleId: entity.qualificationRuleId,
      originType: entity.originType,
      originPosition: entity.originPosition,
      manualOrder: entity.manualOrder,
      seedRank: entity.seedRank,
      entryStage: entity.entryStage,
      drawSeed: entity.drawSeed,
      confirmedByUserId: entity.confirmedByUserId,
      confirmedAt: entity.confirmedAt,
      createdAt: entity.createdAt,
      updatedAt: entity.updatedAt,
    };
  }

  static toParticipantDomain(
    raw: PrismaCompetitionParticipant,
  ): CompetitionParticipant {
    if (!VALID_ORIGINS.has(raw.originType)) {
      throw new DomainError(
        `originType corrompido em competition_participants: "${raw.originType}".`,
        { code: 'INVALID_COMPETITION_PARTICIPANT' },
      );
    }
    if (!VALID_ENTRIES.has(raw.entryStage)) {
      throw new DomainError(
        `entryStage corrompido em competition_participants: "${raw.entryStage}".`,
        { code: 'INVALID_COMPETITION_PARTICIPANT' },
      );
    }
    return new CompetitionParticipant(
      {
        federationId: raw.federationId,
        seasonId: raw.seasonId,
        competitionId: raw.competitionId,
        clubId: raw.clubId,
        qualificationRuleId: raw.qualificationRuleId,
        originType: raw.originType as CompetitionParticipantOriginType,
        originPosition: raw.originPosition,
        manualOrder: raw.manualOrder,
        seedRank: raw.seedRank,
        entryStage: raw.entryStage as QualificationEntryStage,
        drawSeed: raw.drawSeed,
        confirmedByUserId: raw.confirmedByUserId,
        confirmedAt: raw.confirmedAt,
        createdAt: raw.createdAt,
        updatedAt: raw.updatedAt,
      },
      raw.id,
    );
  }

  static toStageGroupPersistence(
    entity: StageGroup,
  ): Prisma.StageGroupCreateManyInput {
    return {
      id: entity.id,
      federationId: entity.federationId,
      seasonId: entity.seasonId,
      competitionId: entity.competitionId,
      stageId: entity.stageId,
      name: entity.name,
      shortName: entity.shortName,
      order: entity.order,
      createdAt: entity.createdAt,
      updatedAt: entity.updatedAt,
    };
  }

  static toStageGroupDomain(raw: PrismaStageGroup): StageGroup {
    return new StageGroup(
      {
        federationId: raw.federationId,
        seasonId: raw.seasonId,
        competitionId: raw.competitionId,
        stageId: raw.stageId,
        name: raw.name,
        shortName: raw.shortName,
        order: raw.order,
        createdAt: raw.createdAt,
        updatedAt: raw.updatedAt,
      },
      raw.id,
    );
  }

  static toStageStandingPersistence(
    entity: StageStanding,
  ): Prisma.StageStandingUncheckedCreateInput {
    return {
      id: entity.id,
      federationId: entity.federationId,
      seasonId: entity.seasonId,
      competitionId: entity.competitionId,
      stageId: entity.stageId,
      groupId: entity.groupId,
      clubId: entity.clubId,
      position: entity.position,
      previousRank: entity.previousRank,
      played: entity.played,
      won: entity.won,
      drawn: entity.drawn,
      lost: entity.lost,
      goalsFor: entity.goalsFor,
      goalsAgainst: entity.goalsAgainst,
      goalDifference: entity.goalDifference,
      points: entity.points,
      pointsDeduction: entity.pointsDeduction,
      yellowCards: entity.yellowCards,
      secondYellowCards: entity.secondYellowCards,
      redCards: entity.redCards,
      formJson: [...entity.form] as Prisma.InputJsonValue,
      homePlayed: entity.homePlayed,
      homeWon: entity.homeWon,
      homeDrawn: entity.homeDrawn,
      homeLost: entity.homeLost,
      homeGoalsFor: entity.homeGoalsFor,
      homeGoalsAgainst: entity.homeGoalsAgainst,
      homePoints: entity.homePoints,
      homeFormJson: [...entity.homeForm] as Prisma.InputJsonValue,
      awayPlayed: entity.awayPlayed,
      awayWon: entity.awayWon,
      awayDrawn: entity.awayDrawn,
      awayLost: entity.awayLost,
      awayGoalsFor: entity.awayGoalsFor,
      awayGoalsAgainst: entity.awayGoalsAgainst,
      awayPoints: entity.awayPoints,
      awayFormJson: [...entity.awayForm] as Prisma.InputJsonValue,
      version: entity.version,
      createdAt: entity.createdAt,
      updatedAt: entity.updatedAt,
    };
  }

  static toStageStandingDomain(raw: PrismaStageStanding): StageStanding {
    return new StageStanding(
      {
        federationId: raw.federationId,
        seasonId: raw.seasonId,
        competitionId: raw.competitionId,
        stageId: raw.stageId,
        groupId: raw.groupId,
        clubId: raw.clubId,
        position: raw.position,
        previousRank: raw.previousRank,
        played: raw.played,
        won: raw.won,
        drawn: raw.drawn,
        lost: raw.lost,
        goalsFor: raw.goalsFor,
        goalsAgainst: raw.goalsAgainst,
        goalDifference: raw.goalDifference,
        points: raw.points,
        pointsDeduction: raw.pointsDeduction,
        yellowCards: raw.yellowCards,
        secondYellowCards: raw.secondYellowCards,
        redCards: raw.redCards,
        form: parseFormArray(raw.formJson),
        homePlayed: raw.homePlayed,
        homeWon: raw.homeWon,
        homeDrawn: raw.homeDrawn,
        homeLost: raw.homeLost,
        homeGoalsFor: raw.homeGoalsFor,
        homeGoalsAgainst: raw.homeGoalsAgainst,
        homePoints: raw.homePoints,
        homeForm: parseFormArray(raw.homeFormJson),
        awayPlayed: raw.awayPlayed,
        awayWon: raw.awayWon,
        awayDrawn: raw.awayDrawn,
        awayLost: raw.awayLost,
        awayGoalsFor: raw.awayGoalsFor,
        awayGoalsAgainst: raw.awayGoalsAgainst,
        awayPoints: raw.awayPoints,
        awayForm: parseFormArray(raw.awayFormJson),
        version: raw.version,
        createdAt: raw.createdAt,
        updatedAt: raw.updatedAt,
      },
      raw.id,
    );
  }

  static toKnockoutRoundPersistence(
    entity: KnockoutRound,
  ): Prisma.KnockoutRoundCreateManyInput {
    return {
      id: entity.id,
      federationId: entity.federationId,
      seasonId: entity.seasonId,
      competitionId: entity.competitionId,
      stageId: entity.stageId,
      name: entity.name,
      shortName: entity.shortName,
      roundOrder: entity.roundOrder,
      roundType: entity.roundType,
      legsFormat: entity.legsFormat,
      isThirdPlace: entity.isThirdPlace,
      version: entity.version,
      createdAt: entity.createdAt,
      updatedAt: entity.updatedAt,
    };
  }

  static toKnockoutRoundDomain(raw: PrismaKnockoutRound): KnockoutRound {
    if (!VALID_KO_ROUND_TYPES.has(raw.roundType)) {
      throw new DomainError(
        `roundType corrompido em knockout_rounds: "${raw.roundType}".`,
        { code: 'INVALID_KNOCKOUT_ROUND' },
      );
    }
    if (!VALID_KO_LEGS.has(raw.legsFormat)) {
      throw new DomainError(
        `legsFormat corrompido em knockout_rounds: "${raw.legsFormat}".`,
        { code: 'INVALID_KNOCKOUT_ROUND' },
      );
    }
    return new KnockoutRound(
      {
        federationId: raw.federationId,
        seasonId: raw.seasonId,
        competitionId: raw.competitionId,
        stageId: raw.stageId,
        name: raw.name,
        shortName: raw.shortName,
        roundOrder: raw.roundOrder,
        roundType: raw.roundType as KnockoutRoundType,
        legsFormat: raw.legsFormat as KnockoutLegsFormat,
        isThirdPlace: raw.isThirdPlace,
        version: raw.version,
        createdAt: raw.createdAt,
        updatedAt: raw.updatedAt,
      },
      raw.id,
    );
  }

  static toKnockoutTiePersistence(
    entity: KnockoutTie,
  ): Prisma.KnockoutTieCreateManyInput {
    return {
      id: entity.id,
      federationId: entity.federationId,
      seasonId: entity.seasonId,
      competitionId: entity.competitionId,
      stageId: entity.stageId,
      roundId: entity.roundId,
      tieCode: entity.tieCode,
      slotOrder: entity.slotOrder,
      status: entity.status,
      isBye: entity.isBye,
      homeClubId: entity.homeClubId,
      awayClubId: entity.awayClubId,
      homeSeedLabel: entity.homeSeedLabel,
      awaySeedLabel: entity.awaySeedLabel,
      nextTieId: entity.nextTieId,
      nextTieSlot: entity.nextTieSlot,
      loserNextTieId: entity.loserNextTieId,
      loserNextTieSlot: entity.loserNextTieSlot,
      aggregateHome: entity.aggregateHome,
      aggregateAway: entity.aggregateAway,
      penaltiesHome: entity.penaltiesHome,
      penaltiesAway: entity.penaltiesAway,
      winnerClubId: entity.winnerClubId,
      loserClubId: entity.loserClubId,
      decidedBy: entity.decidedBy,
      version: entity.version,
      createdAt: entity.createdAt,
      updatedAt: entity.updatedAt,
    };
  }

  static toKnockoutTieDomain(raw: PrismaKnockoutTie): KnockoutTie {
    if (!VALID_KO_TIE_STATUSES.has(raw.status)) {
      throw new DomainError(
        `status corrompido em knockout_ties: "${raw.status}".`,
        { code: 'INVALID_KNOCKOUT_TIE' },
      );
    }
    if (raw.nextTieSlot !== null && !VALID_KO_TIE_SLOTS.has(raw.nextTieSlot)) {
      throw new DomainError(
        `nextTieSlot corrompido em knockout_ties: "${raw.nextTieSlot}".`,
        { code: 'INVALID_KNOCKOUT_TIE' },
      );
    }
    if (
      raw.loserNextTieSlot !== null &&
      !VALID_KO_TIE_SLOTS.has(raw.loserNextTieSlot)
    ) {
      throw new DomainError(
        `loserNextTieSlot corrompido em knockout_ties: "${raw.loserNextTieSlot}".`,
        { code: 'INVALID_KNOCKOUT_TIE' },
      );
    }
    if (raw.decidedBy !== null && !VALID_KO_DECIDED_BY.has(raw.decidedBy)) {
      throw new DomainError(
        `decidedBy corrompido em knockout_ties: "${raw.decidedBy}".`,
        { code: 'INVALID_KNOCKOUT_TIE' },
      );
    }
    return new KnockoutTie(
      {
        federationId: raw.federationId,
        seasonId: raw.seasonId,
        competitionId: raw.competitionId,
        stageId: raw.stageId,
        roundId: raw.roundId,
        tieCode: raw.tieCode,
        slotOrder: raw.slotOrder,
        status: raw.status as KnockoutTieStatus,
        isBye: raw.isBye,
        homeClubId: raw.homeClubId,
        awayClubId: raw.awayClubId,
        homeSeedLabel: raw.homeSeedLabel,
        awaySeedLabel: raw.awaySeedLabel,
        nextTieId: raw.nextTieId,
        nextTieSlot: raw.nextTieSlot as KnockoutTieSlot | null,
        loserNextTieId: raw.loserNextTieId,
        loserNextTieSlot: raw.loserNextTieSlot as KnockoutTieSlot | null,
        aggregateHome: raw.aggregateHome,
        aggregateAway: raw.aggregateAway,
        penaltiesHome: raw.penaltiesHome,
        penaltiesAway: raw.penaltiesAway,
        winnerClubId: raw.winnerClubId,
        loserClubId: raw.loserClubId,
        decidedBy: raw.decidedBy as KnockoutDecidedBy | null,
        version: raw.version,
        createdAt: raw.createdAt,
        updatedAt: raw.updatedAt,
      },
      raw.id,
    );
  }

  static toCompetitionRoundPersistence(
    entity: CompetitionRound,
  ): Prisma.CompetitionRoundCreateManyInput {
    return {
      id: entity.id,
      federationId: entity.federationId,
      seasonId: entity.seasonId,
      competitionId: entity.competitionId,
      stageId: entity.stageId,
      roundNumber: entity.roundNumber,
      label: entity.label,
      opensAt: entity.opensAt,
      closesAt: entity.closesAt,
      graceEndsAt: entity.graceEndsAt,
      extendedClosesAt: entity.extendedClosesAt,
      status: entity.status,
      closedAt: entity.closedAt,
      payrollBilledAt: entity.payrollBilledAt,
      trainingProcessedAt: entity.trainingProcessedAt,
      version: entity.version,
      createdAt: entity.createdAt,
      updatedAt: entity.updatedAt,
    };
  }

  static toCompetitionRoundDomain(
    raw: PrismaCompetitionRound,
  ): CompetitionRound {
    if (!VALID_ROUND_STATUSES.has(raw.status)) {
      throw new DomainError(
        `status corrompido em competition_rounds: "${raw.status}".`,
        { code: 'INVALID_COMPETITION_ROUND' },
      );
    }
    return new CompetitionRound(
      {
        federationId: raw.federationId,
        seasonId: raw.seasonId,
        competitionId: raw.competitionId,
        stageId: raw.stageId,
        roundNumber: raw.roundNumber,
        label: raw.label,
        opensAt: raw.opensAt,
        closesAt: raw.closesAt,
        graceEndsAt: raw.graceEndsAt,
        extendedClosesAt: raw.extendedClosesAt,
        status: raw.status as CompetitionRoundStatus,
        closedAt: raw.closedAt,
        payrollBilledAt: raw.payrollBilledAt,
        trainingProcessedAt: raw.trainingProcessedAt,
        version: raw.version,
        createdAt: raw.createdAt,
        updatedAt: raw.updatedAt,
      },
      raw.id,
    );
  }

  static toTrophyDomain(raw: PrismaTrophy): Trophy {
    if (!VALID_TROPHY_CATEGORIES.has(raw.category)) {
      throw new DomainError(
        `category corrompida em trophies: "${raw.category}".`,
        { code: 'INVALID_TROPHY' },
      );
    }
    return new Trophy(
      {
        federationId: raw.federationId,
        seasonId: raw.seasonId,
        competitionSeriesId: raw.competitionSeriesId,
        competitionId: raw.competitionId,
        clubId: raw.clubId,
        managerMemberId: raw.managerMemberId,
        userId: raw.userId,
        playerId: raw.playerId,
        category: raw.category as TrophyCategory,
        title: raw.title,
        trophyAssetUrl: raw.trophyAssetUrl,
        snapshotMeta: parseJsonObject(raw.snapshotMeta),
        awardedAt: raw.awardedAt,
        createdAt: raw.createdAt,
      },
      raw.id,
    );
  }
}
