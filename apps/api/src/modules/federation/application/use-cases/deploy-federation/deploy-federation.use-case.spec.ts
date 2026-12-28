import { RecordAuditLogUseCase } from 'src/modules/audit/application/use-cases/record-audit-log/record-audit-log.use-case';
import { ProvisionSeasonClubsUseCase } from 'src/modules/club/application/use-cases/provision-season-clubs/provision-season-clubs.use-case';
import { ClubPlayerRepository } from 'src/modules/club/domain/repositories/club-player.repository';
import { ClubRepository } from 'src/modules/club/domain/repositories/club.repository';
import { ProvisionSeasonCompetitionsUseCase } from 'src/modules/competition/application/use-cases/provision-season-competitions/provision-season-competitions.use-case';
import { CompetitionRepository } from 'src/modules/competition/domain/repositories/competition.repository';
import { FederationSlugAlreadyExistsError } from 'src/modules/federation/application/errors/federation-slug-already-exists.error';
import { InvalidDeployManifestError } from 'src/modules/federation/application/errors/invalid-deploy-manifest.error';
import { Federation } from 'src/modules/federation/domain/entities/federation.entity';
import { FederationInviteRepository } from 'src/modules/federation/domain/repositories/federation-invite.repository';
import { FederationMemberRepository } from 'src/modules/federation/domain/repositories/federation-member.repository';
import { FederationRepository } from 'src/modules/federation/domain/repositories/federation.repository';
import { OptionFileSnapshotNotFoundError } from 'src/modules/option-file/application/errors/option-file-snapshot-not-found.error';
import { InitializeClubFinancialAccountsUseCase } from 'src/modules/finance/application/use-cases/initialize-club-financial-accounts/initialize-club-financial-accounts.use-case';
import { InitializeClubSquadGamePlansUseCase } from 'src/modules/squad/application/use-cases/initialize-club-squad-game-plans/initialize-club-squad-game-plans.use-case';
import { GetDefaultOptionFileCatalogUseCase } from 'src/modules/option-file/application/use-cases/get-default-option-file-catalog/get-default-option-file-catalog.use-case';
import { GetOptionFileSnapshotUseCase } from 'src/modules/option-file/application/use-cases/get-option-file-snapshot/get-option-file-snapshot.use-case';
import { OptionFileSnapshot } from 'src/modules/option-file/domain/entities/option-file-snapshot.entity';
import { ParsedOptPlayer } from 'src/modules/option-file/domain/types/opt-snapshot.types';
import { EnqueueOutboxEventUseCase } from 'src/modules/outbox/application/use-cases/enqueue-outbox-event/enqueue-outbox-event.use-case';
import { Pes6PlayerOverallCalculatorAdapter } from 'src/modules/player/infrastructure/adapters/pes6-player-overall-calculator.adapter';
import { ProvisionFederationPlayersUseCase } from 'src/modules/player/application/use-cases/provision-federation-players/provision-federation-players.use-case';
import { PlayerRepository } from 'src/modules/player/domain/repositories/player.repository';
import { CreateSeasonUseCase } from 'src/modules/season/application/use-cases/create-season/create-season.use-case';
import { SeasonRepository } from 'src/modules/season/domain/repositories/season.repository';
import { TransactionManagerService } from 'src/shared/application/database/protocols/transaction-manager.protocol';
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
 * Posições distribuídas de forma que:
 * - Club 0 (ids 1..11): 1 GK (1), 4 DEF (2..5), 4 MID (6..9), 2 FWD (10..11)
 * - Club 1 (ids 12..22): 1 GK (12), 4 DEF (13..16), 4 MID (17..20), 2 FWD (21..22)
 * - Extras (23..40): CM / CF
 */
function positionForPlayerId(id: number): Pes6Position {
  const slot = ((id - 1) % 11) + 1;
  if (slot === 1) return 'GK';
  if (slot <= 5) return 'CB';
  if (slot <= 9) return 'CM';
  return 'CF';
}

