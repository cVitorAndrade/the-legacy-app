import 'reflect-metadata';
import { BadRequestException } from '@nestjs/common';
import { validateSync } from 'class-validator';
import { createGlobalValidationPipe } from 'src/shared/infrastructure/http/pipes/create-global-validation-pipe';
import {
  DeployFederationRequestDto,
  DeployFinancesDto,
  DeployOverallRuleDto,
} from './deploy-federation-request.dto';
import { isSafeRecordKey } from './deploy-validation.decorators';
import { ListPublicFederationsQueryDto } from './list-public-federations-query.dto';

function buildValidDeployPayload() {
  return {
    identity: {
      name: 'Liga Legacy PES 6',
      slug: 'liga-legacy-pes-6',
      seasonName: 'Temporada 01 — 2026',
      patchLabel: 'KONAMI-WIN32PES6OPT',
      description: '',
      visibility: 'request',
      launchMode: 'open_registrations',
      timezone: 'America/Sao_Paulo',
      connectionType: 'PES6J',
    },
    clubAssignment: {
      mode: 'self_pick',
      allowPreferenceList: true,
      hidePreDrawnRoster: true,
      respectDivisionsOnDraw: true,
      allowWaitlistWhenFull: true,
      allowSpectatorOrAdminWithoutClub: true,
      drawMode: 'top_down_divisions',
    },
    setup: {
      optSnapshotId: 'b3027144-e096-4da7-8943-148b8b643102',
      positionCounts: {
        goalkeepers: 3,
        defenders: 10,
        midfielders: 12,
        forwards: 7,
      },
      selectedClubIds: ['20', '21', '22', '23'],
      selectedPlayerIds: Array.from({ length: 128 }, (_, i) => String(i + 1)),
      overallRules: [
        { id: 'ovr-elite', range: { min: 90, max: 99 }, quantity: 2 },
        { id: 'ovr-great', range: { min: 85, max: 89 }, quantity: 4 },
        { id: 'ovr-good', range: { min: 80, max: 84 }, quantity: 4 },
        { id: 'ovr-common', range: { min: 1, max: 79 }, quantity: 6 },
      ],
      preAllocatedPlayers: [{ playerId: '1', allocatedClubId: '20' }],
    },
    competitions: {
      leagues: [
        {
          id: 'league-serie-a',
          name: 'Série A Elite',
          acronym: 'SAE',
          divisionLevel: 1,
          clubsCount: 4,
          clubIds: ['20', '21', '22', '23'],
          color: '#9cff93',
          leagueFormat: 'points_knockout',
          format: 'round_trip',
          alternateHomeAway: true,
          knockoutQualifiers: 4,
          knockoutLegs: 'two_legs',
          knockoutFinalLegs: 'single_leg',
          knockoutTiebreak: 'extra_time_penalties',
          knockoutAwayGoalsRule: true,
          knockoutThirdPlaceMatch: false,
          pointsWin: 3,
          pointsDraw: 1,
          pointsLoss: 0,
          tiebreakers: ['wins', 'goal_diff', 'goals_for', 'draw'],
          promotionSlots: 0,
          promotionDestinationId: 'none',
          relegationSlots: 0,
          relegationDestinationId: 'none',
          scheduleConfig: {
            startTrigger: 'date',
            startDateTime: '2027-01-15T20:00:00Z',
            roundDateModel: 'fixed',
            roundDurationDays: 7,
            autoOpenNextRound: true,
          },
        },
      ],
      cups: [
        {
          id: 'cup-nacional',
          name: 'Copa Nacional',
          acronym: 'CPN',
          category: 'main',
          color: '#00e3fd',
          totalSlots: 4,
          cupFormat: 'knockout',
          knockoutLegs: 'two_legs',
          finalLegs: 'single_leg',
          knockoutTiebreak: 'extra_time_penalties',
          awayGoalsRule: false,
          seedingMode: 'seeded_ranking',
          thirdPlaceMatch: false,
          missingOriginContingency: 'SKIP',
          qualificationRules: [
            {
              sourceType: 'all_federation',
              positionFrom: 1,
              slotsCount: 4,
              entryStage: 'initial',
              priority: 0,
            },
          ],
          scheduleConfig: {
            startTrigger: 'after_round',
            startReferenceCompetitionId: 'league-serie-a',
            startAfterRound: 2,
            roundDateModel: 'recurrent',
            roundOpeningWeekdays: ['mon', 'thu'],
            autoOpenNextRound: false,
          },
        },
      ],
    },
    finances: {
      budgetMode: 'single_value',
      singleBudget: 100_000_000,
      divisionBudgets: { 'league-serie-a': 80_000_000 },
      clubBudgets: {
        '20': 100_000_000,
        '21': 100_000_000,
        '22': 100_000_000,
        '23': 100_000_000,
      },
      currencyPreset: 'EUR',
      currencySymbol: '€',
      seasonRolloverMode: 'accumulate',
      seasonInjection: 10_000_000,
      balanceCap: 500_000_000,
      divisionMovementAdjustmentEnabled: false,
      promotionBonus: 0,
      relegationPenalty: 0,
      reserveBalanceOnBid: true,
      negativeBalanceMode: 'allow_up_to_limit',
      negativeBalanceLimit: 5_000_000,
      salariesEnabled: true,
      ovrSalaryTiers: [
        { id: 't1', minOverall: 90, maxOverall: 99, salaryPerRound: 500_000 },
        { id: 't2', minOverall: 75, maxOverall: 89, salaryPerRound: 150_000 },
        { id: 't3', minOverall: 1, maxOverall: 74, salaryPerRound: 20_000 },
      ],
      salaryBillingCycle: 'per_closed_round',
      loanSalaryPayer: 'receiving_club',
      salaryCapEnabled: true,
      salaryCapAmount: 10_000_000,
      salaryCapExceedAction: 'fine',
      salaryCapFineAmount: 1_000_000,
      salaryCapPointsDeduction: 0,
      winBonusEnabled: true,
      winBonusAmount: 500_000,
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
        'cup-nacional': {
          mode: 'custom',
          winBonusEnabled: true,
          winBonusAmount: 750_000,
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
        'league-serie-a': [
          { id: 'p1', positionFrom: 1, positionTo: 1, amount: 15_000_000 },
        ],
      },
      cupPrizesEnabled: true,
      cupPrizesByCup: {
        'cup-nacional': {
          enabled: true,
          championAmount: 10_000_000,
          runnerUpAmount: 5_000_000,
          semifinalistAmount: 2_000_000,
        },
      },
      topScorerPrizeEnabled: true,
      topScorerPrizeAmount: 2_000_000,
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
      individualPrizeOverridesByCompetition: {
        'cup-nacional': {
          mode: 'disabled',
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
        },
      },
      prizePayoutTiming: 'on_season_close',
      balanceVisibility: 'club_and_admins',
      manualAdminAdjustmentEnabled: true,
      marketPurchaseTaxEnabled: true,
      marketPurchaseTaxPercent: 5,
      playerReleaseRefundMode: 'percentage',
      playerReleaseRefundPercent: 50,
      ovrReferenceValueEnabled: true,
      ovrReferenceValueTiers: [
        {
          id: 'r1',
          minOverall: 85,
          maxOverall: 99,
          referenceValue: 15_000_000,
        },
        { id: 'r2', minOverall: 1, maxOverall: 84, referenceValue: 2_000_000 },
      ],
      fixedRoundRevenueEnabled: true,
      fixedRoundRevenueAmount: 500_000,
      negativeBalanceRoundFineEnabled: true,
      negativeBalanceRoundFineAmount: 250_000,
    },
    operations: {
      registerMode: 'any',
      autoConfirmMatchingScore: true,
      resultDetailLevel: 'full_with_cards',
      playerRatingsMode: 'optional',
      technicalStatsEnabled: true,
      requireScoreScreenshot: true,
      approvalMode: 'auto_timed',
      autoApprovalHours: 24,
      conflictResolver: 'admin_or_commissioner',
      postRoundGraceHours: 6,
      expireAction: 'extend_once',
      expireExtendHours: 24,
      earlyWarningEnabled: true,
      earlyWarningHours: 12,
      woDefaultWinnerGoals: 3,
      woFineEnabled: true,
      woFineAmount: 1_000_000,
      woSeasonLimitEnabled: true,
      woSeasonLimitCount: 3,
      cardCountScope: 'per_competition',
      yellowCardSuspensionEnabled: true,
      yellowCardsThreshold: 3,
      yellowCardResetMode: 'every_x_rounds',
      yellowCardResetRounds: 10,
      redCardSuspensionEnabled: true,
      redCardSuspensionMatches: 2,
      trainingEnabled: true,
      trainingProgressBy: 'closed_round',
      trainingAllowStats: true,
      trainingAllowSpecialSkills: true,
      trainingAllowPositions: true,
      trainingDurationMultiplier: '1',
      trainingClubSlotLimit: 6,
      maxAttributeCap: 95,
      auctionOpenerRole: 'members_with_approval',
      directProposalsEnabled: true,
      directProposalApprovalMode: 'admin_after_accept',
      directProposalResponseHours: 24,
      allowCounterProposals: true,
      allowPlayerSwaps: true,
      minTransferPriceMode: 'ovr_reference_pct',
      minTransferPriceFixedAmount: 500_000,
      minTransferPriceOvrPercent: 50,
      windowRegime: 'fixed_windows',
      transferWindows: [
        {
          id: 'w1',
          name: 'Janela de Meio',
          openType: 'competition_round',
          openCompetitionId: 'league-serie-a',
          openRound: 2,
          closeType: 'competition_round',
          closeCompetitionId: 'league-serie-a',
          closeRound: 4,
        },
      ],
      windowTransferLimitsEnabled: true,
      maxIncomingPerWindow: 4,
      maxOutgoingPerWindow: 4,
      auctionDefaultDurationHours: 24,
      auctionMinIncrementMode: 'percentage',
      auctionMinIncrementFixedAmount: 500_000,
      auctionMinIncrementPercent: 5,
      auctionHiddenReserveEnabled: true,
      auctionAntiSnipingEnabled: true,
      auctionAntiSnipingWindowMinutes: 5,
      auctionAntiSnipingExtensionMinutes: 5,
      loansEnabled: true,
      loanMaxDurationRounds: 10,
      loanOriginCanRecall: true,
    },
    draft: {
      engineVersion: '1.0.0',
      configVersion: 1,
      draftMode: 'opening_auction',
      executionTiming: 'post_deploy',
      seed: 'LEGACY-2026-01',
      isDrawLocked: false,
      allowPostDeployReroll: true,
      maxPostDeployRerolls: 2,
      balanceOvrEnabled: true,
      maxOvrSpreadTenths: 15,
      clubOrderMode: 'by_division',
      divisionPriority: 'lower_first',
      manualClubOrder: ['20', '21', '22', '23'],
      surplusPolicy: 'admin_pool',
      pickTimerSeconds: 120,
      timeoutPolicy: 'auto_pick_best_fit',
      openingBidMode: 'ovr_reference_pct',
      fixedOpeningBid: 1_000_000,
      openingBidOvrPercent: 50,
      minBidIncrement: 500_000,
      auctionLotTimerSeconds: 45,
      auctionAntiSnipingWindowSec: 10,
      auctionAntiSnipingExtensionSec: 15,
      rosterSnapshot: null,
    },
    manifestFingerprint: '0405-2557-69A1-276C',
    manifestSnapshot: {
      schemaVersion: '1.0.0',
      fingerprint: '0405-2557-69A1-276C',
    },
  };
}

