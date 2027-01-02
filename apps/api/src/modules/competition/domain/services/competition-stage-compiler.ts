import {
  DEFAULT_CLASSIFICATION_TIEBREAKERS,
  MAX_CLUBS,
  MAX_CLUBS_PER_LEAGUE,
  MIN_CLUBS,
  MIN_CLUBS_PER_LEAGUE,
  POINTS_KNOCKOUT_MIN_CLUBS,
  POINTS_KNOCKOUT_QUALIFIER_OPTIONS,
  validatePointsScoring,
  validateTiebreakers,
  type CupFormat,
  type CupSeedingMode,
  type KnockoutLegsFormat,
  type KnockoutTiebreakMode,
  type LeagueFormat,
  type LeagueMatchFormat,
  type TiebreakerId,
} from '@repo/contracts';
import { DomainError } from 'src/shared/domain/errors/domain.error';
import { JsonObject } from 'src/shared/domain/types/json.type';
import { CompetitionStage } from '../entities/competition-stage.entity';
import {
  CompetitionStatus,
  QualificationEntryStage,
} from '../enums/competition.enum';

const VALID_POINTS_KNOCKOUT_QUALIFIERS = new Set<number>(
  POINTS_KNOCKOUT_QUALIFIER_OPTIONS,
);

export interface LeagueStageCompileInput {
  federationId: string;
  competitionId: string;
  clubsCount: number;
  leagueFormat: LeagueFormat;
  matchFormat: LeagueMatchFormat;
  alternateHomeAway?: boolean;
  pointsWin: number;
  pointsDraw: number;
  pointsLoss: number;
  tiebreakers: readonly string[];
  knockoutQualifiers?: number;
  knockoutLegs?: KnockoutLegsFormat;
  knockoutFinalLegs?: KnockoutLegsFormat;
  knockoutTiebreak?: KnockoutTiebreakMode;
  knockoutAwayGoalsRule?: boolean;
  knockoutThirdPlaceMatch?: boolean;
  createdAt: Date;
  generateId: () => string;
}

export interface CupStageCompileInput {
  federationId: string;
  competitionId: string;
  cupFormat: CupFormat;
  totalSlots: number;
  initialStageSlots?: number;
  byeStageSlots?: number;
  groupsCount?: number;
  advancePerGroup?: number;
  groupStageMatchFormat?: LeagueMatchFormat;
  leagueStageQualifiers?: number;
  pointsWin?: number;
  pointsDraw?: number;
  pointsLoss?: number;
  tiebreakers?: readonly string[];
  knockoutLegs: KnockoutLegsFormat;
  finalLegs: KnockoutLegsFormat;
  knockoutTiebreak: KnockoutTiebreakMode;
  awayGoalsRule: boolean;
  seedingMode: CupSeedingMode;
  thirdPlaceMatch: boolean;
  initialStatus?: CompetitionStatus;
  createdAt: Date;
  generateId: () => string;
}

function assertValidPointsAndTiebreakers(params: {
  pointsWin: number;
  pointsDraw: number;
  pointsLoss: number;
  tiebreakers: readonly string[];
  contextLabel: string;
}): readonly TiebreakerId[] {
  // Regra: CMP-PTS-01
  const pointsCheck = validatePointsScoring(
    params.pointsWin,
    params.pointsDraw,
    params.pointsLoss,
  );
  if (!pointsCheck.valid) {
    throw new DomainError(
      `Pontuação inválida em ${params.contextLabel}: use inteiros em 0..10 com pointsWin >= 1 e pointsWin > pointsDraw >= pointsLoss.`,
      { code: 'INVALID_COMPETITION_STAGE' },
    );
  }

  const tiebreakersCheck = validateTiebreakers(params.tiebreakers);
  if (!tiebreakersCheck.valid) {
    throw new DomainError(
      `Critérios de desempate inválidos em ${params.contextLabel}: use critérios canônicos únicos (ao menos 1 esportivo) com "draw" obrigatoriamente por último.`,
      { code: 'INVALID_COMPETITION_STAGE' },
    );
  }

  return tiebreakersCheck.tiebreakers;
}

