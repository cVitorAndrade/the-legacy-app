import {
  CLUB_DRAW_MODES,
  COMPETITION_ACRONYM_MAX_LENGTH,
  COMPETITION_ACRONYM_MIN_LENGTH,
  COMPETITION_NAME_MAX_LENGTH,
  COMPETITION_NAME_MIN_LENGTH,
  CUP_CATEGORIES,
  CUP_FORMATS,
  CUP_SEEDING_MODES,
  HEX_COLOR_PATTERN,
  KNOCKOUT_LEGS_FORMATS,
  KNOCKOUT_TIEBREAK_MODES,
  LEAGUE_FORMATS,
  LEAGUE_MATCH_FORMATS,
  MAX_CLUBS,
  MAX_CLUBS_PER_LEAGUE,
  MAX_CONNECTION_TYPE_LENGTH,
  MAX_CUPS,
  MAX_DEPLOY_OVERALL_RULES,
  MAX_DEPLOY_SELECTED_PLAYERS,
  MAX_DIVISIONS,
  MAX_LEAGUE_ROUNDS,
  MAX_OVR,
  MAX_PATCH_LABEL_LENGTH,
  MAX_POINTS_VALUE,
  MAX_QUALIFICATION_RULES_PER_CUP,
  MAX_ROUND_DURATION_DAYS,
  MAX_SEASON_NAME_LENGTH,
  MAX_SQUAD_SIZE,
  MIN_CLUBS,
  MIN_CLUBS_PER_LEAGUE,
  MIN_OVR,
  MIN_POINTS_VALUE,
  MIN_ROUND_DURATION_DAYS,
  MIN_SEASON_NAME_LENGTH,
  MIN_SQUAD_SIZE,
  MISSING_ORIGIN_CONTINGENCIES,
  POINTS_KNOCKOUT_QUALIFIER_OPTIONS,
  QUALIFICATION_ENTRY_STAGES,
  QUALIFICATION_SOURCE_TYPES,
  ROUND_DATE_MODELS,
  START_TRIGGERS,
  WEEKDAYS,
  calculateCupStage1TotalRounds,
  calculateCupTotalCycles,
  calculateLeagueTotalCycles,
  calculateLeagueTotalRounds,
  isSingleCycleCompetition,
  isStrictUtcIsoDateTime,
  validatePointsScoring,
  type ClubDrawMode,
  type CupCategory,
  type CupFormat,
  type CupSeedingMode,
  type KnockoutLegsFormat,
  type KnockoutTiebreakMode,
  type LeagueFormat,
  type LeagueMatchFormat,
  type MissingOriginContingency,
  type QualificationEntryStage,
  type QualificationSourceType,
  type RoundDateModel,
  type StartTrigger,
  type TiebreakerId,
  type Weekday,
} from '@repo/contracts';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsDefined,
  IsIn,
  IsInt,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';
import {
  FEDERATION_SLUG_PATTERN,
  MAX_FEDERATION_DESCRIPTION_LENGTH,
  MAX_FEDERATION_NAME_LENGTH,
  MAX_FEDERATION_SLUG_LENGTH,
  MIN_FEDERATION_NAME_LENGTH,
  MIN_FEDERATION_SLUG_LENGTH,
} from 'src/modules/federation/domain/entities/federation.entity';
import {
  CLUB_ASSIGNMENT_MODES,
  FEDERATION_VISIBILITIES,
  type ClubAssignmentMode,
  type FederationVisibility,
} from 'src/modules/federation/domain/enums/federation.enum';
import {
  FEDERATION_LAUNCH_MODES,
  type FederationLaunchMode,
} from 'src/shared/domain/enums/federation-launch-mode.enum';
import type { JsonObject } from 'src/shared/domain/types/json.type';
import {
  DeployDraftDto,
  DeployRosterSnapshotClubDto,
  DeployRosterSnapshotDto,
} from './deploy-draft.dto';
import {
  DeployCompetitionIndividualPrizeOverrideDto,
  DeployCompetitionMatchBonusOverrideDto,
  DeployCupPrizeConfigDto,
  DeployDivisionPositionPrizeTierDto,
  DeployFinancesDto,
  DeployMatchBonusAppliesToDto,
  DeployOvrReferenceValueTierDto,
  DeployOvrSalaryTierDto,
} from './deploy-finances.dto';
import {
  DeployOperationsDto,
  DeployTransferWindowDto,
} from './deploy-operations.dto';
import {
  IsCanonicalTiebreakers,
  IsIanaTimezone,
  IsOptionalNonNull,
  IsSafeIdentifier,
  IsTrimmedNotEmpty,
  IsUniqueStringArray,
  SatisfiesConstraint,
} from './deploy-validation.decorators';

