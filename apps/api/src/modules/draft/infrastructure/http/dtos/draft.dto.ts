import {
  DRAFT_MAX_SHORTLIST_LENGTH,
  MAX_DRAFT_SEED_LENGTH,
} from '@repo/draft-core';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import {
  DRAFT_MAX_EVENTS_LIMIT,
  DRAFT_MAX_HANDSHAKE_ID_LENGTH,
  DRAFT_MAX_IDEMPOTENCY_KEY_LENGTH,
  DRAFT_MAX_SEQUENCE_INT4,
  DRAFT_MIN_IDEMPOTENCY_KEY_LENGTH,
  DRAFT_MODES,
} from 'src/modules/draft/domain/enums/draft.enum';
import type { DraftSessionMode } from 'src/modules/draft/domain/enums/draft.enum';

export class GetDraftRoomQueryDto {
  @IsOptional()
  @IsString()
  @MaxLength(DRAFT_MAX_HANDSHAKE_ID_LENGTH)
  seasonId?: string;
}

export class ListDraftEventsQueryDto {
  @IsOptional()
  @IsString()
  @MaxLength(DRAFT_MAX_HANDSHAKE_ID_LENGTH)
  seasonId?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(DRAFT_MAX_SEQUENCE_INT4)
  afterSequence?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(DRAFT_MAX_EVENTS_LIMIT)
  limit?: number;
}

export class ChangeLobbyDraftModeRequestDto {
  @IsIn(DRAFT_MODES)
  mode!: DraftSessionMode;
}

export class StartDraftRoomRequestDto {
  @IsOptional()
  @IsBoolean()
  allowVacantClubs?: boolean;
}

export class DryRunDraftActionRequestDto {
  @IsIn(['pick', 'bid'])
  kind!: 'pick' | 'bid';

  @IsOptional()
  @IsString()
  @MaxLength(64)
  clubId?: string;

  @IsOptional()
  @IsString()
  @MaxLength(64)
  playerId?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  amount?: number;
}

export class SubmitDraftPickRequestDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(64)
  playerId!: string;

  @IsOptional()
  @IsString()
  @MaxLength(64)
  clubId?: string;

  @IsOptional()
  @IsString()
  @MinLength(DRAFT_MIN_IDEMPOTENCY_KEY_LENGTH)
  @MaxLength(DRAFT_MAX_IDEMPOTENCY_KEY_LENGTH)
  idempotencyKey?: string;
}

export class NominateOpeningAuctionRequestDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(64)
  playerId!: string;

  @IsOptional()
  @IsString()
  @MaxLength(64)
  clubId?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  openingBidOverride?: number;

  @IsOptional()
  @IsString()
  @MinLength(DRAFT_MIN_IDEMPOTENCY_KEY_LENGTH)
  @MaxLength(DRAFT_MAX_IDEMPOTENCY_KEY_LENGTH)
  idempotencyKey?: string;
}

export class PlaceOpeningAuctionBidRequestDto {
  @IsInt()
  @Min(1)
  amount!: number;

  @IsOptional()
  @IsString()
  @MaxLength(64)
  clubId?: string;

  @IsOptional()
  @IsString()
  @MinLength(DRAFT_MIN_IDEMPOTENCY_KEY_LENGTH)
  @MaxLength(DRAFT_MAX_IDEMPOTENCY_KEY_LENGTH)
  idempotencyKey?: string;
}

export class SettleAuctionLotRequestDto {
  @IsOptional()
  @IsString()
  @MaxLength(64)
  expectedLotId?: string;
}

export class ResolveDraftTimeoutRequestDto {
  @IsOptional()
  @IsBoolean()
  forceAutoPick?: boolean;

  @IsOptional()
  @IsInt()
  @Min(0)
  expectedSlotIndex?: number;

  @IsOptional()
  @IsString()
  @MaxLength(64)
  expectedLotId?: string;
}

export class RerollBalancedDraftRequestDto {
  @IsOptional()
  @IsString()
  @MaxLength(MAX_DRAFT_SEED_LENGTH)
  customSeed?: string;
}

export class UpdateDraftShortlistRequestDto {
  @IsOptional()
  @IsString()
  @MaxLength(64)
  clubId?: string;

  @IsArray()
  @ArrayMaxSize(DRAFT_MAX_SHORTLIST_LENGTH)
  @IsString({ each: true })
  @IsNotEmpty({ each: true })
  @MaxLength(64, { each: true })
  playerIds!: string[];
}
