import { Prisma } from '@repo/database';
import type { DraftRoomConfigSnapshot } from '@repo/draft-core';
import { DraftConflictError } from 'src/modules/draft/application/errors/draft.errors';
import { DraftSession } from 'src/modules/draft/domain/entities/draft-session.entity';
import { PrismaService } from 'src/shared/infrastructure/database/prisma/prisma.service';
import { PrismaDraftRoomRepository } from './prisma-draft-room.repository';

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
    surplusPolicy: 'auction_pool',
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

function makeP2002(): Prisma.PrismaClientKnownRequestError {
  return new Prisma.PrismaClientKnownRequestError('dup', {
    code: 'P2002',
    clientVersion: '7.0.0',
  });
}

describe('PrismaDraftRoomRepository (AUC-CON-01, PLT-TEN-01)', () => {
  it('usa SELECT ... FOR UPDATE e traduz P2002 em DraftConflictError em sessões, picks, lances e eventos', async () => {
    const queryRaw = jest.fn().mockResolvedValue([]);
    const prismaStub = {
      $queryRaw: queryRaw,
      draftSession: {
        create: jest.fn().mockRejectedValue(makeP2002()),
        findFirst: jest.fn().mockResolvedValue(null),
      },
      draftPick: {
        createMany: jest.fn().mockRejectedValue(makeP2002()),
      },
      draftAuctionBid: {
        create: jest.fn().mockRejectedValue(makeP2002()),
      },
      draftRoomEvent: {
        create: jest.fn().mockRejectedValue(makeP2002()),
      },
    } as unknown as PrismaService;

    const repo = new PrismaDraftRoomRepository(prismaStub);
    await expect(repo.createSession(makeSession())).rejects.toThrow(
      DraftConflictError,
    );
    await expect(
      repo.createPicks([
        {
          id: 'pick-1',
          federationId: 'fed-1',
          sessionId: 'sess-1',
          seasonId: 'season-1',
          slotIndex: 0,
          overallPickNumber: 1,
          roundNumber: 1,
          clubId: 'club-1',
          playerId: 'p-1',
          origin: 'manual_pick',
          winningBid: null,
          ruleVersion: 1,
          validationSummary: {},
          idempotencyKey: 'key-1',
          actorUserId: 'u-1',
          actorName: 'Tec 1',
          createdAt: NOW,
        },
      ]),
    ).rejects.toThrow(DraftConflictError);

    await expect(
      repo.createAuctionBid({
        id: 'bid-1',
        federationId: 'fed-1',
        sessionId: 'sess-1',
        lotId: 'lot-1',
        clubId: 'club-1',
        actorUserId: 'u-1',
        bidderName: 'Tec 1',
        amount: 5_000_000n,
        isInitialNomination: false,
        idempotencyKey: 'bid-dup',
        createdAt: NOW,
      }),
    ).rejects.toThrow(DraftConflictError);

    await expect(
      repo.appendRoomEvent({
        id: 'ev-1',
        federationId: 'fed-1',
        sessionId: 'sess-1',
        sequence: 2,
        action: 'pick_confirmed',
        actorUserId: 'u-1',
        actorName: 'Tec 1',
        actorRole: 'member',
        summary: 'Pick',
        configVersion: 1,
        ruleWarningsCount: 0,
        payload: {},
        createdAt: NOW,
      }),
    ).rejects.toThrow(DraftConflictError);

    await repo.lockSessionForUpdate({
      federationId: 'fed-1',
      sessionId: 'sess-1',
    });
    expect(queryRaw).toHaveBeenCalledTimes(1);
  });

  it('removePlayerFromSessionShortlists limpa atleta escolhido apenas das filas que o contêm', async () => {
    const update = jest.fn().mockResolvedValue({});
    const prismaStub = {
      draftShortlist: {
        findMany: jest.fn().mockResolvedValue([
          { id: 'sl-1', playerIdsJson: ['p-1', 'p-2'] },
          { id: 'sl-2', playerIdsJson: ['p-3'] },
        ]),
        update,
      },
    } as unknown as PrismaService;

    const repo = new PrismaDraftRoomRepository(prismaStub);
    await repo.removePlayerFromSessionShortlists({
      federationId: 'fed-1',
      sessionId: 'sess-1',
      playerId: 'p-1',
      updatedAt: NOW,
    });

    expect(update).toHaveBeenCalledTimes(1);
    expect(update).toHaveBeenCalledWith({
      where: { id: 'sl-1' },
      data: {
        playerIdsJson: ['p-2'],
        updatedAt: NOW,
      },
    });
  });
});