export {
  DeployCompetitionIndividualPrizeOverrideDto,
  DeployCompetitionMatchBonusOverrideDto,
  DeployCupPrizeConfigDto,
  DeployDivisionPositionPrizeTierDto,
  DeployDraftDto,
  DeployFinancesDto,
  DeployMatchBonusAppliesToDto,
  DeployOperationsDto,
  DeployOvrReferenceValueTierDto,
  DeployOvrSalaryTierDto,
  DeployRosterSnapshotClubDto,
  DeployRosterSnapshotDto,
  DeployTransferWindowDto,
};

export class DeployIdentityDto {
  @IsTrimmedNotEmpty()
  @MinLength(MIN_FEDERATION_NAME_LENGTH)
  @MaxLength(MAX_FEDERATION_NAME_LENGTH)
  name!: string;

  @IsString()
  @MinLength(MIN_FEDERATION_SLUG_LENGTH)
  @MaxLength(MAX_FEDERATION_SLUG_LENGTH)
  @Matches(FEDERATION_SLUG_PATTERN, {
    message:
      'Slug deve conter apenas letras minúsculas, números e hifens simples.',
  })
  slug!: string;

  @IsTrimmedNotEmpty()
  @MinLength(MIN_SEASON_NAME_LENGTH)
  @MaxLength(MAX_SEASON_NAME_LENGTH)
  seasonName!: string;

  @IsTrimmedNotEmpty()
  @MaxLength(MAX_PATCH_LABEL_LENGTH)
  patchLabel!: string;

  @IsOptionalNonNull()
  @IsString()
  @MaxLength(MAX_FEDERATION_DESCRIPTION_LENGTH)
  description?: string;

  @IsIn(FEDERATION_VISIBILITIES)
  visibility!: FederationVisibility;

  @IsIn(FEDERATION_LAUNCH_MODES)
  launchMode!: FederationLaunchMode;

  // Regra: PLT-TIM-01 (A07-03, A11-08)
  @IsOptionalNonNull()
  @IsIanaTimezone()
  timezone?: string;

  // Regra: FED-CAD-01 (A11-08)
  @IsOptional()
  @IsString()
  @MaxLength(MAX_CONNECTION_TYPE_LENGTH)
  connectionType?: string | null;
}

export class DeployClubAssignmentDto {
  @IsIn(CLUB_ASSIGNMENT_MODES)
  mode!: ClubAssignmentMode;

  @IsBoolean()
  allowPreferenceList!: boolean;

  @IsBoolean()
  hidePreDrawnRoster!: boolean;

  @IsBoolean()
  respectDivisionsOnDraw!: boolean;

  @IsBoolean()
  allowWaitlistWhenFull!: boolean;

  @IsBoolean()
  allowSpectatorOrAdminWithoutClub!: boolean;

  @IsOptionalNonNull()
  @IsIn(CLUB_DRAW_MODES)
  drawMode?: ClubDrawMode;
}

export class DeployPositionCountsDto {
  @IsInt()
  @Min(1)
  @Max(MAX_SQUAD_SIZE)
  goalkeepers!: number;

  @IsInt()
  @Min(1)
  @Max(MAX_SQUAD_SIZE)
  defenders!: number;

  @IsInt()
  @Min(1)
  @Max(MAX_SQUAD_SIZE)
  midfielders!: number;

  @IsInt()
  @Min(1)
  @Max(MAX_SQUAD_SIZE)
  forwards!: number;
}

export class DeployOverallRangeDto {
  @IsInt()
  @Min(MIN_OVR)
  @Max(MAX_OVR)
  min!: number;

  @IsInt()
  @Min(MIN_OVR)
  @Max(MAX_OVR)
  @SatisfiesConstraint<DeployOverallRangeDto>(
    'validOverallRuleRange',
    (value, obj) => typeof value === 'number' && value >= obj.min,
    'max deve ser maior ou igual a min.',
  )
  max!: number;
}

export class DeployOverallRuleDto {
  @IsTrimmedNotEmpty()
  @MaxLength(64)
  id!: string;

  @IsDefined()
  @IsObject()
  @ValidateNested()
  @Type(() => DeployOverallRangeDto)
  range!: DeployOverallRangeDto;

  @IsInt()
  @Min(1)
  @Max(MAX_SQUAD_SIZE)
  quantity!: number;
}

export class DeployPreAllocationDto {
  @IsTrimmedNotEmpty()
  playerId!: string;

  @IsTrimmedNotEmpty()
  allocatedClubId!: string;
}

export class DeploySetupDto {
  // Regra: OPT-ISO-01 (A11-12) — formato UUID obrigatório quando informado
  @IsOptional()
  @IsUUID()
  optSnapshotId?: string | null;

