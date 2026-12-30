import { RecordAuditLogUseCase } from 'src/modules/audit/application/use-cases/record-audit-log/record-audit-log.use-case';
import { TransactionManagerService } from 'src/shared/application/database/protocols/transaction-manager.protocol';
import { FederationMemberRole } from 'src/shared/domain/enums/federation-member-role.enum';
import {
  PES6_ATTRIBUTE_99_KEYS,
  Pes6Attributes99,
  Pes6Position,
} from 'src/shared/domain/pes6/pes6-player.constants';
import { Clock } from 'src/shared/domain/protocols/clock.protocol';
import { Random } from 'src/shared/domain/protocols/random.protocol';
import { SquadGamePlan } from '../../domain/entities/squad-game-plan.entity';
import {
  SquadGamePlanRepository,
  SquadRosterPlayerRecord,
} from '../../domain/repositories/squad-game-plan.repository';
import { buildInitialSquadGamePlan364B } from '../../domain/services/pes6-tactics.service';
import {
  InvalidShirtNumberError,
  InvalidTransferListingError,
  SquadClubEconomyFrozenError,
  SquadClubNotFoundError,
  SquadDraftPendingError,
  SquadEditForbiddenError,
  SquadFederationNotFoundError,
  SquadInsufficientPlayersError,
  SquadLoanedPlayerCannotBeListedError,
  SquadLoansDisabledError,
  SquadMarketClosedError,
  SquadPlayerNotFoundError,
  SquadRetiredPlayerCannotBeListedError,
  SquadSeasonReadOnlyError,
  SquadTacticsValidationError,
  SquadTacticsVersionConflictError,
} from '../errors/squad.errors';
import {
  SquadFederationMetaRecord,
  SquadFederationReadPort,
  SquadSeasonClubSummary,
  SquadSeasonRecord,
} from '../ports/squad-federation-read.port';
import { GetClubSquadUseCase } from './get-club-squad/get-club-squad.use-case';
import { InitializeClubSquadGamePlansUseCase } from './initialize-club-squad-game-plans/initialize-club-squad-game-plans.use-case';
import { PromotePrimaryGamePlanUseCase } from './promote-primary-game-plan/promote-primary-game-plan.use-case';
import { ReconcileClubGamePlansUseCase } from './reconcile-club-game-plans/reconcile-club-game-plans.use-case';
import { SwitchActiveGamePlanUseCase } from './switch-active-game-plan/switch-active-game-plan.use-case';
import { UpdateClubTacticsUseCase } from './update-club-tactics/update-club-tactics.use-case';
import { UpdatePlayerShirtNumberUseCase } from './update-player-shirt-number/update-player-shirt-number.use-case';
import { UpdatePlayerTransferListingUseCase } from './update-player-transfer-listing/update-player-transfer-listing.use-case';

const NOW = new Date('2026-12-14T12:00:00.000Z');

function makeAttrs99(): Pes6Attributes99 {
  const out = {} as Pes6Attributes99;
  for (const key of PES6_ATTRIBUTE_99_KEYS) {
    out[key] = 78;
  }
  return out;
}

function makeRosterRecords(count = 14): SquadRosterPlayerRecord[] {
  const positions: Pes6Position[] = [
    'GK',
    'CB',
    'CB',
    'SB',
    'SB',
    'DM',
    'SM',
    'SM',
    'AM',
    'CF',
    'CF',
    'GK',
    'CM',
    'CF',
  ];
  return Array.from({ length: count }, (_, idx) => {
    const pos = positions[idx % positions.length];
    return {
      clubPlayerId: `cp-${idx + 1}`,
      playerId: `p-${idx + 1}`,
      optPlayerId: 100 + idx,
      optSlotIndex: idx,
      shirtNumber: idx + 1,
      acquiredPrice: 5_000_000n,
      salary: 100_000n,
      isPreAllocated: false,
      isOnLoan: false,
      loanFromClubId: null,
      loanFromClubName: null,
      transferListing: idx === 12 ? 'for_sale' : 'none',
      closingOverall: null,
      closingAge: null,
      name: `Player ${idx + 1}`,
      shirtName: `P${idx + 1}`,
      originalClubName: 'FC Test',
      nationality: 'Brazil',
      nationalityCode: 45,
      age: 24,
      heightCm: 182,
      weightKg: 76,
      preferredFoot: 'R',
      favouredSide: 'S',
      injuryTolerance: 'B',
      registeredPosition: pos,
      playablePositions: [pos],
      basePlayablePositions: [pos],
      attributes99: makeAttrs99(),
      baseAttributes99: makeAttrs99(),
      attributes8: {
        condition: 6,
        consistency: 6,
        weakFootFrequency: 5,
        weakFootAccuracy: 5,
      },
      baseAttributes8: {
        condition: 6,
        consistency: 6,
        weakFootFrequency: 5,
        weakFootAccuracy: 5,
      },
      specialSkills: ['drible'],
      baseSpecialSkills: ['drible'],
      growthType: 4,
      retiringAtSeasonEnd: false,
      overall: 84 - idx,
      baseOverall: 84 - idx,
      isRetired: false,
    };
  });
}

