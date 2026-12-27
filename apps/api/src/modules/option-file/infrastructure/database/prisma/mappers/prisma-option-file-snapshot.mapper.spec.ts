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
    expect(persisted.formationsJson).toBe(Prisma.DbNull);

    const domain = PrismaOptionFileSnapshotMapper.toDomain({
      ...persisted,
      containerMeta: null,
      clubsJson: persisted.clubsJson as Prisma.JsonValue,
      playersJson: persisted.playersJson as Prisma.JsonValue,
      squadsJson: persisted.squadsJson as Prisma.JsonValue,
      formationsJson: null,
      warningsJson: persisted.warningsJson as Prisma.JsonValue,
    } as PrismaOptionFileSnapshot);

    expect(domain.id).toBe('snap-1');
    expect(domain.clubs).toHaveLength(1);
    expect(domain.formations).toEqual([]);
    expect(domain.isDefaultTemplate).toBe(true);
  });

  it('SQD-TAC-01: persiste e restaura formationsJson quando presente e rejeita formationsJson corrompido', () => {
    const samplePlan = (planId: 'plan_a' | 'plan_b' | 'plan_c') => ({
      planId,
      slots: [],
      teamSettings: {
        backLine: 'B' as const,
        pressure: 'B' as const,
        offsideTrap: 'B' as const,
        counterAttack: 'B' as const,
      },
    });

    const sampleFormation = {
      optClubIndex: 0,
      quickStrategies: [1, 2, 3, 4] as [number, number, number, number],
      cbOverlapStarterIndex: 0,
      strategyAuto: false,
      setPieces: {
        longFreeKick: 1,
        shortFreeKick: 2,
        leftCorner: 3,
        rightCorner: 4,
        penalty: 9,
        captain: 1,
      },
      plans: {
        plan_a: samplePlan('plan_a'),
        plan_b: samplePlan('plan_b'),
        plan_c: samplePlan('plan_c'),
      },
    };

    const snapshot = new OptionFileSnapshot(
      {
        sha256: validSha,
        name: 'PES 6 Formations',
        fileName: 'KONAMI-WIN32PES6OPT',
        platform: 'pc_raw',
        storageKey: `${validSha}.opt.bin`,
        containerMeta: null,
        isOfficialTemplate: false,
        isDefaultTemplate: false,
        clubs: [],
        players: [],
        squads: [],
        formations: [sampleFormation],
        warnings: [],
        uploadedByUserId: 'user-1',
        createdAt,
        updatedAt: createdAt,
      },
      'snap-form-1',
    );

    const persisted = PrismaOptionFileSnapshotMapper.toPersistence(snapshot);
    expect(Array.isArray(persisted.formationsJson)).toBe(true);

    const restored = PrismaOptionFileSnapshotMapper.toDomain({
      ...persisted,
      containerMeta: null,
      clubsJson: [],
      playersJson: [],
      squadsJson: [],
      formationsJson: persisted.formationsJson as Prisma.JsonValue,
      warningsJson: [],
    } as PrismaOptionFileSnapshot);

    expect(restored.formations).toHaveLength(1);
    expect(restored.formations[0].optClubIndex).toBe(0);
    expect(restored.formations[0].quickStrategies).toEqual([1, 2, 3, 4]);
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
      projectionVersion: 1,
      isOfficialTemplate: false,
      isDefaultTemplate: false,
      clubsCount: 0,
      playersCount: 0,
      clubsJson: [],
      playersJson: [],
      squadsJson: [],
      formationsJson: null,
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
        formationsJson: { notAnArray: true },
      }),
    ).toThrow(OptParseError);

    expect(() =>
      PrismaOptionFileSnapshotMapper.toDomain({
        ...validRaw,
        containerMeta: ['bad-array'],
      }),
    ).toThrow(OptParseError);
  });

  it('OPT-VAL-01 / A03-12: toCatalogProjection mapeia projeção leve sem squads/formations e rejeita plataforma ou JSON corrompidos', () => {
    const validCatalogRow = {
      id: 'snap-proj-1',
      sha256: validSha,
      name: 'PES 6 Vanilla',
      fileName: 'KONAMI-WIN32PES6OPT',
      platform: 'pc_raw',
      projectionVersion: 2,
      isOfficialTemplate: true,
      isDefaultTemplate: true,
      clubsCount: 1,
      playersCount: 0,
      clubsJson: [
        {
          optClubIndex: 0,
          name: 'Arsenal',
          abbreviation: 'ASN',
          primaryColorHex: '#ff0000',
          secondaryColorHex: '#ffffff',
          stadiumIndex: 1,
          emblemId: 115,
        },
      ] as Prisma.JsonValue,
      playersJson: [] as Prisma.JsonValue,
      warningsJson: [] as Prisma.JsonValue,
      uploadedByUserId: 'user-1',
      createdAt,
      updatedAt: createdAt,
    };

    const projection =
      PrismaOptionFileSnapshotMapper.toCatalogProjection(validCatalogRow);
    expect(projection.id).toBe('snap-proj-1');
    expect(projection.projectionVersion).toBe(2);
    expect(projection.clubs).toHaveLength(1);
    expect(projection.players).toEqual([]);

    expect(() =>
      PrismaOptionFileSnapshotMapper.toCatalogProjection({
        ...validCatalogRow,
        platform: 'invalid_platform',
      }),
    ).toThrow(OptParseError);

    expect(() =>
      PrismaOptionFileSnapshotMapper.toCatalogProjection({
        ...validCatalogRow,
        playersJson: { corrupted: true },
      }),
    ).toThrow(OptParseError);

    expect(() =>
      PrismaOptionFileSnapshotMapper.toCatalogProjection({
        ...validCatalogRow,
        warningsJson: 'not-an-array',
      }),
    ).toThrow(OptParseError);
  });
});
