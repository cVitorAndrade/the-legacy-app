import {
  DISCIPLINE_RANKING_MODES,
  MAX_CLUBS,
  MAX_COMPETITION_DRAW_TAG_LENGTH,
  MAX_RANKING_PAGE_LIMIT,
  MAX_RANKING_POSITION_LENGTH,
  MAX_RANKING_SEARCH_LENGTH,
  MVP_RANKING_MODES,
  QUALIFICATION_ENTRY_STAGES,
  TABLE_SCOPE_FILTERS,
  type ContractTableScopeFilter,
  type DisciplineRankingMode,
  type MvpRankingMode,
  type QualificationEntryStage,
} from '@repo/contracts';
import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';

export class GetStandingsOverviewQueryDto {
  @IsOptional()
  @IsUUID()
  seasonId?: string;

  @IsOptional()
  @IsUUID()
  competitionId?: string;

  @IsOptional()
  @IsIn(TABLE_SCOPE_FILTERS)
  scope?: ContractTableScopeFilter;

  @IsOptional()
  @IsUUID()
  stageId?: string;
}

export class GetCompetitionStandingsQueryDto {
  @IsOptional()
  @IsIn(TABLE_SCOPE_FILTERS)
  scope?: ContractTableScopeFilter;

  @IsOptional()
  @IsUUID()
  stageId?: string;
}

export class GetCompetitionRankingQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(MAX_RANKING_PAGE_LIMIT)
  limit?: number;

  @IsOptional()
  @IsUUID()
  clubId?: string;

  @IsOptional()
  @IsString()
  @MaxLength(MAX_RANKING_POSITION_LENGTH)
  position?: string;

  @IsOptional()
  @IsString()
  @MaxLength(MAX_RANKING_SEARCH_LENGTH)
  search?: string;

  @IsOptional()
  @IsIn(MVP_RANKING_MODES)
  mvpMode?: MvpRankingMode;

  @IsOptional()
  @IsIn(DISCIPLINE_RANKING_MODES)
  disciplineMode?: DisciplineRankingMode;

  @IsOptional()
  @Transform(({ value }: { value: unknown }): unknown => {
    if (value === 'true' || value === true) return true;
    if (value === 'false' || value === false) return false;
    return value;
  })
  @IsBoolean()
  qualifiedOnly?: boolean;
}

export class SetCompetitionParticipantItemDto {
  @IsUUID()
  clubId!: string;

  @IsOptional()
  @IsIn(QUALIFICATION_ENTRY_STAGES)
  entryStage?: QualificationEntryStage;

  @IsOptional()
  @IsUUID()
  qualificationRuleId?: string;
}

export class SetCompetitionParticipantsRequestDto {
  @IsArray()
  @ArrayMaxSize(MAX_CLUBS)
  @ValidateNested({ each: true })
  @Type(() => SetCompetitionParticipantItemDto)
  participants!: SetCompetitionParticipantItemDto[];
}

export class DrawCompetitionParticipantsRequestDto {
  @IsOptional()
  @IsString()
  @MaxLength(MAX_COMPETITION_DRAW_TAG_LENGTH)
  adminTag?: string;
}
