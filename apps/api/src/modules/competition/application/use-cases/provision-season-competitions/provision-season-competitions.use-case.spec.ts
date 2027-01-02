import { Competition } from 'src/modules/competition/domain/entities/competition.entity';
import { CompetitionQualificationRule } from 'src/modules/competition/domain/entities/competition-qualification-rule.entity';
import { CompetitionStage } from 'src/modules/competition/domain/entities/competition-stage.entity';
import { CompetitionRepository } from 'src/modules/competition/domain/repositories/competition.repository';
import { DomainError } from 'src/shared/domain/errors/domain.error';
import { Random } from 'src/shared/domain/protocols/random.protocol';
import {
  ProvisionCupInput,
  ProvisionLeagueInput,
  ProvisionSeasonCompetitionsUseCase,
} from './provision-season-competitions.use-case';

describe('ProvisionSeasonCompetitionsUseCase', () => {
  let seq = 0;
  const createSeries = jest.fn();
  const createComps = jest.fn();
  const createStages = jest.fn();
  const createRules = jest.fn();
  const now = new Date('2026-12-27T12:00:00.000Z');

  const random: Random = {
    uuid: () => `uuid-${++seq}`,
    next: () => 0,
    nextInt: (min: number) => min,
    createSeeded: jest.fn(),
  };

  const useCase = new ProvisionSeasonCompetitionsUseCase(
    {
      createManySeries: createSeries,
      findSeriesByFederation: jest.fn(),
      createManyCompetitions: createComps,
      createManyStages: createStages,
      createManyQualificationRules: createRules,
      findById: jest.fn(),
      findManyBySeason: jest.fn(),
      findManyBySeasonIds: jest.fn(),
      updateCompetitionStatus: jest.fn(),
      updateStageStatus: jest.fn(),
    } as CompetitionRepository,
    random,
  );

  const makeLeague = (
    overrides: Partial<ProvisionLeagueInput> = {},
  ): ProvisionLeagueInput => ({
    id: 'league-a',
    name: 'Série A',
    acronym: 'SRA',
    divisionLevel: 1,
    clubsCount: 8,
    clubIds: ['c1', 'c2', 'c3', 'c4', 'c5', 'c6', 'c7', 'c8'],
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
    ...overrides,
  });

  const makeCup = (
    overrides: Partial<ProvisionCupInput> = {},
  ): ProvisionCupInput => ({
    id: 'cup-main',
    name: 'Copa Nacional',
    acronym: 'CPN',
    category: 'main',
    color: '#00e3fd',
    totalSlots: 8,
    cupFormat: 'knockout',
    knockoutLegs: 'two_legs',
    finalLegs: 'single_leg',
    knockoutTiebreak: 'extra_time_penalties',
    awayGoalsRule: false,
    seedingMode: 'seeded_ranking',
    thirdPlaceMatch: false,
    qualificationRules: [
      {
        sourceType: 'all_federation',
        positionFrom: 1,
        slotsCount: 8,
        entryStage: 'initial',
      },
    ],
    scheduleConfig: {
      startTrigger: 'after_round',
      startReferenceCompetitionId: 'league-a',
      startAfterRound: 4,
      roundDateModel: 'recurrent',
      roundOpeningWeekdays: ['mon', 'thu'],
      autoOpenNextRound: false,
    },
    ...overrides,
  });

  beforeEach(() => {
    jest.clearAllMocks();
    seq = 0;
  });

  it('CMP-DIV-01 / CMP-ZON-01 / CMP-QLF-01 / CMP-CAL-02 / PLT-TIM-01: provisiona pirâmide 2 divisões + Copa + Supercopa traduzindo referências para UUID/seriesId, preservando priority e limpando campos inativos', async () => {
    const leagueA = makeLeague({
      id: 'league-a',
      name: 'Série A',
      acronym: 'SRA',
      divisionLevel: 1,
      clubsCount: 8,
      clubIds: ['c1', 'c2', 'c3', 'c4', 'c5', 'c6', 'c7', 'c8'],
      relegationSlots: 2,
      relegationDestinationId: 'league-b',
      scheduleConfig: {
        startTrigger: 'date',
        startDateTime: '2027-01-10T20:00:00Z',
        roundDateModel: 'fixed',
        roundDurationDays: 7,
        autoOpenNextRound: true,
      },
    });
    const leagueB = makeLeague({
      id: 'league-b',
      name: 'Série B',
      acronym: 'SRB',
      divisionLevel: 2,
      clubsCount: 8,
      clubIds: ['c9', 'c10', 'c11', 'c12', 'c13', 'c14', 'c15', 'c16'],
      promotionSlots: 2,
      promotionDestinationId: 'league-a',
      relegationSlots: 0,
      scheduleConfig: {
        startTrigger: 'manual',
        startDateTime: '2025-01-01T00:00:00Z', // campo inativo deve ser limpo!
        roundDateModel: 'manual',
        roundDurationDays: 5, // campo inativo deve ser limpo!
        autoOpenNextRound: false,
      },
    });
    const copaNacional = makeCup({
      id: 'cup-nacional',
      name: 'Copa Nacional',
      acronym: 'CPN',
      totalSlots: 16,
      cupFormat: 'groups_knockout',
      groupsCount: 4,
      advancePerGroup: 2,
      groupStageMatchFormat: 'round_trip',
      missingOriginContingency: 'RANDOM',
      qualificationRules: [
        {
          sourceType: 'league_positions',
          sourceCompetitionId: 'league-a',
          positionFrom: 1,
          slotsCount: 4,
          entryStage: 'knockout_bye',
          priority: 0,
        },
        {
          sourceType: 'league_positions',
          sourceCompetitionId: 'league-a',
          positionFrom: 5,
          slotsCount: 4,
          entryStage: 'initial',
          priority: 1,
        },
        {
          sourceType: 'league_all',
          sourceCompetitionId: 'league-b',
          positionFrom: 1,
          slotsCount: 8,
          entryStage: 'initial',
          priority: 2,
        },
      ],
      scheduleConfig: {
        startTrigger: 'after_round',
        startReferenceCompetitionId: 'league-a',
        startAfterRound: 5,
        roundDateModel: 'recurrent',
        roundOpeningWeekdays: ['tue', 'fri'],
        autoOpenNextRound: true,
      },
    });
    const supercopa = makeCup({
      id: 'cup-super',
      name: 'Supercopa',
      acronym: 'SPC',
      category: 'supercup',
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
          sourceType: 'cup_champion',
          sourceCompetitionId: 'cup-nacional',
          positionFrom: 1,
          slotsCount: 1,
          entryStage: 'initial',
        },
      ],
      scheduleConfig: {
        startTrigger: 'after_competition',
        startReferenceCompetitionIds: ['league-a', 'cup-nacional'],
        roundDateModel: 'none',
        autoOpenNextRound: false,
      },
    });

    const result = await useCase.execute({
      federationId: 'fed-1',
      seasonId: 'season-1',
      leagues: [leagueB, leagueA], // ordem invertida de entrada deve ser ordenada por divisionLevel
      cups: [copaNacional, supercopa],
      createdAt: now,
    });

    expect(result.leaguesCount).toBe(2);
    expect(result.cupsCount).toBe(2);
    expect(result.divisions.map((d) => d.divisionLevel)).toEqual([1, 2]);
    expect(result.seriesIdByTempId.size).toBe(4);

    const persistedComps = (createComps.mock.calls[0] as [Competition[]])[0];
    const compLeagueA = persistedComps.find(
      (c) => c.sourceClientId === 'league-a',
    )!;
    const compLeagueB = persistedComps.find(
      (c) => c.sourceClientId === 'league-b',
    )!;
    const compCopa = persistedComps.find(
      (c) => c.sourceClientId === 'cup-nacional',
    )!;
    const compSuper = persistedComps.find(
      (c) => c.sourceClientId === 'cup-super',
    )!;

    // Destinos hierárquicos traduzidos
    expect(compLeagueA.relegationDestinationId).toBe(compLeagueB.id);
    expect(compLeagueB.promotionDestinationId).toBe(compLeagueA.id);

    // Campos inativos limpos em scheduleConfig da Série B
    expect(compLeagueB.scheduleConfig).toEqual({
      startTrigger: 'manual',
      roundDateModel: 'manual',
      autoOpenNextRound: false,
    });

    // Referência after_round traduzida para UUID + seriesId
    expect(compCopa.scheduleConfig).toEqual({
      startTrigger: 'after_round',
      startReferenceCompetitionId: compLeagueA.id,
      startReferenceSeriesId: compLeagueA.seriesId,
      startAfterRound: 5,
      roundDateModel: 'recurrent',
      roundOpeningWeekdays: ['tue', 'fri'],
      autoOpenNextRound: true,
      missingOriginContingency: 'RANDOM',
    });

    // Multi-origem after_competition traduzida para UUIDs + seriesIds; como todas as origens
    // encerram antes e nenhuma foi pulada (hasPendingOrigins = false), missingOriginContingency é omitido (CMP-QLF-02)
    expect(compSuper.scheduleConfig).toEqual({
      startTrigger: 'after_competition',
      startReferenceCompetitionIds: [compLeagueA.id, compCopa.id],
      startReferenceSeriesIds: [compLeagueA.seriesId, compCopa.seriesId],
      roundDateModel: 'none',
      autoOpenNextRound: false,
    });
    expect(compCopa.status).toBe('pending');
    expect(compSuper.status).toBe('pending');

    const persistedRules = (
      createRules.mock.calls[0] as [CompetitionQualificationRule[]]
    )[0];
    expect(persistedRules).toHaveLength(5);
    expect(persistedRules[0].entryStage).toBe('knockout_bye');
    expect(persistedRules[0].targetStageOrder).toBe(2);
    expect(persistedRules[0].priority).toBe(0);
    expect(persistedRules[4].sourceCompetitionId).toBe(compCopa.id);
    expect(persistedRules[4].sourceSeriesId).toBe(compCopa.seriesId);
  });

  it('CMP-DIV-01 / CMP-ZON-01: rejeita limites de divisões/copas, divisionLevel não-contíguo, nome/sigla duplicados, clubIds divergentes e violações hierárquicas de zonas', async () => {
    // 0 ligas
    await expect(
      useCase.execute({
        federationId: 'fed-1',
        seasonId: 'season-1',
        leagues: [],
        cups: [],
        createdAt: now,
      }),
    ).rejects.toBeInstanceOf(DomainError);

    // > 10 copas
    await expect(
      useCase.execute({
        federationId: 'fed-1',
        seasonId: 'season-1',
        leagues: [makeLeague()],
        cups: Array.from({ length: 11 }, (_, i) =>
          makeCup({ id: `cup-${i}`, name: `Copa ${i}`, acronym: `C${i}` }),
        ),
        createdAt: now,
      }),
    ).rejects.toBeInstanceOf(DomainError);

    // divisionLevel com lacuna (1, 3)
    await expect(
      useCase.execute({
        federationId: 'fed-1',
        seasonId: 'season-1',
        leagues: [
          makeLeague({ id: 'l1', name: 'A', acronym: 'SA', divisionLevel: 1 }),
          makeLeague({
            id: 'l3',
            name: 'C',
            acronym: 'SC',
            divisionLevel: 3,
            clubIds: ['c9', 'c10', 'c11', 'c12', 'c13', 'c14', 'c15', 'c16'],
          }),
        ],
        cups: [],
        createdAt: now,
      }),
    ).rejects.toBeInstanceOf(DomainError);

    // nome duplicado case-insensitive entre liga e copa
    await expect(
      useCase.execute({
        federationId: 'fed-1',
        seasonId: 'season-1',
        leagues: [makeLeague({ name: 'Copa Elite' })],
        cups: [makeCup({ name: 'copa elite' })],
        createdAt: now,
      }),
    ).rejects.toBeInstanceOf(DomainError);

    // sigla duplicada case-insensitive
    await expect(
      useCase.execute({
        federationId: 'fed-1',
        seasonId: 'season-1',
        leagues: [makeLeague({ acronym: 'LEG' })],
        cups: [makeCup({ acronym: 'leg' })],
        createdAt: now,
      }),
    ).rejects.toBeInstanceOf(DomainError);

    // clube duplicado em clubIds entre divisões
    await expect(
      useCase.execute({
        federationId: 'fed-1',
        seasonId: 'season-1',
        leagues: [
          makeLeague({ id: 'l1', name: 'A', acronym: 'SA', divisionLevel: 1 }),
          makeLeague({
            id: 'l2',
            name: 'B',
            acronym: 'SB',
            divisionLevel: 2,
            clubIds: ['c1', 'c10', 'c11', 'c12', 'c13', 'c14', 'c15', 'c16'],
          }),
        ],
        cups: [],
        createdAt: now,
      }),
    ).rejects.toBeInstanceOf(DomainError);

    // última divisão com relegationSlots > 0
    await expect(
      useCase.execute({
        federationId: 'fed-1',
        seasonId: 'season-1',
        leagues: [makeLeague({ relegationSlots: 1 })],
        cups: [],
        createdAt: now,
      }),
    ).rejects.toBeInstanceOf(DomainError);

    // inversão hierárquica (Série B promovendo para Série C)
    await expect(
      useCase.execute({
        federationId: 'fed-1',
        seasonId: 'season-1',
        leagues: [
          makeLeague({
            id: 'l1',
            name: 'Série A',
            acronym: 'SA',
            divisionLevel: 1,
            clubsCount: 4,
            clubIds: ['c1', 'c2', 'c3', 'c4'],
            relegationSlots: 1,
            relegationDestinationId: 'l2',
          }),
          makeLeague({
            id: 'l2',
            name: 'Série B',
            acronym: 'SB',
            divisionLevel: 2,
            clubsCount: 4,
            clubIds: ['c5', 'c6', 'c7', 'c8'],
            promotionSlots: 1,
            promotionDestinationId: 'l3', // inversão!
            relegationSlots: 1,
            relegationDestinationId: 'l3',
          }),
          makeLeague({
            id: 'l3',
            name: 'Série C',
            acronym: 'SC',
            divisionLevel: 3,
            clubsCount: 4,
            clubIds: ['c9', 'c10', 'c11', 'c12'],
            promotionSlots: 1,
            promotionDestinationId: 'l2',
          }),
        ],
        cups: [],
        createdAt: now,
      }),
    ).rejects.toBeInstanceOf(DomainError);

    // slots > 0 sem destino
    await expect(
      useCase.execute({
        federationId: 'fed-1',
        seasonId: 'season-1',
        leagues: [
          makeLeague({
            id: 'l1',
            name: 'Série A',
            acronym: 'SA',
            divisionLevel: 1,
            clubsCount: 4,
            clubIds: ['c1', 'c2', 'c3', 'c4'],
            relegationSlots: 1,
            relegationDestinationId: 'none',
          }),
          makeLeague({
            id: 'l2',
            name: 'Série B',
            acronym: 'SB',
            divisionLevel: 2,
            clubsCount: 4,
            clubIds: ['c5', 'c6', 'c7', 'c8'],
          }),
        ],
        cups: [],
        createdAt: now,
      }),
    ).rejects.toBeInstanceOf(DomainError);

    expect(createComps).not.toHaveBeenCalled();
  });

  it('CMP-QLF-01 / CMP-QLF-03: rejeita copas com totalSlots > federação, rules vazias, kind invertido, all_federation misturado, sobreposição estática, overflow e vagas abertas', async () => {
    // totalSlots > totalFederationClubs
    await expect(
      useCase.execute({
        federationId: 'fed-1',
        seasonId: 'season-1',
        leagues: [
          makeLeague({ clubsCount: 4, clubIds: ['c1', 'c2', 'c3', 'c4'] }),
        ],
        cups: [
          makeCup({
            totalSlots: 8,
            qualificationRules: [
              {
                sourceType: 'manual_invite',
                positionFrom: 1,
                slotsCount: 8,
                entryStage: 'initial',
              },
            ],
          }),
        ],
        createdAt: now,
      }),
    ).rejects.toBeInstanceOf(DomainError);

    // qualificationRules vazia
    await expect(
      useCase.execute({
        federationId: 'fed-1',
        seasonId: 'season-1',
        leagues: [makeLeague()],
        cups: [makeCup({ qualificationRules: [] })],
        createdAt: now,
      }),
    ).rejects.toBeInstanceOf(DomainError);

    // all_federation combinado com outra regra
    await expect(
      useCase.execute({
        federationId: 'fed-1',
        seasonId: 'season-1',
        leagues: [makeLeague()],
        cups: [
          makeCup({
            totalSlots: 8,
            qualificationRules: [
              {
                sourceType: 'all_federation',
                positionFrom: 1,
                slotsCount: 6,
                entryStage: 'initial',
              },
              {
                sourceType: 'manual_invite',
                positionFrom: 1,
                slotsCount: 2,
                entryStage: 'initial',
              },
            ],
          }),
        ],
        createdAt: now,
      }),
    ).rejects.toBeInstanceOf(DomainError);

    // kind invertido: cup_champion apontando para liga
    await expect(
      useCase.execute({
        federationId: 'fed-1',
        seasonId: 'season-1',
        leagues: [makeLeague()],
        cups: [
          makeCup({
            totalSlots: 2,
            qualificationRules: [
              {
                sourceType: 'cup_champion',
                sourceCompetitionId: 'league-a',
                positionFrom: 1,
                slotsCount: 2,
                entryStage: 'initial',
              },
            ],
          }),
        ],
        createdAt: now,
      }),
    ).rejects.toBeInstanceOf(DomainError);

    // sobreposição estática de posições da mesma liga
    await expect(
      useCase.execute({
        federationId: 'fed-1',
        seasonId: 'season-1',
        leagues: [makeLeague()],
        cups: [
          makeCup({
            totalSlots: 4,
            qualificationRules: [
              {
                sourceType: 'league_positions',
                sourceCompetitionId: 'league-a',
                positionFrom: 1,
                slotsCount: 2,
                entryStage: 'initial',
              },
              {
                sourceType: 'league_positions',
                sourceCompetitionId: 'league-a',
                positionFrom: 2,
                slotsCount: 2,
                entryStage: 'initial',
              },
            ],
          }),
        ],
        createdAt: now,
      }),
    ).rejects.toBeInstanceOf(DomainError);

    // vagas em aberto (allocatedSlots !== totalSlots)
    await expect(
      useCase.execute({
        federationId: 'fed-1',
        seasonId: 'season-1',
        leagues: [makeLeague()],
        cups: [
          makeCup({
            totalSlots: 8,
            qualificationRules: [
              {
                sourceType: 'league_positions',
                sourceCompetitionId: 'league-a',
                positionFrom: 1,
                slotsCount: 4,
                entryStage: 'initial',
              },
            ],
          }),
        ],
        createdAt: now,
      }),
    ).rejects.toBeInstanceOf(DomainError);

    // knockout_bye em copa knockout direto
    await expect(
      useCase.execute({
        federationId: 'fed-1',
        seasonId: 'season-1',
        leagues: [makeLeague()],
        cups: [
          makeCup({
            totalSlots: 4,
            cupFormat: 'knockout',
            qualificationRules: [
              {
                sourceType: 'league_positions',
                sourceCompetitionId: 'league-a',
                positionFrom: 1,
                slotsCount: 4,
                entryStage: 'knockout_bye',
              },
            ],
          }),
        ],
        createdAt: now,
      }),
    ).rejects.toBeInstanceOf(DomainError);

    expect(createRules).not.toHaveBeenCalled();
  });

  it('CMP-QLF-02 / CMP-CAL-02 / PLT-TIM-01: bloqueia ciclos DAG (qualificação, startTrigger e misto), data no passado, after_round em knockout e startAfterRound >= totalRounds', async () => {
    // Ciclo de qualificação: Copa A <-> Copa B
    await expect(
      useCase.execute({
        federationId: 'fed-1',
        seasonId: 'season-1',
        leagues: [makeLeague()],
        cups: [
          makeCup({
            id: 'cup-a',
            name: 'Copa A',
            acronym: 'CPA',
            totalSlots: 2,
            qualificationRules: [
              {
                sourceType: 'cup_champion',
                sourceCompetitionId: 'cup-b',
                positionFrom: 1,
                slotsCount: 2,
                entryStage: 'initial',
              },
            ],
            scheduleConfig: {
              startTrigger: 'manual',
              roundDateModel: 'none',
              autoOpenNextRound: false,
            },
          }),
          makeCup({
            id: 'cup-b',
            name: 'Copa B',
            acronym: 'CPB',
            totalSlots: 2,
            qualificationRules: [
              {
                sourceType: 'cup_champion',
                sourceCompetitionId: 'cup-a',
                positionFrom: 1,
                slotsCount: 2,
                entryStage: 'initial',
              },
            ],
            scheduleConfig: {
              startTrigger: 'manual',
              roundDateModel: 'none',
              autoOpenNextRound: false,
            },
          }),
        ],
        createdAt: now,
      }),
    ).rejects.toMatchObject({ code: 'COMPETITION_DEPENDENCY_CYCLE' });

    // Ciclo misto: Liga aguarda after_competition(Copa) enquanto Copa depende de league_positions(Liga)
    await expect(
      useCase.execute({
        federationId: 'fed-1',
        seasonId: 'season-1',
        leagues: [
          makeLeague({
            scheduleConfig: {
              startTrigger: 'after_competition',
              startReferenceCompetitionIds: ['cup-main'],
              roundDateModel: 'none',
              autoOpenNextRound: false,
            },
          }),
        ],
        cups: [
          makeCup({
            totalSlots: 4,
            qualificationRules: [
              {
                sourceType: 'league_positions',
                sourceCompetitionId: 'league-a',
                positionFrom: 1,
                slotsCount: 4,
                entryStage: 'initial',
              },
            ],
            scheduleConfig: {
              startTrigger: 'manual',
              roundDateModel: 'none',
              autoOpenNextRound: false,
            },
          }),
        ],
        createdAt: now,
      }),
    ).rejects.toMatchObject({ code: 'COMPETITION_DEPENDENCY_CYCLE' });

    // startTrigger = 'date' no passado (1ms antes de createdAt)
    await expect(
      useCase.execute({
        federationId: 'fed-1',
        seasonId: 'season-1',
        leagues: [
          makeLeague({
            scheduleConfig: {
              startTrigger: 'date',
              startDateTime: '2026-12-27T11:59:59Z',
              roundDateModel: 'none',
              autoOpenNextRound: false,
            },
          }),
        ],
        cups: [],
        createdAt: now,
      }),
    ).rejects.toMatchObject({ code: 'INVALID_COMPETITION_SCHEDULE' });

    // after_round apontando para Copa knockout direto (sem rodadas)
    await expect(
      useCase.execute({
        federationId: 'fed-1',
        seasonId: 'season-1',
        leagues: [
          makeLeague({
            scheduleConfig: {
              startTrigger: 'after_round',
              startReferenceCompetitionId: 'cup-main',
              startAfterRound: 1,
              roundDateModel: 'none',
              autoOpenNextRound: false,
            },
          }),
        ],
        cups: [
          makeCup({
            scheduleConfig: {
              startTrigger: 'manual',
              roundDateModel: 'none',
              autoOpenNextRound: false,
            },
          }),
        ],
        createdAt: now,
      }),
    ).rejects.toMatchObject({ code: 'INVALID_COMPETITION_SCHEDULE' });

    // after_round >= totalRounds (liga de 4 clubes turno único tem 3 rodadas -> maxAllowedRound = 2; 3 é rejeitado)
    await expect(
      useCase.execute({
        federationId: 'fed-1',
        seasonId: 'season-1',
        leagues: [
          makeLeague({
            clubsCount: 4,
            clubIds: ['c1', 'c2', 'c3', 'c4'],
            format: 'single',
          }),
        ],
        cups: [
          makeCup({
            totalSlots: 4,
            qualificationRules: [
              {
                sourceType: 'all_federation',
                positionFrom: 1,
                slotsCount: 4,
                entryStage: 'initial',
              },
            ],
            scheduleConfig: {
              startTrigger: 'after_round',
              startReferenceCompetitionId: 'league-a',
              startAfterRound: 3,
              roundDateModel: 'none',
              autoOpenNextRound: false,
            },
          }),
        ],
        createdAt: now,
      }),
    ).rejects.toMatchObject({ code: 'INVALID_COMPETITION_SCHEDULE' });

    expect(createComps).not.toHaveBeenCalled();
  });

  it('CMP-QLF-02 / CMP-CAL-02 / CMP-DIV-01 / PLT-TIM-01: permite copa pré-temporada com league_all antes da liga (sem falso ciclo DAG), after_round sobre copa 2 fases, borda startDateTime === createdAt e rejeita 1 rodada / > 140 clubes / mistura parcial de clubIds', async () => {
    // Regressão Crítico #2: Copa de Abertura usando league_all(Série A) enquanto Série A aguarda after_competition(Copa) -> VÁLIDO!
    // Regressão Crítico #3: Copa 2 (groups_knockout omitindo groupsCount -> default 4, 16/4 = 4/grupo -> 6 rodadas) usada como referência de after_round
    const res = await useCase.execute({
      federationId: 'fed-1',
      seasonId: 'season-1',
      leagues: [
        makeLeague({
          id: 'league-a',
          name: 'Série A',
          acronym: 'SRA',
          divisionLevel: 1,
          clubsCount: 16,
          clubIds: Array.from({ length: 16 }, (_, i) => `c${i + 1}`),
          scheduleConfig: {
            startTrigger: 'after_competition',
            startReferenceCompetitionIds: ['cup-opening'],
            roundDateModel: 'none',
            autoOpenNextRound: false,
          },
        }),
      ],
      cups: [
        makeCup({
          id: 'cup-opening',
          name: 'Copa de Abertura',
          acronym: 'CAB',
          totalSlots: 16,
          cupFormat: 'groups_knockout',
          advancePerGroup: 2,
          qualificationRules: [
            {
              sourceType: 'league_all',
              sourceCompetitionId: 'league-a',
              positionFrom: 1,
              slotsCount: 16,
              entryStage: 'initial',
            },
          ],
          scheduleConfig: {
            startTrigger: 'date',
            startDateTime: now.toISOString(), // borda exata === createdAt válida
            roundDateModel: 'fixed',
            roundDurationDays: 3,
            autoOpenNextRound: false,
          },
        }),
        makeCup({
          id: 'cup-parallel',
          name: 'Copa Paralela',
          acronym: 'CPL',
          totalSlots: 4,
          cupFormat: 'knockout',
          qualificationRules: [
            {
              sourceType: 'manual_invite',
              positionFrom: 1,
              slotsCount: 4,
              entryStage: 'initial',
            },
          ],
          scheduleConfig: {
            startTrigger: 'after_round',
            startReferenceCompetitionId: 'cup-opening',
            startAfterRound: 5, // 6 rodadas -> maxAllowedRound = 5
            roundDateModel: 'none',
            autoOpenNextRound: false,
          },
        }),
      ],
      createdAt: now,
    });
    expect(res.leaguesCount).toBe(1);
    expect(res.cupsCount).toBe(2);

    // Liga de 2 clubes turno único (1 rodada total) não suporta after_round (mensagem específica #12)
    await expect(
      useCase.execute({
        federationId: 'fed-1',
        seasonId: 'season-1',
        leagues: [
          makeLeague({
            clubsCount: 2,
            clubIds: ['c1', 'c2'],
            format: 'single',
            scheduleConfig: {
              startTrigger: 'manual',
              roundDateModel: 'fixed',
              roundDurationDays: 7,
              autoOpenNextRound: false,
            },
          }),
        ],
        cups: [
          makeCup({
            totalSlots: 2,
            qualificationRules: [
              {
                sourceType: 'all_federation',
                positionFrom: 1,
                slotsCount: 2,
                entryStage: 'initial',
              },
            ],
            scheduleConfig: {
              startTrigger: 'after_round',
              startReferenceCompetitionId: 'league-a',
              startAfterRound: 1,
              roundDateModel: 'none',
              autoOpenNextRound: false,
            },
          }),
        ],
        createdAt: now,
      }),
    ).rejects.toThrow(/apenas 1 rodada/);

    // Mistura parcial de clubIds entre ligas
    await expect(
      useCase.execute({
        federationId: 'fed-1',
        seasonId: 'season-1',
        leagues: [
          makeLeague({
            id: 'l1',
            name: 'Série A',
            acronym: 'SA',
            divisionLevel: 1,
            clubsCount: 4,
            clubIds: ['c1', 'c2', 'c3', 'c4'],
          }),
          makeLeague({
            id: 'l2',
            name: 'Série B',
            acronym: 'SB',
            divisionLevel: 2,
            clubsCount: 4,
            clubIds: undefined,
          }),
        ],
        cups: [],
        createdAt: now,
      }),
    ).rejects.toBeInstanceOf(DomainError);

    // > 140 clubes somados nas 5 divisões (5 x 30 = 150)
    await expect(
      useCase.execute({
        federationId: 'fed-1',
        seasonId: 'season-1',
        leagues: Array.from({ length: 5 }, (_, idx) =>
          makeLeague({
            id: `l-${idx + 1}`,
            name: `Série ${idx + 1}`,
            acronym: `S0${idx + 1}`,
            divisionLevel: idx + 1,
            clubsCount: 30,
            clubIds: Array.from({ length: 30 }, (_, c) => `club-${idx}-${c}`),
          }),
        ),
        cups: [],
        createdAt: now,
      }),
    ).rejects.toBeInstanceOf(DomainError);

    // all_federation com sourceCompetitionId preenchido rejeitado
    await expect(
      useCase.execute({
        federationId: 'fed-1',
        seasonId: 'season-1',
        leagues: [makeLeague()],
        cups: [
          makeCup({
            qualificationRules: [
              {
                sourceType: 'all_federation',
                sourceCompetitionId: 'league-a',
                positionFrom: 1,
                slotsCount: 8,
                entryStage: 'initial',
              },
            ],
          }),
        ],
        createdAt: now,
      }),
    ).rejects.toBeInstanceOf(DomainError);
  });

  it('CMP-QLF-02: exige missingOriginContingency explícito quando há origens pendentes na T1, omite quando não há e persiste status skipped inclusive em cascata', async () => {
    const leagueA = makeLeague();

    // 1. Rejeita undefined e null quando hasPendingOrigins === true (manual / date / after_round)
    for (const contingency of [undefined, null] as const) {
      await expect(
        useCase.execute({
          federationId: 'fed-1',
          seasonId: 'season-1',
          leagues: [leagueA],
          cups: [
            makeCup({
              id: 'cup-pending',
              totalSlots: 4,
              missingOriginContingency: contingency,
              qualificationRules: [
                {
                  sourceType: 'league_positions',
                  sourceCompetitionId: 'league-a',
                  positionFrom: 1,
                  slotsCount: 4,
                  entryStage: 'initial',
                },
              ],
              scheduleConfig: {
                startTrigger: 'manual',
                roundDateModel: 'fixed',
                roundDurationDays: 7,
                autoOpenNextRound: false,
              },
            }),
          ],
          createdAt: now,
        }),
      ).rejects.toMatchObject({ code: 'INVALID_COMPETITION_SCHEDULE' });
    }

    // 2. Cascata SKIP: copa dependente sem contingência explícita é rejeitada
    const cupOriginSkipped = makeCup({
      id: 'cup-orig',
      name: 'Copa Origem',
      acronym: 'CPO',
      totalSlots: 4,
      missingOriginContingency: 'SKIP',
      qualificationRules: [
        {
          sourceType: 'league_positions',
          sourceCompetitionId: 'league-a',
          positionFrom: 1,
          slotsCount: 4,
          entryStage: 'initial',
        },
      ],
      scheduleConfig: {
        startTrigger: 'date',
        startDateTime: '2027-01-10T20:00:00Z',
        roundDateModel: 'fixed',
        roundDurationDays: 7,
        autoOpenNextRound: false,
      },
    });
    await expect(
      useCase.execute({
        federationId: 'fed-1',
        seasonId: 'season-1',
        leagues: [leagueA],
        cups: [
          cupOriginSkipped,
          makeCup({
            id: 'cup-super',
            name: 'Supercopa',
            acronym: 'SUP',
            category: 'supercup',
            totalSlots: 2,
            missingOriginContingency: null,
            qualificationRules: [
              {
                sourceType: 'league_positions',
                sourceCompetitionId: 'league-a',
                positionFrom: 1,
                slotsCount: 1,
                entryStage: 'initial',
              },
              {
                sourceType: 'cup_champion',
                sourceCompetitionId: 'cup-orig',
                positionFrom: 1,
                slotsCount: 1,
                entryStage: 'initial',
              },
            ],
            scheduleConfig: {
              startTrigger: 'after_competition',
              startReferenceCompetitionIds: ['league-a', 'cup-orig'],
              roundDateModel: 'fixed',
              roundDurationDays: 7,
              autoOpenNextRound: false,
            },
          }),
        ],
        createdAt: now,
      }),
    ).rejects.toMatchObject({ code: 'INVALID_COMPETITION_SCHEDULE' });

    // 3. Cascata SKIP confirmada: ambas persistem status = 'skipped' e contingência 'SKIP';
    // outra dependente com 'MANUAL' persiste status = 'pending' e contingência 'MANUAL'
    await useCase.execute({
      federationId: 'fed-1',
      seasonId: 'season-1',
      leagues: [leagueA],
      cups: [
        cupOriginSkipped,
        makeCup({
          id: 'cup-super-skip',
          name: 'Supercopa Skip',
          acronym: 'SPS',
          category: 'supercup',
          totalSlots: 2,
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
              sourceType: 'cup_champion',
              sourceCompetitionId: 'cup-orig',
              positionFrom: 1,
              slotsCount: 1,
              entryStage: 'initial',
            },
          ],
          scheduleConfig: {
            startTrigger: 'after_competition',
            startReferenceCompetitionIds: ['league-a', 'cup-orig'],
            roundDateModel: 'fixed',
            roundDurationDays: 7,
            autoOpenNextRound: false,
          },
        }),
        makeCup({
          id: 'cup-super-manual',
          name: 'Supercopa Manual',
          acronym: 'SPM',
          category: 'supercup',
          totalSlots: 2,
          missingOriginContingency: 'MANUAL',
          qualificationRules: [
            {
              sourceType: 'league_positions',
              sourceCompetitionId: 'league-a',
              positionFrom: 1,
              slotsCount: 1,
              entryStage: 'initial',
            },
            {
              sourceType: 'cup_champion',
              sourceCompetitionId: 'cup-orig',
              positionFrom: 1,
              slotsCount: 1,
              entryStage: 'initial',
            },
          ],
          scheduleConfig: {
            startTrigger: 'after_competition',
            startReferenceCompetitionIds: ['league-a', 'cup-orig'],
            roundDateModel: 'manual',
            autoOpenNextRound: false,
          },
        }),
      ],
      createdAt: now,
    });

    const persistedComps = (createComps.mock.calls[0] as [Competition[]])[0];
    const persistedStages = (
      createStages.mock.calls[0] as [CompetitionStage[]]
    )[0];
    const compOrig = persistedComps.find(
      (c) => c.sourceClientId === 'cup-orig',
    )!;
    const compSkip = persistedComps.find(
      (c) => c.sourceClientId === 'cup-super-skip',
    )!;
    const compManual = persistedComps.find(
      (c) => c.sourceClientId === 'cup-super-manual',
    )!;

    expect(compOrig.status).toBe('skipped');
    expect(compOrig.scheduleConfig['missingOriginContingency']).toBe('SKIP');
    expect(compSkip.status).toBe('skipped');
    expect(compSkip.scheduleConfig['missingOriginContingency']).toBe('SKIP');
    expect(compManual.status).toBe('pending');
    expect(compManual.scheduleConfig['missingOriginContingency']).toBe(
      'MANUAL',
    );
    expect(
      persistedStages
        .filter((s) => s.competitionId === compOrig.id)
        .every((s) => s.status === 'skipped'),
    ).toBe(true);
    expect(
      persistedStages
        .filter((s) => s.competitionId === compSkip.id)
        .every((s) => s.status === 'skipped'),
    ).toBe(true);
    expect(
      persistedStages
        .filter((s) => s.competitionId === compManual.id)
        .every((s) => s.status === 'pending'),
    ).toBe(true);

    // 4. Cascata SKIP disparada exclusivamente por startTrigger (after_competition) sem regra cup_champion
    await expect(
      useCase.execute({
        federationId: 'fed-1',
        seasonId: 'season-1',
        leagues: [leagueA],
        cups: [
          cupOriginSkipped,
          makeCup({
            id: 'cup-trigger-only',
            name: 'Copa Trigger',
            acronym: 'CTR',
            totalSlots: 8,
            missingOriginContingency: null,
            qualificationRules: [
              {
                sourceType: 'all_federation',
                positionFrom: 1,
                slotsCount: 8,
                entryStage: 'initial',
              },
            ],
            scheduleConfig: {
              startTrigger: 'after_competition',
              startReferenceCompetitionIds: ['cup-orig'],
              roundDateModel: 'fixed',
              roundDurationDays: 7,
              autoOpenNextRound: false,
            },
          }),
        ],
        createdAt: now,
      }),
    ).rejects.toMatchObject({ code: 'INVALID_COMPETITION_SCHEDULE' });

    // 5. Liga aguardando via startTrigger uma copa pulada ('skipped') é rejeitada
    await expect(
      useCase.execute({
        federationId: 'fed-1',
        seasonId: 'season-1',
        leagues: [
          makeLeague({
            id: 'league-a',
            name: 'Série A',
            acronym: 'SRA',
            divisionLevel: 1,
            clubsCount: 4,
            clubIds: ['c1', 'c2', 'c3', 'c4'],
          }),
          makeLeague({
            id: 'league-b',
            name: 'Série B',
            acronym: 'SRB',
            divisionLevel: 2,
            clubsCount: 4,
            clubIds: ['c5', 'c6', 'c7', 'c8'],
            scheduleConfig: {
              startTrigger: 'after_competition',
              startReferenceCompetitionIds: ['cup-orig'],
              roundDateModel: 'fixed',
              roundDurationDays: 7,
              autoOpenNextRound: false,
            },
          }),
        ],
        cups: [cupOriginSkipped],
        createdAt: now,
      }),
    ).rejects.toMatchObject({ code: 'INVALID_COMPETITION_SCHEDULE' });

    // 6. Valor inválido de missingOriginContingency é rejeitado diretamente no Use Case
    await expect(
      useCase.execute({
        federationId: 'fed-1',
        seasonId: 'season-1',
        leagues: [leagueA],
        cups: [
          makeCup({
            missingOriginContingency:
              'INVALID' as unknown as ProvisionCupInput['missingOriginContingency'],
          }),
        ],
        createdAt: now,
      }),
    ).rejects.toMatchObject({ code: 'INVALID_COMPETITION_SCHEDULE' });
  });

  it('CMP-CAL-02: rejeita roundDateModel recurrent e autoOpenNextRound=true em competições de jogo/ciclo único (totalCycles === 1) e aceita fixed/manual/none ou final ida e volta', async () => {
    const makeSingleMatchSupercup = (
      scheduleConfig: ProvisionCupInput['scheduleConfig'],
      finalLegs: 'single_leg' | 'two_legs' = 'single_leg',
    ) =>
      makeCup({
        id: 'cup-super',
        name: 'Supercopa',
        acronym: 'SUP',
        category: 'supercup',
        totalSlots: 2,
        cupFormat: 'knockout',
        finalLegs,
        qualificationRules: [
          {
            sourceType: 'manual_invite',
            positionFrom: 1,
            slotsCount: 2,
            entryStage: 'initial',
          },
        ],
        scheduleConfig,
      });

    // Rejeita recurrent em Supercopa Final Única (totalCycles === 1)
    await expect(
      useCase.execute({
        federationId: 'fed-1',
        seasonId: 'season-1',
        leagues: [makeLeague()],
        cups: [
          makeSingleMatchSupercup({
            startTrigger: 'manual',
            roundDateModel: 'recurrent',
            roundOpeningWeekdays: ['wed'],
            autoOpenNextRound: false,
          }),
        ],
        createdAt: now,
      }),
    ).rejects.toMatchObject({ code: 'INVALID_COMPETITION_SCHEDULE' });

    // Rejeita autoOpenNextRound = true em Supercopa Final Única com fixed
    await expect(
      useCase.execute({
        federationId: 'fed-1',
        seasonId: 'season-1',
        leagues: [makeLeague()],
        cups: [
          makeSingleMatchSupercup({
            startTrigger: 'manual',
            roundDateModel: 'fixed',
            roundDurationDays: 7,
            autoOpenNextRound: true,
          }),
        ],
        createdAt: now,
      }),
    ).rejects.toMatchObject({ code: 'INVALID_COMPETITION_SCHEDULE' });

    // Rejeita liga de ciclo único (2 clubes turno único) com recurrent e com fixed + autoOpenNextRound=true
    for (const badSchedule of [
      {
        startTrigger: 'manual' as const,
        roundDateModel: 'recurrent' as const,
        roundOpeningWeekdays: ['mon' as const],
        autoOpenNextRound: false,
      },
      {
        startTrigger: 'manual' as const,
        roundDateModel: 'fixed' as const,
        roundDurationDays: 7,
        autoOpenNextRound: true,
      },
    ]) {
      await expect(
        useCase.execute({
          federationId: 'fed-1',
          seasonId: 'season-1',
          leagues: [
            makeLeague({
              clubsCount: 2,
              clubIds: ['c1', 'c2'],
              format: 'single',
              leagueFormat: 'points',
              scheduleConfig: badSchedule,
            }),
          ],
          cups: [],
          createdAt: now,
        }),
      ).rejects.toMatchObject({ code: 'INVALID_COMPETITION_SCHEDULE' });
    }

    // Aceita fixed + autoOpenNextRound=false em Final Única, e aceita recurrent + autoOpenNextRound=true em Final Ida e Volta (2 ciclos)
    await useCase.execute({
      federationId: 'fed-1',
      seasonId: 'season-1',
      leagues: [makeLeague()],
      cups: [
        makeSingleMatchSupercup(
          {
            startTrigger: 'manual',
            roundDateModel: 'fixed',
            roundDurationDays: 5,
            autoOpenNextRound: false,
          },
          'single_leg',
        ),
        {
          ...makeSingleMatchSupercup(
            {
              startTrigger: 'manual',
              roundDateModel: 'recurrent',
              roundOpeningWeekdays: ['wed'],
              autoOpenNextRound: true,
            },
            'two_legs',
          ),
          id: 'cup-super-2l',
          name: 'Supercopa Ida e Volta',
          acronym: 'SP2',
        },
      ],
      createdAt: now,
    });

    const persistedComps = (createComps.mock.calls[0] as [Competition[]])[0];
    expect(
      persistedComps.find((c) => c.sourceClientId === 'cup-super')!
        .scheduleConfig,
    ).toEqual({
      startTrigger: 'manual',
      roundDateModel: 'fixed',
      roundDurationDays: 5,
      autoOpenNextRound: false,
    });
    expect(
      persistedComps.find((c) => c.sourceClientId === 'cup-super-2l')!
        .scheduleConfig,
    ).toEqual({
      startTrigger: 'manual',
      roundDateModel: 'recurrent',
      roundOpeningWeekdays: ['wed'],
      autoOpenNextRound: true,
    });
  });
});
