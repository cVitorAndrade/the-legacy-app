import { Injectable } from '@nestjs/common';
import { IdentityAlreadyInUseError } from 'src/modules/identity/application/errors/identity-already-in-use.error';
import { ProviderAlreadyLinked } from 'src/modules/identity/application/errors/provider-already-linked-error';
import { Identity } from 'src/modules/identity/domain/entities/identity.entity';
import { IdentityRepository } from 'src/modules/identity/domain/repositories/identity.repository';
import { AuthProvider } from 'src/shared/domain/enums/auth-provider.enum';
import { PrismaService } from 'src/shared/infrastructure/database/prisma/prisma.service';
import { PrismaIdentityMapper } from '../mappers/prisma-identity.mapper';

type IdentityConflictKind = 'provider_id' | 'user_provider' | null;

function extractIdentityConflictKind(error: unknown): IdentityConflictKind {
  if (typeof error !== 'object' || error === null) {
    return null;
  }

  const candidate = error as {
    code?: unknown;
    message?: unknown;
    meta?: {
      target?: unknown;
      driverAdapterError?: {
        cause?: {
          originalMessage?: unknown;
          constraint?: {
            fields?: unknown;
            index?: unknown;
          };
        };
      };
    };
  };

  if (candidate.code !== 'P2002') {
    return null;
  }

  const hints: string[] = [];
  const target = candidate.meta?.target;
  if (Array.isArray(target)) {
    for (const item of target) {
      if (typeof item === 'string') hints.push(item.toLowerCase());
    }
  } else if (typeof target === 'string') {
    hints.push(target.toLowerCase());
  }

  const adapterCause = candidate.meta?.driverAdapterError?.cause;
  const adapterFields = adapterCause?.constraint?.fields;
  if (Array.isArray(adapterFields)) {
    for (const item of adapterFields) {
      if (typeof item === 'string') hints.push(item.toLowerCase());
    }
  }
  if (typeof adapterCause?.constraint?.index === 'string') {
    hints.push(adapterCause.constraint.index.toLowerCase());
  }
  if (typeof adapterCause?.originalMessage === 'string') {
    hints.push(adapterCause.originalMessage.toLowerCase());
  }
  if (typeof candidate.message === 'string') {
    hints.push(candidate.message.toLowerCase());
  }

  const joined = hints.join(' ');
  if (joined.includes('providerid')) {
    return 'provider_id';
  }
  if (joined.includes('userid')) {
    return 'user_provider';
  }

  return null;
}

@Injectable()
export class PrismaIdentityRepository implements IdentityRepository {
  constructor(private readonly prismaService: PrismaService) {}

  async create(identity: Identity): Promise<void> {
    const prismaIdentity = PrismaIdentityMapper.toPersistence(identity);
    try {
      await this.prismaService.identity.create({
        data: prismaIdentity,
      });
    } catch (error: unknown) {
      const conflictKind = extractIdentityConflictKind(error);
      if (conflictKind === 'provider_id') {
        throw new IdentityAlreadyInUseError(identity.provider);
      }
      if (conflictKind === 'user_provider') {
        throw new ProviderAlreadyLinked(identity.provider);
      }
      throw error;
    }
  }

  async findByProviderAndProviderId(
    provider: AuthProvider,
    providerId: string,
  ): Promise<Identity | null> {
    const prismaIdentity = await this.prismaService.identity.findUnique({
      where: {
        provider_providerId: {
          provider,
          providerId,
        },
      },
    });
    if (!prismaIdentity) return null;

    return PrismaIdentityMapper.toDomain(prismaIdentity);
  }

  async findByProviderAndUserId(
    provider: AuthProvider,
    userId: string,
  ): Promise<Identity | null> {
    const prismaIdentity = await this.prismaService.identity.findUnique({
      where: {
        userId_provider: {
          provider,
          userId,
        },
      },
    });
    if (!prismaIdentity) return null;

    return PrismaIdentityMapper.toDomain(prismaIdentity);
  }
}