  @IsDefined()
  @IsObject()
  @ValidateNested()
  @Type(() => DeployPositionCountsDto)
  positionCounts!: DeployPositionCountsDto;

  @IsArray()
  @ArrayMinSize(MIN_CLUBS)
  @ArrayMaxSize(MAX_CLUBS)
  @IsString({ each: true })
  @IsUniqueStringArray()
  selectedClubIds!: string[];

  @IsArray()
  @ArrayMinSize(MIN_CLUBS * MIN_SQUAD_SIZE)
  @ArrayMaxSize(MAX_DEPLOY_SELECTED_PLAYERS)
  @IsString({ each: true })
  @IsUniqueStringArray()
  selectedPlayerIds!: string[];

  @IsArray()
  @ArrayMaxSize(MAX_DEPLOY_OVERALL_RULES)
  @ValidateNested({ each: true })
  @Type(() => DeployOverallRuleDto)
  overallRules!: DeployOverallRuleDto[];

  @IsArray()
  @ArrayMaxSize(MAX_CLUBS * MAX_SQUAD_SIZE)
  @ValidateNested({ each: true })
  @Type(() => DeployPreAllocationDto)
  preAllocatedPlayers!: DeployPreAllocationDto[];
}

/**
 * Regra: CMP-CAL-02, PLT-TIM-01 (A07-01, A07-03, A07-06, A07-07)
 * Contrato tipado e discriminado de calendário (sem calendarMode nem roundOpeningWeekday pt-BR).
 */
export class DeployScheduleConfigDto {
  @IsIn(START_TRIGGERS)
  @SatisfiesConstraint<DeployScheduleConfigDto>(
    'validScheduleStartTriggerFields',
    (value, obj) => {
      if (value === 'date') {
        return (
          typeof obj.startDateTime === 'string' &&
          isStrictUtcIsoDateTime(obj.startDateTime)
        );
      }
      if (value === 'after_round') {
        return (
          typeof obj.startReferenceCompetitionId === 'string' &&
          obj.startReferenceCompetitionId.trim().length > 0 &&
          obj.startReferenceCompetitionId.trim() !== 'none' &&
          typeof obj.startAfterRound === 'number' &&
          Number.isInteger(obj.startAfterRound) &&
          obj.startAfterRound >= 1 &&
          obj.startAfterRound <= MAX_LEAGUE_ROUNDS - 1
        );
      }
      if (value === 'after_competition') {
        if (
          !Array.isArray(obj.startReferenceCompetitionIds) ||
          obj.startReferenceCompetitionIds.length < 1
        ) {
          return false;
        }
        const seen = new Set<string>();
        for (const item of obj.startReferenceCompetitionIds) {
          if (typeof item !== 'string') {
            return false;
          }
          const trimmed = item.trim();
          if (trimmed.length === 0 || trimmed === 'none' || seen.has(trimmed)) {
            return false;
          }
          seen.add(trimmed);
        }
        return true;
      }
      return true;
    },
    'Gatilho de início inválido: informe startDateTime UTC ("date"), startReferenceCompetitionId + startAfterRound ("after_round") ou startReferenceCompetitionIds[] não-vazio ("after_competition").',
  )
  startTrigger!: StartTrigger;

  @IsOptional()
  @IsString()
  @SatisfiesConstraint<DeployScheduleConfigDto>(
    'validScheduleStartDateTimeFormat',
    (value, obj) =>
      obj.startTrigger !== 'date' ||
      (typeof value === 'string' && isStrictUtcIsoDateTime(value)),
    'startDateTime deve estar em formato ISO-8601 UTC ("Z") válido.',
  )
  startDateTime?: string | null;

  @IsOptional()
  @IsString()
  startReferenceCompetitionId?: string | null;

  @IsOptionalNonNull()
  @IsArray()
  @ArrayMaxSize(MAX_DIVISIONS + MAX_CUPS)
  @IsString({ each: true })
  startReferenceCompetitionIds?: string[];

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(MAX_LEAGUE_ROUNDS - 1)
  startAfterRound?: number | null;

  @IsIn(ROUND_DATE_MODELS)
  @SatisfiesConstraint<DeployScheduleConfigDto>(
    'validScheduleRoundDateModelFields',
    (value, obj) => {
      if (value === 'fixed') {
        return (
          typeof obj.roundDurationDays === 'number' &&
          Number.isInteger(obj.roundDurationDays) &&
          obj.roundDurationDays >= MIN_ROUND_DURATION_DAYS &&
          obj.roundDurationDays <= MAX_ROUND_DURATION_DAYS
        );
      }
      if (value === 'recurrent') {
        return (
          Array.isArray(obj.roundOpeningWeekdays) &&
          obj.roundOpeningWeekdays.length >= 1 &&
          new Set(obj.roundOpeningWeekdays).size ===
            obj.roundOpeningWeekdays.length
        );
      }
      return true;
    },
    'Modelo de datas inválido: informe roundDurationDays (1..30) para "fixed" ou roundOpeningWeekdays ("mon".."sun" únicos) para "recurrent".',
  )
  roundDateModel!: RoundDateModel;

