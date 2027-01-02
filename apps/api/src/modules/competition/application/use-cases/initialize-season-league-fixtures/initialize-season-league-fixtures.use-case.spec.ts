import { CompetitionStage } from 'src/modules/competition/domain/entities/competition-stage.entity';
import { Competition } from 'src/modules/competition/domain/entities/competition.entity';
import { CompetitionRepository } from 'src/modules/competition/domain/repositories/competition.repository';
import { CompetitionStandingsRepository } from 'src/modules/competition/domain/repositories/competition-standings.repository';
import { Random } from 'src/shared/domain/protocols/random.protocol';
import { InitializeSeasonLeagueFixturesUseCase } from './initialize-season-league-fixtures.use-case';

describe('InitializeSeasonLeagueFixturesUseCase (CMP-CAL-01, CMP-FMT-01, T02-03)', () => {
  const now = new Date('2026-06-01T12:00:00.000Z');
  let seq = 0;
  const random: Random = {
    uuid: () => `uuid-${++seq}`,
    next: () => 0.5,
    nextInt: (min: number) => min,
    createSeeded: jest.fn(),
  };

  beforeEach(() => {
    seq = 0;
  });

  it('CMP-CAL-01: gera grade Berger (ímpar turno único), rodadas pending, standings zerados e participantes; ignora copas e é idempotente', async () => {
    const league = new Competition(
      {
        federationId: 'fed-1',
        seasonId: 'season-1',
        seriesId: 'ser-1',
        kind: 'league',
        name: 'Série A',
        acronym: 'SRA',
        color: '#22c55e',
        divisionLevel: 1,
        clubsCount: 5,
        format: 'points',
        scheduleConfig: { roundDateModel: 'fixed', roundDurationDays: 7 },
        createdAt: now,
        updatedAt: now,
      },
      'league-1',
    );
    const stage = new CompetitionStage(
      {
        federationId: 'fed-1',
        competitionId: 'league-1',
        order: 1,
        name: 'Pontos Corridos',
        type: 'LEAGUE',
        config: { matchFormat: 'single', alternateHomeAway: true },
      },
      'stage-1',
    );

    const cup = new Competition(
      {
        federationId: 'fed-1',
        seasonId: 'season-1',
        seriesId: 'ser-2',
        kind: 'cup',
        category: 'main',
        name: 'Copa',
        acronym: 'CP',
        color: '#00e3fd',
        clubsCount: 4,
        format: 'knockout',
        scheduleConfig: {},
      },
      'cup-1',
    );

    const countMatchesByStage = jest.fn().mockResolvedValueOnce(0);
    const replaceAllCompetitionParticipants = jest
      .fn()
      .mockResolvedValue(undefined);
    const upsertManyStandings = jest.fn().mockResolvedValue(undefined);
    const createManyRounds = jest.fn().mockResolvedValue(undefined);
    const createManyScheduledMatches = jest.fn().mockResolvedValue(undefined);

    const useCase = new InitializeSeasonLeagueFixturesUseCase(
      {
        findManyBySeason: jest.fn().mockResolvedValue([
          { competition: league, stages: [stage], qualificationRules: [] },
          { competition: cup, stages: [], qualificationRules: [] },
        ]),
      } as unknown as CompetitionRepository,
      {
        countMatchesByStage,
        replaceAllCompetitionParticipants,
        upsertManyStandings,
        createManyRounds,
        createManyScheduledMatches,
      } as unknown as CompetitionStandingsRepository,
      random,
    );

    const result = await useCase.execute({
      federationId: 'fed-1',
      seasonId: 'season-1',
      clubs: ['c1', 'c2', 'c3', 'c4', 'c5'].map((clubId) => ({
        clubId,
        divisionCompetitionId: 'league-1',
      })),
      createdAt: now,
    });

    // 5 clubes turno único -> 5 rodadas, 10 partidas
    expect(result).toEqual({
      leaguesInitialized: 1,
      roundsCreated: 5,
      matchesCreated: 10,
    });
    expect(replaceAllCompetitionParticipants).toHaveBeenCalledTimes(1);
    expect(upsertManyStandings).toHaveBeenCalledTimes(1);
    expect(createManyRounds).toHaveBeenCalledTimes(1);
    expect(createManyScheduledMatches).toHaveBeenCalledTimes(1);

    // Segunda execução é idempotente (já existem partidas)
    countMatchesByStage.mockResolvedValueOnce(10);
    const replay = await useCase.execute({
      federationId: 'fed-1',
      seasonId: 'season-1',
      clubs: ['c1', 'c2', 'c3', 'c4', 'c5'].map((clubId) => ({
        clubId,
        divisionCompetitionId: 'league-1',
      })),
      createdAt: now,
    });
    expect(replay.leaguesInitialized).toBe(0);
    expect(createManyScheduledMatches).toHaveBeenCalledTimes(1);
  });
});
