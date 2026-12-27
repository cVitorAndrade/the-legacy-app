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
  ClubDrawError,
  FederationJoinNotAllowedError,
  OnboardingModeNotAllowedError,
  WaitlistError,
} from 'src/modules/federation/application/errors/federation-onboarding.errors';
import { ClubChangeRequest } from 'src/modules/federation/domain/entities/club-change-request.entity';
import { ClubDrawCheckin } from 'src/modules/federation/domain/entities/club-draw-checkin.entity';
import { ClubDrawSession } from 'src/modules/federation/domain/entities/club-draw-session.entity';
import { ClubPreferenceRequest } from 'src/modules/federation/domain/entities/club-preference-request.entity';
import { FederationJoinRequest } from 'src/modules/federation/domain/entities/federation-join-request.entity';
import { FederationMember } from 'src/modules/federation/domain/entities/federation-member.entity';
import { Federation } from 'src/modules/federation/domain/entities/federation.entity';
import { ClubAssignmentMode } from 'src/modules/federation/domain/enums/federation.enum';
import { ClubChangeRequestRepository } from 'src/modules/federation/domain/repositories/club-change-request.repository';
import { ClubDrawSessionRepository } from 'src/modules/federation/domain/repositories/club-draw-session.repository';
import { ClubPreferenceRequestRepository } from 'src/modules/federation/domain/repositories/club-preference-request.repository';
import { FederationJoinRequestRepository } from 'src/modules/federation/domain/repositories/federation-join-request.repository';
import { FederationMemberRepository } from 'src/modules/federation/domain/repositories/federation-member.repository';
import { FederationRepository } from 'src/modules/federation/domain/repositories/federation.repository';
import { EnqueueOutboxEventUseCase } from 'src/modules/outbox/application/use-cases/enqueue-outbox-event/enqueue-outbox-event.use-case';
import { FindActiveSeasonByFederationUseCase } from 'src/modules/season/application/use-cases/find-active-season-by-federation/find-active-season-by-federation.use-case';
import { TransactionManagerService } from 'src/shared/application/database/protocols/transaction-manager.protocol';
import { FederationMemberRole } from 'src/shared/domain/enums/federation-member-role.enum';
import { Clock } from 'src/shared/domain/protocols/clock.protocol';
import { Random } from 'src/shared/domain/protocols/random.protocol';
import {
  ClaimClubUseCase,
  ManageWaitlistAndSpectatorUseCase,
} from './claim-and-waitlist.use-case';
import { GetFederationOnboardingUseCase } from './get-federation-onboarding.use-case';
import { ManageClubChangesUseCase } from './manage-club-changes.use-case';
import { ManageClubDrawUseCase } from './manage-club-draw.use-case';
import { ManageClubPreferencesUseCase } from './manage-club-preferences.use-case';
import {
  JoinFederationUseCase,
  ManageJoinRequestsUseCase,
} from './manage-join-requests.use-case';