  @IsOptional()
  @IsInt()
  @Min(MIN_ROUND_DURATION_DAYS)
  @Max(MAX_ROUND_DURATION_DAYS)
  roundDurationDays?: number | null;

  @IsOptionalNonNull()
  @IsArray()
  @ArrayMaxSize(WEEKDAYS.length)
  @IsIn(WEEKDAYS, { each: true })
  roundOpeningWeekdays?: Weekday[];

  @IsBoolean()
  @SatisfiesConstraint<DeployScheduleConfigDto>(
    'validScheduleAutoOpenNextRound',
    (value, obj) => {
      if (obj.roundDateModel === 'manual' || obj.roundDateModel === 'none') {
        return value === false;
      }
      return true;
    },
    'autoOpenNextRound deve ser false quando roundDateModel for "manual" ou "none".',
  )
  autoOpenNextRound!: boolean;
}

/**
 * Regra: CMP-DIV-01, CMP-FMT-01, CMP-ZON-01, CMP-PTS-01, CMP-CAL-01/02 (A05)
 * Zero playoffs de acesso/descenso, clubIds explícito, Mata-Mata Final tipado.
 */
export class DeployLeagueDto {
  @IsSafeIdentifier()
  @MaxLength(64)
  id!: string;

  @IsTrimmedNotEmpty()
  @MinLength(COMPETITION_NAME_MIN_LENGTH)
  @MaxLength(COMPETITION_NAME_MAX_LENGTH)
  name!: string;

  @IsTrimmedNotEmpty()
  @MinLength(COMPETITION_ACRONYM_MIN_LENGTH)
  @MaxLength(COMPETITION_ACRONYM_MAX_LENGTH)
  acronym!: string;

  @IsInt()
  @Min(1)
  @Max(MAX_DIVISIONS)
  divisionLevel!: number;

  @IsInt()
  @Min(MIN_CLUBS_PER_LEAGUE)
  @Max(MAX_CLUBS_PER_LEAGUE)
  clubsCount!: number;

  // Regra: CMP-DIV-01 (A05-03) — alocação explícita e ordenada de clubes da divisão
  @IsArray()
  @ArrayMinSize(MIN_CLUBS_PER_LEAGUE)
  @ArrayMaxSize(MAX_CLUBS_PER_LEAGUE)
  @IsString({ each: true })
  @IsUniqueStringArray()
  @SatisfiesConstraint<DeployLeagueDto>(
    'clubIdsMatchesClubsCount',
    (value, obj) => Array.isArray(value) && value.length === obj.clubsCount,
    'clubIds deve conter exatamente a mesma quantidade de clubes de clubsCount.',
  )
  clubIds!: string[];

  @IsString()
  @Matches(HEX_COLOR_PATTERN, {
    message: 'A cor da liga deve ser um hexadecimal válido (#RRGGBB).',
  })
  color!: string;

  @IsIn(LEAGUE_FORMATS)
  leagueFormat!: LeagueFormat;

  @IsIn(LEAGUE_MATCH_FORMATS)
  format!: LeagueMatchFormat;

  // Regra: CMP-CAL-01 (A05-11) — compilado na Stage 1 LEAGUE
  @IsOptionalNonNull()
  @IsBoolean()
  alternateHomeAway?: boolean;

  // Regra: CMP-FMT-01 (A05-06) — 2ª fase Mata-Mata Final (zero terminologia "playoff")
  @IsOptionalNonNull()
  @IsIn(POINTS_KNOCKOUT_QUALIFIER_OPTIONS)
  knockoutQualifiers?: (typeof POINTS_KNOCKOUT_QUALIFIER_OPTIONS)[number];

  @IsOptionalNonNull()
  @IsIn(KNOCKOUT_LEGS_FORMATS)
  knockoutLegs?: KnockoutLegsFormat;

  @IsOptionalNonNull()
  @IsIn(KNOCKOUT_LEGS_FORMATS)
  knockoutFinalLegs?: KnockoutLegsFormat;

  @IsOptionalNonNull()
  @IsIn(KNOCKOUT_TIEBREAK_MODES)
  knockoutTiebreak?: KnockoutTiebreakMode;

