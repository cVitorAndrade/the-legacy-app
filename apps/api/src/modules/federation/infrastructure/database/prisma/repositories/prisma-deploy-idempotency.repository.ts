import { Injectable } from '@nestjs/common';
import { Prisma } from '@repo/database';
import { DeployIdempotencyKeyConflictError } from 'src/modules/federation/application/errors/deploy-idempotency.errors';
import {
  DeployIdempotencyRecord,
  DeployIdempotencyRepository,
} from 'src/modules/federation/domain/repositories/deploy-idempotency.repository';
import { JsonObject } from 'src/shared/domain/types/json.type';
import { PrismaService } from 'src/shared/infrastructure/database/prisma/prisma.service';

function isUniqueConstraintError(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    (error as { code?: unknown }).code === 'P2002'
  );
}

@Injectable()
export class PrismaDeployIdempotencyRepository
  implements DeployIdempotencyRepository
{
  constructor(private readonly prismaService: PrismaService) {}

  async findByOwnerAndKey(
    ownerUserId: string,
    idempotencyKey: string,
  ): Promise<DeployIdempotencyRecord | null> {
    const raw = await this.prismaService.deployIdempotencyRecord.findUnique({
      where: {
        ownerUserId_idempotencyKey: {
          ownerUserId,
          idempotencyKey,
        },
      },
    });

    if (!raw) {
      return null;
    }

    const responseJson: JsonObject =
      typeof raw.responseJson === 'object' &&
      raw.responseJson !== null &&
      !Array.isArray(raw.responseJson)
        ? (raw.responseJson as JsonObject)
        : {};

    return {
      ownerUserId: raw.ownerUserId,
      idempotencyKey: raw.idempotencyKey,
      federationId: raw.federationId,
      requestPayloadHash: raw.requestPayloadHash,
      responseJson,
      createdAt: raw.createdAt,
    };
  }

  async create(record: DeployIdempotencyRecord): Promise<void> {
    try {
      await this.prismaService.deployIdempotencyRecord.create({
        data: {
          ownerUserId: record.ownerUserId,
          idempotencyKey: record.idempotencyKey,
          federationId: record.federationId,
          requestPayloadHash: record.requestPayloadHash,
          responseJson: record.responseJson as Prisma.InputJsonValue,
          createdAt: record.createdAt,
        },
      });
    } catch (error: unknown) {
      if (isUniqueConstraintError(error)) {
        throw new DeployIdempotencyKeyConflictError(record.idempotencyKey);
      }
      throw error;
    }
  }
}
