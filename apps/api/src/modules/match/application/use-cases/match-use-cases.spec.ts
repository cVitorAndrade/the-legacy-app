import { RecordAuditLogUseCase } from 'src/modules/audit/application/use-cases/record-audit-log/record-audit-log.use-case';
import { AdvanceCompetitionKnockoutStageUseCase } from 'src/modules/competition/application/use-cases/advance-competition-knockout-stage/advance-competition-knockout-stage.use-case';
import { CompleteCompetitionStageUseCase } from 'src/modules/competition/application/use-cases/complete-competition-stage/complete-competition-stage.use-case';
import { RecalculateStageStandingsUseCase } from 'src/modules/competition/application/use-cases/recalculate-stage-standings/recalculate-stage-standings.use-case';
import { SyncKnockoutTieOutcomeUseCase } from 'src/modules/competition/application/use-cases/sync-knockout-tie-outcome/sync-knockout-tie-outcome.use-case';
import { PayrollAlreadyBilledError } from 'src/modules/finance/application/errors/finance.errors';
import { BillPayrollRoundUseCase } from 'src/modules/finance/application/use-cases/bill-payroll-round/bill-payroll-round.use-case';
import {
  ReverseMatchFinancialsUseCase,
  SettleMatchFinancialsUseCase,
} from 'src/modules/finance/application/use-cases/match-financial-settlement/match-financial-settlement.use-case';
import { TransactionManagerService } from 'src/shared/application/database/protocols/transaction-manager.protocol';
import { FederationMemberRole } from 'src/shared/domain/enums/federation-member-role.enum';
import { Clock } from 'src/shared/domain/protocols/clock.protocol';
import { Random } from 'src/shared/domain/protocols/random.protocol';
import { EnvConfig } from 'src/shared/infrastructure/env/protocols/env-config.protocol';
import { MatchConflict } from '../../domain/entities/match-conflict.entity';
import { MatchReport } from '../../domain/entities/match-report.entity';
import { MatchRound } from '../../domain/entities/match-round.entity';
import { Match } from '../../domain/entities/match.entity';
import {
  MatchConflictRepository,
  MatchRepository,
  MatchRoundRepository,
  PlayerSuspensionRepository,
} from '../../domain/repositories/match.repository';
import {
  MatchActionForbiddenError,
  MatchAttachmentInvalidError,
  MatchComplementAlreadySubmittedError,
  MatchConflictOfInterestError,
  MatchConflictVerdictForbiddenError,
  MatchIdempotencyConflictError,
  MatchRectificationForbiddenError,
  MatchReportValidationFailedError,
  MatchRoundActionForbiddenError,
  MatchScheduleOutOfWindowError,
  MatchSeasonReadOnlyError,
  MatchVersionConflictError,
  MatchWalkoverForbiddenError,
} from '../errors/match.errors';
import {
  MatchClubReadRecord,
  MatchCompetitionMetaRecord,
  MatchFederationMetaRecord,
  MatchFederationReadPort,
  MatchRosterPlayerRecord,
  MatchSeasonRecord,
} from '../ports/match-federation-read.port';
import { MatchRoundClosedHookPort } from '../ports/match-round-closed-hook.port';
import { MatchTimerScheduler } from '../ports/match-timer-scheduler.port';
import { MatchLifecycleOrchestratorService } from '../services/match-lifecycle-orchestrator.service';
import { ApplyWalkoverUseCase } from './apply-walkover/apply-walkover.use-case';
import { ConfirmMatchReportUseCase } from './confirm-match-report/confirm-match-report.use-case';
import { GetFederationMatchesOverviewUseCase } from './get-federation-matches-overview/get-federation-matches-overview.use-case';
import { GetMatchDetailUseCase } from './get-match-detail/get-match-detail.use-case';
import { ManageCompetitionRoundsUseCase } from './manage-competition-rounds/manage-competition-rounds.use-case';
import { ManageConflictEvidenceUseCase } from './manage-conflict-evidence/manage-conflict-evidence.use-case';
import { ManageMatchScheduleUseCase } from './manage-match-schedule/manage-match-schedule.use-case';
import { OpenMatchConflictUseCase } from './open-match-conflict/open-match-conflict.use-case';
import { RectifyMatchUseCase } from './rectify-match/rectify-match.use-case';
import { ResolveMatchConflictUseCase } from './resolve-match-conflict/resolve-match-conflict.use-case';
import { SubmitMatchReportUseCase } from './submit-match-report/submit-match-report.use-case';

const NOW = new Date('2027-01-10T12:00:00.000Z');
const HOUR_MS = 3_600_000;

