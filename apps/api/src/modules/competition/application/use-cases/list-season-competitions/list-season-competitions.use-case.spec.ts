import { CompetitionStage } from 'src/modules/competition/domain/entities/competition-stage.entity';
import { Competition } from 'src/modules/competition/domain/entities/competition.entity';
import { CompetitionRepository } from 'src/modules/competition/domain/repositories/competition.repository';
import { ListSeasonCompetitionsUseCase } from './list-season-competitions.use-case';

describe('ListSeasonCompetitionsUseCase', () => {
  const findManyBySeason = jest.fn();
  const useCase = new ListSeasonCompetitionsUseCase({
    findManyBySeason,
  } as unknown as CompetitionRepository);

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('CMP-FMT-01 / CMP-ZON-01 / CMP-CAL-02: projeta CompetitionSummaryDto com matchFormat, totalRounds (par, ímpar, copa 2 fases e knockout null), zonas e scheduleConfig', async () => {
    const leagueOdd = new Competition(
      {
        federationId: 'fed-1',
        seasonId: 'season-1',
        seriesId: 'series-a',
        kind: 'league',
        name: 'Série A',
        acronym: 'SRA',
        color: '#9cff93',
        divisionLevel: 1,
        clubsCount: 5,
        format: 'points',
        promotionSlots: 0,
        relegationSlots: 2,
        relegationDestinationId: 'comp-b',
        scheduleConfig: {
          startTrigger: 'manual',
          roundDateModel: 'fixed',
          roundDurationDays: 7,
          autoOpenNextRound: true,
        },
      },
      'comp-a',
    );
    const leagueOddStage = new CompetitionStage({
      federationId: 'fed-1',
      competitionId: 'comp-a',
      order: 1,
      name: 'Pontos Corridos',
      type: 'LEAGUE',
      config: { matchFormat: 'round_trip' },
    });

    const cupGroups = new Competition(
      {
        federationId: 'fed-1',
        seasonId: 'season-1',
        seriesId: 'series-cup',
        kind: 'cup',
        category: 'main',
        name: 'Copa Continental',
        acronym: 'CCT',
        color: '#00e3fd',
        clubsCount: 16,
        format: 'groups_knockout',
        scheduleConfig: { startTrigger: 'manual', roundDateModel: 'none' },
      },
      'comp-cup',
    );
    const cupGroupsStage1 = new CompetitionStage({
      federationId: 'fed-1',
      competitionId: 'comp-cup',
      order: 1,
      name: 'Fase de Grupos',
      type: 'GROUP_STAGE',
      config: {
        matchFormat: 'single',
        initialStageSlots: 12,
        groupsCount: 4,
        advancePerGroup: 2,
      },
    });
    const cupGroupsStage2 = new CompetitionStage({
      federationId: 'fed-1',
      competitionId: 'comp-cup',
      order: 2,
      name: 'Fase Eliminatória',
      type: 'KNOCKOUT',
      config: {
        totalKnockoutClubs: 8,
        byeSlotsCount: 0,
      },
    });

    const supercup = new Competition(
      {
        federationId: 'fed-1',
        seasonId: 'season-1',
        seriesId: 'series-sc',
        kind: 'cup',
        category: 'supercup',
        name: 'Supercopa',
        acronym: 'SPC',
        color: '#ffe333',
        clubsCount: 2,
        format: 'knockout',
        scheduleConfig: { startTrigger: 'manual', roundDateModel: 'none' },
      },
      'comp-sc',
    );
    const supercupStage1 = new CompetitionStage({
      federationId: 'fed-1',
      competitionId: 'comp-sc',
      order: 1,
      name: 'Mata-Mata',
      type: 'KNOCKOUT',
      config: { totalSlots: 2 },
    });

    findManyBySeason.mockResolvedValueOnce([
      {
        competition: leagueOdd,
        stages: [leagueOddStage],
        qualificationRules: [],
      },
      {
        competition: cupGroups,
        stages: [cupGroupsStage1, cupGroupsStage2],
        qualificationRules: [],
      },
      {
        competition: supercup,
        stages: [supercupStage1],
        qualificationRules: [],
      },
    ]);

    const result = await useCase.execute('fed-1', 'season-1');

    expect(findManyBySeason).toHaveBeenCalledWith('fed-1', 'season-1');
    expect(result).toHaveLength(3);

    // 5 clubes turno e returno = 10 rodadas (considera bye de rodada ímpar, sem truncar em 38)
    expect(result[0]).toMatchObject({
      id: 'comp-a',
      matchFormat: 'round_trip',
      totalRounds: 10,
      promotionSlots: 0,
      relegationSlots: 2,
      promotionDestinationId: null,
      relegationDestinationId: 'comp-b',
      scheduleConfig: {
        startTrigger: 'manual',
        roundDateModel: 'fixed',
        roundDurationDays: 7,
        autoOpenNextRound: true,
      },
    });

    // 12 clubes / 4 grupos = 3 clubes/grupo, turno único = 3 rodadas, 8 no mata-mata (knockoutSlots = 8)
    expect(result[1]).toMatchObject({
      id: 'comp-cup',
      matchFormat: 'single',
      totalRounds: 3,
      knockoutSlots: 8,
    });

    // Copa knockout direto não tem rodadas de pontos corridos; Supercopa tem knockoutSlots = 2 (sem semifinal)
    expect(result[2]).toMatchObject({
      id: 'comp-sc',
      matchFormat: null,
      totalRounds: null,
      knockoutSlots: 2,
    });

    // Copa league_knockout com knockout_bye (initialStageSlots = 6, turno único -> 5 rodadas) e competição sem stages (null)
    const cupLeagueWithBye = new Competition(
      {
        federationId: 'fed-1',
        seasonId: 'season-1',
        seriesId: 'series-lk',
        kind: 'cup',
        category: 'secondary',
        name: 'Liga Copa',
        acronym: 'LCP',
        color: '#a855f7',
        clubsCount: 10,
        format: 'league_knockout',
        scheduleConfig: {},
      },
      'comp-lk',
    );
    const cupLeagueStage1 = new CompetitionStage({
      federationId: 'fed-1',
      competitionId: 'comp-lk',
      order: 1,
      name: 'Fase de Liga',
      type: 'LEAGUE',
      config: { matchFormat: 'single', initialStageSlots: 6 },
    });
    const leagueWithoutStages = new Competition(
      {
        federationId: 'fed-1',
        seasonId: 'season-1',
        seriesId: 'series-empty',
        kind: 'league',
        name: 'Liga Legada',
        acronym: 'LLG',
        color: '#9cff93',
        divisionLevel: 2,
        clubsCount: 8,
        format: 'points',
        scheduleConfig: {},
      },
      'comp-empty',
    );

    findManyBySeason.mockResolvedValueOnce([
      {
        competition: cupLeagueWithBye,
        stages: [cupLeagueStage1],
        qualificationRules: [],
      },
      {
        competition: leagueWithoutStages,
        stages: [],
        qualificationRules: [],
      },
    ]);

    const extra = await useCase.execute('fed-1', 'season-1');
    expect(extra[0]).toMatchObject({
      id: 'comp-lk',
      matchFormat: 'single',
      totalRounds: 5,
      knockoutSlots: null,
    });
    expect(extra[1]).toMatchObject({
      id: 'comp-empty',
      matchFormat: null,
      totalRounds: null,
      knockoutSlots: null,
    });

    // T02-06: copa groups_knockout com 2 grupos avançando 1 cada (final direta: knockoutSlots = 2) e liga points_knockout
    const cupFinalOnly = new Competition(
      {
        federationId: 'fed-1',
        seasonId: 'season-1',
        seriesId: 'series-fo',
        kind: 'cup',
        category: 'main',
        name: 'Copa Final Direta',
        acronym: 'CFD',
        color: '#f59e0b',
        clubsCount: 8,
        format: 'groups_knockout',
        scheduleConfig: {},
      },
      'comp-fo',
    );
    const cupFinalOnlyStage1 = new CompetitionStage({
      federationId: 'fed-1',
      competitionId: 'comp-fo',
      order: 1,
      name: 'Grupos',
      type: 'GROUP_STAGE',
      config: {
        matchFormat: 'single',
        initialStageSlots: 8,
        groupsCount: 2,
        advancePerGroup: 1,
      },
    });
    const leaguePk = new Competition(
      {
        federationId: 'fed-1',
        seasonId: 'season-1',
        seriesId: 'series-pk',
        kind: 'league',
        name: 'Série A Final',
        acronym: 'SAF',
        color: '#22c55e',
        divisionLevel: 1,
        clubsCount: 8,
        format: 'points_knockout',
        scheduleConfig: {},
      },
      'comp-pk',
    );
    const leaguePkStage1 = new CompetitionStage({
      federationId: 'fed-1',
      competitionId: 'comp-pk',
      order: 1,
      name: 'Classificatória',
      type: 'LEAGUE',
      config: { matchFormat: 'single' },
    });
    const leaguePkStage2 = new CompetitionStage({
      federationId: 'fed-1',
      competitionId: 'comp-pk',
      order: 2,
      name: 'Mata-Mata Final',
      type: 'KNOCKOUT',
      config: { qualifiersCount: 4 },
    });

    findManyBySeason.mockResolvedValueOnce([
      {
        competition: cupFinalOnly,
        stages: [cupFinalOnlyStage1],
        qualificationRules: [],
      },
      {
        competition: leaguePk,
        stages: [leaguePkStage1, leaguePkStage2],
        qualificationRules: [],
      },
    ]);
    const koResult = await useCase.execute('fed-1', 'season-1');
    expect(koResult[0].knockoutSlots).toBe(2);
    expect(koResult[1].knockoutSlots).toBe(4);
  });
});
