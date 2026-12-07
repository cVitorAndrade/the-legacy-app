import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsDefined,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsObject,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
  registerDecorator,
  ValidateNested,
  type ValidationOptions,
} from 'class-validator';
import {
  CUP_CATEGORIES,
  QUALIFICATION_ENTRY_STAGES,
  QUALIFICATION_SOURCE_TYPES,
  type CupCategory,
  type QualificationEntryStage,
  type QualificationSourceType,
} from 'src/modules/competition/domain/enums/competition.enum';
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

function IsNonNegativeIntRecord(validationOptions?: ValidationOptions) {
  return function (object: object, propertyName: string) {
    registerDecorator({
      name: 'isNonNegativeIntRecord',
      target: object.constructor,
      propertyName,
      options: validationOptions,
      validator: {
        validate(value: unknown): boolean {
          if (
            typeof value !== 'object' ||
            value === null ||
            Array.isArray(value)
          ) {
            return false;
          }
          for (const entryValue of Object.values(
            value as Record<string, unknown>,
          )) {
            if (
              typeof entryValue !== 'number' ||
              !Number.isFinite(entryValue) ||
              !Number.isSafeInteger(entryValue) ||
              entryValue < 0
            ) {
              return false;
            }
          }
          return true;
        },
        defaultMessage(): string {
          return 'Todos os valores de orçamento devem ser inteiros maiores ou iguais a zero.';
        },
      },
    });
  };
}

export class DeployIdentityDto {
  @IsString()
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

  @IsString()
  @MinLength(2)
  @MaxLength(50)
  seasonName!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(48)
  patchLabel!: string;

  @IsOptional()
  @IsString()
  @MaxLength(MAX_FEDERATION_DESCRIPTION_LENGTH)
  description?: string;

  @IsIn(FEDERATION_VISIBILITIES)
  visibility!: FederationVisibility;

  @IsIn(FEDERATION_LAUNCH_MODES)
  launchMode!: FederationLaunchMode;
}

export class DeployClubAssignmentDto {
  @IsIn(CLUB_ASSIGNMENT_MODES)
  mode!: ClubAssignmentMode;

  @IsBoolean()
  allowPreferenceList!: boolean;

  @IsBoolean()
  restrictNewcomersToLowestDivision!: boolean;

  @IsBoolean()
  hidePreDrawnRoster!: boolean;

  @IsBoolean()
  respectDivisionsOnDraw!: boolean;

  @IsBoolean()
  allowWaitlistWhenFull!: boolean;

  @IsBoolean()
  allowSpectatorOrAdminWithoutClub!: boolean;
}

export class DeployPositionCountsDto {
  @IsInt()
  @Min(1)
  @Max(32)
  goalkeepers!: number;

  @IsInt()
  @Min(1)
  @Max(32)
  defenders!: number;

  @IsInt()
  @Min(1)
  @Max(32)
  midfielders!: number;

  @IsInt()
  @Min(1)
  @Max(32)
  forwards!: number;
}

export class DeployOverallRangeDto {
  @IsInt()
  @Min(1)
  @Max(99)
  min!: number;

  @IsInt()
  @Min(1)
  @Max(99)
  max!: number;
}

export class DeployOverallRuleDto {
  @IsString()
  @IsNotEmpty()
  id!: string;

  @IsDefined()
  @IsObject()
  @ValidateNested()
  @Type(() => DeployOverallRangeDto)
  range!: DeployOverallRangeDto;

  @IsInt()
  @Min(1)
  @Max(32)
  quantity!: number;
}

export class DeployPreAllocationDto {
  @IsString()
  @IsNotEmpty()
  playerId!: string;

  @IsString()
  @IsNotEmpty()
  allocatedClubId!: string;
}

export class DeploySetupDto {
  @IsOptional()
  @IsString()
  optSnapshotId?: string | null;

  @IsDefined()
  @IsObject()
  @ValidateNested()
  @Type(() => DeployPositionCountsDto)
  positionCounts!: DeployPositionCountsDto;

  @IsArray()
  @ArrayMinSize(2)
  @IsString({ each: true })
  selectedClubIds!: string[];

  @IsArray()
  @ArrayMinSize(22)
  @IsString({ each: true })
  selectedPlayerIds!: string[];

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => DeployOverallRuleDto)
  overallRules!: DeployOverallRuleDto[];

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => DeployPreAllocationDto)
  preAllocatedPlayers!: DeployPreAllocationDto[];
}

export class DeployLeagueDto {
  @IsString()
  @IsNotEmpty()
  id!: string;

  @IsString()
  @MinLength(2)
  @MaxLength(60)
  name!: string;

  @IsString()
  @MinLength(2)
  @MaxLength(10)
  acronym!: string;

  @IsInt()
  @Min(1)
  divisionLevel!: number;

  @IsInt()
  @Min(2)
  clubsCount!: number;

  @IsString()
  @IsNotEmpty()
  color!: string;

  @IsIn(['points', 'points_knockout'])
  leagueFormat!: 'points' | 'points_knockout';

  @IsIn(['single', 'round_trip'])
  format!: 'single' | 'round_trip';

  @IsOptional()
  @IsInt()
  @Min(0)
  playoffQualifiers?: number;

  @IsOptional()
  @IsIn(['single_leg', 'two_legs'])
  playoffLegs?: 'single_leg' | 'two_legs';

  @IsOptional()
  @IsIn(['single_leg', 'two_legs'])
  playoffFinalLegs?: 'single_leg' | 'two_legs';

  @IsInt()
  pointsWin!: number;

  @IsInt()
  pointsDraw!: number;

  @IsInt()
  pointsLoss!: number;

  @IsArray()
  @IsString({ each: true })
  tiebreakers!: string[];