describe('Federation HTTP DTOs (com ValidationPipe global real)', () => {
  const validationPipe = createGlobalValidationPipe();

  it('CMP-DIV-01 / PLT-TIM-01 / FIN-SAL-01 / DRF-CFG-01: aceita payload completo tipado e rejeita propriedades legadas sob forbidNonWhitelisted', async () => {
    const transformed = (await validationPipe.transform(
      buildValidDeployPayload(),
      { type: 'body', metatype: DeployFederationRequestDto },
    )) as DeployFederationRequestDto;

    expect(transformed).toBeInstanceOf(DeployFederationRequestDto);
    expect(transformed.setup.overallRules).toHaveLength(4);
    expect(transformed.setup.overallRules[0]).toBeInstanceOf(
      DeployOverallRuleDto,
    );
    expect(transformed.identity.timezone).toBe('America/Sao_Paulo');
    expect(transformed.competitions.leagues[0].clubIds).toEqual([
      '20',
      '21',
      '22',
      '23',
    ]);
    expect(transformed.finances.marketPurchaseTaxPercent).toBe(5);
    expect(transformed.operations.conflictResolver).toBe(
      'admin_or_commissioner',
    );
    expect(transformed.draft.surplusPolicy).toBe('admin_pool');

    // Campos legados removidos devem ser rejeitados pela whitelist estrita
    const legacyFieldMutations: Array<() => Record<string, unknown>> = [
      () => {
        const p = buildValidDeployPayload();
        return {
          ...p,
          clubAssignment: {
            ...p.clubAssignment,
            restrictNewcomersToLowestDivision: true,
          },
        };
      },
      () => {
        const p = buildValidDeployPayload();
        return {
          ...p,
          competitions: {
            ...p.competitions,
            leagues: [
              { ...p.competitions.leagues[0], promotionPlayoffSlots: 1 },
            ],
          },
        };
      },
      () => {
        const p = buildValidDeployPayload();
        return {
          ...p,
          competitions: {
            ...p.competitions,
            leagues: [
              {
                ...p.competitions.leagues[0],
                scheduleConfig: {
                  ...p.competitions.leagues[0].scheduleConfig,
                  calendarMode: 'manual',
                },
              },
            ],
          },
        };
      },
      () => {
        const p = buildValidDeployPayload();
        return {
          ...p,
          finances: { ...p.finances, rawConfig: {} },
        };
      },
      () => {
        const p = buildValidDeployPayload();
        return {
          ...p,
          finances: { ...p.finances, unassignedClubBehavior: 'normal' },
        };
      },
      () => {
        const p = buildValidDeployPayload();
        return {
          ...p,
          finances: { ...p.finances, dynamicMarketValueEnabled: true },
        };
      },
      () => {
        const p = buildValidDeployPayload();
        return {
          ...p,
          operations: { ...p.operations, rawConfig: {} },
        };
      },
      () => {
        const p = buildValidDeployPayload();
        return {
          ...p,
          operations: { ...p.operations, releaseClauseEnabled: true },
        };
      },
      () => {
        const p = buildValidDeployPayload();
        return {
          ...p,
          operations: { ...p.operations, emergencyWindowEnabled: true },
        };
      },
      () => {
        const p = buildValidDeployPayload();
        return {
          ...p,
          operations: { ...p.operations, windowAppliesToAuctions: true },
        };
      },
      () => {
        const p = buildValidDeployPayload();
        return {
          ...p,
          draft: { ...p.draft, rawConfig: {}, pauseTimerOutsideHours: true },
        };
      },
      () => {
        const p = buildValidDeployPayload();
        return {
          ...p,
          draft: { ...p.draft, allowPickTrading: true },
        };
      },
    ];

    for (const makeLegacy of legacyFieldMutations) {
      await expect(
        validationPipe.transform(makeLegacy(), {
          type: 'body',
          metatype: DeployFederationRequestDto,
        }),
      ).rejects.toBeInstanceOf(BadRequestException);
    }
  });

  it('OPT-ISO-01 / PLT-TIM-01: exige UUID em optSnapshotId (quando não-nulo), aceita nulos explícitos e rejeita timezone IANA inválido', async () => {
    const nullablePayload = buildValidDeployPayload();
    const transformed = (await validationPipe.transform(
      {
        ...nullablePayload,
        identity: { ...nullablePayload.identity, connectionType: null },
        setup: { ...nullablePayload.setup, optSnapshotId: null },
        draft: { ...nullablePayload.draft, rosterSnapshot: null },
        manifestSnapshot: null,
      },
      { type: 'body', metatype: DeployFederationRequestDto },
    )) as DeployFederationRequestDto;

    expect(transformed.setup.optSnapshotId).toBeNull();
    expect(transformed.draft.rosterSnapshot).toBeNull();
    expect(transformed.manifestSnapshot).toBeNull();

    const badUuid = buildValidDeployPayload();
    badUuid.setup.optSnapshotId = 'not-a-uuid';
    await expect(
      validationPipe.transform(badUuid, {
        type: 'body',
        metatype: DeployFederationRequestDto,
      }),
    ).rejects.toBeInstanceOf(BadRequestException);

    const badTimezone = buildValidDeployPayload();
    badTimezone.identity.timezone = 'Mars/Olympus';
    await expect(
      validationPipe.transform(badTimezone, {
        type: 'body',
        metatype: DeployFederationRequestDto,
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('CMP-DIV-01 / CMP-PTS-01 / CMP-CAL-02 / CMP-FMT-01: valida limites exatos de ligas, copas, pontuação, tiebreakers e calendário UTC', async () => {
    const invalidCompetitionCases: Array<
      [string, () => Record<string, unknown>]
    > = [
      [
        'league clubsCount > 32',
        () => {
          const p = buildValidDeployPayload();
          p.competitions.leagues[0].clubsCount = 33;
          p.competitions.leagues[0].clubIds = Array.from(
            { length: 33 },
            (_, i) => String(i),
          );
          return p;
        },
      ],
      [
        'league clubIds length !== clubsCount',
        () => {
          const p = buildValidDeployPayload();
          p.competitions.leagues[0].clubIds = ['20', '21'];
          return p;
        },
      ],
      [
        'league divisionLevel > 5',
        () => {
          const p = buildValidDeployPayload();
          p.competitions.leagues[0].divisionLevel = 6;
          return p;
        },
      ],
      [
        'league color não-hex',
        () => {
          const p = buildValidDeployPayload();
          p.competitions.leagues[0].color = 'red';
          return p;
        },
      ],
      [
        'league pointsWin <= pointsDraw',
        () => {
          const p = buildValidDeployPayload();
          p.competitions.leagues[0].pointsWin = 1;
          p.competitions.leagues[0].pointsDraw = 1;
          return p;
        },
      ],
      [
        'league pointsWin > 10',
        () => {
          const p = buildValidDeployPayload();
          p.competitions.leagues[0].pointsWin = 11;
          return p;
        },
      ],
      [
        'league tiebreakers com goals_pro ou sem draw por último',
        () => {
          const p = buildValidDeployPayload();
          p.competitions.leagues[0].tiebreakers = ['wins', 'goals_pro', 'draw'];
          return p;
        },
      ],
      [
        'league tiebreakers draw primeiro',
        () => {
          const p = buildValidDeployPayload();
          p.competitions.leagues[0].tiebreakers = ['draw', 'wins'];
          return p;
        },
      ],
      [
        'cup qualificationRules vazia',
        () => {
          const p = buildValidDeployPayload();
          p.competitions.cups[0].qualificationRules = [];
          return p;
        },
      ],
      [
        'cup totalSlots > 140',
        () => {
          const p = buildValidDeployPayload();
          p.competitions.cups[0].totalSlots = 141;
          return p;
        },
      ],
      [
        'mais de 10 copas',
        () => {
          const p = buildValidDeployPayload();
          p.competitions.cups = Array.from({ length: 11 }, (_, i) => ({
            ...p.competitions.cups[0],
            id: `cup-${i}`,
          }));
          return p;
        },
      ],
      [
        'schedule startTrigger=date sem Z UTC',
        () => {
          const p = buildValidDeployPayload();
          p.competitions.leagues[0].scheduleConfig.startDateTime =
            '2027-01-15T20:00';
          return p;
        },
      ],
      [
        'schedule roundDateModel=none com autoOpenNextRound=true',
        () => {
          const p = buildValidDeployPayload();
          p.competitions.leagues[0].scheduleConfig = {
            startTrigger: 'manual',
            roundDateModel: 'none',
            autoOpenNextRound: true,
          } as unknown as (typeof p.competitions.leagues)[0]['scheduleConfig'];
          return p;
        },
      ],
      [
        'schedule roundOpeningWeekdays em pt-BR',
        () => {
          const p = buildValidDeployPayload();
          p.competitions.cups[0].scheduleConfig.roundOpeningWeekdays = [
            'Segunda-feira',
          ] as unknown as string[];
          return p;
        },
      ],
      [
        'schedule after_competition sem startReferenceCompetitionIds',
        () => {
          const p = buildValidDeployPayload();
          p.competitions.cups[0].scheduleConfig = {
            startTrigger: 'after_competition',
            roundDateModel: 'none',
            autoOpenNextRound: false,
          } as unknown as (typeof p.competitions.cups)[0]['scheduleConfig'];
          return p;
        },
      ],
      [
        'CMP-CAL-02: Supercopa jogo único (totalCycles === 1) com roundDateModel=recurrent',
        () => {
          const p = buildValidDeployPayload();
          p.competitions.cups[0] = {
            ...p.competitions.cups[0],
            totalSlots: 2,
            cupFormat: 'knockout',
            finalLegs: 'single_leg',
            qualificationRules: [
              {
                sourceType: 'manual_invite',
                positionFrom: 1,
                slotsCount: 2,
                entryStage: 'initial',
                priority: 0,
              },
            ],
            scheduleConfig: {
              startTrigger: 'manual',
              roundDateModel: 'recurrent',
              roundOpeningWeekdays: ['wed'],
              autoOpenNextRound: false,
            } as unknown as (typeof p.competitions.cups)[0]['scheduleConfig'],
          };
          return p;
        },
      ],
      [
        'CMP-CAL-02: Supercopa jogo único (totalCycles === 1) com fixed e autoOpenNextRound=true',
        () => {
          const p = buildValidDeployPayload();
          p.competitions.cups[0] = {
            ...p.competitions.cups[0],
            totalSlots: 2,
            cupFormat: 'knockout',
            finalLegs: 'single_leg',
            qualificationRules: [
              {
                sourceType: 'manual_invite',
                positionFrom: 1,
                slotsCount: 2,
                entryStage: 'initial',
                priority: 0,
              },
            ],
            scheduleConfig: {
              startTrigger: 'manual',
              roundDateModel: 'fixed',
              roundDurationDays: 7,
              autoOpenNextRound: true,
            } as unknown as (typeof p.competitions.cups)[0]['scheduleConfig'],
          };
          return p;
        },
      ],
      [
        'CMP-CAL-02: liga de 2 clubes turno único (totalCycles === 1) com roundDateModel=recurrent',
        () => {
          const p = buildValidDeployPayload();
          p.setup.selectedClubIds = ['20', '21'];
          p.competitions.leagues[0] = {
            ...p.competitions.leagues[0],
            clubsCount: 2,
            clubIds: ['20', '21'],
            leagueFormat: 'points',
            format: 'single',
            scheduleConfig: {
              startTrigger: 'manual',
              roundDateModel: 'recurrent',
              roundOpeningWeekdays: ['mon'],
              autoOpenNextRound: false,
            } as unknown as (typeof p.competitions.leagues)[0]['scheduleConfig'],
          };
          return p;
        },
      ],
      [
        'CMP-CAL-02: liga de 2 clubes turno único (totalCycles === 1) com fixed e autoOpenNextRound=true',
        () => {
          const p = buildValidDeployPayload();
          p.setup.selectedClubIds = ['20', '21'];
          p.competitions.leagues[0] = {
            ...p.competitions.leagues[0],
            clubsCount: 2,
            clubIds: ['20', '21'],
            leagueFormat: 'points',
            format: 'single',
            scheduleConfig: {
              startTrigger: 'manual',
              roundDateModel: 'fixed',
              roundDurationDays: 7,
              autoOpenNextRound: true,
            } as unknown as (typeof p.competitions.leagues)[0]['scheduleConfig'],
          };
          return p;
        },
      ],
      [
        'CMP-QLF-02: missingOriginContingency inválido no DeployCupDto',
        () => {
          const p = buildValidDeployPayload();
          p.competitions.cups[0] = {
            ...p.competitions.cups[0],
            missingOriginContingency: 'INVALID' as unknown as 'SKIP',
          };
          return p;
        },
      ],
    ];

    for (const [, makeBad] of invalidCompetitionCases) {
      await expect(
        validationPipe.transform(makeBad(), {
          type: 'body',
          metatype: DeployFederationRequestDto,
        }),
      ).rejects.toBeInstanceOf(BadRequestException);
    }

    // Caminho feliz CMP-QLF-02 / CMP-CAL-02: missingOriginContingency null/undefined/SKIP/MANUAL/RANDOM,
    // Supercopa jogo único (fixed + autoOpen=false, manual, none) e Final Ida e Volta (two_legs + recurrent + autoOpen=true)
    const validContingencies: Array<
      'SKIP' | 'MANUAL' | 'RANDOM' | null | undefined
    > = [undefined, null, 'SKIP', 'MANUAL', 'RANDOM'];
    for (const contingency of validContingencies) {
      const p = buildValidDeployPayload();
      p.competitions.cups[0] = {
        ...p.competitions.cups[0],
        totalSlots: 2,
        cupFormat: 'knockout',
        finalLegs: 'single_leg',
        missingOriginContingency: contingency as unknown as 'SKIP',
        qualificationRules: [
          {
            sourceType: 'manual_invite',
            positionFrom: 1,
            slotsCount: 2,
            entryStage: 'initial',
            priority: 0,
          },
        ],
        scheduleConfig: {
          startTrigger: 'manual',
          roundDateModel: 'fixed',
          roundDurationDays: 5,
          autoOpenNextRound: false,
        } as unknown as (typeof p.competitions.cups)[0]['scheduleConfig'],
      };
      const transformed: unknown = await validationPipe.transform(p, {
        type: 'body',
        metatype: DeployFederationRequestDto,
      });
      expect(transformed).toBeInstanceOf(DeployFederationRequestDto);
    }

    for (const model of ['manual', 'none'] as const) {
      const p = buildValidDeployPayload();
      p.competitions.cups[0] = {
        ...p.competitions.cups[0],
        totalSlots: 2,
        cupFormat: 'knockout',
        finalLegs: 'single_leg',
        qualificationRules: [
          {
            sourceType: 'manual_invite',
            positionFrom: 1,
            slotsCount: 2,
            entryStage: 'initial',
            priority: 0,
          },
        ],
        scheduleConfig: {
          startTrigger: 'manual',
          roundDateModel: model,
          autoOpenNextRound: false,
        } as unknown as (typeof p.competitions.cups)[0]['scheduleConfig'],
      };
      const transformed: unknown = await validationPipe.transform(p, {
        type: 'body',
        metatype: DeployFederationRequestDto,
      });
      expect(transformed).toBeInstanceOf(DeployFederationRequestDto);
    }

    const twoLegFinalPayload = buildValidDeployPayload();
    twoLegFinalPayload.competitions.cups[0] = {
      ...twoLegFinalPayload.competitions.cups[0],
      totalSlots: 2,
      cupFormat: 'knockout',
      finalLegs: 'two_legs',
      qualificationRules: [
        {
          sourceType: 'manual_invite',
          positionFrom: 1,
          slotsCount: 2,
          entryStage: 'initial',
          priority: 0,
        },
      ],
      scheduleConfig: {
        startTrigger: 'manual',
        roundDateModel: 'recurrent',
        roundOpeningWeekdays: ['wed'],
        autoOpenNextRound: true,
      } as unknown as (typeof twoLegFinalPayload.competitions.cups)[0]['scheduleConfig'],
    };
    const transformedTwoLegs: unknown = await validationPipe.transform(
      twoLegFinalPayload,
      {
        type: 'body',
        metatype: DeployFederationRequestDto,
      },
    );
    expect(transformedTwoLegs).toBeInstanceOf(DeployFederationRequestDto);
  });

  it('FIN-SAL-01 / FIN-ROL-01 / FIN-MOE-01 / FIN-VAL-01 / FIN-LED-03: valida bordas financeiras sem float e cobertura OVR 1..99', async () => {
    const invalidFinanceCases: Array<() => Record<string, unknown>> = [
      () => {
        const p = buildValidDeployPayload();
        p.finances.currencyPreset = 'BTC';
        return p;
      },
      () => {
        const p = buildValidDeployPayload();
        p.finances.currencySymbol = '   ';
        return p;
      },
      () => {
        const p = buildValidDeployPayload();
        p.finances.seasonRolloverMode = 'reset';
        return p;
      },
      () => {
        const p = buildValidDeployPayload();
        p.finances.salaryBillingCycle = 'season_upfront';
        return p;
      },
      () => {
        const p = buildValidDeployPayload();
        p.finances.singleBudget = 0;
        return p;
      },
      () => {
        const p = buildValidDeployPayload();
        p.finances.seasonInjection = 0;
        return p;
      },
      () => {
        const p = buildValidDeployPayload();
        p.finances.ovrSalaryTiers = [
          { id: 't1', minOverall: 60, maxOverall: 99, salaryPerRound: 100_000 },
        ];
        return p;
      },
      () => {
        const p = buildValidDeployPayload();
        p.finances.ovrReferenceValueTiers = [
          { id: 'r1', minOverall: 1, maxOverall: 99, referenceValue: 0 },
        ];
        return p;
      },
      () => {
        const p = buildValidDeployPayload();
        p.finances.marketPurchaseTaxPercent = 2.5;
        return p;
      },
      () => {
        const p = buildValidDeployPayload();
        p.finances.marketPurchaseTaxPercent = 0;
        return p;
      },
      () => {
        const p = buildValidDeployPayload();
        p.finances.playerReleaseRefundPercent = 4;
        return p;
      },
      () => {
        const p = buildValidDeployPayload();
        p.finances.fixedRoundRevenueAmount = 0;
        return p;
      },
      () => {
        const p = buildValidDeployPayload();
        p.finances.divisionBudgets = { 'league-serie-a': -10 };
        return p;
      },
      () => {
        const p = buildValidDeployPayload();
        p.finances.positionPrizesByDivision = {
          'league-serie-a': [
            { id: 'p1', positionFrom: 1, positionTo: 1, amount: 0 },
          ],
        };
        return p;
      },
    ];

    for (const makeBad of invalidFinanceCases) {
      await expect(
        validationPipe.transform(makeBad(), {
          type: 'body',
          metatype: DeployFederationRequestDto,
        }),
      ).rejects.toBeInstanceOf(BadRequestException);
    }
  });

  it('MAT-RPT-01 / MAT-PRZ-01 / MAT-DIS-01 / TRN-EVO-01 / MKT-TRF-02 / DRF-CFG-01: valida bordas de operações e draft', async () => {
    const invalidOpsAndDraftCases: Array<() => Record<string, unknown>> = [
      () => {
        const p = buildValidDeployPayload();
        p.operations.approvalMode = 'auto_immediate';
        return p;
      },
      () => {
        const p = buildValidDeployPayload();
        p.operations.resultDetailLevel = 'score_goals_assists';
        return p;
      },
      () => {
        const p = buildValidDeployPayload();
        p.operations.resultDetailLevel = 'score_and_scorers';
        p.operations.playerRatingsMode = 'optional';
        p.operations.yellowCardSuspensionEnabled = false;
        p.operations.redCardSuspensionEnabled = false;
        return p;
      },
      () => {
        const p = buildValidDeployPayload();
        p.operations.conflictResolver = 'admin_or_moderator';
        return p;
      },
      () => {
        const p = buildValidDeployPayload();
        p.operations.registerMode = 'admin';
        p.operations.autoConfirmMatchingScore = false;
        p.operations.expireAction = 'auto_wo';
        return p;
      },
      () => {
        const p = buildValidDeployPayload();
        p.operations.postRoundGraceHours = 25;
        return p;
      },
      () => {
        const p = buildValidDeployPayload();
        p.operations.expireExtendHours = 73;
        return p;
      },
      () => {
        const p = buildValidDeployPayload();
        p.operations.cardCountScope = 'federation_wide';
        p.operations.yellowCardResetMode = 'each_knockout_phase';
        return p;
      },
      () => {
        const p = buildValidDeployPayload();
        p.operations.trainingProgressBy = 'calendar_week';
        return p;
      },
      () => {
        const p = buildValidDeployPayload();
        p.operations.trainingClubSlotLimit = 7;
        return p;
      },
      () => {
        const p = buildValidDeployPayload();
        p.operations.maxAttributeCap = 84;
        return p;
      },
      () => {
        const p = buildValidDeployPayload();
        p.operations.trainingAllowStats = false;
        p.operations.trainingAllowSpecialSkills = false;
        p.operations.trainingAllowPositions = false;
        return p;
      },
      () => {
        const p = buildValidDeployPayload();
        p.operations.directProposalApprovalMode =
          'admin_or_moderator_after_accept';
        return p;
      },
      () => {
        const p = buildValidDeployPayload();
        p.operations.directProposalsEnabled = false;
        p.operations.loansEnabled = true;
        return p;
      },
      () => {
        const p = buildValidDeployPayload();
        p.operations.transferWindows = [
          {
            id: 'w-bad',
            name: 'Janela Inválida',
            openType: 'date',
            openDateTime: '2027-02-10T10:00',
            closeType: 'date',
            closeDateTime: '2027-02-15T10:00:00Z',
          } as unknown as (typeof p.operations.transferWindows)[number],
        ];
        return p;
      },
      () => {
        const p = buildValidDeployPayload();
        p.draft.seed = '   ';
        return p;
      },
      () => {
        const p = buildValidDeployPayload();
        p.draft.seed = 'S'.repeat(41);
        return p;
      },
      () => {
        const p = buildValidDeployPayload();
        p.draft.timeoutPolicy = 'skip_turn';
        return p;
      },
      () => {
        const p = buildValidDeployPayload();
        p.draft.surplusPolicy = 'excluded';
        return p;
      },
      () => {
        const p = buildValidDeployPayload();
        p.draft.fixedOpeningBid = 0;
        return p;
      },
    ];

    for (const makeBad of invalidOpsAndDraftCases) {
      await expect(
        validationPipe.transform(makeBad(), {
          type: 'body',
          metatype: DeployFederationRequestDto,
        }),
      ).rejects.toBeInstanceOf(BadRequestException);
    }
  });

  it('rejeita ausência (undefined), null em campos @IsOptionalNonNull, arrays malformados em @ValidateNested, overallRules inválidas com path exato e valida ListPublicFederationsQueryDto', async () => {
    await expect(
      validationPipe.transform(
        { manifestFingerprint: 'ONLY-HASH' },
        { type: 'body', metatype: DeployFederationRequestDto },
      ),
    ).rejects.toBeInstanceOf(BadRequestException);

    // Regressão Crítico #1: null explícito em campos opcionais não-anuláveis nunca pode passar
    const nullBypassCases: Array<() => Record<string, unknown>> = [
      () => {
        const p = buildValidDeployPayload();
        return { ...p, identity: { ...p.identity, timezone: null } };
      },
      () => {
        const p = buildValidDeployPayload();
        return {
          ...p,
          competitions: {
            ...p.competitions,
            leagues: [{ ...p.competitions.leagues[0], scheduleConfig: null }],
          },
        };
      },
      () => {
        const p = buildValidDeployPayload();
        return { ...p, finances: { ...p.finances, singleBudget: null } };
      },
      () => {
        const p = buildValidDeployPayload();
        return { ...p, draft: { ...p.draft, openingBidMode: null } };
      },
      () => {
        const p = buildValidDeployPayload();
        return {
          ...p,
          setup: { ...p.setup, overallRules: [null] },
        };
      },
      () => {
        const p = buildValidDeployPayload();
        return {
          ...p,
          setup: { ...p.setup, overallRules: ['invalid-item'] },
        };
      },
    ];

    for (const makeBad of nullBypassCases) {
      await expect(
        validationPipe.transform(makeBad(), {
          type: 'body',
          metatype: DeployFederationRequestDto,
        }),
      ).rejects.toBeInstanceOf(BadRequestException);
    }

    const bad = buildValidDeployPayload();
    bad.setup.overallRules[0].range.max = 120;

    let caught: unknown;
    try {
      await validationPipe.transform(bad, {
        type: 'body',
        metatype: DeployFederationRequestDto,
      });
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(BadRequestException);
    const response = (caught as BadRequestException).getResponse() as {
      code: string;
      message: string;
    };
    expect(response.code).toBe('VALIDATION_ERROR');
    expect(response.message).toContain('setup.overallRules[0].range.max');

    const queryAll = (await validationPipe.transform(
      { status: 'all', search: 'Liga' },
      { type: 'query', metatype: ListPublicFederationsQueryDto },
    )) as ListPublicFederationsQueryDto;
    expect(queryAll.status).toBe('all');

    await expect(
      validationPipe.transform(
        { status: 'unknown_status' },
        { type: 'query', metatype: ListPublicFederationsQueryDto },
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('FIN-VAL-01 / FIN-PRZ-01 / MAT-RPT-01 / MKT-TRF-02 / DRF-CFG-01: bloqueia contratos cruzados (A09-08, A10-03, A10-07, A11-03), chaves __proto__, sobreposição de prêmios/janelas e bordas extras', async () => {
    const crossAndEdgeCases: Array<() => Record<string, unknown>> = [
      // A10-03: piso % OVR sem tabela OVR ativa
      () => {
        const p = buildValidDeployPayload();
        p.finances.ovrReferenceValueEnabled = false;
        p.draft.openingBidMode = 'fixed';
        p.operations.minTransferPriceMode = 'ovr_reference_pct';
        return p;
      },
      // A10-03 / A11-03: opening_auction % OVR sem tabela OVR ativa
      () => {
        const p = buildValidDeployPayload();
        p.finances.ovrReferenceValueEnabled = false;
        p.operations.minTransferPriceMode = 'none';
        p.draft.openingBidMode = 'ovr_reference_pct';
        return p;
      },
      // A09-08: Artilheiro ativo em score_only
      () => {
        const p = buildValidDeployPayload();
        p.operations.resultDetailLevel = 'score_only';
        p.operations.playerRatingsMode = 'off';
        p.operations.yellowCardSuspensionEnabled = false;
        p.operations.redCardSuspensionEnabled = false;
        return p;
      },
      // A09-08: Maior Nota Média ativo sem playerRatingsMode = 'required'
      () => {
        const p = buildValidDeployPayload();
        p.finances.highestAvgRatingPrizeEnabled = true;
        p.finances.highestAvgRatingPrizeAmount = 1_000_000;
        p.operations.playerRatingsMode = 'optional';
        return p;
      },
      // A09-08: override custom de Fair Play em copa fora de full_with_cards
      () => {
        const p = buildValidDeployPayload();
        p.operations.resultDetailLevel = 'score_and_scorers';
        p.operations.playerRatingsMode = 'off';
        p.operations.yellowCardSuspensionEnabled = false;
        p.operations.redCardSuspensionEnabled = false;
        p.finances.individualPrizeOverridesByCompetition = {
          'cup-nacional': {
            mode: 'custom',
            topScorerPrizeEnabled: false,
            topScorerPrizeAmount: 0,
            bestGoalkeeperPrizeEnabled: false,
            bestGoalkeeperPrizeAmount: 0,
            fairPlayPrizeEnabled: true,
            fairPlayPrizeAmount: 500_000,
            topAssisterPrizeEnabled: false,
            topAssisterPrizeAmount: 0,
            mostMotmsPrizeEnabled: false,
            mostMotmsPrizeAmount: 0,
            highestAvgRatingPrizeEnabled: false,
            highestAvgRatingPrizeAmount: 0,
          },
        };
        return p;
      },
      // A10-07: transferWindow por rodada apontando para copa knockout direto
      () => {
        const p = buildValidDeployPayload();
        p.operations.transferWindows = [
          {
            id: 'w-ko',
            name: 'Janela Copa KO',
            openType: 'competition_round',
            openCompetitionId: 'cup-nacional',
            openRound: 1,
            closeType: 'competition_round',
            closeCompetitionId: 'cup-nacional',
            closeRound: 2,
          },
        ];
        return p;
      },
      // A10-07: transferWindow por rodada acima do totalRounds real da liga (4 clubes ida-volta = 6 rodadas -> 7 falha)
      () => {
        const p = buildValidDeployPayload();
        p.operations.transferWindows = [
          {
            id: 'w-over',
            name: 'Janela Estourada',
            openType: 'competition_round',
            openCompetitionId: 'league-serie-a',
            openRound: 5,
            closeType: 'competition_round',
            closeCompetitionId: 'league-serie-a',
            closeRound: 7,
          },
        ];
        return p;
      },
      // A10-07: sobreposição entre duas janelas por rodada da mesma liga
      () => {
        const p = buildValidDeployPayload();
        p.operations.transferWindows = [
          {
            id: 'w1',
            name: 'Janela 1',
            openType: 'competition_round',
            openCompetitionId: 'league-serie-a',
            openRound: 1,
            closeType: 'competition_round',
            closeCompetitionId: 'league-serie-a',
            closeRound: 3,
          },
          {
            id: 'w2',
            name: 'Janela 2',
            openType: 'competition_round',
            openCompetitionId: 'league-serie-a',
            openRound: 3,
            closeType: 'competition_round',
            closeCompetitionId: 'league-serie-a',
            closeRound: 5,
          },
        ];
        return p;
      },
      // A10-07: sobreposição entre duas janelas por data
      () => {
        const p = buildValidDeployPayload();
        p.operations.transferWindows = [
          {
            id: 'w1',
            name: 'Janela D1',
            openType: 'date',
            openDateTime: '2027-02-01T10:00:00Z',
            closeType: 'date',
            closeDateTime: '2027-02-10T10:00:00Z',
          } as unknown as (typeof p.operations.transferWindows)[number],
          {
            id: 'w2',
            name: 'Janela D2',
            openType: 'date',
            openDateTime: '2027-02-09T10:00:00Z',
            closeType: 'date',
            closeDateTime: '2027-02-15T10:00:00Z',
          } as unknown as (typeof p.operations.transferWindows)[number],
        ];
        return p;
      },
      // A11-03: modo interativo (opening_auction) com executionTiming = 'pre_deploy'
      () => {
        const p = buildValidDeployPayload();
        p.draft.executionTiming = 'pre_deploy';
        return p;
      },
      // A11-03: manualClubOrder com duplicata
      () => {
        const p = buildValidDeployPayload();
        p.draft.manualClubOrder = ['20', '20'];
        return p;
      },
      // A11-03: allowPostDeployReroll = true com maxPostDeployRerolls = 0
      () => {
        const p = buildValidDeployPayload();
        p.draft.allowPostDeployReroll = true;
        p.draft.maxPostDeployRerolls = 0;
        return p;
      },
      // A06-03 / A06-04: copa groups_knockout sem groupsCount
      () => {
        const p = buildValidDeployPayload();
        p.competitions.cups[0].cupFormat = 'groups_knockout';
        return p;
      },
      // A06-03: all_federation com sourceCompetitionId preenchido
      () => {
        const p = buildValidDeployPayload();
        p.competitions.cups[0].qualificationRules = [
          {
            sourceType: 'all_federation',
            sourceCompetitionId: 'league-serie-a',
            positionFrom: 1,
            slotsCount: 4,
            entryStage: 'initial',
            priority: 0,
          },
        ] as unknown as (typeof p.competitions.cups)[0]['qualificationRules'];
        return p;
      },
      // A08-01: bônus global de partida sem nenhum escopo (leagues: false, cups: false)
      () => {
        const p = buildValidDeployPayload();
        p.finances.matchBonusAppliesTo = { leagues: false, cups: false };
        return p;
      },
      // A08-08: positionPrizesByDivision com sobreposição de posições
      () => {
        const p = buildValidDeployPayload();
        p.finances.positionPrizesByDivision = {
          'league-serie-a': [
            { id: 'p1', positionFrom: 1, positionTo: 2, amount: 10_000_000 },
            { id: 'p2', positionFrom: 2, positionTo: 3, amount: 5_000_000 },
          ],
        };
        return p;
      },
      // A08-01 / FIN-LED-03: valor monetário acima do teto 1_000_000_000_000
      () => {
        const p = buildValidDeployPayload();
        p.finances.singleBudget = 1_000_000_000_001;
        return p;
      },
      // A08-01: divisionMovementAdjustmentEnabled com promotionBonus e relegationPenalty = 0
      () => {
        const p = buildValidDeployPayload();
        p.finances.divisionMovementAdjustmentEnabled = true;
        p.finances.promotionBonus = 0;
        p.finances.relegationPenalty = 0;
        return p;
      },
      // A09-02: autoConfirmMatchingScore = true sob approvalMode = 'manual'
      () => {
        const p = buildValidDeployPayload();
        p.operations.approvalMode = 'manual';
        p.operations.autoConfirmMatchingScore = true;
        return p;
      },
      // A09-02: requireScoreScreenshot = true sob registerMode = 'admin'
      () => {
        const p = buildValidDeployPayload();
        p.operations.registerMode = 'admin';
        p.operations.autoConfirmMatchingScore = false;
        p.operations.requireScoreScreenshot = true;
        return p;
      },
      // Segurança #5: chave em branco em mapa de orçamento rejeitada via ValidationPipe
      () => {
        const p = buildValidDeployPayload();
        p.finances.divisionBudgets = {
          '   ': 10_000_000,
        };
        return p;
      },
      // DRF-CFG-01 / DRF-FIN-01: opening_auction sem openingBidMode informado
      () => {
        const p = buildValidDeployPayload();
        p.draft.draftMode = 'opening_auction';
        delete (p.draft as { openingBidMode?: string }).openingBidMode;
        return p;
      },
      // DRF-CFG-01 / DRF-FIN-01: opening_auction com openingBidMode='fixed' sem fixedOpeningBid
      () => {
        const p = buildValidDeployPayload();
        p.draft.draftMode = 'opening_auction';
        p.draft.openingBidMode = 'fixed';
        delete (p.draft as { fixedOpeningBid?: number }).fixedOpeningBid;
        return p;
      },
    ];

    for (const makeBad of crossAndEdgeCases) {
      await expect(
        validationPipe.transform(makeBad(), {
          type: 'body',
          metatype: DeployFederationRequestDto,
        }),
      ).rejects.toBeInstanceOf(BadRequestException);
    }

    // Segurança #5: defesa em profundidade contra chaves de protótipo (__proto__, constructor, prototype)
    // 1) Guardião puro isSafeRecordKey
    expect(isSafeRecordKey('__proto__')).toBe(false);
    expect(isSafeRecordKey('constructor')).toBe(false);
    expect(isSafeRecordKey('prototype')).toBe(false);
    expect(isSafeRecordKey('   ')).toBe(false);
    expect(isSafeRecordKey('__proto__')).toBe(false);
    expect(isSafeRecordKey(' __proto__ ')).toBe(false);
    expect(isSafeRecordKey('constructor')).toBe(false);
    expect(isSafeRecordKey(' constructor ')).toBe(false);
    expect(isSafeRecordKey('prototype')).toBe(false);
    expect(isSafeRecordKey(' prototype ')).toBe(false);
    expect(isSafeRecordKey('league-serie-a')).toBe(true);
    // 2) Validador @IsMonetaryIntRecord quando acionado diretamente sem o strip do ValidationPipe
    const directFinances = Object.assign(
      new DeployFinancesDto(),
      buildValidDeployPayload().finances,
    );
    directFinances.divisionBudgets = JSON.parse(
      '{"__proto__": 10000000, "prototype": 10000000}',
    ) as Record<string, number>;
    const directErrors = validateSync(directFinances);
    expect(directErrors.some((e) => e.property === 'divisionBudgets')).toBe(
      true,
    );

    // Verifica que IsValidatedRecordOf expõe caminho aninhado da propriedade inválida
    const badOverride = buildValidDeployPayload();
    (
      badOverride.finances.matchBonusOverridesByCompetition as Record<
        string,
        Record<string, unknown>
      >
    )['cup-nacional'] = {
      ...badOverride.finances.matchBonusOverridesByCompetition['cup-nacional'],
      winBonusAmount: 0,
    };
    let overrideError: unknown;
    try {
      await validationPipe.transform(badOverride, {
        type: 'body',
        metatype: DeployFederationRequestDto,
      });
    } catch (error) {
      overrideError = error;
    }
    expect(overrideError).toBeInstanceOf(BadRequestException);
    const errBody = (overrideError as BadRequestException).getResponse() as {
      message: string;
    };
    expect(errBody.message).toContain(
      'matchBonusOverridesByCompetition["cup-nacional"].winBonusAmount',
    );
  });

  it('A11-06: aceita payload válido omitindo manifestFingerprint (servidor é autoridade do SHA-256) e rejeita string > 64 chars', async () => {
    const withoutFingerprint = buildValidDeployPayload() as Record<
      string,
      unknown
    >;
    delete withoutFingerprint['manifestFingerprint'];
    const parsed: unknown = await validationPipe.transform(withoutFingerprint, {
      type: 'body',
      metatype: DeployFederationRequestDto,
    });
    expect(parsed).toBeInstanceOf(DeployFederationRequestDto);

    const tooLong = {
      ...buildValidDeployPayload(),
      manifestFingerprint: 'a'.repeat(65),
    };
    await expect(
      validationPipe.transform(tooLong, {
        type: 'body',
        metatype: DeployFederationRequestDto,
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });
});
