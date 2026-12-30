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
          timezone: 'America/Manaus',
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
            growthType: 51,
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
    expect(loaded!.federation.timezone).toBe('America/Manaus');
    expect(loaded!.players[0]?.growthType).toBe(51);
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
    // A14-13: sem includeFinalizationData, omite attributes99 e não consulta optionFileSnapshot
    expect(loaded!.players[0]?.attributes99).toBeUndefined();
    expect(loaded!.optFormationsByClubIndex.size).toBe(0);
    expect(loaded!.hasLockedClubDrawSession).toBe(false);
  });

  it('A14-13 / A14-16 / A13-12 / A14-11: omite attributes99/formationsJson fora da finalização, rejeita posição/atributos corrompidos, calcula optSlotIndex com buracos e carrega club_draw travado', async () => {
    // 1. optSlotIndex com buracos (ex.: slots [0, 3]) usa max + 1 = 4 em vez de length = 2
    const createClubPlayer = jest.fn().mockResolvedValue({});
    const createManyClubPlayer = jest.fn().mockResolvedValue({ count: 1 });
    const slotPrisma = {
      clubPlayer: {
        findMany: jest.fn().mockResolvedValue([
          { shirtNumber: 1, optSlotIndex: 0 },
          { shirtNumber: 2, optSlotIndex: 3 },
        ]),
        create: createClubPlayer,
        createMany: createManyClubPlayer,
      },
    } as unknown as PrismaService;
    const slotAdapter = new PrismaDraftFederationContextAdapter(slotPrisma);
    const assigned = await slotAdapter.assignDraftedPlayerToClub({
      id: 'cp-hole-1',
      federationId: 'fed-1',
      seasonId: 'season-1',
      clubId: 'club-1',
      playerId: 'p-1',
      acquiredPrice: 0n,
      salary: 20_000n,
      isPreAllocated: false,
      createdAt: NOW,
    });
    expect(assigned.optSlotIndex).toBe(4);
    expect(assigned.shirtNumber).toBe(3);

    await slotAdapter.assignDraftedPlayersBatch([
      {
        id: 'cp-hole-2',
        federationId: 'fed-1',
        seasonId: 'season-1',
        clubId: 'club-1',
        playerId: 'p-2',
        acquiredPrice: 0n,
        salary: 20_000n,
        isPreAllocated: false,
        createdAt: NOW,
      },
    ]);
    const batchCalls = createManyClubPlayer.mock.calls as Array<
      [{ data: Array<{ optSlotIndex: number }> }]
    >;
    expect(batchCalls[0]?.[0]?.data[0]?.optSlotIndex).toBe(4);

    // 2. Posição corrompida rejeitada com CORRUPTED_PLAYER_POSITION (sem fallback 'CF')
    const corruptPosPrisma = {
      federation: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'fed-1',
          name: 'Liga',
          slug: 'liga',
          patchUsed: 'Vanilla',
          currencySymbol: '€',
          optSnapshotId: null,
          visibility: 'public',
          status: 'open',
          clubAssignmentMode: 'club_draw',
          clubAssignmentPolicy: {},
          owner: { name: 'Dono' },
        }),
      },
      season: {
        findMany: jest.fn().mockResolvedValue([
          {
            id: 'season-1',
            number: 1,
            name: 'T1',
            status: 'draft',
            setupConfig: {},
            draftConfig: {},
            financesConfig: {},
            operationsConfig: {},
            createdAt: NOW,
            updatedAt: NOW,
          },
        ]),
      },
      seasonClub: { findMany: jest.fn().mockResolvedValue([]) },
      federationMember: { findMany: jest.fn().mockResolvedValue([]) },
      clubFinancialAccount: { findMany: jest.fn().mockResolvedValue([]) },
      clubPlayer: { findMany: jest.fn().mockResolvedValue([]) },
      clubDrawSession: { count: jest.fn().mockResolvedValue(1) },
      player: {
        findMany: jest.fn().mockResolvedValue([
          {
            id: 'p-bad',
            optPlayerId: 1,
            name: 'Bad',
            registeredPosition: 'INVALID_POS',
            playablePositions: [],
            overall: 80,
            nationality: 'Brazil',
            originalClubName: null,
          },
        ]),
      },
    } as unknown as PrismaService;
    const corruptAdapter = new PrismaDraftFederationContextAdapter(
      corruptPosPrisma,
    );
    await expect(
      corruptAdapter.loadFederationDraftContext({ federationId: 'fed-1' }),
    ).rejects.toThrow(/corrompida/i);

    // 3. includeFinalizationData: true rejeita attributes99 corrompido (sem fabricar 70)
    const corruptAttrPrisma = {
      ...corruptPosPrisma,
      player: {
        findMany: jest.fn().mockResolvedValue([
          {
            id: 'p-bad-attr',
            optPlayerId: 1,
            name: 'BadAttr',
            registeredPosition: 'CF',
            playablePositions: ['CF'],
            overall: 80,
            nationality: 'Brazil',
            originalClubName: null,
            attributes99: { attack: 999 },
          },
        ]),
      },
    } as unknown as PrismaService;
    await expect(
      new PrismaDraftFederationContextAdapter(
        corruptAttrPrisma,
      ).loadFederationDraftContext({
        federationId: 'fed-1',
        includeFinalizationData: true,
      }),
    ).rejects.toThrow(/corrompido/i);

    // 4. updateLobbyAuctionSettings atualiza Season + initialBudget por SeasonClub e activateSeasonIfDraft sincroniza status
    const seasonUpdateMany = jest.fn().mockResolvedValue({ count: 1 });
    const seasonClubUpdateMany = jest.fn().mockResolvedValue({ count: 1 });
    const fedFindUnique = jest
      .fn()
      .mockResolvedValue({ visibility: 'request', status: 'open' });
    const fedUpdate = jest.fn().mockResolvedValue({});
    const writePrisma = {
      season: { updateMany: seasonUpdateMany },
      seasonClub: { updateMany: seasonClubUpdateMany },
      federation: { findUnique: fedFindUnique, update: fedUpdate },
    } as unknown as PrismaService;
    const writeAdapter = new PrismaDraftFederationContextAdapter(writePrisma);

    await writeAdapter.updateLobbyAuctionSettings({
      federationId: 'fed-1',
      seasonId: 'season-1',
      nextDraftConfig: { fixedOpeningBid: 2_000_000 },
      nextFinancesConfig: { ovrReferenceValueEnabled: false },
      clubInitialBudgets: [{ clubId: 'club-1', initialBudget: 95_000_000n }],
      updatedAt: NOW,
    });
    expect(seasonUpdateMany).toHaveBeenCalledTimes(1);
    expect(seasonClubUpdateMany).toHaveBeenCalledWith({
      where: {
        federationId: 'fed-1',
        seasonId: 'season-1',
        clubId: 'club-1',
      },
      data: { initialBudget: 95_000_000n },
    });

    await writeAdapter.activateSeasonIfDraft({
      federationId: 'fed-1',
      seasonId: 'season-1',
      updatedAt: NOW,
    });
    expect(fedUpdate).toHaveBeenCalledWith({
      where: { id: 'fed-1' },
      data: { status: 'request', updatedAt: NOW },
    });

    // 5. consistencia-e-concorrencia / A14-02: lockClubFinancialBalancesForUpdate trava contas em ordem lexicográfica
    const queryRaw = jest.fn().mockResolvedValue([]);
    const findManyAccounts = jest.fn().mockResolvedValue([
      {
        clubId: 'club-a',
        availableBalance: 25_000_000n,
        escrowReserved: 0n,
      },
      {
        clubId: 'club-z',
        availableBalance: 40_000_000n,
        escrowReserved: 5_000_000n,
      },
    ]);
    const lockAdapter = new PrismaDraftFederationContextAdapter({
      $queryRaw: queryRaw,
      clubFinancialAccount: { findMany: findManyAccounts },
    } as unknown as PrismaService);

    const emptyLocked = await lockAdapter.lockClubFinancialBalancesForUpdate({
      federationId: 'fed-1',
      clubIds: [],
    });
    expect(emptyLocked.size).toBe(0);
    expect(queryRaw).not.toHaveBeenCalled();

    const lockedMap = await lockAdapter.lockClubFinancialBalancesForUpdate({
      federationId: 'fed-1',
      clubIds: ['club-z', 'club-a', 'club-z'],
    });
    expect(queryRaw).toHaveBeenCalledTimes(1);
    expect(findManyAccounts).toHaveBeenCalledWith({
      where: {
        federationId: 'fed-1',
        clubId: { in: ['club-a', 'club-z'] },
      },
      select: {
        clubId: true,
        availableBalance: true,
        escrowReserved: true,
      },
      orderBy: { clubId: 'asc' },
    });
    expect(lockedMap.get('club-a')?.availableBalance).toBe(25_000_000n);
    expect(lockedMap.get('club-z')?.escrowReserved).toBe(5_000_000n);
  });
});
