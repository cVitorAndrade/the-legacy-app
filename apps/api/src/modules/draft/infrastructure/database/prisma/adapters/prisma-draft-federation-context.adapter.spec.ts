import { Prisma } from '@repo/database';
import {
  DraftConflictError,
  DraftInvalidStateError,
} from 'src/modules/draft/application/errors/draft.errors';
import { PES6_MAX_CLUB_SQUAD_SIZE } from 'src/shared/domain/pes6/pes6-squad.constants';
import { PrismaService } from 'src/shared/infrastructure/database/prisma/prisma.service';
import { PrismaDraftFederationContextAdapter } from './prisma-draft-federation-context.adapter';

const NOW = new Date('2026-12-15T16:00:00.000Z');

function makeP2002(): Prisma.PrismaClientKnownRequestError {
  return new Prisma.PrismaClientKnownRequestError('dup', {
    code: 'P2002',
    clientVersion: '7.0.0',
  });
}

describe('PrismaDraftFederationContextAdapter (SQD-ELE-01, SQD-ELE-02, CMP-TEM-01)', () => {
  it('AUC-RT-01 / PLT-TEN-01 / CMP-TEM-01: resolveActiveSeasonId usa consulta leve escopada por federationId priorizando active antes de draft', async () => {
    const findFirst = jest
      .fn()
      .mockResolvedValueOnce({ id: 'season-explicit' })
      .mockResolvedValueOnce(null);
    const findMany = jest
      .fn()
      .mockResolvedValueOnce([
        { id: 'season-2-draft', status: 'draft' },
        { id: 'season-1-active', status: 'active' },
      ])
      .mockResolvedValueOnce([
        { id: 'season-2-draft', status: 'draft' },
        { id: 'season-1-finished', status: 'finished' },
      ])
      .mockResolvedValueOnce([{ id: 'season-1-finished', status: 'finished' }])
      .mockResolvedValueOnce([]);

    const prismaStub = {
      season: { findFirst, findMany },
    } as unknown as PrismaService;

    const adapter = new PrismaDraftFederationContextAdapter(prismaStub);

    await expect(
      adapter.resolveActiveSeasonId({
        federationId: 'fed-1',
        seasonId: 'season-explicit',
      }),
    ).resolves.toBe('season-explicit');
    expect(findFirst).toHaveBeenNthCalledWith(1, {
      where: { id: 'season-explicit', federationId: 'fed-1' },
      select: { id: true },
    });

    // Temporada de outro tenant retorna null
    await expect(
      adapter.resolveActiveSeasonId({
        federationId: 'fed-1',
        seasonId: 'season-other-tenant',
      }),
    ).resolves.toBeNull();

    // CMP-TEM-01: com T2 draft e T1 active, seleciona T1 active (alinhado com loadFederationDraftContext)
    await expect(
      adapter.resolveActiveSeasonId({ federationId: 'fed-1' }),
    ).resolves.toBe('season-1-active');
    expect(findMany).toHaveBeenNthCalledWith(1, {
      where: { federationId: 'fed-1' },
      orderBy: { number: 'desc' },
      select: { id: true, status: true },
    });

    // Sem active, seleciona draft antes de finished
    await expect(
      adapter.resolveActiveSeasonId({ federationId: 'fed-1' }),
    ).resolves.toBe('season-2-draft');

    // Se todas estiverem finished, faz fallback para a mais recente
    await expect(
      adapter.resolveActiveSeasonId({ federationId: 'fed-1' }),
    ).resolves.toBe('season-1-finished');

    // Sem nenhuma temporada -> null
    await expect(
      adapter.resolveActiveSeasonId({ federationId: 'fed-empty' }),
    ).resolves.toBeNull();
  });

  it('SQD-ELE-01: bloqueia inclusão do 33º atleta em assignDraftedPlayerToClub e assignDraftedPlayersBatch', async () => {
    const fullSquad = Array.from(
      { length: PES6_MAX_CLUB_SQUAD_SIZE },
      (_, i) => ({
        shirtNumber: i + 1,
        optSlotIndex: i,
      }),
    );
    const prismaStub = {
      clubPlayer: {
        findMany: jest.fn().mockResolvedValue(fullSquad),
        create: jest.fn(),
        createMany: jest.fn(),
      },
    } as unknown as PrismaService;

    const adapter = new PrismaDraftFederationContextAdapter(prismaStub);
    await expect(
      adapter.assignDraftedPlayerToClub({
        id: 'cp-33',
        federationId: 'fed-1',
        seasonId: 'season-1',
        clubId: 'club-1',
        playerId: 'p-33',
        acquiredPrice: 0n,
        salary: 20_000n,
        isPreAllocated: false,
        createdAt: NOW,
      }),
    ).rejects.toThrow(DraftInvalidStateError);

    await expect(
      adapter.assignDraftedPlayersBatch([
        {
          id: 'cp-33',
          federationId: 'fed-1',
          seasonId: 'season-1',
          clubId: 'club-1',
          playerId: 'p-33',
          acquiredPrice: 0n,
          salary: 20_000n,
          isPreAllocated: false,
          createdAt: NOW,
        },
      ]),
    ).rejects.toThrow(DraftInvalidStateError);
  });

  it('traduz P2002 em DraftConflictError ao vincular atletas ou ativar temporada', async () => {
    const prismaStub = {
      clubPlayer: {
        findMany: jest
          .fn()
          .mockResolvedValue([{ shirtNumber: 1, optSlotIndex: 0 }]),
        create: jest.fn().mockRejectedValue(makeP2002()),
        createMany: jest.fn().mockRejectedValue(makeP2002()),
      },
      season: {
        updateMany: jest.fn().mockRejectedValue(makeP2002()),
      },
    } as unknown as PrismaService;

    const adapter = new PrismaDraftFederationContextAdapter(prismaStub);
    await expect(
      adapter.assignDraftedPlayerToClub({
        id: 'cp-2',
        federationId: 'fed-1',
        seasonId: 'season-1',
        clubId: 'club-1',
        playerId: 'p-2',
        acquiredPrice: 0n,
        salary: 20_000n,
        isPreAllocated: false,
        createdAt: NOW,
      }),
    ).rejects.toThrow(DraftConflictError);

    await expect(
      adapter.assignDraftedPlayersBatch([
        {
          id: 'cp-2',
          federationId: 'fed-1',
          seasonId: 'season-1',
          clubId: 'club-1',
          playerId: 'p-2',
          acquiredPrice: 0n,
          salary: 20_000n,
          isPreAllocated: false,
          createdAt: NOW,
        },
      ]),
    ).rejects.toThrow(DraftConflictError);

    await expect(
      adapter.activateSeasonIfDraft({
        federationId: 'fed-1',
        seasonId: 'season-1',
        updatedAt: NOW,
      }),
    ).rejects.toThrow(DraftConflictError);
  });

  it('FED-MEM-02 / MKT-TRF-02 / T01-06 / T05-08: loadFederationDraftContext carrega clubAssignmentMode, hidePreDrawnRoster, operationsConfig, managerMemberId e filtra isRetired=false em existingClubPlayers', async () => {
    const clubPlayerFindMany = jest.fn().mockResolvedValue([
      {
        id: 'cp-1',
        clubId: 'club-1',
        playerId: 'p-1',
        optSlotIndex: 0,
        shirtNumber: 10,
        acquiredPrice: 0n,
        salary: 100_000n,
        isPreAllocated: true,
        createdAt: NOW,
      },
    ]);

    const prismaStub = {
      federation: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'fed-1',
          name: 'Liga PES 6',
          slug: 'liga-pes-6',
          patchUsed: 'PES 6 Vanilla',
          currencySymbol: '€',
          optSnapshotId: null,
          clubAssignmentMode: 'self_pick',
          clubAssignmentPolicy: { hidePreDrawnRoster: true },
          owner: { name: 'Dono' },
        }),
      },
      season: {
        findMany: jest.fn().mockResolvedValue([
          {
            id: 'season-1',
            number: 1,
            name: 'Temporada 1',
            status: 'draft',
            setupConfig: {},
            draftConfig: {},
            financesConfig: {},
            operationsConfig: { windowRegime: 'fixed_windows' },
            createdAt: NOW,
            updatedAt: NOW,
          },
        ]),
      },
      seasonClub: {
        findMany: jest.fn().mockResolvedValue([
          {
            clubId: 'club-1',
            initialBudget: 50_000_000n,
            club: {
              optClubIndex: 0,
              name: 'Arsenal',
              abbreviation: 'ARS',
              logoUrl: null,
            },
            divisionCompetition: {
              id: 'div-1',
              name: 'Série A',
              divisionLevel: 1,
            },
          },
        ]),
      },
      federationMember: {
        findMany: jest.fn().mockResolvedValue([
          {
            id: 'member-1',
            clubId: 'club-1',
            user: { id: 'user-1', name: 'Tec 1', username: 'tec1' },
          },
        ]),
      },
      clubFinancialAccount: {
        findMany: jest.fn().mockResolvedValue([
          {
            clubId: 'club-1',
            availableBalance: 40_000_000n,
            escrowReserved: 10_000_000n,
          },
        ]),
      },
      player: {
        findMany: jest.fn().mockResolvedValue([
          {
            id: 'p-1',
            optPlayerId: 101,
            name: 'Henry',
            registeredPosition: 'CF',
            playablePositions: ['CF'],
            overall: 93,
            nationality: 'France',
            originalClubName: 'Arsenal',
            attributes99: {},
          },
        ]),
      },
      clubPlayer: {
        findMany: clubPlayerFindMany,
      },
    } as unknown as PrismaService;

    const adapter = new PrismaDraftFederationContextAdapter(prismaStub);
    const loaded = await adapter.loadFederationDraftContext({
      federationId: 'fed-1',
    });

    expect(loaded).not.toBeNull();
    expect(loaded!.federation.clubAssignmentMode).toBe('self_pick');
    expect(loaded!.federation.hidePreDrawnRoster).toBe(true);
    expect(loaded!.season.operationsConfig).toEqual({
      windowRegime: 'fixed_windows',
    });
    expect(loaded!.clubs[0]?.managerMemberId).toBe('member-1');
    expect(loaded!.clubs[0]?.managerUserId).toBe('user-1');
    expect(clubPlayerFindMany).toHaveBeenCalledWith({
      where: {
        federationId: 'fed-1',
        seasonId: 'season-1',
        player: { isRetired: false },
      },
      orderBy: [{ optSlotIndex: 'asc' }, { createdAt: 'asc' }],
    });
  });
});
