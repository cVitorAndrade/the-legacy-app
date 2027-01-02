import { RecordAuditLogUseCase } from 'src/modules/audit/application/use-cases/record-audit-log/record-audit-log.use-case';
import { ProvisionSeasonClubsUseCase } from 'src/modules/club/application/use-cases/provision-season-clubs/provision-season-clubs.use-case';
import { ClubPlayerRepository } from 'src/modules/club/domain/repositories/club-player.repository';
import { ClubRepository } from 'src/modules/club/domain/repositories/club.repository';
import { ProvisionSeasonCompetitionsUseCase } from 'src/modules/competition/application/use-cases/provision-season-competitions/provision-season-competitions.use-case';
import { InitializeSeasonLeagueFixturesUseCase } from 'src/modules/competition/application/use-cases/initialize-season-league-fixtures/initialize-season-league-fixtures.use-case';
import { CompetitionRepository } from 'src/modules/competition/domain/repositories/competition.repository';
import {
  DeployIdempotencyKeyConflictError,
  InvalidDeployIdempotencyKeyError,
} from 'src/modules/federation/application/errors/deploy-idempotency.errors';
import { FederationInviteConflictError } from 'src/modules/federation/application/errors/federation-invite-conflict.error';
import { FederationSlugAlreadyExistsError } from 'src/modules/federation/application/errors/federation-slug-already-exists.error';
import { InvalidDeployManifestError } from 'src/modules/federation/application/errors/invalid-deploy-manifest.error';
import { FederationInvite } from 'src/modules/federation/domain/entities/federation-invite.entity';
import { Federation } from 'src/modules/federation/domain/entities/federation.entity';
import { DeployIdempotencyRepository } from 'src/modules/federation/domain/repositories/deploy-idempotency.repository';
import { FederationInviteRepository } from 'src/modules/federation/domain/repositories/federation-invite.repository';
import { FederationMemberRepository } from 'src/modules/federation/domain/repositories/federation-member.repository';
import { FederationRepository } from 'src/modules/federation/domain/repositories/federation.repository';
import { InitializeClubFinancialAccountsUseCase } from 'src/modules/finance/application/use-cases/initialize-club-financial-accounts/initialize-club-financial-accounts.use-case';
import { OptionFileSnapshotNotFoundError } from 'src/modules/option-file/application/errors/option-file-snapshot-not-found.error';
import { GetDefaultOptionFileCatalogUseCase } from 'src/modules/option-file/application/use-cases/get-default-option-file-catalog/get-default-option-file-catalog.use-case';
import { GetOptionFileSnapshotUseCase } from 'src/modules/option-file/application/use-cases/get-option-file-snapshot/get-option-file-snapshot.use-case';
import { OptionFileSnapshot } from 'src/modules/option-file/domain/entities/option-file-snapshot.entity';
import { ParsedOptPlayer } from 'src/modules/option-file/domain/types/opt-snapshot.types';
import { EnqueueOutboxEventUseCase } from 'src/modules/outbox/application/use-cases/enqueue-outbox-event/enqueue-outbox-event.use-case';
import { ProvisionFederationPlayersUseCase } from 'src/modules/player/application/use-cases/provision-federation-players/provision-federation-players.use-case';
import { PlayerRepository } from 'src/modules/player/domain/repositories/player.repository';
import { Pes6PlayerOverallCalculatorAdapter } from 'src/modules/player/infrastructure/adapters/pes6-player-overall-calculator.adapter';
import { CreateSeasonUseCase } from 'src/modules/season/application/use-cases/create-season/create-season.use-case';
import { UpdateSeasonConfigsUseCase } from 'src/modules/season/application/use-cases/update-season-configs/update-season-configs.use-case';
import {
  SeasonRepository,
  UpdateSeasonConfigsInput,
} from 'src/modules/season/domain/repositories/season.repository';
import { InitializeClubSquadGamePlansUseCase } from 'src/modules/squad/application/use-cases/initialize-club-squad-game-plans/initialize-club-squad-game-plans.use-case';
import { TransactionManagerService } from 'src/shared/application/database/protocols/transaction-manager.protocol';
import { FederationMemberRole } from 'src/shared/domain/enums/federation-member-role.enum';
import { DomainError } from 'src/shared/domain/errors/domain.error';
import {
  PES6_ATTRIBUTE_99_KEYS,
  Pes6Attributes99,
  Pes6Position,
} from 'src/shared/domain/pes6/pes6-player.constants';
import { Clock } from 'src/shared/domain/protocols/clock.protocol';
import { Random } from 'src/shared/domain/protocols/random.protocol';
import {
  DeployFederationRequest,
  DeployFederationUseCase,
} from './deploy-federation.use-case';

/**
 * Posições distribuídas em blocos de 11:
 * - Slot 1: GK; Slots 2..5: CB; Slots 6..9: CM; Slots 10..11: CF
 */
function positionForPlayerId(id: number): Pes6Position {
  const slot = ((id - 1) % 11) + 1;
  if (slot === 1) return 'GK';
  if (slot <= 5) return 'CB';
  if (slot <= 9) return 'CM';
  return 'CF';
}

function makeOptPlayer(
  id: number,
  attrLevel = 80,
  staleOverall = 50,
): ParsedOptPlayer {
  const attributes99 = {} as Pes6Attributes99;
  for (const key of PES6_ATTRIBUTE_99_KEYS) attributes99[key] = attrLevel;
  const pos = positionForPlayerId(id);
  return {
    optPlayerId: id,
    name: `Player ${id}`,
    shirtName: `P${id}`,
    originalClubIndex: id <= 11 ? 0 : 1,
    originalClubName: id <= 11 ? 'Arsenal' : 'Chelsea',
    nationalityCode: 45,
    nationality: 'Brazil',
    age: 25,
    heightCm: 180,
    weightKg: 75,
    preferredFoot: 'R',
    favouredSide: 'S',
    injuryTolerance: 'B',
    registeredPosition: pos,
    playablePositions: [pos],
    attributes99,
    attributes8: {
      condition: 6,
      consistency: 6,
      weakFootFrequency: 5,
      weakFootAccuracy: 5,
    },
    specialSkills: [],
    overall: staleOverall, // propositalmente desatualizado para provar recálculo canônico
  };
}

function makeSnapshot(options?: {
  clubsCount?: number;
  players?: ParsedOptPlayer[];
}): OptionFileSnapshot {
  const clubsCount = options?.clubsCount ?? 2;
  const players =
    options?.players ??
    Array.from({ length: Math.max(40, clubsCount * 15) }, (_, i) =>
      makeOptPlayer(i + 1),
    );
  const clubNames = ['Arsenal', 'Chelsea', 'Liverpool', 'Milan'];
  const clubs = Array.from({ length: clubsCount }, (_, idx) => ({
    optClubIndex: idx,
    name: clubNames[idx] ?? `Club ${idx}`,
    abbreviation: (clubNames[idx] ?? `C${idx}`).slice(0, 3).toUpperCase(),
    primaryColorHex: '#ff0000',
    secondaryColorHex: '#ffffff',
    stadiumIndex: idx + 1,
    emblemId: 115 + idx,
  }));

  return new OptionFileSnapshot(
    {
      sha256: 'a'.repeat(64),
      name: 'PES 6 Vanilla',
      fileName: 'KONAMI-WIN32PES6OPT',
      platform: 'pc_raw',
      storageKey: `${'a'.repeat(64)}.opt.bin`,
      isDefaultTemplate: true,
      isOfficialTemplate: true,
      clubs,
      players,
      squads: [
        {
          optClubIndex: 0,
          slots: [{ slotIndex: 0, optPlayerId: 1, shirtNumber: 1 }],
        },
        {
          optClubIndex: 1,
          slots: [{ slotIndex: 0, optPlayerId: 12, shirtNumber: 1 }],
        },
      ],
    },
    'snap-1',
  );
}

