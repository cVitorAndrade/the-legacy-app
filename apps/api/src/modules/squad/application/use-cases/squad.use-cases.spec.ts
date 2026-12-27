import { RecordAuditLogUseCase } from 'src/modules/audit/application/use-cases/record-audit-log/record-audit-log.use-case';
import { EnqueueOutboxEventUseCase } from 'src/modules/outbox/application/use-cases/enqueue-outbox-event/enqueue-outbox-event.use-case';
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
  SquadClubNotFoundError,
  SquadDraftPendingError,
  SquadEditForbiddenError,
  SquadFederationNotFoundError,
  SquadInsufficientPlayersError,
  SquadPlayerNotFoundError,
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
      releaseClause: null,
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
    financesConfig: { salariesEnabled: true },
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

  const readPortMock = (): jest.Mocked<SquadFederationReadPort> => ({
    findFederationMeta: jest.fn().mockResolvedValue(federationMeta),
    listSeasonsByFederation: jest.fn().mockResolvedValue([activeSeason]),
    listSeasonClubs: jest.fn().mockResolvedValue(seasonClubs),
    findOptClubFormation: jest.fn().mockResolvedValue(null),
    listRecentSquadAuditLogs: jest.fn().mockResolvedValue([]),
  });

  const repoMock = (): jest.Mocked<SquadGamePlanRepository> => ({
    create: jest.fn().mockResolvedValue(undefined),
    createMany: jest.fn().mockResolvedValue(undefined),
    findBySeasonAndClub: jest.fn().mockResolvedValue(null),
    saveWithVersion: jest.fn().mockResolvedValue(true),
    findClubRosterWithPlayers: jest.fn().mockResolvedValue(makeRosterRecords()),
    updatePlayerShirtNumberAtomicSwap: jest.fn().mockResolvedValue(null),
    updatePlayerTransferListing: jest.fn().mockResolvedValue(null),
    syncClubPlayerOptSlots: jest.fn().mockResolvedValue(undefined),
  });

  beforeEach(() => {
    uuidSeq = 1;
    jest.clearAllMocks();
  });

  it('SQD-TAC-01: InitializeClubSquadGamePlansUseCase ignora clubes com < 11 atletas e cria planos em lote', async () => {
    const repo = repoMock();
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
        { clubId: 'club-2', roster: fullRoster.slice(0, 10) },
      ],
    });

    expect(result.createdCount).toBe(1);
    expect(repo.createMany.mock.calls).toHaveLength(1);
    const createdPlan = repo.createMany.mock.calls[0][0][0];
    expect(createdPlan.clubId).toBe('club-1');
    expect(repo.syncClubPlayerOptSlots.mock.calls).toHaveLength(1);
    const syncCall = repo.syncClubPlayerOptSlots.mock.calls[0][0];
    expect(syncCall.federationId).toBe('fed-1');
    expect(syncCall.seasonId).toBe('season-1');
    expect(syncCall.clubId).toBe('club-1');
    expect(syncCall.orderedPlayerIds.slice(0, 11)).toEqual(
      createdPlan.starterPlayerIds,
    );
  });

  it('SQD-PLY-01 / FED-MEM-02: GetClubSquadUseCase é estritamente somente leitura, sintetiza plano virtual (version=0), soma KPIs em BigInt, mascara apenas self_pick cego e detecta draft pendente', async () => {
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

    // GET jamais persiste mutações no banco; sintetiza plano virtual determinístico version=0
    expect(repo.createMany.mock.calls).toHaveLength(0);
    expect(repo.create.mock.calls).toHaveLength(0);
    expect(res.club.id).toBe('club-1');
    expect(res.viewer.canEdit).toBe(true);
    expect(res.roster).toHaveLength(14);
    expect(res.gamePlan?.id).toBe('virtual:season-1:club-1');
    expect(res.gamePlan?.version).toBe(0);
    expect(res.gamePlan?.activePlanId).toBe('plan_a');
    expect(res.summary.totalPayrollPerRound).toBe(1_400_000);
    expect(res.summary.totalMarketValue).toBe(70_000_000); // 14 * acquiredPrice 5_000_000
    expect(res.summary.listedForSaleCount).toBe(1);

    // FED-MEM-02: oculta elenco de clube VAGO em balanced_auto + pre_deploy quando hidePreDrawnRoster = true em self_pick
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

    // FED-MEM-02 (A12-02): clube já ocupado NÃO é mascarado em self_pick cego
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

    // FED-MEM-02 (A12-02): após draft ao vivo concluído (status='active', draftMode='snake'), clube vago NÃO é mascarado
    readPort.findFederationMeta.mockResolvedValueOnce({
      ...federationMeta,
      hidePreDrawnRoster: true,
      assignmentMode: 'self_pick',
    });
    readPort.listSeasonsByFederation.mockResolvedValueOnce([
      {
        ...activeSeason,
        status: 'active',
        draftConfig: { executionTiming: 'post_deploy', draftMode: 'snake' },
      },
    ]);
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
    const postLiveDraftRes = await useCase.execute({
      federationId: 'fed-1',
      viewerRole: FederationMemberRole.MEMBER,
      viewerClubId: 'club-1',
      clubId: 'club-2',
    });
    expect(postLiveDraftRes.isRosterMasked).toBe(false);
    expect(postLiveDraftRes.roster).toHaveLength(14);

    // FED-MEM-02: em admin_assign e club_draw NÃO mascara mesmo com hidePreDrawnRoster = true
    for (const mode of ['admin_assign', 'club_draw'] as const) {
      readPort.findFederationMeta.mockResolvedValueOnce({
        ...federationMeta,
        hidePreDrawnRoster: true,
        assignmentMode: mode,
      });
      const unmaskedRes = await useCase.execute({
        federationId: 'fed-1',
        viewerRole: FederationMemberRole.MEMBER,
        viewerClubId: 'club-1',
        clubId: 'club-2',
      });
      expect(unmaskedRes.isRosterMasked).toBe(false);
      expect(unmaskedRes.roster).toHaveLength(14);
    }

    // Temporada em status='draft' + post_deploy (mesmo com 1 jogador pré-alocado) -> isLiveDraftPending = true
    readPort.listSeasonsByFederation.mockResolvedValueOnce([
      {
        ...activeSeason,
        status: 'draft',
        draftConfig: {
          executionTiming: 'post_deploy',
          draftMode: 'turn_based',
        },
      },
    ]);
    repo.findClubRosterWithPlayers.mockResolvedValueOnce(roster.slice(0, 1));
    const draftPendingRes = await useCase.execute({
      federationId: 'fed-1',
      viewerRole: FederationMemberRole.MEMBER,
      viewerClubId: 'club-1',
    });
    expect(draftPendingRes.season.isLiveDraftPending).toBe(true);
    expect(draftPendingRes.viewer.canEdit).toBe(false);
    expect(draftPendingRes.gamePlan).toBeNull();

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

  it('SQD-TAC-01 / SQD-AUT-01: UpdateClubTacticsUseCase salva plano 364B, sincroniza optSlotIndex, grava auditoria/outbox e trata erros', async () => {
    const readPort = readPortMock();
    const repo = repoMock();
    const audit = { execute: jest.fn().mockResolvedValue(undefined) };
    const outbox = { execute: jest.fn().mockResolvedValue(undefined) };
    const roster = makeRosterRecords(14);
    const existingPlan = makePlanEntity(roster);

    repo.findClubRosterWithPlayers.mockResolvedValue(roster);
    repo.findBySeasonAndClub.mockResolvedValue(existingPlan);

    const useCase = new UpdateClubTacticsUseCase(
      readPort,
      repo,
      audit as unknown as RecordAuditLogUseCase,
      outbox as unknown as EnqueueOutboxEventUseCase,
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
      actorRole: FederationMemberRole.MEMBER,
      actorClubId: 'club-1',
      expectedVersion: 1,
      data: nextData,
    });

    expect(saved.activePlanId).toBe('plan_b');
    expect(saved.version).toBe(2);
    expect(repo.saveWithVersion.mock.calls).toHaveLength(1);
    expect(repo.syncClubPlayerOptSlots.mock.calls).toHaveLength(1);
    const updateSyncArg = repo.syncClubPlayerOptSlots.mock.calls[0][0];
    expect(updateSyncArg.clubId).toBe('club-1');
    expect(updateSyncArg.orderedPlayerIds.slice(0, 11)).toEqual(
      nextData.starterPlayerIds,
    );
    expect(audit.execute).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'SQUAD_TACTICS_UPDATED' }),
    );
    expect(outbox.execute).toHaveBeenCalledWith(
      expect.objectContaining({ eventType: 'SquadTacticsUpdated' }),
    );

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

    // Primeiro salvamento a partir de plano virtual (existing === null): exige expectedVersion = 0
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

    // Elenco < 11 jogadores -> 422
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

  it('SQD-TAC-01: SwitchActiveGamePlanUseCase alterna plano ativo, publica outbox, valida conflito de versão e draft pendente', async () => {
    const readPort = readPortMock();
    const repo = repoMock();
    const audit = { execute: jest.fn().mockResolvedValue(undefined) };
    const outbox = { execute: jest.fn().mockResolvedValue(undefined) };
    const existing = makePlanEntity(makeRosterRecords(14));
    repo.findBySeasonAndClub.mockResolvedValue(existing);

    const useCase = new SwitchActiveGamePlanUseCase(
      readPort,
      repo,
      audit as unknown as RecordAuditLogUseCase,
      outbox as unknown as EnqueueOutboxEventUseCase,
      txManager,
      clock,
    );

    const switched = await useCase.execute({
      federationId: 'fed-1',
      clubId: 'club-1',
      actorUserId: 'user-1',
      actorRole: FederationMemberRole.MEMBER,
      actorClubId: 'club-1',
      activePlanId: 'plan_c',
      expectedVersion: 1,
    });
    expect(switched.activePlanId).toBe('plan_c');
    expect(switched.version).toBe(2);
    expect(outbox.execute).toHaveBeenCalledWith(
      expect.objectContaining({ eventType: 'SquadActivePlanSwitched' }),
    );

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

    // Versão divergente -> 409 antes do saveWithVersion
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
        activePlanId: 'plan_a',
        expectedVersion: 99,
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

  it('SQD-ELE-02: UpdatePlayerShirtNumberUseCase realiza troca atômica sob lock, publica auditoria/outbox, garante idempotência e rejeita fora de 1..99', async () => {
    const readPort = readPortMock();
    const repo = repoMock();
    const audit = { execute: jest.fn().mockResolvedValue(undefined) };
    const outbox = { execute: jest.fn().mockResolvedValue(undefined) };

    const useCase = new UpdatePlayerShirtNumberUseCase(
      readPort,
      repo,
      audit as unknown as RecordAuditLogUseCase,
      outbox as unknown as EnqueueOutboxEventUseCase,
      txManager,
      clock,
    );

    // Limites inválidos: 0 e 100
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

    // Mesmo número atual -> idempotente (sem gravar auditoria nem outbox)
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
    expect(outbox.execute).not.toHaveBeenCalled();

    // Troca atômica com jogador #10 -> grava auditoria e outbox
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
      actorRole: FederationMemberRole.MEMBER,
      actorClubId: 'club-1',
    });
    expect(swapped.swappedWithPlayerId).toBe('p-10');
    const lastSwapCall =
      repo.updatePlayerShirtNumberAtomicSwap.mock.calls[
        repo.updatePlayerShirtNumberAtomicSwap.mock.calls.length - 1
      ][0];
    expect(lastSwapCall).toMatchObject({
      newShirtNumber: 10,
      tempFreeShirtNumber: null,
    });
    expect(audit.execute).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'SQUAD_SHIRT_NUMBER_UPDATED' }),
    );
    expect(outbox.execute).toHaveBeenCalledWith(
      expect.objectContaining({ eventType: 'SquadShirtNumberUpdated' }),
    );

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

  it('SQD-AUT-01: UpdatePlayerTransferListingUseCase atualiza vitrine, publica auditoria/outbox e valida enum', async () => {
    const readPort = readPortMock();
    const repo = repoMock();
    const audit = { execute: jest.fn().mockResolvedValue(undefined) };
    const outbox = { execute: jest.fn().mockResolvedValue(undefined) };
    repo.updatePlayerTransferListing.mockResolvedValue({
      previousListing: 'none',
    });

    const useCase = new UpdatePlayerTransferListingUseCase(
      readPort,
      repo,
      audit as unknown as RecordAuditLogUseCase,
      outbox as unknown as EnqueueOutboxEventUseCase,
      txManager,
      clock,
    );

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

    const res = await useCase.execute({
      federationId: 'fed-1',
      clubId: 'club-1',
      playerId: 'p-1',
      transferListing: 'for_sale',
      actorUserId: 'user-1',
      actorRole: FederationMemberRole.MEMBER,
      actorClubId: 'club-1',
    });

    expect(res).toEqual({
      playerId: 'p-1',
      previousTransferListing: 'none',
      transferListing: 'for_sale',
    });
    expect(audit.execute).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'SQUAD_TRANSFER_LISTING_UPDATED' }),
    );
    expect(outbox.execute).toHaveBeenCalledWith(
      expect.objectContaining({ eventType: 'SquadTransferListingUpdated' }),
    );

    // Jogador ausente -> 404
    repo.updatePlayerTransferListing.mockResolvedValueOnce(null);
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
