import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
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
  Max,
  MaxLength,
  Min,
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import {
  SQUAD_FORMATION_ID_MAX_LENGTH,
  SQUAD_SHIRT_MAX,
  SQUAD_SHIRT_MIN,
  SQUAD_STARTERS_COUNT,
  SQUAD_TRANSFER_LISTINGS,
} from 'src/modules/squad/domain/enums/squad.enum';
import type { SquadTransferListing } from 'src/modules/squad/domain/enums/squad.enum';
import {
  PES6_COORD_X_BOUNDS,
  PES6_COORD_Y_MAX,
  PES6_COORD_Y_MIN,
  PES6_DEFENSE_MENTALITIES,
  PES6_GAME_PLAN_IDS,
  PES6_QUICK_STRATEGY_MAX,
  PES6_QUICK_STRATEGY_MIN,
  PES6_QUICK_STRATEGY_SLOTS_COUNT,
  PES6_ROLE_CODE_MAX,
  PES6_ROLE_CODE_MIN,
  PES6_TEAM_SETTING_LEVELS,
} from 'src/shared/domain/pes6/pes6-tactics.constants';
import type {
  Pes6DefenseMentality,
  Pes6GamePlanId,
  Pes6TeamSettingLevel,
} from 'src/shared/domain/pes6/pes6-tactics.constants';

export class GetClubSquadQueryDto {
  @IsOptional()
  @IsString()
  @MaxLength(64)
  clubId?: string;

  @IsOptional()
  @IsString()
  @MaxLength(64)
  seasonId?: string;
}

export class SquadSetPiecesDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(64)
  longFreeKick!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(64)
  shortFreeKick!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(64)
  leftCorner!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(64)
  rightCorner!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(64)
  penalty!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(64)
  captain!: string;
}

export class SquadTeamSettingsDto {
  @IsIn(PES6_TEAM_SETTING_LEVELS)
  backLine!: Pes6TeamSettingLevel;

  @IsIn(PES6_TEAM_SETTING_LEVELS)
  pressure!: Pes6TeamSettingLevel;

  @IsIn(PES6_TEAM_SETTING_LEVELS)
  offsideTrap!: Pes6TeamSettingLevel;

  @IsIn(PES6_TEAM_SETTING_LEVELS)
  counterAttack!: Pes6TeamSettingLevel;
}

export class SquadTacticalSlotDto {
  @IsInt()
  @Min(0)
  @Max(SQUAD_STARTERS_COUNT - 1)
  slotIndex!: number;

  @IsInt()
  @Min(PES6_ROLE_CODE_MIN)
  @Max(PES6_ROLE_CODE_MAX)
  roleCode!: number;

  @ValidateIf((_, value) => value !== null)
  @IsInt()
  @Min(PES6_COORD_X_BOUNDS.DEF.min)
  @Max(PES6_COORD_X_BOUNDS.ATT.max)
  pesX!: number | null;

  @ValidateIf((_, value) => value !== null)
  @IsInt()
  @Min(PES6_COORD_Y_MIN)
  @Max(PES6_COORD_Y_MAX)
  pesY!: number | null;

  @IsInt()
  @Min(0)
  @Max(255)
  attackArrows!: number;

  @IsIn(PES6_DEFENSE_MENTALITIES)
  defenseMentality!: Pes6DefenseMentality;
}

export class SquadTacticalPlanDto {
  @IsIn(PES6_GAME_PLAN_IDS)
  planId!: Pes6GamePlanId;

  @IsString()
  @IsNotEmpty()
  @MaxLength(SQUAD_FORMATION_ID_MAX_LENGTH)
  formationId!: string;

  @IsDefined()
  @IsArray()
  @ArrayMinSize(SQUAD_STARTERS_COUNT)
  @ArrayMaxSize(SQUAD_STARTERS_COUNT)
  @IsObject({ each: true })
  @ValidateNested({ each: true })
  @Type(() => SquadTacticalSlotDto)
  slots!: SquadTacticalSlotDto[];

  @IsDefined()
  @IsObject()
  @ValidateNested()
  @Type(() => SquadTeamSettingsDto)
  teamSettings!: SquadTeamSettingsDto;
}

export class SquadGamePlansMapDto {
  @IsDefined()
  @IsObject()
  @ValidateNested()
  @Type(() => SquadTacticalPlanDto)
  plan_a!: SquadTacticalPlanDto;

  @IsDefined()
  @IsObject()
  @ValidateNested()
  @Type(() => SquadTacticalPlanDto)
  plan_b!: SquadTacticalPlanDto;

  @IsDefined()
  @IsObject()
  @ValidateNested()
  @Type(() => SquadTacticalPlanDto)
  plan_c!: SquadTacticalPlanDto;
}

export class UpdateClubTacticsRequestDto {
  @IsInt()
  @Min(0)
  expectedVersion!: number;

  @IsIn(PES6_GAME_PLAN_IDS)
  activePlanId!: Pes6GamePlanId;

  @IsDefined()
  @IsArray()
  @ArrayMinSize(SQUAD_STARTERS_COUNT)
  @ArrayMaxSize(SQUAD_STARTERS_COUNT)
  @IsString({ each: true })
  @IsNotEmpty({ each: true })
  @MaxLength(64, { each: true })
  starterPlayerIds!: string[];

  @IsDefined()
  @IsObject()
  @ValidateNested()
  @Type(() => SquadSetPiecesDto)
  setPieces!: SquadSetPiecesDto;

  @IsDefined()
  @IsArray()
  @ArrayMinSize(PES6_QUICK_STRATEGY_SLOTS_COUNT)
  @ArrayMaxSize(PES6_QUICK_STRATEGY_SLOTS_COUNT)
  @IsInt({ each: true })
  @Min(PES6_QUICK_STRATEGY_MIN, { each: true })
  @Max(PES6_QUICK_STRATEGY_MAX, { each: true })
  quickStrategies!: [number, number, number, number];

  @IsInt()
  @Min(0)
  @Max(SQUAD_STARTERS_COUNT - 1)
  cbOverlapStarterIndex!: number;

  @IsBoolean()
  strategyAuto!: boolean;

  @IsDefined()
  @IsObject()
  @ValidateNested()
  @Type(() => SquadGamePlansMapDto)
  plans!: SquadGamePlansMapDto;
}

export class SwitchActiveGamePlanRequestDto {
  @IsIn(PES6_GAME_PLAN_IDS)
  activePlanId!: Pes6GamePlanId;

  @IsInt()
  @Min(1)
  expectedVersion!: number;
}

export class UpdatePlayerShirtNumberRequestDto {
  @IsInt()
  @Min(SQUAD_SHIRT_MIN)
  @Max(SQUAD_SHIRT_MAX)
  shirtNumber!: number;
}

export class UpdatePlayerTransferListingRequestDto {
  @IsIn(SQUAD_TRANSFER_LISTINGS)
  transferListing!: SquadTransferListing;
}
