import {
  CONTRACT_DRAFT_CLUB_ORDER_MODES,
  CONTRACT_DRAFT_DIVISION_PRIORITIES,
  CONTRACT_DRAFT_EXECUTION_TIMINGS,
  CONTRACT_DRAFT_MODES,
  CONTRACT_DRAFT_TIMEOUT_POLICIES,
  CONTRACT_OPENING_BID_MODES,
  MAX_CLUBS,
  MAX_DRAFT_OVR_SPREAD_TENTHS,
  MAX_DRAFT_PICK_TIMER_SECONDS,
  MAX_DRAFT_POST_DEPLOY_REROLLS,
  MAX_DRAFT_SEED_LENGTH,
  MAX_MONETARY_ENTRY_AMOUNT_NUMBER,
  MAX_OPENING_AUCTION_ANTI_SNIPING_SEC,
  MAX_OPENING_AUCTION_LOT_TIMER_SECONDS,
  MAX_OPENING_BID_OVR_PERCENT,
  MAX_SQUAD_SIZE,
  MIN_DRAFT_OVR_SPREAD_TENTHS,
  MIN_DRAFT_PICK_TIMER_SECONDS,
  MIN_DRAFT_POST_DEPLOY_REROLLS,
  MIN_OPENING_AUCTION_ANTI_SNIPING_SEC,
  MIN_OPENING_AUCTION_LOT_TIMER_SECONDS,
  MIN_OPENING_BID_OVR_PERCENT,
  SURPLUS_POLICIES,
  type ContractDraftClubOrderMode,
  type ContractDraftDivisionPriority,
  type ContractDraftExecutionTiming,
  type ContractDraftMode,
  type ContractDraftTimeoutPolicy,
  type ContractOpeningBidMode,
  type SurplusPolicy,
} from '@repo/contracts';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsObject,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import {
  IsOptionalNonNull,
  IsTrimmedNotEmpty,
  IsUniqueStringArray,
  MinWhen,
  SatisfiesConstraint,
} from './deploy-validation.decorators';

export class DeployRosterSnapshotClubDto {
  @IsTrimmedNotEmpty()
  clubId!: string;

  @IsArray()
  @ArrayMaxSize(MAX_SQUAD_SIZE)
  @IsString({ each: true })
  @IsUniqueStringArray()
  playerIds!: string[];
}

export class DeployRosterSnapshotDto {
  @IsArray()
  @ArrayMaxSize(MAX_CLUBS)
  @ValidateNested({ each: true })
  @Type(() => DeployRosterSnapshotClubDto)
  @SatisfiesConstraint<DeployRosterSnapshotDto>(
    'uniqueRosterSnapshotClubIds',
    (value) => {
      if (!Array.isArray(value)) {
        return false;
      }
      const seen = new Set<string>();
      for (const item of value) {
        if (typeof item !== 'object' || item === null) {
          return false;
        }
        const clubId = (item as { clubId?: unknown }).clubId;
        if (typeof clubId !== 'string' || clubId.trim().length === 0) {
          return false;
        }
        const normalized = clubId.trim();
        if (seen.has(normalized)) {
          return false;
        }
        seen.add(normalized);
      }
      return true;
    },
    'rosterSnapshot.clubs não pode conter clubId duplicado ou inválido.',
  )
  clubs!: DeployRosterSnapshotClubDto[];
}

/**
 * Regra: DRF-CFG-01, DRF-TMO-01, DRF-FIN-01 (A11-03)
 * Contrato estrito do Passo 05 (sem rawConfig opaco, sem skip_turn/pauseTimerOutsideHours/allowPickTrading).
 */
export class DeployDraftDto {
  @IsTrimmedNotEmpty()
  @MaxLength(24)
  engineVersion!: string;

  @IsOptionalNonNull()
  @IsInt()
  @Min(1)
  @Max(100)
  configVersion?: number;

  @IsIn(CONTRACT_DRAFT_MODES)
  @SatisfiesConstraint<DeployDraftDto>(
    'validOpeningAuctionDraftParams',
    (value, obj) => {
      if (value !== 'opening_auction') {
        return true;
      }
      if (obj.openingBidMode === 'fixed') {
        return (
          typeof obj.fixedOpeningBid === 'number' &&
          Number.isSafeInteger(obj.fixedOpeningBid) &&
          obj.fixedOpeningBid >= 1
        );
      }
      if (obj.openingBidMode === 'ovr_reference_pct') {
        return (
          typeof obj.openingBidOvrPercent === 'number' &&
          Number.isInteger(obj.openingBidOvrPercent) &&
          obj.openingBidOvrPercent >= MIN_OPENING_BID_OVR_PERCENT &&
          obj.openingBidOvrPercent <= MAX_OPENING_BID_OVR_PERCENT
        );
      }
      return false;
    },
    'Parâmetros de opening_auction inválidos: informe openingBidMode ("fixed" com fixedOpeningBid >= 1 ou "ovr_reference_pct" com openingBidOvrPercent 10..100).',
  )
  draftMode!: ContractDraftMode;

