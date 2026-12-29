import { verifyClubDrawFingerprint } from '@repo/contracts';
import { ListFederationAuditLogsUseCase } from 'src/modules/audit/application/use-cases/list-federation-audit-logs/list-federation-audit-logs.use-case';
import { RecordAuditLogUseCase } from 'src/modules/audit/application/use-cases/record-audit-log/record-audit-log.use-case';
import {
  FindClubsByIdsUseCase,
  GetClubsRosterStatsUseCase,
  ListSeasonClubsUseCase,
} from 'src/modules/club/application/use-cases/club-queries/club-queries.use-case';
import {
  CloseClubManagerTenureUseCase,
  OpenClubManagerTenureUseCase,
} from 'src/modules/club/application/use-cases/manage-club-tenure/manage-club-tenure.use-case';
import { UpdateClubEconomyUseCase } from 'src/modules/club/application/use-cases/update-club-economy/update-club-economy.use-case';
import { ListSeasonCompetitionsUseCase } from 'src/modules/competition/application/use-cases/list-season-competitions/list-season-competitions.use-case';
import { FederationNotFoundError } from 'src/modules/federation/application/errors/federation-not-found.error';
import {
  ActiveSeasonRequiredError,
  CannotUnassignOwnerClubError,
  ClubReservedByInviteError,
  DraftInProgressError,
  OnboardingModeNotAllowedError,
  WaitlistError,
} from 'src/modules/federation/application/errors/federation-onboarding.errors';
import { ActiveDraftSessionCheckerPort } from 'src/modules/federation/application/ports/active-draft-session-checker.port';
import { ClubChangeRequest } from 'src/modules/federation/domain/entities/club-change-request.entity';
import { ClubDrawCheckin } from 'src/modules/federation/domain/entities/club-draw-checkin.entity';
import { ClubDrawSession } from 'src/modules/federation/domain/entities/club-draw-session.entity';
import { ClubPreferenceRequest } from 'src/modules/federation/domain/entities/club-preference-request.entity';
import { FederationInvite } from 'src/modules/federation/domain/entities/federation-invite.entity';
import { FederationJoinRequest } from 'src/modules/federation/domain/entities/federation-join-request.entity';
import { FederationMember } from 'src/modules/federation/domain/entities/federation-member.entity';
import { Federation } from 'src/modules/federation/domain/entities/federation.entity';
import {
  ClubAssignmentMode,
  ClubDrawMode,
} from 'src/modules/federation/domain/enums/federation.enum';
import { ClubChangeRequestRepository } from 'src/modules/federation/domain/repositories/club-change-request.repository';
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
import {
  ClaimClubUseCase,
  ManageWaitlistAndSpectatorUseCase,
} from './claim-and-waitlist.use-case';
import {
  ADMIN_ONBOARDING_AUDIT_ACTIONS,
  GetFederationOnboardingUseCase,
  PUBLIC_ONBOARDING_AUDIT_ACTIONS,
} from './get-federation-onboarding.use-case';
import { ManageClubChangesUseCase } from './manage-club-changes.use-case';
import { ManageClubDrawUseCase } from './manage-club-draw.use-case';
import { ManageClubPreferencesUseCase } from './manage-club-preferences.use-case';
import {
  JoinFederationUseCase,
  ManageJoinRequestsUseCase,
} from './manage-join-requests.use-case';

