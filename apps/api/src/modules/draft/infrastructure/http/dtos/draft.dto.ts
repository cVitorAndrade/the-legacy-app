import {
  CONTRACT_OPENING_BID_MODES,
  MAX_CLUBS,
  MAX_MONETARY_ENTRY_AMOUNT_NUMBER,
  MAX_OPENING_AUCTION_ANTI_SNIPING_SEC,
  MAX_OPENING_AUCTION_LOT_TIMER_SECONDS,
  MAX_OVR,
  MIN_OPENING_AUCTION_LOT_TIMER_SECONDS,
  MIN_OVR,
  type ContractOpeningBidMode,
} from '@repo/contracts';
import {
  DRAFT_MAX_SHORTLIST_LENGTH,
  MAX_DRAFT_SEED_LENGTH,
  MAX_OPENING_BID_OVR_PERCENT,
  MIN_OPENING_BID_OVR_PERCENT,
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
  ValidateNested,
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

export class LobbyOvrReferenceValueTierDto {
  @IsOptional()
  @IsString()
  @MaxLength(64)
  id?: string;

  @IsInt()
  @Min(MIN_OVR)
  @Max(MAX_OVR)
  minOverall!: number;

  @IsInt()
  @Min(MIN_OVR)
  @Max(MAX_OVR)
  maxOverall!: number;

  @IsInt()
  @Min(1)
  @Max(MAX_MONETARY_ENTRY_AMOUNT_NUMBER)
  referenceValue!: number;
}

export class LobbyClubBudgetAdjustmentDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(64)
  clubId!: string;

  @IsInt()
  @Min(0)
  @Max(MAX_MONETARY_ENTRY_AMOUNT_NUMBER)
  targetBudget!: number;
}

// Regra: DRF-FIN-01 / FIN-VAL-01 (A14-02) — ajustes de viabilidade do leilão no Lobby
export class UpdateLobbyAuctionConfigRequestDto {
  @IsOptional()
  @IsIn(CONTRACT_OPENING_BID_MODES)
  openingBidMode?: ContractOpeningBidMode;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(MAX_MONETARY_ENTRY_AMOUNT_NUMBER)
  fixedOpeningBid?: number;

  @IsOptional()
  @IsInt()
  @Min(MIN_OPENING_BID_OVR_PERCENT)
  @Max(MAX_OPENING_BID_OVR_PERCENT)
  openingBidOvrPercent?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(MAX_MONETARY_ENTRY_AMOUNT_NUMBER)
  minBidIncrement?: number;

  @IsOptional()
  @IsInt()
  @Min(MIN_OPENING_AUCTION_LOT_TIMER_SECONDS)
  @Max(MAX_OPENING_AUCTION_LOT_TIMER_SECONDS)
  auctionLotTimerSeconds?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(MAX_OPENING_AUCTION_ANTI_SNIPING_SEC)
  auctionAntiSnipingWindowSec?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(MAX_OPENING_AUCTION_ANTI_SNIPING_SEC)
  auctionAntiSnipingExtensionSec?: number;

  @IsOptional()
  @IsBoolean()
  ovrReferenceValueEnabled?: boolean;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(MAX_OVR)
  @ValidateNested({ each: true })
  @Type(() => LobbyOvrReferenceValueTierDto)
  ovrReferenceValueTiers?: LobbyOvrReferenceValueTierDto[];

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(MAX_CLUBS)
  @ValidateNested({ each: true })
  @Type(() => LobbyClubBudgetAdjustmentDto)
  clubBudgetAdjustments?: LobbyClubBudgetAdjustmentDto[];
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
  @Max(MAX_MONETARY_ENTRY_AMOUNT_NUMBER)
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
  @Max(MAX_MONETARY_ENTRY_AMOUNT_NUMBER)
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
  @Max(MAX_MONETARY_ENTRY_AMOUNT_NUMBER)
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
  // Regra: DRF-CFG-01 (A14-05) — tag opcional combinada ao serverNonce CSPRNG (nunca seed livre)
  @IsOptional()
  @IsString()
  @MaxLength(MAX_DRAFT_SEED_LENGTH)
  seedTag?: string;

  /** Mantido apenas por compatibilidade transitória (tratado estritamente como seedTag opcional). */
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
