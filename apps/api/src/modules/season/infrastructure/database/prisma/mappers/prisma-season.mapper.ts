import { Prisma, Season as PrismaSeason } from '@repo/database';
import { Season } from 'src/modules/season/domain/entities/season.entity';
import {
  FEDERATION_LAUNCH_MODES,
  FederationLaunchMode,
  SEASON_STATUSES,
  SeasonStatus,
} from 'src/modules/season/domain/enums/season-status.enum';
import { DomainError } from 'src/shared/domain/errors/domain.error';
import { JsonObject } from 'src/shared/domain/types/json.type';

const VALID_STATUSES = new Set<string>(SEASON_STATUSES);
const VALID_LAUNCH_MODES = new Set<string>(FEDERATION_LAUNCH_MODES);

function toNullableJson(
  value: JsonObject | null,
): Prisma.InputJsonValue | typeof Prisma.DbNull {
  if (value === null) {
    return Prisma.DbNull;
  }
  return value as Prisma.InputJsonValue;
}

function parseRequiredJsonObject(
  raw: Prisma.JsonValue,
  field: string,
): JsonObject {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new DomainError(
      `Campo JSON "${field}" da temporada está corrompido no banco.`,
      { code: 'INVALID_SEASON' },
    );
  }
  return raw as JsonObject;
}

function parseNullableJsonObject(
  raw: Prisma.JsonValue | null,
  field: string,
): JsonObject | null {
  if (raw === null) {
    return null;
  }
  return parseRequiredJsonObject(raw, field);
}

export class PrismaSeasonMapper {
  static toPersistence(season: Season): Prisma.SeasonUncheckedCreateInput {
    return {
      id: season.id,
      federationId: season.federationId,
      number: season.number,
      name: season.name,
      status: season.status,
      launchMode: season.launchMode,
      rulesVersion: season.rulesVersion,
      setupConfig: season.setupConfig as Prisma.InputJsonValue,
      financesConfig: season.financesConfig as Prisma.InputJsonValue,
      operationsConfig: season.operationsConfig as Prisma.InputJsonValue,
      draftConfig: season.draftConfig as Prisma.InputJsonValue,
      manifestSnapshot: toNullableJson(season.manifestSnapshot),
      manifestFingerprint: season.manifestFingerprint,
      createdAt: season.createdAt,
      updatedAt: season.updatedAt,
    };
  }

  static toDomain(raw: PrismaSeason): Season {
    if (!VALID_STATUSES.has(raw.status)) {
      throw new DomainError(
        `Status de temporada corrompido: "${raw.status}".`,
        {
          code: 'INVALID_SEASON',
        },
      );
    }
    if (!VALID_LAUNCH_MODES.has(raw.launchMode)) {
      throw new DomainError(
        `LaunchMode de temporada corrompido: "${raw.launchMode}".`,
        { code: 'INVALID_SEASON' },
      );
    }

    return new Season(
      {
        federationId: raw.federationId,
        number: raw.number,
        name: raw.name,
        status: raw.status as SeasonStatus,
        launchMode: raw.launchMode as FederationLaunchMode,
        rulesVersion: raw.rulesVersion,
        setupConfig: parseRequiredJsonObject(raw.setupConfig, 'setupConfig'),
        financesConfig: parseRequiredJsonObject(
          raw.financesConfig,
          'financesConfig',
        ),
        operationsConfig: parseRequiredJsonObject(
          raw.operationsConfig,
          'operationsConfig',
        ),
        draftConfig: parseRequiredJsonObject(raw.draftConfig, 'draftConfig'),
        manifestSnapshot: parseNullableJsonObject(
          raw.manifestSnapshot,
          'manifestSnapshot',
        ),
        manifestFingerprint: raw.manifestFingerprint,
        createdAt: raw.createdAt,
        updatedAt: raw.updatedAt,
      },
      raw.id,
    );
  }
}
