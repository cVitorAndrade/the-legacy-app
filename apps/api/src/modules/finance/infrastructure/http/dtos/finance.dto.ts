import { Transform, type TransformFnParams } from 'class-transformer';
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
  Validate,
  ValidatorConstraint,
  type ValidationArguments,
  type ValidatorConstraintInterface,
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
  MAX_LEDGER_ENTRY_AMOUNT_NUMBER,
  MAX_LEDGER_PAGE_LIMIT,
  MAX_LEDGER_SEARCH_LENGTH,
  MAX_ROUND_NUMBER,
  MIN_IDEMPOTENCY_KEY_LENGTH,
  MIN_LEDGER_DESCRIPTION_LENGTH,
  MIN_LEDGER_PAGE_LIMIT,
  MIN_POSITIVE_LEDGER_AMOUNT,
  MIN_ROUND_NUMBER,
  isAllowedAdminAdjustmentDirection,
} from 'src/modules/finance/domain/enums/finance.enum';

function trimStringValue({ value }: TransformFnParams): unknown {
  return typeof value === 'string' ? value.trim() : value;
}

function trimOptionalStringValue({ value }: TransformFnParams): unknown {
  if (value === null || value === undefined) return undefined;
  if (typeof value !== 'string') return value;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

/**
 * Regra: A15-08 — normaliza strings vazias (`""` ou só espaços) para `undefined`
 * antes de converter para número, evitando coerção silenciosa `?roundNumber=` → `0`.
 */
function parseOptionalQueryNumber({ value }: TransformFnParams): unknown {
  if (value === null || value === undefined) return undefined;
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (trimmed.length === 0) return undefined;
    return Number(trimmed);
  }
  return value;
}

@ValidatorConstraint({
  name: 'allowedAdminAdjustmentDirection',
  async: false,
})
class AllowedAdminAdjustmentDirectionConstraint
  implements ValidatorConstraintInterface
{
  validate(value: unknown, args: ValidationArguments): boolean {
    const dto = args.object as Partial<PostAdminAdjustmentRequestDto>;
    if (
      typeof value !== 'string' ||
      !(LEDGER_DIRECTIONS as readonly string[]).includes(value) ||
      typeof dto.category !== 'string' ||
      !(ALLOWED_ADMIN_ADJUSTMENT_CATEGORIES as readonly string[]).includes(
        dto.category,
      )
    ) {
      // Deixa @IsIn reportar o erro específico de enum inválido
      return true;
    }

    return isAllowedAdminAdjustmentDirection(
      dto.category,
      value as LedgerDirection,
    );
  }

  defaultMessage(args: ValidationArguments): string {
    const dto = args.object as Partial<PostAdminAdjustmentRequestDto>;
    return `A direção "${String(dto.direction ?? '')}" não é permitida para a categoria "${String(dto.category ?? '')}".`;
  }
}

export class GetFederationFinancesOverviewQueryDto {
  @IsOptional()
  @Transform(trimOptionalStringValue)
  @IsString()
  @MinLength(1)
  @MaxLength(80)
  seasonId?: string;
}

export class ExportClubFinanceLedgerCsvQueryDto {
  @IsOptional()
  @Transform(trimOptionalStringValue)
  @IsString()
  @MinLength(1)
  @MaxLength(80)
  seasonId?: string;

  @IsOptional()
  @Transform(trimOptionalStringValue)
  @IsIn(LEDGER_DIRECTIONS)
  direction?: LedgerDirection;

  @IsOptional()
  @Transform(trimOptionalStringValue)
  @IsIn(LEDGER_CATEGORY_GROUPS)
  group?: LedgerCategoryGroup;

  @IsOptional()
  @Transform(parseOptionalQueryNumber)
  @IsInt()
  @Min(0)
  @Max(MAX_ROUND_NUMBER)
  roundNumber?: number;

  @IsOptional()
  @Transform(trimOptionalStringValue)
  @IsString()
  @MaxLength(MAX_LEDGER_SEARCH_LENGTH)
  search?: string;
}

export class GetClubFinanceLedgerQueryDto extends ExportClubFinanceLedgerCsvQueryDto {
  @IsOptional()
  @Transform(parseOptionalQueryNumber)
  @IsInt()
  @Min(MIN_LEDGER_PAGE_LIMIT)
  @Max(MAX_LEDGER_PAGE_LIMIT)
  limit?: number;

  @IsOptional()
  @Transform(parseOptionalQueryNumber)
  @IsInt()
  @Min(1)
  cursorSequence?: number;
}

export class PostAdminAdjustmentRequestDto {
  @Transform(trimStringValue)
  @IsIn(LEDGER_DIRECTIONS)
  @Validate(AllowedAdminAdjustmentDirectionConstraint)
  direction!: LedgerDirection;

  @Transform(trimStringValue)
  @IsIn(ALLOWED_ADMIN_ADJUSTMENT_CATEGORIES)
  category!: AllowedAdminAdjustmentCategory;

  @IsInt()
  @Min(MIN_POSITIVE_LEDGER_AMOUNT)
  @Max(MAX_LEDGER_ENTRY_AMOUNT_NUMBER)
  amount!: number;

  @Transform(trimStringValue)
  @IsString()
  @MinLength(MIN_LEDGER_DESCRIPTION_LENGTH)
  @MaxLength(MAX_LEDGER_DESCRIPTION_LENGTH)
  description!: string;

  @IsOptional()
  @Transform(trimOptionalStringValue)
  @IsString()
  @MinLength(1)
  @MaxLength(MAX_CAUSE_REF_LENGTH)
  causeRef?: string;

  @IsOptional()
  @Transform(trimOptionalStringValue)
  @IsString()
  @MinLength(1)
  @MaxLength(MAX_COUNTERPARTY_LABEL_LENGTH)
  counterpartyLabel?: string;

  @IsOptional()
  @Transform(trimOptionalStringValue)
  @IsString()
  @MinLength(MIN_IDEMPOTENCY_KEY_LENGTH)
  @MaxLength(MAX_IDEMPOTENCY_KEY_LENGTH)
  idempotencyKey?: string;
}

export class ReverseLedgerEntryRequestDto {
  @Transform(trimStringValue)
  @IsString()
  @MinLength(MIN_LEDGER_DESCRIPTION_LENGTH)
  @MaxLength(MAX_LEDGER_DESCRIPTION_LENGTH)
  reason!: string;

  @IsOptional()
  @Transform(trimOptionalStringValue)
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
  @Transform(trimOptionalStringValue)
  @IsString()
  @MinLength(1)
  @MaxLength(80)
  clubId?: string;

  @IsOptional()
  @Transform(trimOptionalStringValue)
  @IsString()
  @MinLength(1)
  @MaxLength(80)
  divisionCompetitionId?: string;

  @IsOptional()
  @Transform(trimOptionalStringValue)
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