/**
 * Regra: CMP-FMT-01, CMP-PTS-01, CMP-CAL-01 (ADR 0002, A05-06/08/11, T04-03)
 * Compila deterministicamente uma Liga em 1 ou 2 CompetitionStages puras:
 * - points           -> [Stage 1: LEAGUE]
 * - points_knockout  -> [Stage 1: LEAGUE] -> [Stage 2: KNOCKOUT (Mata-Mata Final)]
 */
export function compileLeagueStages(
  input: LeagueStageCompileInput,
): CompetitionStage[] {
  if (
    !Number.isInteger(input.clubsCount) ||
    input.clubsCount < MIN_CLUBS_PER_LEAGUE ||
    input.clubsCount > MAX_CLUBS_PER_LEAGUE
  ) {
    throw new DomainError(
      `A liga deve possuir entre ${MIN_CLUBS_PER_LEAGUE} e ${MAX_CLUBS_PER_LEAGUE} clubes.`,
      { code: 'INVALID_COMPETITION_STAGE' },
    );
  }

  const tiebreakers = assertValidPointsAndTiebreakers({
    pointsWin: input.pointsWin,
    pointsDraw: input.pointsDraw,
    pointsLoss: input.pointsLoss,
    tiebreakers: input.tiebreakers,
    contextLabel: 'liga',
  });

  const alternateHomeAway = input.alternateHomeAway ?? true;

  let knockoutQualifiers = 0;
  if (input.leagueFormat === 'points_knockout') {
    // Regra: CMP-FMT-01 (A05-06)
    if (input.clubsCount < POINTS_KNOCKOUT_MIN_CLUBS) {
      throw new DomainError(
        `Ligas em formato Pontos Corridos + Mata-Mata Final exigem pelo menos ${POINTS_KNOCKOUT_MIN_CLUBS} clubes.`,
        { code: 'INVALID_COMPETITION_STAGE' },
      );
    }

    knockoutQualifiers = input.knockoutQualifiers ?? 4;
    if (
      !Number.isInteger(knockoutQualifiers) ||
      !VALID_POINTS_KNOCKOUT_QUALIFIERS.has(knockoutQualifiers) ||
      knockoutQualifiers > input.clubsCount
    ) {
      throw new DomainError(
        `A quantidade de classificados ao Mata-Mata Final (${knockoutQualifiers}) deve ser potência de 2 (2, 4, 8, 16 ou 32) e menor ou igual ao total de clubes da liga (${input.clubsCount}).`,
        { code: 'INVALID_COMPETITION_STAGE' },
      );
    }
  }

  const leagueConfig: JsonObject = {
    matchFormat: input.matchFormat,
    alternateHomeAway,
    pointsWin: input.pointsWin,
    pointsDraw: input.pointsDraw,
    pointsLoss: input.pointsLoss,
    tiebreakers: [...tiebreakers],
    ...(input.leagueFormat === 'points_knockout'
      ? {
          advancementRule: {
            qualifiersCount: knockoutQualifiers,
            targetStageOrder: 2,
          },
        }
      : {}),
  };

  const stages: CompetitionStage[] = [
    new CompetitionStage(
      {
        federationId: input.federationId,
        competitionId: input.competitionId,
        order: 1,
        name:
          input.leagueFormat === 'points_knockout'
            ? 'Fase Classificatória'
            : 'Pontos Corridos',
        type: 'LEAGUE',
        config: leagueConfig,
        createdAt: input.createdAt,
        updatedAt: input.createdAt,
      },
      input.generateId(),
    ),
  ];

  if (input.leagueFormat === 'points_knockout') {
    const legs: KnockoutLegsFormat = input.knockoutLegs ?? 'two_legs';
    const finalLegs: KnockoutLegsFormat =
      input.knockoutFinalLegs ?? 'single_leg';
    const tiebreak: KnockoutTiebreakMode =
      input.knockoutTiebreak ?? 'extra_time_penalties';
    const hasTwoLeggedMatch =
      knockoutQualifiers === 2
        ? finalLegs === 'two_legs'
        : legs === 'two_legs' || finalLegs === 'two_legs';

    stages.push(
      new CompetitionStage(
        {
          federationId: input.federationId,
          competitionId: input.competitionId,
          order: 2,
          name: 'Mata-Mata Final',
          type: 'KNOCKOUT',
          config: {
            qualifiersCount: knockoutQualifiers,
            legs: knockoutQualifiers === 2 ? finalLegs : legs,
            finalLegs,
            tiebreak,
            awayGoalsRule: hasTwoLeggedMatch
              ? (input.knockoutAwayGoalsRule ?? false)
              : false,
            seedingMode: 'seeded_ranking',
            thirdPlaceMatch:
              knockoutQualifiers >= 4
                ? (input.knockoutThirdPlaceMatch ?? false)
                : false,
          },
          createdAt: input.createdAt,
          updatedAt: input.createdAt,
        },
        input.generateId(),
      ),
    );
  }

  return stages;
}

