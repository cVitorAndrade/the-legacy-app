import {
  OptionFileSnapshot as PrismaOptionFileSnapshot,
  Prisma,
} from '@repo/database';
import { OptionFileSnapshot } from 'src/modules/option-file/domain/entities/option-file-snapshot.entity';
import { OptParseError } from 'src/modules/option-file/domain/errors/opt-parse.error';
import {
  OPT_PLATFORMS,
  OptContainerMeta,
  OptParseWarning,
  OptPlatform,
  OptionFileCatalogProjection,
  ParsedOptClub,
  ParsedOptFormation,
  ParsedOptPlayer,
  ParsedOptSquad,
} from 'src/modules/option-file/domain/types/opt-snapshot.types';

const VALID_PLATFORMS = new Set<string>(OPT_PLATFORMS);

export interface PrismaOptionFileCatalogRow {
  id: string;
  sha256: string;
  name: string;
  fileName: string;
  platform: string;
  projectionVersion: number;
  isOfficialTemplate: boolean;
  isDefaultTemplate: boolean;
  clubsCount: number;
  playersCount: number;
  clubsJson: Prisma.JsonValue;
  playersJson: Prisma.JsonValue;
  warningsJson: Prisma.JsonValue;
  uploadedByUserId: string | null;
  createdAt: Date;
  updatedAt: Date;
}

function toNullableJson(
  value: OptContainerMeta | null,
): Prisma.InputJsonValue | typeof Prisma.DbNull {
  if (value === null) {
    return Prisma.DbNull;
  }
  return value as unknown as Prisma.InputJsonValue;
}

function parseContainerMeta(
  raw: Prisma.JsonValue | null,
): OptContainerMeta | null {
  if (raw === null) {
    return null;
  }
  if (typeof raw !== 'object' || Array.isArray(raw)) {
    throw new OptParseError(
      'Metadados de container OPT corrompidos no banco de dados.',
      {
        code: 'OPT_SNAPSHOT_INVALID',
        field: 'containerMeta',
      },
    );
  }
  return raw as unknown as OptContainerMeta;
}

function parseJsonArray<T>(raw: Prisma.JsonValue, field: string): T[] {
  if (!Array.isArray(raw)) {
    throw new OptParseError(
      `Campo "${field}" do OptionFileSnapshot está corrompido no banco.`,
      {
        code: 'OPT_SNAPSHOT_INVALID',
        field,
      },
    );
  }
  return raw as unknown as T[];
}

function assertPlatform(rawPlatform: string): OptPlatform {
  if (!VALID_PLATFORMS.has(rawPlatform)) {
    throw new OptParseError(
      `Plataforma OPT corrompida no banco: "${rawPlatform}".`,
      {
        code: 'OPT_SNAPSHOT_INVALID',
        field: 'platform',
      },
    );
  }
  return rawPlatform as OptPlatform;
}

export class PrismaOptionFileSnapshotMapper {
  static toPersistence(
    snapshot: OptionFileSnapshot,
  ): Prisma.OptionFileSnapshotUncheckedCreateInput {
    return {
      id: snapshot.id,
      sha256: snapshot.sha256,
      name: snapshot.name,
      fileName: snapshot.fileName,
      platform: snapshot.platform,
      storageKey: snapshot.storageKey,
      containerMeta: toNullableJson(snapshot.containerMeta),
      projectionVersion: snapshot.projectionVersion,
      isOfficialTemplate: snapshot.isOfficialTemplate,
      isDefaultTemplate: snapshot.isDefaultTemplate,
      clubsCount: snapshot.clubsCount,
      playersCount: snapshot.playersCount,
      clubsJson: snapshot.clubs as unknown as Prisma.InputJsonValue,
      playersJson: snapshot.players as unknown as Prisma.InputJsonValue,
      squadsJson: snapshot.squads as unknown as Prisma.InputJsonValue,
      formationsJson:
        snapshot.formations.length > 0
          ? (snapshot.formations as unknown as Prisma.InputJsonValue)
          : Prisma.DbNull,
      warningsJson: snapshot.warnings as unknown as Prisma.InputJsonValue,
      uploadedByUserId: snapshot.uploadedByUserId,
      createdAt: snapshot.createdAt,
      updatedAt: snapshot.updatedAt,
    };
  }

  static toDomain(raw: PrismaOptionFileSnapshot): OptionFileSnapshot {
    const platform = assertPlatform(raw.platform);

    return new OptionFileSnapshot(
      {
        sha256: raw.sha256,
        name: raw.name,
        fileName: raw.fileName,
        platform,
        storageKey: raw.storageKey,
        containerMeta: parseContainerMeta(raw.containerMeta),
        projectionVersion: raw.projectionVersion ?? 1,
        isOfficialTemplate: raw.isOfficialTemplate,
        isDefaultTemplate: raw.isDefaultTemplate,
        clubsCount: raw.clubsCount,
        playersCount: raw.playersCount,
        clubs: parseJsonArray<ParsedOptClub>(raw.clubsJson, 'clubsJson'),
        players: parseJsonArray<ParsedOptPlayer>(
          raw.playersJson,
          'playersJson',
        ),
        squads: parseJsonArray<ParsedOptSquad>(raw.squadsJson, 'squadsJson'),
        formations:
          raw.formationsJson === null
            ? []
            : parseJsonArray<ParsedOptFormation>(
                raw.formationsJson,
                'formationsJson',
              ),
        warnings: parseJsonArray<OptParseWarning>(
          raw.warningsJson,
          'warningsJson',
        ),
        uploadedByUserId: raw.uploadedByUserId,
        createdAt: raw.createdAt,
        updatedAt: raw.updatedAt,
      },
      raw.id,
    );
  }

  static toCatalogProjection(
    raw: PrismaOptionFileCatalogRow,
  ): OptionFileCatalogProjection {
    const platform = assertPlatform(raw.platform);

    return {
      id: raw.id,
      sha256: raw.sha256,
      name: raw.name,
      fileName: raw.fileName,
      platform,
      projectionVersion: raw.projectionVersion ?? 1,
      isOfficialTemplate: raw.isOfficialTemplate,
      isDefaultTemplate: raw.isDefaultTemplate,
      clubsCount: raw.clubsCount,
      playersCount: raw.playersCount,
      clubs: parseJsonArray<ParsedOptClub>(raw.clubsJson, 'clubsJson'),
      players: parseJsonArray<ParsedOptPlayer>(raw.playersJson, 'playersJson'),
      warnings: parseJsonArray<OptParseWarning>(
        raw.warningsJson,
        'warningsJson',
      ),
      uploadedByUserId: raw.uploadedByUserId,
      createdAt: raw.createdAt,
      updatedAt: raw.updatedAt,
    };
  }
}
