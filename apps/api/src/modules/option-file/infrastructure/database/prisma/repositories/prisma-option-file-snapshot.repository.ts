import { Injectable } from '@nestjs/common';
import { Prisma } from '@repo/database';
import { randomUUID } from 'crypto';
import { OptionFileDefaultTemplateConflictError } from 'src/modules/option-file/application/errors/option-file-default-template-conflict.error';
import { OptionFileSnapshotDuplicateSha256Error } from 'src/modules/option-file/application/errors/option-file-snapshot-duplicate-sha256.error';
import { OptionFileSnapshot } from 'src/modules/option-file/domain/entities/option-file-snapshot.entity';
import {
  OptionFileSnapshotRepository,
  UpdateOptionFileSnapshotProjectionParams,
} from 'src/modules/option-file/domain/repositories/option-file-snapshot.repository';
import { OptionFileCatalogProjection } from 'src/modules/option-file/domain/types/opt-snapshot.types';
import { PrismaService } from 'src/shared/infrastructure/database/prisma/prisma.service';
import { PrismaOptionFileSnapshotMapper } from '../mappers/prisma-option-file-snapshot.mapper';

const CATALOG_PROJECTION_SELECT = {
  id: true,
  sha256: true,
  name: true,
  fileName: true,
  platform: true,
  projectionVersion: true,
  isOfficialTemplate: true,
  isDefaultTemplate: true,
  clubsCount: true,
  playersCount: true,
  clubsJson: true,
  playersJson: true,
  warningsJson: true,
  uploadedByUserId: true,
  createdAt: true,
  updatedAt: true,
} as const;

interface PrismaLikeUniqueError {
  code?: unknown;
  meta?: {
    target?: unknown;
    constraint?: unknown;
  };
  message?: unknown;
}

function isPrismaUniqueViolation(
  error: unknown,
): error is PrismaLikeUniqueError {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    (error as PrismaLikeUniqueError).code === 'P2002'
  );
}

function isSha256UniqueViolation(error: PrismaLikeUniqueError): boolean {
  const target = error.meta?.target;
  if (Array.isArray(target)) {
    return target.some(
      (item) =>
        typeof item === 'string' && item.toLowerCase().includes('sha256'),
    );
  }
  if (typeof target === 'string' && target.toLowerCase().includes('sha256')) {
    return true;
  }
  if (typeof error.message === 'string' && /sha256/i.test(error.message)) {
    return true;
  }
  return false;
}

function isDefaultTemplateUniqueViolation(
  error: PrismaLikeUniqueError,
): boolean {
  const target = error.meta?.target;
  const serializedTarget = Array.isArray(target)
    ? target.map(String).join(',')
    : typeof target === 'string'
      ? target
      : '';
  const message = typeof error.message === 'string' ? error.message : '';
  return (
    /single_default|isDefaultTemplate|\(\(1\)\)/i.test(serializedTarget) ||
    /single_default|isDefaultTemplate|\(\(1\)\)/i.test(message)
  );
}

function buildUserAccessWhere(
  snapshotId: string,
  userId: string,
): Prisma.OptionFileSnapshotWhereInput {
  return {
    id: snapshotId,
    OR: [
      { isOfficialTemplate: true },
      { uploadedByUserId: userId },
      {
        accesses: {
          some: { userId },
        },
      },
      {
        federations: {
          some: {
            members: {
              some: { userId },
            },
          },
        },
      },
    ],
  };
}