describe('Federation Onboarding Use Cases (FED-MEM-01..12, PLT-TEN-01..02)', () => {
  const now = new Date('2026-12-14T12:00:00.000Z');
  let seq = 0;
  const clock: Clock = { now: () => now, nowMs: () => now.getTime() };
  const random: Random = {
    uuid: () => `uuid-${++seq}`,
    next: () => 0,
    nextInt: (min) => min,
    createSeeded: jest.fn(),
  };

  const makeFederation = (
    overrides: {
      visibility?: 'public' | 'request' | 'private';
      mode?: ClubAssignmentMode;
      allowWaitlistWhenFull?: boolean;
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
          allowWaitlistWhenFull: overrides.allowWaitlistWhenFull ?? true,
          allowSpectatorOrAdminWithoutClub: true,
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
      seed: 'CLUBS-2026-01',
      draftMode: 'balanced_auto',
      executionTiming: 'pre_deploy',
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
    divisionCompetitionId: 'div-1',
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
    const memberRepo = {
      create: memberCreateSpy,
      update: memberUpdateSpy,
      findById: jest.fn(),
      findByUserAndFederation: jest.fn().mockResolvedValue(null),
      findByClubId: jest.fn().mockResolvedValue(null),
      findManyByUser: jest.fn(),
      findManyByFederation: jest.fn().mockResolvedValue([]),
      countOccupiedClubsByFederationIds: jest
        .fn()
        .mockResolvedValue(new Map([['fed-1', 0]])),
      lockFederationForWaitlist: jest.fn().mockResolvedValue(undefined),
      findMaxWaitlistPosition: jest.fn().mockResolvedValue(0),
      compactWaitlistPositions: jest.fn().mockResolvedValue(undefined),
    } as FederationMemberRepository;

    const joinReqRepo = {
      create: jest.fn().mockResolvedValue(undefined),
      update: jest.fn().mockResolvedValue(true),
      findById: jest.fn(),
      findPendingByUser: jest.fn().mockResolvedValue(null),
      listByFederation: jest.fn().mockResolvedValue([]),
    } as FederationJoinRequestRepository;

    const prefRepo = {
      create: jest.fn().mockResolvedValue(undefined),
      update: jest.fn().mockResolvedValue(true),
      findById: jest.fn(),
      findPendingByMember: jest.fn().mockResolvedValue(null),
      listBySeason: jest.fn().mockResolvedValue([]),
      cancelPendingByMember: jest.fn().mockResolvedValue(0),
    } as ClubPreferenceRequestRepository;

    const changeRepo = {
      create: jest.fn().mockResolvedValue(undefined),
      update: jest.fn().mockResolvedValue(true),
      findById: jest.fn(),
      findPendingByMember: jest.fn().mockResolvedValue(null),
      listBySeason: jest.fn().mockResolvedValue([]),
      cancelPendingByMember: jest.fn().mockResolvedValue(0),
    } as ClubChangeRequestRepository;

    const drawCreateSessionSpy = jest.fn().mockResolvedValue(undefined);
    const drawAddCheckinSpy = jest.fn().mockResolvedValue(undefined);
    const drawRepo = {
      createSession: drawCreateSessionSpy,
      updateSession: jest.fn().mockResolvedValue(true),
      lockSessionForUpdate: jest.fn().mockResolvedValue(null),
      findLatestBySeason: jest.fn().mockResolvedValue(null),
      findLobbyBySeason: jest.fn().mockResolvedValue(null),
      listCheckins: jest.fn().mockResolvedValue([]),
      addCheckin: drawAddCheckinSpy,
      removeCheckin: jest.fn().mockResolvedValue(false),
    } as ClubDrawSessionRepository;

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
          clubsCount: 2,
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
    const auditList = {
      execute: jest.fn().mockResolvedValue([]),
    } as unknown as ListFederationAuditLogsUseCase;
    const outbox = {
      execute: jest.fn().mockResolvedValue({ id: 'out-1' }),
    } as unknown as EnqueueOutboxEventUseCase;
    const tx = {
      execute: jest.fn((cb: () => Promise<unknown>) => cb()),
    } as TransactionManagerService;

    return {
      fedRepo,
      memberRepo,
      joinReqRepo,
      prefRepo,
      changeRepo,
      drawRepo,
      findActiveSeason,
      listComps,
      listSeasonClubs,
      findClubsByIds,
      rosterStats,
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
        drawCreateSessionSpy,
        drawAddCheckinSpy,
        updateClubEconomySpy,
        openTenureSpy,
        closeTenureByMemberSpy,
        auditRecordSpy,
      },
    };
  };

  beforeEach(() => {
    seq = 0;
  });

  it('FED-MEM-01, FED-MEM-12 & PLT-TEN-02: filiação pública é idempotente, federação privada retorna 404 a não-membro e request cria/aprova pedido', async () => {
    const publicDeps = buildDeps(makeFederation({ visibility: 'public' }));
    const joinUc = new JoinFederationUseCase(
      publicDeps.fedRepo,
      publicDeps.memberRepo,
      publicDeps.joinReqRepo,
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
    expect(joined.status).toBe('unassigned');

    // Privada → 404 anti-enumeração
    const privateDeps = buildDeps(makeFederation({ visibility: 'private' }));
    const privateJoinUc = new JoinFederationUseCase(
      privateDeps.fedRepo,
      privateDeps.memberRepo,
      privateDeps.joinReqRepo,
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

    // Request → bloqueia join direto e permite submit + review approve criando membro
    const reqDeps = buildDeps(makeFederation({ visibility: 'request' }));
    const reqJoinUc = new JoinFederationUseCase(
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
      reqJoinUc.execute({
        federationId: 'fed-1',
        userId: 'u-1',
        userName: 'Ana',
        username: 'ana',
      }),
    ).rejects.toBeInstanceOf(FederationJoinNotAllowedError);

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
    const submitted = await manageReqUc.submit({
      federationId: 'fed-1',
      userId: 'u-1',
      userName: 'Ana',
      username: 'ana',
      message: 'Quero entrar',
    });
    expect(submitted.joinRequest.status).toBe('pending');

    (reqDeps.joinReqRepo.findById as jest.Mock).mockResolvedValueOnce(
      new FederationJoinRequest(
        {
          federationId: 'fed-1',
          userId: 'u-1',
          message: 'Quero entrar',
          createdAt: now,
        },
        'jr-1',
      ),
    );
    const approved = await manageReqUc.review({
      federationId: 'fed-1',
      requestId: 'jr-1',
      decision: 'approve',
      actorUserId: 'owner-1',
      actorName: 'Owner',
      actorRole: FederationMemberRole.OWNER,
    });
    expect(approved.status).toBe('approved');
    expect(approved.createdMemberId).toBeTruthy();
    expect(reqDeps.spies.memberCreateSpy).toHaveBeenCalledTimes(1);
  });

  it('PLT-TEN-02 & FED-MEM-02: GetFederationOnboardingUseCase oculta privada para não-membro e mascara elenco pré-sorteado para técnicos em self_pick', async () => {
    const privDeps = buildDeps(makeFederation({ visibility: 'private' }));
    const privUc = new GetFederationOnboardingUseCase(
      privDeps.fedRepo,
      privDeps.memberRepo,
      privDeps.joinReqRepo,
      privDeps.prefRepo,
      privDeps.changeRepo,
      privDeps.drawRepo,
      privDeps.findActiveSeason,
      privDeps.listComps,
      privDeps.listSeasonClubs,
      privDeps.rosterStats,
      privDeps.auditList,
      clock,
    );
    await expect(
      privUc.execute({
        federationId: 'fed-1',
        userId: 'u-stranger',
        userName: 'Stranger',
        username: 'stranger',
      }),
    ).rejects.toBeInstanceOf(FederationNotFoundError);

    // Membro comum em self_pick com hidePreDrawnRoster = true não vê averageOvr/highlightPlayers de clubes alheios
    const deps = buildDeps(
      makeFederation({ mode: 'self_pick', hidePreDrawnRoster: true }),
    );
    const member = new FederationMember(
      {
        federationId: 'fed-1',
        userId: 'u-member',
        role: FederationMemberRole.MEMBER,
        status: 'unassigned',
        joinedAt: now,
      },
      'mem-1',
    );
    (
      deps.memberRepo.findByUserAndFederation as jest.Mock
    ).mockResolvedValueOnce(member);
    (deps.memberRepo.findManyByFederation as jest.Mock).mockResolvedValueOnce([
      { member, userName: 'Ana', username: 'ana' },
    ]);

    const uc = new GetFederationOnboardingUseCase(
      deps.fedRepo,
      deps.memberRepo,
      deps.joinReqRepo,
      deps.prefRepo,
      deps.changeRepo,
      deps.drawRepo,
      deps.findActiveSeason,
      deps.listComps,
      deps.listSeasonClubs,
      deps.rosterStats,
      deps.auditList,
      clock,
    );
    const res = await uc.execute({
      federationId: 'fed-1',
      userId: 'u-member',
      userName: 'Ana',
      username: 'ana',
    });
    expect(res.accessState).toBe('member');
    expect(res.clubs[0].averageOvr).toBeNull();
    expect(res.clubs[0].highlightPlayers).toEqual([]);
  });

  it('FED-MEM-03, FED-MEM-06, FED-MEM-07 & FED-MEM-11: ClaimClubUseCase e fila de espera FIFO', async () => {
    const deps = buildDeps(makeFederation({ mode: 'self_pick' }));
    const member = new FederationMember(
      {
        federationId: 'fed-1',
        userId: 'u-1',
        role: FederationMemberRole.ADMIN,
        status: 'staff',
        joinedAt: now,
      },
      'mem-1',
    );
    (
      deps.memberRepo.findByUserAndFederation as jest.Mock
    ).mockResolvedValueOnce(member);

    const claimUc = new ClaimClubUseCase(
      deps.fedRepo,
      deps.memberRepo,
      deps.prefRepo,
      deps.findActiveSeason,
      deps.findClubsByIds,
      deps.updateClubEconomy,
      deps.openTenure,
      deps.tx,
      deps.auditRecord,
      deps.outbox,
      clock,
    );

    const claimed = await claimUc.execute({
      federationId: 'fed-1',
      clubId: 'club-1',
      expectedVersion: 1,
      userId: 'u-1',
      userName: 'Admin',
      username: 'admin',
    });
    expect(claimed.clubId).toBe('club-1');
    expect(deps.spies.openTenureSpy).toHaveBeenCalledWith(
      expect.objectContaining({ bindingOrigin: 'self_pick' }),
    );
    const savedMember = (
      deps.spies.memberUpdateSpy.mock.calls as Array<[FederationMember]>
    )[0]?.[0];
    expect(savedMember?.role).toBe(FederationMemberRole.ADMIN);
    expect(savedMember?.status).toBe('bound');

    // Modo diferente bloqueia claim
    const wrongModeDeps = buildDeps(makeFederation({ mode: 'club_draw' }));
    const wrongClaimUc = new ClaimClubUseCase(
      wrongModeDeps.fedRepo,
      wrongModeDeps.memberRepo,
      wrongModeDeps.prefRepo,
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
        userId: 'u-1',
        userName: 'Ana',
        username: 'ana',
      }),
    ).rejects.toBeInstanceOf(OnboardingModeNotAllowedError);

    // Waitlist bloqueia quando há clube vago
    const waitDeps = buildDeps(makeFederation({ allowWaitlistWhenFull: true }));
    (
      waitDeps.memberRepo.findByUserAndFederation as jest.Mock
    ).mockResolvedValueOnce(
      new FederationMember({
        federationId: 'fed-1',
        userId: 'u-wait',
        role: FederationMemberRole.MEMBER,
        status: 'unassigned',
      }),
    );
    const waitUc = new ManageWaitlistAndSpectatorUseCase(
      waitDeps.fedRepo,
      waitDeps.memberRepo,
      waitDeps.findActiveSeason,
      waitDeps.listSeasonClubs,
      waitDeps.tx,
      waitDeps.auditRecord,
      waitDeps.outbox,
      clock,
    );
    await expect(
      waitUc.joinWaitlist({
        federationId: 'fed-1',
        userId: 'u-wait',
        userName: 'Wait',
        username: 'wait',
      }),
    ).rejects.toBeInstanceOf(WaitlistError);
  });

  it('FED-MEM-04: ManageClubPreferencesUseCase submete preferências e aprova vinculando clube com tenure', async () => {
    const deps = buildDeps(makeFederation({ mode: 'admin_assign' }));
    const member = new FederationMember(
      {
        federationId: 'fed-1',
        userId: 'u-1',
        role: FederationMemberRole.MEMBER,
        status: 'unassigned',
        joinedAt: now,
      },
      'mem-1',
    );
    (
      deps.memberRepo.findByUserAndFederation as jest.Mock
    ).mockResolvedValueOnce(member);

    const prefUc = new ManageClubPreferencesUseCase(
      deps.fedRepo,
      deps.memberRepo,
      deps.prefRepo,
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

    const submitted = await prefUc.submit({
      federationId: 'fed-1',
      userId: 'u-1',
      userName: 'Ana',
      username: 'ana',
      preferredClubIds: ['club-1'],
      anyAvailableClub: false,
      note: 'Quero o Arsenal',
    });
    expect(submitted.status).toBe('pending');

    (deps.prefRepo.findById as jest.Mock)
      .mockResolvedValueOnce(
        new ClubPreferenceRequest(
          {
            federationId: 'fed-1',
            seasonId: 'season-1',
            memberId: 'mem-1',
            preferredClubIds: ['club-1'],
            anyAvailableClub: false,
            createdAt: now,
          },
          'pr-1',
        ),
      )
      .mockResolvedValueOnce(
        new ClubPreferenceRequest(
          {
            federationId: 'fed-1',
            seasonId: 'season-1',
            memberId: 'mem-1',
            preferredClubIds: ['club-1'],
            anyAvailableClub: false,
            createdAt: now,
          },
          'pr-1',
        ),
      );
    (deps.memberRepo.findById as jest.Mock).mockResolvedValueOnce(member);

    const approved = await prefUc.review({
      federationId: 'fed-1',
      requestId: 'pr-1',
      decision: 'approve',
      clubId: 'club-1',
      actorUserId: 'owner-1',
      actorName: 'Owner',
      actorRole: FederationMemberRole.OWNER,
    });
    expect(approved.assignedClubId).toBe('club-1');
    expect(deps.spies.openTenureSpy).toHaveBeenCalledWith(
      expect.objectContaining({ bindingOrigin: 'admin_assign' }),
    );
  });

  it('FED-MEM-05 & FED-MEM-09: ManageClubDrawUseCase permite check-in de owner/admin, valida fingerprint e trava sorteio atomicamente', async () => {
    const deps = buildDeps(makeFederation({ mode: 'club_draw' }));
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
    const drawUc = new ManageClubDrawUseCase(
      deps.fedRepo,
      deps.memberRepo,
      deps.drawRepo,
      deps.prefRepo,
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

    // Owner sem clube pode fazer check-in normalmente
    (
      deps.memberRepo.findByUserAndFederation as jest.Mock
    ).mockResolvedValueOnce(ownerMember);
    const checkinRes = await drawUc.toggleCheckin({
      federationId: 'fed-1',
      userId: 'owner-1',
    });
    expect(checkinRes.checkedIn).toBe(true);
    expect(deps.spies.drawCreateSessionSpy).toHaveBeenCalledTimes(1);
    expect(deps.spies.drawAddCheckinSpy).toHaveBeenCalledTimes(1);

    // Lock com fingerprint incorreto → CLUB_DRAW_FINGERPRINT_MISMATCH
    const lobbySession = new ClubDrawSession(
      {
        federationId: 'fed-1',
        seasonId: 'season-1',
        seed: 'CLUBS-2026-01',
        respectDivisions: true,
        status: 'lobby',
        createdAt: now,
      },
      'ds-1',
    );
    (deps.drawRepo.findLatestBySeason as jest.Mock).mockResolvedValue(
      lobbySession,
    );
    (deps.drawRepo.listCheckins as jest.Mock).mockResolvedValue([
      new ClubDrawCheckin({
        federationId: 'fed-1',
        sessionId: 'ds-1',
        memberId: 'mem-owner',
        checkedInAt: now,
      }),
    ]);
    (deps.memberRepo.findManyByFederation as jest.Mock).mockResolvedValue([
      { member: ownerMember, userName: 'Owner', username: 'owner' },
    ]);

    await expect(
      drawUc.lockDraw({
        federationId: 'fed-1',
        expectedFingerprint: 'WRONG-FP-0000',
        actorUserId: 'owner-1',
        actorName: 'Owner',
        actorRole: FederationMemberRole.OWNER,
      }),
    ).rejects.toBeInstanceOf(ClubDrawError);

    // Lock válido vincula pares e abre ClubManagerTenure preservando role OWNER
    const locked = await drawUc.lockDraw({
      federationId: 'fed-1',
      actorUserId: 'owner-1',
      actorName: 'Owner',
      actorRole: FederationMemberRole.OWNER,
    });
    expect(locked.pairs).toHaveLength(1);
    expect(locked.pairs[0].memberId).toBe('mem-owner');
    expect(deps.spies.openTenureSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        memberId: 'mem-owner',
        bindingOrigin: 'club_draw',
      }),
    );
    expect(deps.spies.auditRecordSpy).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'CLUB_DRAW_LOCKED' }),
    );
  });

  it('FED-MEM-07, FED-MEM-10 & FED-MEM-11: ManageClubChangesUseCase aprova liberação congelando clube e aprova troca rotacionando mandatos', async () => {
    const deps = buildDeps(makeFederation({ mode: 'self_pick' }));
    const boundStaff = new FederationMember(
      {
        federationId: 'fed-1',
        userId: 'u-admin',
        clubId: 'club-1',
        role: FederationMemberRole.ADMIN,
        status: 'bound',
        bindingOrigin: 'self_pick',
        joinedAt: now,
      },
      'mem-admin',
    );

    const changeUc = new ManageClubChangesUseCase(
      deps.memberRepo,
      deps.changeRepo,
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

    // Aprovar liberação: fecha mandato, congela clube antigo, membro volta a status 'staff' mantendo role ADMIN
    (deps.changeRepo.findById as jest.Mock).mockResolvedValueOnce(
      new ClubChangeRequest(
        {
          federationId: 'fed-1',
          seasonId: 'season-1',
          memberId: 'mem-admin',
          currentClubId: 'club-1',
          requestedClubId: null,
          reason: 'Vou focar na gestão',
          createdAt: now,
        },
        'cr-release',
      ),
    );
    (deps.memberRepo.findById as jest.Mock).mockResolvedValueOnce(boundStaff);

    const releaseRes = await changeUc.review({
      federationId: 'fed-1',
      requestId: 'cr-release',
      decision: 'approve',
      actorUserId: 'owner-1',
      actorName: 'Owner',
      actorRole: FederationMemberRole.OWNER,
    });
    expect(releaseRes.newClubId).toBeNull();
    expect(deps.spies.closeTenureByMemberSpy).toHaveBeenCalledWith(
      expect.objectContaining({ endReason: 'club_release_approved' }),
    );
    expect(deps.spies.updateClubEconomySpy).toHaveBeenCalledWith(
      expect.objectContaining({ clubId: 'club-1', isEconomyFrozen: true }),
    );
    const unboundSaved = (
      deps.spies.memberUpdateSpy.mock.calls as Array<[FederationMember]>
    )[0]?.[0];
    expect(unboundSaved?.status).toBe('staff');
    expect(unboundSaved?.role).toBe(FederationMemberRole.ADMIN);

    // Aprovar troca club-1 → club-2: fecha mandato antigo, congela club-1, descongela club-2, abre novo mandato
    (deps.changeRepo.findById as jest.Mock).mockResolvedValueOnce(
      new ClubChangeRequest(
        {
          federationId: 'fed-1',
          seasonId: 'season-1',
          memberId: 'mem-admin',
          currentClubId: 'club-1',
          requestedClubId: 'club-2',
          createdAt: now,
        },
        'cr-swap',
      ),
    );
    (deps.memberRepo.findById as jest.Mock).mockResolvedValueOnce(boundStaff);
    (deps.findClubsByIds.execute as jest.Mock).mockResolvedValueOnce([club2]);

    const swapRes = await changeUc.review({
      federationId: 'fed-1',
      requestId: 'cr-swap',
      decision: 'approve',
      actorUserId: 'owner-1',
      actorName: 'Owner',
      actorRole: FederationMemberRole.OWNER,
    });
    expect(swapRes.newClubId).toBe('club-2');
    expect(deps.spies.closeTenureByMemberSpy).toHaveBeenLastCalledWith(
      expect.objectContaining({ endReason: 'club_change_approved' }),
    );
    expect(deps.spies.openTenureSpy).toHaveBeenCalledWith(
      expect.objectContaining({ clubId: 'club-2', memberId: 'mem-admin' }),
    );

    // Regressão: submit para o próprio clube retorna SAME_CLUB_CHANGE_REQUEST (422) antes de checar ocupação
    (
      deps.memberRepo.findByUserAndFederation as jest.Mock
    ).mockResolvedValueOnce(boundStaff);
    await expect(
      changeUc.submit({
        federationId: 'fed-1',
        userId: 'u-admin',
        userName: 'Admin',
        username: 'admin',
        requestedClubId: 'club-1',
      }),
    ).rejects.toMatchObject({ code: 'SAME_CLUB_CHANGE_REQUEST' });
  });

  it('FED-MEM-04 & FED-MEM-12: bloqueia review approve sobre pedido de preferência já encerrado e conflito condicional de join request', async () => {
    const deps = buildDeps(makeFederation({ mode: 'admin_assign' }));
    const prefUc = new ManageClubPreferencesUseCase(
      deps.fedRepo,
      deps.memberRepo,
      deps.prefRepo,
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

    const rejectedPref = new ClubPreferenceRequest(
      {
        federationId: 'fed-1',
        seasonId: 'season-1',
        memberId: 'mem-1',
        preferredClubIds: ['club-1'],
        anyAvailableClub: false,
        status: 'rejected',
        resolvedByUserId: 'owner-1',
        resolvedAt: now,
        createdAt: now,
      },
      'pref-rej',
    );
    (deps.prefRepo.findById as jest.Mock).mockResolvedValueOnce(rejectedPref);

    await expect(
      prefUc.review({
        federationId: 'fed-1',
        requestId: 'pref-rej',
        decision: 'approve',
        clubId: 'club-1',
        actorUserId: 'owner-1',
        actorName: 'Owner',
        actorRole: FederationMemberRole.OWNER,
      }),
    ).rejects.toMatchObject({ code: 'PREFERENCE_REQUEST_NOT_PENDING' });

    const joinReqUc = new ManageJoinRequestsUseCase(
      deps.fedRepo,
      deps.memberRepo,
      deps.joinReqRepo,
      deps.tx,
      deps.auditRecord,
      deps.outbox,
      clock,
      random,
    );
    (deps.joinReqRepo.findById as jest.Mock).mockResolvedValueOnce(
      new FederationJoinRequest(
        { federationId: 'fed-1', userId: 'u-join', createdAt: now },
        'jr-race',
      ),
    );
    (deps.joinReqRepo.update as jest.Mock).mockResolvedValueOnce(false);

    await expect(
      joinReqUc.review({
        federationId: 'fed-1',
        requestId: 'jr-race',
        decision: 'approve',
        actorUserId: 'owner-1',
        actorName: 'Owner',
        actorRole: FederationMemberRole.OWNER,
      }),
    ).rejects.toMatchObject({ code: 'JOIN_REQUEST_NOT_PENDING' });
  });

  it('FED-MEM-05 & FED-MEM-06: updateSeed grava audit_log e falha se sorteio já travado; waitlist exige temporada com clubes lotados', async () => {
    const deps = buildDeps(makeFederation({ mode: 'club_draw' }));
    const drawUc = new ManageClubDrawUseCase(
      deps.fedRepo,
      deps.memberRepo,
      deps.drawRepo,
      deps.prefRepo,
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

    const seedRes = await drawUc.updateSeed({
      federationId: 'fed-1',
      seed: 'CUSTOM-SEED-99',
      actorUserId: 'owner-1',
      actorName: 'Owner',
      actorRole: FederationMemberRole.OWNER,
    });
    expect(seedRes.seed).toBe('CUSTOM-SEED-99');
    expect(deps.spies.auditRecordSpy).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'CLUB_DRAW_SEED_UPDATED' }),
    );

    // Se updateSession retornar false (corrida com lockDraw), lança CLUB_DRAW_ALREADY_LOCKED
    (deps.drawRepo.updateSession as jest.Mock).mockResolvedValueOnce(false);
    await expect(
      drawUc.updateSeed({
        federationId: 'fed-1',
        seed: 'LATE-SEED',
        actorUserId: 'owner-1',
      }),
    ).rejects.toMatchObject({ code: 'CLUB_DRAW_ALREADY_LOCKED' });

    // Waitlist com temporada sem clubes cadastrados bloqueia
    const waitlistUc = new ManageWaitlistAndSpectatorUseCase(
      deps.fedRepo,
      deps.memberRepo,
      deps.findActiveSeason,
      deps.listSeasonClubs,
      deps.tx,
      deps.auditRecord,
      deps.outbox,
      clock,
    );
    (
      deps.memberRepo.findByUserAndFederation as jest.Mock
    ).mockResolvedValueOnce(
      new FederationMember(
        {
          federationId: 'fed-1',
          userId: 'u-wl',
          role: FederationMemberRole.MEMBER,
          status: 'unassigned',
          joinedAt: now,
        },
        'mem-wl',
      ),
    );
    (deps.listSeasonClubs.execute as jest.Mock).mockResolvedValueOnce([]);
    await expect(
      waitlistUc.joinWaitlist({
        federationId: 'fed-1',
        userId: 'u-wl',
        userName: 'WL',
        username: 'wl',
      }),
    ).rejects.toMatchObject({ code: 'WAITLIST_REQUIRES_FULL_FEDERATION' });
  });
});
