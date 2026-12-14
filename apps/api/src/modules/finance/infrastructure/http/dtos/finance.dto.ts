import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import {
  ALLOWED_ADMIN_ADJUSTMENT_CATEGORIES,
  type AllowedAdminAdjustmentCategory,
  LEDGER_CATEGORY_GROUPS,
  type LedgerCategoryGroup,
  LEDGER_DIRECTIONS,
  type LedgerDirection,
  MAX_CAUSE_REF_LENGTH,
  MAX_COUNTERPARTY_LABEL_LENGTH,
  MAX_IDEMPOTENCY_KEY_LENGTH,
  MAX_LEDGER_DESCRIPTION_LENGTH,
  MAX_LEDGER_PAGE_LIMIT,
  MAX_LEDGER_SEARCH_LENGTH,
  MAX_ROUND_NUMBER,
  MIN_IDEMPOTENCY_KEY_LENGTH,
  MIN_LEDGER_DESCRIPTION_LENGTH,
  MIN_LEDGER_PAGE_LIMIT,
  MIN_POSITIVE_LEDGER_AMOUNT,
  MIN_ROUND_NUMBER,
} from 'src/modules/finance/domain/enums/finance.enum';

export class GetFederationFinancesOverviewQueryDto {
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(80)
  seasonId?: string;
}

export class GetClubFinanceLedgerQueryDto {
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(80)
  seasonId?: string;

  @IsOptional()
  @IsIn(LEDGER_DIRECTIONS)
  direction?: LedgerDirection;

  @IsOptional()
  @IsIn(LEDGER_CATEGORY_GROUPS)
  group?: LedgerCategoryGroup;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(MAX_ROUND_NUMBER)
  roundNumber?: number;

  @IsOptional()
  @IsString()
  @MaxLength(MAX_LEDGER_SEARCH_LENGTH)
  search?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(MIN_LEDGER_PAGE_LIMIT)
  @Max(MAX_LEDGER_PAGE_LIMIT)
  limit?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  cursorSequence?: number;
}

export class PostAdminAdjustmentRequestDto {
  @IsIn(LEDGER_DIRECTIONS)
  direction!: LedgerDirection;

  @IsIn(ALLOWED_ADMIN_ADJUSTMENT_CATEGORIES)
  category!: AllowedAdminAdjustmentCategory;

  @IsInt()
  @Min(MIN_POSITIVE_LEDGER_AMOUNT)
  @Max(Number.MAX_SAFE_INTEGER)
  amount!: number;

  @IsString()
  @MinLength(MIN_LEDGER_DESCRIPTION_LENGTH)
  @MaxLength(MAX_LEDGER_DESCRIPTION_LENGTH)
  description!: string;

  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(MAX_CAUSE_REF_LENGTH)
  causeRef?: string;

  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(MAX_COUNTERPARTY_LABEL_LENGTH)
  counterpartyLabel?: string;

  @IsOptional()
  @IsString()
  @MinLength(MIN_IDEMPOTENCY_KEY_LENGTH)
  @MaxLength(MAX_IDEMPOTENCY_KEY_LENGTH)
  idempotencyKey?: string;
}

export class ReverseLedgerEntryRequestDto {
  @IsString()
  @MinLength(MIN_LEDGER_DESCRIPTION_LENGTH)
  @MaxLength(MAX_LEDGER_DESCRIPTION_LENGTH)
  reason!: string;

  @IsOptional()
  @IsString()
  @MinLength(MIN_IDEMPOTENCY_KEY_LENGTH)
  @MaxLength(MAX_IDEMPOTENCY_KEY_LENGTH)
  idempotencyKey?: string;
}

export class BillPayrollRoundRequestDto {
  @IsInt()
  @Min(MIN_ROUND_NUMBER)
  @Max(MAX_ROUND_NUMBER)
  roundNumber!: number;

  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(80)
  clubId?: string;

  @IsOptional()
  @IsString()
  @MinLength(MIN_IDEMPOTENCY_KEY_LENGTH)
  @MaxLength(MAX_IDEMPOTENCY_KEY_LENGTH)
  idempotencyKey?: string;
}

export class ReconcileClubAccountRequestDto {
  @IsOptional()
  @IsBoolean()
  repair?: boolean;
}
