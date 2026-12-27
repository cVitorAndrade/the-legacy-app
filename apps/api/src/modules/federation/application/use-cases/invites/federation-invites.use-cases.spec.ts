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
import {
  InvalidInviteOperationError,
  InviteAlreadyRedeemedError,
  InviteExhaustedError,
  InviteExpiredError,
  InviteNotFoundError,
  InviteRevokedError,
  InviteVersionConflictError,
} from 'src/modules/federation/application/errors/federation-invite.errors';
import {
  ClubAlreadyClaimedError,
  MemberAlreadyHasClubError,
} from 'src/modules/federation/application/errors/federation-onboarding.errors';
import { FederationInvite } from 'src/modules/federation/domain/entities/federation-invite.entity';
import { FederationMember } from 'src/modules/federation/domain/entities/federation-member.entity';
import { Federation } from 'src/modules/federation/domain/entities/federation.entity';
import { ClubPreferenceRequestRepository } from 'src/modules/federation/domain/repositories/club-preference-request.repository';
import { FederationInviteRepository } from 'src/modules/federation/domain/repositories/federation-invite.repository';
import { FederationMemberRepository } from 'src/modules/federation/domain/repositories/federation-member.repository';
import { FederationRepository } from 'src/modules/federation/domain/repositories/federation.repository';
import { EnqueueOutboxEventUseCase } from 'src/modules/outbox/application/use-cases/enqueue-outbox-event/enqueue-outbox-event.use-case';
import { FindActiveSeasonByFederationUseCase } from 'src/modules/season/application/use-cases/find-active-season-by-federation/find-active-season-by-federation.use-case';
import { TransactionManagerService } from 'src/shared/application/database/protocols/transaction-manager.protocol';
import { FederationMemberRole } from 'src/shared/domain/enums/federation-member-role.enum';
import { Clock } from 'src/shared/domain/protocols/clock.protocol';
import { Random } from 'src/shared/domain/protocols/random.protocol';
import { ListFederationAuditLogsUseCase } from 'src/modules/audit/application/use-cases/list-federation-audit-logs/list-federation-audit-logs.use-case';
import { CreateFederationInviteUseCase } from './create-federation-invite.use-case';
import { ListFederationInvitesUseCase } from './list-federation-invites.use-case';
import { PreviewFederationInviteUseCase } from './preview-federation-invite.use-case';
import { RedeemFederationInviteUseCase } from './redeem-federation-invite.use-case';
import { RevokeFederationInviteUseCase } from './revoke-federation-invite.use-case';
import { RotateFederationInviteUseCase } from './rotate-federation-invite.use-case';