  @IsInt()
  @Min(0)
  promotionSlots!: number;

  @IsOptional()
  @IsString()
  promotionDestinationId?: string;

  @IsInt()
  @Min(0)
  relegationSlots!: number;

  @IsOptional()
  @IsString()
  relegationDestinationId?: string;

  @IsOptional()
  @IsInt()
  @Min(0)
  promotionPlayoffSlots?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  relegationPlayoffSlots?: number;

  @IsOptional()
  @IsObject()
  scheduleConfig?: JsonObject;
}

export class DeployCupQualificationRuleDto {
  @IsIn(QUALIFICATION_SOURCE_TYPES)
  sourceType!: QualificationSourceType;

  @IsOptional()
  @IsString()
  sourceCompetitionId?: string;

  @IsInt()
  @Min(1)
  positionFrom!: number;

  @IsInt()
  @Min(1)
  slotsCount!: number;

  @IsIn(QUALIFICATION_ENTRY_STAGES)
  entryStage!: QualificationEntryStage;
}

export class DeployCupDto {
  @IsString()
  @IsNotEmpty()
  id!: string;

  @IsString()
  @MinLength(2)
  @MaxLength(60)
  name!: string;

  @IsString()
  @MinLength(2)
  @MaxLength(10)
  acronym!: string;

  @IsIn(CUP_CATEGORIES)
  category!: CupCategory;

  @IsString()
  @IsNotEmpty()
  color!: string;

  @IsInt()
  @Min(2)
  totalSlots!: number;

  @IsIn(['knockout', 'groups_knockout', 'league_knockout'])
  cupFormat!: 'knockout' | 'groups_knockout' | 'league_knockout';

  @IsOptional()
  @IsInt()
  @Min(1)
  groupsCount?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  advancePerGroup?: number;

  @IsOptional()
  @IsIn(['single', 'round_trip'])
  groupStageMatchFormat?: 'single' | 'round_trip';

  @IsOptional()
  @IsInt()
  @Min(0)
  leagueStageQualifiers?: number;

  @IsOptional()
  @IsInt()
  pointsWin?: number;

  @IsOptional()
  @IsInt()
  pointsDraw?: number;

  @IsOptional()
  @IsInt()
  pointsLoss?: number;

  @IsIn(['single_leg', 'two_legs'])
  knockoutLegs!: 'single_leg' | 'two_legs';

  @IsIn(['single_leg', 'two_legs'])
  finalLegs!: 'single_leg' | 'two_legs';

  @IsIn(['extra_time_penalties', 'penalties_direct'])
  knockoutTiebreak!: 'extra_time_penalties' | 'penalties_direct';

  @IsBoolean()
  awayGoalsRule!: boolean;

  @IsIn(['random', 'seeded_ranking', 'fixed_bracket'])
  seedingMode!: 'random' | 'seeded_ranking' | 'fixed_bracket';

  @IsBoolean()
  thirdPlaceMatch!: boolean;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  tiebreakers?: string[];

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => DeployCupQualificationRuleDto)
  qualificationRules!: DeployCupQualificationRuleDto[];

  @IsOptional()
  @IsObject()
  scheduleConfig?: JsonObject;
}

export class DeployCompetitionsDto {
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => DeployLeagueDto)
  leagues!: DeployLeagueDto[];

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => DeployCupDto)
  cups!: DeployCupDto[];
}

export class DeployFinancesDto {
  @IsIn(['platform_default', 'single_value', 'by_division', 'by_club'])
  budgetMode!: 'platform_default' | 'single_value' | 'by_division' | 'by_club';

  @IsOptional()
  @IsInt()
  @Min(0)
  singleBudget?: number;

  @IsOptional()
  @IsObject()
  @IsNonNegativeIntRecord()
  divisionBudgets?: Record<string, number>;

  @IsOptional()
  @IsObject()
  @IsNonNegativeIntRecord()
  clubBudgets?: Record<string, number>;

  @IsString()
  @IsNotEmpty()
  @MaxLength(12)
  currencyPreset!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(10)
  currencySymbol!: string;

  @IsObject()
  rawConfig!: JsonObject;
}

export class DeployOperationsDto {
  @IsObject()
  rawConfig!: JsonObject;
}

export class DeployRosterSnapshotClubDto {
  @IsString()
  @IsNotEmpty()
  clubId!: string;

  @IsArray()
  @IsString({ each: true })
  playerIds!: string[];
}

export class DeployRosterSnapshotDto {
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => DeployRosterSnapshotClubDto)
  clubs!: DeployRosterSnapshotClubDto[];
}

export class DeployDraftDto {
  @IsString()
  @IsNotEmpty()
  engineVersion!: string;

  @IsIn(['balanced_auto', 'snake', 'position_snake', 'opening_auction'])
  draftMode!: 'balanced_auto' | 'snake' | 'position_snake' | 'opening_auction';

  @IsIn(['pre_deploy', 'post_deploy'])
  executionTiming!: 'pre_deploy' | 'post_deploy';

  @IsString()
  @MaxLength(64)
  seed!: string;

  @IsBoolean()
  isDrawLocked!: boolean;

  @IsOptional()
  @IsObject()
  @ValidateNested()
  @Type(() => DeployRosterSnapshotDto)
  rosterSnapshot?: DeployRosterSnapshotDto | null;

  @IsObject()
  rawConfig!: JsonObject;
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
  operations!: DeployOperationsDto;

  @IsDefined()
  @IsObject()
  @ValidateNested()
  @Type(() => DeployDraftDto)
  draft!: DeployDraftDto;

  @IsString()
  @IsNotEmpty()
  @MaxLength(64)
  manifestFingerprint!: string;

  @IsOptional()
  @IsObject()
  manifestSnapshot?: JsonObject | null;
}
