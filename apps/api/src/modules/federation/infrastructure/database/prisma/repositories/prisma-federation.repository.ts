import { Injectable } from '@nestjs/common';
import { Federation } from 'src/modules/federation/domain/entities/federation.entity';
import {
  FederationRepository,
  PublicFederationCatalogRecord,
} from 'src/modules/federation/domain/repositories/federation.repository';
import { PrismaService } from 'src/shared/infrastructure/database/prisma/prisma.service';
import { PrismaFederationMapper } from '../mappers/prisma-federation.mapper';

@Injectable()
export class PrismaFederationRepository implements FederationRepository {
  constructor(private readonly prismaService: PrismaService) {}

  async create(federation: Federation): Promise<void> {
    await this.prismaService.federation.create({
      data: PrismaFederationMapper.toFederationPersistence(federation),
    });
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
      orderBy: [{ verified: 'desc' }, { createdAt: 'desc' }],
    });

    return rows.map((row) => ({
      federation: PrismaFederationMapper.toFederationDomain(row),
      ownerName: row.owner.name,
    }));
  }
}