describe('Federation Invites Use Cases (FED-INV-01..06)', () => {
  const now = new Date('2026-12-14T12:00:00.000Z');
  let seq = 0;

  const clock: Clock = { now: () => now, nowMs: () => now.getTime() };
  const random: Random = {
    uuid: () => `uuid-${++seq}`,
    next: () => 0,
    nextInt: (min) => min,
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

    const memberRepo = {
      create: jest.fn().mockResolvedValue(undefined),
      update: jest.fn().mockResolvedValue(undefined),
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

    const inviteCreateSpy = jest.fn().mockResolvedValue(undefined);
    const inviteRevokeWithVersionSpy = jest.fn().mockResolvedValue(true);
    const inviteCreateRedemptionSpy = jest.fn().mockResolvedValue(undefined);
    const inviteRepo = {
      create: inviteCreateSpy,
      findById: jest.fn(),
      findByCode: jest.fn(),
      findByCodeWithDetails: jest.fn(),
      listByFederationWithDetails: jest.fn().mockResolvedValue([]),
      findActiveClubLockedByClubId: jest.fn().mockResolvedValue(null),
      revokeExpiredClubLockedByClubId: jest.fn().mockResolvedValue(0),
      revokeWithVersion: inviteRevokeWithVersionSpy,
      incrementUsedCountAtomically: jest.fn().mockResolvedValue(true),
      createRedemption: inviteCreateRedemptionSpy,
      hasUserRedeemedInvite: jest.fn().mockResolvedValue(false),
    } as FederationInviteRepository;

    const prefRepo = {
      create: jest.fn(),
      update: jest.fn(),
      findById: jest.fn(),
      findPendingByMember: jest.fn(),
      listBySeason: jest.fn(),
      cancelPendingByMember: jest.fn().mockResolvedValue(0),
    } as ClubPreferenceRequestRepository;

    const findActiveSeason = {
      execute: jest.fn().mockResolvedValue(activeSeason),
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
      execute: jest.fn().mockResolvedValue(new Map()),
    } as unknown as GetClubsRosterStatsUseCase;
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
    const auditList = {
      execute: jest.fn().mockResolvedValue([]),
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
      prefRepo,
      findActiveSeason,
      findClubsByIds,
      listSeasonClubs,
      listSeasonComps,
      countClubs,
      rosterStats,
      updateClubEconomy,
      openTenure,
      auditRecord,
      auditList,
      outbox,
      tx,
      spies: {
        inviteCreateSpy,
        inviteRevokeWithVersionSpy,
        inviteCreateRedemptionSpy,
        updateClubEconomySpy,
        openTenureSpy,
        auditRecordSpy,
        outboxSpy,
      },
    };
  };

  beforeEach(() => {
    seq = 0;
  });

  it('FED-INV-01 & FED-INV-03 & FED-INV-06: cria convite club_locked (uso único) e rejeita staff com role MEMBER ou clube ocupado', async () => {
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

    const created = await uc.execute({
      federationId: 'fed-1',
      actorUserId: 'owner-1',
      actorName: 'Owner',
      actorRole: FederationMemberRole.OWNER,
      kind: 'club_locked',
      label: 'Vaga Arsenal',
      targetClubId: 'club-1',
      maxUses: 99, // forçado para 1
      expiresInHours: 72,
    });
    expect(created.invite.maxUses).toBe(1);
    expect(created.invite.targetClubName).toBe('Arsenal');
    expect(m.spies.auditRecordSpy).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'INVITE_CREATED' }),
    );
    expect(m.spies.outboxSpy).toHaveBeenCalledTimes(1);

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

  it('FED-INV-04 & FED-INV-05: revoga e rotaciona convite com controle otimista de version', async () => {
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

    // Conflito de versão na revogação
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

    // Rotação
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
    (m.inviteRepo.findById as jest.Mock).mockResolvedValueOnce(existing);
    const rotated = await rotateUc.execute({
      federationId: 'fed-1',
      inviteId: 'inv-1',
      actorUserId: 'owner-1',
      actorName: 'Owner',
      actorRole: FederationMemberRole.OWNER,
    });
    expect(rotated.revokedInviteId).toBe('inv-1');
    expect(rotated.invite.code).not.toBe('LGCY-OLD1-CODE');
    expect(m.spies.inviteRevokeWithVersionSpy).toHaveBeenCalled();
    expect(m.spies.inviteCreateSpy).toHaveBeenCalled();
  });

  it('FED-INV-02, FED-INV-05, FED-INV-06, FED-MEM-09 & FED-MEM-11: resgata club_locked atomicamente, staff preservando clube e bloqueia corridas/erros', async () => {
    const m = createMocks();
    const redeemUc = new RedeemFederationInviteUseCase(
      m.inviteRepo,
      m.fedRepo,
      m.memberRepo,
      m.prefRepo,
      m.findActiveSeason,
      m.findClubsByIds,
      m.listSeasonComps,
      m.updateClubEconomy,
      m.openTenure,
      m.tx,
      m.auditRecord,
      m.outbox,
      clock,
      random,
    );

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

    // 1. Happy path club_locked
    (m.inviteRepo.findByCode as jest.Mock).mockResolvedValueOnce(clubInvite);
    const redeemed = await redeemUc.execute({
      rawCode: 'https://thelegacy.gg/app/federations/join/lgcy-club-0001',
      userId: 'u-2',
      userName: 'Maria',
      username: 'maria',
    });
    expect(redeemed.redirectTarget).toBe('club_bound');
    expect(redeemed.assignedClub?.name).toBe('Arsenal');
    expect(m.spies.updateClubEconomySpy).toHaveBeenCalledWith(
      expect.objectContaining({ clubId: 'club-1', isEconomyFrozen: false }),
    );
    expect(m.spies.openTenureSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        clubId: 'club-1',
        bindingOrigin: 'club_invite',
      }),
    );
    expect(m.spies.inviteCreateRedemptionSpy).toHaveBeenCalledTimes(1);

    // 2. Corrida no incremento atômico (count === 0) → InviteExhaustedError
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

    // 3. Já resgatado pelo mesmo usuário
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

    // 4. Revogado & Expirado & Inexistente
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

    (m.inviteRepo.findByCode as jest.Mock).mockResolvedValueOnce(null);
    await expect(
      redeemUc.execute({
        rawCode: 'LGCY-MISS-9999',
        userId: 'u-4',
        userName: 'Joao',
        username: 'joao',
      }),
    ).rejects.toBeInstanceOf(InviteNotFoundError);

    // 5. Membro que já tem clube não pode resgatar club_locked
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

    // 6. Clube já ocupado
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

    // 7. FED-MEM-09: convite staff promove membro que já comanda clube sem perder o clube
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
        },
        'mem-bound',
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
    const memberUpdateCalls = (m.memberRepo.update as jest.Mock).mock
      .calls as Array<[FederationMember]>;
    const updatedMember = memberUpdateCalls.at(-1)?.[0];
    expect(updatedMember?.clubId).toBe('club-2');
    expect(updatedMember?.status).toBe('bound');
  });

  it('FED-INV-05 & FED-MEM-02: lista convites mascarando elenco para commissioner e faz preview seguro sem vazar dados privados', async () => {
    const m = createMocks();
    (m.rosterStats.execute as jest.Mock).mockResolvedValueOnce(
      new Map([
        [
          'club-1',
          {
            squadCount: 22,
            averageOvr: 84,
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
    );
    const listUc = new ListFederationInvitesUseCase(
      m.fedRepo,
      m.memberRepo,
      m.inviteRepo,
      m.findActiveSeason,
      m.listSeasonComps,
      m.listSeasonClubs,
      m.rosterStats,
      m.auditList,
      clock,
    );
    const listed = await listUc.execute({
      federationId: 'fed-1',
      actorRole: FederationMemberRole.COMMISSIONER,
      actorClubId: null,
    });
    expect(listed.federation.id).toBe('fed-1');
    expect(listed.clubs).toHaveLength(1);
    expect(listed.clubs[0].averageOvr).toBeNull();
    expect(listed.clubs[0].highlightPlayers).toEqual([]);

    const previewUc = new PreviewFederationInviteUseCase(
      m.inviteRepo,
      m.fedRepo,
      m.memberRepo,
      m.findActiveSeason,
      m.countClubs,
      m.findClubsByIds,
      m.listSeasonComps,
      m.rosterStats,
      clock,
    );
    const invite = new FederationInvite(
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
      invite,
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
    expect(preview.viewer.isMember).toBe(false);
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
      m.prefRepo,
      m.findActiveSeason,
      m.findClubsByIds,
      m.listSeasonComps,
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