describe('DeployFederationUseCase (Bloco 3B-2)', () => {
  const now = new Date('2026-12-07T12:00:00.000Z');
  let idSeq = 0;

  const fedCreate = jest.fn();
  const fedFindBySlug = jest.fn();
  const memCreate = jest.fn();
  const invCreate = jest.fn();
  const invFindByCode = jest.fn();
  const idemFindByOwnerAndKey = jest.fn();
  const idemCreate = jest.fn();
  const seasonCreate = jest.fn();
  const seasonUpdateConfigs = jest.fn();
  const seriesCreateMany = jest.fn();
  const compCreateMany = jest.fn();
  const stageCreateMany = jest.fn();
  const ruleCreateMany = jest.fn();
  const clubCreateMany = jest.fn();
  const seasonClubCreateMany = jest.fn();
  const clubPlayerCreateMany = jest.fn();
  const playerCreateMany = jest.fn();
  const snapGetById = jest.fn();
  const snapGetDefault = jest.fn();
  const auditExecute = jest.fn();
  const outboxExecute = jest.fn();
  const txExecute = jest.fn(async <T>(cb: () => Promise<T>) => cb());

  const nextIntMock = jest.fn((min: number) => min);
  const randomStub: Random = {
    uuid: () => `uuid-${++idSeq}`,
    next: () => 0,
    nextInt: (min: number, max: number) => nextIntMock(min, max),
    createSeeded: jest.fn(),
  };

  const overallCalculator = new Pes6PlayerOverallCalculatorAdapter();

  const seasonRepoStub = {
    create: seasonCreate,
    updateConfigs: seasonUpdateConfigs,
    findManyByFederation: jest.fn(),
    findLatestByFederation: jest.fn(),
    findLatestByFederationIds: jest.fn(),
  } as SeasonRepository;

  const createSeasonUseCase = new CreateSeasonUseCase(seasonRepoStub);
  const updateSeasonConfigsUseCase = new UpdateSeasonConfigsUseCase(
    seasonRepoStub,
  );

  const provisionCompetitionsUseCase = new ProvisionSeasonCompetitionsUseCase(
    {
      createManySeries: seriesCreateMany,
      findSeriesByFederation: jest.fn(),
      createManyCompetitions: compCreateMany,
      createManyStages: stageCreateMany,
      createManyQualificationRules: ruleCreateMany,
      findById: jest.fn(),
      findManyBySeason: jest.fn(),
      findManyBySeasonIds: jest.fn(),
      updateCompetitionStatus: jest.fn(),
      updateStageStatus: jest.fn(),
    } as CompetitionRepository,
    randomStub,
  );

  const provisionClubsUseCase = new ProvisionSeasonClubsUseCase(
    {
      createMany: clubCreateMany,
      createManySeasonClubs: seasonClubCreateMany,
      findById: jest.fn(),
      updateEconomyState: jest.fn(),
      findManyBySeason: jest.fn(),
      findByIds: jest.fn(),
      findSeasonClubsByClubIds: jest.fn(),
      countBySeasonIds: jest.fn(),
    } as ClubRepository,
    {
      createMany: clubPlayerCreateMany,
      getRosterStatsByClubIds: jest.fn(),
      listSeasonPayrollPlayers: jest.fn(),
    } as ClubPlayerRepository,
    randomStub,
  );

  const initLeagueFixtures = jest.fn().mockResolvedValue({
    leaguesInitialized: 1,
    roundsCreated: 2,
    matchesCreated: 2,
  });

  const initFinanceAccounts = jest
    .fn()
    .mockResolvedValue({ accountsCreated: 2, openingEntriesCreated: 2 });
  const initSquadGamePlans = jest.fn().mockResolvedValue({ createdCount: 2 });

  const provisionPlayersUseCase = new ProvisionFederationPlayersUseCase(
    {
      createMany: playerCreateMany,
      findById: jest.fn(),
      findByOptPlayerIds: jest.fn(),
      findManyByFederation: jest.fn(),
      findPageByFederation: jest.fn(),
      countByFederation: jest.fn(),
      save: jest.fn(),
      updateMany: jest.fn(),
    } as PlayerRepository,
    overallCalculator,
    randomStub,
  );

  const useCase = new DeployFederationUseCase(
    {
      create: fedCreate,
      findById: jest.fn(),
      findByIdWithOwner: jest.fn(),
      findBySlug: fedFindBySlug,
      findPublicFederations: jest.fn(),
    } as FederationRepository,
    {
      create: memCreate,
      update: jest.fn(),
      findById: jest.fn(),
      findByIdWithUser: jest.fn(),
      findByUserAndFederation: jest.fn(),
      findByClubId: jest.fn(),
      findManyByUser: jest.fn(),
      findManyByFederation: jest.fn(),
      countOccupiedClubsByFederationIds: jest.fn(),
      lockFederationForWaitlist: jest.fn(),
      findMaxWaitlistPosition: jest.fn(),
      compactWaitlistPositions: jest.fn(),
    } as FederationMemberRepository,
    {
      create: invCreate,
      findById: jest.fn(),
      findByCode: invFindByCode,
      findByCodeWithDetails: jest.fn(),
      listByFederationWithDetails: jest.fn(),
      findActiveClubLockedByClubId: jest.fn(),
      listActiveClubLockedByFederation: jest.fn().mockResolvedValue([]),
      revokeActiveClubLockedByClubId: jest.fn().mockResolvedValue(0),
      revokeExpiredClubLockedByClubId: jest.fn(),
      revokeWithVersion: jest.fn(),
      incrementUsedCountAtomically: jest.fn(),
      createRedemption: jest.fn(),
      hasUserRedeemedInvite: jest.fn(),
    } as FederationInviteRepository,
    {
      findByOwnerAndKey: idemFindByOwnerAndKey,
      create: idemCreate,
    } as DeployIdempotencyRepository,
    createSeasonUseCase,
    updateSeasonConfigsUseCase,
    provisionCompetitionsUseCase,
    {
      execute: initLeagueFixtures,
    } as unknown as InitializeSeasonLeagueFixturesUseCase,
    provisionClubsUseCase,
    {
      execute: initFinanceAccounts,
    } as unknown as InitializeClubFinancialAccountsUseCase,
    {
      execute: initSquadGamePlans,
    } as unknown as InitializeClubSquadGamePlansUseCase,
    provisionPlayersUseCase,
    overallCalculator,
    { execute: snapGetById } as unknown as GetOptionFileSnapshotUseCase,
    {
      execute: snapGetDefault,
    } as unknown as GetDefaultOptionFileCatalogUseCase,
    { execute: auditExecute } as unknown as RecordAuditLogUseCase,
    { execute: outboxExecute } as unknown as EnqueueOutboxEventUseCase,
    { execute: txExecute } as TransactionManagerService,
    { now: () => now } as Clock,
    randomStub,
  );

  const makeRequest = (): DeployFederationRequest => ({
    ownerUserId: 'user-owner-1',
    ipAddress: '127.0.0.1',
    identity: {
      name: 'Liga Legacy PES 6',
      slug: 'liga-legacy-pes-6',
      seasonName: 'Temporada 01',
      patchLabel: 'PES 6 Vanilla',
      description: 'Liga oficial.',
      visibility: 'public',
      launchMode: 'open_registrations',
    },
    clubAssignment: {
      mode: 'self_pick',
      allowPreferenceList: true,
      hidePreDrawnRoster: true,
      respectDivisionsOnDraw: true,
      allowWaitlistWhenFull: true,
      allowSpectatorOrAdminWithoutClub: true,
    },
    setup: {
      optSnapshotId: 'snap-1',
      positionCounts: {
        goalkeepers: 1,
        defenders: 4,
        midfielders: 4,
        forwards: 2,
      },
      selectedClubIds: ['0', '1'],
      selectedPlayerIds: Array.from({ length: 24 }, (_, i) => String(i + 1)),
      overallRules: [],
      preAllocatedPlayers: [{ playerId: '1', allocatedClubId: '0' }],
    },
    competitions: {
      leagues: [
        {
          id: 'league-a',
          name: 'Série A',
          acronym: 'SRA',
          divisionLevel: 1,
          clubsCount: 2,
          clubIds: ['0', '1'],
          color: '#9cff93',
          leagueFormat: 'points',
          format: 'round_trip',
          alternateHomeAway: true,
          pointsWin: 3,
          pointsDraw: 1,
          pointsLoss: 0,
          tiebreakers: ['wins', 'goal_diff', 'goals_for', 'draw'],
          promotionSlots: 0,
          relegationSlots: 0,
          scheduleConfig: {
            startTrigger: 'manual',
            roundDateModel: 'fixed',
            roundDurationDays: 7,
            autoOpenNextRound: true,
          },
        },
      ],
      cups: [
        {
          id: 'cup-1',
          name: 'Copa Nacional',
          acronym: 'CPN',
          category: 'main',
          color: '#00e3fd',
          totalSlots: 2,
          cupFormat: 'knockout',
          knockoutLegs: 'two_legs',
          finalLegs: 'single_leg',
          knockoutTiebreak: 'extra_time_penalties',
          awayGoalsRule: false,
          seedingMode: 'seeded_ranking',
          thirdPlaceMatch: false,
          qualificationRules: [
            {
              sourceType: 'league_all',
              sourceCompetitionId: 'league-a',
              positionFrom: 1,
              slotsCount: 2,
              entryStage: 'initial',
            },
          ],
        },
      ],
    },
    finances: {
      budgetMode: 'single_value',
      singleBudget: 75_000_000,
      currencyPreset: 'EUR',
      currencySymbol: '€',
      seasonRolloverMode: 'accumulate',
      seasonInjection: null,
      balanceCap: null,
      divisionMovementAdjustmentEnabled: false,
      promotionBonus: 0,
      relegationPenalty: 0,
      reserveBalanceOnBid: true,
      negativeBalanceMode: 'block',
      negativeBalanceLimit: 0,
      salariesEnabled: true,
      ovrSalaryTiers: [
        {
          id: 'tier-1',
          minOverall: 90,
          maxOverall: 99,
          salaryPerRound: 250_000,
        },
        {
          id: 'tier-2',
          minOverall: 75,
          maxOverall: 89,
          salaryPerRound: 50_000,
        },
        {
          id: 'tier-3',
          minOverall: 1,
          maxOverall: 74,
          salaryPerRound: 20_000,
        },
      ],
      salaryBillingCycle: 'per_closed_round',
      loanSalaryPayer: 'receiving_club',
      salaryCapEnabled: false,
      salaryCapAmount: 0,
      salaryCapExceedAction: 'block_signings',
      salaryCapFineAmount: 0,
      salaryCapPointsDeduction: 0,
      winBonusEnabled: false,
      winBonusAmount: 0,
      drawBonusEnabled: false,
      drawBonusAmount: 0,
      goalScoredBonusEnabled: false,
      goalScoredBonusAmount: 0,
      cleanSheetBonusEnabled: false,
      cleanSheetBonusAmount: 0,
      lossPenaltyEnabled: false,
      lossPenaltyAmount: 0,
      matchBonusAppliesTo: { leagues: true, cups: false },
      matchBonusOverridesByCompetition: {
        'league-a': {
          mode: 'custom',
          winBonusEnabled: true,
          winBonusAmount: 1_000_000,
          drawBonusEnabled: false,
          drawBonusAmount: 0,
          goalScoredBonusEnabled: false,
          goalScoredBonusAmount: 0,
          cleanSheetBonusEnabled: false,
          cleanSheetBonusAmount: 0,
          lossPenaltyEnabled: false,
          lossPenaltyAmount: 0,
        },
        'orphan-comp': {
          mode: 'disabled',
          winBonusEnabled: false,
          winBonusAmount: 0,
          drawBonusEnabled: false,
          drawBonusAmount: 0,
          goalScoredBonusEnabled: false,
          goalScoredBonusAmount: 0,
          cleanSheetBonusEnabled: false,
          cleanSheetBonusAmount: 0,
          lossPenaltyEnabled: false,
          lossPenaltyAmount: 0,
        },
      },
      positionPrizesEnabled: true,
      positionPrizesByDivision: {
        'league-a': [
          { id: 'pos-1', positionFrom: 1, positionTo: 1, amount: 10_000_000 },
        ],
      },
      cupPrizesEnabled: true,
      cupPrizesByCup: {
        'cup-1': {
          enabled: true,
          championAmount: 8_000_000,
          runnerUpAmount: 4_000_000,
          semifinalistAmount: 2_000_000, // copa de 2 clubes: deve normalizar para null
        },
      },
      topScorerPrizeEnabled: false,
      topScorerPrizeAmount: 0,
      bestGoalkeeperPrizeEnabled: false,
      bestGoalkeeperPrizeAmount: 0,
      fairPlayPrizeEnabled: false,
      fairPlayPrizeAmount: 0,
      topAssisterPrizeEnabled: false,
      topAssisterPrizeAmount: 0,
      mostMotmsPrizeEnabled: false,
      mostMotmsPrizeAmount: 0,
      highestAvgRatingPrizeEnabled: false,
      highestAvgRatingPrizeAmount: 0,
      prizePayoutTiming: 'on_season_close',
      balanceVisibility: 'public',
      manualAdminAdjustmentEnabled: true,
      marketPurchaseTaxEnabled: false,
      marketPurchaseTaxPercent: 0,
      playerReleaseRefundMode: 'none',
      playerReleaseRefundPercent: 0,
      ovrReferenceValueEnabled: false,
      ovrReferenceValueTiers: [],
      fixedRoundRevenueEnabled: false,
      fixedRoundRevenueAmount: 0,
      negativeBalanceRoundFineEnabled: false,
      negativeBalanceRoundFineAmount: 0,
    },
    operations: {
      registerMode: 'any',
      autoConfirmMatchingScore: true,
      resultDetailLevel: 'full_with_cards',
      playerRatingsMode: 'off',
      technicalStatsEnabled: false,
      requireScoreScreenshot: false,
      approvalMode: 'auto_timed',
      autoApprovalHours: 24,
      conflictResolver: 'admin_or_commissioner',
      postRoundGraceHours: 6,
      expireAction: 'notify_admin',
      expireExtendHours: 24,
      earlyWarningEnabled: false,
      earlyWarningHours: 12,
      woDefaultWinnerGoals: 3,
      woFineEnabled: false,
      woFineAmount: 0,
      woSeasonLimitEnabled: false,
      woSeasonLimitCount: 3,
      cardCountScope: 'per_competition',
      yellowCardSuspensionEnabled: true,
      yellowCardsThreshold: 3,
      yellowCardResetMode: 'never',
      yellowCardResetRounds: 10,
      redCardSuspensionEnabled: true,
      redCardSuspensionMatches: 1,
      trainingEnabled: true,
      trainingProgressBy: 'closed_round',
      trainingAllowStats: true,
      trainingAllowSpecialSkills: true,
      trainingAllowPositions: true,
      trainingDurationMultiplier: '1',
      trainingClubSlotLimit: 6,
      maxAttributeCap: 99,
      auctionOpenerRole: 'members_with_approval',
      directProposalsEnabled: true,
      directProposalApprovalMode: 'admin_after_accept',
      directProposalResponseHours: 24,
      allowCounterProposals: true,
      allowPlayerSwaps: true,
      minTransferPriceMode: 'none',
      minTransferPriceFixedAmount: 0,
      minTransferPriceOvrPercent: 50,
      windowRegime: 'fixed_windows',
      transferWindows: [
        {
          id: 'win-1',
          name: 'Janela Principal',
          openType: 'competition_round',
          openCompetitionId: 'league-a',
          openRound: 1,
          closeType: 'date',
          closeDateTime: '2026-12-20T23:59:00Z',
        },
      ],
      windowTransferLimitsEnabled: true,
      maxIncomingPerWindow: 5,
      maxOutgoingPerWindow: 5,
      auctionDefaultDurationHours: 24,
      auctionMinIncrementMode: 'fixed_amount',
      auctionMinIncrementFixedAmount: 500_000,
      auctionMinIncrementPercent: 5,
      auctionHiddenReserveEnabled: false,
      auctionAntiSnipingEnabled: true,
      auctionAntiSnipingWindowMinutes: 5,
      auctionAntiSnipingExtensionMinutes: 5,
      loansEnabled: true,
      loanMaxDurationRounds: 10,
      loanOriginCanRecall: false,
    },
    draft: {
      engineVersion: '1.0.0',
      configVersion: 1,
      draftMode: 'balanced_auto',
      executionTiming: 'pre_deploy',
      seed: 'SEED-2026',
      isDrawLocked: false, // deve ser travado automaticamente para true no pre_deploy (A11 Decisão #5a)
      allowPostDeployReroll: true,
      maxPostDeployRerolls: 2,
      balanceOvrEnabled: true,
      maxOvrSpreadTenths: 15,
      clubOrderMode: 'manual',
      divisionPriority: 'lower_first',
      manualClubOrder: ['1', '0'],
      surplusPolicy: 'free_agents',
      pickTimerSeconds: 120,
      timeoutPolicy: 'auto_pick_best_fit',
      rosterSnapshot: {
        clubs: [
          {
            clubId: '0',
            playerIds: Array.from({ length: 11 }, (_, i) => String(i + 1)),
          },
          {
            clubId: '1',
            playerIds: Array.from({ length: 11 }, (_, i) => String(i + 12)),
          },
        ],
      },
    },
    manifestFingerprint: 'CLIENT-FORGED-HASH',
  });

  beforeEach(() => {
    jest.clearAllMocks();
    idSeq = 0;
    nextIntMock.mockImplementation((min: number) => min);
    invCreate.mockResolvedValue(undefined);
    invFindByCode.mockResolvedValue(null);
    idemFindByOwnerAndKey.mockResolvedValue(null);
  });

  it('FED-CAD-01 / A11-05 / A11-06 / A11-08 / T02-08 / T04-02 / T05-08 / SQD-TAC-01: provisiona atomicamente traduzindo 100% para UUIDs, calculando SHA-256 server-side, normalizando clubAssignment, derivando formatLabel/scheduleCadence e travando pre_deploy', async () => {
    fedFindBySlug.mockResolvedValueOnce(null);
    snapGetById.mockResolvedValueOnce(makeSnapshot());

    const receipt = await useCase.execute(makeRequest());

    expect(receipt).toMatchObject({
      federationName: 'Liga Legacy PES 6',
      slug: 'liga-legacy-pes-6',
      seasonName: 'Temporada 01',
      clubsCount: 2,
      playersPoolCount: 24,
      leaguesCount: 1,
      cupsCount: 1,
      inviteCode: 'LGCY-AAAA-AAAA',
      isDrawLocked: true, // trava automática no pre_deploy
      deployedAtIso: now.toISOString(),
    });
    // SHA-256 server-side (64 hex chars), nunca o hash forjado pelo cliente
    expect(receipt.manifestHash).toMatch(/^[0-9a-f]{64}$/);
    expect(receipt.manifestHash).not.toBe('CLIENT-FORGED-HASH');

    expect(txExecute).toHaveBeenCalledTimes(1);
    const createdFed = (fedCreate.mock.calls[0] as [Federation])[0];
    expect(createdFed.formatLabel).toBe('Master Liga + 1 Copa');
    expect(createdFed.scheduleCadence).toBe('Semanal (7d)');
    expect(createdFed.manifestFingerprint).toBe(receipt.manifestHash);
    expect(createdFed.clubAssignmentPolicy).toEqual({
      mode: 'self_pick',
      allowPreferenceList: false,
      hidePreDrawnRoster: true,
      respectDivisionsOnDraw: false,
      allowWaitlistWhenFull: true,
      allowSpectatorOrAdminWithoutClub: true,
    });

    // Verifica que Season recebeu JSONBs 100% traduzidos para UUIDs reais na mesma transação
    expect(seasonUpdateConfigs).toHaveBeenCalledTimes(1);
    const updatedConfigs = (
      seasonUpdateConfigs.mock.calls[0] as [UpdateSeasonConfigsInput]
    )[0];
    expect(updatedConfigs.federationId).toBe(receipt.federationId);
    expect(updatedConfigs.manifestFingerprint).toBe(receipt.manifestHash);

    const compsArg = (
      compCreateMany.mock.calls[0] as [Array<{ id: string; kind: string }>]
    )[0];
    const leagueUuid = compsArg.find((c) => c.kind === 'league')!.id;
    const cupUuid = compsArg.find((c) => c.kind === 'cup')!.id;
    const clubsArg = (
      clubCreateMany.mock.calls[0] as [
        Array<{ id: string; optClubIndex: number }>,
      ]
    )[0];
    const club0Uuid = clubsArg.find((c) => c.optClubIndex === 0)!.id;
    const club1Uuid = clubsArg.find((c) => c.optClubIndex === 1)!.id;
    const playersArg = (
      playerCreateMany.mock.calls[0] as [
        Array<{ id: string; optPlayerId: number; overall: number }>,
      ]
    )[0];
    const player1Uuid = playersArg.find((p) => p.optPlayerId === 1)!.id;

    // setupConfig traduzido para UUIDs reais + metadados OPT explícitos (T05-08)
    expect(updatedConfigs.setupConfig['preAllocatedPlayers']).toEqual([
      {
        playerId: player1Uuid,
        allocatedClubId: club0Uuid,
        optPlayerId: 1,
        optClubIndex: 0,
      },
    ]);
    expect(updatedConfigs.setupConfig['selectedClubIds']).toEqual([
      club0Uuid,
      club1Uuid,
    ]);

    // financesConfig traduzido e chaves órfãs podadas (A08-01, T04-02)
    expect(
      Object.keys(
        updatedConfigs.financesConfig[
          'matchBonusOverridesByCompetition'
        ] as Record<string, unknown>,
      ),
    ).toEqual([leagueUuid]);
    expect(
      Object.keys(
        updatedConfigs.financesConfig['positionPrizesByDivision'] as Record<
          string,
          unknown
        >,
      ),
    ).toEqual([leagueUuid]);
    expect(updatedConfigs.financesConfig['cupPrizesByCup']).toEqual({
      [cupUuid]: {
        enabled: true,
        championAmount: 8_000_000,
        runnerUpAmount: 4_000_000,
        semifinalistAmount: null,
      },
    });

    // operationsConfig.transferWindows traduzido para UUID + UTC ISO-8601 Z (A10-02)
    expect(updatedConfigs.operationsConfig['transferWindows']).toEqual([
      expect.objectContaining({
        id: 'win-1',
        openCompetitionId: leagueUuid,
        openDateTime: null,
        closeDateTime: '2026-12-20T23:59:00.000Z',
        closeCompetitionId: null,
      }),
    ]);

    // draftConfig.manualClubOrder traduzido para UUIDs reais e isDrawLocked = true (sem rosterSnapshot no manifesto)
    expect(updatedConfigs.draftConfig['manualClubOrder']).toEqual([
      club1Uuid,
      club0Uuid,
    ]);
    expect(updatedConfigs.draftConfig['isDrawLocked']).toBe(true);
    expect(
      (updatedConfigs.manifestSnapshot?.['draft'] as Record<string, unknown>)?.[
        'rosterSnapshot'
      ],
    ).toBeUndefined();

    // OVR recalculado + salários coerentes + SquadGamePlan inicializado em pre_deploy
    expect(playersArg[0].overall).toBeGreaterThanOrEqual(79);
    const clubPlayersArg = (
      clubPlayerCreateMany.mock.calls[0] as [Array<{ salary: bigint }>]
    )[0];
    expect(clubPlayersArg.every((cp) => cp.salary >= 45_000n)).toBe(true);
    expect(initLeagueFixtures).toHaveBeenCalledTimes(1);
    expect(initLeagueFixtures).toHaveBeenCalledWith({
      federationId: receipt.federationId,
      seasonId: receipt.seasonId,
      clubs: [
        { clubId: club0Uuid, divisionCompetitionId: leagueUuid },
        { clubId: club1Uuid, divisionCompetitionId: leagueUuid },
      ],
      createdAt: now,
    });
    expect(initSquadGamePlans).toHaveBeenCalledTimes(1);
    expect(auditExecute).toHaveBeenCalledTimes(1);
    const auditCall = (
      auditExecute.mock.calls[0] as [
        { action: string; after: { manifestFingerprint: string } },
      ]
    )[0];
    expect(auditCall.action).toBe('FEDERATION_DEPLOYED');
    expect(auditCall.after.manifestFingerprint).toBe(receipt.manifestHash);
  });

  it('FED-CAD-01 / A11-01 / A11-16: bloqueia active_season com draft pós-deploy, modo interativo ou club_draw, bloqueia pre_deploy sem rosterSnapshot e rosterSnapshot fora de pre_deploy', async () => {
    fedFindBySlug.mockResolvedValue(null);

    // active_season + balanced_auto post_deploy
    const activePostDeploy = makeRequest();
    activePostDeploy.identity.launchMode = 'active_season';
    activePostDeploy.draft.executionTiming = 'post_deploy';
    activePostDeploy.draft.rosterSnapshot = null;
    await expect(useCase.execute(activePostDeploy)).rejects.toBeInstanceOf(
      InvalidDeployManifestError,
    );

    // active_season + club_draw (mesmo com pre_deploy)
    const activeClubDraw = makeRequest();
    activeClubDraw.identity.launchMode = 'active_season';
    activeClubDraw.clubAssignment.mode = 'club_draw';
    await expect(useCase.execute(activeClubDraw)).rejects.toBeInstanceOf(
      InvalidDeployManifestError,
    );

    // modo interativo com executionTiming = pre_deploy
    const interactivePreDeploy = makeRequest();
    interactivePreDeploy.draft.draftMode = 'snake';
    interactivePreDeploy.draft.executionTiming = 'pre_deploy';
    await expect(useCase.execute(interactivePreDeploy)).rejects.toBeInstanceOf(
      InvalidDeployManifestError,
    );

    // balanced_auto + pre_deploy sem rosterSnapshot
    const preDeployNoSnapshot = makeRequest();
    preDeployNoSnapshot.draft.rosterSnapshot = null;
    await expect(useCase.execute(preDeployNoSnapshot)).rejects.toBeInstanceOf(
      InvalidDeployManifestError,
    );

    // post_deploy com rosterSnapshot não-nulo
    const postDeployWithSnapshot = makeRequest();
    postDeployWithSnapshot.draft.executionTiming = 'post_deploy';
    await expect(
      useCase.execute(postDeployWithSnapshot),
    ).rejects.toBeInstanceOf(InvalidDeployManifestError);

    expect(txExecute).not.toHaveBeenCalled();

    // Caminho feliz: active_season com balanced_auto + pre_deploy + admin_assign
    snapGetById.mockResolvedValueOnce(makeSnapshot());
    const validActive = makeRequest();
    validActive.identity.launchMode = 'active_season';
    validActive.clubAssignment.mode = 'admin_assign';
    const receipt = await useCase.execute(validActive);
    expect(receipt.launchMode).toBe('active_season');
    expect(receipt.isDrawLocked).toBe(true);
  });

  it('OPT-ISO-01 / A11-12: propaga ownerUserId contra IDOR no Option File e usa template padrão quando optSnapshotId é null', async () => {
    fedFindBySlug.mockResolvedValue(null);

    // Snapshot privado de outro usuário -> GetOptionFileSnapshotUseCase lança OptionFileSnapshotNotFoundError
    snapGetById.mockRejectedValueOnce(
      new OptionFileSnapshotNotFoundError('snap-private-other-user'),
    );
    const idorReq = makeRequest();
    idorReq.setup.optSnapshotId = 'snap-private-other-user';
    await expect(useCase.execute(idorReq)).rejects.toBeInstanceOf(
      InvalidDeployManifestError,
    );
    expect(snapGetById).toHaveBeenCalledWith(
      'snap-private-other-user',
      'user-owner-1',
    );
    expect(txExecute).not.toHaveBeenCalled();

    // optSnapshotId em branco -> rejeitado
    const blankSnap = makeRequest();
    blankSnap.setup.optSnapshotId = '   ';
    await expect(useCase.execute(blankSnap)).rejects.toBeInstanceOf(
      InvalidDeployManifestError,
    );

    // Fallback para template padrão quando optSnapshotId é null
    snapGetDefault.mockResolvedValueOnce(makeSnapshot());
    const defaultReq = makeRequest();
    defaultReq.setup.optSnapshotId = null;
    const receipt = await useCase.execute(defaultReq);
    expect(receipt.clubsCount).toBe(2);
    expect(snapGetDefault).toHaveBeenCalledTimes(1);
  });

  it('DRF-OVR-01 / DRF-VIA-02 / SQD-OVR-01 / A04-04 / A04-07 / A11-02 / T01-06 / T01-11: revalida overallRules pelo OVR canônico recalculado (não 50 obsoleto), rejeita sobreposição, pré-alocação duplicada e inviabilidade 2D em post_deploy', async () => {
    fedFindBySlug.mockResolvedValue(null);

    // 1) Faixas de Overall sobrepostas (DRF-OVR-01, A04-07)
    const overlapReq = makeRequest();
    overlapReq.setup.overallRules = [
      { id: 'r1', range: { min: 75, max: 85 }, quantity: 2 },
      { id: 'r2', range: { min: 80, max: 90 }, quantity: 2 },
    ];
    await expect(useCase.execute(overlapReq)).rejects.toBeInstanceOf(
      InvalidDeployManifestError,
    );

    // 2) rule.id duplicado
    const dupRuleReq = makeRequest();
    dupRuleReq.setup.overallRules = [
      { id: 'same-id', range: { min: 70, max: 79 }, quantity: 1 },
      { id: 'same-id', range: { min: 80, max: 99 }, quantity: 1 },
    ];
    await expect(useCase.execute(dupRuleReq)).rejects.toBeInstanceOf(
      InvalidDeployManifestError,
    );

    // 3) Pré-alocação duplicada no mesmo clube (T01-06 — zero retorno silencioso)
    snapGetById.mockResolvedValueOnce(makeSnapshot());
    const dupPreAlloc = makeRequest();
    dupPreAlloc.setup.preAllocatedPlayers = [
      { playerId: '1', allocatedClubId: '0' },
      { playerId: '1', allocatedClubId: '0' },
    ];
    await expect(useCase.execute(dupPreAlloc)).rejects.toBeInstanceOf(
      InvalidDeployManifestError,
    );

    // 4) Bug A11-02 corrigido: jogadores do fixture têm atributos 80 (OVR canônico >= 79) e overall obsoleto = 50 -> faixa 45..60 DEVE FALHAR!
    snapGetById.mockResolvedValueOnce(makeSnapshot());
    const staleOvrRuleReq = makeRequest();
    staleOvrRuleReq.setup.overallRules = [
      { id: 'ovr-low', range: { min: 45, max: 60 }, quantity: 2 },
    ];
    await expect(useCase.execute(staleOvrRuleReq)).rejects.toBeInstanceOf(
      InvalidDeployManifestError,
    );

    // 5) DRF-VIA-02 em post_deploy: 2 clubes, 1 GK por clube; só existem 2 jogadores 90+ na pool e AMBOS são GK -> exigir quantity=2 de 90..99 é 2D inviável!
    const players2dInfeasible = Array.from({ length: 24 }, (_, idx) => {
      const id = idx + 1;
      const isGk = positionForPlayerId(id) === 'GK';
      return makeOptPlayer(id, isGk ? 95 : 75, 50);
    });
    snapGetById.mockResolvedValueOnce(
      makeSnapshot({ players: players2dInfeasible }),
    );
    const infeasiblePostDeploy = makeRequest();
    infeasiblePostDeploy.draft.executionTiming = 'post_deploy';
    infeasiblePostDeploy.draft.rosterSnapshot = null;
    infeasiblePostDeploy.setup.preAllocatedPlayers = [];
    infeasiblePostDeploy.setup.overallRules = [
      { id: 'elite', range: { min: 90, max: 99 }, quantity: 2 },
    ];
    await expect(useCase.execute(infeasiblePostDeploy)).rejects.toBeInstanceOf(
      InvalidDeployManifestError,
    );

    // 6) rosterSnapshot omitindo pré-alocação no clube esperado
    snapGetById.mockResolvedValueOnce(makeSnapshot());
    const swappedPreAllocRoster = makeRequest();
    swappedPreAllocRoster.setup.preAllocatedPlayers = [
      { playerId: '1', allocatedClubId: '1' }, // mas no rosterSnapshot player 1 está no club 0
    ];
    await expect(useCase.execute(swappedPreAllocRoster)).rejects.toBeInstanceOf(
      InvalidDeployManifestError,
    );

    expect(txExecute).not.toHaveBeenCalled();

    // 7) Caminho feliz: overallRules 75..85 satisfeita pelo OVR canônico recalculado (>= 79)
    snapGetById.mockResolvedValueOnce(makeSnapshot());
    const validCanonicalRule = makeRequest();
    validCanonicalRule.setup.overallRules = [
      { id: 'ovr-canon', range: { min: 75, max: 89 }, quantity: 2 },
    ];
    const receipt = await useCase.execute(validCanonicalRule);
    expect(receipt.clubsCount).toBe(2);
  });

  it('DRF-FIN-01 / FIN-VAL-01 / A08-04 / A11-02: bloqueia Leilão de Abertura financeiramente inviável clube a clube (fixed e ovr_reference_pct) e aceita configuração viável', async () => {
    fedFindBySlug.mockResolvedValue(null);

    // Modo fixed: 11 vagas restantes * 10M = 110M exigidos, mas club 1 só tem 50M
    snapGetById.mockResolvedValueOnce(makeSnapshot());
    const infeasibleFixedAuction = makeRequest();
    infeasibleFixedAuction.draft.draftMode = 'opening_auction';
    infeasibleFixedAuction.draft.executionTiming = 'post_deploy';
    infeasibleFixedAuction.draft.rosterSnapshot = null;
    infeasibleFixedAuction.draft.openingBidMode = 'fixed';
    infeasibleFixedAuction.draft.fixedOpeningBid = 10_000_000;
    infeasibleFixedAuction.draft.minBidIncrement = 500_000;
    infeasibleFixedAuction.draft.auctionLotTimerSeconds = 45;
    infeasibleFixedAuction.finances.budgetMode = 'by_club';
    infeasibleFixedAuction.finances.singleBudget = undefined;
    infeasibleFixedAuction.finances.clubBudgets = {
      '0': 120_000_000,
      '1': 50_000_000,
    };

    let auctionErr: unknown;
    try {
      await useCase.execute(infeasibleFixedAuction);
    } catch (error) {
      auctionErr = error;
    }
    expect(auctionErr).toBeInstanceOf(InvalidDeployManifestError);
    const typedAuctionErr = auctionErr as InvalidDeployManifestError;
    expect(typedAuctionErr.details?.['blockingReason']).toBe(
      'INSUFFICIENT_CLUB_BUDGET',
    );
    expect(typedAuctionErr.details?.['clubDeficits']).toEqual([
      expect.objectContaining({
        clubId: '1',
        initialBudget: 50_000_000,
        minRequiredBudget: 110_000_000,
        deficit: 60_000_000,
      }),
    ]);

    // Modo ovr_reference_pct sem tabela OVR ativa -> bloqueado (FIN-VAL-01)
    const missingOvrTable = makeRequest();
    missingOvrTable.draft.draftMode = 'opening_auction';
    missingOvrTable.draft.executionTiming = 'post_deploy';
    missingOvrTable.draft.rosterSnapshot = null;
    missingOvrTable.draft.openingBidMode = 'ovr_reference_pct';
    missingOvrTable.draft.openingBidOvrPercent = 50;
    missingOvrTable.finances.ovrReferenceValueEnabled = false;
    await expect(useCase.execute(missingOvrTable)).rejects.toBeInstanceOf(
      InvalidDeployManifestError,
    );

    expect(txExecute).not.toHaveBeenCalled();

    // Caminho feliz: opening_auction com ovr_reference_pct viável (11 vagas * 5M = 55M <= 75M)
    snapGetById.mockResolvedValueOnce(makeSnapshot());
    const validOvrAuction = makeRequest();
    validOvrAuction.draft.draftMode = 'opening_auction';
    validOvrAuction.draft.executionTiming = 'post_deploy';
    validOvrAuction.draft.rosterSnapshot = null;
    validOvrAuction.draft.openingBidMode = 'ovr_reference_pct';
    validOvrAuction.draft.openingBidOvrPercent = 50;
    validOvrAuction.draft.minBidIncrement = 500_000;
    validOvrAuction.draft.auctionLotTimerSeconds = 45;
    validOvrAuction.finances.ovrReferenceValueEnabled = true;
    validOvrAuction.finances.ovrReferenceValueTiers = [
      {
        id: 'ref-1',
        minOverall: 1,
        maxOverall: 99,
        referenceValue: 10_000_000,
      },
    ];

    const receipt = await useCase.execute(validOvrAuction);
    expect(receipt.draftMode).toBe('opening_auction');
    const updatedConfigs = (
      seasonUpdateConfigs.mock.calls[0] as [UpdateSeasonConfigsInput]
    )[0];
    expect(updatedConfigs.draftConfig['openingBidByOvrReference']).toBe(true);
    expect(updatedConfigs.draftConfig['openingBidMode']).toBe(
      'ovr_reference_pct',
    );
  });

  it('CMP-DIV-01 / T02-04 / A08-01 / A11-05: usa division.clubIds explícito em múltiplas divisões e rejeita orçamento ausente sem fallback 100M', async () => {
    fedFindBySlug.mockResolvedValue(null);

    // 4 clubes: Série A tem ['2', '0'], Série B tem ['3', '1'] (ordem diferente de selectedClubIds!)
    const makeMultiDivReq = (): DeployFederationRequest => {
      const req = makeRequest();
      req.setup.selectedClubIds = ['0', '1', '2', '3'];
      req.setup.selectedPlayerIds = Array.from({ length: 48 }, (_, i) =>
        String(i + 1),
      );
      req.setup.preAllocatedPlayers = [];
      req.draft.executionTiming = 'post_deploy';
      req.draft.rosterSnapshot = null;
      req.draft.manualClubOrder = [];
      req.competitions.leagues = [
        {
          ...req.competitions.leagues[0],
          id: 'div-a',
          name: 'Série A',
          acronym: 'SRA',
          divisionLevel: 1,
          clubsCount: 2,
          clubIds: ['2', '0'],
          relegationSlots: 1,
          relegationDestinationId: 'div-b',
        },
        {
          ...req.competitions.leagues[0],
          id: 'div-b',
          name: 'Série B',
          acronym: 'SRB',
          divisionLevel: 2,
          clubsCount: 2,
          clubIds: ['3', '1'],
          promotionSlots: 1,
          promotionDestinationId: 'div-a',
          relegationSlots: 0,
        },
      ];
      req.competitions.cups = [];
      req.operations.windowRegime = 'always_open';
      req.operations.transferWindows = [];
      req.finances.budgetMode = 'by_division';
      req.finances.singleBudget = undefined;
      req.finances.divisionBudgets = {
        'div-a': 90_000_000,
        'div-b': 40_000_000,
      };
      req.finances.matchBonusOverridesByCompetition = undefined;
      req.finances.positionPrizesByDivision = undefined;
      req.finances.cupPrizesByCup = undefined;
      return req;
    };

    // Orçamento ausente para div-b -> erro explícito (NUNCA fallback 100M!)
    const missingDivBudget = makeMultiDivReq();
    delete missingDivBudget.finances.divisionBudgets!['div-b'];
    await expect(useCase.execute(missingDivBudget)).rejects.toBeInstanceOf(
      InvalidDeployManifestError,
    );

    // Orçamento ausente em by_club -> erro explícito (NUNCA fallback 100M!)
    const missingClubBudget = makeMultiDivReq();
    missingClubBudget.finances.budgetMode = 'by_club';
    missingClubBudget.finances.clubBudgets = {
      '0': 50_000_000,
      '1': 50_000_000,
      '2': 50_000_000,
    }; // falta '3'
    await expect(useCase.execute(missingClubBudget)).rejects.toBeInstanceOf(
      InvalidDeployManifestError,
    );

    // Partição inválida de division.clubIds (clube duplicado entre divisões)
    const badPartition = makeMultiDivReq();
    badPartition.competitions.leagues[1].clubIds = ['0', '1'];
    await expect(useCase.execute(badPartition)).rejects.toBeInstanceOf(
      InvalidDeployManifestError,
    );

    expect(txExecute).not.toHaveBeenCalled();

    // Caminho feliz: clubes 0 e 2 recebem divisão A + 90M; clubes 1 e 3 recebem divisão B + 40M
    snapGetById.mockResolvedValueOnce(makeSnapshot({ clubsCount: 4 }));
    await useCase.execute(makeMultiDivReq());

    const compsArg = (
      compCreateMany.mock.calls[0] as [
        Array<{ id: string; divisionLevel: number }>,
      ]
    )[0];
    const divAUuid = compsArg.find((c) => c.divisionLevel === 1)!.id;
    const divBUuid = compsArg.find((c) => c.divisionLevel === 2)!.id;
    const clubsArg = (
      clubCreateMany.mock.calls[0] as [
        Array<{ id: string; optClubIndex: number }>,
      ]
    )[0];
    const seasonClubsArg = (
      seasonClubCreateMany.mock.calls[0] as [
        Array<{
          clubId: string;
          divisionCompetitionId: string;
          initialBudget: bigint;
        }>,
      ]
    )[0];

    const byOptIndex = new Map(
      clubsArg.map((c) => [
        c.optClubIndex,
        seasonClubsArg.find((sc) => sc.clubId === c.id)!,
      ]),
    );
    expect(byOptIndex.get(0)).toMatchObject({
      divisionCompetitionId: divAUuid,
      initialBudget: 90_000_000n,
    });
    expect(byOptIndex.get(2)).toMatchObject({
      divisionCompetitionId: divAUuid,
      initialBudget: 90_000_000n,
    });
    expect(byOptIndex.get(1)).toMatchObject({
      divisionCompetitionId: divBUuid,
      initialBudget: 40_000_000n,
    });
    expect(byOptIndex.get(3)).toMatchObject({
      divisionCompetitionId: divBUuid,
      initialBudget: 40_000_000n,
    });
  });

  it('SQD-TAC-01 / T01-02: em post_deploy NÃO inicializa SquadGamePlan mesmo quando clube possui >= 11 pré-alocações', async () => {
    fedFindBySlug.mockResolvedValueOnce(null);
    snapGetById.mockResolvedValueOnce(makeSnapshot());

    const req = makeRequest();
    req.draft.executionTiming = 'post_deploy';
    req.draft.rosterSnapshot = null;
    // Pré-aloca 11 atletas inteiros para o clube 0 em post_deploy
    req.setup.preAllocatedPlayers = Array.from({ length: 11 }, (_, idx) => ({
      playerId: String(idx + 1),
      allocatedClubId: '0',
    }));

    await useCase.execute(req);

    expect(clubPlayerCreateMany).toHaveBeenCalledTimes(1);
    const clubPlayersArg = (
      clubPlayerCreateMany.mock.calls[0] as [unknown[]]
    )[0];
    expect(clubPlayersArg).toHaveLength(11);
    // Crítico T01-02: nunca congelar SquadGamePlan prematuramente em post_deploy
    expect(initSquadGamePlans).not.toHaveBeenCalled();
  });

  it('FIN-SAL-01 / FIN-PRZ-01 / MKT-TRF-02 / A08-01 / A09-02 / A10-02 / A11-08: valida cobertura salarial 1..99, salariesEnabled coerente, prêmios individuais e janelas de transferência', async () => {
    fedFindBySlug.mockResolvedValue(null);

    // Faixa salarial com buraco (não cobre 1..59)
    const gapSalary = makeRequest();
    gapSalary.finances.ovrSalaryTiers = [
      { id: 't1', minOverall: 60, maxOverall: 99, salaryPerRound: 50_000 },
    ];
    await expect(useCase.execute(gapSalary)).rejects.toBeInstanceOf(
      InvalidDeployManifestError,
    );

    // Prêmio Maior Nota Média sem playerRatingsMode = required
    const badRatingPrize = makeRequest();
    badRatingPrize.finances.highestAvgRatingPrizeEnabled = true;
    badRatingPrize.finances.highestAvgRatingPrizeAmount = 2_000_000;
    badRatingPrize.operations.playerRatingsMode = 'optional';
    await expect(useCase.execute(badRatingPrize)).rejects.toBeInstanceOf(
      InvalidDeployManifestError,
    );

    // Janela referenciando copa knockout direta (sem fase por rodadas)
    const badWindowCup = makeRequest();
    badWindowCup.operations.transferWindows = [
      {
        id: 'w-ko',
        name: 'Janela Copa KO',
        openType: 'competition_round',
        openCompetitionId: 'cup-1',
        openRound: 1,
        closeType: 'date',
        closeDateTime: '2026-12-20T00:00:00Z',
      },
    ];
    await expect(useCase.execute(badWindowCup)).rejects.toBeInstanceOf(
      InvalidDeployManifestError,
    );

    expect(txExecute).not.toHaveBeenCalled();

    // A11-08: salariesEnabled = false -> economyModel = 'Ledger Isolado' E salary = 0n para todos os ClubPlayers
    snapGetById.mockResolvedValueOnce(makeSnapshot());
    const noSalaries = makeRequest();
    noSalaries.finances.salariesEnabled = false;
    noSalaries.finances.ovrSalaryTiers = [];
    await useCase.execute(noSalaries);

    const createdFed = (fedCreate.mock.calls[0] as [Federation])[0];
    expect(createdFed.economyModel).toBe('Ledger Isolado');
    const clubPlayersArg = (
      clubPlayerCreateMany.mock.calls[0] as [Array<{ salary: bigint }>]
    )[0];
    expect(clubPlayersArg.every((cp) => cp.salary === 0n)).toBe(true);
  });

  it('A11-06: suporta Idempotency-Key (replay seguro, conflito 409 em payload divergente, validação 4..160 chars e corrida concorrente)', async () => {
    // 1) Chave inválida (< 4 chars ou com quebra de linha)
    const shortKeyReq = makeRequest();
    shortKeyReq.idempotencyKey = 'abc';
    await expect(useCase.execute(shortKeyReq)).rejects.toBeInstanceOf(
      InvalidDeployIdempotencyKeyError,
    );

    const newlineKeyReq = makeRequest();
    newlineKeyReq.idempotencyKey = 'valid-key\ninjected';
    await expect(useCase.execute(newlineKeyReq)).rejects.toBeInstanceOf(
      InvalidDeployIdempotencyKeyError,
    );

    // 2) Primeira execução grava registro idempotente na mesma transação
    fedFindBySlug.mockResolvedValueOnce(null);
    snapGetById.mockResolvedValueOnce(makeSnapshot());
    const firstReq = makeRequest();
    firstReq.idempotencyKey = 'deploy-idem-key-001';
    const firstReceipt = await useCase.execute(firstReq);

    expect(idemCreate).toHaveBeenCalledTimes(1);
    const savedRecord = (
      idemCreate.mock.calls[0] as [
        {
          ownerUserId: string;
          idempotencyKey: string;
          federationId: string;
          requestPayloadHash: string;
          responseJson: Record<string, unknown>;
        },
      ]
    )[0];
    expect(savedRecord.requestPayloadHash).toMatch(/^[0-9a-f]{64}$/);
    expect(savedRecord.federationId).toBe(firstReceipt.federationId);

    // 3) Replay com mesma chave e mesmo payload -> devolve o mesmo recibo sem abrir nova tx
    idemFindByOwnerAndKey.mockResolvedValueOnce(savedRecord);
    const replayReceipt = await useCase.execute(firstReq);
    expect(replayReceipt).toEqual(firstReceipt);
    expect(txExecute).toHaveBeenCalledTimes(1);

    // 4) Reuso da mesma chave com payload diferente -> 409 IDEMPOTENCY_KEY_CONFLICT
    idemFindByOwnerAndKey.mockResolvedValueOnce(savedRecord);
    const mutatedReq = makeRequest();
    mutatedReq.idempotencyKey = 'deploy-idem-key-001';
    mutatedReq.identity.name = 'Outra Federação';
    await expect(useCase.execute(mutatedReq)).rejects.toBeInstanceOf(
      DeployIdempotencyKeyConflictError,
    );

    // 5) Corrida concorrente: find inicial retorna null, mas tx falha com conflito -> re-lê registro e devolve recibo original
    idemFindByOwnerAndKey
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(savedRecord);
    fedFindBySlug.mockResolvedValueOnce(null);
    snapGetById.mockResolvedValueOnce(makeSnapshot());
    fedCreate.mockRejectedValueOnce(
      new FederationSlugAlreadyExistsError('liga-legacy-pes-6'),
    );

    const racedReceipt = await useCase.execute(firstReq);
    expect(racedReceipt).toEqual(firstReceipt);
  });

  it('A11-06: faz retry limpo em colisão P2002 de inviteCode (pré-checagem e corrida concorrente) e propaga conflito ao esgotar tentativas', async () => {
    fedFindBySlug.mockResolvedValue(null);

    // Pré-checagem pula primeiro código ocupado e escolhe segundo livre
    const existingInviteStub = new FederationInvite({
      federationId: 'other-fed',
      createdByUserId: 'other-user',
      kind: 'general',
      code: 'LGCY-AAAA-AAAA',
      label: 'Ocupado',
      targetRole: FederationMemberRole.MEMBER,
    });
    invFindByCode
      .mockResolvedValueOnce(existingInviteStub)
      .mockResolvedValueOnce(null);
    let callCount = 0;
    nextIntMock.mockImplementation((min: number) => {
      callCount += 1;
      return callCount <= 8 ? min : min + 1; // 1º código AAAA-AAAA, 2º BBBB-BBBB
    });
    snapGetById.mockResolvedValueOnce(makeSnapshot());

    const receipt1 = await useCase.execute(makeRequest());
    expect(receipt1.inviteCode).toBe('LGCY-BBBB-BBBB');
    expect(invFindByCode).toHaveBeenCalledTimes(2);

    // Corrida TOCTOU no create(invite): 1ª tx sofre rollback com FederationInviteConflictError, 2ª tx conclui com sucesso
    invFindByCode.mockResolvedValue(null);
    invCreate
      .mockRejectedValueOnce(new FederationInviteConflictError())
      .mockResolvedValueOnce(undefined);
    snapGetById.mockResolvedValueOnce(makeSnapshot());

    const receipt2 = await useCase.execute(makeRequest());
    expect(receipt2.slug).toBe('liga-legacy-pes-6');
    expect(invCreate).toHaveBeenCalledTimes(3); // 1 da execução anterior + 2 desta

    // Esgotamento de 3 tentativas transacionais propaga FederationInviteConflictError
    invCreate
      .mockRejectedValueOnce(new FederationInviteConflictError())
      .mockRejectedValueOnce(new FederationInviteConflictError())
      .mockRejectedValueOnce(new FederationInviteConflictError());
    snapGetById.mockResolvedValueOnce(makeSnapshot());
    await expect(useCase.execute(makeRequest())).rejects.toBeInstanceOf(
      FederationInviteConflictError,
    );
  });

  it('FED-CAD-01: rejeita slug duplicado antes da transação e em colisão P2002 concorrente', async () => {
    fedFindBySlug.mockResolvedValueOnce(
      new Federation({
        ownerId: 'other',
        name: 'Existente',
        slug: 'liga-legacy-pes-6',
        visibility: 'public',
        status: 'open',
        clubAssignmentMode: 'self_pick',
        clubAssignmentPolicy: makeRequest().clubAssignment,
      }),
    );

    await expect(useCase.execute(makeRequest())).rejects.toBeInstanceOf(
      FederationSlugAlreadyExistsError,
    );
    expect(txExecute).not.toHaveBeenCalled();

    fedFindBySlug.mockResolvedValueOnce(null);
    snapGetById.mockResolvedValueOnce(makeSnapshot());
    fedCreate.mockRejectedValueOnce(
      new FederationSlugAlreadyExistsError('liga-legacy-pes-6'),
    );

    await expect(useCase.execute(makeRequest())).rejects.toBeInstanceOf(
      FederationSlugAlreadyExistsError,
    );
    expect(auditExecute).not.toHaveBeenCalled();
    expect(outboxExecute).not.toHaveBeenCalled();
  });

  it('MKT-TRF-02 / FIN-PRZ-01 / MAT-WO-01 / MAT-DIS-01 / MKT-LOA-01 / seguranca-de-aplicacao: aceita janelas manual, rejeita violações de domínio do Passo 04, positionTo > clubsCount e chaves reservadas __proto__', async () => {
    fedFindBySlug.mockResolvedValue(null);

    // 1) Caminho feliz: janela de transferência com openType/closeType = 'manual'
    snapGetById.mockResolvedValueOnce(makeSnapshot());
    const manualWinReq = makeRequest();
    manualWinReq.operations.windowRegime = 'fixed_windows';
    manualWinReq.operations.transferWindows = [
      {
        id: 'win-manual-1',
        name: 'Janela Manual do Admin',
        openType: 'manual',
        closeType: 'manual',
      },
    ];
    const manualReceipt = await useCase.execute(manualWinReq);
    expect(manualReceipt.clubsCount).toBe(2);

    // 2) Defesa em profundidade: positionTo > league.clubsCount (liga tem 2 clubes, tier pede até 4º)
    const badPosPrize = makeRequest();
    badPosPrize.finances.positionPrizesByDivision = {
      'league-a': [
        { id: 'pos-overflow', positionFrom: 1, positionTo: 4, amount: 500_000 },
      ],
    };
    await expect(useCase.execute(badPosPrize)).rejects.toBeInstanceOf(
      InvalidDeployManifestError,
    );

    // 3) Defesa em profundidade: regras do Passo 04 (empréstimo sem propostas, registerMode=admin com auto_wo, approvalMode=manual com autoConfirm, suspensão em score_only, each_knockout_phase sob federation_wide, treino sem categoria)
    const badOpsCases: Array<() => DeployFederationRequest> = [
      () => {
        const r = makeRequest();
        r.operations.directProposalsEnabled = false;
        r.operations.loansEnabled = true;
        return r;
      },
      () => {
        const r = makeRequest();
        r.operations.registerMode = 'admin';
        r.operations.autoConfirmMatchingScore = false;
        r.operations.expireAction = 'auto_wo';
        return r;
      },
      () => {
        const r = makeRequest();
        r.operations.approvalMode = 'manual';
        r.operations.autoConfirmMatchingScore = true;
        return r;
      },
      () => {
        const r = makeRequest();
        r.operations.resultDetailLevel = 'score_only';
        r.operations.yellowCardSuspensionEnabled = true;
        return r;
      },
      () => {
        const r = makeRequest();
        r.operations.cardCountScope = 'federation_wide';
        r.operations.yellowCardResetMode = 'each_knockout_phase';
        return r;
      },
      () => {
        const r = makeRequest();
        r.operations.trainingEnabled = true;
        r.operations.trainingAllowStats = false;
        r.operations.trainingAllowSpecialSkills = false;
        r.operations.trainingAllowPositions = false;
        return r;
      },
      () => {
        const r = makeRequest();
        r.competitions.leagues[0].id = ' __proto__ ';
        return r;
      },
      () => {
        const r = makeRequest();
        r.setup.overallRules = [
          { id: 'constructor', range: { min: 75, max: 89 }, quantity: 1 },
        ];
        return r;
      },
    ];

    for (const buildBad of badOpsCases) {
      await expect(useCase.execute(buildBad())).rejects.toBeInstanceOf(
        InvalidDeployManifestError,
      );
    }
  });

  it('A11-06: trata corrida TOCTOU entre findByOwnerAndKey e findBySlug, bordas 4/160/161/\\0 da Idempotency-Key e registro corrompido', async () => {
    // Bordas da Idempotency-Key: \0 e 161 chars rejeitados; 4 e 160 aceitos
    const nullByteReq = makeRequest();
    nullByteReq.idempotencyKey = 'key-\0-bad';
    await expect(useCase.execute(nullByteReq)).rejects.toBeInstanceOf(
      InvalidDeployIdempotencyKeyError,
    );

    const tooLongReq = makeRequest();
    tooLongReq.idempotencyKey = 'k'.repeat(161);
    await expect(useCase.execute(tooLongReq)).rejects.toBeInstanceOf(
      InvalidDeployIdempotencyKeyError,
    );

    fedFindBySlug.mockResolvedValueOnce(null);
    snapGetById.mockResolvedValueOnce(makeSnapshot());
    const minLenReq = makeRequest();
    minLenReq.idempotencyKey = 'abcd';
    const savedMinReceipt = await useCase.execute(minLenReq);
    const savedRecord = (
      idemCreate.mock.calls[0] as [
        {
          ownerUserId: string;
          idempotencyKey: string;
          federationId: string;
          requestPayloadHash: string;
          responseJson: Record<string, unknown>;
        },
      ]
    )[0];

    fedFindBySlug.mockResolvedValueOnce(null);
    snapGetById.mockResolvedValueOnce(makeSnapshot());
    const maxLenReq = makeRequest();
    maxLenReq.idempotencyKey = 'k'.repeat(160);
    await expect(useCase.execute(maxLenReq)).resolves.toMatchObject({
      slug: 'liga-legacy-pes-6',
    });

    // TOCTOU entre findByOwnerAndKey (null) e findBySlug (slug já criado pela requisição concorrente)
    const existingFed = new Federation({
      ownerId: 'user-owner-1',
      name: 'Liga Legacy PES 6',
      slug: 'liga-legacy-pes-6',
      visibility: 'public',
      status: 'open',
      clubAssignmentMode: 'self_pick',
      clubAssignmentPolicy: minLenReq.clubAssignment,
    });
    idemFindByOwnerAndKey
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(savedRecord);
    fedFindBySlug.mockResolvedValueOnce(existingFed);
    const replayedOnSlugRace = await useCase.execute(minLenReq);
    expect(replayedOnSlugRace).toEqual(savedMinReceipt);

    // Corrida em findBySlug com payload divergente -> 409 IDEMPOTENCY_KEY_CONFLICT
    idemFindByOwnerAndKey
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(savedRecord);
    fedFindBySlug.mockResolvedValueOnce(existingFed);
    const divergentReq = makeRequest();
    divergentReq.idempotencyKey = 'abcd';
    divergentReq.identity.name = 'Payload Divergente';
    await expect(useCase.execute(divergentReq)).rejects.toBeInstanceOf(
      DeployIdempotencyKeyConflictError,
    );

    // Registro corrompido no banco -> falha alto com DomainError (CORRUPTED_IDEMPOTENCY_RECORD)
    idemFindByOwnerAndKey.mockResolvedValueOnce({
      ...savedRecord,
      responseJson: { broken: true },
    });
    await expect(useCase.execute(minLenReq)).rejects.toMatchObject({
      code: 'CORRUPTED_IDEMPOTENCY_RECORD',
    });
    await expect(
      (async () => {
        idemFindByOwnerAndKey.mockResolvedValueOnce({
          ...savedRecord,
          responseJson: { broken: true },
        });
        return useCase.execute(minLenReq);
      })(),
    ).rejects.toBeInstanceOf(DomainError);
  });
});
