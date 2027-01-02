import {
  DEPLOY_MANIFEST_VERSION,
  buildCanonicalDeployManifest,
  canonicalJsonStringify,
  computeDeployRequestPayloadHash,
  computeSha256Hex,
  deriveFederationFormatLabel,
  deriveScheduleCadence,
  normalizeClubAssignmentPolicy,
  translateSeasonConfigsToRealUuids,
  type CanonicalManifestBuildInput,
  type ManifestCupInput,
  type ManifestDraftInput,
  type ManifestFinancesInput,
  type ManifestLeagueInput,
  type ManifestOperationsInput,
} from './deploy-manifest.service';

function makeBaseFinances(): ManifestFinancesInput {
  return {
    budgetMode: 'by_division',
    divisionBudgets: {
      'league-a': 80_000_000,
      'league-b': 50_000_000,
      'orphan-div': 99_000_000,
    },
    clubBudgets: { '0': 60_000_000 },
    currencyPreset: 'EUR',
    currencySymbol: '€',
    seasonRolloverMode: 'accumulate',
    seasonInjection: null,
    balanceCap: null,
    divisionMovementAdjustmentEnabled: true,
    promotionBonus: 5_000_000,
    relegationPenalty: 2_000_000,
    reserveBalanceOnBid: true,
    negativeBalanceMode: 'block',
    negativeBalanceLimit: 0,
    salariesEnabled: true,
    ovrSalaryTiers: [
      { id: 't1', minOverall: 80, maxOverall: 99, salaryPerRound: 150_000 },
      { id: 't2', minOverall: 1, maxOverall: 79, salaryPerRound: 25_000 },
    ],
    salaryBillingCycle: 'per_closed_round',
    loanSalaryPayer: 'receiving_club',
    salaryCapEnabled: false,
    salaryCapAmount: 0,
    salaryCapExceedAction: 'block_signings',
    salaryCapFineAmount: 0,
    salaryCapPointsDeduction: 0,
    winBonusEnabled: true,
    winBonusAmount: 500_000,
    drawBonusEnabled: false,
    drawBonusAmount: 0,
    goalScoredBonusEnabled: false,
    goalScoredBonusAmount: 0,
    cleanSheetBonusEnabled: false,
    cleanSheetBonusAmount: 0,
    lossPenaltyEnabled: true,
    lossPenaltyAmount: 200_000,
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
      'deleted-comp': {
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
        { id: 'p1', positionFrom: 1, positionTo: 1, amount: 15_000_000 },
      ],
      'orphan-div': [
        { id: 'p2', positionFrom: 1, positionTo: 1, amount: 5_000_000 },
      ],
    },
    cupPrizesEnabled: true,
    cupPrizesByCup: {
      'cup-1': {
        enabled: true,
        championAmount: 10_000_000,
        runnerUpAmount: 5_000_000,
        semifinalistAmount: 2_000_000,
      },
      'orphan-cup': {
        enabled: true,
        championAmount: 1_000_000,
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
    individualPrizeOverridesByCompetition: {
      'cup-1': {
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
      'ghost-comp': {
        mode: 'inherit',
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
  };
}

function makeBaseOperations(): ManifestOperationsInput {
  return {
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
        name: 'Janela de Meio',
        openType: 'competition_round',
        openCompetitionId: 'league-a',
        openRound: 1,
        openDateTime: '2026-12-01T00:00:00Z', // campo inativo deve virar null
        closeType: 'date',
        closeDateTime: '2026-12-20T18:30:00Z',
        closeCompetitionId: 'league-a', // campo inativo deve virar null
        closeRound: 2,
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
  };
}

function makeBaseDraft(): ManifestDraftInput {
  return {
    engineVersion: '1.0.0',
    configVersion: 1,
    draftMode: 'opening_auction',
    executionTiming: 'post_deploy',
    seed: '  SEED-2026  ',
    isDrawLocked: false,
    allowPostDeployReroll: false,
    maxPostDeployRerolls: 2,
    balanceOvrEnabled: true,
    maxOvrSpreadTenths: 15,
    clubOrderMode: 'manual',
    divisionPriority: 'lower_first',
    manualClubOrder: ['1', '0', '1'],
    surplusPolicy: 'free_agents',
    pickTimerSeconds: 90,
    timeoutPolicy: 'auto_pick_best_fit',
    openingBidMode: 'fixed',
    fixedOpeningBid: 2_000_000,
    minBidIncrement: 500_000,
    auctionLotTimerSeconds: 45,
    auctionAntiSnipingWindowSec: 10,
    auctionAntiSnipingExtensionSec: 15,
  };
}

describe('deploy-manifest.service', () => {
  it('CMP-CAL-02 / A07-05: deriva scheduleCadence para todos os modelos de calendário da liga principal', () => {
    expect(deriveScheduleCadence(null)).toBe('Sem datas fixas');
    expect(deriveScheduleCadence({ roundDateModel: 'none' })).toBe(
      'Sem datas fixas',
    );
    expect(deriveScheduleCadence({ roundDateModel: 'manual' })).toBe(
      'Manual por rodada',
    );
    expect(
      deriveScheduleCadence({ roundDateModel: 'fixed', roundDurationDays: 1 }),
    ).toBe('Diário');
    expect(
      deriveScheduleCadence({ roundDateModel: 'fixed', roundDurationDays: 7 }),
    ).toBe('Semanal (7d)');
    expect(
      deriveScheduleCadence({ roundDateModel: 'fixed', roundDurationDays: 14 }),
    ).toBe('Quinzenal (14d)');
    expect(
      deriveScheduleCadence({ roundDateModel: 'fixed', roundDurationDays: 3 }),
    ).toBe('A cada 3 dias');
    expect(
      deriveScheduleCadence({
        roundDateModel: 'recurrent',
        roundOpeningWeekdays: ['thu', 'mon'],
      }),
    ).toBe('Recorrente (Seg, Qui)');
    expect(
      deriveScheduleCadence({
        roundDateModel: 'recurrent',
        roundOpeningWeekdays: ['sat'],
      }),
    ).toBe('Semanal (Sáb)');
    expect(
      deriveScheduleCadence({
        roundDateModel: 'recurrent',
        roundOpeningWeekdays: ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'],
      }),
    ).toBe('Diário');
  });

  it('CMP-FMT-01 / T02-08: deriva formatLabel a partir das competições reais (pontos, Mata-Mata Final, divisões e copas)', () => {
    expect(deriveFederationFormatLabel([{ leagueFormat: 'points' }], [])).toBe(
      'Master Liga',
    );
    expect(
      deriveFederationFormatLabel(
        [{ leagueFormat: 'points' }, { leagueFormat: 'points' }],
        [{}],
      ),
    ).toBe('Master Liga (2 Div.) + 1 Copa');
    expect(
      deriveFederationFormatLabel([{ leagueFormat: 'points_knockout' }], []),
    ).toBe('Liga + Mata-Mata');
    expect(
      deriveFederationFormatLabel(
        [
          { leagueFormat: 'points_knockout' },
          { leagueFormat: 'points_knockout' },
        ],
        [{}, {}],
      ),
    ).toBe('Liga + Mata-Mata (2 Div.) + 2 Copas');
    expect(
      deriveFederationFormatLabel(
        [{ leagueFormat: 'points_knockout' }, { leagueFormat: 'points' }],
        [{}],
      ),
    ).toBe('Master Liga (Mista, 2 Div.) + 1 Copa');
  });

  it('FED-MEM-02 / FED-MEM-05 / A11-10: normaliza clubAssignmentPolicy para 1 divisão, multi-divisão, pre_deploy e post_deploy', () => {
    const base = {
      mode: 'club_draw' as const,
      allowPreferenceList: true,
      hidePreDrawnRoster: true,
      respectDivisionsOnDraw: true,
      allowWaitlistWhenFull: true,
      allowSpectatorOrAdminWithoutClub: false,
    };

    expect(
      normalizeClubAssignmentPolicy(base, {
        leaguesCount: 1,
        hasPreDeployAutoRoster: true,
      }),
    ).toEqual({
      mode: 'club_draw',
      allowPreferenceList: false,
      hidePreDrawnRoster: false,
      respectDivisionsOnDraw: false,
      drawMode: 'random_all',
      allowWaitlistWhenFull: true,
      allowSpectatorOrAdminWithoutClub: false,
    });

    expect(
      normalizeClubAssignmentPolicy(base, {
        leaguesCount: 2,
        hasPreDeployAutoRoster: false,
      }),
    ).toEqual({
      mode: 'club_draw',
      allowPreferenceList: false,
      hidePreDrawnRoster: false,
      respectDivisionsOnDraw: true,
      drawMode: 'division_pots',
      allowWaitlistWhenFull: true,
      allowSpectatorOrAdminWithoutClub: false,
    });

    expect(
      normalizeClubAssignmentPolicy(
        { ...base, mode: 'self_pick' },
        { leaguesCount: 2, hasPreDeployAutoRoster: false },
      ),
    ).toEqual({
      mode: 'self_pick',
      allowPreferenceList: false,
      hidePreDrawnRoster: false,
      respectDivisionsOnDraw: false,
      allowWaitlistWhenFull: true,
      allowSpectatorOrAdminWithoutClub: false,
    });

    expect(
      normalizeClubAssignmentPolicy(
        { ...base, mode: 'self_pick' },
        { leaguesCount: 2, hasPreDeployAutoRoster: true },
      ).hidePreDrawnRoster,
    ).toBe(true);

    expect(
      normalizeClubAssignmentPolicy(
        { ...base, mode: 'admin_assign' },
        { leaguesCount: 2, hasPreDeployAutoRoster: true },
      ),
    ).toEqual({
      mode: 'admin_assign',
      allowPreferenceList: true,
      hidePreDrawnRoster: false,
      respectDivisionsOnDraw: false,
      allowWaitlistWhenFull: true,
      allowSpectatorOrAdminWithoutClub: false,
    });
  });

  it('A11-06 / A11-09 / A08-11 / T04-02: gera manifestSnapshot canônico completo e SHA-256 determinístico 64 hex chars', () => {
    const leagues: ManifestLeagueInput[] = [
      {
        id: 'league-b',
        name: 'Série B',
        acronym: 'SRB',
        divisionLevel: 2,
        clubsCount: 2,
        clubIds: ['2', '3'],
        color: '#00e3fd',
        leagueFormat: 'points',
        format: 'round_trip',
      },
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
      },
    ];
    const cups: ManifestCupInput[] = [
      {
        id: 'cup-1',
        name: 'Supercopa',
        acronym: 'SUP',
        category: 'supercup',
        color: '#ffe333',
        totalSlots: 2,
        cupFormat: 'knockout',
      },
    ];

    const input: CanonicalManifestBuildInput = {
      identity: {
        name: 'Liga Teste',
        slug: 'liga-teste',
        seasonName: 'T1',
        patchLabel: 'PES 6',
        visibility: 'public',
        launchMode: 'open_registrations',
        timezone: 'America/Sao_Paulo',
        connectionType: 'PES6J',
      },
      clubAssignment: {
        mode: 'self_pick',
        allowPreferenceList: false,
        hidePreDrawnRoster: false,
        respectDivisionsOnDraw: false,
        allowWaitlistWhenFull: true,
        allowSpectatorOrAdminWithoutClub: true,
      },
      optSnapshot: { id: 'snap-1', sha256: 'a'.repeat(64), platform: 'pc_raw' },
      setup: {
        positionCounts: {
          goalkeepers: 1,
          defenders: 4,
          midfielders: 4,
          forwards: 2,
        },
        selectedClubIds: ['0', '1', '2', '3'],
        selectedPlayerIds: ['1', '2'],
        overallRules: [],
        preAllocatedPlayers: [{ playerId: '1', allocatedClubId: '0' }],
      },
      leagues,
      cups,
      finances: makeBaseFinances(),
      operations: makeBaseOperations(),
      draft: makeBaseDraft(),
      effectiveIsDrawLocked: false,
    };

    const resultA = buildCanonicalDeployManifest(input);
    const resultB = buildCanonicalDeployManifest({
      ...input,
      leagues: [...leagues].reverse(), // ordena sempre por divisionLevel ASC
    });

    expect(resultA.manifestFingerprint).toMatch(/^[0-9a-f]{64}$/);
    expect(resultA.manifestFingerprint).toBe(resultB.manifestFingerprint);
    expect(resultA.manifestSnapshot['manifestVersion']).toBe(
      DEPLOY_MANIFEST_VERSION,
    );
    expect(
      computeSha256Hex(canonicalJsonStringify(resultA.manifestSnapshot)),
    ).toBe(resultA.manifestFingerprint);

    // activeBonusCount contabiliza as 5 regras (incluindo lossPenaltyEnabled = true -> 2/5)
    const financesSnap = resultA.manifestSnapshot['finances'] as Record<
      string,
      unknown
    >;
    expect(financesSnap['activeBonusCount']).toBe(2);
    // Poda chaves órfãs em matchBonusOverridesByCompetition e cupPrizesByCup (sem semifinalistAmount em copa de 2 clubes)
    expect(
      Object.keys(
        financesSnap['matchBonusOverridesByCompetition'] as Record<
          string,
          unknown
        >,
      ),
    ).toEqual(['league-a']);
    expect(
      (
        (financesSnap['cupPrizesByCup'] as Record<string, unknown>)[
          'cup-1'
        ] as Record<string, unknown>
      )['semifinalistAmount'],
    ).toBeNull();

    // Sensível a alterações de disciplina / valores financeiros
    const resultModified = buildCanonicalDeployManifest({
      ...input,
      operations: { ...input.operations, yellowCardsThreshold: 5 },
    });
    expect(resultModified.manifestFingerprint).not.toBe(
      resultA.manifestFingerprint,
    );

    // computeDeployRequestPayloadHash determinístico independente da ordem de chaves
    const hash1 = computeDeployRequestPayloadHash({
      ownerUserId: 'u1',
      identity: { a: 1, b: 2 },
      clubAssignment: {},
      setup: {},
      competitions: {},
      finances: {},
      operations: {},
      draft: {},
    });
    const hash2 = computeDeployRequestPayloadHash({
      ownerUserId: 'u1',
      identity: { b: 2, a: 1 },
      clubAssignment: {},
      setup: {},
      competitions: {},
      finances: {},
      operations: {},
      draft: {},
    });
    expect(hash1).toMatch(/^[0-9a-f]{64}$/);
    expect(hash1).toBe(hash2);
  });

  it('A11-05 / A08-01 / A10-02 / T04-02 / T05-08: traduz 100% das chaves temporárias para UUIDs reais e limpa campos inativos', () => {
    const leagues: ManifestLeagueInput[] = [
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
      },
    ];
    const cups: ManifestCupInput[] = [
      {
        id: 'cup-1',
        name: 'Supercopa',
        acronym: 'SUP',
        category: 'supercup',
        color: '#ffe333',
        totalSlots: 2,
        cupFormat: 'knockout',
      },
    ];

    const translated = translateSeasonConfigsToRealUuids({
      snapshotId: 'snap-uuid-1',
      positionCounts: {
        goalkeepers: 1,
        defenders: 4,
        midfielders: 4,
        forwards: 2,
      },
      overallRules: [{ id: 'r1', range: { min: 80, max: 99 }, quantity: 2 }],
      selectedClubs: [
        { sourceClubId: '0', optClubIndex: 0, clubUuid: 'club-uuid-0' },
        { sourceClubId: '1', optClubIndex: 1, clubUuid: 'club-uuid-1' },
      ],
      selectedPlayers: [
        { sourcePlayerId: '10', optPlayerId: 10, playerUuid: 'player-uuid-10' },
        { sourcePlayerId: '20', optPlayerId: 20, playerUuid: 'player-uuid-20' },
      ],
      preAllocatedPlayers: [{ playerId: '10', allocatedClubId: '0' }],
      leagues,
      cups,
      competitionIdByTempId: new Map([
        ['league-a', 'comp-uuid-league-a'],
        ['cup-1', 'comp-uuid-cup-1'],
      ]),
      seriesIdByTempId: new Map([
        ['league-a', 'series-uuid-league-a'],
        ['cup-1', 'series-uuid-cup-1'],
      ]),
      finances: makeBaseFinances(),
      operations: makeBaseOperations(),
      draft: makeBaseDraft(),
      effectiveIsDrawLocked: true,
    });

    expect(translated.setupConfig['selectedClubIds']).toEqual([
      'club-uuid-0',
      'club-uuid-1',
    ]);
    expect(translated.setupConfig['preAllocatedPlayers']).toEqual([
      {
        playerId: 'player-uuid-10',
        allocatedClubId: 'club-uuid-0',
        optPlayerId: 10,
        optClubIndex: 0,
      },
    ]);

    expect(translated.financesConfig['divisionBudgets']).toEqual({
      'comp-uuid-league-a': 80_000_000,
    });
    expect(translated.financesConfig['clubBudgets']).toBeUndefined();
    expect(translated.financesConfig['positionPrizesByDivision']).toEqual({
      'comp-uuid-league-a': [
        { id: 'p1', positionFrom: 1, positionTo: 1, amount: 15_000_000 },
      ],
    });
    expect(translated.financesConfig['cupPrizesByCup']).toEqual({
      'comp-uuid-cup-1': {
        enabled: true,
        championAmount: 10_000_000,
        runnerUpAmount: 5_000_000,
        semifinalistAmount: null, // copa de 2 clubes não tem semifinais (T02-06)
      },
    });
    expect(
      Object.keys(
        translated.financesConfig['matchBonusOverridesByCompetition'] as Record<
          string,
          unknown
        >,
      ),
    ).toEqual(['comp-uuid-league-a']);
    expect(
      Object.keys(
        translated.financesConfig[
          'individualPrizeOverridesByCompetition'
        ] as Record<string, unknown>,
      ),
    ).toEqual(['comp-uuid-cup-1']);

    expect(translated.operationsConfig['transferWindows']).toEqual([
      {
        id: 'win-1',
        name: 'Janela de Meio',
        openType: 'competition_round',
        openDateTime: null,
        openCompetitionId: 'comp-uuid-league-a',
        openSeriesId: 'series-uuid-league-a',
        openRound: 1,
        closeType: 'date',
        closeDateTime: '2026-12-20T18:30:00.000Z',
        closeCompetitionId: null,
        closeSeriesId: null,
        closeRound: null,
      },
    ]);

    expect(translated.draftConfig['manualClubOrder']).toEqual([
      'club-uuid-1',
      'club-uuid-0',
    ]);
    expect(translated.draftConfig['isDrawLocked']).toBe(true);
    expect(translated.draftConfig['maxPostDeployRerolls']).toBe(0);
    expect(translated.draftConfig['minReservePerRemainingSlot']).toBe(
      2_000_000,
    );
    expect(translated.draftConfig['openingBidByOvrReference']).toBe(false);

    // Quando windowRegime != fixed_windows limpa transferWindows e windowTransferLimitsEnabled
    const alwaysOpenTranslated = translateSeasonConfigsToRealUuids({
      snapshotId: 'snap-uuid-1',
      positionCounts: {
        goalkeepers: 1,
        defenders: 4,
        midfielders: 4,
        forwards: 2,
      },
      overallRules: [],
      selectedClubs: [
        { sourceClubId: '0', optClubIndex: 0, clubUuid: 'club-uuid-0' },
      ],
      selectedPlayers: [],
      preAllocatedPlayers: [],
      leagues,
      cups,
      competitionIdByTempId: new Map([['league-a', 'comp-uuid-league-a']]),
      seriesIdByTempId: new Map([['league-a', 'series-uuid-league-a']]),
      finances: { ...makeBaseFinances(), budgetMode: 'by_club' },
      operations: { ...makeBaseOperations(), windowRegime: 'always_open' },
      draft: makeBaseDraft(),
      effectiveIsDrawLocked: false,
    });
    expect(alwaysOpenTranslated.operationsConfig['transferWindows']).toEqual(
      [],
    );
    expect(
      alwaysOpenTranslated.operationsConfig['windowTransferLimitsEnabled'],
    ).toBe(false);
    expect(alwaysOpenTranslated.financesConfig['economyEnabled']).toBe(true);
    expect(alwaysOpenTranslated.financesConfig['clubBudgets']).toEqual({
      'club-uuid-0': 60_000_000,
    });
  });

  it('A11-09 / MKT-TRF-02 / seguranca-de-aplicacao: exclui rosterSnapshot e campos extras (sem mass assignment), suporta janelas manual e bloqueia " __proto__ "', () => {
    const leagues: ManifestLeagueInput[] = [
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
      },
    ];
    const financesWithInjected = {
      ...makeBaseFinances(),
      salariesEnabled: false,
      positionPrizesEnabled: false,
      cupPrizesEnabled: false,
      injectedSecret: 'should-not-persist',
      matchBonusOverridesByCompetition: JSON.parse(
        '{" __proto__ ": {"mode": "disabled"}, "league-a": {"mode": "disabled", "winBonusEnabled": false, "winBonusAmount": 0, "drawBonusEnabled": false, "drawBonusAmount": 0, "goalScoredBonusEnabled": false, "goalScoredBonusAmount": 0, "cleanSheetBonusEnabled": false, "cleanSheetBonusAmount": 0, "lossPenaltyEnabled": false, "lossPenaltyAmount": 0}}',
      ) as ManifestFinancesInput['matchBonusOverridesByCompetition'],
    } as ManifestFinancesInput;
    const opsManualWindow: ManifestOperationsInput = {
      ...makeBaseOperations(),
      windowRegime: 'fixed_windows',
      transferWindows: [
        {
          id: 'win-manual',
          name: 'Janela Manual',
          openType: 'manual',
          closeType: 'manual',
        },
      ],
    };
    const draftWithSnapshot = {
      ...makeBaseDraft(),
      draftMode: 'balanced_auto' as const,
      executionTiming: 'pre_deploy' as const,
      rosterSnapshot: { clubs: [{ clubId: '0', playerIds: ['1'] }] },
    } as ManifestDraftInput;

    const manifest = buildCanonicalDeployManifest({
      identity: {
        name: 'Liga Segura',
        slug: 'liga-segura',
        seasonName: 'T1',
        patchLabel: 'PES 6',
        visibility: 'public',
        launchMode: 'open_registrations',
      },
      clubAssignment: {
        mode: 'self_pick',
        allowPreferenceList: false,
        hidePreDrawnRoster: false,
        respectDivisionsOnDraw: false,
        allowWaitlistWhenFull: true,
        allowSpectatorOrAdminWithoutClub: true,
      },
      optSnapshot: { id: 'snap-1', sha256: 'a'.repeat(64), platform: 'pc_raw' },
      setup: {
        positionCounts: {
          goalkeepers: 1,
          defenders: 4,
          midfielders: 4,
          forwards: 2,
        },
        selectedClubIds: ['0', '1'],
        selectedPlayerIds: ['1', '2'],
        overallRules: [],
        preAllocatedPlayers: [],
      },
      leagues,
      cups: [],
      finances: financesWithInjected,
      operations: opsManualWindow,
      draft: draftWithSnapshot,
      effectiveIsDrawLocked: true,
    });

    const draftSnap = manifest.manifestSnapshot['draft'] as Record<
      string,
      unknown
    >;
    const financesSnap = manifest.manifestSnapshot['finances'] as Record<
      string,
      unknown
    >;
    const opsSnap = manifest.manifestSnapshot['operations'] as Record<
      string,
      unknown
    >;

    expect(draftSnap['rosterSnapshot']).toBeUndefined();
    expect(draftSnap['openingBidMode']).toBeUndefined();
    expect(financesSnap['economyEnabled']).toBe(true);
    expect(financesSnap['injectedSecret']).toBeUndefined();
    expect(financesSnap['ovrSalaryTiers']).toEqual([]);
    expect(financesSnap['positionPrizesByDivision']).toBeUndefined();
    expect(financesSnap['cupPrizesByCup']).toBeUndefined();
    expect(
      Object.getPrototypeOf(financesSnap['matchBonusOverridesByCompetition']),
    ).toBe(Object.prototype);
    expect(
      Object.keys(
        financesSnap['matchBonusOverridesByCompetition'] as Record<
          string,
          unknown
        >,
      ),
    ).toEqual(['league-a']);
    expect(opsSnap['transferWindows']).toEqual([
      {
        id: 'win-manual',
        name: 'Janela Manual',
        openType: 'manual',
        openDateTime: null,
        openCompetitionId: null,
        openRound: null,
        closeType: 'manual',
        closeDateTime: null,
        closeCompetitionId: null,
        closeRound: null,
      },
    ]);
  });

  it('CMP-QLF-02 (7C-2): buildCanonicalDeployManifest preserva missingOriginContingency quando há origens pendentes na T1, normaliza para null sem pendências e reflete a escolha no manifestFingerprint', () => {
    const leagues: ManifestLeagueInput[] = [
      {
        id: 'league-a',
        name: 'Série A',
        acronym: 'SRA',
        divisionLevel: 1,
        clubsCount: 4,
        clubIds: ['0', '1', '2', '3'],
        color: '#9cff93',
        leagueFormat: 'points',
        format: 'round_trip',
        scheduleConfig: {
          startTrigger: 'manual',
          roundDateModel: 'fixed',
          roundDurationDays: 7,
          autoOpenNextRound: false,
        },
      },
    ];

    const buildForCup = (cup: ManifestCupInput) =>
      buildCanonicalDeployManifest({
        identity: {
          name: 'Liga Manifest',
          slug: 'liga-manifest',
          seasonName: 'T1',
          patchLabel: 'PES 6',
          visibility: 'public',
          launchMode: 'open_registrations',
        },
        clubAssignment: {
          mode: 'self_pick',
          allowPreferenceList: false,
          hidePreDrawnRoster: false,
          respectDivisionsOnDraw: false,
          allowWaitlistWhenFull: true,
          allowSpectatorOrAdminWithoutClub: true,
        },
        optSnapshot: {
          id: 'snap-1',
          sha256: 'a'.repeat(64),
          platform: 'pc_raw',
        },
        setup: {
          positionCounts: {
            goalkeepers: 1,
            defenders: 4,
            midfielders: 4,
            forwards: 2,
          },
          selectedClubIds: ['0', '1', '2', '3'],
          selectedPlayerIds: ['1', '2', '3', '4'],
          overallRules: [],
          preAllocatedPlayers: [],
        },
        leagues,
        cups: [cup],
        finances: makeBaseFinances(),
        operations: makeBaseOperations(),
        draft: makeBaseDraft(),
        effectiveIsDrawLocked: true,
      });

    const baseCup: ManifestCupInput = {
      id: 'cup-super',
      name: 'Supercopa',
      acronym: 'SUP',
      category: 'supercup',
      color: '#ffe333',
      totalSlots: 2,
      cupFormat: 'knockout',
      missingOriginContingency: 'SKIP',
      qualificationRules: [
        {
          sourceType: 'league_positions',
          sourceCompetitionId: 'league-a',
          positionFrom: 1,
          slotsCount: 1,
          entryStage: 'initial',
        },
        {
          sourceType: 'manual_invite',
          positionFrom: 1,
          slotsCount: 1,
          entryStage: 'initial',
        },
      ],
      scheduleConfig: {
        startTrigger: 'manual',
        roundDateModel: 'fixed',
        roundDurationDays: 7,
        autoOpenNextRound: false,
      },
    };

    const withSkip = buildForCup(baseCup);
    const withManual = buildForCup({
      ...baseCup,
      missingOriginContingency: 'MANUAL',
    });
    const withoutPending = buildForCup({
      ...baseCup,
      missingOriginContingency: 'SKIP',
      scheduleConfig: {
        startTrigger: 'after_competition',
        startReferenceCompetitionIds: ['league-a'],
        roundDateModel: 'fixed',
        roundDurationDays: 7,
        autoOpenNextRound: false,
      },
    });

    const extractContingency = (
      res: ReturnType<typeof buildCanonicalDeployManifest>,
    ) => {
      const comps = res.manifestSnapshot['competitions'] as {
        cups: Array<{ missingOriginContingency: string | null }>;
      };
      return comps.cups[0]?.missingOriginContingency;
    };

    expect(extractContingency(withSkip)).toBe('SKIP');
    expect(extractContingency(withManual)).toBe('MANUAL');
    expect(withSkip.manifestFingerprint).not.toBe(
      withManual.manifestFingerprint,
    );
    expect(extractContingency(withoutPending)).toBeNull();
  });
});
