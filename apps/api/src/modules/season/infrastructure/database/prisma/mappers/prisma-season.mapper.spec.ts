import { Prisma, Season as PrismaSeason } from '@repo/database';
import { Season } from 'src/modules/season/domain/entities/season.entity';
import { DomainError } from 'src/shared/domain/errors/domain.error';
import { PrismaSeasonMapper } from './prisma-season.mapper';

describe('PrismaSeasonMapper', () => {
  const now = new Date('2026-12-07T00:00:00.000Z');

  it('executa round-trip com campos opcionais nulos (Prisma.DbNull) e preenchidos', () => {
    const season = new Season(
      {
        federationId: 'fed-1',
        number: 1,
        name: 'Temporada 01',
        launchMode: 'active_season',
        setupConfig: { minClubs: 2 },
        financesConfig: { currencySymbol: '€' },
        operationsConfig: { trainingEnabled: true },
        draftConfig: { draftMode: 'balanced_auto' },
        manifestSnapshot: null,
        manifestFingerprint: 'ABCD-1234',
        createdAt: now,
        updatedAt: now,
      },
      'season-1',
    );

    const persisted = PrismaSeasonMapper.toPersistence(season);
    expect(persisted.manifestSnapshot).toBe(Prisma.DbNull);

    const domain = PrismaSeasonMapper.toDomain({
      ...persisted,
      manifestSnapshot: null,
      setupConfig: persisted.setupConfig as Prisma.JsonValue,
      financesConfig: persisted.financesConfig as Prisma.JsonValue,
      operationsConfig: persisted.operationsConfig as Prisma.JsonValue,
      draftConfig: persisted.draftConfig as Prisma.JsonValue,
    } as PrismaSeason);

    expect(domain.id).toBe('season-1');
    expect(domain.status).toBe('active');
    expect(domain.manifestFingerprint).toBe('ABCD-1234');
  });

  it('rejeita status, launchMode ou JSON corrompidos', () => {
    const validRaw: PrismaSeason = {
      id: 's1',
      federationId: 'fed-1',
      number: 1,
      name: 'Temporada 01',
      status: 'draft',
      launchMode: 'open_registrations',
      rulesVersion: 1,
      setupConfig: {},
      financesConfig: {},
      operationsConfig: {},
      draftConfig: {},
      manifestSnapshot: null,
      manifestFingerprint: null,
      createdAt: now,
      updatedAt: now,
    };

    expect(() =>
      PrismaSeasonMapper.toDomain({ ...validRaw, status: 'bad' }),
    ).toThrow(DomainError);
    expect(() =>
      PrismaSeasonMapper.toDomain({ ...validRaw, launchMode: 'bad' }),
    ).toThrow(DomainError);
    expect(() =>
      PrismaSeasonMapper.toDomain({ ...validRaw, setupConfig: [] }),
    ).toThrow(DomainError);
  });
});
