import { Injectable } from '@nestjs/common';
import { FederationSlugAlreadyExistsError } from 'src/modules/federation/application/errors/federation-slug-already-exists.error';
import { Federation } from 'src/modules/federation/domain/entities/federation.entity';
import {
  FederationRepository,
  PublicFederationCatalogRecord,
} from 'src/modules/federation/domain/repositories/federation.repository';
import { PrismaService } from 'src/shared/infrastructure/database/prisma/prisma.service';
import { PrismaFederationMapper } from '../mappers/prisma-federation.mapper';

function isUniqueSlugConstraintError(error: unknown): boolean {
  if (typeof error !== 'object' || error === null) {
    return false;
  }
  const candidate = error as {
    code?: unknown;
    meta?: {
      target?: unknown;
      driverAdapterError?: {
        cause?: {
          constraint?: {
            fields?: unknown;
          };
        };
      };
    };
  };
  if (candidate.code !== 'P2002') {
    return false;
  }

  const target = candidate.meta?.target;
  if (Array.isArray(target)) {
    return target.includes('slug');
  }
  if (typeof target === 'string') {
    return target.includes('slug');
  }

  const adapterFields =
    candidate.meta?.driverAdapterError?.cause?.constraint?.fields;
  if (Array.isArray(adapterFields)) {
    return adapterFields.includes('slug');
  }

  return false;
}

@Injectable()
export class PrismaFederationRepository implements FederationRepository {
  constructor(private readonly prismaService: PrismaService) {}

  async create(federation: Federation): Promise<void> {
    try {
      await this.prismaService.federation.create({
        data: PrismaFederationMapper.toFederationPersistence(federation),
      });
    } catch (error: unknown) {
      if (isUniqueSlugConstraintError(error)) {
        throw new FederationSlugAlreadyExistsError(federation.slug);
      }
      throw error;
    }
  }

  async findById(id: string): Promise<Federation | null> {
    const raw = await this.prismaService.federation.findUnique({
      where: { id },
    });

    if (!raw) return null;
    return PrismaFederationMapper.toFederationDomain(raw);
  }

  async findByIdWithOwner(
    id: string,
  ): Promise<PublicFederationCatalogRecord | null> {
    const raw = await this.prismaService.federation.findUnique({
      where: { id },
      include: {
        owner: {
          select: { name: true },
        },
      },
    });

    if (!raw) return null;
    return {
      federation: PrismaFederationMapper.toFederationDomain(raw),
      ownerName: raw.owner.name,
    };
  }

  async findBySlug(slug: string): Promise<Federation | null> {
    const raw = await this.prismaService.federation.findUnique({
      where: { slug: slug.trim().toLowerCase() },
    });

    if (!raw) return null;
    return PrismaFederationMapper.toFederationDomain(raw);
  }

  async findPublicFederations(): Promise<PublicFederationCatalogRecord[]> {
    const rows = await this.prismaService.federation.findMany({
      where: { isPublic: true },
      include: {
        owner: {
          select: { name: true },
        },
      },
      orderBy: [{ verified: 'desc' }, { createdAt: 'desc' }, { id: 'asc' }],
    });

    return rows.map((row) => ({
      federation: PrismaFederationMapper.toFederationDomain(row),
      ownerName: row.owner.name,
    }));
  }
}
