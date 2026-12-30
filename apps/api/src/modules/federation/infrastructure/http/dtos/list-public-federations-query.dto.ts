import {
  FEDERATION_CATALOG_SORT_OPTIONS,
  FEDERATION_CATALOG_STATUS_FILTERS,
  MAX_PUBLIC_FEDERATIONS_PAGE_SIZE,
  type FederationCatalogSortOption,
  type FederationCatalogStatusFilter,
} from '@repo/contracts';
import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

function parseOptionalQueryString({ value }: { value: unknown }): unknown {
  if (typeof value !== 'string') return value;
  const trimmed = value.trim();
  return trimmed.length === 0 ? undefined : trimmed;
}

function parseOptionalQueryBoolean({ value }: { value: unknown }): unknown {
  if (value === undefined || value === null) return undefined;
  if (typeof value === 'boolean') return value;
  if (typeof value === 'string') {
    const normalized = value.trim().toLowerCase();
    if (normalized === '') return undefined;
    if (normalized === 'true' || normalized === '1') return true;
    if (normalized === 'false' || normalized === '0') return false;
  }
  return value;
}

function parseOptionalQueryInt({ value }: { value: unknown }): unknown {
  if (value === undefined || value === null) return undefined;
  if (typeof value === 'number') return value;
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (trimmed === '') return undefined;
    if (!/^-?\d+$/.test(trimmed)) return Number.NaN;
    return Number.parseInt(trimmed, 10);
  }
  return value;
}

// Regra: A02-02, A02-10, contratos-de-api — filtros server-side com allowlist e teto de paginação
export class ListPublicFederationsQueryDto {
  @IsOptional()
  @Transform(parseOptionalQueryString)
  @IsString()
  @MaxLength(80)
  search?: string;

  @IsOptional()
  @Transform(parseOptionalQueryString)
  @IsIn(FEDERATION_CATALOG_STATUS_FILTERS)
  status?: FederationCatalogStatusFilter;

  @IsOptional()
  @Transform(parseOptionalQueryString)
  @IsString()
  @MaxLength(60)
  patch?: string;

  @IsOptional()
  @Transform(parseOptionalQueryString)
  @IsString()
  @MaxLength(60)
  format?: string;

  @IsOptional()
  @Transform(parseOptionalQueryBoolean)
  @IsBoolean()
  onlyWithSlots?: boolean;

  @IsOptional()
  @Transform(parseOptionalQueryBoolean)
  @IsBoolean()
  onlyVerified?: boolean;

  @IsOptional()
  @Transform(parseOptionalQueryString)
  @IsIn(FEDERATION_CATALOG_SORT_OPTIONS)
  sortBy?: FederationCatalogSortOption;

  @IsOptional()
  @Transform(parseOptionalQueryInt)
  @IsInt()
  @Min(1)
  @Max(1000)
  page?: number;

  @IsOptional()
  @Transform(parseOptionalQueryInt)
  @IsInt()
  @Min(1)
  @Max(MAX_PUBLIC_FEDERATIONS_PAGE_SIZE)
  limit?: number;
}
