import { Injectable } from '@nestjs/common';
import { OptionFileSnapshot } from 'src/modules/option-file/domain/entities/option-file-snapshot.entity';
import { OptionFileSnapshotRepository } from 'src/modules/option-file/domain/repositories/option-file-snapshot.repository';
import { PrismaService } from 'src/shared/infrastructure/database/prisma/prisma.service';
import { PrismaOptionFileSnapshotMapper } from '../mappers/prisma-option-file-snapshot.mapper';

@Injectable()
export class PrismaOptionFileSnapshotRepository
  implements OptionFileSnapshotRepository
{
  constructor(private readonly prismaService: PrismaService) {}

  async create(snapshot: OptionFileSnapshot): Promise<void> {
    await this.prismaService.optionFileSnapshot.create({
      data: PrismaOptionFileSnapshotMapper.toPersistence(snapshot),
    });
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

  async promoteToDefaultTemplate(params: {
    id: string;
    name: string;
    updatedAt: Date;
  }): Promise<void> {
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
}