function makeHarness(overrides?: {
  now?: Date;
  fedMeta?: Partial<MatchFederationMetaRecord>;
  season?: Partial<MatchSeasonRecord>;
  competition?: Partial<MatchCompetitionMetaRecord>;
  clubs?: MatchClubReadRecord[];
  roster?: MatchRosterPlayerRecord[];
  match?: Match;
  round?: MatchRound | null;
  reports?: MatchReport[];
  conflict?: MatchConflict | null;
  staffMembers?: Array<{
    userId: string;
    role: FederationMemberRole;
    clubId: string | null;
    name: string;
  }>;
}) {
  const now = overrides?.now ?? NOW;
  let idSeq = 1;
  const clock: Clock = { now: () => now, nowMs: () => now.getTime() };
  const random: Random = {
    next: () => 0.5,
    nextInt: (min) => min,
    uuid: () => `gen-id-${idSeq++}`,
    createSeeded: () => ({
      next: () => 0.5,
      nextInt: (min) => min,
      shuffle: <T>(items: readonly T[]) => [...items],
    }),
  };
  const txManager = {
    execute: <T>(fn: () => Promise<T>) => fn(),
  } as unknown as TransactionManagerService;

  const fedMeta: MatchFederationMetaRecord = {
    id: 'fed-1',
    name: 'Liga Legacy',
    slug: 'liga-legacy',
    currencySymbol: '€',
    timezone: 'America/Sao_Paulo',
    connectionType: 'parsec',
    economyModel: 'full',
    assignmentMode: 'self_pick',
    hidePreDrawnRoster: false,
    ...overrides?.fedMeta,
  };

  const season: MatchSeasonRecord = {
    id: 'season-1',
    number: 1,
    name: 'Temporada 1',
    status: 'active',
    draftConfig: {},
    operationsConfig: {
      registerMode: 'any',
      approvalMode: 'auto_timed',
      autoApprovalHours: 24,
      autoConfirmMatchingScore: true,
      requireScoreScreenshot: false,
      playerRatingsMode: 'optional',
      resultDetailLevel: 'full_with_cards',
      conflictResolver: 'admin_or_commissioner',
      woDefaultWinnerGoals: 3,
      woFineEnabled: true,
      woFineAmount: 500_000,
      postRoundGraceHours: 12,
      expireAction: 'auto_wo',
      expireExtendHours: 24,
      autoOpenNextRound: true,
    },
    financesConfig: {
      economyEnabled: true,
      payrollEnabled: true,
    },
    ...overrides?.season,
  };

  const competition: MatchCompetitionMetaRecord = {
    id: 'comp-1',
    seasonId: 'season-1',
    name: 'Série A',
    acronym: 'SA',
    kind: 'league',
    format: 'points',
    color: '#38BDF8',
    status: 'active',
    divisionLevel: 1,
    scheduleConfig: {},
    stages: [
      {
        id: 'stage-1',
        name: 'Pontos Corridos',
        order: 1,
        type: 'LEAGUE',
        status: 'active',
        config: {},
      },
    ],
    ...overrides?.competition,
  };

  const clubs: MatchClubReadRecord[] = overrides?.clubs ?? [
    {
      id: 'club-h',
      name: 'Milan',
      abbreviation: 'MIL',
      logoUrl: '',
      primaryColor: '#EF4444',
      divisionCompetitionId: 'comp-1',
      managerId: 'mem-h',
      managerUserId: 'user-h',
      managerName: 'Coach Home',
      managerUsername: 'coachh',
      isOccupied: true,
      isEconomyFrozen: false,
      averageOvr: 84,
    },
    {
      id: 'club-a',
      name: 'Inter',
      abbreviation: 'INT',
      logoUrl: '',
      primaryColor: '#3B82F6',
      divisionCompetitionId: 'comp-1',
      managerId: 'mem-a',
      managerUserId: 'user-a',
      managerName: 'Coach Away',
      managerUsername: 'coacha',
      isOccupied: true,
      isEconomyFrozen: false,
      averageOvr: 83,
    },
  ];

  const roster: MatchRosterPlayerRecord[] = overrides?.roster ?? [
    {
      playerId: 'p-h-1',
      clubId: 'club-h',
      name: 'Kaka',
      shirtName: 'KAKA',
      shirtNumber: 22,
      registeredPosition: 'AM',
      overall: 89,
    },
    {
      playerId: 'p-h-2',
      clubId: 'club-h',
      name: 'Inzaghi',
      shirtName: 'INZAGHI',
      shirtNumber: 9,
      registeredPosition: 'CF',
      overall: 86,
    },
    {
      playerId: 'p-a-1',
      clubId: 'club-a',
      name: 'Adriano',
      shirtName: 'ADRIANO',
      shirtNumber: 10,
      registeredPosition: 'CF',
      overall: 90,
    },
  ];

  const round: MatchRound | null =
    overrides?.round !== undefined
      ? overrides.round
      : new MatchRound(
          {
            federationId: 'fed-1',
            seasonId: 'season-1',
            competitionId: 'comp-1',
            stageId: 'stage-1',
            roundNumber: 1,
            label: 'Rodada 1',
            status: 'open',
            opensAt: new Date(now.getTime() - 24 * HOUR_MS),
            closesAt: new Date(now.getTime() + 48 * HOUR_MS),
            graceEndsAt: new Date(now.getTime() + 60 * HOUR_MS),
            version: 1,
            createdAt: now,
            updatedAt: now,
          },
          'round-1',
        );

  const match: Match =
    overrides?.match ??
    new Match(
      {
        federationId: 'fed-1',
        seasonId: 'season-1',
        competitionId: 'comp-1',
        stageId: 'stage-1',
        competitionRoundId: round?.id ?? null,
        roundNumber: 1,
        legNumber: null,
        homeClubId: 'club-h',
        awayClubId: 'club-a',
        status: 'scheduled',
        outcomeKind: 'normal',
        version: 1,
        createdAt: now,
        updatedAt: now,
      },
      'match-1',
    );

  const reports = [...(overrides?.reports ?? [])];
  const savedMatches: Match[] = [];
  const savedRounds: MatchRound[] = [];
  const savedConflicts: MatchConflict[] = [];

  const matchRepository = {
    findById: jest.fn().mockResolvedValue(match),
    lockMatchForUpdate: jest.fn().mockResolvedValue(match),
    saveWithOptimisticLock: jest.fn((updated: Match) => {
      savedMatches.push(updated);
      return Promise.resolve(true);
    }),
    listPaginated: jest.fn().mockResolvedValue({ total: 1, items: [match] }),
    listBySeason: jest.fn().mockResolvedValue([match]),
    listByRound: jest.fn().mockResolvedValue([match]),
    listByKnockoutTie: jest.fn().mockResolvedValue([match]),
    countUnconfirmedInRound: jest.fn().mockResolvedValue(0),
    countUnconfirmedInStage: jest.fn().mockResolvedValue(1),
    findReportsByMatch: jest.fn(() => Promise.resolve([...reports])),
    findReportByIdempotencyKey: jest.fn().mockResolvedValue(null),
    createReport: jest.fn((r: MatchReport) => {
      reports.push(r);
      return Promise.resolve();
    }),
    findAttachmentsByMatch: jest.fn().mockResolvedValue([]),
    findPendingAttachmentsByIds: jest.fn().mockResolvedValue([]),
    linkAttachmentsToReport: jest.fn().mockResolvedValue(0),
    findEventsByMatch: jest.fn().mockResolvedValue([]),
    findCardEventsBySeason: jest.fn().mockResolvedValue([]),
    replaceEventsForMatch: jest.fn().mockResolvedValue(undefined),
    findAppearancesByMatch: jest.fn().mockResolvedValue([]),
    replaceAppearancesForMatch: jest.fn().mockResolvedValue(undefined),
    findDueAutoApprovalMatches: jest.fn().mockResolvedValue([]),
  } as unknown as MatchRepository;

  const conflictRepository = {
    findById: jest.fn().mockResolvedValue(overrides?.conflict ?? null),
    findOpenByMatch: jest.fn().mockResolvedValue(overrides?.conflict ?? null),
    listByMatch: jest
      .fn()
      .mockResolvedValue(overrides?.conflict ? [overrides.conflict] : []),
    listOpenBySeason: jest
      .fn()
      .mockResolvedValue(overrides?.conflict ? [overrides.conflict] : []),
    create: jest.fn((c: MatchConflict) => {
      savedConflicts.push(c);
      return Promise.resolve();
    }),
    saveWithOptimisticLock: jest.fn((c: MatchConflict) => {
      savedConflicts.push(c);
      return Promise.resolve(true);
    }),
    listEvidenceRequestsByConflict: jest.fn().mockResolvedValue([]),
    findEvidenceRequestById: jest.fn().mockResolvedValue(null),
    createEvidenceRequest: jest.fn().mockResolvedValue(undefined),
    markEvidenceRequestFulfilled: jest.fn().mockResolvedValue(undefined),
    listAttachmentsByConflict: jest.fn().mockResolvedValue([]),
    createAttachment: jest.fn().mockResolvedValue(undefined),
  } as unknown as MatchConflictRepository;

  const suspensionRepository = {
    listBySeason: jest.fn().mockResolvedValue([]),
    listActiveForClubs: jest.fn().mockResolvedValue([]),
    listBySourceMatch: jest.fn().mockResolvedValue([]),
    createMany: jest.fn().mockResolvedValue(undefined),
    saveMany: jest.fn().mockResolvedValue(undefined),
    deleteBySourceMatch: jest.fn().mockResolvedValue(0),
  } as unknown as PlayerSuspensionRepository;

  const roundRepository = {
    findById: jest.fn().mockResolvedValue(round),
    lockRoundForUpdate: jest.fn().mockResolvedValue(round),
    listByCompetition: jest.fn().mockResolvedValue(round ? [round] : []),
    listBySeason: jest.fn().mockResolvedValue(round ? [round] : []),
    findNextRoundInStage: jest.fn().mockResolvedValue(null),
    saveWithOptimisticLock: jest.fn((r: MatchRound) => {
      savedRounds.push(r);
      return Promise.resolve(true);
    }),
    findDueRoundsForTransition: jest.fn().mockResolvedValue([]),
  } as unknown as MatchRoundRepository;

  const staffMembers = (
    overrides?.staffMembers ?? [
      {
        userId: 'owner-1',
        role: FederationMemberRole.OWNER,
        clubId: null,
        name: 'Owner',
      },
      {
        userId: 'comm-1',
        role: FederationMemberRole.COMMISSIONER,
        clubId: null,
        name: 'Comm',
      },
    ]
  ).map((m, idx) => ({
    memberId: `mem-staff-${idx + 1}`,
    userId: m.userId,
    role: m.role,
    clubId: m.clubId,
    userName: m.name,
  }));

  const federationReadPort = {
    findFederationMeta: jest.fn().mockResolvedValue(fedMeta),
    listSeasonsByFederation: jest.fn().mockResolvedValue([season]),
    listSeasonClubs: jest.fn().mockResolvedValue(clubs),
    listSeasonClubPlayers: jest.fn().mockResolvedValue(roster),
    listSeasonCompetitions: jest.fn().mockResolvedValue([competition]),
    listKnockoutTiesBySeason: jest.fn().mockResolvedValue(new Map()),
    listStageGroupsBySeason: jest.fn().mockResolvedValue(new Map()),
    listFederationStaffMembers: jest.fn().mockResolvedValue(staffMembers),
    findUserNamesByIds: jest.fn().mockResolvedValue(new Map()),
  } as unknown as MatchFederationReadPort;

  const completeCompetitionStageUseCase = {
    execute: jest.fn().mockResolvedValue({
      stageFinished: false,
      competitionFinished: false,
    }),
  } as unknown as CompleteCompetitionStageUseCase;

  const recalculateStandingsExecute = jest.fn().mockResolvedValue(undefined);
  const recalculateStageStandingsUseCase = {
    execute: recalculateStandingsExecute,
  } as unknown as RecalculateStageStandingsUseCase;
  const syncKnockoutTieOutcomeUseCase = {
    execute: jest.fn().mockResolvedValue({
      tieCompleted: false,
      winnerClubId: null,
      loserClubId: null,
      decidedBy: null,
      propagatedToNextTie: false,
      propagatedToLoserTie: false,
    }),
  } as unknown as SyncKnockoutTieOutcomeUseCase;
  const advanceCompetitionKnockoutStageUseCase = {
    execute: jest.fn().mockResolvedValue(undefined),
  } as unknown as AdvanceCompetitionKnockoutStageUseCase;
  const settleMatchFinancialsExecute = jest.fn().mockResolvedValue({
    economyEnabled: true,
    idempotentHit: false,
    postedEntriesCount: 2,
    entryIds: ['le-1', 'le-2'],
  });
  const settleMatchFinancialsUseCase = {
    execute: settleMatchFinancialsExecute,
  } as unknown as SettleMatchFinancialsUseCase;
  const reverseMatchFinancialsExecute = jest.fn().mockResolvedValue({
    reversedCount: 2,
    reversalEntryIds: ['rev-1', 'rev-2'],
  });
  const reverseMatchFinancialsUseCase = {
    execute: reverseMatchFinancialsExecute,
  } as unknown as ReverseMatchFinancialsUseCase;
  const billPayrollRoundExecute = jest.fn().mockResolvedValue({
    billedClubsCount: 2,
    totalDebited: 1_000_000n,
  });
  const billPayrollRoundUseCase = {
    execute: billPayrollRoundExecute,
  } as unknown as BillPayrollRoundUseCase;
  const roundClosedHookFn = jest.fn().mockResolvedValue(undefined);
  const roundClosedHook = {
    onDivisionRoundClosed: roundClosedHookFn,
  } as unknown as MatchRoundClosedHookPort;
  const scheduleMatchAutoApprovalFn = jest.fn().mockResolvedValue(undefined);
  const cancelMatchAutoApprovalFn = jest.fn().mockResolvedValue(undefined);
  const timerScheduler = {
    registerHandler: jest.fn(),
    scheduleMatchAutoApproval: scheduleMatchAutoApprovalFn,
    cancelMatchAutoApproval: cancelMatchAutoApprovalFn,
    scheduleRoundLifecycleTimer: jest.fn().mockResolvedValue(undefined),
    cancelRoundTimers: jest.fn().mockResolvedValue(undefined),
  } as unknown as MatchTimerScheduler;
  const recordAuditLogExecute = jest.fn().mockResolvedValue(undefined);
  const recordAuditLogUseCase = {
    execute: recordAuditLogExecute,
  } as unknown as RecordAuditLogUseCase;
  const envConfig = {
    getNodeEnv: jest.fn().mockReturnValue('test'),
  } as unknown as EnvConfig;

  const orchestrator = new MatchLifecycleOrchestratorService(
    matchRepository,
    conflictRepository,
    suspensionRepository,
    roundRepository,
    federationReadPort,
    completeCompetitionStageUseCase,
    recalculateStageStandingsUseCase,
    syncKnockoutTieOutcomeUseCase,
    advanceCompetitionKnockoutStageUseCase,
    settleMatchFinancialsUseCase,
    billPayrollRoundUseCase,
    roundClosedHook,
    timerScheduler,
    recordAuditLogUseCase,
    txManager,
    envConfig,
    clock,
    random,
  );

  return {
    now,
    clock,
    random,
    txManager,
    fedMeta,
    season,
    competition,
    clubs,
    roster,
    round,
    match,
    reports,
    savedMatches,
    savedRounds,
    savedConflicts,
    matchRepository,
    conflictRepository,
    suspensionRepository,
    roundRepository,
    federationReadPort,
    recalculateStageStandingsUseCase,
    syncKnockoutTieOutcomeUseCase,
    settleMatchFinancialsUseCase,
    reverseMatchFinancialsUseCase,
    billPayrollRoundUseCase,
    roundClosedHook,
    timerScheduler,
    recordAuditLogUseCase,
    orchestrator,
    spies: {
      recalculateStandingsExecute,
      settleMatchFinancialsExecute,
      reverseMatchFinancialsExecute,
      billPayrollRoundExecute,
      roundClosedHookFn,
      scheduleMatchAutoApprovalFn,
      cancelMatchAutoApprovalFn,
      recordAuditLogExecute,
    },
  };
}

