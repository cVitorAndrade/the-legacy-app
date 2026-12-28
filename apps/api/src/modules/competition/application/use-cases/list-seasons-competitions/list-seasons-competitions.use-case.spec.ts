import { CompetitionStage } from 'src/modules/competition/domain/entities/competition-stage.entity';
import { Competition } from 'src/modules/competition/domain/entities/competition.entity';
import { CompetitionRepository } from 'src/modules/competition/domain/repositories/competition.repository';
import { ListSeasonsCompetitionsUseCase } from './list-seasons-competitions.use-case';

describe('ListSeasonsCompetitionsUseCase', () => {
  const findManyBySeasonIds = jest.fn();
  const useCase = new ListSeasonsCompetitionsUseCase({
    findManyBySeasonIds,
  } as unknown as CompetitionRepository);

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('CMP-FMT-01: agrupa CompetitionSummaryDto por seasonId calculando totalRounds de ligas de 2 clubes turno único e 32 clubes ida-e-volta', async () => {
    const league2Single = new Competition(
      {
        federationId: 'fed-1',
        seasonId: 'season-1',
        seriesId: 'series-1',
        kind: 'league',
        name: 'Duelo',
        acronym: 'DLO',
        color: '#9cff93',
        divisionLevel: 1,
        clubsCount: 2,
        format: 'points',
        scheduleConfig: {},
      },
      'comp-1',
    );
    const league32RoundTrip = new Competition(
      {
        federationId: 'fed-2',
        seasonId: 'season-2',
        seriesId: 'series-2',
        kind: 'league',
        name: 'Liga 32',
        acronym: 'L32',
        color: '#00e3fd',
        divisionLevel: 1,
        clubsCount: 32,
        format: 'points',
        scheduleConfig: {},
      },
      'comp-2',
    );

    findManyBySeasonIds.mockResolvedValueOnce(
      new Map([
        [
          'season-1',
          [
            {
              competition: league2Single,
              stages: [
                new CompetitionStage({
                  federationId: 'fed-1',
                  competitionId: 'comp-1',
                  order: 1,
                  name: 'Pontos Corridos',
                  type: 'LEAGUE',
                  config: { matchFormat: 'single' },
                }),
              ],
            },
          ],
        ],
        [
          'season-2',
          [
            {
              competition: league32RoundTrip,
              stages: [
                new CompetitionStage({
                  federationId: 'fed-2',
                  competitionId: 'comp-2',
                  order: 1,
                  name: 'Pontos Corridos',
                  type: 'LEAGUE',
                  config: { matchFormat: 'round_trip' },
                }),
              ],
            },
          ],
        ],
      ]),
    );

    const result = await useCase.execute(
      ['fed-1', 'fed-2'],
      ['season-1', 'season-2'],
    );

    expect(findManyBySeasonIds).toHaveBeenCalledWith(
      ['fed-1', 'fed-2'],
      ['season-1', 'season-2'],
    );
    expect(result.get('season-1')?.[0]).toMatchObject({
      id: 'comp-1',
      matchFormat: 'single',
      totalRounds: 1,
    });
    expect(result.get('season-2')?.[0]).toMatchObject({
      id: 'comp-2',
      matchFormat: 'round_trip',
      totalRounds: 62,
    });
  });
});
