import { ListFederationAuditLogsUseCase } from 'src/modules/audit/application/use-cases/list-federation-audit-logs/list-federation-audit-logs.use-case';
import { RecordAuditLogUseCase } from 'src/modules/audit/application/use-cases/record-audit-log/record-audit-log.use-case';
import {
  CountClubsBySeasonsUseCase,
  FindClubsByIdsUseCase,
  GetClubsRosterStatsUseCase,
  ListSeasonClubsUseCase,
} from 'src/modules/club/application/use-cases/club-queries/club-queries.use-case';
import { OpenClubManagerTenureUseCase } from 'src/modules/club/application/use-cases/manage-club-tenure/manage-club-tenure.use-case';
import { UpdateClubEconomyUseCase } from 'src/modules/club/application/use-cases/update-club-economy/update-club-economy.use-case';
import { ListSeasonCompetitionsUseCase } from 'src/modules/competition/application/use-cases/list-season-competitions/list-season-competitions.use-case';
import { FederationInviteConflictError } from 'src/modules/federation/application/errors/federation-invite-conflict.error';
import {
  AlreadyHasStaffRoleError,
  InvalidInviteOperationError,
  InviteAlreadyRedeemedError,
  InviteExhaustedError,
  InviteExpiredError,
  InviteNotFoundError,
  InviteRevokedError,
  InviteVersionConflictError,
} from 'src/modules/federation/application/errors/federation-invite.errors';
import {
  ActiveSeasonRequiredError,
  ClubAlreadyClaimedError,
  MemberAlreadyHasClubError,
} from 'src/modules/federation/application/errors/federation-onboarding.errors';
import { FederationInvite } from 'src/modules/federation/domain/entities/federation-invite.entity';
import { FederationJoinRequest } from 'src/modules/federation/domain/entities/federation-join-request.entity';
import { FederationMember } from 'src/modules/federation/domain/entities/federation-member.entity';
import { Federation } from 'src/modules/federation/domain/entities/federation.entity';
import { ClubDrawSessionRepository } from 'src/modules/federation/domain/repositories/club-draw-session.repository';
import { ClubPreferenceRequestRepository } from 'src/modules/federation/domain/repositories/club-preference-request.repository';
import { FederationInviteRepository } from 'src/modules/federation/domain/repositories/federation-invite.repository';
import { FederationJoinRequestRepository } from 'src/modules/federation/domain/repositories/federation-join-request.repository';
import { FederationMemberRepository } from 'src/modules/federation/domain/repositories/federation-member.repository';
import { FederationRepository } from 'src/modules/federation/domain/repositories/federation.repository';
import { ListFederationClubAccountsUseCase } from 'src/modules/finance/application/use-cases/list-federation-club-accounts/list-federation-club-accounts.use-case';
import { EnqueueOutboxEventUseCase } from 'src/modules/outbox/application/use-cases/enqueue-outbox-event/enqueue-outbox-event.use-case';
import { FindActiveSeasonByFederationUseCase } from 'src/modules/season/application/use-cases/find-active-season-by-federation/find-active-season-by-federation.use-case';
import { InsufficientFederationRoleError } from 'src/shared/application/authorization/errors/insufficient-federation-role.error';
import { TransactionManagerService } from 'src/shared/application/database/protocols/transaction-manager.protocol';
import { FederationMemberRole } from 'src/shared/domain/enums/federation-member-role.enum';
import { Clock } from 'src/shared/domain/protocols/clock.protocol';
import { Random } from 'src/shared/domain/protocols/random.protocol';
import { CreateFederationInviteUseCase } from './create-federation-invite.use-case';
import { INVITE_AUDIT_ACTION_NAMES } from './invite-projection.helper';
import { ListFederationInvitesUseCase } from './list-federation-invites.use-case';
import { PreviewFederationInviteUseCase } from './preview-federation-invite.use-case';
import { RedeemFederationInviteUseCase } from './redeem-federation-invite.use-case';
import { RevokeFederationInviteUseCase } from './revoke-federation-invite.use-case';
import { RotateFederationInviteUseCase } from './rotate-federation-invite.use-case';

