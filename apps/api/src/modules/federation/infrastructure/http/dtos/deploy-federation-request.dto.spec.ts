import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { DeployFederationRequestDto } from './deploy-federation-request.dto';
import { ListPublicFederationsQueryDto } from './list-public-federations-query.dto';

function buildValidDeployPayload() {
  return {
    identity: {
      name: 'Liga Legacy PES 6',
      slug: 'liga-legacy-pes-6',
      seasonName: 'Temporada 01',
      patchLabel: 'PES 6 Vanilla',
      description: 'Descrição da liga.',
      visibility: 'public',
      launchMode: 'open_registrations',
    },
    clubAssignment: {
      mode: 'self_pick',
      allowPreferenceList: true,
      restrictNewcomersToLowestDivision: false,
      hidePreDrawnRoster: true,
      respectDivisionsOnDraw: true,
      allowWaitlistWhenFull: true,
      allowSpectatorOrAdminWithoutClub: true,
    },
    setup: {
      optSnapshotId: 'snap-1',
      positionCounts: {
        goalkeepers: 2,
        defenders: 6,
        midfielders: 8,
        forwards: 4,
      },
      selectedClubIds: ['0', '1'],
      selectedPlayerIds: Array.from({ length: 24 }, (_, i) => String(i + 1)),
      overallRules: [{ id: 'r1', range: { min: 90, max: 99 }, quantity: 2 }],
      preAllocatedPlayers: [{ playerId: '1', allocatedClubId: '0' }],
    },
    competitions: {
      leagues: [
        {
          id: 'league-1',
          name: 'Série A',
          acronym: 'SRA',
          divisionLevel: 1,
          clubsCount: 2,
          color: '#9cff93',
          leagueFormat: 'points',
          format: 'round_trip',
          pointsWin: 3,
          pointsDraw: 1,
          pointsLoss: 0,
          tiebreakers: ['wins'],
          promotionSlots: 0,
          relegationSlots: 0,
        },
      ],
      cups: [],
    },
    finances: {
      budgetMode: 'platform_default',
      currencyPreset: 'EUR',
      currencySymbol: '€',
      rawConfig: { salariesEnabled: false },
    },
    operations: {
      rawConfig: { windowRegime: 'always_open' },
    },
    draft: {
      engineVersion: '1.0.0',
      draftMode: 'balanced_auto',
      executionTiming: 'pre_deploy',
      seed: 'SEED-1',
      isDrawLocked: false,
      rosterSnapshot: null,
      rawConfig: {},
    },
    manifestFingerprint: 'ABCD-1234-EFGH-5678',
    manifestSnapshot: { schemaVersion: '1.0.0' },
  };
}

describe('Federation HTTP DTOs', () => {
  it('aceita payload completo válido em DeployFederationRequestDto', async () => {
    const dto = plainToInstance(
      DeployFederationRequestDto,
      buildValidDeployPayload(),
    );
    const errors = await validate(dto);
    expect(errors).toHaveLength(0);
  });

  it('rejeita slug fora do padrão, nome curto, menos de 2 clubes e status de query inválido', async () => {
    const bad = buildValidDeployPayload();
    bad.identity.name = 'AB';
    bad.identity.slug = 'INVALID_SLUG!';
    bad.setup.selectedClubIds = ['0'];

    const dto = plainToInstance(DeployFederationRequestDto, bad);
    const errors = await validate(dto);
    expect(errors.length).toBeGreaterThanOrEqual(2);

    const badQuery = plainToInstance(ListPublicFederationsQueryDto, {
      status: 'unknown_status',
    });
    const queryErrors = await validate(badQuery);
    expect(queryErrors).toHaveLength(1);
  });

  it('rejeita divisionBudgets e clubBudgets com valores negativos, decimais, NaN ou strings', async () => {
    const valid = buildValidDeployPayload();
    const withValidMaps = plainToInstance(DeployFederationRequestDto, {
      ...valid,
      finances: {
        ...valid.finances,
        budgetMode: 'by_division',
        divisionBudgets: { 'league-1': 50_000_000 },
        clubBudgets: { '0': 0, '1': 12_500_000 },
      },
    });
    expect(await validate(withValidMaps)).toHaveLength(0);

    const invalidCases = [
      { 'league-1': -10 },
      { 'league-1': 12.5 },
      { 'league-1': Number.NaN },
      { 'league-1': Number.POSITIVE_INFINITY },
      { 'league-1': '50000' as unknown as number },
    ];

    for (const badMap of invalidCases) {
      const dto = plainToInstance(DeployFederationRequestDto, {
        ...valid,
        finances: {
          ...valid.finances,
          budgetMode: 'by_division',
          divisionBudgets: badMap,
          clubBudgets: badMap,
        },
      });
      const errors = await validate(dto);
      expect(errors.length).toBeGreaterThan(0);
    }
  });
});