  @IsOptionalNonNull()
  @IsBoolean()
  knockoutAwayGoalsRule?: boolean;

  @IsOptionalNonNull()
  @IsBoolean()
  knockoutThirdPlaceMatch?: boolean;

  // Regra: CMP-PTS-01 (A05-08, T04-03)
  @IsInt()
  @Min(MIN_POINTS_VALUE)
  @Max(MAX_POINTS_VALUE)
  pointsWin!: number;

  @IsInt()
  @Min(MIN_POINTS_VALUE)
  @Max(MAX_POINTS_VALUE)
  pointsDraw!: number;

  @IsInt()
  @Min(MIN_POINTS_VALUE)
  @Max(MAX_POINTS_VALUE)
  @SatisfiesConstraint<DeployLeagueDto>(
    'validLeaguePointsScoring',
    (_value, obj) =>
      validatePointsScoring(obj.pointsWin, obj.pointsDraw, obj.pointsLoss)
        .valid,
    'Pontuação inválida: use inteiros em 0..10 com pointsWin >= 1 e pointsWin > pointsDraw >= pointsLoss.',
  )
  pointsLoss!: number;

  @IsArray()
  @IsCanonicalTiebreakers()
  tiebreakers!: TiebreakerId[];

  @IsInt()
  @Min(0)
  @Max(MAX_CLUBS_PER_LEAGUE - 1)
  promotionSlots!: number;

  @IsOptionalNonNull()
  @IsString()
  promotionDestinationId?: string;

  @IsInt()
  @Min(0)
  @Max(MAX_CLUBS_PER_LEAGUE - 1)
  relegationSlots!: number;

  @IsOptionalNonNull()
  @IsString()
  relegationDestinationId?: string;

  // Regra: CMP-CAL-02 (7C-2) — competição de jogo/ciclo único proíbe recurrent e autoOpenNextRound = true
  @IsOptionalNonNull()
  @IsObject()
  @ValidateNested()
  @Type(() => DeployScheduleConfigDto)
  @SatisfiesConstraint<DeployLeagueDto>(
    'validSingleCycleLeagueSchedule',
    (value, obj) => {
      if (!value || typeof value !== 'object') {
        return true;
      }
      const totalCycles = calculateLeagueTotalCycles({
        clubsCount: obj.clubsCount,
        format: obj.format,
        leagueFormat: obj.leagueFormat,
        knockoutQualifiers: obj.knockoutQualifiers,
        knockoutLegs: obj.knockoutLegs,
        knockoutFinalLegs: obj.knockoutFinalLegs,
      });
      if (!isSingleCycleCompetition(totalCycles)) {
        return true;
      }
      const schedule = value as DeployScheduleConfigDto;
      return (
        schedule.roundDateModel !== 'recurrent' &&
        schedule.autoOpenNextRound !== true
      );
    },
    'Competições de jogo/ciclo único não suportam roundDateModel "recurrent" nem autoOpenNextRound = true.',
  )
  scheduleConfig?: DeployScheduleConfigDto;
}

export class DeployCupQualificationRuleDto {
  @IsIn(QUALIFICATION_SOURCE_TYPES)
  @SatisfiesConstraint<DeployCupQualificationRuleDto>(
    'validRuleSourceCompetitionPresence',
    (value, obj) => {
      const noSourceAllowed =
        value === 'all_federation' || value === 'manual_invite';
      const hasSource =
        typeof obj.sourceCompetitionId === 'string' &&
        obj.sourceCompetitionId.trim().length > 0 &&
        obj.sourceCompetitionId.trim() !== 'none';
      if (noSourceAllowed && hasSource) {
        return false;
      }
      return true;
    },
    'Regras "all_federation" e "manual_invite" não devem informar sourceCompetitionId.',
  )
  sourceType!: QualificationSourceType;

  @IsOptionalNonNull()
  @IsString()
  sourceCompetitionId?: string;

  @IsInt()
  @Min(1)
  @Max(MAX_CLUBS)
  positionFrom!: number;

  @IsInt()
  @Min(1)
  @Max(MAX_CLUBS)
  slotsCount!: number;

  @IsIn(QUALIFICATION_ENTRY_STAGES)
  entryStage!: QualificationEntryStage;

  // Regra: CMP-QLF-03 (A06-06) — ordem de precedência
  @IsOptionalNonNull()
  @IsInt()
  @Min(0)
  priority?: number;
}

/**
 * Regra: CMP-FMT-01, CMP-QLF-01/02/03, CMP-PTS-01 (A06)
 */
export class DeployCupDto {
  @IsSafeIdentifier()
  @MaxLength(64)
  id!: string;

  @IsTrimmedNotEmpty()
  @MinLength(COMPETITION_NAME_MIN_LENGTH)
  @MaxLength(COMPETITION_NAME_MAX_LENGTH)
  name!: string;