describe('Federation Onboarding & Blind Club Draw Use Cases (FED-MEM-01..12, FED-INV-01, FIN-AUT-01, PLT-TEN-01..02, T05-05)', () => {
  const now = new Date('2026-12-14T12:00:00.000Z');
  let seq = 0;
  const clock: Clock = { now: () => now, nowMs: () => now.getTime() };
  const random: Random = {
    uuid: () => `uuid-${++seq}`,
    next: () => 0,
    nextInt: (min, max) => min + (seq++ % (max - min + 1)),
    createSeeded: jest.fn(),
  };

  const makeFederation = (
    overrides: {
      visibility?: 'public' | 'request' | 'private';
      mode?: ClubAssignmentMode;
      drawMode?: ClubDrawMode;
      allowWaitlistWhenFull?: boolean;
      allowSpectatorOrAdminWithoutClub?: boolean;
      hidePreDrawnRoster?: boolean;
    } = {},
  ) =>
    new Federation(
      {
        ownerId: 'owner-1',
        name: 'Liga Master',
        slug: 'liga-master',
        visibility: overrides.visibility ?? 'public',
        status: overrides.visibility === 'private' ? 'closed' : 'open',
        clubAssignmentMode: overrides.mode ?? 'self_pick',
        clubAssignmentPolicy: {
          mode: overrides.mode ?? 'self_pick',
          allowPreferenceList: true,
          hidePreDrawnRoster: overrides.hidePreDrawnRoster ?? true,
          respectDivisionsOnDraw: true,
          drawMode: overrides.drawMode ?? 'top_down_divisions',
          allowWaitlistWhenFull: overrides.allowWaitlistWhenFull ?? true,
          allowSpectatorOrAdminWithoutClub:
            overrides.allowSpectatorOrAdminWithoutClub ?? true,
        },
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
      seed: 'SECRET-DRAFT-SEED-999',
      draftMode: 'balanced_auto',
      executionTiming: 'pre_deploy',
    },
    financesConfig: {
      balanceVisibility: 'public',
    },
    operationsConfig: {},
  };

  const club1 = {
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

  const club2 = {
    id: 'club-2',
    federationId: 'fed-1',
    name: 'Barcelona',
    abbreviation: 'BAR',
    logoUrl: null,
    divisionCompetitionId: 'div-2',
    initialBudget: 60_000_000n,
    isEconomyFrozen: true,
    version: 1,
  };

  const buildDeps = (fed = makeFederation()) => {
    const fedRepo = {
      create: jest.fn(),
      findById: jest.fn().mockResolvedValue(fed),
      findByIdWithOwner: jest
        .fn()
        .mockResolvedValue({ federation: fed, ownerName: 'Owner' }),
      findBySlug: jest.fn(),
      findPublicFederations: jest.fn(),
    } as FederationRepository;

    const memberCreateSpy = jest.fn().mockResolvedValue(undefined);
    const memberUpdateSpy = jest.fn().mockResolvedValue(undefined);
    const lockWaitlistSpy = jest.fn().mockResolvedValue(undefined);
    const compactWaitlistSpy = jest.fn().mockResolvedValue(undefined);
    const memberRepo = {
      create: memberCreateSpy,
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

    const revokeActiveClubLockedSpy = jest.fn().mockResolvedValue(0);
    const inviteRepo = {
      create: jest.fn().mockResolvedValue(undefined),
      findById: jest.fn(),
      findByCode: jest.fn(),
      findByCodeWithDetails: jest.fn(),
      listByFederationWithDetails: jest.fn().mockResolvedValue([]),
      findActiveClubLockedByClubId: jest.fn().mockResolvedValue(null),
      listActiveClubLockedByFederation: jest.fn().mockResolvedValue([]),
      revokeActiveClubLockedByClubId: revokeActiveClubLockedSpy,
      revokeExpiredClubLockedByClubId: jest.fn().mockResolvedValue(0),
      revokeWithVersion: jest.fn().mockResolvedValue(true),
      incrementUsedCountAtomically: jest.fn().mockResolvedValue(true),
      createRedemption: jest.fn().mockResolvedValue(undefined),
      hasUserRedeemedInvite: jest.fn().mockResolvedValue(false),
    } as FederationInviteRepository;

    const joinReqRepo = {
      create: jest.fn().mockResolvedValue(undefined),
      update: jest.fn().mockResolvedValue(true),
      findById: jest.fn(),
      findByIdWithUser: jest.fn(),
      findPendingByUser: jest.fn().mockResolvedValue(null),
      listByFederation: jest.fn().mockResolvedValue([]),
    } as FederationJoinRequestRepository;

    const prefRepo = {
      create: jest.fn().mockResolvedValue(undefined),
      update: jest.fn().mockResolvedValue(true),
      findById: jest.fn(),
      findByIdWithUser: jest.fn(),
      findPendingByMember: jest.fn().mockResolvedValue(null),
      listBySeason: jest.fn().mockResolvedValue([]),
      cancelPendingByMember: jest.fn().mockResolvedValue(0),
    } as ClubPreferenceRequestRepository;

    const changeRepo = {
      create: jest.fn().mockResolvedValue(undefined),
      update: jest.fn().mockResolvedValue(true),
      findById: jest.fn(),
      findByIdWithUser: jest.fn(),
      findPendingByMember: jest.fn().mockResolvedValue(null),
      listBySeason: jest.fn().mockResolvedValue([]),
      cancelPendingByMember: jest.fn().mockResolvedValue(0),
    } as ClubChangeRequestRepository;

    const drawLockSeasonSpy = jest.fn().mockResolvedValue(undefined);
    const drawCreateSessionSpy = jest.fn().mockResolvedValue(undefined);
    const drawAddCheckinSpy = jest.fn().mockResolvedValue(undefined);
    const drawRemoveCheckinInOpenLobbySpy = jest.fn().mockResolvedValue(false);
    const drawRepo = {
      lockSeasonForDrawSession: drawLockSeasonSpy,
      createSession: drawCreateSessionSpy,
      updateSession: jest.fn().mockResolvedValue(true),
      lockSessionForUpdate: jest.fn().mockResolvedValue(null),
      findLatestBySeason: jest.fn().mockResolvedValue(null),
      listBySeason: jest.fn().mockResolvedValue([]),
      findLobbyBySeason: jest.fn().mockResolvedValue(null),
      listCheckins: jest.fn().mockResolvedValue([]),
      addCheckin: drawAddCheckinSpy,
      upsertCheckin: jest.fn().mockResolvedValue(undefined),
      updateCheckinPotDivision: jest.fn().mockResolvedValue(true),
      removeCheckin: jest.fn().mockResolvedValue(false),
      removeCheckinInOpenLobby: drawRemoveCheckinInOpenLobbySpy,
    } as ClubDrawSessionRepository;

    const activeDraftChecker = {
      hasActiveDraftSession: jest.fn().mockResolvedValue(false),
    } as ActiveDraftSessionCheckerPort;

    const findActiveSeason = {
      execute: jest.fn().mockResolvedValue(activeSeason),
    } as unknown as FindActiveSeasonByFederationUseCase;
    const listComps = {
      execute: jest.fn().mockResolvedValue([
        {
          id: 'div-1',
          kind: 'league',
          name: 'Série A',
          acronym: 'SRA',
          divisionLevel: 1,
          color: '#9cff93',
          clubsCount: 1,
        },
        {
          id: 'div-2',
          kind: 'league',
          name: 'Série B',
          acronym: 'SRB',
          divisionLevel: 2,
          color: '#60a5fa',
          clubsCount: 1,
        },
      ]),
    } as unknown as ListSeasonCompetitionsUseCase;
    const listSeasonClubs = {
      execute: jest.fn().mockResolvedValue([club1, club2]),
    } as unknown as ListSeasonClubsUseCase;
    const findClubsByIds = {
      execute: jest.fn().mockResolvedValue([club1]),
    } as unknown as FindClubsByIdsUseCase;
    const rosterStats = {
      execute: jest.fn().mockResolvedValue(
        new Map([
          [
            'club-1',
            {
              squadCount: 20,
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
              accountingBalance: 88_000_000n,
              availableBalance: 88_000_000n,
              escrowReserved: 0n,
              lastSequence: 2,
              currentRoundNumber: 1,
              version: 2,
            },
          ],
          [
            'club-2',
            {
              clubId: 'club-2',
              accountingBalance: 45_000_000n,
              availableBalance: 45_000_000n,
              escrowReserved: 0n,
              lastSequence: 2,
              currentRoundNumber: 1,
              version: 2,
            },
          ],
        ]),
      ),
    } as unknown as ListFederationClubAccountsUseCase;
    const updateClubEconomySpy = jest
      .fn()
      .mockImplementation(
        (args: { clubId: string; isEconomyFrozen: boolean }) =>
          Promise.resolve({
            ...club1,
            id: args.clubId,
            isEconomyFrozen: args.isEconomyFrozen,
            version: 2,
          }),
      );
    const updateClubEconomy = {
      execute: updateClubEconomySpy,
    } as unknown as UpdateClubEconomyUseCase;
    const openTenureSpy = jest
      .fn()
      .mockResolvedValue({ id: 'ten-1', startedAt: now });
    const openTenure = {
      execute: openTenureSpy,
    } as unknown as OpenClubManagerTenureUseCase;
    const closeTenureByMemberSpy = jest.fn().mockResolvedValue(1);
    const closeTenure = {
      closeByMember: closeTenureByMemberSpy,
      closeByClub: jest.fn().mockResolvedValue(1),
    } as unknown as CloseClubManagerTenureUseCase;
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
      changeRepo,
      drawRepo,
      activeDraftChecker,
      findActiveSeason,
      listComps,
      listSeasonClubs,
      findClubsByIds,
      rosterStats,
      listClubAccounts,
      updateClubEconomy,
      openTenure,
      closeTenure,
      auditRecord,
      auditList,
      outbox,
      tx,
      spies: {
        memberCreateSpy,
        memberUpdateSpy,
        lockWaitlistSpy,
        compactWaitlistSpy,
        revokeActiveClubLockedSpy,
        drawLockSeasonSpy,
        drawCreateSessionSpy,
        drawAddCheckinSpy,
        drawRemoveCheckinInOpenLobbySpy,
        updateClubEconomySpy,
        openTenureSpy,
        closeTenureByMemberSpy,
        auditRecordSpy,
        auditListSpy,
        outboxSpy,
      },
    };
  };

  beforeEach(() => {
    seq = 0;
  });

  it('FED-MEM-01, FED-MEM-12, PLT-TEN-02 & A12-08/A12-14: pública lotada sem fila nem espectador lança FEDERATION_FULL; review de joinRequest exige OWNER/ADMIN e registra nome do alvo', async () => {
    // Pública lotada sem fila nem modo espectador -> FEDERATION_FULL
    const fullDeps = buildDeps(
      makeFederation({
        visibility: 'public',
        allowWaitlistWhenFull: false,
        allowSpectatorOrAdminWithoutClub: false,
      }),
    );
    (
      fullDeps.memberRepo.countOccupiedClubsByFederationIds as jest.Mock
    ).mockResolvedValueOnce(new Map([['fed-1', 2]]));
    const fullJoinUc = new JoinFederationUseCase(
      fullDeps.fedRepo,
      fullDeps.memberRepo,
      fullDeps.joinReqRepo,
      fullDeps.findActiveSeason,
      fullDeps.listSeasonClubs,
      fullDeps.tx,
      fullDeps.auditRecord,
      fullDeps.outbox,
      clock,
      random,
    );
    await expect(
      fullJoinUc.execute({
        federationId: 'fed-1',
        userId: 'u-late',
        userName: 'Late',
        username: 'late',
      }),
    ).rejects.toMatchObject({ code: 'FEDERATION_FULL', kind: 'CONFLICT' });

    // Pública com vaga -> entra normalmente
    const publicDeps = buildDeps(makeFederation({ visibility: 'public' }));
    const joinUc = new JoinFederationUseCase(
      publicDeps.fedRepo,
      publicDeps.memberRepo,
      publicDeps.joinReqRepo,
      publicDeps.findActiveSeason,
      publicDeps.listSeasonClubs,
      publicDeps.tx,
      publicDeps.auditRecord,
      publicDeps.outbox,
      clock,
      random,
    );
    const joined = await joinUc.execute({
      federationId: 'fed-1',
      userId: 'u-1',
      userName: 'Ana',
      username: 'ana',
    });
    expect(joined.alreadyMember).toBe(false);

    // Privada -> 404 anti-enumeração
    const privateDeps = buildDeps(makeFederation({ visibility: 'private' }));
    const privateJoinUc = new JoinFederationUseCase(
      privateDeps.fedRepo,
      privateDeps.memberRepo,
      privateDeps.joinReqRepo,
      privateDeps.findActiveSeason,
      privateDeps.listSeasonClubs,
      privateDeps.tx,
      privateDeps.auditRecord,
      privateDeps.outbox,
      clock,
      random,
    );
    await expect(
      privateJoinUc.execute({
        federationId: 'fed-1',
        userId: 'u-outsider',
        userName: 'Out',
        username: 'out',
      }),
    ).rejects.toBeInstanceOf(FederationNotFoundError);

    // Request -> RBAC em list/review e nome do alvo no auditLog (T05-05, A12-14)
    const reqDeps = buildDeps(makeFederation({ visibility: 'request' }));
    const manageReqUc = new ManageJoinRequestsUseCase(
      reqDeps.fedRepo,
      reqDeps.memberRepo,
      reqDeps.joinReqRepo,
      reqDeps.tx,
      reqDeps.auditRecord,
      reqDeps.outbox,
      clock,
      random,
    );
    await expect(
      manageReqUc.list({
        federationId: 'fed-1',
        actorRole: FederationMemberRole.COMMISSIONER,
      }),
    ).rejects.toBeInstanceOf(InsufficientFederationRoleError);
    await expect(
      manageReqUc.review({
        federationId: 'fed-1',
        requestId: 'jr-1',
        decision: 'approve',
        actorUserId: 'com-1',
        actorName: 'Com',
        actorRole: FederationMemberRole.COMMISSIONER,
      }),
    ).rejects.toBeInstanceOf(InsufficientFederationRoleError);

    (reqDeps.joinReqRepo.findByIdWithUser as jest.Mock).mockResolvedValueOnce({
      request: new FederationJoinRequest(
        { federationId: 'fed-1', userId: 'u-1', message: 'Oi', createdAt: now },
        'jr-1',
      ),
      userName: 'Ana Silva',
      username: 'anasilva',
      reviewedByName: null,
    });
    const approved = await manageReqUc.review({
      federationId: 'fed-1',
      requestId: 'jr-1',
      decision: 'approve',
      actorUserId: 'owner-1',
      actorName: 'Owner',
      actorRole: FederationMemberRole.OWNER,
    });
    expect(approved.status).toBe('approved');
    const joinAuditCall = (
      reqDeps.spies.auditRecordSpy.mock.calls.at(-1) as [
        { action: string; metadata?: { summary?: string } },
      ]
    )[0];
    expect(joinAuditCall.action).toBe('JOIN_REQUEST_APPROVED');
    expect(joinAuditCall.metadata?.summary).toContain('Ana Silva (@anasilva)');
  });

  it('PLT-TEN-01, FED-MEM-02, FED-MEM-05, FIN-AUT-01 (A12-02/03/06/09, A13-01/09): onboarding aplica sigilo, filtra auditLog no SQL, mascara saldo em club_and_admins, omite seed/pairs em lobby e expõe unassignedMembers só para OWNER/ADMIN', async () => {
    const deps = buildDeps(
      makeFederation({
        mode: 'self_pick',
        hidePreDrawnRoster: true,
      }),
    );
    const restrictedSeason = {
      ...activeSeason,
      financesConfig: { balanceVisibility: 'club_and_admins' },
    };
    (deps.findActiveSeason.execute as jest.Mock).mockResolvedValue(
      restrictedSeason,
    );

    const memberCommon = new FederationMember(
      {
        federationId: 'fed-1',
        userId: 'u-member',
        role: FederationMemberRole.MEMBER,
        status: 'unassigned',
        joinedAt: now,
      },
      'mem-1',
    );
    const rivalBound = new FederationMember(
      {
        federationId: 'fed-1',
        userId: 'u-rival',
        clubId: 'club-2',
        role: FederationMemberRole.MEMBER,
        status: 'bound',
        bindingOrigin: 'self_pick',
        joinedAt: now,
      },
      'mem-2',
    );
    const ownerMember = new FederationMember(
      {
        federationId: 'fed-1',
        userId: 'owner-1',
        role: FederationMemberRole.OWNER,
        status: 'staff',
        joinedAt: now,
      },
      'mem-owner',
    );

    const lobbyDraw = new ClubDrawSession(
      {
        federationId: 'fed-1',
        seasonId: 'season-1',
        roundNumber: 1,
        drawMode: 'division_pots',
        seed: 'INTERNAL-SEED-SECRET',
        status: 'lobby',
        createdAt: now,
      },
      'ds-lobby',
    );
    (deps.drawRepo.listBySeason as jest.Mock).mockResolvedValue([lobbyDraw]);
    (deps.memberRepo.findManyByFederation as jest.Mock).mockResolvedValue([
      { member: ownerMember, userName: 'Owner', username: 'owner' },
      { member: memberCommon, userName: 'Ana', username: 'ana' },
      { member: rivalBound, userName: 'Rival', username: 'rival' },
    ]);

    const uc = new GetFederationOnboardingUseCase(
      deps.fedRepo,
      deps.memberRepo,
      deps.inviteRepo,
      deps.joinReqRepo,
      deps.prefRepo,
      deps.changeRepo,
      deps.drawRepo,
      deps.activeDraftChecker,
      deps.findActiveSeason,
      deps.listComps,
      deps.listSeasonClubs,
      deps.rosterStats,
      deps.listClubAccounts,
      deps.auditList,
      clock,
    );

    // 1. Visitante não-membro: managerId NUNCA é 'occupied' (usa isOccupied) e saldo de clube ocupado é mascarado (A12-09)
    (
      deps.memberRepo.findByUserAndFederation as jest.Mock
    ).mockResolvedValueOnce(null);
    const visitorRes = await uc.execute({
      federationId: 'fed-1',
      userId: 'u-visitor',
      userName: 'Vis',
      username: 'vis',
    });
    expect(visitorRes.accessState).toBe('not_joined');
    const visClub1 = visitorRes.clubs.find((c) => c.id === 'club-1')!;
    const visClub2 = visitorRes.clubs.find((c) => c.id === 'club-2')!;
    expect(visClub1.isOccupied).toBe(false);
    expect(visClub1.budget).toBe(88_000_000);
    expect(visClub1.isBudgetMasked).toBe(false);
    expect(visClub2.isOccupied).toBe(true);
    expect(visClub2.managerId).toBeNull();
    expect(visClub2.budget).toBe(0);
    expect(visClub2.isBudgetMasked).toBe(true);
    expect(visitorRes.unassignedMembers).toEqual([]);

    // 2. Membro comum: auditLog filtrado no SQL por PUBLIC_ONBOARDING_AUDIT_ACTIONS,
    // seed/fingerprint/pairs=null no lobby (A13-01), unassignedMembers=[], saldo rival mascarado, clube vago mascarado por FED-MEM-02
    (
      deps.memberRepo.findByUserAndFederation as jest.Mock
    ).mockResolvedValueOnce(memberCommon);
    const memberRes = await uc.execute({
      federationId: 'fed-1',
      userId: 'u-member',
      userName: 'Ana',
      username: 'ana',
    });
    expect(deps.spies.auditListSpy).toHaveBeenLastCalledWith({
      federationId: 'fed-1',
      actions: PUBLIC_ONBOARDING_AUDIT_ACTIONS,
      limit: 30,
    });
    expect(memberRes.unassignedMembers).toEqual([]);
    expect(memberRes.drawSession?.seed).toBeNull();
    expect(memberRes.drawSession?.fingerprint).toBeNull();
    expect(memberRes.drawSession?.pairs).toEqual([]);
    expect(memberRes.drawSession?.participants[0]).toEqual(
      expect.objectContaining({
        role: FederationMemberRole.OWNER,
        memberStatus: 'staff',
        potDivisionId: null,
      }),
    );
    const memClub1 = memberRes.clubs.find((c) => c.id === 'club-1')!;
    const memClub2 = memberRes.clubs.find((c) => c.id === 'club-2')!;
    expect(memClub1.averageOvr).toBeNull(); // vago mascarado
    expect(memClub1.budget).toBe(88_000_000); // vago elegível visível
    expect(memClub2.budget).toBe(0); // rival ocupado mascarado em club_and_admins
    expect(memClub2.isBudgetMasked).toBe(true);

    // 3. OWNER: vê unassignedMembers (A12-06), auditLog ADMIN_ONBOARDING_AUDIT_ACTIONS, saldo rival, mas AINDA NÃO vê seed no lobby (A13-02)!
    (
      deps.memberRepo.findByUserAndFederation as jest.Mock
    ).mockResolvedValueOnce(ownerMember);
    const ownerRes = await uc.execute({
      federationId: 'fed-1',
      userId: 'owner-1',
      userName: 'Owner',
      username: 'owner',
    });
    expect(deps.spies.auditListSpy).toHaveBeenLastCalledWith({
      federationId: 'fed-1',
      actions: ADMIN_ONBOARDING_AUDIT_ACTIONS,
      limit: 30,
    });
    expect(ownerRes.unassignedMembers).toHaveLength(2);
    expect(ownerRes.drawSession?.seed).toBeNull();
    expect(ownerRes.clubs.find((c) => c.id === 'club-2')?.budget).toBe(
      45_000_000,
    );

    // 4. FED-MEM-02 regressão: clube ocupado em balanced_auto+pre_deploy NÃO é mascarado para MEMBER,
    // e temporada active pós-draft ao vivo (snake + post_deploy) NÃO mascara nenhum clube
    (deps.rosterStats.execute as jest.Mock).mockResolvedValue(
      new Map([
        [
          'club-1',
          {
            squadCount: 20,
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
        [
          'club-2',
          {
            squadCount: 21,
            averageOvr: 86.2,
            highlightPlayers: [
              {
                playerId: 'p-2',
                name: 'Ronaldinho',
                position: 'AMF',
                overall: 95,
                isPreAllocated: false,
              },
            ],
          },
        ],
      ]),
    );
    (
      deps.memberRepo.findByUserAndFederation as jest.Mock
    ).mockResolvedValueOnce(memberCommon);
    const occupiedVisibleRes = await uc.execute({
      federationId: 'fed-1',
      userId: 'u-member',
      userName: 'Ana',
      username: 'ana',
    });
    expect(
      occupiedVisibleRes.clubs.find((c) => c.id === 'club-1')?.averageOvr,
    ).toBeNull();
    expect(
      occupiedVisibleRes.clubs.find((c) => c.id === 'club-2')?.averageOvr,
    ).toBe(86.2);

    (deps.findActiveSeason.execute as jest.Mock).mockResolvedValueOnce({
      ...activeSeason,
      status: 'active',
      draftConfig: { draftMode: 'snake', executionTiming: 'post_deploy' },
    });
    (
      deps.memberRepo.findByUserAndFederation as jest.Mock
    ).mockResolvedValueOnce(memberCommon);
    const postLiveDraftRes = await uc.execute({
      federationId: 'fed-1',
      userId: 'u-member',
      userName: 'Ana',
      username: 'ana',
    });
    expect(
      postLiveDraftRes.clubs.find((c) => c.id === 'club-1')?.averageOvr,
    ).toBe(84.5);
    expect(
      postLiveDraftRes.clubs.find((c) => c.id === 'club-1')?.highlightPlayers,
    ).toHaveLength(1);
  });

  it('FED-MEM-03, FED-MEM-06, FED-MEM-09, FED-INV-01 (A12-04/07/08): ClaimClub bloqueia em club_locked ativo, Draft live/paused e fila FIFO ativa (libera #1); enterWithoutClub persiste spectator', async () => {
    const deps = buildDeps(makeFederation({ mode: 'self_pick' }));
    const memberUnassigned = new FederationMember(
      {
        federationId: 'fed-1',
        userId: 'u-free',
        role: FederationMemberRole.MEMBER,
        status: 'unassigned',
        version: 1,
        joinedAt: now,
      },
      'mem-free',
    );
    const memberWaitlist1 = new FederationMember(
      {
        federationId: 'fed-1',
        userId: 'u-wl1',
        role: FederationMemberRole.MEMBER,
        status: 'waitlist',
        waitlistPosition: 1,
        version: 2,
        joinedAt: now,
      },
      'mem-wl1',
    );

    const claimUc = new ClaimClubUseCase(
      deps.fedRepo,
      deps.memberRepo,
      deps.inviteRepo,
      deps.prefRepo,
      deps.drawRepo,
      deps.activeDraftChecker,
      deps.findActiveSeason,
      deps.findClubsByIds,
      deps.updateClubEconomy,
      deps.openTenure,
      deps.tx,
      deps.auditRecord,
      deps.outbox,
      clock,
    );

    // 1. Draft em andamento bloqueia claim (A12-04)
    (
      deps.activeDraftChecker.hasActiveDraftSession as jest.Mock
    ).mockResolvedValueOnce(true);
    await expect(
      claimUc.execute({
        federationId: 'fed-1',
        clubId: 'club-1',
        userId: 'u-free',
        userName: 'Free',
        username: 'free',
      }),
    ).rejects.toBeInstanceOf(DraftInProgressError);

    // 2. Convite club_locked ativo bloqueia self_pick (FED-INV-01, A12-04)
    (
      deps.memberRepo.findByUserAndFederation as jest.Mock
    ).mockResolvedValueOnce(memberUnassigned);
    (
      deps.inviteRepo.findActiveClubLockedByClubId as jest.Mock
    ).mockResolvedValueOnce(
      new FederationInvite({
        federationId: 'fed-1',
        createdByUserId: 'owner-1',
        kind: 'club_locked',
        code: 'LGCY-RESV-0001',
        label: 'Reservado',
        targetRole: FederationMemberRole.MEMBER,
        targetClubId: 'club-1',
        maxUses: 1,
        createdAt: now,
      }),
    );
    await expect(
      claimUc.execute({
        federationId: 'fed-1',
        clubId: 'club-1',
        userId: 'u-free',
        userName: 'Free',
        username: 'free',
      }),
    ).rejects.toBeInstanceOf(ClubReservedByInviteError);

    // 3. Fila FIFO ativa bloqueia quem não é #1 (FED-MEM-06, A12-08)
    (
      deps.memberRepo.findByUserAndFederation as jest.Mock
    ).mockResolvedValueOnce(memberUnassigned);
    (deps.memberRepo.findManyByFederation as jest.Mock).mockResolvedValueOnce([
      { member: memberWaitlist1, userName: 'WL1', username: 'wl1' },
      { member: memberUnassigned, userName: 'Free', username: 'free' },
    ]);
    await expect(
      claimUc.execute({
        federationId: 'fed-1',
        clubId: 'club-1',
        userId: 'u-free',
        userName: 'Free',
        username: 'free',
      }),
    ).rejects.toMatchObject({ code: 'WAITLIST_PRIORITY_BLOCKED' });

    // 4. #1 da fila FIFO consegue assumir vaga e compacta fila sob lockFederationForWaitlist
    (
      deps.memberRepo.findByUserAndFederation as jest.Mock
    ).mockResolvedValueOnce(memberWaitlist1);
    (deps.memberRepo.findManyByFederation as jest.Mock).mockResolvedValueOnce([
      { member: memberWaitlist1, userName: 'WL1', username: 'wl1' },
    ]);
    const claimed = await claimUc.execute({
      federationId: 'fed-1',
      clubId: 'club-1',
      userId: 'u-wl1',
      userName: 'WL1',
      username: 'wl1',
    });
    expect(claimed.clubId).toBe('club-1');
    expect(deps.spies.lockWaitlistSpy).toHaveBeenCalledWith('fed-1');
    expect(deps.spies.compactWaitlistSpy).toHaveBeenCalled();
    expect(deps.spies.memberUpdateSpy).toHaveBeenLastCalledWith(
      expect.objectContaining({
        status: 'bound',
        clubId: 'club-1',
        version: 3,
      }),
      { expectedVersion: 2 },
    );

    // 5. enterWithoutClub persiste status='spectator' para member comum (A12-07, FED-MEM-09)
    const waitUc = new ManageWaitlistAndSpectatorUseCase(
      deps.fedRepo,
      deps.memberRepo,
      deps.prefRepo,
      deps.findActiveSeason,
      deps.listSeasonClubs,
      deps.tx,
      deps.auditRecord,
      deps.outbox,
      clock,
    );
    (
      deps.memberRepo.findByUserAndFederation as jest.Mock
    ).mockResolvedValueOnce(memberUnassigned);
    const spectatorRes = await waitUc.enterWithoutClub({
      federationId: 'fed-1',
      userId: 'u-free',
      userName: 'Free',
      username: 'free',
    });
    expect(spectatorRes.status).toBe('spectator');
    expect(deps.spies.memberUpdateSpy).toHaveBeenLastCalledWith(
      expect.objectContaining({ status: 'spectator', version: 2 }),
      { expectedVersion: 1 },
    );

    // Modo errado bloqueia claim
    const wrongModeDeps = buildDeps(makeFederation({ mode: 'club_draw' }));
    const wrongClaimUc = new ClaimClubUseCase(
      wrongModeDeps.fedRepo,
      wrongModeDeps.memberRepo,
      wrongModeDeps.inviteRepo,
      wrongModeDeps.prefRepo,
      wrongModeDeps.drawRepo,
      wrongModeDeps.activeDraftChecker,
      wrongModeDeps.findActiveSeason,
      wrongModeDeps.findClubsByIds,
      wrongModeDeps.updateClubEconomy,
      wrongModeDeps.openTenure,
      wrongModeDeps.tx,
      wrongModeDeps.auditRecord,
      wrongModeDeps.outbox,
      clock,
    );
    await expect(
      wrongClaimUc.execute({
        federationId: 'fed-1',
        clubId: 'club-1',
        userId: 'u-free',
        userName: 'Free',
        username: 'free',
      }),
    ).rejects.toBeInstanceOf(OnboardingModeNotAllowedError);
  });

  it('FED-MEM-04, FED-INV-01, T05-05 (A12-04/06/08/14): ManageClubPreferences bloqueia waitlist simultânea, temporada encerrada/antiga, auto-revoga club_locked e limpa check-in club_draw', async () => {
    const deps = buildDeps(makeFederation({ mode: 'admin_assign' }));
    const prefUc = new ManageClubPreferencesUseCase(
      deps.fedRepo,
      deps.memberRepo,
      deps.inviteRepo,
      deps.prefRepo,
      deps.drawRepo,
      deps.findActiveSeason,
      deps.listSeasonClubs,
      deps.findClubsByIds,
      deps.updateClubEconomy,
      deps.openTenure,
      deps.tx,
      deps.auditRecord,
      deps.outbox,
      clock,
      random,
    );

    // T05-05: COMMISSIONER não pode revisar nem atribuir clube
    await expect(
      prefUc.review({
        federationId: 'fed-1',
        requestId: 'pr-1',
        decision: 'reject',
        actorUserId: 'com-1',
        actorName: 'Com',
        actorRole: FederationMemberRole.COMMISSIONER,
      }),
    ).rejects.toBeInstanceOf(InsufficientFederationRoleError);
    await expect(
      prefUc.assignClubToMember({
        federationId: 'fed-1',
        memberId: 'mem-1',
        clubId: 'club-1',
        actorUserId: 'com-1',
        actorName: 'Com',
        actorRole: FederationMemberRole.COMMISSIONER,
      }),
    ).rejects.toBeInstanceOf(InsufficientFederationRoleError);

    // A12-08: membro na fila de espera não pode enviar preferência simultânea
    (
      deps.memberRepo.findByUserAndFederation as jest.Mock
    ).mockResolvedValueOnce(
      new FederationMember(
        {
          federationId: 'fed-1',
          userId: 'u-wl',
          role: FederationMemberRole.MEMBER,
          status: 'waitlist',
          waitlistPosition: 1,
        },
        'mem-wl',
      ),
    );
    await expect(
      prefUc.submit({
        federationId: 'fed-1',
        userId: 'u-wl',
        userName: 'WL',
        username: 'wl',
        preferredClubIds: ['club-1'],
        anyAvailableClub: false,
      }),
    ).rejects.toMatchObject({ code: 'WAITLIST_CONFLICTS_WITH_PREFERENCE' });

    // FED-INV-01: submit rejeita clube reservado por convite club_locked ativo
    (
      deps.memberRepo.findByUserAndFederation as jest.Mock
    ).mockResolvedValueOnce(
      new FederationMember(
        {
          federationId: 'fed-1',
          userId: 'u-free',
          role: FederationMemberRole.MEMBER,
          status: 'unassigned',
        },
        'mem-free',
      ),
    );
    (
      deps.inviteRepo.listActiveClubLockedByFederation as jest.Mock
    ).mockResolvedValueOnce([
      new FederationInvite({
        federationId: 'fed-1',
        createdByUserId: 'owner-1',
        kind: 'club_locked',
        code: 'LGCY-RSV1-0001',
        label: 'Reserva Arsenal',
        targetRole: FederationMemberRole.MEMBER,
        targetClubId: 'club-1',
        maxUses: 1,
        createdAt: now,
      }),
    ]);
    await expect(
      prefUc.submit({
        federationId: 'fed-1',
        userId: 'u-free',
        userName: 'Free',
        username: 'free',
        preferredClubIds: ['club-1'],
        anyAvailableClub: false,
      }),
    ).rejects.toBeInstanceOf(ClubReservedByInviteError);

    // A12-04: revisão de pedido de temporada anterior bloqueada com REQUEST_SEASON_MISMATCH
    (deps.prefRepo.findByIdWithUser as jest.Mock).mockResolvedValueOnce({
      request: new ClubPreferenceRequest(
        {
          federationId: 'fed-1',
          seasonId: 'season-old',
          memberId: 'mem-1',
          preferredClubIds: ['club-1'],
          anyAvailableClub: false,
          createdAt: now,
        },
        'pr-old',
      ),
      memberName: 'Ana',
      memberUsername: 'ana',
      resolvedByName: null,
    });
    await expect(
      prefUc.review({
        federationId: 'fed-1',
        requestId: 'pr-old',
        decision: 'reject',
        actorUserId: 'owner-1',
        actorName: 'Owner',
        actorRole: FederationMemberRole.OWNER,
      }),
    ).rejects.toMatchObject({ code: 'REQUEST_SEASON_MISMATCH' });

    // assignClubToMember: auto-revoga club_locked pendente, limpa check-in club_draw e registra nome do alvo no auditLog
    const unassignedMember = new FederationMember(
      {
        federationId: 'fed-1',
        userId: 'u-1',
        role: FederationMemberRole.MEMBER,
        status: 'unassigned',
        version: 1,
      },
      'mem-1',
    );
    (deps.memberRepo.findByIdWithUser as jest.Mock).mockResolvedValueOnce({
      member: unassignedMember,
      userName: 'Ana Paula',
      username: 'anapaula',
    });
    await prefUc.assignClubToMember({
      federationId: 'fed-1',
      memberId: 'mem-1',
      clubId: 'club-1',
      actorUserId: 'owner-1',
      actorName: 'Owner',
      actorRole: FederationMemberRole.OWNER,
    });
    expect(deps.spies.revokeActiveClubLockedSpy).toHaveBeenCalledWith(
      expect.objectContaining({ federationId: 'fed-1', clubId: 'club-1' }),
    );
    expect(deps.spies.drawRemoveCheckinInOpenLobbySpy).toHaveBeenCalledWith(
      'fed-1',
      'season-1',
      'mem-1',
    );
    expect(deps.spies.drawLockSeasonSpy).toHaveBeenCalledWith(
      'fed-1',
      'season-1',
    );
    const assignAuditCall = (
      deps.spies.auditRecordSpy.mock.calls.at(-1) as [
        { action: string; metadata?: { summary?: string } },
      ]
    )[0];
    expect(assignAuditCall.action).toBe('ADMIN_ASSIGNED');
    expect(assignAuditCall.metadata?.summary).toContain(
      'Ana Paula (@anapaula)',
    );
  });

  it('FED-MEM-10, FED-INV-01, T05-05 (A12-04/14): ManageClubChanges bloqueia em Draft live/paused, impede admin desvincular owner, valida seasonId, reserva club_locked e aplica ordem determinística de locks', async () => {
    const deps = buildDeps(makeFederation({ mode: 'self_pick' }));
    const changeUc = new ManageClubChangesUseCase(
      deps.memberRepo,
      deps.inviteRepo,
      deps.changeRepo,
      deps.drawRepo,
      deps.activeDraftChecker,
      deps.findActiveSeason,
      deps.findClubsByIds,
      deps.updateClubEconomy,
      deps.openTenure,
      deps.closeTenure,
      deps.tx,
      deps.auditRecord,
      deps.outbox,
      clock,
      random,
    );

    // 0. T05-05: COMMISSIONER bloqueado em review e unassignMemberClub
    await expect(
      changeUc.review({
        federationId: 'fed-1',
        requestId: 'cr-1',
        decision: 'approve',
        actorUserId: 'com-1',
        actorName: 'Com',
        actorRole: FederationMemberRole.COMMISSIONER,
      }),
    ).rejects.toBeInstanceOf(InsufficientFederationRoleError);
    await expect(
      changeUc.unassignMemberClub({
        federationId: 'fed-1',
        memberId: 'mem-1',
        actorUserId: 'com-1',
        actorName: 'Com',
        actorRole: FederationMemberRole.COMMISSIONER,
      }),
    ).rejects.toBeInstanceOf(InsufficientFederationRoleError);

    // 0b. FED-INV-01: submit rejeita clube de destino reservado por convite club_locked ativo
    (
      deps.memberRepo.findByUserAndFederation as jest.Mock
    ).mockResolvedValueOnce(
      new FederationMember(
        {
          federationId: 'fed-1',
          userId: 'u-1',
          clubId: 'club-1',
          role: FederationMemberRole.MEMBER,
          status: 'bound',
          bindingOrigin: 'self_pick',
        },
        'mem-1',
      ),
    );
    (deps.findClubsByIds.execute as jest.Mock).mockResolvedValueOnce([club2]);
    (
      deps.inviteRepo.findActiveClubLockedByClubId as jest.Mock
    ).mockResolvedValueOnce(
      new FederationInvite({
        federationId: 'fed-1',
        createdByUserId: 'owner-1',
        kind: 'club_locked',
        code: 'LGCY-RSV2-0001',
        label: 'Reserva Barca',
        targetRole: FederationMemberRole.MEMBER,
        targetClubId: 'club-2',
        maxUses: 1,
        createdAt: now,
      }),
    );
    await expect(
      changeUc.submit({
        federationId: 'fed-1',
        userId: 'u-1',
        userName: 'Ana',
        username: 'ana',
        requestedClubId: 'club-2',
      }),
    ).rejects.toBeInstanceOf(ClubReservedByInviteError);

    // 0c. A12-04: revisão de solicitação de temporada anterior lança REQUEST_SEASON_MISMATCH
    (deps.changeRepo.findByIdWithUser as jest.Mock).mockResolvedValueOnce({
      request: new ClubChangeRequest(
        {
          federationId: 'fed-1',
          seasonId: 'season-old',
          memberId: 'mem-1',
          currentClubId: 'club-1',
          requestedClubId: null,
          createdAt: now,
        },
        'cr-old',
      ),
      memberName: 'Ana',
      memberUsername: 'ana',
      reviewedByName: null,
    });
    await expect(
      changeUc.review({
        federationId: 'fed-1',
        requestId: 'cr-old',
        decision: 'reject',
        actorUserId: 'owner-1',
        actorName: 'Owner',
        actorRole: FederationMemberRole.OWNER,
      }),
    ).rejects.toMatchObject({ code: 'REQUEST_SEASON_MISMATCH' });

    // 1. Draft ativo bloqueia approve e unassignMemberClub
    (
      deps.activeDraftChecker.hasActiveDraftSession as jest.Mock
    ).mockResolvedValueOnce(true);
    await expect(
      changeUc.review({
        federationId: 'fed-1',
        requestId: 'cr-1',
        decision: 'approve',
        actorUserId: 'owner-1',
        actorName: 'Owner',
        actorRole: FederationMemberRole.OWNER,
      }),
    ).rejects.toBeInstanceOf(DraftInProgressError);

    (
      deps.activeDraftChecker.hasActiveDraftSession as jest.Mock
    ).mockResolvedValueOnce(true);
    await expect(
      changeUc.unassignMemberClub({
        federationId: 'fed-1',
        memberId: 'mem-1',
        actorUserId: 'owner-1',
        actorName: 'Owner',
        actorRole: FederationMemberRole.OWNER,
      }),
    ).rejects.toBeInstanceOf(DraftInProgressError);

    // 2. ADMIN não pode desvincular clube do OWNER (CANNOT_UNASSIGN_OWNER_CLUB)
    const boundOwner = new FederationMember(
      {
        federationId: 'fed-1',
        userId: 'owner-1',
        clubId: 'club-1',
        role: FederationMemberRole.OWNER,
        status: 'bound',
        bindingOrigin: 'self_pick',
        version: 1,
        joinedAt: now,
      },
      'mem-owner',
    );
    (deps.memberRepo.findByIdWithUser as jest.Mock).mockResolvedValueOnce({
      member: boundOwner,
      userName: 'Fundador',
      username: 'fundador',
    });
    await expect(
      changeUc.unassignMemberClub({
        federationId: 'fed-1',
        memberId: 'mem-owner',
        actorUserId: 'admin-1',
        actorName: 'Admin',
        actorRole: FederationMemberRole.ADMIN,
      }),
    ).rejects.toBeInstanceOf(CannotUnassignOwnerClubError);

    // 3. Troca aprovada reversa (club-2 -> club-1): valida ordem determinística por codepoint (club-1 antes de club-2)
    // com expectedVersion, ANTES de federationMemberRepository.update (rebindClub), auto-revogando club_locked
    const boundAdmin = new FederationMember(
      {
        federationId: 'fed-1',
        userId: 'u-admin',
        clubId: 'club-2',
        role: FederationMemberRole.ADMIN,
        status: 'bound',
        bindingOrigin: 'self_pick',
        version: 2,
        joinedAt: now,
      },
      'mem-admin',
    );
    (deps.changeRepo.findByIdWithUser as jest.Mock).mockResolvedValueOnce({
      request: new ClubChangeRequest(
        {
          federationId: 'fed-1',
          seasonId: 'season-1',
          memberId: 'mem-admin',
          currentClubId: 'club-2',
          requestedClubId: 'club-1',
          createdAt: now,
        },
        'cr-swap',
      ),
      memberName: 'Diego',
      memberUsername: 'diego',
      reviewedByName: null,
    });
    (deps.memberRepo.findById as jest.Mock).mockResolvedValueOnce(boundAdmin);
    (deps.findClubsByIds.execute as jest.Mock)
      .mockResolvedValueOnce([club2])
      .mockResolvedValueOnce([club1]);

    const swapCallOrder: string[] = [];
    deps.spies.updateClubEconomySpy.mockImplementation(
      (args: { clubId: string; isEconomyFrozen: boolean }) => {
        swapCallOrder.push(
          `club:${args.clubId}:${String(args.isEconomyFrozen)}`,
        );
        return Promise.resolve({
          ...club1,
          id: args.clubId,
          isEconomyFrozen: args.isEconomyFrozen,
          version: 2,
        });
      },
    );
    deps.spies.memberUpdateSpy.mockImplementationOnce(() => {
      swapCallOrder.push('member:update');
      return Promise.resolve(undefined);
    });

    const swapRes = await changeUc.review({
      federationId: 'fed-1',
      requestId: 'cr-swap',
      decision: 'approve',
      actorUserId: 'owner-1',
      actorName: 'Owner',
      actorRole: FederationMemberRole.OWNER,
    });
    expect(swapRes.newClubId).toBe('club-1');
    expect(swapCallOrder).toEqual([
      'club:club-1:false',
      'club:club-2:true',
      'member:update',
    ]);
    expect(deps.spies.updateClubEconomySpy).toHaveBeenCalledWith(
      expect.objectContaining({
        clubId: 'club-1',
        isEconomyFrozen: false,
        expectedVersion: 1,
      }),
    );
    expect(deps.spies.updateClubEconomySpy).toHaveBeenCalledWith(
      expect.objectContaining({
        clubId: 'club-2',
        isEconomyFrozen: true,
        expectedVersion: 1,
      }),
    );
    expect(deps.spies.revokeActiveClubLockedSpy).toHaveBeenCalledWith(
      expect.objectContaining({ federationId: 'fed-1', clubId: 'club-1' }),
    );
    expect(deps.spies.memberUpdateSpy).toHaveBeenLastCalledWith(
      expect.objectContaining({ clubId: 'club-1', version: 3 }),
      { expectedVersion: 2 },
    );
    const swapAuditCall = (
      deps.spies.auditRecordSpy.mock.calls.at(-1) as [
        { action: string; metadata?: { summary?: string } },
      ]
    )[0];
    expect(swapAuditCall.action).toBe('CLUB_CHANGED');
    expect(swapAuditCall.metadata?.summary).toContain('Diego (@diego)');

    // 4. unassignMemberClub adquire lockSeasonForDrawSession, passa expectedVersion e chama removeCheckinInOpenLobby
    (deps.memberRepo.findByIdWithUser as jest.Mock).mockResolvedValueOnce({
      member: boundAdmin,
      userName: 'Diego',
      username: 'diego',
    });
    (deps.findClubsByIds.execute as jest.Mock).mockResolvedValueOnce([club2]);
    await changeUc.unassignMemberClub({
      federationId: 'fed-1',
      memberId: 'mem-admin',
      actorUserId: 'owner-1',
      actorName: 'Owner',
      actorRole: FederationMemberRole.OWNER,
    });
    expect(deps.spies.drawLockSeasonSpy).toHaveBeenCalledWith(
      'fed-1',
      'season-1',
    );
    expect(deps.spies.drawRemoveCheckinInOpenLobbySpy).toHaveBeenCalledWith(
      'fed-1',
      'season-1',
      'mem-admin',
    );
  });

  it('FED-MEM-05, FED-MEM-06, FED-INV-01, T05-05 (A13-01..05, A13-08, A13-09, A13-12, A13-15): sorteio 100% cego com CSPRNG+adminTag verificável, potes parciais com overflow bloqueado, exclusão de club_locked, migração de excedentes para FIFO e abertura de 2ª rodada', async () => {
    const deps = buildDeps(
      makeFederation({
        mode: 'club_draw',
        drawMode: 'division_pots',
        allowWaitlistWhenFull: true,
      }),
    );
    const drawUc = new ManageClubDrawUseCase(
      deps.fedRepo,
      deps.memberRepo,
      deps.inviteRepo,
      deps.drawRepo,
      deps.prefRepo,
      deps.activeDraftChecker,
      deps.findActiveSeason,
      deps.listComps,
      deps.listSeasonClubs,
      deps.updateClubEconomy,
      deps.openTenure,
      deps.tx,
      deps.auditRecord,
      deps.outbox,
      clock,
      random,
    );

    const ownerMember = new FederationMember(
      {
        federationId: 'fed-1',
        userId: 'owner-1',
        role: FederationMemberRole.OWNER,
        status: 'staff',
        version: 1,
        joinedAt: now,
      },
      'mem-owner',
    );
    const member2 = new FederationMember(
      {
        federationId: 'fed-1',
        userId: 'u-2',
        role: FederationMemberRole.MEMBER,
        status: 'unassigned',
        version: 1,
        joinedAt: now,
      },
      'mem-2',
    );
    const member3 = new FederationMember(
      {
        federationId: 'fed-1',
        userId: 'u-3',
        role: FederationMemberRole.MEMBER,
        status: 'unassigned',
        version: 1,
        joinedAt: now,
      },
      'mem-3',
    );

    // 1. T05-05: COMMISSIONER não pode abrir rodada, mudar modo, gerir participantes nem travar sorteio
    await expect(
      drawUc.lockDraw({
        federationId: 'fed-1',
        actorUserId: 'com-1',
        actorName: 'Com',
        actorRole: FederationMemberRole.COMMISSIONER,
      }),
    ).rejects.toBeInstanceOf(InsufficientFederationRoleError);
    await expect(
      drawUc.openNewRound({
        federationId: 'fed-1',
        actorUserId: 'com-1',
        actorName: 'Com',
        actorRole: FederationMemberRole.COMMISSIONER,
      }),
    ).rejects.toBeInstanceOf(InsufficientFederationRoleError);
    await expect(
      drawUc.updateDrawMode({
        federationId: 'fed-1',
        drawMode: 'random_all',
        actorUserId: 'com-1',
        actorName: 'Com',
        actorRole: FederationMemberRole.COMMISSIONER,
      }),
    ).rejects.toBeInstanceOf(InsufficientFederationRoleError);
    await expect(
      drawUc.setParticipantCheckinByAdmin({
        federationId: 'fed-1',
        targetMemberId: 'mem-2',
        checkedIn: true,
        actorUserId: 'com-1',
        actorName: 'Com',
        actorRole: FederationMemberRole.COMMISSIONER,
      }),
    ).rejects.toBeInstanceOf(InsufficientFederationRoleError);
    await expect(
      drawUc.setParticipantPotByAdmin({
        federationId: 'fed-1',
        targetMemberId: 'mem-2',
        potDivisionId: 'div-1',
        actorUserId: 'com-1',
        actorName: 'Com',
        actorRole: FederationMemberRole.COMMISSIONER,
      }),
    ).rejects.toBeInstanceOf(InsufficientFederationRoleError);

    // 2. A13-05 / A13-12: Draft live/paused bloqueia lockDraw, openNewRound e criação lazy de lobby em toggleCheckin
    (
      deps.activeDraftChecker.hasActiveDraftSession as jest.Mock
    ).mockResolvedValueOnce(true);
    await expect(
      drawUc.lockDraw({
        federationId: 'fed-1',
        actorUserId: 'owner-1',
        actorName: 'Owner',
        actorRole: FederationMemberRole.OWNER,
      }),
    ).rejects.toBeInstanceOf(DraftInProgressError);

    (
      deps.activeDraftChecker.hasActiveDraftSession as jest.Mock
    ).mockResolvedValueOnce(true);
    await expect(
      drawUc.openNewRound({
        federationId: 'fed-1',
        actorUserId: 'owner-1',
        actorName: 'Owner',
        actorRole: FederationMemberRole.OWNER,
      }),
    ).rejects.toBeInstanceOf(DraftInProgressError);

    (
      deps.memberRepo.findByUserAndFederation as jest.Mock
    ).mockResolvedValueOnce(member2);
    (deps.drawRepo.findLobbyBySeason as jest.Mock).mockResolvedValueOnce(null);
    (deps.drawRepo.findLatestBySeason as jest.Mock).mockResolvedValueOnce(null);
    (
      deps.activeDraftChecker.hasActiveDraftSession as jest.Mock
    ).mockResolvedValueOnce(true);
    await expect(
      drawUc.toggleCheckin({
        federationId: 'fed-1',
        userId: 'u-2',
      }),
    ).rejects.toBeInstanceOf(DraftInProgressError);

    // 3. A13-03: Pot overflow e potDivisionId inexistente -> códigos específicos
    const lobbySession = new ClubDrawSession(
      {
        federationId: 'fed-1',
        seasonId: 'season-1',
        roundNumber: 1,
        drawMode: 'division_pots',
        seed: 'CLUBS-2026-01',
        status: 'lobby',
        createdAt: now,
      },
      'ds-1',
    );
    (deps.drawRepo.findLatestBySeason as jest.Mock).mockResolvedValue(
      lobbySession,
    );
    (deps.memberRepo.findManyByFederation as jest.Mock).mockResolvedValue([
      { member: ownerMember, userName: 'Owner', username: 'owner' },
      { member: member2, userName: 'Beto', username: 'beto' },
      { member: member3, userName: 'Caio', username: 'caio' },
    ]);
    (deps.drawRepo.listCheckins as jest.Mock).mockResolvedValueOnce([
      new ClubDrawCheckin({
        federationId: 'fed-1',
        sessionId: 'ds-1',
        memberId: 'mem-owner',
        potDivisionId: 'div-1',
        checkedInAt: now,
      }),
      new ClubDrawCheckin({
        federationId: 'fed-1',
        sessionId: 'ds-1',
        memberId: 'mem-2',
        potDivisionId: 'div-1',
        checkedInAt: now,
      }),
    ]);

    await expect(
      drawUc.lockDraw({
        federationId: 'fed-1',
        actorUserId: 'owner-1',
        actorName: 'Owner',
        actorRole: FederationMemberRole.OWNER,
      }),
    ).rejects.toMatchObject({ code: 'CLUB_DRAW_POT_OVERFLOW' });

    (deps.drawRepo.listCheckins as jest.Mock).mockResolvedValueOnce([
      new ClubDrawCheckin({
        federationId: 'fed-1',
        sessionId: 'ds-1',
        memberId: 'mem-owner',
        potDivisionId: 'div-ghost',
        checkedInAt: now,
      }),
    ]);
    await expect(
      drawUc.lockDraw({
        federationId: 'fed-1',
        actorUserId: 'owner-1',
        actorName: 'Owner',
        actorRole: FederationMemberRole.OWNER,
      }),
    ).rejects.toMatchObject({ code: 'CLUB_DRAW_INVALID_POT_DIVISION' });

    // 4. A13-02, A13-03, A13-04, A13-05, A13-15:
    // club-2 reservado por convite club_locked -> apenas club-1 (Série A) é elegível!
    // 2 técnicos confirmados (mem-owner no pote Série A, mem-2 "Sem pote") -> mem-owner recebe club-1,
    // mem-2 fica excedente e migra automaticamente para Fila FIFO #1!
    (
      deps.inviteRepo.listActiveClubLockedByFederation as jest.Mock
    ).mockResolvedValueOnce([
      new FederationInvite({
        federationId: 'fed-1',
        createdByUserId: 'owner-1',
        kind: 'club_locked',
        code: 'LGCY-RSV2-0001',
        label: 'Reserva Barca',
        targetRole: FederationMemberRole.MEMBER,
        targetClubId: 'club-2',
        maxUses: 1,
        createdAt: now,
      }),
    ]);
    (deps.drawRepo.listCheckins as jest.Mock).mockResolvedValueOnce([
      new ClubDrawCheckin({
        federationId: 'fed-1',
        sessionId: 'ds-1',
        memberId: 'mem-owner',
        potDivisionId: 'div-1',
        checkedInAt: now,
      }),
      new ClubDrawCheckin({
        federationId: 'fed-1',
        sessionId: 'ds-1',
        memberId: 'mem-2',
        potDivisionId: null,
        checkedInAt: now,
      }),
    ]);

    const locked = await drawUc.lockDraw({
      federationId: 'fed-1',
      adminTag: 'T1-OFICIAL',
      actorUserId: 'owner-1',
      actorName: 'Owner',
      actorRole: FederationMemberRole.OWNER,
    });

    expect(locked.roundNumber).toBe(1);
    expect(locked.pairs).toHaveLength(1);
    expect(locked.pairs[0].memberId).toBe('mem-owner');
    expect(locked.pairs[0].clubId).toBe('club-1');
    expect(locked.unassignedMemberIds).toEqual(['mem-2']);
    expect(locked.migratedToWaitlist).toEqual([
      { memberId: 'mem-2', position: 1 },
    ]);
    expect(locked.serverNonce).toHaveLength(32);
    expect(locked.seed).toHaveLength(64);
    expect(locked.seed).not.toBe('SECRET-DRAFT-SEED-999');

    // Verificação criptográfica independente pós-lock (@repo/contracts)
    const verification = verifyClubDrawFingerprint({
      seed: locked.seed,
      serverNonce: locked.serverNonce,
      adminTag: locked.adminTag,
      fingerprint: locked.fingerprint,
      drawMode: locked.drawMode,
      pairs: locked.pairs,
    });
    expect(verification.valid).toBe(true);
    expect(verification.seedVerified).toBe(true);
    expect(verification.fingerprintMatches).toBe(true);

    // Outbox contém roundNumber e pairs resumidos (A13-15)
    const drawOutboxCall = (
      deps.spies.outboxSpy.mock.calls.at(-1) as [
        {
          eventType: string;
          payload: {
            roundNumber?: number;
            pairs?: Array<{
              memberId: string;
              clubId: string;
              divisionId: string;
            }>;
          };
        },
      ]
    )[0];
    expect(drawOutboxCall.eventType).toBe('federation.club_draw.locked');
    expect(drawOutboxCall.payload.roundNumber).toBe(1);
    expect(drawOutboxCall.payload.pairs).toEqual([
      { memberId: 'mem-owner', clubId: 'club-1', divisionId: 'div-1' },
    ]);

    // 5. A13-04: Abrir Rodada #2 após Rodada #1 travada (com club-2 vago e sem reserva)
    const lockedRound1 = new ClubDrawSession(
      {
        federationId: 'fed-1',
        seasonId: 'season-1',
        roundNumber: 1,
        drawMode: 'division_pots',
        seed: locked.seed,
        serverNonce: locked.serverNonce,
        fingerprint: locked.fingerprint,
        status: 'locked',
        pairs: locked.pairs,
        executedByUserId: 'owner-1',
        executedAt: now,
        createdAt: now,
      },
      'ds-1',
    );
    (deps.drawRepo.findLobbyBySeason as jest.Mock).mockResolvedValueOnce(null);
    (deps.drawRepo.findLatestBySeason as jest.Mock).mockResolvedValueOnce(
      lockedRound1,
    );
    (deps.memberRepo.findManyByFederation as jest.Mock).mockResolvedValueOnce([
      {
        member: ownerMember.bindClub({
          clubId: 'club-1',
          bindingOrigin: 'club_draw',
          now,
        }),
        userName: 'Owner',
        username: 'owner',
      },
      { member: member2, userName: 'Beto', username: 'beto' },
    ]);

    const round2 = await drawUc.openNewRound({
      federationId: 'fed-1',
      drawMode: 'top_down_divisions',
      actorUserId: 'owner-1',
      actorName: 'Owner',
      actorRole: FederationMemberRole.OWNER,
    });
    expect(round2.roundNumber).toBe(2);
    expect(round2.drawMode).toBe('top_down_divisions');
    expect(round2.status).toBe('lobby');

    // 5b. A13-04: openNewRound rejeita quando já existe lobby aberto ou quando todos os vagos estão reservados por club_locked
    (deps.drawRepo.findLobbyBySeason as jest.Mock).mockResolvedValueOnce(
      lobbySession,
    );
    await expect(
      drawUc.openNewRound({
        federationId: 'fed-1',
        actorUserId: 'owner-1',
        actorName: 'Owner',
        actorRole: FederationMemberRole.OWNER,
      }),
    ).rejects.toMatchObject({ code: 'CLUB_DRAW_LOBBY_ALREADY_OPEN' });

    (deps.drawRepo.findLobbyBySeason as jest.Mock).mockResolvedValueOnce(null);
    (deps.drawRepo.findLatestBySeason as jest.Mock).mockResolvedValueOnce(
      lockedRound1,
    );
    (deps.memberRepo.findManyByFederation as jest.Mock).mockResolvedValueOnce([
      {
        member: ownerMember.bindClub({
          clubId: 'club-1',
          bindingOrigin: 'club_draw',
          now,
        }),
        userName: 'Owner',
        username: 'owner',
      },
    ]);
    (
      deps.inviteRepo.listActiveClubLockedByFederation as jest.Mock
    ).mockResolvedValueOnce([
      new FederationInvite({
        federationId: 'fed-1',
        createdByUserId: 'owner-1',
        kind: 'club_locked',
        code: 'LGCY-RSV2-0002',
        label: 'Reserva Barca',
        targetRole: FederationMemberRole.MEMBER,
        targetClubId: 'club-2',
        maxUses: 1,
        createdAt: now,
      }),
    ]);
    await expect(
      drawUc.openNewRound({
        federationId: 'fed-1',
        actorUserId: 'owner-1',
        actorName: 'Owner',
        actorRole: FederationMemberRole.OWNER,
      }),
    ).rejects.toMatchObject({ code: 'CLUB_DRAW_NO_VACANT_CLUBS' });

    // 5c. A13-04 & FED-MEM-06: allowWaitlistWhenFull=false NÃO migra excedentes; sortear membro da waitlist compacta fila
    const noWaitlistDeps = buildDeps(
      makeFederation({
        mode: 'club_draw',
        drawMode: 'division_pots',
        allowWaitlistWhenFull: false,
      }),
    );
    const noWaitlistDrawUc = new ManageClubDrawUseCase(
      noWaitlistDeps.fedRepo,
      noWaitlistDeps.memberRepo,
      noWaitlistDeps.inviteRepo,
      noWaitlistDeps.drawRepo,
      noWaitlistDeps.prefRepo,
      noWaitlistDeps.activeDraftChecker,
      noWaitlistDeps.findActiveSeason,
      noWaitlistDeps.listComps,
      noWaitlistDeps.listSeasonClubs,
      noWaitlistDeps.updateClubEconomy,
      noWaitlistDeps.openTenure,
      noWaitlistDeps.tx,
      noWaitlistDeps.auditRecord,
      noWaitlistDeps.outbox,
      clock,
      random,
    );
    const waitlistMember = new FederationMember(
      {
        federationId: 'fed-1',
        userId: 'u-wl',
        role: FederationMemberRole.MEMBER,
        status: 'waitlist',
        waitlistPosition: 1,
        version: 1,
        joinedAt: now,
      },
      'mem-wl',
    );
    const extraMember = new FederationMember(
      {
        federationId: 'fed-1',
        userId: 'u-extra',
        role: FederationMemberRole.MEMBER,
        status: 'unassigned',
        version: 1,
        joinedAt: now,
      },
      'mem-extra',
    );
    (noWaitlistDeps.drawRepo.findLatestBySeason as jest.Mock).mockResolvedValue(
      new ClubDrawSession(
        {
          federationId: 'fed-1',
          seasonId: 'season-1',
          roundNumber: 1,
          drawMode: 'division_pots',
          seed: 'CLUBS-2026-01',
          status: 'lobby',
          createdAt: now,
        },
        'ds-nowl',
      ),
    );
    (
      noWaitlistDeps.memberRepo.findManyByFederation as jest.Mock
    ).mockResolvedValue([
      {
        member: ownerMember.bindClub({
          clubId: 'club-2',
          bindingOrigin: 'admin_assign',
          now,
        }),
        userName: 'Owner',
        username: 'owner',
      },
      { member: waitlistMember, userName: 'WL', username: 'wl' },
      { member: extraMember, userName: 'Extra', username: 'extra' },
    ]);
    (noWaitlistDeps.drawRepo.listCheckins as jest.Mock).mockResolvedValueOnce([
      new ClubDrawCheckin({
        federationId: 'fed-1',
        sessionId: 'ds-nowl',
        memberId: 'mem-wl',
        potDivisionId: 'div-1',
        checkedInAt: now,
      }),
      new ClubDrawCheckin({
        federationId: 'fed-1',
        sessionId: 'ds-nowl',
        memberId: 'mem-extra',
        potDivisionId: null,
        checkedInAt: now,
      }),
    ]);
    const noWaitlistRes = await noWaitlistDrawUc.lockDraw({
      federationId: 'fed-1',
      actorUserId: 'owner-1',
      actorName: 'Owner',
      actorRole: FederationMemberRole.OWNER,
    });
    expect(noWaitlistRes.pairs).toHaveLength(1);
    expect(noWaitlistRes.pairs[0].memberId).toBe('mem-wl');
    expect(noWaitlistRes.unassignedMemberIds).toEqual(['mem-extra']);
    expect(noWaitlistRes.migratedToWaitlist).toEqual([]);
    expect(noWaitlistDeps.spies.memberUpdateSpy).toHaveBeenCalledTimes(1);
    expect(noWaitlistDeps.spies.compactWaitlistSpy).toHaveBeenCalledWith(
      'fed-1',
      now,
    );

    // 5d. A13-05: toggleCheckin adquire lockSeasonForDrawSession ANTES de ler member (evita check-in órfão)
    const checkinOrder: string[] = [];
    deps.spies.drawLockSeasonSpy.mockImplementationOnce(() => {
      checkinOrder.push('lockSeason');
      return Promise.resolve(undefined);
    });
    (
      deps.memberRepo.findByUserAndFederation as jest.Mock
    ).mockImplementationOnce(() => {
      checkinOrder.push('readMember');
      return Promise.resolve(member3);
    });
    (deps.drawRepo.findLobbyBySeason as jest.Mock).mockResolvedValueOnce(
      lobbySession,
    );
    await drawUc.toggleCheckin({ federationId: 'fed-1', userId: 'u-3' });
    expect(checkinOrder).toEqual(['lockSeason', 'readMember']);

    // 6. A13-09 & A13-03: Admin gerencia check-in e potDivisionId no lobby
    (deps.memberRepo.findByIdWithUser as jest.Mock).mockResolvedValue({
      member: member3,
      userName: 'Caio',
      username: 'caio',
    });
    (deps.drawRepo.findLobbyBySeason as jest.Mock).mockResolvedValue(
      lobbySession,
    );
    const adminCheckin = await drawUc.setParticipantCheckinByAdmin({
      federationId: 'fed-1',
      targetMemberId: 'mem-3',
      checkedIn: true,
      potDivisionId: 'div-2',
      actorUserId: 'owner-1',
      actorName: 'Owner',
      actorRole: FederationMemberRole.OWNER,
    });
    expect(adminCheckin.checkedIn).toBe(true);
    expect(adminCheckin.potDivisionId).toBe('div-2');

    const adminPotClear = await drawUc.setParticipantPotByAdmin({
      federationId: 'fed-1',
      targetMemberId: 'mem-3',
      potDivisionId: null,
      actorUserId: 'owner-1',
      actorName: 'Owner',
      actorRole: FederationMemberRole.OWNER,
    });
    expect(adminPotClear.potDivisionId).toBeNull();

    // 7. A13-03: Temporada finished rejeitada com ActiveSeasonRequiredError
    (deps.findActiveSeason.execute as jest.Mock).mockResolvedValueOnce({
      ...activeSeason,
      status: 'finished',
    });
    await expect(
      drawUc.toggleCheckin({ federationId: 'fed-1', userId: 'u-3' }),
    ).rejects.toBeInstanceOf(ActiveSeasonRequiredError);

    // 8. A13-03: Federação com 1 divisão rejeita updateDrawMode != random_all
    (deps.listComps.execute as jest.Mock).mockResolvedValueOnce([
      {
        id: 'div-1',
        kind: 'league',
        name: 'Série A',
        acronym: 'SRA',
        divisionLevel: 1,
        color: '#9cff93',
        clubsCount: 2,
      },
    ]);
    await expect(
      drawUc.updateDrawMode({
        federationId: 'fed-1',
        drawMode: 'division_pots',
        actorUserId: 'owner-1',
        actorName: 'Owner',
        actorRole: FederationMemberRole.OWNER,
      }),
    ).rejects.toMatchObject({ code: 'CLUB_DRAW_SINGLE_DIVISION_MODE_ONLY' });

    // 9. Waitlist bloqueia quando há clube vago
    const waitUc = new ManageWaitlistAndSpectatorUseCase(
      deps.fedRepo,
      deps.memberRepo,
      deps.prefRepo,
      deps.findActiveSeason,
      deps.listSeasonClubs,
      deps.tx,
      deps.auditRecord,
      deps.outbox,
      clock,
    );
    (
      deps.memberRepo.findByUserAndFederation as jest.Mock
    ).mockResolvedValueOnce(member3);
    await expect(
      waitUc.joinWaitlist({
        federationId: 'fed-1',
        userId: 'u-3',
        userName: 'Caio',
        username: 'caio',
      }),
    ).rejects.toBeInstanceOf(WaitlistError);
  });
});