function makeOptPlayer(id: number): ParsedOptPlayer {
  const attributes99 = {} as Pes6Attributes99;
  for (const key of PES6_ATTRIBUTE_99_KEYS) attributes99[key] = 80;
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
    overall: 50, // propositalmente desatualizado para provar recálculo no domínio Player
  };
}

function makeSnapshot(): OptionFileSnapshot {
  const players = Array.from({ length: 40 }, (_, i) => makeOptPlayer(i + 1));
  return new OptionFileSnapshot(
    {
      sha256: 'a'.repeat(64),
      name: 'PES 6 Vanilla',
      fileName: 'KONAMI-WIN32PES6OPT',
      platform: 'pc_raw',
      storageKey: `${'a'.repeat(64)}.opt.bin`,
      isDefaultTemplate: true,
      isOfficialTemplate: true,
      clubs: [
        {
          optClubIndex: 0,
          name: 'Arsenal',
          abbreviation: 'ASN',
          primaryColorHex: '#ff0000',
          secondaryColorHex: '#ffffff',
          stadiumIndex: 1,
          emblemId: 115,
        },
        {
          optClubIndex: 1,
          name: 'Chelsea',
          abbreviation: 'CHE',
          primaryColorHex: '#0000ff',
          secondaryColorHex: '#ffffff',
          stadiumIndex: 2,
          emblemId: 116,
        },
      ],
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

describe('DeployFederationUseCase', () => {
  const now = new Date('2026-12-07T12:00:00.000Z');
  let idSeq = 0;

  const fedCreate = jest.fn();
  const fedFindBySlug = jest.fn();
  const memCreate = jest.fn();
  const invCreate = jest.fn();
  const seasonCreate = jest.fn();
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

  const randomStub: Random = {
    uuid: () => `uuid-${++idSeq}`,
    next: () => 0,
    nextInt: (min: number) => min,
    createSeeded: jest.fn(),
  };

  const createSeasonUseCase = new CreateSeasonUseCase({
    create: seasonCreate,
    findManyByFederation: jest.fn(),
    findLatestByFederation: jest.fn(),
    findLatestByFederationIds: jest.fn(),
  } as SeasonRepository);

  const provisionCompetitionsUseCase = new ProvisionSeasonCompetitionsUseCase(
    {
      createManySeries: seriesCreateMany,
      findSeriesByFederation: jest.fn(),
      createManyCompetitions: compCreateMany,
      createManyStages: stageCreateMany,
      createManyQualificationRules: ruleCreateMany,
      findManyBySeason: jest.fn(),
      findManyBySeasonIds: jest.fn(),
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
    new Pes6PlayerOverallCalculatorAdapter(),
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
      findByCode: jest.fn(),
      findByCodeWithDetails: jest.fn(),
      listByFederationWithDetails: jest.fn(),
      findActiveClubLockedByClubId: jest.fn(),
      revokeExpiredClubLockedByClubId: jest.fn(),
      revokeWithVersion: jest.fn(),
      incrementUsedCountAtomically: jest.fn(),
      createRedemption: jest.fn(),
      hasUserRedeemedInvite: jest.fn(),
    } as FederationInviteRepository,
    createSeasonUseCase,
    provisionCompetitionsUseCase,
    provisionClubsUseCase,
    {
      execute: initFinanceAccounts,
    } as unknown as InitializeClubFinancialAccountsUseCase,
    {
      execute: initSquadGamePlans,
    } as unknown as InitializeClubSquadGamePlansUseCase,
    provisionPlayersUseCase,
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
      positionPrizesEnabled: false,
      cupPrizesEnabled: false,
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
      windowRegime: 'always_open',
      transferWindows: [],
      windowTransferLimitsEnabled: false,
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
      isDrawLocked: true,
      allowPostDeployReroll: true,
      maxPostDeployRerolls: 2,
      balanceOvrEnabled: true,
      maxOvrSpreadTenths: 15,
      clubOrderMode: 'random_seed',
      divisionPriority: 'lower_first',
      manualClubOrder: [],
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
    manifestFingerprint: 'ABCD-1234-EFGH-5678',
  });

  beforeEach(() => {
    jest.clearAllMocks();
    idSeq = 0;
  });

  it('provisiona atomicamente federação, membro owner, temporada, competições+stages+regras, clubes, pool de atletas (recalculando OVR), clubPlayers, convite, auditoria e outbox', async () => {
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
      manifestHash: 'ABCD-1234-EFGH-5678',
      deployedAtIso: now.toISOString(),
    });

    expect(txExecute).toHaveBeenCalledTimes(1);
    expect(fedCreate).toHaveBeenCalledTimes(1);
    const createdFed = (fedCreate.mock.calls[0] as [Federation])[0];
    expect(createdFed.patchUsed).toBe('PES 6 Vanilla');
    expect(createdFed.optSnapshotId).toBe('snap-1');
    expect(snapGetById).toHaveBeenCalledWith('snap-1', 'user-owner-1');
    expect(createdFed.currencySymbol).toBe('€');
    expect(createdFed.currencyPreset).toBe('EUR');
    expect(createdFed.connectionType).toBeNull();
    expect(createdFed.timezone).toBe('America/Sao_Paulo');
    expect(memCreate).toHaveBeenCalledTimes(1);
    expect(seasonCreate).toHaveBeenCalledTimes(1);
    expect(seriesCreateMany).toHaveBeenCalledTimes(1);
    expect(compCreateMany).toHaveBeenCalledWith(
      expect.arrayContaining([
        expect.objectContaining({ kind: 'league' }),
        expect.objectContaining({ kind: 'cup' }),
      ]),
    );
    const stagesArg = (stageCreateMany.mock.calls[0] as [unknown[]])[0];
    const rulesArg = (ruleCreateMany.mock.calls[0] as [unknown[]])[0];
    const clubsArg = (clubCreateMany.mock.calls[0] as [unknown[]])[0];
    const seasonClubsArg = (
      seasonClubCreateMany.mock.calls[0] as [unknown[]]
    )[0];
    const playersArg = (
      playerCreateMany.mock.calls[0] as [
        Array<{ overall: number; baseOverall: number }>,
      ]
    )[0];
    const clubPlayersArg = (
      clubPlayerCreateMany.mock.calls[0] as [Array<{ salary: bigint }>]
    )[0];
    expect(stagesArg).toHaveLength(2);
    expect(rulesArg).toHaveLength(1);
    expect(clubsArg).toHaveLength(2);
    expect(seasonClubsArg).toHaveLength(2);
    expect(playersArg).toHaveLength(24);
    // OVR deve ter sido recalculado a partir dos atributos 80 (não o 50 obsoleto do snapshot)
    expect(playersArg[0].overall).toBeGreaterThanOrEqual(79);
    expect(playersArg[0].baseOverall).toBe(playersArg[0].overall);
    expect(clubPlayersArg).toHaveLength(22);
    // FIN-SAL-01: salário persistido deriva do OVR canônico recalculado (>= 79 -> >= 45_000n), nunca do 50 obsoleto (20_000n)
    expect(clubPlayersArg.every((cp) => cp.salary >= 45_000n)).toBe(true);
    expect(initFinanceAccounts).toHaveBeenCalledTimes(1);
    const initCall = (
      initFinanceAccounts.mock.calls[0] as [
        { clubs: Array<{ clubName: string; initialBudget: bigint }> },
      ]
    )[0];
    expect(initCall.clubs.map((c) => c.clubName)).toEqual([
      'Arsenal',
      'Chelsea',
    ]);
    // SQD-TAC-01: em pre_deploy inicializa SquadGamePlan com preserveOptStarterSlots=false
    expect(initSquadGamePlans).toHaveBeenCalledTimes(1);
    const squadInitCall = (
      initSquadGamePlans.mock.calls[0] as [
        {
          clubs: Array<{
            clubId: string;
            roster: unknown[];
            preserveOptStarterSlots?: boolean;
          }>;
        },
      ]
    )[0];
    expect(squadInitCall.clubs).toHaveLength(2);
    expect(
      squadInitCall.clubs.every(
        (c) => c.roster.length === 11 && c.preserveOptStarterSlots === false,
      ),
    ).toBe(true);
    expect(invCreate).toHaveBeenCalledTimes(1);
    const createdInvite = (invCreate.mock.calls[0] as [{ label: string }])[0];
    expect(createdInvite.label).toBe('Convite Inicial');
    expect(auditExecute).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'FEDERATION_DEPLOYED',
        actorUserId: 'user-owner-1',
      }),
    );
    expect(outboxExecute).toHaveBeenCalledWith(
      expect.objectContaining({
        eventType: 'FederationDeployed',
      }),
    );
  });

  it('rejeita slug duplicado com FederationSlugAlreadyExistsError (409) antes da transação e também em colisão P2002 concorrente', async () => {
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

    // Corrida TOCTOU: repositório traduz P2002 de slug para FederationSlugAlreadyExistsError dentro da transação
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

  it('rejeita snapshot ausente, soma de vagas de divisões divergente, orçamento inválido em divisionBudgets, pool insuficiente e rosterSnapshot fora das cotas posicionais', async () => {
    fedFindBySlug.mockResolvedValue(null);

    // Snapshot não encontrado
    snapGetById.mockRejectedValueOnce(
      new OptionFileSnapshotNotFoundError('snap-1'),
    );
    await expect(useCase.execute(makeRequest())).rejects.toBeInstanceOf(
      InvalidDeployManifestError,
    );

    // Soma de vagas nas ligas !== clubes selecionados
    snapGetById.mockResolvedValueOnce(makeSnapshot());
    const mismatchDivisions = makeRequest();
    mismatchDivisions.competitions.leagues[0].clubsCount = 4;
    await expect(useCase.execute(mismatchDivisions)).rejects.toBeInstanceOf(
      InvalidDeployManifestError,
    );

    // Orçamento inválido em divisionBudgets (nunca deve disparar RangeError 500)
    snapGetById.mockResolvedValueOnce(makeSnapshot());
    const badBudget = makeRequest();
    badBudget.finances.budgetMode = 'by_division';
    badBudget.finances.divisionBudgets = { 'league-a': Number.NaN };
    await expect(useCase.execute(badBudget)).rejects.toBeInstanceOf(
      InvalidDeployManifestError,
    );

    // Pool insuficiente
    snapGetById.mockResolvedValueOnce(makeSnapshot());
    const smallPool = makeRequest();
    smallPool.setup.selectedPlayerIds = ['1', '2', '3'];
    await expect(useCase.execute(smallPool)).rejects.toBeInstanceOf(
      InvalidDeployManifestError,
    );

    // Roster pré-sorteado desrespeitando cotas posicionais (Invariante 3)
    snapGetById.mockResolvedValueOnce(makeSnapshot());
    const badRoster = makeRequest();
    badRoster.draft.rosterSnapshot = {
      clubs: [
        { clubId: '0', playerIds: ['1', '3', '5'] },
        { clubId: '1', playerIds: ['2', '4', '6'] },
      ],
    };
    await expect(useCase.execute(badRoster)).rejects.toBeInstanceOf(
      InvalidDeployManifestError,
    );

    expect(txExecute).not.toHaveBeenCalled();
  });

  it('utiliza fallback para template padrão quando optSnapshotId não é enviado', async () => {
    fedFindBySlug.mockResolvedValueOnce(null);
    snapGetDefault.mockResolvedValueOnce(makeSnapshot());

    const req = makeRequest();
    req.setup.optSnapshotId = null;

    const receipt = await useCase.execute(req);
    expect(receipt.clubsCount).toBe(2);
    expect(snapGetDefault).toHaveBeenCalledTimes(1);
    expect(snapGetById).not.toHaveBeenCalled();
  });

  it('valida e persiste overallRules, rejeita faixa inválida/overflow/violação no roster, IDs de competição duplicados e excesso de pré-alocação em post_deploy', async () => {
    fedFindBySlug.mockResolvedValue(null);

    // min > max
    const invalidRuleReq = makeRequest();
    invalidRuleReq.setup.overallRules = [
      { id: 'ovr-broken', range: { min: 95, max: 80 }, quantity: 2 },
    ];
    await expect(useCase.execute(invalidRuleReq)).rejects.toBeInstanceOf(
      InvalidDeployManifestError,
    );

    // soma das cotas de OVR > totalPerClub (11)
    const overflowRuleReq = makeRequest();
    overflowRuleReq.setup.overallRules = [
      { id: 'ovr-a', range: { min: 70, max: 99 }, quantity: 12 },
    ];
    await expect(useCase.execute(overflowRuleReq)).rejects.toBeInstanceOf(
      InvalidDeployManifestError,
    );

    // ID de competição duplicado entre liga e copa
    const dupCompReq = makeRequest();
    dupCompReq.competitions.cups[0].id = dupCompReq.competitions.leagues[0].id;
    await expect(useCase.execute(dupCompReq)).rejects.toBeInstanceOf(
      InvalidDeployManifestError,
    );

    // Pré-alocações excedendo cota posicional (2 GKs para limite 1 GK) em post_deploy
    snapGetById.mockResolvedValueOnce(makeSnapshot());
    const badPreAllocPostDeploy = makeRequest();
    badPreAllocPostDeploy.draft.executionTiming = 'post_deploy';
    badPreAllocPostDeploy.draft.rosterSnapshot = null;
    badPreAllocPostDeploy.setup.preAllocatedPlayers = [
      { playerId: '1', allocatedClubId: '0' }, // GK
      { playerId: '12', allocatedClubId: '0' }, // GK
    ];
    await expect(useCase.execute(badPreAllocPostDeploy)).rejects.toBeInstanceOf(
      InvalidDeployManifestError,
    );

    // rosterSnapshot violando cota de faixa de OVR (jogadores do fixture têm overall 50)
    snapGetById.mockResolvedValueOnce(makeSnapshot());
    const rosterMissesOvr = makeRequest();
    rosterMissesOvr.setup.overallRules = [
      { id: 'ovr-elite', range: { min: 90, max: 99 }, quantity: 2 },
    ];
    await expect(useCase.execute(rosterMissesOvr)).rejects.toBeInstanceOf(
      InvalidDeployManifestError,
    );
    expect(txExecute).not.toHaveBeenCalled();

    // Caminho feliz: overallRules válidas atendidas + orçamento platform_default = 100_000_000n
    snapGetById.mockResolvedValueOnce(makeSnapshot());
    const validRuleReq = makeRequest();
    validRuleReq.finances.budgetMode = 'platform_default';
    validRuleReq.finances.singleBudget = undefined;
    validRuleReq.setup.overallRules = [
      { id: 'ovr-base', range: { min: 45, max: 60 }, quantity: 2 },
    ];

    await useCase.execute(validRuleReq);
    const createdSeasonArg = (
      seasonCreate.mock.calls[0] as [{ setupConfig: Record<string, unknown> }]
    )[0];
    expect(createdSeasonArg.setupConfig['overallRules']).toEqual([
      { id: 'ovr-base', range: { min: 45, max: 60 }, quantity: 2 },
    ]);
    const createdSeasonClubsArg = (
      seasonClubCreateMany.mock.calls[0] as [Array<{ initialBudget: bigint }>]
    )[0];
    expect(createdSeasonClubsArg[0].initialBudget).toBe(100_000_000n);
  });

  it('SQD-TAC-01: em post_deploy não cria SquadGamePlan prematuramente antes da conclusão do draft ao vivo', async () => {
    fedFindBySlug.mockResolvedValueOnce(null);
    snapGetById.mockResolvedValueOnce(makeSnapshot());

    const postDeployReq = makeRequest();
    postDeployReq.draft.executionTiming = 'post_deploy';
    postDeployReq.draft.rosterSnapshot = null;

    await useCase.execute(postDeployReq);

    expect(initSquadGamePlans).not.toHaveBeenCalled();
  });
});