  @IsTrimmedNotEmpty()
  @MinLength(COMPETITION_ACRONYM_MIN_LENGTH)
  @MaxLength(COMPETITION_ACRONYM_MAX_LENGTH)
  acronym!: string;

  @IsIn(CUP_CATEGORIES)
  category!: CupCategory;

  @IsString()
  @Matches(HEX_COLOR_PATTERN, {
    message: 'A cor da copa deve ser um hexadecimal válido (#RRGGBB).',
  })
  color!: string;

  @IsInt()
  @Min(MIN_CLUBS)
  @Max(MAX_CLUBS)
  totalSlots!: number;

  @IsIn(CUP_FORMATS)
  @SatisfiesConstraint<DeployCupDto>(
    'validCupFormatFieldsAndScoring',
    (value, obj) => {
      if (value === 'knockout') {
        return true;
      }
      if (value === 'groups_knockout') {
        if (
          typeof obj.groupsCount !== 'number' ||
          !Number.isInteger(obj.groupsCount) ||
          obj.groupsCount < 2 ||
          typeof obj.advancePerGroup !== 'number' ||
          !Number.isInteger(obj.advancePerGroup) ||
          obj.advancePerGroup < 1
        ) {
          return false;
        }
      }
      if (value === 'league_knockout') {
        if (
          typeof obj.leagueStageQualifiers !== 'number' ||
          !Number.isInteger(obj.leagueStageQualifiers) ||
          obj.leagueStageQualifiers < 2
        ) {
          return false;
        }
      }
      if (
        obj.pointsWin !== undefined ||
        obj.pointsDraw !== undefined ||
        obj.pointsLoss !== undefined
      ) {
        return validatePointsScoring(
          obj.pointsWin ?? 3,
          obj.pointsDraw ?? 1,
          obj.pointsLoss ?? 0,
        ).valid;
      }
      return true;
    },
    'Configuração de fase classificatória da copa inválida (groupsCount/advancePerGroup em groups_knockout, leagueStageQualifiers em league_knockout ou pontuação fora de CMP-PTS-01).',
  )
  cupFormat!: CupFormat;

  @IsOptionalNonNull()
  @IsInt()
  @Min(2)
  @Max(Math.floor(MAX_CLUBS / 2))
  groupsCount?: number;

  @IsOptionalNonNull()
  @IsInt()
  @Min(1)
  @Max(MAX_CLUBS)
  advancePerGroup?: number;

  @IsOptionalNonNull()
  @IsIn(LEAGUE_MATCH_FORMATS)
  groupStageMatchFormat?: LeagueMatchFormat;

  @IsOptionalNonNull()
  @IsInt()
  @Min(2)
  @Max(MAX_CLUBS)
  leagueStageQualifiers?: number;

  @IsOptionalNonNull()
  @IsInt()
  @Min(MIN_POINTS_VALUE)
  @Max(MAX_POINTS_VALUE)
  pointsWin?: number;

  @IsOptionalNonNull()
  @IsInt()
  @Min(MIN_POINTS_VALUE)
  @Max(MAX_POINTS_VALUE)
  pointsDraw?: number;

  @IsOptionalNonNull()
  @IsInt()
  @Min(MIN_POINTS_VALUE)
  @Max(MAX_POINTS_VALUE)
  pointsLoss?: number;

  @IsIn(KNOCKOUT_LEGS_FORMATS)
  knockoutLegs!: KnockoutLegsFormat;

  @IsIn(KNOCKOUT_LEGS_FORMATS)
  finalLegs!: KnockoutLegsFormat;

  @IsIn(KNOCKOUT_TIEBREAK_MODES)
  knockoutTiebreak!: KnockoutTiebreakMode;

  @IsBoolean()
  awayGoalsRule!: boolean;

  @IsIn(CUP_SEEDING_MODES)
  seedingMode!: CupSeedingMode;

  @IsBoolean()
  thirdPlaceMatch!: boolean;

  @IsOptionalNonNull()
  @IsArray()
  @IsCanonicalTiebreakers()
  tiebreakers?: TiebreakerId[];

  // Regra: CMP-QLF-02 (A06-01, 7C-2) — contingência explícita quando alguma origem ainda não tem resultado encerrado
  @IsOptional()
  @IsIn(MISSING_ORIGIN_CONTINGENCIES)
  missingOriginContingency?: MissingOriginContingency | null;

  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(MAX_QUALIFICATION_RULES_PER_CUP)
  @ValidateNested({ each: true })
  @Type(() => DeployCupQualificationRuleDto)
  qualificationRules!: DeployCupQualificationRuleDto[];