/**
 * Regra: CMP-FMT-01, CMP-QLF-01, CMP-PTS-01 (ADR 0002, A06-04/05/09, T04-03)
 * Compila deterministicamente uma Copa em 1 ou 2 CompetitionStages puras:
 * - knockout         -> [Stage 1: KNOCKOUT]
 * - groups_knockout  -> [Stage 1: GROUP_STAGE] -> [Stage 2: KNOCKOUT]
 * - league_knockout  -> [Stage 1: LEAGUE] -> [Stage 2: KNOCKOUT]
 */
export function compileCupStages(
  input: CupStageCompileInput,
): CompetitionStage[] {
  if (
    !Number.isInteger(input.totalSlots) ||
    input.totalSlots < MIN_CLUBS ||
    input.totalSlots > MAX_CLUBS
  ) {
    throw new DomainError(
      `O total de vagas da copa deve estar entre ${MIN_CLUBS} e ${MAX_CLUBS}.`,
      { code: 'INVALID_COMPETITION_STAGE' },
    );
  }

  const byeStageSlots = input.byeStageSlots ?? 0;
  const initialStageSlots =
    input.initialStageSlots ?? input.totalSlots - byeStageSlots;

  if (
    !Number.isInteger(byeStageSlots) ||
    byeStageSlots < 0 ||
    !Number.isInteger(initialStageSlots) ||
    initialStageSlots < 0 ||
    initialStageSlots + byeStageSlots !== input.totalSlots
  ) {
    throw new DomainError(
      'A soma de vagas da fase inicial e vagas com bye no mata-mata deve coincidir com o total de vagas da copa.',
      { code: 'INVALID_COMPETITION_STAGE' },
    );
  }

  const stageStatus: CompetitionStatus = input.initialStatus ?? 'pending';

  if (input.cupFormat === 'knockout') {
    // Regra: CMP-QLF-01 (A06-04) — knockout_bye restrito a copas de 2 fases
    if (byeStageSlots > 0) {
      throw new DomainError(
        'Entrada direta com bye (knockout_bye) só é permitida em copas de 2 fases (groups_knockout ou league_knockout).',
        { code: 'INVALID_COMPETITION_STAGE' },
      );
    }

    const isFinalOnly = input.totalSlots === 2;
    const effectiveLegs: KnockoutLegsFormat = isFinalOnly
      ? input.finalLegs
      : input.knockoutLegs;
    const hasTwoLeggedMatch = isFinalOnly
      ? input.finalLegs === 'two_legs'
      : input.knockoutLegs === 'two_legs' || input.finalLegs === 'two_legs';

    return [
      new CompetitionStage(
        {
          federationId: input.federationId,
          competitionId: input.competitionId,
          order: 1,
          name: 'Mata-Mata',
          type: 'KNOCKOUT',
          status: stageStatus,
          config: {
            totalSlots: input.totalSlots,
            totalKnockoutClubs: input.totalSlots,
            byeSlotsCount: 0,
            legs: effectiveLegs,
            finalLegs: input.finalLegs,
            tiebreak: input.knockoutTiebreak,
            awayGoalsRule: hasTwoLeggedMatch ? input.awayGoalsRule : false,
            seedingMode: input.seedingMode,
            thirdPlaceMatch:
              input.totalSlots >= 4 ? input.thirdPlaceMatch : false,
          },
          createdAt: input.createdAt,
          updatedAt: input.createdAt,
        },
        input.generateId(),
      ),
    ];
  }

  // Fases classificatórias (groups_knockout / league_knockout) exigem pontuação + desempates canônicos
  const pointsWin = input.pointsWin ?? 3;
  const pointsDraw = input.pointsDraw ?? 1;
  const pointsLoss = input.pointsLoss ?? 0;
  const tiebreakers = assertValidPointsAndTiebreakers({
    pointsWin,
    pointsDraw,
    pointsLoss,
    tiebreakers: input.tiebreakers ?? DEFAULT_CLASSIFICATION_TIEBREAKERS,
    contextLabel: 'copa',
  });
  // Regra: T04-03 — default alinhado com o Wizard ('round_trip')
  const stage1MatchFormat: LeagueMatchFormat =
    input.groupStageMatchFormat ?? 'round_trip';

  if (input.cupFormat === 'groups_knockout') {
    const groupsCount = input.groupsCount ?? 4;
    const advancePerGroup = input.advancePerGroup ?? 2;

    if (
      initialStageSlots < 4 ||
      !Number.isInteger(groupsCount) ||
      groupsCount < 2 ||
      !Number.isInteger(advancePerGroup) ||
      advancePerGroup < 1
    ) {
      throw new DomainError(
        'Copas em formato Fase de Grupos + Mata-Mata exigem ao menos 4 clubes na fase inicial, 2 grupos e 1 classificado por grupo.',
        { code: 'INVALID_COMPETITION_STAGE' },
      );
    }

    const minClubsPerGroup = Math.floor(initialStageSlots / groupsCount);
    if (minClubsPerGroup < 2 || advancePerGroup > minClubsPerGroup) {
      throw new DomainError(
        'A configuração de grupos e classificados por grupo excede a capacidade de clubes da fase inicial da copa.',
        { code: 'INVALID_COMPETITION_STAGE' },
      );
    }

    // Regra: CMP-FMT-01 (A06 Decisão #4) — quando todos avançam: exige >= 3/grupo e bloqueia 'random'
    const allAdvance = advancePerGroup === minClubsPerGroup;
    if (allAdvance) {
      if (minClubsPerGroup < 3) {
        throw new DomainError(
          'Em Fase de Grupos onde todos avançam, cada grupo deve ter pelo menos 3 clubes.',
          { code: 'INVALID_COMPETITION_STAGE' },
        );
      }
      if (input.seedingMode === 'random') {
        throw new DomainError(
          'Quando todos os clubes avançam na Fase de Grupos, o chaveamento "random" é proibido (use "seeded_ranking" ou "fixed_bracket").',
          { code: 'INVALID_COMPETITION_STAGE' },
        );
      }
    }

    const advancingCount = groupsCount * advancePerGroup;
    const totalKnockoutClubs = advancingCount + byeStageSlots;
    if (totalKnockoutClubs < 2) {
      throw new DomainError(
        'A fase eliminatória da copa deve receber pelo menos 2 clubes.',
        { code: 'INVALID_COMPETITION_STAGE' },
      );
    }

    const isFinalOnly = totalKnockoutClubs === 2;
    const hasTwoLeggedMatch = isFinalOnly
      ? input.finalLegs === 'two_legs'
      : input.knockoutLegs === 'two_legs' || input.finalLegs === 'two_legs';

    return [
      new CompetitionStage(
        {
          federationId: input.federationId,
          competitionId: input.competitionId,
          order: 1,
          name: 'Fase de Grupos',
          type: 'GROUP_STAGE',
          status: stageStatus,
          config: {
            initialStageSlots,
            groupsCount,
            advancePerGroup,
            matchFormat: stage1MatchFormat,
            pointsWin,
            pointsDraw,
            pointsLoss,
            tiebreakers: [...tiebreakers],
            advancementRule: {
              advancePerGroup,
              advancingCount,
              targetStageOrder: 2,
            },
          },
          createdAt: input.createdAt,
          updatedAt: input.createdAt,
        },
        input.generateId(),
      ),
      new CompetitionStage(
        {
          federationId: input.federationId,
          competitionId: input.competitionId,
          order: 2,
          name: 'Fase Eliminatória',
          type: 'KNOCKOUT',
          status: stageStatus,
          config: {
            legs: isFinalOnly ? input.finalLegs : input.knockoutLegs,
            finalLegs: input.finalLegs,
            tiebreak: input.knockoutTiebreak,
            awayGoalsRule: hasTwoLeggedMatch ? input.awayGoalsRule : false,
            seedingMode: input.seedingMode,
            thirdPlaceMatch:
              totalKnockoutClubs >= 4 ? input.thirdPlaceMatch : false,
            advancingCount,
            byeSlotsCount: byeStageSlots,
            totalKnockoutClubs,
          },
          createdAt: input.createdAt,
          updatedAt: input.createdAt,
        },
        input.generateId(),
      ),
    ];
  }

  // league_knockout (Fase de Liga + Fase Eliminatória)
  if (initialStageSlots < 4) {
    throw new DomainError(
      'Copas em formato Fase de Liga + Mata-Mata exigem pelo menos 4 clubes na fase inicial.',
      { code: 'INVALID_COMPETITION_STAGE' },
    );
  }

  const qualifiers =
    input.leagueStageQualifiers ?? Math.min(8, initialStageSlots);
  if (
    !Number.isInteger(qualifiers) ||
    qualifiers < 2 ||
    qualifiers > initialStageSlots
  ) {
    throw new DomainError(
      'Copas em formato liga + mata-mata devem classificar entre 2 e o total de vagas da fase inicial da copa.',
      { code: 'INVALID_COMPETITION_STAGE' },
    );
  }

  // Regra: CMP-FMT-01 (A06 Decisão #4) — quando todos avançam exige seedingMode = 'seeded_ranking'
  if (
    qualifiers === initialStageSlots &&
    input.seedingMode !== 'seeded_ranking'
  ) {
    throw new DomainError(
      'Quando todos os clubes avançam na Fase de Liga da copa, o chaveamento deve ser obrigatoriamente "seeded_ranking".',
      { code: 'INVALID_COMPETITION_STAGE' },
    );
  }

  const totalKnockoutClubs = qualifiers + byeStageSlots;
  const isFinalOnly = totalKnockoutClubs === 2;
  const hasTwoLeggedMatch = isFinalOnly
    ? input.finalLegs === 'two_legs'
    : input.knockoutLegs === 'two_legs' || input.finalLegs === 'two_legs';

  return [
    new CompetitionStage(
      {
        federationId: input.federationId,
        competitionId: input.competitionId,
        order: 1,
        name: 'Fase de Liga',
        type: 'LEAGUE',
        status: stageStatus,
        config: {
          initialStageSlots,
          totalSlots: initialStageSlots,
          matchFormat: stage1MatchFormat,
          pointsWin,
          pointsDraw,
          pointsLoss,
          tiebreakers: [...tiebreakers],
          advancementRule: {
            qualifiersCount: qualifiers,
            targetStageOrder: 2,
          },
        },
        createdAt: input.createdAt,
        updatedAt: input.createdAt,
      },
      input.generateId(),
    ),
    new CompetitionStage(
      {
        federationId: input.federationId,
        competitionId: input.competitionId,
        order: 2,
        name: 'Fase Eliminatória',
        type: 'KNOCKOUT',
        status: stageStatus,
        config: {
          legs: isFinalOnly ? input.finalLegs : input.knockoutLegs,
          finalLegs: input.finalLegs,
          tiebreak: input.knockoutTiebreak,
          awayGoalsRule: hasTwoLeggedMatch ? input.awayGoalsRule : false,
          seedingMode: input.seedingMode,
          thirdPlaceMatch:
            totalKnockoutClubs >= 4 ? input.thirdPlaceMatch : false,
          qualifiersCount: qualifiers,
          byeSlotsCount: byeStageSlots,
          totalKnockoutClubs,
        },
        createdAt: input.createdAt,
        updatedAt: input.createdAt,
      },
      input.generateId(),
    ),
  ];
}

export function resolveQualificationTargetStageOrder(
  entryStage: QualificationEntryStage,
  totalStages: number,
): number {
  if (entryStage === 'knockout_bye') {
    if (totalStages < 2) {
      throw new DomainError(
        'Entrada direta no mata-mata (knockout_bye) só é permitida em copas com 2 fases.',
        { code: 'INVALID_QUALIFICATION_RULE' },
      );
    }
    return 2;
  }
  return 1;
}