@Injectable()
export class PrismaOptionFileSnapshotRepository
  implements OptionFileSnapshotRepository
{
  constructor(private readonly prismaService: PrismaService) {}

  // Regra: OPT-VAL-01, fonte-unica-de-regras §3 (A03-02) — traduz P2002 por constraint específica
  async create(snapshot: OptionFileSnapshot): Promise<void> {
    try {
      await this.prismaService.optionFileSnapshot.create({
        data: PrismaOptionFileSnapshotMapper.toPersistence(snapshot),
      });
    } catch (error) {
      if (isPrismaUniqueViolation(error)) {
        if (isSha256UniqueViolation(error)) {
          throw new OptionFileSnapshotDuplicateSha256Error(snapshot.sha256);
        }
        if (isDefaultTemplateUniqueViolation(error)) {
          throw new OptionFileDefaultTemplateConflictError();
        }
      }
      throw error;
    }
  }

  async findById(id: string): Promise<OptionFileSnapshot | null> {
    const raw = await this.prismaService.optionFileSnapshot.findUnique({
      where: { id },
    });

    if (!raw) {
      return null;
    }

    return PrismaOptionFileSnapshotMapper.toDomain(raw);
  }

  // Regra: PLT-TEN-01, PLT-TEN-02 (A03-01) — autorização aplicada na consulta antes de hidratar JSONBs pesados
  async findByIdForUser(
    id: string,
    userId: string,
  ): Promise<OptionFileSnapshot | null> {
    const raw = await this.prismaService.optionFileSnapshot.findFirst({
      where: buildUserAccessWhere(id, userId),
    });

    if (!raw) {
      return null;
    }

    return PrismaOptionFileSnapshotMapper.toDomain(raw);
  }

  async findBySha256(sha256: string): Promise<OptionFileSnapshot | null> {
    const raw = await this.prismaService.optionFileSnapshot.findUnique({
      where: { sha256: sha256.trim().toLowerCase() },
    });

    if (!raw) {
      return null;
    }

    return PrismaOptionFileSnapshotMapper.toDomain(raw);
  }

  async findDefaultTemplate(): Promise<OptionFileSnapshot | null> {
    const raw = await this.prismaService.optionFileSnapshot.findFirst({
      where: { isDefaultTemplate: true },
      orderBy: { updatedAt: 'desc' },
    });

    if (!raw) {
      return null;
    }

    return PrismaOptionFileSnapshotMapper.toDomain(raw);
  }

  async hasDefaultTemplate(): Promise<boolean> {
    const found = await this.prismaService.optionFileSnapshot.findFirst({
      where: { isDefaultTemplate: true },
      select: { id: true },
    });

    return found !== null;
  }

  // Regra: A03-12 — projeção leve excluindo squadsJson, formationsJson e containerMeta
  async findDefaultTemplateCatalog(): Promise<OptionFileCatalogProjection | null> {
    const raw = await this.prismaService.optionFileSnapshot.findFirst({
      where: { isDefaultTemplate: true },
      orderBy: { updatedAt: 'desc' },
      select: CATALOG_PROJECTION_SELECT,
    });

    if (!raw) {
      return null;
    }

    return PrismaOptionFileSnapshotMapper.toCatalogProjection(raw);
  }

  // Regra: PLT-TEN-01, A03-01, A03-12 — projeção leve + autorização na mesma query
  async findCatalogByIdForUser(
    id: string,
    userId: string,
  ): Promise<OptionFileCatalogProjection | null> {
    const raw = await this.prismaService.optionFileSnapshot.findFirst({
      where: buildUserAccessWhere(id, userId),
      select: CATALOG_PROJECTION_SELECT,
    });

    if (!raw) {
      return null;
    }

    return PrismaOptionFileSnapshotMapper.toCatalogProjection(raw);
  }

  async canUserAccessSnapshot(
    snapshotId: string,
    userId: string,
  ): Promise<boolean> {
    const found = await this.prismaService.optionFileSnapshot.findFirst({
      where: buildUserAccessWhere(snapshotId, userId),
      select: { id: true },
    });

    return found !== null;
  }

  // Regra: PLT-TEN-01, A03-01 — concessão idempotente de acesso cross-user para quem provou posse do .opt
  async grantUserAccess(params: {
    snapshotId: string;
    userId: string;
    grantedAt: Date;
  }): Promise<void> {
    await this.prismaService.optionFileSnapshotAccess.createMany({
      data: [
        {
          id: randomUUID(),
          snapshotId: params.snapshotId,
          userId: params.userId,
          grantedAt: params.grantedAt,
        },
      ],
      skipDuplicates: true,
    });
  }

  async promoteToOfficialTemplate(params: {
    id: string;
    name: string;
    updatedAt: Date;
  }): Promise<void> {
    await this.prismaService.optionFileSnapshot.update({
      where: { id: params.id },
      data: {
        name: params.name,
        isOfficialTemplate: true,
        updatedAt: params.updatedAt,
      },
    });
  }

  async promoteToDefaultTemplate(params: {
    id: string;
    name: string;
    updatedAt: Date;
  }): Promise<void> {
    try {
      await this.prismaService.optionFileSnapshot.updateMany({
        where: {
          isDefaultTemplate: true,
          NOT: { id: params.id },
        },
        data: {
          isDefaultTemplate: false,
          updatedAt: params.updatedAt,
        },
      });

      await this.prismaService.optionFileSnapshot.update({
        where: { id: params.id },
        data: {
          name: params.name,
          isOfficialTemplate: true,
          isDefaultTemplate: true,
          updatedAt: params.updatedAt,
        },
      });
    } catch (error) {
      if (
        isPrismaUniqueViolation(error) &&
        isDefaultTemplateUniqueViolation(error)
      ) {
        throw new OptionFileDefaultTemplateConflictError();
      }
      throw error;
    }
  }

  async updateStorageKey(params: {
    id: string;
    storageKey: string;
    updatedAt: Date;
  }): Promise<void> {
    await this.prismaService.optionFileSnapshot.update({
      where: { id: params.id },
      data: {
        storageKey: params.storageKey,
        updatedAt: params.updatedAt,
      },
    });
  }

  async updateParsedProjection(
    params: UpdateOptionFileSnapshotProjectionParams,
  ): Promise<void> {
    await this.prismaService.optionFileSnapshot.update({
      where: { id: params.id },
      data: {
        projectionVersion: params.projectionVersion,
        clubsCount: params.clubsCount,
        playersCount: params.playersCount,
        clubsJson: params.clubs as unknown as Prisma.InputJsonValue,
        playersJson: params.players as unknown as Prisma.InputJsonValue,
        squadsJson: params.squads as unknown as Prisma.InputJsonValue,
        formationsJson:
          params.formations.length > 0
            ? (params.formations as unknown as Prisma.InputJsonValue)
            : Prisma.DbNull,
        warningsJson: params.warnings as unknown as Prisma.InputJsonValue,
        updatedAt: params.updatedAt,
      },
    });
  }
}