  // Regra: CMP-CAL-02 (7C-2) — competição de jogo/ciclo único proíbe recurrent e autoOpenNextRound = true
  @IsOptionalNonNull()
  @IsObject()
  @ValidateNested()
  @Type(() => DeployScheduleConfigDto)
  @SatisfiesConstraint<DeployCupDto>(
    'validSingleCycleCupSchedule',
    (value, obj) => {
      if (!value || typeof value !== 'object') {
        return true;
      }
      const rules = Array.isArray(obj.qualificationRules)
        ? obj.qualificationRules
        : [];
      const totalCycles = calculateCupTotalCycles({
        cupFormat: obj.cupFormat,
        totalSlots: obj.totalSlots,
        groupsCount: obj.groupsCount,
        advancePerGroup: obj.advancePerGroup,
        groupStageMatchFormat: obj.groupStageMatchFormat ?? 'round_trip',
        leagueStageQualifiers: obj.leagueStageQualifiers,
        qualificationRules: obj.cupFormat === 'knockout' ? [] : rules,
        knockoutLegs: obj.knockoutLegs,
        finalLegs: obj.finalLegs,
      });
      if (!isSingleCycleCompetition(totalCycles)) {
        return true;
      }
      const schedule = value as DeployScheduleConfigDto;
      return (
        schedule.roundDateModel !== 'recurrent' &&
        schedule.autoOpenNextRound !== true
      );
    },
    'Competições de jogo/ciclo único não suportam roundDateModel "recurrent" nem autoOpenNextRound = true.',
  )
  scheduleConfig?: DeployScheduleConfigDto;
}

export class DeployCompetitionsDto {
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(MAX_DIVISIONS)
  @ValidateNested({ each: true })
  @Type(() => DeployLeagueDto)
  leagues!: DeployLeagueDto[];

  @IsArray()
  @ArrayMaxSize(MAX_CUPS)
  @ValidateNested({ each: true })
  @Type(() => DeployCupDto)
  cups!: DeployCupDto[];
}

function validateCrossModuleOperationsContract(
  ops: DeployOperationsDto,
  root: DeployFederationRequestDto,
): boolean {
  const finances = root.finances;
  const competitions = root.competitions;
  if (
    typeof ops !== 'object' ||
    ops === null ||
    typeof finances !== 'object' ||
    finances === null
  ) {
    return true;
  }

  // Regra: FIN-VAL-01 (A10-03) — piso % OVR exige tabela OVR ativa no Passo 03
  if (
    ops.minTransferPriceMode === 'ovr_reference_pct' &&
    finances.ovrReferenceValueEnabled !== true
  ) {
    return false;
  }

  // Regra: FIN-PRZ-01 / MAT-RPT-01 (A09-08, T04-01) — prêmios individuais incompatíveis com resultDetailLevel / playerRatingsMode
  if (
    typeof competitions === 'object' &&
    competitions !== null &&
    Array.isArray(competitions.leagues) &&
    Array.isArray(competitions.cups)
  ) {
    const overrides = finances.individualPrizeOverridesByCompetition ?? {};
    const allComps: Array<{ id: string; kind: 'league' | 'cup' }> = [
      ...competitions.leagues
        .filter((l) => l && typeof l.id === 'string')
        .map((l) => ({ id: l.id.trim(), kind: 'league' as const })),
      ...competitions.cups
        .filter((c) => c && typeof c.id === 'string')
        .map((c) => ({ id: c.id.trim(), kind: 'cup' as const })),
    ];

    for (const comp of allComps) {
      const ov = overrides[comp.id];
      const effectiveMode =
        ov?.mode ?? (comp.kind === 'league' ? 'inherit' : 'disabled');
      if (effectiveMode === 'disabled') {
        continue;
      }
      const source = effectiveMode === 'custom' && ov ? ov : finances;

      if (
        source.topScorerPrizeEnabled === true &&
        ops.resultDetailLevel === 'score_only'
      ) {
        return false;
      }
      const requiresFullWithCards =
        source.fairPlayPrizeEnabled === true ||
        source.topAssisterPrizeEnabled === true ||
        source.mostMotmsPrizeEnabled === true ||
        source.highestAvgRatingPrizeEnabled === true;
      if (
        requiresFullWithCards &&
        ops.resultDetailLevel !== 'full_with_cards'
      ) {
        return false;
      }
      if (
        source.highestAvgRatingPrizeEnabled === true &&
        ops.playerRatingsMode !== 'required'
      ) {
        return false;
      }
    }

    // Regra: MKT-TRF-02 (A10-07) — janelas por rodada exigem competição com fase por rodadas e rodada em 1..totalRounds
    const roundsByCompId = new Map<string, number | null>();
    for (const league of competitions.leagues) {
      if (league && typeof league.id === 'string') {
        roundsByCompId.set(
          league.id.trim(),
          calculateLeagueTotalRounds(league.clubsCount, league.format),
        );
      }
    }
    for (const cup of competitions.cups) {
      if (cup && typeof cup.id === 'string') {
        const rules = Array.isArray(cup.qualificationRules)
          ? cup.qualificationRules
          : [];
        const byeSlots = rules
          .filter((r) => r && r.entryStage === 'knockout_bye')
          .reduce(
            (sum, r) =>
              sum + (typeof r.slotsCount === 'number' ? r.slotsCount : 0),
            0,
          );
        const initialSlots = Math.max(0, (cup.totalSlots ?? 0) - byeSlots);
        roundsByCompId.set(
          cup.id.trim(),
          calculateCupStage1TotalRounds({
            cupFormat: cup.cupFormat,
            initialStageSlots: initialSlots,
            groupsCount: cup.groupsCount,
            groupStageMatchFormat: cup.groupStageMatchFormat ?? 'round_trip',
          }),
        );
      }
    }

    const windows = Array.isArray(ops.transferWindows)
      ? ops.transferWindows
      : [];
    for (const win of windows) {
      if (!win || typeof win !== 'object') {
        continue;
      }
      if (win.openType === 'competition_round') {
        const compId = win.openCompetitionId?.trim() ?? '';
        const totalRounds = roundsByCompId.get(compId);
        if (
          totalRounds === undefined ||
          totalRounds === null ||
          typeof win.openRound !== 'number' ||
          win.openRound < 1 ||
          win.openRound > totalRounds
        ) {
          return false;
        }
      }
      if (win.closeType === 'competition_round') {
        const compId = win.closeCompetitionId?.trim() ?? '';
        const totalRounds = roundsByCompId.get(compId);
        if (
          totalRounds === undefined ||
          totalRounds === null ||
          typeof win.closeRound !== 'number' ||
          win.closeRound < 1 ||
          win.closeRound > totalRounds
        ) {
          return false;
        }
      }
    }
  }

  return true;
}

