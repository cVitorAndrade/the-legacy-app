import { CompetitionFederationReadPort } from 'src/modules/competition/application/ports/competition-federation-read.port';
import { CompetitionStage } from 'src/modules/competition/domain/entities/competition-stage.entity';
import { Competition } from 'src/modules/competition/domain/entities/competition.entity';
import { CompetitionRepository } from 'src/modules/competition/domain/repositories/competition.repository';
import { CompetitionStandingsRepository } from 'src/modules/competition/domain/repositories/competition-standings.repository';
import { FederationMemberRole } from 'src/shared/domain/enums/federation-member-role.enum';
import { GetCompetitionStandingsUseCase } from '../get-competition-standings/get-competition-standings.use-case';
import { GetFederationStandingsOverviewUseCase } from './get-federation-standings-overview.use-case';

describe('GetFederationStandingsOverviewUseCase (A17-01, A17-07, A17-16)', () => {
  it('A17-16: calcula detalhes apenas da competição selecionada (1 chamada) e expõe metadados leves + canManageCompetitions', async () => {
    const serieA = new Competition(
      {
        federationId: 'fed-1',
        seasonId: 'season-1',
        seriesId: 'ser-a',
        kind: 'league',
        name: 'Série A',
        acronym: 'SRA',
        color: '#22c55e',
        divisionLevel: 1,
        clubsCount: 4,
        format: 'points',
        status: 'active',
        scheduleConfig: {},
      },
      'div-a',
    );
    const serieB = new Competition(
      {
        federationId: 'fed-1',
        seasonId: 'season-1',
        seriesId: 'ser-b',
        kind: 'league',
        name: 'Série B',
        acronym: 'SRB',
        color: '#38bdf8',
        divisionLevel: 2,
        clubsCount: 4,
        format: 'points',
        status: 'pending',
        scheduleConfig: {},
      },
      'div-b',
    );
    const stA = new CompetitionStage({
      federationId: 'fed-1',
      competitionId: 'div-a',
      order: 1,
      name: 'Pontos Corridos',
      type: 'LEAGUE',
      config: { matchFormat: 'round_trip' },
    });
    const stB = new CompetitionStage({
      federationId: 'fed-1',
      competitionId: 'div-b',
      order: 1,
      name: 'Pontos Corridos',
      type: 'LEAGUE',
      config: { matchFormat: 'round_trip' },
    });

    const getDetailExecute = jest.fn().mockResolvedValue({
      competition: { id: 'div-b' },
    });

    const useCase = new GetFederationStandingsOverviewUseCase(
      {
        findManyBySeason: jest.fn().mockResolvedValue([
          { competition: serieA, stages: [stA], qualificationRules: [] },
          { competition: serieB, stages: [stB], qualificationRules: [] },
        ]),
      } as unknown as CompetitionRepository,
      {
        findParticipantsBySeason: jest.fn().mockResolvedValue([]),
        findStandingsBySeason: jest.fn().mockResolvedValue([]),
        findFinalTiesBySeason: jest.fn().mockResolvedValue(new Map()),
        findTrophiesBySeason: jest.fn().mockResolvedValue([]),
      } as unknown as CompetitionStandingsRepository,
      {
        findFederationMeta: jest.fn().mockResolvedValue({
          id: 'fed-1',
          name: 'Fed Legacy',
          slug: 'fed-legacy',
          timezone: 'America/Sao_Paulo',
          currencySymbol: '€',
          assignmentMode: 'self_pick',
          hidePreDrawnRoster: false,
        }),
        listSeasonsByFederation: jest.fn().mockResolvedValue([
          {
            id: 'season-1',
            number: 1,
            name: 'Temporada 1',
            status: 'active',
            operationsConfig: {
              resultDetailLevel: 'full_with_cards',
              playerRatingsMode: 'optional',
            },
            financesConfig: {},
            draftConfig: {},
          },
        ]),
        listSeasonClubs: jest
          .fn()
          .mockResolvedValue([
            { id: 'c-user', name: 'Meu Clube', divisionCompetitionId: 'div-b' },
          ]),
      } as unknown as CompetitionFederationReadPort,
      {
        execute: getDetailExecute,
      } as unknown as GetCompetitionStandingsUseCase,
    );

    const res = await useCase.execute({
      federationId: 'fed-1',
      viewerRole: FederationMemberRole.COMMISSIONER,
      viewerClubId: 'c-user',
    });

    // Prioriza a divisão do clube do usuário ('div-b') e chama detail apenas 1 vez
    expect(getDetailExecute).toHaveBeenCalledTimes(1);
    expect(getDetailExecute).toHaveBeenCalledWith(
      expect.objectContaining({ competitionId: 'div-b' }),
    );
    expect(res.competitions).toHaveLength(2);
    expect(res.canManageCompetitions).toBe(false); // commissioner não gere competições
    expect(res.mvpModes).toEqual(['motm', 'rating']);
  });
});