function makePlanEntity(roster: SquadRosterPlayerRecord[]): SquadGamePlan {
  const data = buildInitialSquadGamePlan364B({
    roster: roster.map((p) => ({
      playerId: p.playerId,
      optSlotIndex: p.optSlotIndex,
      registeredPosition: p.registeredPosition,
      playablePositions: p.playablePositions,
      overall: p.overall,
      attributes99: p.attributes99,
    })),
  });
  return new SquadGamePlan(
    {
      federationId: 'fed-1',
      seasonId: 'season-1',
      clubId: 'club-1',
      ...data,
      version: 1,
      createdAt: NOW,
      updatedAt: NOW,
    },
    'sgp-1',
  );
}

describe('Squad Use Cases', () => {
  const clock: Clock = { now: () => NOW, nowMs: () => NOW.getTime() };
  let uuidSeq = 1;
  const random: Random = {
    next: () => 0.5,
    uuid: () => `uuid-${uuidSeq++}`,
    nextInt: () => 0,
    createSeeded: () => ({
      next: () => 0.5,
      nextInt: () => 0,
      shuffle: <T>(items: readonly T[]) => [...items],
    }),
  };

  const federationMeta: SquadFederationMetaRecord = {
    id: 'fed-1',
    name: 'Liga PES 6',
    slug: 'liga-pes-6',
    currencySymbol: '€',
    timezone: 'America/Sao_Paulo',
    optSnapshotId: 'snap-1',
    assignmentMode: 'self_pick',
    hidePreDrawnRoster: false,
  };

  const activeSeason: SquadSeasonRecord = {
    id: 'season-1',
    number: 1,
    name: 'Temporada 1',
    status: 'active',
    draftConfig: { executionTiming: 'pre_deploy', draftMode: 'balanced_auto' },
    financesConfig: {
      salariesEnabled: true,
      loanSalaryPayer: 'receiving_club',
      ovrReferenceValueEnabled: false,
    },
    operationsConfig: {
      loansEnabled: true,
      windowRegime: 'always_open',
      hasOpenEmergencyWindow: false,
      trainingEnabled: true,
      trainingAllowPositions: true,
    },
    setupConfig: {},
    updatedAt: NOW,
  };

  const seasonClubs: SquadSeasonClubSummary[] = [
    {
      clubId: 'club-1',
      optClubIndex: 0,
      name: 'Arsenal',
      abbreviation: 'ARS',
      primaryColor: '#ef4444',
      secondaryColor: '#ffffff',
      logoUrl: null,
      divisionId: 'div-1',
      divisionName: 'Série A',
      divisionLevel: 1,
      initialBudget: 100_000_000n,
      isEconomyFrozen: false,
      managerUserId: 'user-1',
      managerName: 'Técnico 1',
      managerUsername: 'tec1',
      managerRole: FederationMemberRole.MEMBER,
    },
    {
      clubId: 'club-2',
      optClubIndex: 1,
      name: 'Chelsea',
      abbreviation: 'CHE',
      primaryColor: '#2563eb',
      secondaryColor: '#ffffff',
      logoUrl: null,
      divisionId: 'div-1',
      divisionName: 'Série A',
      divisionLevel: 1,
      initialBudget: 100_000_000n,
      isEconomyFrozen: false,
      managerUserId: 'user-2',
      managerName: 'Técnico 2',
      managerUsername: 'tec2',
      managerRole: FederationMemberRole.MEMBER,
    },
  ];

  const txManager: TransactionManagerService = {
    execute: jest.fn(async <T>(cb: () => Promise<T>) => cb()),
  };

  const auditMock = () => ({
    execute: jest
      .fn<Promise<{ id: string; createdAt: Date }>, [Record<string, unknown>]>()
      .mockResolvedValue({
        id: 'audit-1',
        createdAt: NOW,
      }),
  });

  const readPortMock = (): jest.Mocked<SquadFederationReadPort> => ({
    findFederationMeta: jest.fn().mockResolvedValue(federationMeta),
    listSeasonsByFederation: jest.fn().mockResolvedValue([activeSeason]),
    listSeasonClubs: jest.fn().mockResolvedValue(seasonClubs),
    hasActiveDraftSession: jest.fn().mockResolvedValue(false),
    findOptClubFormation: jest.fn().mockResolvedValue(null),
    listRecentSquadAuditLogs: jest.fn().mockResolvedValue([]),
  });

  const repoMock = (): jest.Mocked<SquadGamePlanRepository> => ({
    create: jest.fn().mockResolvedValue(undefined),
    createMany: jest
      .fn()
      .mockImplementation((plans: SquadGamePlan[]) =>
        Promise.resolve(plans.map((p) => p.clubId)),
      ),
    findBySeasonAndClub: jest.fn().mockResolvedValue(null),
    saveWithVersion: jest.fn().mockResolvedValue(true),
    lockClubRosterForUpdate: jest.fn().mockResolvedValue(undefined),
    findClubRosterWithPlayers: jest.fn().mockResolvedValue(makeRosterRecords()),
    findLoanedOutPlayersForPayroll: jest.fn().mockResolvedValue([]),
    updatePlayerShirtNumberAtomicSwap: jest.fn().mockResolvedValue(null),
    lockAndFindClubPlayerForListing: jest.fn().mockResolvedValue({
      clubPlayerId: 'cp-1',
      playerId: 'p-1',
      playerName: 'Player 1',
      transferListing: 'none',
      isOnLoan: false,
      isRetired: false,
    }),
    savePlayerTransferListing: jest.fn().mockResolvedValue(undefined),
    syncClubPlayerOptSlots: jest.fn().mockResolvedValue(undefined),
  });

  beforeEach(() => {
    uuidSeq = 1;
    jest.clearAllMocks();
  });

  it('SQD-TAC-01 (A16-06): InitializeClubSquadGamePlansUseCase ignora clubes < 11 atletas e só sincroniza optSlotIndex de planos recém-criados', async () => {
    const repo = repoMock();
    repo.createMany.mockResolvedValueOnce(['club-1']);
    const useCase = new InitializeClubSquadGamePlansUseCase(
      repo,
      clock,
      random,
    );
    const fullRoster = makeRosterRecords(12).map((p) => ({
      playerId: p.playerId,
      optSlotIndex: p.optSlotIndex,
      registeredPosition: p.registeredPosition,
      playablePositions: p.playablePositions,
      overall: p.overall,
      attributes99: p.attributes99,
    }));

    const result = await useCase.execute({
      federationId: 'fed-1',
      seasonId: 'season-1',
      clubs: [
        { clubId: 'club-1', roster: fullRoster },
        { clubId: 'club-3', roster: fullRoster }, // já existia -> createMany não retorna club-3
        { clubId: 'club-2', roster: fullRoster.slice(0, 10) },
      ],
    });

    expect(result.createdCount).toBe(1);
    expect(repo.createMany.mock.calls).toHaveLength(1);
    // Apenas club-1 (efetivamente criado) tem optSlotIndex sobrescrito
    expect(repo.syncClubPlayerOptSlots.mock.calls).toHaveLength(1);
    expect(repo.syncClubPlayerOptSlots.mock.calls[0]?.[0]).toMatchObject({
      federationId: 'fed-1',
      seasonId: 'season-1',
      clubId: 'club-1',
    });
  });

  it('SQD-PLY-01 / FED-MEM-02 / T01-07 / A16-07: GetClubSquadUseCase é somente leitura, expõe timezone/curva/XI decimal e mascara apenas clubes vagos em self_pick cego', async () => {
    const readPort = readPortMock();
    const repo = repoMock();
    const roster = makeRosterRecords(14);
    repo.findClubRosterWithPlayers.mockResolvedValue(roster);
    repo.findBySeasonAndClub.mockResolvedValue(null);

    const useCase = new GetClubSquadUseCase(readPort, repo);

    const res = await useCase.execute({
      federationId: 'fed-1',
      viewerRole: FederationMemberRole.MEMBER,
      viewerClubId: 'club-1',
    });

    expect(repo.createMany.mock.calls).toHaveLength(0);
    expect(repo.create.mock.calls).toHaveLength(0);
    expect(res.federation.timezone).toBe('America/Sao_Paulo');
    expect(res.club.id).toBe('club-1');
    expect(res.viewer.canEdit).toBe(true);
    expect(res.roster).toHaveLength(14);
    expect(res.roster[0]).toMatchObject({
      growthType: 4,
      growthCurveId: 'standard',
      retiringAtSeasonEnd: false,
      basePlayablePositions: ['GK'],
    });
    expect(res.gamePlan?.id).toBe('virtual:season-1:club-1');
    expect(res.gamePlan?.version).toBe(0);
    expect(res.summary.totalPayrollPerRound).toBe(1_400_000);
    expect(res.summary.totalMarketValue).toBe(70_000_000);
    expect(res.summary.marketValueBasis).toBe('acquired_cost');
    expect(res.summary.listedForSaleCount).toBe(1);
    expect(res.summary.startersAverageOverall).toBeCloseTo(79.0, 1);

    // FED-MEM-02 (A16-02): oculta elenco de clube VAGO em balanced_auto + pre_deploy quando hidePreDrawnRoster = true em self_pick
    readPort.findFederationMeta.mockResolvedValueOnce({
      ...federationMeta,
      hidePreDrawnRoster: true,
      assignmentMode: 'self_pick',
    });
    readPort.listSeasonClubs.mockResolvedValueOnce([
      seasonClubs[0],
      {
        ...seasonClubs[1],
        managerUserId: null,
        managerName: null,
        managerUsername: null,
        managerRole: null,
      },
    ]);
    const maskedRes = await useCase.execute({
      federationId: 'fed-1',
      viewerRole: FederationMemberRole.MEMBER,
      viewerClubId: 'club-1',
      clubId: 'club-2',
    });
    expect(maskedRes.isRosterMasked).toBe(true);
    expect(maskedRes.roster).toEqual([]);
    expect(maskedRes.gamePlan).toBeNull();
    expect(maskedRes.viewer.canEdit).toBe(false);

    // FED-MEM-02: owner/admin nunca vê mascarado mesmo em clube vago
    readPort.findFederationMeta.mockResolvedValueOnce({
      ...federationMeta,
      hidePreDrawnRoster: true,
      assignmentMode: 'self_pick',
    });
    readPort.listSeasonClubs.mockResolvedValueOnce([
      seasonClubs[0],
      {
        ...seasonClubs[1],
        managerUserId: null,
        managerName: null,
        managerUsername: null,
        managerRole: null,
      },
    ]);
    const ownerRes = await useCase.execute({
      federationId: 'fed-1',
      viewerRole: FederationMemberRole.OWNER,
      viewerClubId: null,
      clubId: 'club-2',
    });
    expect(ownerRes.isRosterMasked).toBe(false);
    expect(ownerRes.roster).toHaveLength(14);

    // FED-MEM-02 (A16-02): clube já ocupado NÃO é mascarado em self_pick cego
    readPort.findFederationMeta.mockResolvedValueOnce({
      ...federationMeta,
      hidePreDrawnRoster: true,
      assignmentMode: 'self_pick',
    });
    const occupiedClubRes = await useCase.execute({
      federationId: 'fed-1',
      viewerRole: FederationMemberRole.MEMBER,
      viewerClubId: 'club-1',
      clubId: 'club-2',
    });
    expect(occupiedClubRes.isRosterMasked).toBe(false);
    expect(occupiedClubRes.roster).toHaveLength(14);

    // DRF-CFG-01 (A16-01): sessão ativa de draft bloqueia prancheta e edição
    readPort.hasActiveDraftSession.mockResolvedValueOnce(true);
    const liveDraftSessionRes = await useCase.execute({
      federationId: 'fed-1',
      viewerRole: FederationMemberRole.MEMBER,
      viewerClubId: 'club-1',
    });
    expect(liveDraftSessionRes.season.isLiveDraftPending).toBe(true);
    expect(liveDraftSessionRes.viewer.canEdit).toBe(false);
    expect(liveDraftSessionRes.gamePlan).toBeNull();

    // Federação inexistente -> 404
    readPort.findFederationMeta.mockResolvedValueOnce(null);
    await expect(
      useCase.execute({
        federationId: 'missing',
        viewerRole: FederationMemberRole.OWNER,
        viewerClubId: null,
      }),
    ).rejects.toThrow(SquadFederationNotFoundError);

    // Clube inexistente -> 404
    await expect(
      useCase.execute({
        federationId: 'fed-1',
        viewerRole: FederationMemberRole.OWNER,
        viewerClubId: null,
        clubId: 'club-999',
      }),
    ).rejects.toThrow(SquadClubNotFoundError);
  });

  it('FIN-SAL-01 / FIN-VAL-01 / A16-03 / A16-04 / T03-01: unifica folha sob origin_club, retorna null sem tabela OVR e suporta temporada finished histórica', async () => {
    const readPort = readPortMock();
    const repo = repoMock();

    // Cenário 1: origin_club + tabela OVR desativada + acquiredPrice = 0n
    readPort.listSeasonsByFederation.mockResolvedValueOnce([
      {
        ...activeSeason,
        financesConfig: {
          salariesEnabled: true,
          loanSalaryPayer: 'origin_club',
          ovrReferenceValueEnabled: false,
        },
      },
    ]);
    const roster = makeRosterRecords(12).map((p, idx) => ({
      ...p,
      acquiredPrice: 0n,
      isOnLoan: idx === 11,
      loanFromClubId: idx === 11 ? 'club-2' : null,
      loanFromClubName: idx === 11 ? 'Chelsea' : null,
    }));
    repo.findClubRosterWithPlayers.mockResolvedValueOnce(roster);
    // 1 atleta cedido pelo club-1 ao club-2 com salário 250k -> soma na folha do club-1!
    repo.findLoanedOutPlayersForPayroll.mockResolvedValueOnce([
      { playerId: 'p-out-1', overall: 87, salary: 250_000n },
    ]);

    const useCase = new GetClubSquadUseCase(readPort, repo);
    const res = await useCase.execute({
      federationId: 'fed-1',
      viewerRole: FederationMemberRole.MEMBER,
      viewerClubId: 'club-1',
    });

    // 11 próprios (100k cada = 1_100_000) + 1 emprestado recebido (0 na folha do receptor) + 1 cedido (250k) = 1_350_000
    expect(res.summary.totalPayrollPerRound).toBe(1_350_000);
    expect(res.roster[11]?.isSalaryPaidByOriginClub).toBe(true);
    expect(res.roster[11]?.salary).toBe(100_000);
    expect(res.roster[11]?.effectivePayrollSalary).toBe(0);
    // Sem tabela OVR e sem acquiredPrice -> null (zero tabela hardcoded!)
    expect(res.roster[0]?.marketValue).toBeNull();
    expect(res.summary.totalMarketValue).toBeNull();
    expect(res.summary.marketValueBasis).toBe('none');

    // Cenário 2 (A16-04): T1 finished + T2 active -> seleciona T1 explicitamente em modo histórico read-only
    const finishedSeason: SquadSeasonRecord = {
      ...activeSeason,
      id: 'season-old',
      number: 1,
      name: 'Temporada 1',
      status: 'finished',
    };
    const currentSeason: SquadSeasonRecord = {
      ...activeSeason,
      id: 'season-2',
      number: 2,
      name: 'Temporada 2',
      status: 'active',
    };
    readPort.listSeasonsByFederation.mockResolvedValueOnce([
      currentSeason,
      finishedSeason,
    ]);
    const closingRoster = makeRosterRecords(12).map((p) => ({
      ...p,
      overall: 80,
      closingOverall: 88,
      age: 29,
      closingAge: 28,
    }));
    repo.findClubRosterWithPlayers.mockResolvedValueOnce(closingRoster);

    const histRes = await useCase.execute({
      federationId: 'fed-1',
      viewerRole: FederationMemberRole.OWNER,
      viewerClubId: null,
      seasonId: 'season-old',
    });
    expect(histRes.season.id).toBe('season-old');
    expect(histRes.season.isReadOnly).toBe(true);
    expect(histRes.viewer.canEdit).toBe(false);
    expect(histRes.roster[0]?.overall).toBe(88);
    expect(histRes.roster[0]?.age).toBe(28);
    expect(readPort.listSeasonClubs.mock.calls.at(-1)).toEqual([
      'fed-1',
      'season-old',
      { isFinishedSeason: true },
    ]);
    expect(readPort.listRecentSquadAuditLogs.mock.calls.at(-1)).toEqual([
      {
        federationId: 'fed-1',
        clubId: 'club-1',
        seasonId: 'season-old',
        limit: 12,
      },
    ]);
  });

  it('SQD-TAC-01 / SQD-AUT-01: UpdateClubTacticsUseCase trava elenco, salva plano 364B, sincroniza optSlotIndex, grava auditoria com seasonId e trata erros', async () => {
    const readPort = readPortMock();
    const repo = repoMock();
    const audit = auditMock();
    const roster = makeRosterRecords(14);
    const existingPlan = makePlanEntity(roster);

    repo.findClubRosterWithPlayers.mockResolvedValue(roster);
    repo.findBySeasonAndClub.mockResolvedValue(existingPlan);

    const useCase = new UpdateClubTacticsUseCase(
      readPort,
      repo,
      audit as unknown as RecordAuditLogUseCase,
      txManager,
      clock,
      random,
    );

    // Comissário tentando editar clube alheio -> 403 SQD-AUT-01
    await expect(
      useCase.execute({
        federationId: 'fed-1',
        clubId: 'club-1',
        actorUserId: 'comm-1',
        actorRole: FederationMemberRole.COMMISSIONER,
        actorClubId: 'club-2',
        expectedVersion: 1,
        data: existingPlan.toSnapshotData(),
      }),
    ).rejects.toThrow(SquadEditForbiddenError);

    // Caminho feliz: técnico titular atualiza tática
    const nextData = existingPlan.toSnapshotData();
    nextData.activePlanId = 'plan_b';
    const saved = await useCase.execute({
      federationId: 'fed-1',
      clubId: 'club-1',
      actorUserId: 'user-1',
      actorName: 'Técnico 1',
      actorRole: FederationMemberRole.MEMBER,
      actorClubId: 'club-1',
      expectedVersion: 1,
      data: nextData,
    });

    expect(saved.activePlanId).toBe('plan_b');
    expect(saved.version).toBe(2);
    expect(saved.auditEntry).toMatchObject({
      id: 'audit-1',
      action: 'SQUAD_TACTICS_UPDATED',
      actorName: 'Técnico 1',
    });
    expect(repo.lockClubRosterForUpdate.mock.calls[0]?.[0]).toEqual({
      federationId: 'fed-1',
      seasonId: 'season-1',
      clubId: 'club-1',
    });
    expect(repo.saveWithVersion.mock.calls).toHaveLength(1);
    expect(repo.syncClubPlayerOptSlots.mock.calls).toHaveLength(1);
    expect(audit.execute.mock.calls[0]?.[0]).toMatchObject({
      action: 'SQUAD_TACTICS_UPDATED',
      after: { seasonId: 'season-1' },
    });

    // Conflito de versão otimista -> 409
    repo.findBySeasonAndClub.mockResolvedValueOnce(makePlanEntity(roster));
    await expect(
      useCase.execute({
        federationId: 'fed-1',
        clubId: 'club-1',
        actorUserId: 'user-1',
        actorRole: FederationMemberRole.MEMBER,
        actorClubId: 'club-1',
        expectedVersion: 99,
        data: nextData,
      }),
    ).rejects.toThrow(SquadTacticsVersionConflictError);

    // Primeiro salvamento (existing === null) exige expectedVersion = 0
    repo.findBySeasonAndClub.mockResolvedValueOnce(null);
    await expect(
      useCase.execute({
        federationId: 'fed-1',
        clubId: 'club-1',
        actorUserId: 'user-1',
        actorRole: FederationMemberRole.MEMBER,
        actorClubId: 'club-1',
        expectedVersion: 1,
        data: nextData,
      }),
    ).rejects.toThrow(SquadTacticsVersionConflictError);

    repo.findBySeasonAndClub.mockResolvedValueOnce(null);
    const createdFirst = await useCase.execute({
      federationId: 'fed-1',
      clubId: 'club-1',
      actorUserId: 'user-1',
      actorRole: FederationMemberRole.MEMBER,
      actorClubId: 'club-1',
      expectedVersion: 0,
      data: nextData,
    });
    expect(createdFirst.version).toBe(1);
    expect(repo.create.mock.calls).toHaveLength(1);

    // Elenco < 11 -> 422
    repo.findClubRosterWithPlayers.mockResolvedValueOnce(roster.slice(0, 8));
    await expect(
      useCase.execute({
        federationId: 'fed-1',
        clubId: 'club-1',
        actorUserId: 'user-1',
        actorRole: FederationMemberRole.MEMBER,
        actorClubId: 'club-1',
        expectedVersion: 1,
        data: nextData,
      }),
    ).rejects.toThrow(SquadInsufficientPlayersError);

    // Violação 364B -> 422
    const invalidData = makePlanEntity(roster).toSnapshotData();
    invalidData.starterPlayerIds = ['p-1'];
    await expect(
      useCase.execute({
        federationId: 'fed-1',
        clubId: 'club-1',
        actorUserId: 'user-1',
        actorRole: FederationMemberRole.MEMBER,
        actorClubId: 'club-1',
        expectedVersion: 1,
        data: invalidData,
      }),
    ).rejects.toThrow(SquadTacticsValidationError);

    // Sessão ativa de draft -> 422
    readPort.hasActiveDraftSession.mockResolvedValueOnce(true);
    await expect(
      useCase.execute({
        federationId: 'fed-1',
        clubId: 'club-1',
        actorUserId: 'user-1',
        actorRole: FederationMemberRole.MEMBER,
        actorClubId: 'club-1',
        expectedVersion: 1,
        data: nextData,
      }),
    ).rejects.toThrow(SquadDraftPendingError);

    // Temporada encerrada -> 422 read-only
    readPort.listSeasonsByFederation.mockResolvedValueOnce([
      { ...activeSeason, status: 'finished' },
    ]);
    await expect(
      useCase.execute({
        federationId: 'fed-1',
        clubId: 'club-1',
        actorUserId: 'user-1',
        actorRole: FederationMemberRole.MEMBER,
        actorClubId: 'club-1',
        expectedVersion: 1,
        data: nextData,
      }),
    ).rejects.toThrow(SquadSeasonReadOnlyError);
  });

  it('SQD-TAC-01 (D1, A16-05): PromotePrimaryGamePlanUseCase promove plan_b/plan_c para Plano A, grava auditoria e trata conflitos', async () => {
    const readPort = readPortMock();
    const repo = repoMock();
    const audit = auditMock();
    const existing = makePlanEntity(makeRosterRecords(14));
    repo.findBySeasonAndClub.mockResolvedValue(existing);

    const useCase = new PromotePrimaryGamePlanUseCase(
      readPort,
      repo,
      audit as unknown as RecordAuditLogUseCase,
      txManager,
      clock,
    );

    const promoted = await useCase.execute({
      federationId: 'fed-1',
      clubId: 'club-1',
      actorUserId: 'user-1',
      actorName: 'Técnico 1',
      actorRole: FederationMemberRole.MEMBER,
      actorClubId: 'club-1',
      sourcePlanId: 'plan_b',
      expectedVersion: 1,
    });

    expect(promoted.activePlanId).toBe('plan_a');
    expect(promoted.version).toBe(2);
    expect(promoted.auditEntry?.action).toBe('SQUAD_PRIMARY_PLAN_PROMOTED');
    expect(audit.execute).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'SQUAD_PRIMARY_PLAN_PROMOTED' }),
    );

    // Versão divergente -> 409
    repo.findBySeasonAndClub.mockResolvedValueOnce(
      makePlanEntity(makeRosterRecords(14)),
    );
    await expect(
      useCase.execute({
        federationId: 'fed-1',
        clubId: 'club-1',
        actorUserId: 'user-1',
        actorRole: FederationMemberRole.MEMBER,
        actorClubId: 'club-1',
        sourcePlanId: 'plan_c',
        expectedVersion: 99,
      }),
    ).rejects.toThrow(SquadTacticsVersionConflictError);

    // Sem permissão -> 403
    await expect(
      useCase.execute({
        federationId: 'fed-1',
        clubId: 'club-1',
        actorUserId: 'user-2',
        actorRole: FederationMemberRole.MEMBER,
        actorClubId: 'club-2',
        sourcePlanId: 'plan_b',
        expectedVersion: 1,
      }),
    ).rejects.toThrow(SquadEditForbiddenError);
  });

  it('SQD-TAC-01 (A16-06): ReconcileClubGamePlansUseCase reconcilia titulares removidos, sincroniza optSlotIndex e trata casos limite', async () => {
    const repo = repoMock();
    const fullRoster = makeRosterRecords(14);
    const plan = makePlanEntity(fullRoster);

    // Simula saída do titular p-10
    const updatedRoster = fullRoster.filter((p) => p.playerId !== 'p-10');
    repo.findBySeasonAndClub
      .mockResolvedValueOnce(plan)
      .mockResolvedValueOnce(null);
    repo.findClubRosterWithPlayers.mockResolvedValueOnce(updatedRoster);

    const useCase = new ReconcileClubGamePlansUseCase(repo, txManager, clock);
    const res = await useCase.execute({
      federationId: 'fed-1',
      seasonId: 'season-1',
      clubIds: ['club-2', 'club-1', 'club-1'],
    });

    expect(res.results).toEqual([
      {
        clubId: 'club-1',
        reconciled: true,
        replacedPlayerIds: ['p-10'],
        reason: 'updated',
      },
      {
        clubId: 'club-2',
        reconciled: false,
        replacedPlayerIds: [],
        reason: 'no_game_plan',
      },
    ]);
    expect(repo.saveWithVersion.mock.calls).toHaveLength(1);
    expect(repo.syncClubPlayerOptSlots.mock.calls).toHaveLength(1);
  });

  it('SQD-TAC-01: SwitchActiveGamePlanUseCase alterna plano ativo, grava auditoria e valida conflito de versão e draft pendente', async () => {
    const readPort = readPortMock();
    const repo = repoMock();
    const audit = auditMock();
    const existing = makePlanEntity(makeRosterRecords(14));
    repo.findBySeasonAndClub.mockResolvedValue(existing);

    const useCase = new SwitchActiveGamePlanUseCase(
      readPort,
      repo,
      audit as unknown as RecordAuditLogUseCase,
      txManager,
      clock,
    );

    const switched = await useCase.execute({
      federationId: 'fed-1',
      clubId: 'club-1',
      actorUserId: 'user-1',
      actorName: 'Técnico 1',
      actorRole: FederationMemberRole.MEMBER,
      actorClubId: 'club-1',
      activePlanId: 'plan_c',
      expectedVersion: 1,
    });
    expect(switched.activePlanId).toBe('plan_c');
    expect(switched.version).toBe(2);
    expect(switched.auditEntry?.action).toBe('SQUAD_ACTIVE_PLAN_SWITCHED');

    // Conflito no saveWithVersion -> 409
    repo.findBySeasonAndClub.mockResolvedValueOnce(
      makePlanEntity(makeRosterRecords(14)),
    );
    repo.saveWithVersion.mockResolvedValueOnce(false);
    await expect(
      useCase.execute({
        federationId: 'fed-1',
        clubId: 'club-1',
        actorUserId: 'user-1',
        actorRole: FederationMemberRole.MEMBER,
        actorClubId: 'club-1',
        activePlanId: 'plan_a',
        expectedVersion: 1,
      }),
    ).rejects.toThrow(SquadTacticsVersionConflictError);

    // Sem plano persistido -> draft pendente
    repo.findBySeasonAndClub.mockResolvedValueOnce(null);
    await expect(
      useCase.execute({
        federationId: 'fed-1',
        clubId: 'club-1',
        actorUserId: 'user-1',
        actorRole: FederationMemberRole.MEMBER,
        actorClubId: 'club-1',
        activePlanId: 'plan_a',
        expectedVersion: 1,
      }),
    ).rejects.toThrow(SquadDraftPendingError);
  });

  it('SQD-ELE-02: UpdatePlayerShirtNumberUseCase realiza troca atômica sob lock, grava auditoria com seasonId, garante idempotência e rejeita fora de 1..99', async () => {
    const readPort = readPortMock();
    const repo = repoMock();
    const audit = auditMock();

    const useCase = new UpdatePlayerShirtNumberUseCase(
      readPort,
      repo,
      audit as unknown as RecordAuditLogUseCase,
      txManager,
      clock,
    );

    await expect(
      useCase.execute({
        federationId: 'fed-1',
        clubId: 'club-1',
        playerId: 'p-1',
        shirtNumber: 0,
        actorUserId: 'user-1',
        actorRole: FederationMemberRole.MEMBER,
        actorClubId: 'club-1',
      }),
    ).rejects.toThrow(InvalidShirtNumberError);

    await expect(
      useCase.execute({
        federationId: 'fed-1',
        clubId: 'club-1',
        playerId: 'p-1',
        shirtNumber: 100,
        actorUserId: 'user-1',
        actorRole: FederationMemberRole.MEMBER,
        actorClubId: 'club-1',
      }),
    ).rejects.toThrow(InvalidShirtNumberError);

    // Mesmo número atual -> idempotente
    repo.updatePlayerShirtNumberAtomicSwap.mockResolvedValueOnce({
      playerId: 'p-1',
      playerName: 'Player 1',
      previousShirtNumber: 1,
      newShirtNumber: 1,
      swappedWithPlayerId: null,
      swappedWithPlayerName: null,
    });
    const sameRes = await useCase.execute({
      federationId: 'fed-1',
      clubId: 'club-1',
      playerId: 'p-1',
      shirtNumber: 1,
      actorUserId: 'user-1',
      actorRole: FederationMemberRole.MEMBER,
      actorClubId: 'club-1',
    });
    expect(sameRes.shirtNumber).toBe(1);
    expect(audit.execute).not.toHaveBeenCalled();

    // Troca atômica com jogador #10 -> grava auditoria e retorna auditEntry
    repo.updatePlayerShirtNumberAtomicSwap.mockResolvedValueOnce({
      playerId: 'p-1',
      playerName: 'Player 1',
      previousShirtNumber: 1,
      newShirtNumber: 10,
      swappedWithPlayerId: 'p-10',
      swappedWithPlayerName: 'Player 10',
    });
    const swapped = await useCase.execute({
      federationId: 'fed-1',
      clubId: 'club-1',
      playerId: 'p-1',
      shirtNumber: 10,
      actorUserId: 'user-1',
      actorName: 'Técnico 1',
      actorRole: FederationMemberRole.MEMBER,
      actorClubId: 'club-1',
    });
    expect(swapped.swappedWithPlayerId).toBe('p-10');
    expect(swapped.auditEntry?.action).toBe('SQUAD_SHIRT_NUMBER_UPDATED');
    expect(audit.execute.mock.calls[0]?.[0]).toMatchObject({
      action: 'SQUAD_SHIRT_NUMBER_UPDATED',
      after: { seasonId: 'season-1' },
    });

    // Jogador não pertence ao clube -> 404
    repo.updatePlayerShirtNumberAtomicSwap.mockResolvedValueOnce(null);
    await expect(
      useCase.execute({
        federationId: 'fed-1',
        clubId: 'club-1',
        playerId: 'missing-player',
        shirtNumber: 20,
        actorUserId: 'user-1',
        actorRole: FederationMemberRole.MEMBER,
        actorClubId: 'club-1',
      }),
    ).rejects.toThrow(SquadPlayerNotFoundError);
  });

  it('MKT-LOA-01 / MKT-TRF-02 / FED-MEM-07 / SQD-AUT-01 (A10-04, A16-01, D3): UpdatePlayerTransferListingUseCase aplica todas as travas sob FOR UPDATE', async () => {
    const readPort = readPortMock();
    const repo = repoMock();
    const audit = auditMock();

    const useCase = new UpdatePlayerTransferListingUseCase(
      readPort,
      repo,
      audit as unknown as RecordAuditLogUseCase,
      txManager,
      clock,
    );

    // Enum inválido
    await expect(
      useCase.execute({
        federationId: 'fed-1',
        clubId: 'club-1',
        playerId: 'p-1',
        transferListing: 'invalid' as unknown as 'none',
        actorUserId: 'user-1',
        actorRole: FederationMemberRole.MEMBER,
        actorClubId: 'club-1',
      }),
    ).rejects.toThrow(InvalidTransferListingError);

    // Economia congelada bloqueia listagem != none (D3)
    readPort.listSeasonClubs.mockResolvedValueOnce([
      { ...seasonClubs[0], isEconomyFrozen: true },
      seasonClubs[1],
    ]);
    await expect(
      useCase.execute({
        federationId: 'fed-1',
        clubId: 'club-1',
        playerId: 'p-1',
        transferListing: 'for_sale',
        actorUserId: 'owner-1',
        actorRole: FederationMemberRole.OWNER,
        actorClubId: null,
      }),
    ).rejects.toThrow(SquadClubEconomyFrozenError);

    // Mercado fechado sem janela de emergência bloqueia listagem
    readPort.listSeasonsByFederation.mockResolvedValueOnce([
      {
        ...activeSeason,
        operationsConfig: {
          loansEnabled: true,
          windowRegime: 'closed',
          hasOpenEmergencyWindow: false,
        },
      },
    ]);
    await expect(
      useCase.execute({
        federationId: 'fed-1',
        clubId: 'club-1',
        playerId: 'p-1',
        transferListing: 'for_sale',
        actorUserId: 'user-1',
        actorRole: FederationMemberRole.MEMBER,
        actorClubId: 'club-1',
      }),
    ).rejects.toThrow(SquadMarketClosedError);

    // Empréstimos desativados bloqueia for_loan
    readPort.listSeasonsByFederation.mockResolvedValueOnce([
      {
        ...activeSeason,
        operationsConfig: {
          loansEnabled: false,
          windowRegime: 'always_open',
        },
      },
    ]);
    await expect(
      useCase.execute({
        federationId: 'fed-1',
        clubId: 'club-1',
        playerId: 'p-1',
        transferListing: 'for_loan',
        actorUserId: 'user-1',
        actorRole: FederationMemberRole.MEMBER,
        actorClubId: 'club-1',
      }),
    ).rejects.toThrow(SquadLoansDisabledError);

    // Atleta emprestado bloqueia listagem
    repo.lockAndFindClubPlayerForListing.mockResolvedValueOnce({
      clubPlayerId: 'cp-2',
      playerId: 'p-2',
      playerName: 'Loaned Player',
      transferListing: 'none',
      isOnLoan: true,
      isRetired: false,
    });
    await expect(
      useCase.execute({
        federationId: 'fed-1',
        clubId: 'club-1',
        playerId: 'p-2',
        transferListing: 'for_sale',
        actorUserId: 'user-1',
        actorRole: FederationMemberRole.MEMBER,
        actorClubId: 'club-1',
      }),
    ).rejects.toThrow(SquadLoanedPlayerCannotBeListedError);

    // Atleta aposentado bloqueia listagem
    repo.lockAndFindClubPlayerForListing.mockResolvedValueOnce({
      clubPlayerId: 'cp-3',
      playerId: 'p-3',
      playerName: 'Retired Player',
      transferListing: 'none',
      isOnLoan: false,
      isRetired: true,
    });
    await expect(
      useCase.execute({
        federationId: 'fed-1',
        clubId: 'club-1',
        playerId: 'p-3',
        transferListing: 'for_sale',
        actorUserId: 'user-1',
        actorRole: FederationMemberRole.MEMBER,
        actorClubId: 'club-1',
      }),
    ).rejects.toThrow(SquadRetiredPlayerCannotBeListedError);

    // Caminho feliz com janela de emergência aberta + auditoria com playerName e seasonId
    readPort.listSeasonsByFederation.mockResolvedValueOnce([
      {
        ...activeSeason,
        operationsConfig: {
          loansEnabled: true,
          windowRegime: 'closed',
          hasOpenEmergencyWindow: true,
        },
      },
    ]);
    const res = await useCase.execute({
      federationId: 'fed-1',
      clubId: 'club-1',
      playerId: 'p-1',
      transferListing: 'for_sale',
      actorUserId: 'user-1',
      actorName: 'Técnico 1',
      actorRole: FederationMemberRole.MEMBER,
      actorClubId: 'club-1',
    });

    expect(res).toMatchObject({
      playerId: 'p-1',
      previousTransferListing: 'none',
      transferListing: 'for_sale',
      auditEntry: {
        id: 'audit-1',
        action: 'SQUAD_TRANSFER_LISTING_UPDATED',
        actorName: 'Técnico 1',
      },
    });
    expect(repo.savePlayerTransferListing.mock.calls[0]?.[0]).toEqual({
      federationId: 'fed-1',
      clubPlayerId: 'cp-1',
      transferListing: 'for_sale',
      updatedAt: NOW,
    });

    // Jogador ausente -> 404
    repo.lockAndFindClubPlayerForListing.mockResolvedValueOnce(null);
    await expect(
      useCase.execute({
        federationId: 'fed-1',
        clubId: 'club-1',
        playerId: 'missing',
        transferListing: 'for_loan',
        actorUserId: 'user-1',
        actorRole: FederationMemberRole.MEMBER,
        actorClubId: 'club-1',
      }),
    ).rejects.toThrow(SquadPlayerNotFoundError);
  });
});