describe('Match Application Use Cases & Orchestrator', () => {
  describe('GetFederationMatchesOverviewUseCase & GetMatchDetailUseCase', () => {
    it('FED-MEM-02 (A18-14): mascara elenco e averageOvr de clube vago pré-sorteado para member e mantém visível para owner', async () => {
      const h = makeHarness({
        fedMeta: { assignmentMode: 'self_pick', hidePreDrawnRoster: true },
        season: {
          draftConfig: {
            draftMode: 'balanced_auto',
            executionTiming: 'pre_deploy',
          },
        },
        clubs: [
          {
            id: 'club-h',
            name: 'Milan',
            abbreviation: 'MIL',
            logoUrl: '',
            primaryColor: null,
            divisionCompetitionId: 'comp-1',
            managerId: 'mem-h',
            managerUserId: 'user-h',
            managerName: 'Coach H',
            managerUsername: 'ch',
            isOccupied: true,
            isEconomyFrozen: false,
            averageOvr: 84,
          },
          {
            id: 'club-a',
            name: 'Inter Vago',
            abbreviation: 'INT',
            logoUrl: '',
            primaryColor: null,
            divisionCompetitionId: 'comp-1',
            managerId: null,
            managerUserId: null,
            managerName: null,
            managerUsername: null,
            isOccupied: false,
            isEconomyFrozen: true,
            averageOvr: 88,
          },
        ],
      });

      const overviewUc = new GetFederationMatchesOverviewUseCase(
        h.federationReadPort,
        h.matchRepository,
        h.conflictRepository,
        h.suspensionRepository,
        h.roundRepository,
        h.clock,
      );
      const memberOverview = await overviewUc.execute({
        federationId: 'fed-1',
        viewerUserId: 'user-h',
        viewerRole: FederationMemberRole.MEMBER,
        viewerClubId: 'club-h',
      });
      expect(memberOverview.matches[0]?.awayClub.isRosterMasked).toBe(true);
      expect(memberOverview.matches[0]?.awayClub.averageOvr).toBeNull();

      const detailUc = new GetMatchDetailUseCase(
        h.federationReadPort,
        h.matchRepository,
        h.conflictRepository,
        h.suspensionRepository,
        h.roundRepository,
        h.clock,
      );
      const memberDetail = await detailUc.execute({
        federationId: 'fed-1',
        matchId: 'match-1',
        viewerUserId: 'user-h',
        viewerRole: FederationMemberRole.MEMBER,
        viewerClubId: 'club-h',
      });
      expect(memberDetail.awayRoster).toEqual([]);
      expect(memberDetail.homeRoster).toHaveLength(2);

      const ownerDetail = await detailUc.execute({
        federationId: 'fed-1',
        matchId: 'match-1',
        viewerUserId: 'owner-1',
        viewerRole: FederationMemberRole.OWNER,
        viewerClubId: null,
      });
      expect(ownerDetail.awayRoster).toHaveLength(1);
      expect(ownerDetail.match.awayClub.averageOvr).toBe(88);
    });
  });

  describe('ManageMatchScheduleUseCase', () => {
    it('MAT-PRZ-01: permite propor agendamento dentro da janela da rodada, bloqueia fora da janela e permite adversário aceitar', async () => {
      const h = makeHarness();
      const uc = new ManageMatchScheduleUseCase(
        h.federationReadPort,
        h.matchRepository,
        h.roundRepository,
        h.recordAuditLogUseCase,
        h.txManager,
        h.clock,
      );

      // Fora da janela (depois de graceEndsAt)
      await expect(
        uc.propose({
          federationId: 'fed-1',
          matchId: 'match-1',
          actorUserId: 'user-h',
          actorRole: FederationMemberRole.MEMBER,
          actorClubId: 'club-h',
          scheduledAtIso: new Date(
            h.now.getTime() + 100 * HOUR_MS,
          ).toISOString(),
          expectedVersion: 1,
        }),
      ).rejects.toBeInstanceOf(MatchScheduleOutOfWindowError);

      // Dentro da janela
      const proposedAt = new Date(h.now.getTime() + 10 * HOUR_MS).toISOString();
      const proposed = await uc.propose({
        federationId: 'fed-1',
        matchId: 'match-1',
        actorUserId: 'user-h',
        actorRole: FederationMemberRole.MEMBER,
        actorClubId: 'club-h',
        scheduledAtIso: proposedAt,
        serverRoom: 'Sala BR-01',
        expectedVersion: 1,
      });
      expect(proposed.scheduleStatus).toBe('proposed');
      expect(proposed.version).toBe(2);

      // Adversário aceita
      (h.matchRepository.lockMatchForUpdate as jest.Mock).mockResolvedValueOnce(
        h.savedMatches[0],
      );
      const accepted = await uc.accept({
        federationId: 'fed-1',
        matchId: 'match-1',
        actorUserId: 'user-a',
        actorRole: FederationMemberRole.MEMBER,
        actorClubId: 'club-a',
        expectedVersion: 2,
      });
      expect(accepted.scheduleStatus).toBe('agreed');
    });
  });

  describe('SubmitMatchReportUseCase & ConfirmMatchReportUseCase', () => {
    it('MAT-RPT-01 / MAT-PRZ-01 / FIN-SAL-01: submete primária, auto-homologa em concordância exata das 3 camadas, fecha rodada e dispara folha automática isolada', async () => {
      const h = makeHarness();
      const submitUc = new SubmitMatchReportUseCase(
        h.federationReadPort,
        h.matchRepository,
        h.conflictRepository,
        h.roundRepository,
        h.orchestrator,
        h.recordAuditLogUseCase,
        h.txManager,
        h.clock,
        h.random,
      );

      // Envio primário do mandante -> pending_approval + agenda autoApprovalAt (24h)
      const first = await submitUc.execute({
        federationId: 'fed-1',
        matchId: 'match-1',
        actorUserId: 'user-h',
        actorRole: FederationMemberRole.MEMBER,
        actorClubId: 'club-h',
        idempotencyKey: 'idem-home-0001',
        expectedVersion: 1,
        method: 'manual',
        homeScore: 1,
        awayScore: 0,
        events: [
          {
            clubId: 'club-h',
            playerId: 'p-h-1',
            relatedPlayerId: 'p-h-2',
            type: 'goal',
            goalStyle: 'normal',
            minute: 40,
          },
        ],
      });
      expect(first.status).toBe('pending_approval');
      expect(first.autoApprovalAt).not.toBeNull();
      expect(h.spies.scheduleMatchAutoApprovalFn).toHaveBeenCalledTimes(1);

      // Submissão idêntica do visitante -> concordância exata -> confirmed + settle financials + round close + payroll billing!
      (h.matchRepository.lockMatchForUpdate as jest.Mock).mockResolvedValueOnce(
        h.savedMatches[0],
      );
      const second = await submitUc.execute({
        federationId: 'fed-1',
        matchId: 'match-1',
        actorUserId: 'user-a',
        actorRole: FederationMemberRole.MEMBER,
        actorClubId: 'club-a',
        idempotencyKey: 'idem-away-0001',
        expectedVersion: 2,
        method: 'manual',
        homeScore: 1,
        awayScore: 0,
        events: [
          {
            clubId: 'club-h',
            playerId: 'p-h-1',
            relatedPlayerId: 'p-h-2',
            type: 'goal',
            goalStyle: 'normal',
            minute: 40,
          },
        ],
      });
      expect(second.status).toBe('confirmed');
      expect(h.spies.recalculateStandingsExecute).toHaveBeenCalledTimes(1);
      expect(h.spies.settleMatchFinancialsExecute).toHaveBeenCalledTimes(1);
      expect(h.spies.billPayrollRoundExecute).toHaveBeenCalledWith(
        expect.objectContaining({
          federationId: 'fed-1',
          divisionCompetitionId: 'comp-1',
          roundNumber: 1,
          actorRole: 'system',
          source: 'auto_round_close',
        }),
      );
      expect(h.spies.roundClosedHookFn).toHaveBeenCalledTimes(1);
    });

    it('MAT-RPT-01 / consistencia-e-concorrencia: rejeita versão defasada (409), replay de Idempotency-Key e conflito cross-match/payload divergente', async () => {
      const h = makeHarness();
      const submitUc = new SubmitMatchReportUseCase(
        h.federationReadPort,
        h.matchRepository,
        h.conflictRepository,
        h.roundRepository,
        h.orchestrator,
        h.recordAuditLogUseCase,
        h.txManager,
        h.clock,
        h.random,
      );

      await expect(
        submitUc.execute({
          federationId: 'fed-1',
          matchId: 'match-1',
          actorUserId: 'user-h',
          actorRole: FederationMemberRole.MEMBER,
          actorClubId: 'club-h',
          idempotencyKey: 'idem-key-version',
          expectedVersion: 99,
          method: 'manual',
          homeScore: 0,
          awayScore: 0,
        }),
      ).rejects.toBeInstanceOf(MatchVersionConflictError);

      // Replay mesma partida, mesmo autor e mesmo payload -> idempotentHit: true
      const existing = new MatchReport(
        {
          federationId: 'fed-1',
          seasonId: 'season-1',
          matchId: 'match-1',
          submittedByUserId: 'user-h',
          submittedByClubId: 'club-h',
          reportRole: 'primary',
          method: 'manual',
          homeScore: 0,
          awayScore: 0,
          idempotencyKey: 'idem-replay-1',
          submittedAt: h.now,
          createdAt: h.now,
        },
        'rep-existing',
      );
      (
        h.matchRepository.findReportByIdempotencyKey as jest.Mock
      ).mockResolvedValueOnce(existing);
      const replay = await submitUc.execute({
        federationId: 'fed-1',
        matchId: 'match-1',
        actorUserId: 'user-h',
        actorRole: FederationMemberRole.MEMBER,
        actorClubId: 'club-h',
        idempotencyKey: 'idem-replay-1',
        expectedVersion: 1,
        method: 'manual',
        homeScore: 0,
        awayScore: 0,
      });
      expect(replay.idempotentHit).toBe(true);
      expect(replay.reportId).toBe('rep-existing');

      // Mesma chave em outra partida -> 409 MATCH_IDEMPOTENCY_CONFLICT
      (
        h.matchRepository.findReportByIdempotencyKey as jest.Mock
      ).mockResolvedValueOnce(existing);
      await expect(
        submitUc.execute({
          federationId: 'fed-1',
          matchId: 'match-other',
          actorUserId: 'user-h',
          actorRole: FederationMemberRole.MEMBER,
          actorClubId: 'club-h',
          idempotencyKey: 'idem-replay-1',
          expectedVersion: 1,
          method: 'manual',
          homeScore: 0,
          awayScore: 0,
        }),
      ).rejects.toBeInstanceOf(MatchIdempotencyConflictError);

      // Mesma chave com payload divergente -> 409 MATCH_IDEMPOTENCY_CONFLICT
      (
        h.matchRepository.findReportByIdempotencyKey as jest.Mock
      ).mockResolvedValueOnce(existing);
      await expect(
        submitUc.execute({
          federationId: 'fed-1',
          matchId: 'match-1',
          actorUserId: 'user-h',
          actorRole: FederationMemberRole.MEMBER,
          actorClubId: 'club-h',
          idempotencyKey: 'idem-replay-1',
          expectedVersion: 1,
          method: 'manual',
          homeScore: 3,
          awayScore: 0,
        }),
      ).rejects.toBeInstanceOf(MatchIdempotencyConflictError);
    });

    it('MAT-RPT-01 (A18-03): confirm_and_complement funciona 1 única vez sem conflito falso e bloqueia segunda tentativa', async () => {
      const pendingMatch = new Match(
        {
          federationId: 'fed-1',
          seasonId: 'season-1',
          competitionId: 'comp-1',
          stageId: 'stage-1',
          competitionRoundId: 'round-1',
          roundNumber: 1,
          homeClubId: 'club-h',
          awayClubId: 'club-a',
          homeScore: 1,
          awayScore: 0,
          outcomeKind: 'normal',
          status: 'pending_approval',
          version: 2,
          createdAt: NOW,
          updatedAt: NOW,
        },
        'match-1',
      );
      const primaryReport = new MatchReport(
        {
          federationId: 'fed-1',
          seasonId: 'season-1',
          matchId: 'match-1',
          submittedByUserId: 'user-h',
          submittedByClubId: 'club-h',
          reportRole: 'primary',
          method: 'manual',
          homeScore: 1,
          awayScore: 0,
          proposedEvents: [
            {
              clubId: 'club-h',
              playerId: 'p-h-1',
              relatedPlayerId: null,
              type: 'goal',
              goalStyle: 'normal',
              minute: 15,
            },
          ],
          idempotencyKey: 'idem-prim-1',
          submittedAt: NOW,
          createdAt: NOW,
        },
        'rep-prim',
      );
      const h = makeHarness({ match: pendingMatch, reports: [primaryReport] });
      const confirmUc = new ConfirmMatchReportUseCase(
        h.federationReadPort,
        h.matchRepository,
        h.roundRepository,
        h.orchestrator,
        h.recordAuditLogUseCase,
        h.txManager,
        h.clock,
        h.random,
      );

      // Complemento com nota para o próprio elenco -> mantém pending_approval 1 única vez sem conflito falso!
      const res = await confirmUc.execute({
        federationId: 'fed-1',
        matchId: 'match-1',
        actorUserId: 'user-a',
        actorRole: FederationMemberRole.MEMBER,
        actorClubId: 'club-a',
        expectedVersion: 2,
        idempotencyKey: 'idem-comp-1',
        mode: 'confirm_and_complement',
        complement: {
          appearances: [
            {
              clubId: 'club-a',
              playerId: 'p-a-1',
              isStarter: true,
              participated: true,
              playedPosition: 'CF',
              isGoalkeeperAppearance: false,
              rating: 7.4,
              isMotm: false,
              source: 'manual',
            },
          ],
        },
      });
      expect(res.status).toBe('pending_approval');
      expect(res.complementSubmitted).toBe(true);

      // Segunda tentativa quando complementSubmittedAt já está preenchido -> 409 MATCH_COMPLEMENT_ALREADY_SUBMITTED
      const alreadyCompMatch = pendingMatch.withUpdate({
        complementSubmittedAt: NOW,
        complementSubmittedByUserId: 'user-a',
      });
      (h.matchRepository.lockMatchForUpdate as jest.Mock).mockResolvedValueOnce(
        alreadyCompMatch,
      );
      await expect(
        confirmUc.execute({
          federationId: 'fed-1',
          matchId: 'match-1',
          actorUserId: 'user-a',
          actorRole: FederationMemberRole.MEMBER,
          actorClubId: 'club-a',
          expectedVersion: alreadyCompMatch.version,
          mode: 'confirm_and_complement',
          complement: {},
        }),
      ).rejects.toBeInstanceOf(MatchComplementAlreadySubmittedError);
    });
  });

  describe('OpenMatchConflictUseCase, ManageConflictEvidenceUseCase & ResolveMatchConflictUseCase', () => {
    it('MAT-AUT-01 (A18-02/09): bloqueia conflito de interesse, bloqueia W.O. para commissioner, permite isSelfArbitration apenas para owner único e suporta custom_score/homologate_without_complement', async () => {
      const conflictMatch = new Match(
        {
          federationId: 'fed-1',
          seasonId: 'season-1',
          competitionId: 'comp-1',
          stageId: 'stage-1',
          competitionRoundId: 'round-1',
          roundNumber: 1,
          homeClubId: 'club-h',
          awayClubId: 'club-a',
          homeScore: 2,
          awayScore: 1,
          outcomeKind: 'normal',
          status: 'conflict',
          version: 3,
          createdAt: NOW,
          updatedAt: NOW,
        },
        'match-1',
      );
      const conflict = new MatchConflict(
        {
          federationId: 'fed-1',
          seasonId: 'season-1',
          matchId: 'match-1',
          scope: 'layer1',
          openedByUserId: 'user-a',
          openedByClubId: 'club-a',
          reason: 'Placar diverge completamente.',
          status: 'open',
          version: 1,
          openedAt: NOW,
          createdAt: NOW,
          updatedAt: NOW,
        },
        'conf-1',
      );

      // 1. Commissioner que participa da partida -> conflito de interesse (403 MATCH_CONFLICT_OF_INTEREST)
      const h1 = makeHarness({
        match: conflictMatch,
        conflict,
        staffMembers: [
          {
            userId: 'owner-1',
            role: FederationMemberRole.OWNER,
            clubId: null,
            name: 'Owner',
          },
          {
            userId: 'comm-h',
            role: FederationMemberRole.COMMISSIONER,
            clubId: 'club-h',
            name: 'Comm H',
          },
        ],
      });
      const resolveUc1 = new ResolveMatchConflictUseCase(
        h1.federationReadPort,
        h1.matchRepository,
        h1.conflictRepository,
        h1.orchestrator,
        h1.recordAuditLogUseCase,
        h1.txManager,
        h1.clock,
        h1.random,
      );
      await expect(
        resolveUc1.execute({
          federationId: 'fed-1',
          matchId: 'match-1',
          conflictId: 'conf-1',
          actorUserId: 'comm-h',
          actorRole: FederationMemberRole.COMMISSIONER,
          actorClubId: 'club-h',
          expectedMatchVersion: 3,
          expectedConflictVersion: 1,
          verdict: 'custom_score',
          justification: 'Tentando arbitrar próprio jogo.',
          customScore: { homeScore: 2, awayScore: 0 },
        }),
      ).rejects.toBeInstanceOf(MatchConflictOfInterestError);

      // 2. Commissioner neutro tentando aplicar W.O. -> 403 MATCH_CONFLICT_VERDICT_FORBIDDEN
      await expect(
        resolveUc1.execute({
          federationId: 'fed-1',
          matchId: 'match-1',
          conflictId: 'conf-1',
          actorUserId: 'comm-neutral',
          actorRole: FederationMemberRole.COMMISSIONER,
          actorClubId: null,
          expectedMatchVersion: 3,
          expectedConflictVersion: 1,
          verdict: 'wo_home',
          justification: 'Tentando aplicar W.O. como comissário.',
        }),
      ).rejects.toBeInstanceOf(MatchConflictVerdictForbiddenError);

      // 3. Owner único sem outro árbitro neutro -> destrava com isSelfArbitration: true e custom_score completo
      const hSoleOwner = makeHarness({
        match: conflictMatch,
        conflict,
        staffMembers: [
          {
            userId: 'owner-h',
            role: FederationMemberRole.OWNER,
            clubId: 'club-h',
            name: 'Owner Único',
          },
        ],
      });
      const resolveSoleOwnerUc = new ResolveMatchConflictUseCase(
        hSoleOwner.federationReadPort,
        hSoleOwner.matchRepository,
        hSoleOwner.conflictRepository,
        hSoleOwner.orchestrator,
        hSoleOwner.recordAuditLogUseCase,
        hSoleOwner.txManager,
        hSoleOwner.clock,
        hSoleOwner.random,
      );
      const soleResult = await resolveSoleOwnerUc.execute({
        federationId: 'fed-1',
        matchId: 'match-1',
        conflictId: 'conf-1',
        actorUserId: 'owner-h',
        actorRole: FederationMemberRole.OWNER,
        actorClubId: 'club-h',
        expectedMatchVersion: 3,
        expectedConflictVersion: 1,
        verdict: 'custom_score',
        justification: 'Arbitragem registrada com print oficial do jogo.',
        customScore: {
          homeScore: 1,
          awayScore: 1,
          events: [
            {
              clubId: 'club-h',
              playerId: 'p-h-1',
              relatedPlayerId: null,
              type: 'goal',
              goalStyle: 'normal',
              minute: 12,
            },
            {
              clubId: 'club-a',
              playerId: 'p-a-1',
              relatedPlayerId: null,
              type: 'goal',
              goalStyle: 'penalty',
              minute: 88,
            },
          ],
          motmPlayerId: 'p-h-1',
        },
      });
      expect(soleResult.isSelfArbitration).toBe(true);
      expect(soleResult.homeScore).toBe(1);
      expect(soleResult.awayScore).toBe(1);
      const auditCalls = hSoleOwner.spies.recordAuditLogExecute.mock
        .calls as Array<
        [{ action: string; after?: { isSelfArbitration?: boolean } }]
      >;
      const resolvedAudit = auditCalls.find(
        (c) => c[0].action === 'MATCH_CONFLICT_RESOLVED',
      )?.[0];
      expect(resolvedAudit).toBeDefined();
      expect(resolvedAudit?.after?.isSelfArbitration).toBe(true);
    });

    it('MAT-RPT-01 / MAT-AUT-01: OpenMatchConflictUseCase abre conflito e ManageConflictEvidenceUseCase solicita e cumpre prova', async () => {
      const pendingMatch = new Match(
        {
          federationId: 'fed-1',
          seasonId: 'season-1',
          competitionId: 'comp-1',
          stageId: 'stage-1',
          competitionRoundId: 'round-1',
          roundNumber: 1,
          homeClubId: 'club-h',
          awayClubId: 'club-a',
          homeScore: 3,
          awayScore: 0,
          status: 'pending_approval',
          version: 2,
          createdAt: NOW,
          updatedAt: NOW,
        },
        'match-1',
      );
      const primaryReport = new MatchReport(
        {
          federationId: 'fed-1',
          seasonId: 'season-1',
          matchId: 'match-1',
          submittedByUserId: 'user-h',
          submittedByClubId: 'club-h',
          reportRole: 'primary',
          method: 'manual',
          homeScore: 3,
          awayScore: 0,
          idempotencyKey: 'idem-p-1',
          submittedAt: NOW,
          createdAt: NOW,
        },
        'rep-1',
      );
      const h = makeHarness({
        match: pendingMatch,
        reports: [primaryReport],
        conflict: null,
      });

      const openUc = new OpenMatchConflictUseCase(
        h.federationReadPort,
        h.matchRepository,
        h.conflictRepository,
        h.roundRepository,
        h.orchestrator,
        h.recordAuditLogUseCase,
        h.txManager,
        h.clock,
        h.random,
      );
      const opened = await openUc.execute({
        federationId: 'fed-1',
        matchId: 'match-1',
        actorUserId: 'user-a',
        actorRole: FederationMemberRole.MEMBER,
        actorClubId: 'club-a',
        expectedVersion: 2,
        idempotencyKey: 'idem-open-conf-1',
        reason: 'O placar real da partida foi 1x1.',
      });
      expect(opened.scope).toBe('layer1');
      expect(h.spies.cancelMatchAutoApprovalFn).toHaveBeenCalledWith('match-1');

      // Evidência solicitada pelo árbitro e entregue pelo participante
      const openConf = h.savedConflicts[0];
      (h.conflictRepository.findById as jest.Mock).mockResolvedValue(openConf);
      const evUc = new ManageConflictEvidenceUseCase(
        h.federationReadPort,
        h.matchRepository,
        h.conflictRepository,
        h.recordAuditLogUseCase,
        h.txManager,
        h.clock,
        h.random,
      );
      const reqRes = await evUc.requestEvidence({
        federationId: 'fed-1',
        matchId: 'match-1',
        conflictId: openConf.id,
        actorUserId: 'comm-1',
        actorRole: FederationMemberRole.COMMISSIONER,
        actorClubId: null,
        targetSide: 'both',
        message: 'Enviem print do placar e estatísticas.',
      });
      expect(reqRes.targetSide).toBe('both');

      const attRes = await evUc.addAttachment({
        federationId: 'fed-1',
        matchId: 'match-1',
        conflictId: openConf.id,
        actorUserId: 'user-a',
        actorRole: FederationMemberRole.MEMBER,
        actorClubId: 'club-a',
        storageKey: 'proofs/fed-1/match-1/p.webp',
        mimeType: 'image/webp',
        sizeBytes: 4096,
        sha256: 'b'.repeat(64),
      });
      expect(attRes.conflictId).toBe(openConf.id);
    });
  });

  describe('ApplyWalkoverUseCase & RectifyMatchUseCase', () => {
    it('MAT-WO-01 / MAT-AUT-01: bloqueia commissioner, bloqueia wo_double em KNOCKOUT e aplica wo_home com placar oficial e multa', async () => {
      const koMatch = new Match(
        {
          federationId: 'fed-1',
          seasonId: 'season-1',
          competitionId: 'comp-1',
          stageId: 'stage-ko',
          knockoutTieId: 'tie-1',
          legNumber: 1,
          homeClubId: 'club-h',
          awayClubId: 'club-a',
          status: 'scheduled',
          version: 1,
          createdAt: NOW,
          updatedAt: NOW,
        },
        'match-ko',
      );
      const h = makeHarness({
        match: koMatch,
        competition: {
          stages: [
            {
              id: 'stage-ko',
              name: 'Mata-Mata',
              order: 1,
              type: 'KNOCKOUT',
              status: 'active',
              config: {},
            },
          ],
        },
      });
      const woUc = new ApplyWalkoverUseCase(
        h.federationReadPort,
        h.matchRepository,
        h.conflictRepository,
        h.roundRepository,
        h.orchestrator,
        h.recordAuditLogUseCase,
        h.txManager,
        h.clock,
      );

      // Commissioner -> 403
      await expect(
        woUc.execute({
          federationId: 'fed-1',
          matchId: 'match-ko',
          actorUserId: 'comm-1',
          actorRole: FederationMemberRole.COMMISSIONER,
          actorClubId: null,
          expectedVersion: 1,
          outcomeKind: 'wo_home',
          justification: 'Comissário tentando aplicar W.O.',
        }),
      ).rejects.toBeInstanceOf(MatchActionForbiddenError);

      // wo_double em KNOCKOUT -> 422 MATCH_WALKOVER_FORBIDDEN
      await expect(
        woUc.execute({
          federationId: 'fed-1',
          matchId: 'match-ko',
          actorUserId: 'owner-1',
          actorRole: FederationMemberRole.OWNER,
          actorClubId: null,
          expectedVersion: 1,
          outcomeKind: 'wo_double',
          justification: 'Tentativa inválida de W.O. duplo no mata-mata.',
        }),
      ).rejects.toBeInstanceOf(MatchWalkoverForbiddenError);

      // wo_home válido -> 3x0
      const ok = await woUc.execute({
        federationId: 'fed-1',
        matchId: 'match-ko',
        actorUserId: 'owner-1',
        actorRole: FederationMemberRole.OWNER,
        actorClubId: null,
        expectedVersion: 1,
        outcomeKind: 'wo_home',
        justification: 'Visitante não compareceu no horário limite.',
      });
      expect(ok.outcomeKind).toBe('wo_home');
      expect(ok.homeScore).toBe(3);
      expect(ok.awayScore).toBe(0);
    });

    it('MAT-RET-01 / FIN-LED-01: bloqueia retificação em temporada finished ou por commissioner, e converte wo_double em wo_home com estornos append-only', async () => {
      const confirmedWoDouble = new Match(
        {
          federationId: 'fed-1',
          seasonId: 'season-1',
          competitionId: 'comp-1',
          stageId: 'stage-1',
          competitionRoundId: 'round-1',
          roundNumber: 1,
          homeClubId: 'club-h',
          awayClubId: 'club-a',
          homeScore: 0,
          awayScore: 0,
          outcomeKind: 'wo_double',
          status: 'confirmed',
          confirmedAt: NOW,
          version: 4,
          createdAt: NOW,
          updatedAt: NOW,
        },
        'match-1',
      );

      // Temporada finished -> bloqueada
      const hFinished = makeHarness({
        season: { status: 'finished' },
        match: confirmedWoDouble,
      });
      const rectifyFinishedUc = new RectifyMatchUseCase(
        hFinished.federationReadPort,
        hFinished.matchRepository,
        hFinished.reverseMatchFinancialsUseCase,
        hFinished.orchestrator,
        hFinished.recordAuditLogUseCase,
        hFinished.txManager,
        hFinished.clock,
        hFinished.random,
      );
      await expect(
        rectifyFinishedUc.execute({
          federationId: 'fed-1',
          matchId: 'match-1',
          actorUserId: 'owner-1',
          actorRole: FederationMemberRole.OWNER,
          actorClubId: null,
          expectedVersion: 4,
          justification: 'Tentando retificar temporada encerrada.',
          outcomeKind: 'wo_home',
          homeScore: 3,
          awayScore: 0,
        }),
      ).rejects.toBeInstanceOf(MatchSeasonReadOnlyError);

      // Temporada ativa: commissioner bloqueado; owner converte wo_double -> wo_home
      const hActive = makeHarness({ match: confirmedWoDouble });
      const rectifyUc = new RectifyMatchUseCase(
        hActive.federationReadPort,
        hActive.matchRepository,
        hActive.reverseMatchFinancialsUseCase,
        hActive.orchestrator,
        hActive.recordAuditLogUseCase,
        hActive.txManager,
        hActive.clock,
        hActive.random,
      );
      await expect(
        rectifyUc.execute({
          federationId: 'fed-1',
          matchId: 'match-1',
          actorUserId: 'comm-1',
          actorRole: FederationMemberRole.COMMISSIONER,
          actorClubId: null,
          expectedVersion: 4,
          justification: 'Comissário tentando retificar.',
          outcomeKind: 'wo_home',
          homeScore: 3,
          awayScore: 0,
        }),
      ).rejects.toBeInstanceOf(MatchRectificationForbiddenError);

      const rectified = await rectifyUc.execute({
        federationId: 'fed-1',
        matchId: 'match-1',
        actorUserId: 'owner-1',
        actorRole: FederationMemberRole.OWNER,
        actorClubId: null,
        expectedVersion: 4,
        justification:
          'Mandante comprovou espera em sala; convertendo W.O. duplo em wo_home.',
        outcomeKind: 'wo_home',
        homeScore: null,
        awayScore: null,
      });
      expect(rectified.outcomeKind).toBe('wo_home');
      expect(rectified.homeScore).toBe(3);
      expect(rectified.awayScore).toBe(0);
      expect(rectified.reversedLedgerEntriesCount).toBe(2);
      expect(hActive.spies.reverseMatchFinancialsExecute).toHaveBeenCalledTimes(
        1,
      );
      expect(hActive.spies.settleMatchFinancialsExecute).toHaveBeenCalledTimes(
        1,
      );
    });
  });

  describe('ManageCompetitionRoundsUseCase & MatchLifecycleOrchestratorService Timers', () => {
    it('CMP-CAL-02 / MAT-PRZ-01: extendRoundOnce preserva closesAt, bloqueia segunda extensão e bloqueia commissioner', async () => {
      const h = makeHarness();
      const roundUc = new ManageCompetitionRoundsUseCase(
        h.federationReadPort,
        h.roundRepository,
        h.matchRepository,
        h.orchestrator,
        h.recordAuditLogUseCase,
        h.txManager,
        h.clock,
      );

      await expect(
        roundUc.extendRoundOnce({
          federationId: 'fed-1',
          roundId: 'round-1',
          actorUserId: 'comm-1',
          actorRole: FederationMemberRole.COMMISSIONER,
          expectedVersion: 1,
          extendHours: 24,
        }),
      ).rejects.toBeInstanceOf(MatchActionForbiddenError);

      const extended = await roundUc.extendRoundOnce({
        federationId: 'fed-1',
        roundId: 'round-1',
        actorUserId: 'owner-1',
        actorRole: FederationMemberRole.OWNER,
        expectedVersion: 1,
        extendHours: 24,
      });
      expect(extended.status).toBe('extended');
      expect(extended.closesAt).toBe(h.round!.closesAt!.toISOString());
      expect(extended.extendedClosesAt).not.toBeNull();

      // Segunda extensão na mesma rodada -> bloqueada
      (h.roundRepository.lockRoundForUpdate as jest.Mock).mockResolvedValueOnce(
        h.savedRounds[0],
      );
      await expect(
        roundUc.extendRoundOnce({
          federationId: 'fed-1',
          roundId: 'round-1',
          actorUserId: 'owner-1',
          actorRole: FederationMemberRole.OWNER,
          expectedVersion: h.savedRounds[0].version,
          extendHours: 24,
        }),
      ).rejects.toBeInstanceOf(MatchRoundActionForbiddenError);
    });

    it('MAT-PRZ-01 / MAT-WO-01 (Decisões #1 e #2): processRoundTimerTransition aplica auto_wo somente em scheduled com ambos clubes ativos, protegendo pending_approval, conflict e clube congelado', async () => {
      const pastGraceRound = new MatchRound(
        {
          federationId: 'fed-1',
          seasonId: 'season-1',
          competitionId: 'comp-1',
          stageId: 'stage-1',
          roundNumber: 1,
          label: 'Rodada 1',
          status: 'grace',
          opensAt: new Date(NOW.getTime() - 72 * HOUR_MS),
          closesAt: new Date(NOW.getTime() - 24 * HOUR_MS),
          graceEndsAt: new Date(NOW.getTime() - 1 * HOUR_MS),
          version: 2,
          createdAt: NOW,
          updatedAt: NOW,
        },
        'round-1',
      );
      const activeScheduled = new Match(
        {
          federationId: 'fed-1',
          seasonId: 'season-1',
          competitionId: 'comp-1',
          stageId: 'stage-1',
          competitionRoundId: 'round-1',
          roundNumber: 1,
          homeClubId: 'club-h',
          awayClubId: 'club-a',
          status: 'scheduled',
          version: 1,
          createdAt: NOW,
          updatedAt: NOW,
        },
        'match-active',
      );
      const frozenClubScheduled = new Match(
        {
          federationId: 'fed-1',
          seasonId: 'season-1',
          competitionId: 'comp-1',
          stageId: 'stage-1',
          competitionRoundId: 'round-1',
          roundNumber: 1,
          homeClubId: 'club-h',
          awayClubId: 'club-frozen',
          status: 'scheduled',
          version: 1,
          createdAt: NOW,
          updatedAt: NOW,
        },
        'match-frozen',
      );
      const protectedPending = new Match(
        {
          federationId: 'fed-1',
          seasonId: 'season-1',
          competitionId: 'comp-1',
          stageId: 'stage-1',
          competitionRoundId: 'round-1',
          roundNumber: 1,
          homeClubId: 'club-h',
          awayClubId: 'club-a',
          status: 'pending_approval',
          version: 2,
          createdAt: NOW,
          updatedAt: NOW,
        },
        'match-pending',
      );

      const h = makeHarness({
        round: pastGraceRound,
        clubs: [
          {
            id: 'club-h',
            name: 'Milan',
            abbreviation: 'MIL',
            logoUrl: '',
            primaryColor: null,
            divisionCompetitionId: 'comp-1',
            managerId: 'm1',
            managerUserId: 'u1',
            managerName: 'H',
            managerUsername: 'h',
            isOccupied: true,
            isEconomyFrozen: false,
            averageOvr: 84,
          },
          {
            id: 'club-a',
            name: 'Inter',
            abbreviation: 'INT',
            logoUrl: '',
            primaryColor: null,
            divisionCompetitionId: 'comp-1',
            managerId: 'm2',
            managerUserId: 'u2',
            managerName: 'A',
            managerUsername: 'a',
            isOccupied: true,
            isEconomyFrozen: false,
            averageOvr: 83,
          },
          {
            id: 'club-frozen',
            name: 'Lazio Vaga',
            abbreviation: 'LAZ',
            logoUrl: '',
            primaryColor: null,
            divisionCompetitionId: 'comp-1',
            managerId: null,
            managerUserId: null,
            managerName: null,
            managerUsername: null,
            isOccupied: false,
            isEconomyFrozen: true,
            averageOvr: 80,
          },
        ],
      });
      (h.matchRepository.listByRound as jest.Mock).mockResolvedValue([
        activeScheduled,
        frozenClubScheduled,
        protectedPending,
      ]);
      (h.matchRepository.lockMatchForUpdate as jest.Mock).mockImplementation(
        (_fedId: string, id: string) =>
          Promise.resolve(
            id === 'match-active' ? activeScheduled : frozenClubScheduled,
          ),
      );
      (
        h.matchRepository.countUnconfirmedInRound as jest.Mock
      ).mockResolvedValue(2);

      const transitioned = await h.orchestrator.processRoundTimerTransition(
        'fed-1',
        'round-1',
      );
      expect(transitioned).toBe(true);
      // Apenas `match-active` vira `wo_double` (0x0); `match-frozen` e `match-pending` ficam protegidas!
      expect(h.savedMatches).toHaveLength(1);
      expect(h.savedMatches[0]?.id).toBe('match-active');
      expect(h.savedMatches[0]?.outcomeKind).toBe('wo_double');
      expect(h.savedMatches[0]?.homeScore).toBe(0);
      expect(h.savedMatches[0]?.awayScore).toBe(0);
    });

    it('MAT-PRZ-01: processMatchAutoApproval homologa automaticamente partida vencida em auto_timed e ignora em approvalMode manual', async () => {
      const dueMatch = new Match(
        {
          federationId: 'fed-1',
          seasonId: 'season-1',
          competitionId: 'comp-1',
          stageId: 'stage-1',
          competitionRoundId: 'round-1',
          roundNumber: 1,
          homeClubId: 'club-h',
          awayClubId: 'club-a',
          homeScore: 2,
          awayScore: 0,
          status: 'pending_approval',
          autoApprovalAt: new Date(NOW.getTime() - 1_000),
          version: 2,
          createdAt: NOW,
          updatedAt: NOW,
        },
        'match-1',
      );
      const primaryReport = new MatchReport(
        {
          federationId: 'fed-1',
          seasonId: 'season-1',
          matchId: 'match-1',
          submittedByUserId: 'user-h',
          submittedByClubId: 'club-h',
          reportRole: 'primary',
          method: 'manual',
          homeScore: 2,
          awayScore: 0,
          idempotencyKey: 'idem-due-1',
          submittedAt: new Date(NOW.getTime() - 25 * HOUR_MS),
          createdAt: new Date(NOW.getTime() - 25 * HOUR_MS),
        },
        'rep-1',
      );

      const h = makeHarness({ match: dueMatch, reports: [primaryReport] });
      // Simula que o admin já cobrou a folha manualmente antes -> auto-aprovação NÃO pode falhar/dar rollback!
      h.spies.billPayrollRoundExecute.mockRejectedValueOnce(
        new PayrollAlreadyBilledError(),
      );
      const ok = await h.orchestrator.processMatchAutoApproval(
        'fed-1',
        'match-1',
      );
      expect(ok).toBe(true);
      expect(h.savedMatches[0]?.status).toBe('confirmed');
      // Regra: FIN-SAL-01 — auto-aprovação passa actorUserId: null (nunca UUID sintético inexistente) e actorRole: 'system'
      expect(h.spies.billPayrollRoundExecute).toHaveBeenCalledWith(
        expect.objectContaining({
          actorUserId: null,
          actorRole: 'system',
          source: 'auto_round_close',
        }),
      );

      // Em approvalMode manual, nunca auto-homologa
      const hManual = makeHarness({
        match: dueMatch,
        reports: [primaryReport],
        season: {
          operationsConfig: {
            approvalMode: 'manual',
          },
        },
      });
      expect(
        await hManual.orchestrator.processMatchAutoApproval('fed-1', 'match-1'),
      ).toBe(false);
    });

    it('MAT-AUT-01 / MAT-RPT-01 / seguranca: regressões de review (commissioner W.O. via accept_home, registerMode winner, complemento com elenco inválido, paralelo Layer 2 preservado, storageKey path traversal)', async () => {
      // 1. Commissioner tentando burlar bloqueio de W.O. via accept_home em pedido de W.O. -> bloqueado
      const woReqReport = new MatchReport(
        {
          federationId: 'fed-1',
          seasonId: 'season-1',
          matchId: 'match-1',
          submittedByUserId: 'user-h',
          submittedByClubId: 'club-h',
          reportRole: 'primary',
          method: 'manual',
          homeScore: 3,
          awayScore: 0,
          isWalkoverRequest: true,
          walkoverWinnerSide: 'home',
          idempotencyKey: 'idem-wo-req-1',
          submittedAt: NOW,
          createdAt: NOW,
        },
        'rep-wo',
      );
      const conflictWo = new MatchConflict(
        {
          federationId: 'fed-1',
          seasonId: 'season-1',
          matchId: 'match-1',
          scope: 'layer1',
          homeReportId: 'rep-wo',
          openedByUserId: 'user-a',
          openedByClubId: 'club-a',
          reason: 'Contestação de pedido de W.O.',
          status: 'open',
          version: 1,
          openedAt: NOW,
          createdAt: NOW,
          updatedAt: NOW,
        },
        'conf-wo',
      );
      const hWo = makeHarness({
        match: new Match(
          {
            federationId: 'fed-1',
            seasonId: 'season-1',
            competitionId: 'comp-1',
            stageId: 'stage-1',
            competitionRoundId: 'round-1',
            roundNumber: 1,
            homeClubId: 'club-h',
            awayClubId: 'club-a',
            status: 'conflict',
            version: 2,
            createdAt: NOW,
            updatedAt: NOW,
          },
          'match-1',
        ),
        reports: [woReqReport],
        conflict: conflictWo,
      });
      const resolveWoUc = new ResolveMatchConflictUseCase(
        hWo.federationReadPort,
        hWo.matchRepository,
        hWo.conflictRepository,
        hWo.orchestrator,
        hWo.recordAuditLogUseCase,
        hWo.txManager,
        hWo.clock,
        hWo.random,
      );
      await expect(
        resolveWoUc.execute({
          federationId: 'fed-1',
          matchId: 'match-1',
          conflictId: 'conf-wo',
          actorUserId: 'comm-1',
          actorRole: FederationMemberRole.COMMISSIONER,
          actorClubId: null,
          expectedMatchVersion: 2,
          expectedConflictVersion: 1,
          verdict: 'accept_home',
          justification: 'Tentando validar pedido de W.O. como comissário.',
        }),
      ).rejects.toBeInstanceOf(MatchConflictVerdictForbiddenError);

      // 2. registerMode === 'winner' bloqueia derrotado de enviar súmula inicial
      const hWinner = makeHarness({
        season: {
          operationsConfig: {
            registerMode: 'winner',
            requireScoreScreenshot: false,
          },
        },
      });
      const submitWinnerUc = new SubmitMatchReportUseCase(
        hWinner.federationReadPort,
        hWinner.matchRepository,
        hWinner.conflictRepository,
        hWinner.roundRepository,
        hWinner.orchestrator,
        hWinner.recordAuditLogUseCase,
        hWinner.txManager,
        hWinner.clock,
        hWinner.random,
      );
      await expect(
        submitWinnerUc.execute({
          federationId: 'fed-1',
          matchId: 'match-1',
          actorUserId: 'user-a',
          actorRole: FederationMemberRole.MEMBER,
          actorClubId: 'club-a',
          idempotencyKey: 'idem-loser-submit',
          expectedVersion: 1,
          method: 'manual',
          homeScore: 1,
          awayScore: 0,
          events: [
            {
              clubId: 'club-h',
              playerId: 'p-h-1',
              relatedPlayerId: null,
              type: 'goal',
              goalStyle: 'normal',
              minute: 20,
            },
          ],
        }),
      ).rejects.toBeInstanceOf(MatchActionForbiddenError);

      // 3. confirm_and_complement rejeita MOTM de atleta fora dos elencos da partida
      const hComp = makeHarness({
        match: new Match(
          {
            federationId: 'fed-1',
            seasonId: 'season-1',
            competitionId: 'comp-1',
            stageId: 'stage-1',
            competitionRoundId: 'round-1',
            roundNumber: 1,
            homeClubId: 'club-h',
            awayClubId: 'club-a',
            homeScore: 1,
            awayScore: 0,
            status: 'pending_approval',
            version: 2,
            createdAt: NOW,
            updatedAt: NOW,
          },
          'match-1',
        ),
        reports: [
          new MatchReport(
            {
              federationId: 'fed-1',
              seasonId: 'season-1',
              matchId: 'match-1',
              submittedByUserId: 'user-h',
              submittedByClubId: 'club-h',
              reportRole: 'primary',
              method: 'manual',
              homeScore: 1,
              awayScore: 0,
              proposedEvents: [
                {
                  clubId: 'club-h',
                  playerId: 'p-h-1',
                  relatedPlayerId: null,
                  type: 'goal',
                  goalStyle: 'normal',
                  minute: 10,
                },
              ],
              idempotencyKey: 'idem-p-comp-1',
              submittedAt: NOW,
              createdAt: NOW,
            },
            'rep-prim-comp',
          ),
        ],
      });
      const confirmBadRosterUc = new ConfirmMatchReportUseCase(
        hComp.federationReadPort,
        hComp.matchRepository,
        hComp.roundRepository,
        hComp.orchestrator,
        hComp.recordAuditLogUseCase,
        hComp.txManager,
        hComp.clock,
        hComp.random,
      );
      await expect(
        confirmBadRosterUc.execute({
          federationId: 'fed-1',
          matchId: 'match-1',
          actorUserId: 'user-a',
          actorRole: FederationMemberRole.MEMBER,
          actorClubId: 'club-a',
          expectedVersion: 2,
          mode: 'confirm_and_complement',
          complement: {
            motmPlayerId: 'player-from-other-federation',
          },
        }),
      ).rejects.toBeInstanceOf(MatchReportValidationFailedError);

      // 4. AddConflictAttachment bloqueia path traversal / storageKey fora do prefixo proofs/{fedId}/{matchId}/
      const evSecUc = new ManageConflictEvidenceUseCase(
        hWo.federationReadPort,
        hWo.matchRepository,
        hWo.conflictRepository,
        hWo.recordAuditLogUseCase,
        hWo.txManager,
        hWo.clock,
        hWo.random,
      );
      await expect(
        evSecUc.addAttachment({
          federationId: 'fed-1',
          matchId: 'match-1',
          conflictId: 'conf-wo',
          actorUserId: 'user-a',
          actorRole: FederationMemberRole.MEMBER,
          actorClubId: 'club-a',
          storageKey: 'proofs/other-fed/other-match/secret.webp',
          mimeType: 'image/webp',
          sizeBytes: 1024,
          sha256: 'c'.repeat(64),
        }),
      ).rejects.toBeInstanceOf(MatchAttachmentInvalidError);
    });
  });
});