export class DeployFederationRequestDto {
  @IsDefined()
  @IsObject()
  @ValidateNested()
  @Type(() => DeployIdentityDto)
  identity!: DeployIdentityDto;

  @IsDefined()
  @IsObject()
  @ValidateNested()
  @Type(() => DeployClubAssignmentDto)
  clubAssignment!: DeployClubAssignmentDto;

  @IsDefined()
  @IsObject()
  @ValidateNested()
  @Type(() => DeploySetupDto)
  setup!: DeploySetupDto;

  @IsDefined()
  @IsObject()
  @ValidateNested()
  @Type(() => DeployCompetitionsDto)
  competitions!: DeployCompetitionsDto;

  @IsDefined()
  @IsObject()
  @ValidateNested()
  @Type(() => DeployFinancesDto)
  finances!: DeployFinancesDto;

  @IsDefined()
  @IsObject()
  @ValidateNested()
  @Type(() => DeployOperationsDto)
  @SatisfiesConstraint<DeployFederationRequestDto>(
    'validCrossModuleOperationsContract',
    (value, obj) =>
      validateCrossModuleOperationsContract(value as DeployOperationsDto, obj),
    'Incompatibilidade entre operações, finanças e competições (piso % OVR sem tabela OVR, prêmio individual incompatível com resultDetailLevel/playerRatingsMode ou janela de transferência em competição/rodada inválida).',
  )
  operations!: DeployOperationsDto;

  @IsDefined()
  @IsObject()
  @ValidateNested()
  @Type(() => DeployDraftDto)
  @SatisfiesConstraint<DeployFederationRequestDto>(
    'validCrossModuleDraftContract',
    (value, obj) => {
      if (typeof value !== 'object' || value === null) {
        return true;
      }
      const draft = value as DeployDraftDto;
      if (
        draft.draftMode === 'opening_auction' &&
        draft.openingBidMode === 'ovr_reference_pct' &&
        obj.finances?.ovrReferenceValueEnabled !== true
      ) {
        return false;
      }
      return true;
    },
    'openingBidMode = "ovr_reference_pct" no Leilão de Abertura exige finances.ovrReferenceValueEnabled = true.',
  )
  draft!: DeployDraftDto;

  // Regra: A11-06 — opcional no cliente; o servidor sempre calcula SHA-256 canônico e manifestSnapshot autoritativo
  @IsOptional()
  @IsString()
  @MaxLength(64)
  manifestFingerprint?: string | null;

  @IsOptional()
  @IsObject()
  manifestSnapshot?: JsonObject | null;
}
