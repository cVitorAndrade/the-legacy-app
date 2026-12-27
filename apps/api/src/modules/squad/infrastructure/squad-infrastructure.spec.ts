import { Global, Module } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { Prisma, SquadGamePlan as PrismaSquadGamePlan } from '@repo/database';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { AuditModule } from 'src/modules/audit/audit.module';
import { OutboxModule } from 'src/modules/outbox/outbox.module';
import { FederationMemberRole } from 'src/shared/domain/enums/federation-member-role.enum';
import { DomainError } from 'src/shared/domain/errors/domain.error';
import { PrismaService } from 'src/shared/infrastructure/database/prisma/prisma.service';
import { EnvConfig } from 'src/shared/infrastructure/env/protocols/env-config.protocol';
import { SecurityModule } from 'src/shared/infrastructure/http/security.module';
import { SharedKernelModule } from 'src/shared/infrastructure/shared-kernel.module';
import { SquadTacticsVersionConflictError } from '../application/errors/squad.errors';
import { SquadFederationReadPort } from '../application/ports/squad-federation-read.port';
import { GetClubSquadUseCase } from '../application/use-cases/get-club-squad/get-club-squad.use-case';
import { InitializeClubSquadGamePlansUseCase } from '../application/use-cases/initialize-club-squad-game-plans/initialize-club-squad-game-plans.use-case';
import { SwitchActiveGamePlanUseCase } from '../application/use-cases/switch-active-game-plan/switch-active-game-plan.use-case';
import { UpdateClubTacticsUseCase } from '../application/use-cases/update-club-tactics/update-club-tactics.use-case';
import { UpdatePlayerShirtNumberUseCase } from '../application/use-cases/update-player-shirt-number/update-player-shirt-number.use-case';
import { UpdatePlayerTransferListingUseCase } from '../application/use-cases/update-player-transfer-listing/update-player-transfer-listing.use-case';
import { SquadGamePlan } from '../domain/entities/squad-game-plan.entity';
import { SquadGamePlanRepository } from '../domain/repositories/squad-game-plan.repository';
import { buildPresetPlan364B } from '../domain/services/pes6-tactics.service';
import { SquadModule } from '../squad.module';
import { PrismaSquadFederationReadAdapter } from './database/prisma/adapters/prisma-squad-federation-read.adapter';
import { PrismaSquadGamePlanMapper } from './database/prisma/mappers/prisma-squad-game-plan.mapper';
import { PrismaSquadGamePlanRepository } from './database/prisma/repositories/prisma-squad-game-plan.repository';
import { FederationSquadController } from './http/controllers/federation-squad.controller';
import {
  SwitchActiveGamePlanRequestDto,
  UpdateClubTacticsRequestDto,
  UpdatePlayerShirtNumberRequestDto,
  UpdatePlayerTransferListingRequestDto,
} from './http/dtos/squad.dto';

const NOW = new Date('2026-12-14T15:00:00.000Z');

function makeDomainPlan(): SquadGamePlan {
  const starters = Array.from({ length: 11 }, (_, idx) => `p-${idx + 1}`);
  return new SquadGamePlan(
    {
      federationId: 'fed-1',
      seasonId: 'season-1',
      clubId: 'club-1',
      activePlanId: 'plan_a',
      starterPlayerIds: starters,
      setPieces: {
        longFreeKick: starters[8],
        shortFreeKick: starters[8],
        leftCorner: starters[6],
        rightCorner: starters[7],
        penalty: starters[9],
        captain: starters[1],
      },
      quickStrategies: [0, 2, 7, 8],
      cbOverlapStarterIndex: 1,
      strategyAuto: false,
      plans: {
        plan_a: buildPresetPlan364B('plan_a', '4-4-2 A'),
        plan_b: buildPresetPlan364B('plan_b', '4-3-3 A'),
        plan_c: buildPresetPlan364B('plan_c', '5-3-2 A'),
      },
      version: 2,
      createdAt: NOW,
      updatedAt: NOW,
    },
    'sgp-1',
  );
}