  @IsIn(CONTRACT_DRAFT_EXECUTION_TIMINGS)
  @SatisfiesConstraint<DeployDraftDto>(
    'validExecutionTimingForDraftMode',
    (value, obj) => {
      if (value === 'pre_deploy') {
        return obj.draftMode === 'balanced_auto';
      }
      return true;
    },
    'Modos interativos de draft ("snake", "position_snake", "opening_auction") exigem executionTiming = "post_deploy".',
  )
  executionTiming!: ContractDraftExecutionTiming;

  @IsTrimmedNotEmpty()
  @MaxLength(MAX_DRAFT_SEED_LENGTH)
  seed!: string;

  @IsBoolean()
  isDrawLocked!: boolean;

  @IsBoolean()
  allowPostDeployReroll!: boolean;

  @IsInt()
  @Min(MIN_DRAFT_POST_DEPLOY_REROLLS)
  @Max(MAX_DRAFT_POST_DEPLOY_REROLLS)
  @MinWhen<DeployDraftDto>(1, (o) => o.allowPostDeployReroll)
  maxPostDeployRerolls!: number;

  @IsBoolean()
  balanceOvrEnabled!: boolean;

  @IsInt()
  @Min(MIN_DRAFT_OVR_SPREAD_TENTHS)
  @Max(MAX_DRAFT_OVR_SPREAD_TENTHS)
  maxOvrSpreadTenths!: number;

  @IsIn(CONTRACT_DRAFT_CLUB_ORDER_MODES)
  clubOrderMode!: ContractDraftClubOrderMode;

  @IsIn(CONTRACT_DRAFT_DIVISION_PRIORITIES)
  divisionPriority!: ContractDraftDivisionPriority;

  @IsArray()
  @ArrayMaxSize(MAX_CLUBS)
  @IsString({ each: true })
  @IsUniqueStringArray()
  manualClubOrder!: string[];

  @IsIn(SURPLUS_POLICIES)
  surplusPolicy!: SurplusPolicy;

  @IsInt()
  @Min(MIN_DRAFT_PICK_TIMER_SECONDS)
  @Max(MAX_DRAFT_PICK_TIMER_SECONDS)
  pickTimerSeconds!: number;

  @IsIn(CONTRACT_DRAFT_TIMEOUT_POLICIES)
  timeoutPolicy!: ContractDraftTimeoutPolicy;

  // Parâmetros do Leilão de Abertura (piso >= 1 — FIN-LED-03 / A14)
  @IsOptionalNonNull()
  @IsIn(CONTRACT_OPENING_BID_MODES)
  openingBidMode?: ContractOpeningBidMode;

  @IsOptionalNonNull()
  @IsInt()
  @Min(1)
  @Max(MAX_MONETARY_ENTRY_AMOUNT_NUMBER)
  fixedOpeningBid?: number;

  @IsOptionalNonNull()
  @IsInt()
  @Min(MIN_OPENING_BID_OVR_PERCENT)
  @Max(MAX_OPENING_BID_OVR_PERCENT)
  openingBidOvrPercent?: number;

  @IsOptionalNonNull()
  @IsInt()
  @Min(1)
  @Max(MAX_MONETARY_ENTRY_AMOUNT_NUMBER)
  minBidIncrement?: number;

  @IsOptionalNonNull()
  @IsInt()
  @Min(MIN_OPENING_AUCTION_LOT_TIMER_SECONDS)
  @Max(MAX_OPENING_AUCTION_LOT_TIMER_SECONDS)
  auctionLotTimerSeconds?: number;

  @IsOptionalNonNull()
  @IsInt()
  @Min(MIN_OPENING_AUCTION_ANTI_SNIPING_SEC)
  @Max(MAX_OPENING_AUCTION_ANTI_SNIPING_SEC)
  auctionAntiSnipingWindowSec?: number;

  @IsOptionalNonNull()
  @IsInt()
  @Min(MIN_OPENING_AUCTION_ANTI_SNIPING_SEC)
  @Max(MAX_OPENING_AUCTION_ANTI_SNIPING_SEC)
  auctionAntiSnipingExtensionSec?: number;

  @IsOptional()
  @IsObject()
  @ValidateNested()
  @Type(() => DeployRosterSnapshotDto)
  rosterSnapshot?: DeployRosterSnapshotDto | null;
}
