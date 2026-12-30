import { DraftSession as PrismaDraftSession, Prisma } from '@repo/database';
import type { DraftRoomConfigSnapshot } from '@repo/draft-core';
import { DraftSession } from 'src/modules/draft/domain/entities/draft-session.entity';
import { DomainError } from 'src/shared/domain/errors/domain.error';
import { PrismaDraftSessionMapper } from './prisma-draft-session.mapper';

const NOW = new Date('2026-12-15T16:00:00.000Z');

function makeSession(): DraftSession {
  const config: DraftRoomConfigSnapshot = {
    configVersion: 1,
    engineVersion: '1.0.0',
    federationId: 'fed-1',
    draftMode: 'snake',
    seed: 'SEED-1',
    clubOrderMode: 'random_seed',
    divisionPriority: 'lower_first',
    positionCounts: {
      goalkeepers: 1,
      defenders: 4,
      midfielders: 4,
      forwards: 2,
    },
    overallRules: [],
    balanceOvrEnabled: true,
    maxOvrSpreadTenths: 15,
    pickTimerSeconds: 60,
    timeoutPolicy: 'auto_pick_best_fit',
    surplusPolicy: 'free_agents',
    allowPostDeployReroll: true,
    maxPostDeployRerolls: 2,
    currencySymbol: '€',
    openingBidByOvrReference: true,
    minBidIncrement: 500_000,
    minReservePerRemainingSlot: 1_000_000,
    auctionLotTimerSeconds: 45,
    auctionAntiSnipingWindowSec: 10,
    auctionAntiSnipingExtensionSec: 15,
    snapshotFingerprint: 'fp-1',
  };
  return new DraftSession(
    {
      federationId: 'fed-1',
      seasonId: 'season-1',
      kind: 'initial',
      mode: 'snake',
      status: 'lobby',
      allowVacantClubs: false,
      configVersion: 1,
      configSnapshot: config,
      snapshotFingerprint: 'fp-1',
      clubOrder: ['club-1', 'club-2'],
      schedule: [],
      currentSlotIndex: 0,
      turnStartedAt: null,
      turnEndsAt: null,
      pausedRemainingMs: null,
      rerollCount: 0,
      balancedPreview: null,
      sequence: 1,
      version: 1,
      startedAt: null,
      completedAt: null,
      createdAt: NOW,
      updatedAt: NOW,
    },
    'sess-1',
  );
}

describe('PrismaDraftSessionMapper', () => {
  it('faz round-trip fiel preservando Prisma.DbNull em balancedPreviewJson', () => {
    const entity = makeSession();
    const persisted = PrismaDraftSessionMapper.toPersistence(entity);
    expect(persisted.balancedPreviewJson).toBe(Prisma.DbNull);
    expect(persisted.serverNonce).toBeNull();

    const restored = PrismaDraftSessionMapper.toDomain({
      ...persisted,
      balancedPreviewJson: null,
    } as unknown as PrismaDraftSession);

    expect(restored.id).toBe('sess-1');
    expect(restored.mode).toBe('snake');
    expect(restored.clubOrder).toEqual(['club-1', 'club-2']);
    expect(restored.balancedPreview).toBeNull();
    expect(restored.serverNonce).toBeNull();

    // Round-trip preservando serverNonce preenchido (DRF-CFG-01, A14-05)
    const withNonce = PrismaDraftSessionMapper.toDomain({
      ...persisted,
      balancedPreviewJson: null,
      serverNonce: 'csprng-nonce-64hex',
    } as unknown as PrismaDraftSession);
    expect(withNonce.serverNonce).toBe('csprng-nonce-64hex');
    expect(PrismaDraftSessionMapper.toPersistence(withNonce).serverNonce).toBe(
      'csprng-nonce-64hex',
    );
  });

  it('rejeita dados corrompidos no banco com DomainError', () => {
    const persisted = PrismaDraftSessionMapper.toPersistence(makeSession());

    expect(() =>
      PrismaDraftSessionMapper.toDomain({
        ...(persisted as unknown as PrismaDraftSession),
        mode: 'invalid_mode',
      }),
    ).toThrow(DomainError);

    expect(() =>
      PrismaDraftSessionMapper.toDomain({
        ...(persisted as unknown as PrismaDraftSession),
        status: 'corrupted_status',
      }),
    ).toThrow(DomainError);

    expect(() =>
      PrismaDraftSessionMapper.toDomain({
        ...(persisted as unknown as PrismaDraftSession),
        clubOrderJson: { bad: true } as unknown as Prisma.JsonValue,
      }),
    ).toThrow(DomainError);
  });
});
