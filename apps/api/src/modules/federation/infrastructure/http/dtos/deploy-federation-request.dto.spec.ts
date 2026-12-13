import 'reflect-metadata';
import { BadRequestException } from '@nestjs/common';
import { createGlobalValidationPipe } from 'src/shared/infrastructure/http/pipes/create-global-validation-pipe';
import {
  DeployFederationRequestDto,
  DeployOverallRuleDto,
} from './deploy-federation-request.dto';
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
      optSnapshotId: 'b3027144-e096-4da7-8943-148b8b643102',
      positionCounts: {
        goalkeepers: 3,
        defenders: 10,
        midfielders: 12,
        forwards: 7,
      },
      selectedClubIds: ['20', '21'],
      selectedPlayerIds: Array.from({ length: 64 }, (_, i) => String(i + 1)),
      overallRules: [
        { id: 'ovr-elite', range: { min: 90, max: 99 }, quantity: 2 },
        { id: 'ovr-great', range: { min: 85, max: 89 }, quantity: 4 },
        { id: 'ovr-good', range: { min: 80, max: 84 }, quantity: 4 },
        { id: 'ovr-common', range: { min: 70, max: 79 }, quantity: 6 },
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
          clubsCount: 2,
          color: '#9cff93',
          leagueFormat: 'points',
          format: 'round_trip',
          playoffQualifiers: 4,
          playoffLegs: 'two_legs',
          playoffFinalLegs: 'single_leg',
          pointsWin: 3,
          pointsDraw: 1,
          pointsLoss: 0,
          tiebreakers: ['wins', 'goal_diff'],
          promotionSlots: 0,
          promotionDestinationId: 'none',
          relegationSlots: 0,
          relegationDestinationId: 'none',
          promotionPlayoffSlots: 0,
          relegationPlayoffSlots: 0,
          scheduleConfig: {
            startTrigger: 'date',
            roundDurationDays: 7,
            autoOpenNextRound: false,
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
          totalSlots: 16,
          cupFormat: 'knockout',
          groupsCount: 4,
          advancePerGroup: 2,
          groupStageMatchFormat: 'round_trip',
          leagueStageQualifiers: 8,
          pointsWin: 3,
          pointsDraw: 1,
          pointsLoss: 0,
          knockoutLegs: 'two_legs',
          finalLegs: 'single_leg',
          knockoutTiebreak: 'extra_time_penalties',
          awayGoalsRule: false,
          seedingMode: 'seeded_ranking',
          thirdPlaceMatch: false,
          tiebreakers: ['wins'],
          qualificationRules: [
            {
              sourceType: 'league_positions',
              sourceCompetitionId: 'league-serie-a',
              positionFrom: 1,
              slotsCount: 2,
              entryStage: 'initial',
            },
            {
              sourceType: 'all_federation',
              positionFrom: 1,
              slotsCount: 2,
              entryStage: 'initial',
            },
          ],
          scheduleConfig: { startTrigger: 'after_round', startAfterRound: 4 },
        },
      ],
    },
    finances: {
      budgetMode: 'single_value',
      singleBudget: 100_000_000,
      divisionBudgets: { 'league-serie-a': 80_000_000 },
      clubBudgets: { '20': 100_000_000, '21': 100_000_000 },
      currencyPreset: 'EUR',
      currencySymbol: '€',
      rawConfig: {
        salariesEnabled: true,
        ovrSalaryTiers: [
          { id: 't1', minOverall: 90, maxOverall: 99, salaryPerRound: 500_000 },
        ],
      },
    },
    operations: {
      rawConfig: {
        windowRegime: 'fixed_windows',
        transferWindows: [{ id: 'w1', name: 'Janela 1' }],
      },
    },
    draft: {
      engineVersion: '1.0.0',
      draftMode: 'balanced_auto',
      executionTiming: 'pre_deploy',
      seed: 'LEGACY-2026-01',
      isDrawLocked: true,
      rosterSnapshot: {
        clubs: [
          {
            clubId: '20',
            playerIds: Array.from({ length: 32 }, (_, i) => String(i + 1)),
          },
          {
            clubId: '21',
            playerIds: Array.from({ length: 32 }, (_, i) => String(i + 33)),
          },
        ],
      },
      rawConfig: { draftMode: 'balanced_auto' },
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

  it('aceita payload completo realista do Wizard com overallRules, all_federation e rosterSnapshot', async () => {
    const transformed = (await validationPipe.transform(
      buildValidDeployPayload(),
      { type: 'body', metatype: DeployFederationRequestDto },
    )) as DeployFederationRequestDto;

    expect(transformed).toBeInstanceOf(DeployFederationRequestDto);
    expect(transformed.setup.overallRules).toHaveLength(4);
    expect(transformed.setup.overallRules[0]).toBeInstanceOf(
      DeployOverallRuleDto,
    );
    expect(transformed.setup.overallRules[0].range).toEqual({
      min: 90,
      max: 99,
    });
    expect(transformed.setup.overallRules[0].quantity).toBe(2);
    expect(transformed.clubAssignment.allowPreferenceList).toBe(true);

    // ADR 0004: restrictNewcomersToLowestDivision removido e rejeitado sob forbidNonWhitelisted
    const legacyPayload = buildValidDeployPayload();
    await expect(
      validationPipe.transform(
        {
          ...legacyPayload,
          clubAssignment: {
            ...legacyPayload.clubAssignment,
            restrictNewcomersToLowestDivision: true,
          },
        },
        { type: 'body', metatype: DeployFederationRequestDto },
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('aceita optSnapshotId, rosterSnapshot e manifestSnapshot nulos sob ValidationPipe global', async () => {
    const payload = buildValidDeployPayload();
    const nullablePayload = {
      ...payload,
      setup: { ...payload.setup, optSnapshotId: null },
      draft: { ...payload.draft, rosterSnapshot: null },
      manifestSnapshot: null,
    };

    const transformed = (await validationPipe.transform(nullablePayload, {
      type: 'body',
      metatype: DeployFederationRequestDto,
    })) as DeployFederationRequestDto;

    expect(transformed.setup.optSnapshotId).toBeNull();
    expect(transformed.draft.rosterSnapshot).toBeNull();
    expect(transformed.manifestSnapshot).toBeNull();
  });

  it('rejeita ausência (undefined) ou array vazio ([]) em campos @ValidateNested (prevenindo HTTP 500)', async () => {
    await expect(
      validationPipe.transform(
        { manifestFingerprint: 'ONLY-HASH' },
        { type: 'body', metatype: DeployFederationRequestDto },
      ),
    ).rejects.toBeInstanceOf(BadRequestException);

    const withArrayIdentity = {
      ...buildValidDeployPayload(),
      identity: [],
    };
    await expect(
      validationPipe.transform(withArrayIdentity, {
        type: 'body',
        metatype: DeployFederationRequestDto,
      }),
    ).rejects.toBeInstanceOf(BadRequestException);

    const withArrayRosterSnapshot = buildValidDeployPayload();
    await expect(
      validationPipe.transform(
        {
          ...withArrayRosterSnapshot,
          draft: { ...withArrayRosterSnapshot.draft, rosterSnapshot: [] },
        },
        { type: 'body', metatype: DeployFederationRequestDto },
      ),
    ).rejects.toBeInstanceOf(BadRequestException);

    const withMissingRange = buildValidDeployPayload();
    await expect(
      validationPipe.transform(
        {
          ...withMissingRange,
          setup: {
            ...withMissingRange.setup,
            overallRules: [{ id: 'ovr-1', quantity: 2 }],
          },
        },
        { type: 'body', metatype: DeployFederationRequestDto },
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('rejeita overallRules inválidas apontando o caminho exato no erro de validação', async () => {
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
  });

  it('valida limites exatos de identity, selectedPlayerIds, leagues e ListPublicFederationsQueryDto (incluindo status=all)', async () => {
    const boundaryCases = [
      () => {
        const p = buildValidDeployPayload();
        p.identity.name = 'AB'; // min - 1
        return p;
      },
      () => {
        const p = buildValidDeployPayload();
        p.identity.patchLabel = 'P'.repeat(49); // max + 1
        return p;
      },
      () => {
        const p = buildValidDeployPayload();
        p.identity.slug = 'INVALID_SLUG!';
        return p;
      },
      () => {
        const p = buildValidDeployPayload();
        p.setup.selectedClubIds = ['20']; // min - 1
        return p;
      },
      () => {
        const p = buildValidDeployPayload();
        p.setup.selectedPlayerIds = Array.from({ length: 21 }, (_, i) =>
          String(i + 1),
        ); // min - 1
        return p;
      },
      () => {
        const p = buildValidDeployPayload();
        p.competitions.leagues = []; // min - 1
        return p;
      },
    ];

    for (const makeBad of boundaryCases) {
      await expect(
        validationPipe.transform(makeBad(), {
          type: 'body',
          metatype: DeployFederationRequestDto,
        }),
      ).rejects.toBeInstanceOf(BadRequestException);
    }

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

  it('rejeita divisionBudgets e clubBudgets com valores negativos, decimais, NaN ou strings', async () => {
    const invalidCases = [
      { 'league-serie-a': -10 },
      { 'league-serie-a': 12.5 },
      { 'league-serie-a': Number.NaN },
      { 'league-serie-a': Number.POSITIVE_INFINITY },
      { 'league-serie-a': '50000' as unknown as number },
    ];

    for (const badMap of invalidCases) {
      const base = buildValidDeployPayload();
      await expect(
        validationPipe.transform(
          {
            ...base,
            finances: {
              ...base.finances,
              budgetMode: 'by_division',
              divisionBudgets: badMap,
              clubBudgets: badMap,
            },
          },
          { type: 'body', metatype: DeployFederationRequestDto },
        ),
      ).rejects.toBeInstanceOf(BadRequestException);
    }
  });
});