describe('Federation Invites Use Cases (FED-INV-01..06, PLT-TEN-01, T05-05)', () => {
  const now = new Date('2026-12-14T12:00:00.000Z');
  let seq = 0;

  const clock: Clock = { now: () => now, nowMs: () => now.getTime() };
  const random: Random = {
    uuid: () => `uuid-${++seq}`,
    next: () => 0,
    nextInt: (min, max) => min + (seq++ % (max - min + 1)),
    createSeeded: jest.fn(),
  };

  const federation = new Federation(
    {
      ownerId: 'owner-1',
      name: 'Master Liga Real',
      slug: 'master-liga-real',
      visibility: 'public',
      status: 'open',
      clubAssignmentMode: 'self_pick',
      clubAssignmentPolicy: {
        mode: 'self_pick',
        allowPreferenceList: true,
        hidePreDrawnRoster: true,
        respectDivisionsOnDraw: true,
        allowWaitlistWhenFull: true,
        allowSpectatorOrAdminWithoutClub: true,
      },
      currencySymbol: '€',
      currencyPreset: 'EUR',
      createdAt: now,
    },
    'fed-1',
  );

  const activeSeason = {
    id: 'season-1',
    federationId: 'fed-1',
    number: 1,
    name: 'Temporada 01',
    status: 'active',
    launchMode: 'active_season',
    draftConfig: {
      draftMode: 'balanced_auto',
      executionTiming: 'pre_deploy',
    },
    financesConfig: {
      balanceVisibility: 'public',
    },
    operationsConfig: {},
  };

  const vacantClub = {
    id: 'club-1',
    federationId: 'fed-1',
    name: 'Arsenal',
    abbreviation: 'ASN',
    logoUrl: null,
    divisionCompetitionId: 'div-1',
    initialBudget: 50_000_000n,
    isEconomyFrozen: true,
    version: 1,
  };

  const createMocks = () => {
    const fedRepo = {
      create: jest.fn(),
      findById: jest.fn().mockResolvedValue(federation),
      findByIdWithOwner: jest
        .fn()
        .mockResolvedValue({ federation, ownerName: 'Owner' }),
      findBySlug: jest.fn(),
      findPublicFederations: jest.fn(),
    } as FederationRepository;

    const memberUpdateSpy = jest.fn().mockResolvedValue(undefined);
    const lockWaitlistSpy = jest.fn().mockResolvedValue(undefined);
    const compactWaitlistSpy = jest.fn().mockResolvedValue(undefined);
    const memberRepo = {
      create: jest.fn().mockResolvedValue(undefined),
      update: memberUpdateSpy,
      findById: jest.fn(),
      findByIdWithUser: jest.fn(),
      findByUserAndFederation: jest.fn().mockResolvedValue(null),
      findByClubId: jest.fn().mockResolvedValue(null),
      findManyByUser: jest.fn(),
      findManyByFederation: jest.fn().mockResolvedValue([]),
      countOccupiedClubsByFederationIds: jest
        .fn()
        .mockResolvedValue(new Map([['fed-1', 0]])),
      lockFederationForWaitlist: lockWaitlistSpy,
      findMaxWaitlistPosition: jest.fn().mockResolvedValue(0),
      compactWaitlistPositions: compactWaitlistSpy,
    } as FederationMemberRepository;

    const inviteCreateSpy = jest.fn().mockResolvedValue(undefined);
    const inviteRevokeWithVersionSpy = jest.fn().mockResolvedValue(true);
    const inviteIncrementSpy = jest.fn().mockResolvedValue(true);
    const inviteCreateRedemptionSpy = jest.fn().mockResolvedValue(undefined);
    const inviteRepo = {
      create: inviteCreateSpy,
      findById: jest.fn(),
      findByCode: jest.fn(),
      findByCodeWithDetails: jest.fn(),
      listByFederationWithDetails: jest.fn().mockResolvedValue([]),
      findActiveClubLockedByClubId: jest.fn().mockResolvedValue(null),
      listActiveClubLockedByFederation: jest.fn().mockResolvedValue([]),
      revokeActiveClubLockedByClubId: jest.fn().mockResolvedValue(0),
      revokeExpiredClubLockedByClubId: jest.fn().mockResolvedValue(0),
      revokeWithVersion: inviteRevokeWithVersionSpy,
      incrementUsedCountAtomically: inviteIncrementSpy,
      createRedemption: inviteCreateRedemptionSpy,
      hasUserRedeemedInvite: jest.fn().mockResolvedValue(false),
    } as FederationInviteRepository;

    const joinReqUpdateSpy = jest.fn().mockResolvedValue(true);
    const joinReqRepo = {
      create: jest.fn().mockResolvedValue(undefined),
      update: joinReqUpdateSpy,
      findById: jest.fn(),
      findByIdWithUser: jest.fn(),
      findPendingByUser: jest.fn().mockResolvedValue(null),
      listByFederation: jest.fn().mockResolvedValue([]),
    } as FederationJoinRequestRepository;

    const prefRepo = {
      create: jest.fn(),
      update: jest.fn(),
      findById: jest.fn(),
      findByIdWithUser: jest.fn(),
      findPendingByMember: jest.fn(),
      listBySeason: jest.fn(),
      cancelPendingByMember: jest.fn().mockResolvedValue(0),
    } as ClubPreferenceRequestRepository;

    const drawLockSeasonSpy = jest.fn().mockResolvedValue(undefined);
    const drawRemoveCheckinInOpenLobbySpy = jest.fn().mockResolvedValue(false);
    const drawRepo = {
      lockSeasonForDrawSession: drawLockSeasonSpy,
      createSession: jest.fn().mockResolvedValue(undefined),
      updateSession: jest.fn().mockResolvedValue(true),
      lockSessionForUpdate: jest.fn().mockResolvedValue(null),
      findLatestBySeason: jest.fn().mockResolvedValue(null),
      listBySeason: jest.fn().mockResolvedValue([]),
      findLobbyBySeason: jest.fn().mockResolvedValue(null),
      listCheckins: jest.fn().mockResolvedValue([]),
      addCheckin: jest.fn().mockResolvedValue(undefined),
      upsertCheckin: jest.fn().mockResolvedValue(undefined),
      updateCheckinPotDivision: jest.fn().mockResolvedValue(true),
      removeCheckin: jest.fn().mockResolvedValue(false),
      removeCheckinInOpenLobby: drawRemoveCheckinInOpenLobbySpy,
    } as ClubDrawSessionRepository;

    const findActiveSeasonSpy = jest.fn().mockResolvedValue(activeSeason);
    const findActiveSeason = {
      execute: findActiveSeasonSpy,
    } as unknown as FindActiveSeasonByFederationUseCase;
    const findClubsByIds = {
      execute: jest.fn().mockResolvedValue([vacantClub]),
    } as unknown as FindClubsByIdsUseCase;
    const listSeasonClubs = {
      execute: jest.fn().mockResolvedValue([vacantClub]),
    } as unknown as ListSeasonClubsUseCase;
    const listSeasonComps = {
      execute: jest.fn().mockResolvedValue([
        {
          id: 'div-1',
          kind: 'league',
          name: 'Série A',
          acronym: 'SRA',
          divisionLevel: 1,
          color: '#9cff93',
          clubsCount: 16,
        },
      ]),
    } as unknown as ListSeasonCompetitionsUseCase;
    const countClubs = {
      execute: jest.fn().mockResolvedValue(new Map([['season-1', 16]])),
    } as unknown as CountClubsBySeasonsUseCase;
    const rosterStats = {
      execute: jest.fn().mockResolvedValue(
        new Map([
          [
            'club-1',
            {
              squadCount: 22,
              averageOvr: 84.5,
              highlightPlayers: [
                {
                  playerId: 'p-1',
                  name: 'Henry',
                  position: 'CF',
                  overall: 94,
                  isPreAllocated: false,
                },
              ],
            },
          ],
        ]),
      ),
    } as unknown as GetClubsRosterStatsUseCase;
    const listClubAccounts = {
      execute: jest.fn().mockResolvedValue(
        new Map([
          [
            'club-1',
            {
              clubId: 'club-1',
              accountingBalance: 72_500_000n,
              availableBalance: 70_000_000n,
              escrowReserved: 2_500_000n,
              lastSequence: 4,
              currentRoundNumber: 2,
              version: 3,
            },
          ],
        ]),
      ),
    } as unknown as ListFederationClubAccountsUseCase;
    const updateClubEconomySpy = jest.fn().mockResolvedValue({
      ...vacantClub,
      isEconomyFrozen: false,
      version: 2,
    });
    const updateClubEconomy = {
      execute: updateClubEconomySpy,
    } as unknown as UpdateClubEconomyUseCase;
    const openTenureSpy = jest
      .fn()
      .mockResolvedValue({ id: 'ten-1', startedAt: now });
    const openTenure = {
      execute: openTenureSpy,
    } as unknown as OpenClubManagerTenureUseCase;
    const auditRecordSpy = jest
      .fn()
      .mockResolvedValue({ id: 'aud-1', createdAt: now });
    const auditRecord = {
      execute: auditRecordSpy,
    } as unknown as RecordAuditLogUseCase;
    const auditListSpy = jest.fn().mockResolvedValue([]);
    const auditList = {
      execute: auditListSpy,
    } as unknown as ListFederationAuditLogsUseCase;
    const outboxSpy = jest.fn().mockResolvedValue({ id: 'out-1' });
    const outbox = {
      execute: outboxSpy,
    } as unknown as EnqueueOutboxEventUseCase;
    const tx = {
      execute: jest.fn((cb: () => Promise<unknown>) => cb()),
    } as TransactionManagerService;

    return {
      fedRepo,
      memberRepo,
      inviteRepo,
      joinReqRepo,
      prefRepo,
      drawRepo,
      findActiveSeason,
      findClubsByIds,
      listSeasonClubs,
      listSeasonComps,
      countClubs,
      rosterStats,
      listClubAccounts,
      updateClubEconomy,
      openTenure,
      auditRecord,
      auditList,
      outbox,
      tx,
      spies: {
        memberUpdateSpy,
        lockWaitlistSpy,
        compactWaitlistSpy,
        inviteCreateSpy,
        inviteRevokeWithVersionSpy,
        inviteIncrementSpy,
        inviteCreateRedemptionSpy,
        joinReqUpdateSpy,
        drawLockSeasonSpy,
        drawRemoveCheckinInOpenLobbySpy,
        findActiveSeasonSpy,
        updateClubEconomySpy,
        openTenureSpy,
        auditRecordSpy,
        auditListSpy,
        outboxSpy,
      },
    };
  };

  beforeEach(() => {
    seq = 0;
  });

  it('FED-INV-03 & T05-05 (A12-01): rejeita COMMISSIONER e MEMBER dentro de todos os use cases privilegiados de convites', async () => {
    const m = createMocks();
    const listUc = new ListFederationInvitesUseCase(
      m.fedRepo,
      m.memberRepo,
      m.inviteRepo,
      m.findActiveSeason,
      m.listSeasonComps,
      m.listSeasonClubs,
      m.rosterStats,
      m.listClubAccounts,
      m.auditList,
      clock,
    );
    const createUc = new CreateFederationInviteUseCase(
      m.fedRepo,
      m.inviteRepo,
      m.memberRepo,
      m.findActiveSeason,
      m.findClubsByIds,
      m.listSeasonComps,
      m.tx,
      m.auditRecord,
      m.outbox,
      clock,
      random,
    );
    const revokeUc = new RevokeFederationInviteUseCase(
      m.inviteRepo,
      m.tx,
      m.auditRecord,
      m.outbox,
      clock,
    );
    const rotateUc = new RotateFederationInviteUseCase(
      m.inviteRepo,
      m.memberRepo,
      m.findActiveSeason,
      m.findClubsByIds,
      m.listSeasonComps,
      m.tx,
      m.auditRecord,
      m.outbox,
      clock,
      random,
    );

    for (const forbiddenRole of [
      FederationMemberRole.COMMISSIONER,
      FederationMemberRole.MEMBER,
    ]) {
      await expect(
        listUc.execute({ federationId: 'fed-1', actorRole: forbiddenRole }),
      ).rejects.toBeInstanceOf(InsufficientFederationRoleError);

      await expect(
        createUc.execute({
          federationId: 'fed-1',
          actorUserId: 'u-1',
          actorName: 'Com',
          actorRole: forbiddenRole,
          kind: 'general',
          label: 'Teste',
        }),
      ).rejects.toBeInstanceOf(InsufficientFederationRoleError);

      await expect(
        revokeUc.execute({
          federationId: 'fed-1',
          inviteId: 'inv-1',
          actorUserId: 'u-1',
          actorName: 'Com',
          actorRole: forbiddenRole,
        }),
      ).rejects.toBeInstanceOf(InsufficientFederationRoleError);

      await expect(
        rotateUc.execute({
          federationId: 'fed-1',
          inviteId: 'inv-1',
          actorUserId: 'u-1',
          actorName: 'Com',
          actorRole: forbiddenRole,
        }),
      ).rejects.toBeInstanceOf(InsufficientFederationRoleError);
    }
  });

  it('FED-INV-01, FED-INV-03, FED-INV-06 (A12-10): cria club_locked, rejeita combinações inconsistentes, exige temporada ativa e faz retry em colisão de code', async () => {
    const m = createMocks();
    const uc = new CreateFederationInviteUseCase(
      m.fedRepo,
      m.inviteRepo,
      m.memberRepo,
      m.findActiveSeason,
      m.findClubsByIds,
      m.listSeasonComps,
      m.tx,
      m.auditRecord,
      m.outbox,
      clock,
      random,
    );

    // Rejeita maxUses != 1 em club_locked (sem silenciar)
    await expect(
      uc.execute({
        federationId: 'fed-1',
        actorUserId: 'owner-1',
        actorName: 'Owner',
        actorRole: FederationMemberRole.OWNER,
        kind: 'club_locked',
        label: 'Vaga Arsenal',
        targetClubId: 'club-1',
        maxUses: 99,
      }),
    ).rejects.toMatchObject({ code: 'INVALID_MAX_USES' });

    // Rejeita targetClubId em general
    await expect(
      uc.execute({
        federationId: 'fed-1',
        actorUserId: 'owner-1',
        actorName: 'Owner',
        actorRole: FederationMemberRole.OWNER,
        kind: 'general',
        label: 'Geral Inconsistente',
        targetClubId: 'club-1',
      }),
    ).rejects.toMatchObject({ code: 'CLUB_NOT_ALLOWED' });

    // Rejeita targetRole=ADMIN em general
    await expect(
      uc.execute({
        federationId: 'fed-1',
        actorUserId: 'owner-1',
        actorName: 'Owner',
        actorRole: FederationMemberRole.OWNER,
        kind: 'general',
        label: 'Geral Role Admin',
        targetRole: FederationMemberRole.ADMIN,
      }),
    ).rejects.toMatchObject({ code: 'INVALID_STAFF_ROLE' });

    // Rejeita staff com role MEMBER
    await expect(
      uc.execute({
        federationId: 'fed-1',
        actorUserId: 'owner-1',
        actorName: 'Owner',
        actorRole: FederationMemberRole.OWNER,
        kind: 'staff',
        label: 'Staff Invalido',
        targetRole: FederationMemberRole.MEMBER,
      }),
    ).rejects.toBeInstanceOf(InvalidInviteOperationError);

    // Rejeita club_locked sem temporada ativa / em temporada finished (A12-04/10)
    (m.findActiveSeason.execute as jest.Mock).mockResolvedValueOnce(null);
    await expect(
      uc.execute({
        federationId: 'fed-1',
        actorUserId: 'owner-1',
        actorName: 'Owner',
        actorRole: FederationMemberRole.OWNER,
        kind: 'club_locked',
        label: 'Sem Temporada',
        targetClubId: 'club-1',
      }),
    ).rejects.toBeInstanceOf(ActiveSeasonRequiredError);

    // Retry automático em colisão P2002 de code (A12-10)
    m.spies.inviteCreateSpy.mockRejectedValueOnce(
      new FederationInviteConflictError('colisão de código', 'code'),
    );
    const created = await uc.execute({
      federationId: 'fed-1',
      actorUserId: 'owner-1',
      actorName: 'Owner',
      actorRole: FederationMemberRole.OWNER,
      kind: 'club_locked',
      label: 'Vaga Arsenal',
      targetClubId: 'club-1',
      maxUses: 1,
      expiresInHours: 72,
    });
    expect(created.invite.maxUses).toBe(1);
    expect(created.invite.targetClubName).toBe('Arsenal');
    expect(m.spies.inviteCreateSpy).toHaveBeenCalledTimes(2);
    expect(m.spies.auditRecordSpy).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'INVITE_CREATED' }),
    );
    expect(m.spies.outboxSpy).toHaveBeenCalledTimes(1);

    // Colisão de target_club não retenta e traduz para CLUB_ALREADY_HAS_ACTIVE_INVITE
    m.spies.inviteCreateSpy.mockRejectedValueOnce(
      new FederationInviteConflictError('clube duplicado', 'target_club'),
    );
    await expect(
      uc.execute({
        federationId: 'fed-1',
        actorUserId: 'owner-1',
        actorName: 'Owner',
        actorRole: FederationMemberRole.OWNER,
        kind: 'club_locked',
        label: 'Vaga Arsenal 2',
        targetClubId: 'club-1',
      }),
    ).rejects.toMatchObject({ code: 'CLUB_ALREADY_HAS_ACTIVE_INVITE' });

    // Clube ocupado
    (m.memberRepo.findByClubId as jest.Mock).mockResolvedValueOnce(
      new FederationMember({
        federationId: 'fed-1',
        userId: 'other-user',
        clubId: 'club-1',
        role: FederationMemberRole.MEMBER,
        status: 'bound',
      }),
    );
    await expect(
      uc.execute({
        federationId: 'fed-1',
        actorUserId: 'owner-1',
        actorName: 'Owner',
        actorRole: FederationMemberRole.OWNER,
        kind: 'club_locked',
        label: 'Clube Ocupado',
        targetClubId: 'club-1',
      }),
    ).rejects.toMatchObject({ code: 'CLUB_ALREADY_OCCUPIED' });
  });

  it('FED-INV-04 & FED-INV-05 (A12-10): revoga e rotaciona convite com versão otimista e retry em colisão de code', async () => {
    const m = createMocks();
    const existing = new FederationInvite(
      {
        federationId: 'fed-1',
        createdByUserId: 'owner-1',
        kind: 'general',
        code: 'LGCY-OLD1-CODE',
        label: 'Geral T1',
        targetRole: FederationMemberRole.MEMBER,
        expiresAt: new Date(now.getTime() + 72 * 3_600_000),
        version: 1,
        createdAt: now,
      },
      'inv-1',
    );

    const revokeUc = new RevokeFederationInviteUseCase(
      m.inviteRepo,
      m.tx,
      m.auditRecord,
      m.outbox,
      clock,
    );
    (m.inviteRepo.findById as jest.Mock).mockResolvedValueOnce(existing);
    const revoked = await revokeUc.execute({
      federationId: 'fed-1',
      inviteId: 'inv-1',
      expectedVersion: 1,
      actorUserId: 'owner-1',
      actorName: 'Owner',
      actorRole: FederationMemberRole.OWNER,
    });
    expect(revoked.version).toBe(2);

    (m.inviteRepo.findById as jest.Mock).mockResolvedValueOnce(existing);
    await expect(
      revokeUc.execute({
        federationId: 'fed-1',
        inviteId: 'inv-1',
        expectedVersion: 9,
        actorUserId: 'owner-1',
        actorName: 'Owner',
        actorRole: FederationMemberRole.OWNER,
      }),
    ).rejects.toBeInstanceOf(InviteVersionConflictError);

    // Rotação com retry em colisão P2002 de code
    const rotateUc = new RotateFederationInviteUseCase(
      m.inviteRepo,
      m.memberRepo,
      m.findActiveSeason,
      m.findClubsByIds,
      m.listSeasonComps,
      m.tx,
      m.auditRecord,
      m.outbox,
      clock,
      random,
    );
    (m.inviteRepo.findById as jest.Mock)
      .mockResolvedValueOnce(existing)
      .mockResolvedValueOnce(existing);
    m.spies.inviteCreateSpy.mockRejectedValueOnce(
      new FederationInviteConflictError('colisão', 'code'),
    );
    const rotated = await rotateUc.execute({
      federationId: 'fed-1',
      inviteId: 'inv-1',
      actorUserId: 'owner-1',
      actorName: 'Owner',
      actorRole: FederationMemberRole.OWNER,
    });
    expect(rotated.revokedInviteId).toBe('inv-1');
    expect(rotated.invite.code).not.toBe('LGCY-OLD1-CODE');
    expect(m.spies.inviteCreateSpy).toHaveBeenCalledTimes(2);
  });

  it('FED-INV-02, FED-INV-05, FED-MEM-05, FED-MEM-12 (A12-05, A12-09, A12-11, A12-17, A13-05): zero queima de usedCount para já-membro/staff igual, cancela joinRequest pendente, limpa check-in club_draw e retorna saldo vivo + isLiveDraftPending', async () => {
    const m = createMocks();
    const redeemUc = new RedeemFederationInviteUseCase(
      m.inviteRepo,
      m.fedRepo,
      m.memberRepo,
      m.joinReqRepo,
      m.prefRepo,
      m.drawRepo,
      m.findActiveSeason,
      m.findClubsByIds,
      m.listSeasonComps,
      m.listClubAccounts,
      m.updateClubEconomy,
      m.openTenure,
      m.tx,
      m.auditRecord,
      m.outbox,
      clock,
      random,
    );

    // A12-17: código < 6 caracteres é rejeitado imediatamente
    await expect(
      redeemUc.execute({
        rawCode: 'ABC1',
        userId: 'u-1',
        userName: 'Ana',
        username: 'ana',
      }),
    ).rejects.toBeInstanceOf(InviteNotFoundError);

    // A12-05: membro já filiado em convite general NÃO consome usedCount (ALREADY_FEDERATION_MEMBER)
    const generalInvite = new FederationInvite(
      {
        federationId: 'fed-1',
        createdByUserId: 'owner-1',
        kind: 'general',
        code: 'LGCY-GEN1-0001',
        label: 'Convite Geral',
        targetRole: FederationMemberRole.MEMBER,
        maxUses: 5,
        createdAt: now,
      },
      'inv-gen',
    );
    (m.inviteRepo.findByCode as jest.Mock).mockResolvedValueOnce(generalInvite);
    (m.memberRepo.findByUserAndFederation as jest.Mock).mockResolvedValueOnce(
      new FederationMember({
        federationId: 'fed-1',
        userId: 'u-already',
        role: FederationMemberRole.MEMBER,
        status: 'unassigned',
      }),
    );
    await expect(
      redeemUc.execute({
        rawCode: 'LGCY-GEN1-0001',
        userId: 'u-already',
        userName: 'Já Membro',
        username: 'jamembro',
      }),
    ).rejects.toMatchObject({
      code: 'ALREADY_FEDERATION_MEMBER',
      kind: 'CONFLICT',
    });
    expect(m.spies.inviteIncrementSpy).not.toHaveBeenCalled();

    // A12-05: staff de cargo igual ou superior NÃO consome usedCount (ALREADY_HAS_STAFF_ROLE)
    const commInvite = new FederationInvite(
      {
        federationId: 'fed-1',
        createdByUserId: 'owner-1',
        kind: 'staff',
        code: 'LGCY-COMM-0001',
        label: 'Comissário',
        targetRole: FederationMemberRole.COMMISSIONER,
        maxUses: 2,
        createdAt: now,
      },
      'inv-comm',
    );
    (m.inviteRepo.findByCode as jest.Mock).mockResolvedValueOnce(commInvite);
    (m.memberRepo.findByUserAndFederation as jest.Mock).mockResolvedValueOnce(
      new FederationMember({
        federationId: 'fed-1',
        userId: 'u-admin',
        role: FederationMemberRole.ADMIN,
        status: 'staff',
      }),
    );
    await expect(
      redeemUc.execute({
        rawCode: 'LGCY-COMM-0001',
        userId: 'u-admin',
        userName: 'Admin',
        username: 'admin',
      }),
    ).rejects.toBeInstanceOf(AlreadyHasStaffRoleError);
    expect(m.spies.inviteIncrementSpy).not.toHaveBeenCalled();

    // Happy path club_locked: cancela JoinRequest pendente, remove check-in club_draw, retorna saldo vivo e isLiveDraftPending
    const liveDraftSeason = {
      ...activeSeason,
      status: 'draft',
      draftConfig: { draftMode: 'snake', executionTiming: 'post_deploy' },
    };
    const clubInvite = new FederationInvite(
      {
        federationId: 'fed-1',
        createdByUserId: 'owner-1',
        kind: 'club_locked',
        code: 'LGCY-CLUB-0001',
        label: 'Assumir Arsenal',
        targetRole: FederationMemberRole.MEMBER,
        targetClubId: 'club-1',
        maxUses: 1,
        createdAt: now,
      },
      'inv-club',
    );
    const pendingJoinReq = new FederationJoinRequest(
      { federationId: 'fed-1', userId: 'u-2', createdAt: now },
      'jr-pending',
    );
    (m.inviteRepo.findByCode as jest.Mock).mockResolvedValueOnce(clubInvite);
    (m.findActiveSeason.execute as jest.Mock).mockResolvedValueOnce(
      liveDraftSeason,
    );
    (m.joinReqRepo.findPendingByUser as jest.Mock).mockResolvedValueOnce(
      pendingJoinReq,
    );

    const redeemed = await redeemUc.execute({
      rawCode: 'https://thelegacy.gg/app/federations/join/lgcy-club-0001',
      userId: 'u-2',
      userName: 'Maria',
      username: 'maria',
    });
    expect(redeemed.redirectTarget).toBe('club_bound');
    expect(redeemed.isLiveDraftPending).toBe(true);
    expect(redeemed.assignedClub?.budget).toBe(72_500_000);
    expect(m.spies.joinReqUpdateSpy).toHaveBeenCalledTimes(1);
    expect(m.spies.drawRemoveCheckinInOpenLobbySpy).toHaveBeenCalledWith(
      'fed-1',
      'season-1',
      redeemed.memberId,
    );
    expect(m.spies.openTenureSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        clubId: 'club-1',
        bindingOrigin: 'club_invite',
      }),
    );

    // Demais guardas: corrida, já resgatado, revogado, expirado, membro já com clube, clube ocupado
    (m.inviteRepo.findByCode as jest.Mock).mockResolvedValueOnce(clubInvite);
    (
      m.inviteRepo.incrementUsedCountAtomically as jest.Mock
    ).mockResolvedValueOnce(false);
    await expect(
      redeemUc.execute({
        rawCode: 'LGCY-CLUB-0001',
        userId: 'u-3',
        userName: 'Pedro',
        username: 'pedro',
      }),
    ).rejects.toBeInstanceOf(InviteExhaustedError);

    (m.inviteRepo.findByCode as jest.Mock).mockResolvedValueOnce(clubInvite);
    (m.inviteRepo.hasUserRedeemedInvite as jest.Mock).mockResolvedValueOnce(
      true,
    );
    await expect(
      redeemUc.execute({
        rawCode: 'LGCY-CLUB-0001',
        userId: 'u-2',
        userName: 'Maria',
        username: 'maria',
      }),
    ).rejects.toBeInstanceOf(InviteAlreadyRedeemedError);

    (m.inviteRepo.findByCode as jest.Mock).mockResolvedValueOnce(
      clubInvite.revoke({ revokedByUserId: 'owner-1', now }),
    );
    await expect(
      redeemUc.execute({
        rawCode: 'LGCY-CLUB-0001',
        userId: 'u-4',
        userName: 'Joao',
        username: 'joao',
      }),
    ).rejects.toBeInstanceOf(InviteRevokedError);

    (m.inviteRepo.findByCode as jest.Mock).mockResolvedValueOnce(
      new FederationInvite({
        federationId: 'fed-1',
        createdByUserId: 'owner-1',
        kind: 'general',
        code: 'LGCY-EXPR-0001',
        label: 'Expirado',
        targetRole: FederationMemberRole.MEMBER,
        expiresAt: new Date(now.getTime() - 1000),
        createdAt: new Date(now.getTime() - 5000),
      }),
    );
    await expect(
      redeemUc.execute({
        rawCode: 'LGCY-EXPR-0001',
        userId: 'u-4',
        userName: 'Joao',
        username: 'joao',
      }),
    ).rejects.toBeInstanceOf(InviteExpiredError);

    (m.inviteRepo.findByCode as jest.Mock).mockResolvedValueOnce(clubInvite);
    (m.memberRepo.findByUserAndFederation as jest.Mock).mockResolvedValueOnce(
      new FederationMember({
        federationId: 'fed-1',
        userId: 'u-bound',
        clubId: 'club-99',
        role: FederationMemberRole.MEMBER,
        status: 'bound',
      }),
    );
    await expect(
      redeemUc.execute({
        rawCode: 'LGCY-CLUB-0001',
        userId: 'u-bound',
        userName: 'Bound',
        username: 'bound',
      }),
    ).rejects.toBeInstanceOf(MemberAlreadyHasClubError);

    (m.inviteRepo.findByCode as jest.Mock).mockResolvedValueOnce(clubInvite);
    (m.memberRepo.findByClubId as jest.Mock).mockResolvedValueOnce(
      new FederationMember({
        federationId: 'fed-1',
        userId: 'u-other',
        clubId: 'club-1',
        role: FederationMemberRole.MEMBER,
        status: 'bound',
      }),
    );
    await expect(
      redeemUc.execute({
        rawCode: 'LGCY-CLUB-0001',
        userId: 'u-5',
        userName: 'Lucas',
        username: 'lucas',
      }),
    ).rejects.toBeInstanceOf(ClubAlreadyClaimedError);

    // Promoção de MEMBER com clube para ADMIN via convite staff preserva clube e usa versão otimista
    const staffInvite = new FederationInvite(
      {
        federationId: 'fed-1',
        createdByUserId: 'owner-1',
        kind: 'staff',
        code: 'LGCY-STAF-0001',
        label: 'Comissao',
        targetRole: FederationMemberRole.ADMIN,
        createdAt: now,
      },
      'inv-staff',
    );
    (m.inviteRepo.findByCode as jest.Mock).mockResolvedValueOnce(staffInvite);
    (m.memberRepo.findByUserAndFederation as jest.Mock).mockResolvedValueOnce(
      new FederationMember(
        {
          federationId: 'fed-1',
          userId: 'u-bound',
          clubId: 'club-2',
          role: FederationMemberRole.MEMBER,
          status: 'bound',
          version: 3,
        },
        'mem-bound',
      ),
    );
    (m.inviteRepo.findById as jest.Mock).mockResolvedValueOnce(
      new FederationInvite(
        {
          federationId: 'fed-1',
          createdByUserId: 'owner-1',
          kind: 'staff',
          code: 'LGCY-STAF-0001',
          label: 'Comissao',
          targetRole: FederationMemberRole.ADMIN,
          maxUses: 5,
          usedCount: 3,
          createdAt: now,
        },
        'inv-staff',
      ),
    );
    const staffRes = await redeemUc.execute({
      rawCode: 'LGCY-STAF-0001',
      userId: 'u-bound',
      userName: 'Bound',
      username: 'bound',
    });
    expect(staffRes.redirectTarget).toBe('staff_panel');
    expect(staffRes.assignedRole).toBe(FederationMemberRole.ADMIN);
    expect(m.spies.memberUpdateSpy).toHaveBeenLastCalledWith(
      expect.objectContaining({
        clubId: 'club-2',
        status: 'bound',
        version: 4,
      }),
      { expectedVersion: 3 },
    );
    const staffAuditCalls = m.spies.auditRecordSpy.mock.calls as Array<
      [
        {
          action: string;
          before: { usedCount: number };
          after: { usedCount: number };
        },
      ]
    >;
    const staffInviteAuditCall = staffAuditCalls
      .filter((call) => call[0].action === 'INVITE_REDEEMED')
      .at(-1)?.[0];
    expect(staffInviteAuditCall?.before.usedCount).toBe(2);
    expect(staffInviteAuditCall?.after.usedCount).toBe(3);

    // FED-MEM-06 / A12-04 / A12-05: resgate de club_locked por membro em waitlist adquire locks, compacta fila e audita usedCount pós-incremento
    (m.inviteRepo.findByCode as jest.Mock).mockResolvedValueOnce(clubInvite);
    (m.memberRepo.findByUserAndFederation as jest.Mock).mockResolvedValueOnce(
      new FederationMember(
        {
          federationId: 'fed-1',
          userId: 'u-wl-redeem',
          role: FederationMemberRole.MEMBER,
          status: 'waitlist',
          waitlistPosition: 1,
          version: 2,
          joinedAt: now,
        },
        'mem-wl-redeem',
      ),
    );
    (m.inviteRepo.findById as jest.Mock).mockResolvedValueOnce(
      new FederationInvite(
        {
          federationId: 'fed-1',
          createdByUserId: 'owner-1',
          kind: 'club_locked',
          code: 'LGCY-CLUB-0001',
          label: 'Assumir Arsenal',
          targetRole: FederationMemberRole.MEMBER,
          targetClubId: 'club-1',
          maxUses: 1,
          usedCount: 1,
          createdAt: now,
        },
        'inv-club',
      ),
    );
    await redeemUc.execute({
      rawCode: 'LGCY-CLUB-0001',
      userId: 'u-wl-redeem',
      userName: 'Waitlist User',
      username: 'wluser',
    });
    expect(m.spies.lockWaitlistSpy).toHaveBeenCalledWith('fed-1');
    expect(m.spies.drawLockSeasonSpy).toHaveBeenCalledWith('fed-1', 'season-1');
    expect(m.spies.compactWaitlistSpy).toHaveBeenCalledWith('fed-1', now);
    const auditCalls = m.spies.auditRecordSpy.mock.calls as Array<
      [
        {
          action: string;
          before: { usedCount: number };
          after: { usedCount: number };
        },
      ]
    >;
    const inviteAuditCall = auditCalls
      .filter((call) => call[0].action === 'INVITE_REDEEMED')
      .at(-1)?.[0];
    expect(inviteAuditCall?.before.usedCount).toBe(0);
    expect(inviteAuditCall?.after.usedCount).toBe(1);
  });

  it('FED-INV-02, FED-INV-05, FED-MEM-02, FIN-AUT-01 (A12-01/02/03/09): lista convites com actorRole/canManageInvites + SQL actions filter + saldo vivo, e preview aplica sigilo em club_locked e omite targetClub quando inativo', async () => {
    const m = createMocks();
    const listUc = new ListFederationInvitesUseCase(
      m.fedRepo,
      m.memberRepo,
      m.inviteRepo,
      m.findActiveSeason,
      m.listSeasonComps,
      m.listSeasonClubs,
      m.rosterStats,
      m.listClubAccounts,
      m.auditList,
      clock,
    );

    const listed = await listUc.execute({
      federationId: 'fed-1',
      actorRole: FederationMemberRole.ADMIN,
      actorClubId: null,
    });
    expect(listed.actorRole).toBe(FederationMemberRole.ADMIN);
    expect(listed.canManageInvites).toBe(true);
    expect(listed.clubs[0].budget).toBe(72_500_000);
    expect(listed.clubs[0].averageOvr).toBe(84.5);
    expect(m.spies.auditListSpy).toHaveBeenCalledWith({
      federationId: 'fed-1',
      actions: INVITE_AUDIT_ACTION_NAMES,
      limit: 50,
    });

    // Preview de club_locked ativo sob hidePreDrawnRoster=true (balanced_auto + pre_deploy) oculta averageOvr (A12-02)
    const previewUc = new PreviewFederationInviteUseCase(
      m.inviteRepo,
      m.fedRepo,
      m.memberRepo,
      m.findActiveSeason,
      m.countClubs,
      m.findClubsByIds,
      m.listSeasonComps,
      m.rosterStats,
      m.listClubAccounts,
      clock,
    );
    const activeClubInvite = new FederationInvite(
      {
        federationId: 'fed-1',
        createdByUserId: 'owner-1',
        kind: 'club_locked',
        code: 'LGCY-PREV-0001',
        label: 'Preview Arsenal',
        targetRole: FederationMemberRole.MEMBER,
        targetClubId: 'club-1',
        maxUses: 1,
        createdAt: now,
      },
      'inv-prev',
    );
    (m.inviteRepo.findByCodeWithDetails as jest.Mock).mockResolvedValueOnce({
      invite: activeClubInvite,
      createdByName: 'Owner',
      revokedByName: null,
      redemptions: [],
    });

    const preview = await previewUc.execute({
      rawCode: 'lgcy-prev-0001',
      viewerUserId: 'u-visitor',
    });
    expect(preview.invite.effectiveStatus).toBe('active');
    expect(preview.targetClub?.name).toBe('Arsenal');
    expect(preview.targetClub?.budget).toBe(72_500_000);
    expect(preview.targetClub?.averageOvr).toBeNull();

    // Preview de convite inativo (revoked) omite targetClub e targetClubId/Name (A12-02)
    // e, em federação privada para não-membro, também oculta métricas de ocupação (PLT-TEN-02)
    const privateFederation = new Federation(
      {
        ownerId: 'owner-1',
        name: 'Liga Privada',
        slug: 'liga-privada',
        visibility: 'private',
        status: 'closed',
        clubAssignmentMode: 'self_pick',
        clubAssignmentPolicy: {
          mode: 'self_pick',
          allowPreferenceList: true,
          hidePreDrawnRoster: true,
          respectDivisionsOnDraw: true,
          allowWaitlistWhenFull: true,
          allowSpectatorOrAdminWithoutClub: true,
        },
        createdAt: now,
      },
      'fed-1',
    );
    (m.fedRepo.findByIdWithOwner as jest.Mock).mockResolvedValueOnce({
      federation: privateFederation,
      ownerName: 'Owner',
    });
    (m.inviteRepo.findByCodeWithDetails as jest.Mock).mockResolvedValueOnce({
      invite: activeClubInvite.revoke({ revokedByUserId: 'owner-1', now }),
      createdByName: 'Owner',
      revokedByName: 'Owner',
      redemptions: [],
    });
    const revokedPreview = await previewUc.execute({
      rawCode: 'lgcy-prev-0001',
      viewerUserId: 'u-visitor',
    });
    expect(revokedPreview.invite.effectiveStatus).toBe('revoked');
    expect(revokedPreview.targetClub).toBeNull();
    expect(revokedPreview.invite.targetClubId).toBeNull();
    expect(revokedPreview.invite.targetClubName).toBeNull();
    expect(revokedPreview.federation.totalClubs).toBe(0);
    expect(revokedPreview.federation.occupiedClubs).toBe(0);
    expect(revokedPreview.federation.vacantClubs).toBe(0);
    expect(m.spies.findActiveSeasonSpy).toHaveBeenLastCalledWith('fed-1', {
      includeFinished: true,
    });

    // Preview com código < 6 caracteres retorna InviteNotFoundError (A12-17)
    await expect(
      previewUc.execute({ rawCode: '1234', viewerUserId: 'u-visitor' }),
    ).rejects.toBeInstanceOf(InviteNotFoundError);
  });

  it('FED-INV-04 & FED-INV-05: rejeita rotação de convite já revogado e diferencia revogado em corrida de consumo ilimitado', async () => {
    const m = createMocks();
    const revokedInvite = new FederationInvite(
      {
        federationId: 'fed-1',
        createdByUserId: 'owner-1',
        kind: 'general',
        code: 'LGCY-REV1-0001',
        label: 'Revogado',
        targetRole: FederationMemberRole.MEMBER,
        revokedAt: now,
        revokedByUserId: 'owner-1',
        createdAt: now,
      },
      'inv-revoked',
    );

    const rotateUc = new RotateFederationInviteUseCase(
      m.inviteRepo,
      m.memberRepo,
      m.findActiveSeason,
      m.findClubsByIds,
      m.listSeasonComps,
      m.tx,
      m.auditRecord,
      m.outbox,
      clock,
      random,
    );
    (m.inviteRepo.findById as jest.Mock).mockResolvedValueOnce(revokedInvite);
    await expect(
      rotateUc.execute({
        federationId: 'fed-1',
        inviteId: 'inv-revoked',
        actorUserId: 'owner-1',
        actorName: 'Owner',
        actorRole: FederationMemberRole.OWNER,
      }),
    ).rejects.toMatchObject({ code: 'INVITE_REVOKED' });

    const unlimitedGeneral = new FederationInvite(
      {
        federationId: 'fed-1',
        createdByUserId: 'owner-1',
        kind: 'general',
        code: 'LGCY-GEN1-0001',
        label: 'Geral Ilimitado',
        targetRole: FederationMemberRole.MEMBER,
        maxUses: null,
        createdAt: now,
      },
      'inv-gen',
    );
    const redeemUc = new RedeemFederationInviteUseCase(
      m.inviteRepo,
      m.fedRepo,
      m.memberRepo,
      m.joinReqRepo,
      m.prefRepo,
      m.drawRepo,
      m.findActiveSeason,
      m.findClubsByIds,
      m.listSeasonComps,
      m.listClubAccounts,
      m.updateClubEconomy,
      m.openTenure,
      m.tx,
      m.auditRecord,
      m.outbox,
      clock,
      random,
    );
    (m.inviteRepo.findByCode as jest.Mock).mockResolvedValueOnce(
      unlimitedGeneral,
    );
    (
      m.inviteRepo.incrementUsedCountAtomically as jest.Mock
    ).mockResolvedValueOnce(false);
    (m.inviteRepo.findById as jest.Mock).mockResolvedValueOnce(revokedInvite);

    await expect(
      redeemUc.execute({
        rawCode: 'LGCY-GEN1-0001',
        userId: 'u-new',
        userName: 'Novo',
        username: 'novo',
      }),
    ).rejects.toMatchObject({ code: 'INVITE_REVOKED' });
  });
});