const envConfigStub: EnvConfig = {
  getAppPort: jest.fn(),
  getNodeEnv: jest.fn().mockReturnValue('test'),
  getDatabaseUrl: jest.fn().mockReturnValue('postgresql://test'),
  getAccessTokenSecret: jest.fn().mockReturnValue('access-secret'),
  getAccessTokenExpiresInMs: jest.fn().mockReturnValue(900_000),
  getRefreshTokenExpiresInMs: jest.fn().mockReturnValue(604_800_000),
  getWebUrl: jest.fn().mockReturnValue('http://localhost:3000'),
  getOptStorageDir: jest.fn().mockReturnValue('./uploads/opt'),
  getRedisUrl: jest.fn().mockReturnValue(null),
  getCookieSameSite: jest.fn().mockReturnValue('lax'),
  getCookieDomain: jest.fn().mockReturnValue(undefined),
  getCorsOrigins: jest.fn().mockReturnValue(['http://localhost:3000']),
  getTrustProxy: jest.fn().mockReturnValue(0),
};

@Global()
@Module({
  providers: [{ provide: EnvConfig, useValue: envConfigStub }],
  exports: [EnvConfig],
})
class TestEnvModule {}

describe('Squad Infrastructure (Mapper, Repository, Adapter, DTOs, Controller, Module)', () => {
  it('SQD-TAC-01: PrismaSquadGamePlanMapper faz round-trip fiel e rejeita dados corrompidos no banco', () => {
    const plan = makeDomainPlan();
    const persisted = PrismaSquadGamePlanMapper.toPersistence(plan);

    const restored = PrismaSquadGamePlanMapper.toDomain({
      ...persisted,
      starterPlayerIdsJson: persisted.starterPlayerIdsJson as Prisma.JsonValue,
      setPiecesJson: persisted.setPiecesJson as Prisma.JsonValue,
      quickStrategiesJson: persisted.quickStrategiesJson as Prisma.JsonValue,
      plansJson: persisted.plansJson as Prisma.JsonValue,
    } as PrismaSquadGamePlan);

    expect(restored.id).toBe('sgp-1');
    expect(restored.version).toBe(2);
    expect(restored.quickStrategies).toEqual([0, 2, 7, 8]);
    expect(restored.plans.plan_a.formationId).toBe('4-4-2 A');

    expect(() =>
      PrismaSquadGamePlanMapper.toDomain({
        ...(persisted as unknown as PrismaSquadGamePlan),
        activePlanId: 'invalid_plan',
      }),
    ).toThrow(DomainError);

    expect(() =>
      PrismaSquadGamePlanMapper.toDomain({
        ...(persisted as unknown as PrismaSquadGamePlan),
        quickStrategiesJson: [1, 2],
      }),
    ).toThrow(DomainError);
  });

  it('SQD-ELE-02 / PLT-TEN-02: PrismaSquadGamePlanRepository aplica escopo multi-tenant, lock FOR UPDATE, tradução de P2002, sync de optSlotIndex e troca atômica de camisa em 3 passos', async () => {
    const updateManyMock = jest.fn().mockResolvedValue({ count: 1 });
    const updateMock = jest.fn().mockResolvedValue({});
    const queryRawMock = jest.fn().mockResolvedValue([]);
    const createMock = jest.fn().mockResolvedValue({});
    const clubPlayerUpdateManyMock = jest.fn().mockResolvedValue({ count: 1 });
    const findManyMock = jest.fn().mockResolvedValue([
      {
        id: 'cp-1',
        playerId: 'p-1',
        shirtNumber: 1,
        player: { name: 'Goleiro' },
      },
      {
        id: 'cp-10',
        playerId: 'p-10',
        shirtNumber: 10,
        player: { name: 'Camisa Dez' },
      },
    ]);

    const prismaStub = {
      $queryRaw: queryRawMock,
      squadGamePlan: {
        create: createMock,
        createMany: jest.fn(),
        findFirst: jest.fn().mockResolvedValue(null),
        updateMany: updateManyMock,
      },
      clubPlayer: {
        findMany: findManyMock,
        findFirst: jest.fn().mockResolvedValue({
          id: 'cp-1',
          transferListing: 'none',
        }),
        update: updateMock,
        updateMany: clubPlayerUpdateManyMock,
      },
    } as unknown as PrismaService;

    const repo = new PrismaSquadGamePlanRepository(prismaStub);
    const plan = makeDomainPlan();

    // Tradução de P2002 em create -> SquadTacticsVersionConflictError (409)
    createMock.mockRejectedValueOnce(
      new Prisma.PrismaClientKnownRequestError('Unique failed', {
        code: 'P2002',
        clientVersion: '7.0.0',
      }),
    );
    await expect(repo.create(plan)).rejects.toThrow(
      SquadTacticsVersionConflictError,
    );

    expect(
      await repo.saveWithVersion({ gamePlan: plan, expectedVersion: 1 }),
    ).toBe(true);
    const saveArgs = (
      updateManyMock.mock.calls[0] as [{ where: Record<string, unknown> }]
    )[0];
    expect(saveArgs.where).toMatchObject({
      federationId: 'fed-1',
      seasonId: 'season-1',
      clubId: 'club-1',
      version: 1,
    });

    const swapResult = await repo.updatePlayerShirtNumberAtomicSwap({
      federationId: 'fed-1',
      seasonId: 'season-1',
      clubId: 'club-1',
      playerId: 'p-1',
      newShirtNumber: 10,
      tempFreeShirtNumber: 99,
      updatedAt: NOW,
    });

    expect(queryRawMock).toHaveBeenCalledTimes(1);
    expect(swapResult).toEqual({
      playerId: 'p-1',
      playerName: 'Goleiro',
      previousShirtNumber: 1,
      newShirtNumber: 10,
      swappedWithPlayerId: 'p-10',
      swappedWithPlayerName: 'Camisa Dez',
    });
    // Verifica sequência de 3 updates atômicos com federationId no where: occupant -> 99, target -> 10, occupant -> 1
    expect(updateMock).toHaveBeenNthCalledWith(1, {
      where: { id: 'cp-10', federationId: 'fed-1' },
      data: { shirtNumber: 99, updatedAt: NOW },
    });
    expect(updateMock).toHaveBeenNthCalledWith(2, {
      where: { id: 'cp-1', federationId: 'fed-1' },
      data: { shirtNumber: 10, updatedAt: NOW },
    });
    expect(updateMock).toHaveBeenNthCalledWith(3, {
      where: { id: 'cp-10', federationId: 'fed-1' },
      data: { shirtNumber: 1, updatedAt: NOW },
    });

    // Quando todas as camisas 1..99 estão ocupadas -> NO_TEMP_SHIRT_AVAILABLE
    findManyMock.mockResolvedValueOnce(
      Array.from({ length: 99 }, (_, i) => ({
        id: `cp-${i + 1}`,
        playerId: `p-${i + 1}`,
        shirtNumber: i + 1,
        player: { name: `Atleta ${i + 1}` },
      })),
    );
    await expect(
      repo.updatePlayerShirtNumberAtomicSwap({
        federationId: 'fed-1',
        seasonId: 'season-1',
        clubId: 'club-1',
        playerId: 'p-1',
        newShirtNumber: 10,
        tempFreeShirtNumber: null,
        updatedAt: NOW,
      }),
    ).rejects.toThrow(DomainError);

    const listingRes = await repo.updatePlayerTransferListing({
      federationId: 'fed-1',
      seasonId: 'season-1',
      clubId: 'club-1',
      playerId: 'p-1',
      transferListing: 'for_loan',
      updatedAt: NOW,
    });
    expect(listingRes).toEqual({ previousListing: 'none' });
    expect(updateMock).toHaveBeenLastCalledWith({
      where: { id: 'cp-1', federationId: 'fed-1' },
      data: { transferListing: 'for_loan', updatedAt: NOW },
    });

    // syncClubPlayerOptSlots respeita limite PES6_OPT_SLOT_MAX (31 -> máx 32 slots)
    await repo.syncClubPlayerOptSlots({
      federationId: 'fed-1',
      seasonId: 'season-1',
      clubId: 'club-1',
      orderedPlayerIds: Array.from({ length: 35 }, (_, i) => `p-${i + 1}`),
      updatedAt: NOW,
    });
    expect(clubPlayerUpdateManyMock).toHaveBeenCalledTimes(32);
    expect(clubPlayerUpdateManyMock).toHaveBeenLastCalledWith({
      where: {
        federationId: 'fed-1',
        seasonId: 'season-1',
        clubId: 'club-1',
        playerId: 'p-32',
      },
      data: { optSlotIndex: 31, updatedAt: NOW },
    });
  });

  it('FED-MEM-02 / PLT-TEN-02: PrismaSquadFederationReadAdapter lê colunas canônicas, ordena clubes, valida corrupção e formata auditoria', async () => {
    const federationFindUnique = jest.fn();
    const seasonFindMany = jest.fn();
    const seasonClubFindMany = jest.fn();
    const federationMemberFindMany = jest.fn();
    const optionFileSnapshotFindUnique = jest.fn();
    const auditLogFindMany = jest.fn();
    const userFindMany = jest.fn();

    const prismaStub = {
      federation: { findUnique: federationFindUnique },
      season: { findMany: seasonFindMany },
      seasonClub: { findMany: seasonClubFindMany },
      federationMember: { findMany: federationMemberFindMany },
      optionFileSnapshot: { findUnique: optionFileSnapshotFindUnique },
      auditLog: { findMany: auditLogFindMany },
      user: { findMany: userFindMany },
    } as unknown as PrismaService;

    const adapter = new PrismaSquadFederationReadAdapter(prismaStub);

    // 1. findFederationMeta com modos válidos (self_pick, admin_assign, club_draw)
    for (const mode of ['self_pick', 'admin_assign', 'club_draw'] as const) {
      federationFindUnique.mockResolvedValueOnce({
        id: 'fed-1',
        name: 'Liga PES 6',
        slug: 'liga-pes-6',
        currencySymbol: '€',
        optSnapshotId: 'snap-1',
        clubAssignmentMode: mode,
        clubAssignmentPolicy: { hidePreDrawnRoster: true },
      });
      const meta = await adapter.findFederationMeta('fed-1');
      expect(meta).toMatchObject({
        id: 'fed-1',
        assignmentMode: mode,
        hidePreDrawnRoster: true,
      });
    }

    // Modo corrompido -> DomainError (sem fallback silencioso!)
    federationFindUnique.mockResolvedValueOnce({
      id: 'fed-1',
      name: 'Liga PES 6',
      slug: 'liga-pes-6',
      currencySymbol: '€',
      optSnapshotId: null,
      clubAssignmentMode: 'legacy_invalid_mode',
      clubAssignmentPolicy: {},
    });
    await expect(adapter.findFederationMeta('fed-1')).rejects.toThrow(
      DomainError,
    );

    // 2. listSeasonsByFederation válido e rejeição de status corrompido
    seasonFindMany.mockResolvedValueOnce([
      {
        id: 'season-1',
        number: 1,
        name: 'Temporada 1',
        status: 'active',
        draftConfig: { executionTiming: 'pre_deploy' },
        financesConfig: { salariesEnabled: true },
        setupConfig: {},
        updatedAt: NOW,
      },
    ]);
    const seasons = await adapter.listSeasonsByFederation('fed-1');
    expect(seasons).toHaveLength(1);
    expect(seasons[0].status).toBe('active');
    expect(seasons[0].updatedAt).toBe(NOW);

    seasonFindMany.mockResolvedValueOnce([
      {
        id: 'season-bad',
        number: 2,
        name: 'Corrompida',
        status: 'drafting',
        draftConfig: {},
        financesConfig: {},
        setupConfig: {},
        updatedAt: NOW,
      },
    ]);
    await expect(adapter.listSeasonsByFederation('fed-1')).rejects.toThrow(
      DomainError,
    );

    // 3. listSeasonClubs vincula técnicos e ordena por divisionLevel ASC, name ASC
    seasonClubFindMany.mockResolvedValueOnce([
      {
        clubId: 'club-b',
        initialBudget: 50_000_000n,
        club: {
          optClubIndex: 1,
          name: 'Zebra FC',
          abbreviation: 'ZEB',
          primaryColor: null,
          secondaryColor: null,
          logoUrl: null,
          isEconomyFrozen: true,
        },
        divisionCompetition: { id: 'div-2', name: 'Série B', divisionLevel: 2 },
      },
      {
        clubId: 'club-a',
        initialBudget: 100_000_000n,
        club: {
          optClubIndex: 0,
          name: 'Arsenal',
          abbreviation: 'ARS',
          primaryColor: '#ef4444',
          secondaryColor: '#ffffff',
          logoUrl: null,
          isEconomyFrozen: false,
        },
        divisionCompetition: { id: 'div-1', name: 'Série A', divisionLevel: 1 },
      },
    ]);
    federationMemberFindMany.mockResolvedValueOnce([
      {
        clubId: 'club-a',
        role: FederationMemberRole.MEMBER,
        user: { id: 'user-1', name: 'Técnico 1', username: 'tec1' },
      },
    ]);
    const clubs = await adapter.listSeasonClubs('fed-1', 'season-1');
    expect(clubs.map((c) => c.clubId)).toEqual(['club-a', 'club-b']);
    expect(clubs[0].managerUsername).toBe('tec1');
    expect(clubs[1].managerUsername).toBeNull();

    // 4. findOptClubFormation
    optionFileSnapshotFindUnique.mockResolvedValueOnce({
      formationsJson: [{ optClubIndex: 10, strategyAuto: true }],
    });
    expect(
      await adapter.findOptClubFormation({
        optSnapshotId: 'snap-1',
        optClubIndex: 10,
      }),
    ).toMatchObject({ optClubIndex: 10, strategyAuto: true });

    optionFileSnapshotFindUnique.mockResolvedValueOnce({
      formationsJson: null,
    });
    expect(
      await adapter.findOptClubFormation({
        optSnapshotId: 'snap-1',
        optClubIndex: 99,
      }),
    ).toBeNull();

    // 5. listRecentSquadAuditLogs formata resumo e resolve nome do ator / Sistema
    auditLogFindMany.mockResolvedValueOnce([
      {
        id: 'log-1',
        action: 'SQUAD_TACTICS_UPDATED',
        actorUserId: 'user-1',
        after: { activePlanId: 'plan_b', formationId: '4-3-3 A' },
        createdAt: NOW,
      },
      {
        id: 'log-2',
        action: 'SQUAD_SHIRT_NUMBER_UPDATED',
        actorUserId: null,
        after: {
          playerName: 'Adriano',
          shirtNumber: 10,
          swappedWithPlayerName: 'Ronaldo',
        },
        createdAt: NOW,
      },
    ]);
    userFindMany.mockResolvedValueOnce([{ id: 'user-1', name: 'Técnico 1' }]);
    const logs = await adapter.listRecentSquadAuditLogs({
      federationId: 'fed-1',
      clubId: 'club-a',
      limit: 12,
    });
    expect(logs).toEqual([
      {
        id: 'log-1',
        action: 'SQUAD_TACTICS_UPDATED',
        actorName: 'Técnico 1',
        summary: 'Tática atualizada (PLAN_B · 4-3-3 A).',
        timestampIso: NOW.toISOString(),
      },
      {
        id: 'log-2',
        action: 'SQUAD_SHIRT_NUMBER_UPDATED',
        actorName: 'Sistema',
        summary: 'Adriano assumiu a camisa #10 (troca com Ronaldo).',
        timestampIso: NOW.toISOString(),
      },
    ]);
  });

  it('valida limites exatos e casos negativos estruturais dos DTOs HTTP (camisa, vitrine, plano, expectedVersion e tática 364B)', async () => {
    const shirt0 = plainToInstance(UpdatePlayerShirtNumberRequestDto, {
      shirtNumber: 0,
    });
    const shirt1 = plainToInstance(UpdatePlayerShirtNumberRequestDto, {
      shirtNumber: 1,
    });
    const shirt99 = plainToInstance(UpdatePlayerShirtNumberRequestDto, {
      shirtNumber: 99,
    });
    const shirt100 = plainToInstance(UpdatePlayerShirtNumberRequestDto, {
      shirtNumber: 100,
    });

    expect((await validate(shirt0)).length).toBeGreaterThan(0);
    expect(await validate(shirt1)).toHaveLength(0);
    expect(await validate(shirt99)).toHaveLength(0);
    expect((await validate(shirt100)).length).toBeGreaterThan(0);

    const badListing = plainToInstance(UpdatePlayerTransferListingRequestDto, {
      transferListing: 'released',
    });
    const okListing = plainToInstance(UpdatePlayerTransferListingRequestDto, {
      transferListing: 'for_sale',
    });
    expect((await validate(badListing)).length).toBeGreaterThan(0);
    expect(await validate(okListing)).toHaveLength(0);

    const badSwitch = plainToInstance(SwitchActiveGamePlanRequestDto, {
      activePlanId: 'plan_z',
      expectedVersion: 1,
    });
    const missingVersionSwitch = plainToInstance(
      SwitchActiveGamePlanRequestDto,
      {
        activePlanId: 'plan_b',
      },
    );
    const okSwitch = plainToInstance(SwitchActiveGamePlanRequestDto, {
      activePlanId: 'plan_b',
      expectedVersion: 2,
    });
    expect((await validate(badSwitch)).length).toBeGreaterThan(0);
    expect((await validate(missingVersionSwitch)).length).toBeGreaterThan(0);
    expect(await validate(okSwitch)).toHaveLength(0);

    const validPlan = makeDomainPlan().toSnapshotData();
    const okTactics = plainToInstance(UpdateClubTacticsRequestDto, {
      expectedVersion: 1,
      ...validPlan,
    });
    expect(await validate(okTactics)).toHaveLength(0);

    // Casos negativos de borda HTTP: expectedVersion ausente, plans ausente, slots com null, starter vazio
    const missingVersionTactics = plainToInstance(UpdateClubTacticsRequestDto, {
      ...validPlan,
    });
    expect((await validate(missingVersionTactics)).length).toBeGreaterThan(0);

    const missingPlansTactics = plainToInstance(UpdateClubTacticsRequestDto, {
      expectedVersion: 1,
      ...validPlan,
      plans: undefined,
    });
    expect((await validate(missingPlansTactics)).length).toBeGreaterThan(0);

    const nullSlotTactics = plainToInstance(UpdateClubTacticsRequestDto, {
      expectedVersion: 1,
      ...validPlan,
      plans: {
        ...validPlan.plans,
        plan_a: {
          ...validPlan.plans.plan_a,
          slots: [null, ...validPlan.plans.plan_a.slots.slice(1)],
        },
      },
    });
    expect((await validate(nullSlotTactics)).length).toBeGreaterThan(0);

    const emptyStarterTactics = plainToInstance(UpdateClubTacticsRequestDto, {
      expectedVersion: 1,
      ...validPlan,
      starterPlayerIds: ['', ...validPlan.starterPlayerIds.slice(1)],
    });
    expect((await validate(emptyStarterTactics)).length).toBeGreaterThan(0);
  });

  it('FederationSquadController delega todos os 5 endpoints usando federationId e role do contexto autenticado', async () => {
    const getSquad = { execute: jest.fn().mockResolvedValue({ ok: true }) };
    const updateTactics = {
      execute: jest.fn().mockResolvedValue({ version: 2 }),
    };
    const switchPlan = {
      execute: jest.fn().mockResolvedValue({ activePlanId: 'plan_b' }),
    };
    const updateShirt = {
      execute: jest.fn().mockResolvedValue({ shirtNumber: 10 }),
    };
    const updateListing = {
      execute: jest.fn().mockResolvedValue({ transferListing: 'for_sale' }),
    };

    const controller = new FederationSquadController(
      getSquad as unknown as GetClubSquadUseCase,
      updateTactics as unknown as UpdateClubTacticsUseCase,
      switchPlan as unknown as SwitchActiveGamePlanUseCase,
      updateShirt as unknown as UpdatePlayerShirtNumberUseCase,
      updateListing as unknown as UpdatePlayerTransferListingUseCase,
    );

    const access = {
      federationId: 'fed-1',
      memberId: 'mem-1',
      userId: 'user-1',
      role: FederationMemberRole.MEMBER,
      memberStatus: 'bound' as const,
      clubId: 'club-1',
    };
    const user = {
      id: 'user-1',
      email: 't1@legacy.gg',
      name: 'Tec 1',
      username: 'tec1',
      role: 'USER' as const,
      sessionId: 'sess-1',
    };

    await controller.getClubSquad(access, { clubId: 'club-1' });
    expect(getSquad.execute).toHaveBeenCalledWith({
      federationId: 'fed-1',
      viewerRole: FederationMemberRole.MEMBER,
      viewerClubId: 'club-1',
      clubId: 'club-1',
      seasonId: undefined,
    });

    const validPlan = makeDomainPlan().toSnapshotData();
    await controller.updateTactics(
      access,
      user,
      'club-1',
      { expectedVersion: 1, ...validPlan },
      '127.0.0.1',
    );
    expect(updateTactics.execute).toHaveBeenCalledWith(
      expect.objectContaining({
        federationId: 'fed-1',
        clubId: 'club-1',
        actorUserId: 'user-1',
        actorRole: FederationMemberRole.MEMBER,
        actorClubId: 'club-1',
        expectedVersion: 1,
        ipAddress: '127.0.0.1',
      }),
    );

    await controller.switchActivePlan(
      access,
      user,
      'club-1',
      { activePlanId: 'plan_b', expectedVersion: 2 },
      '127.0.0.1',
    );
    expect(switchPlan.execute).toHaveBeenCalledWith(
      expect.objectContaining({
        federationId: 'fed-1',
        clubId: 'club-1',
        activePlanId: 'plan_b',
        expectedVersion: 2,
        actorUserId: 'user-1',
      }),
    );

    await controller.updateShirtNumber(
      access,
      user,
      'club-1',
      'p-1',
      { shirtNumber: 10 },
      '127.0.0.1',
    );
    expect(updateShirt.execute).toHaveBeenCalledWith(
      expect.objectContaining({
        federationId: 'fed-1',
        clubId: 'club-1',
        playerId: 'p-1',
        shirtNumber: 10,
        actorUserId: 'user-1',
      }),
    );

    await controller.updateTransferListing(
      access,
      user,
      'club-1',
      'p-1',
      { transferListing: 'for_sale' },
      '127.0.0.1',
    );
    expect(updateListing.execute).toHaveBeenCalledWith(
      expect.objectContaining({
        federationId: 'fed-1',
        clubId: 'club-1',
        playerId: 'p-1',
        transferListing: 'for_sale',
        actorUserId: 'user-1',
      }),
    );
  });

  it('SquadModule compila e resolve todos os bindings e exports de DI sem banco real', async () => {
    const prismaStub = { $connect: jest.fn() };
    const moduleRef = await Test.createTestingModule({
      imports: [
        TestEnvModule,
        SharedKernelModule,
        SecurityModule.forRoot(),
        AuditModule,
        OutboxModule,
        SquadModule,
      ],
    })
      .overrideProvider('PRISMA_REAL_CLIENT')
      .useValue(prismaStub)
      .overrideProvider(PrismaService)
      .useValue(prismaStub)
      .compile();

    expect(moduleRef.get(SquadGamePlanRepository)).toBeInstanceOf(
      PrismaSquadGamePlanRepository,
    );
    expect(moduleRef.get(SquadFederationReadPort)).toBeInstanceOf(
      PrismaSquadFederationReadAdapter,
    );
    expect(moduleRef.get(InitializeClubSquadGamePlansUseCase)).toBeInstanceOf(
      InitializeClubSquadGamePlansUseCase,
    );
    expect(moduleRef.get(GetClubSquadUseCase)).toBeInstanceOf(
      GetClubSquadUseCase,
    );
    expect(moduleRef.get(UpdateClubTacticsUseCase)).toBeInstanceOf(
      UpdateClubTacticsUseCase,
    );
    expect(moduleRef.get(SwitchActiveGamePlanUseCase)).toBeInstanceOf(
      SwitchActiveGamePlanUseCase,
    );
    expect(moduleRef.get(UpdatePlayerShirtNumberUseCase)).toBeInstanceOf(
      UpdatePlayerShirtNumberUseCase,
    );
    expect(moduleRef.get(UpdatePlayerTransferListingUseCase)).toBeInstanceOf(
      UpdatePlayerTransferListingUseCase,
    );
    expect(moduleRef.get(FederationSquadController)).toBeInstanceOf(
      FederationSquadController,
    );

    await moduleRef.close();
  });
});
