import {
  OptionFileSnapshot as PrismaOptionFileSnapshot,
  Prisma,
} from '@repo/database';
import { OptionFileSnapshot } from 'src/modules/option-file/domain/entities/option-file-snapshot.entity';
import { OptParseError } from 'src/modules/option-file/domain/errors/opt-parse.error';
import { PrismaOptionFileSnapshotMapper } from './prisma-option-file-snapshot.mapper';

describe('PrismaOptionFileSnapshotMapper', () => {
  const createdAt = new Date('2026-12-07T00:00:00.000Z');
  const validSha = 'f'.repeat(64);

  it('realiza round-trip completo com containerMeta nulo (Prisma.DbNull) e preenchido', () => {
    const snapshot = new OptionFileSnapshot(
      {
        sha256: validSha,
        name: 'PES 6 Vanilla',
        fileName: 'KONAMI-WIN32PES6OPT',
        platform: 'pc_raw',
        storageKey: `${validSha}.opt.bin`,
        containerMeta: null,
        isOfficialTemplate: true,
        isDefaultTemplate: true,
        clubs: [
          {
            optClubIndex: 0,
            name: 'Arsenal',
            abbreviation: 'ASN',
            primaryColorHex: '#ff0000',
            secondaryColorHex: '#ffffff',
            stadiumIndex: 1,
            emblemId: 115,
          },
        ],
        players: [],
        squads: [],
        warnings: [],
        uploadedByUserId: 'user-1',
        createdAt,
        updatedAt: createdAt,
      },
      'snap-1',
    );

    const persisted = PrismaOptionFileSnapshotMapper.toPersistence(snapshot);
    expect(persisted.containerMeta).toBe(Prisma.DbNull);

    const domain = PrismaOptionFileSnapshotMapper.toDomain({
      ...persisted,
      containerMeta: null,
      clubsJson: persisted.clubsJson as Prisma.JsonValue,
      playersJson: persisted.playersJson as Prisma.JsonValue,
      squadsJson: persisted.squadsJson as Prisma.JsonValue,
      warningsJson: persisted.warningsJson as Prisma.JsonValue,
    } as PrismaOptionFileSnapshot);

    expect(domain.id).toBe('snap-1');
    expect(domain.clubs).toHaveLength(1);
    expect(domain.isDefaultTemplate).toBe(true);
  });

  it('rejeita plataforma ou arrays JSON corrompidos', () => {
    const validRaw: PrismaOptionFileSnapshot = {
      id: 'snap-1',
      sha256: validSha,
      name: 'Test',
      fileName: 'test.opt',
      platform: 'pc_raw',
      storageKey: null,
      containerMeta: null,
      isOfficialTemplate: false,
      isDefaultTemplate: false,
      clubsCount: 0,
      playersCount: 0,
      clubsJson: [],
      playersJson: [],
      squadsJson: [],
      warningsJson: [],
      uploadedByUserId: null,
      createdAt,
      updatedAt: createdAt,
    };

    expect(() =>
      PrismaOptionFileSnapshotMapper.toDomain({
        ...validRaw,
        platform: 'unknown',
      }),
    ).toThrow(OptParseError);

    expect(() =>
      PrismaOptionFileSnapshotMapper.toDomain({
        ...validRaw,
        clubsJson: 'not-an-array',
      }),
    ).toThrow(OptParseError);

    expect(() =>
      PrismaOptionFileSnapshotMapper.toDomain({
        ...validRaw,
        containerMeta: ['bad-array'],
      }),
    ).toThrow(OptParseError);
  });
});
