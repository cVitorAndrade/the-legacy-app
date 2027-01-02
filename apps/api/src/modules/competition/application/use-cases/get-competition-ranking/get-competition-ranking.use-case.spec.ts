import { InvalidRankingSlugError } from 'src/modules/competition/application/errors/competition-standings.errors';
import { CompetitionFederationReadPort } from 'src/modules/competition/application/ports/competition-federation-read.port';
import { CompetitionStage } from 'src/modules/competition/domain/entities/competition-stage.entity';
import { Competition } from 'src/modules/competition/domain/entities/competition.entity';
import { CompetitionRepository } from 'src/modules/competition/domain/repositories/competition.repository';
import { CompetitionStandingsRepository } from 'src/modules/competition/domain/repositories/competition-standings.repository';
import { GetCompetitionRankingUseCase } from './get-competition-ranking.use-case';

describe('GetCompetitionRankingUseCase (FIN-PRZ-01, A17-06, A17-16, A17-D1/D5)', () => {
  function makeUseCase(operationsConfig: Record<string, unknown>) {
    const comp = new Competition(
      {
        federationId: 'fed-1',
        seasonId: 'season-1',
        seriesId: 'ser-1',
        kind: 'league',
        name: 'Série A',
        acronym: 'SRA',
        color: '#22c55e',
        divisionLevel: 1,
        clubsCount: 2,
        format: 'points',
        status: 'active',
        scheduleConfig: {},
      },
      'comp-1',
    );
    const stage = new CompetitionStage({
      federationId: 'fed-1',
      competitionId: 'comp-1',
      order: 1,
      name: 'Pontos Corridos',
      type: 'LEAGUE',
      config: {},
    });

    return new GetCompetitionRankingUseCase(
      {
        findById: jest.fn().mockResolvedValue({
          competition: comp,
          stages: [stage],
          qualificationRules: [],
        }),
      } as unknown as CompetitionRepository,
      {
        findParticipantsByCompetition: jest.fn().mockResolvedValue([]),
        findStandingsByStage: jest.fn().mockResolvedValue([]),
        findMatchesByCompetition: jest.fn().mockResolvedValue([
          {
            id: 'm1',
            stageId: stage.id,
            competitionRoundId: null,
            groupId: null,
            knockoutTieId: null,
            legNumber: null,
            roundNumber: 1,
            homeClubId: 'c1',
            awayClubId: 'c2',
            homeScore: 2,
            awayScore: 1,
            penaltiesHome: null,
            penaltiesAway: null,
            outcomeKind: 'normal',
            status: 'confirmed',
            motmPlayerId: 'p1',
            confirmedAt: new Date('2026-06-05T12:00:00.000Z'),
          },
        ]),
        findMatchEventsByCompetition: jest.fn().mockResolvedValue([
          {
            id: 'e1',
            matchId: 'm1',
            clubId: 'c1',
            playerId: 'p1',
            relatedPlayerId: null,
            type: 'goal',
            goalStyle: 'normal',
          },
          {
            id: 'e2',
            matchId: 'm1',
            clubId: 'c1',
            playerId: 'p2',
            relatedPlayerId: null,
            type: 'goal',
            goalStyle: 'normal',
          },
        ]),
        findAppearancesByCompetition: jest.fn().mockResolvedValue([]),
        findActiveSuspensionsBySeason: jest.fn().mockResolvedValue([]),
      } as unknown as CompetitionStandingsRepository,
      {
        findFederationMeta: jest.fn().mockResolvedValue({
          id: 'fed-1',
          name: 'Fed',
          slug: 'fed',
          timezone: 'America/Sao_Paulo',
          currencySymbol: '€',
          assignmentMode: 'self_pick',
          hidePreDrawnRoster: false,
        }),
        listSeasonsByFederation: jest.fn().mockResolvedValue([
          {
            id: 'season-1',
            number: 1,
            name: 'T1',
            status: 'active',
            operationsConfig,
            financesConfig: {},
            draftConfig: {},
          },
        ]),
        listSeasonClubs: jest.fn().mockResolvedValue([
          {
            id: 'c1',
            name: 'Milan',
            abbreviation: 'MIL',
            logoUrl: '',
            divisionCompetitionId: 'comp-1',
            managerName: 'A',
          },
          {
            id: 'c2',
            name: 'Inter',
            abbreviation: 'INT',
            logoUrl: '',
            divisionCompetitionId: 'comp-1',
            managerName: 'B',
          },
        ]),
        listSeasonClubPlayers: jest.fn().mockResolvedValue([
          {
            playerId: 'p1',
            playerName: 'Kaká',
            position: 'AM',
            overall: 90,
            clubId: 'c1',
            optSlotIndex: 8,
          },
          {
            playerId: 'p2',
            playerName: 'Inzaghi',
            position: 'CF',
            overall: 87,
            clubId: 'c1',
            optSlotIndex: 9,
          },
        ]),
        findPlayersByIds: jest.fn().mockResolvedValue(new Map()),
        findPrimaryGoalkeeperIdsByClub: jest.fn().mockResolvedValue(new Map()),
      } as unknown as CompetitionFederationReadPort,
    );
  }

  it('A17-D5: retorna available=false com recomendação do modo Completo quando ranking não existe no resultDetailLevel', async () => {
    const useCase = makeUseCase({ resultDetailLevel: 'score_only' });
    const res = await useCase.execute({
      federationId: 'fed-1',
      competitionId: 'comp-1',
      slug: 'discipline',
    });

    expect(res.available).toBe(false);
    expect(res.recommendFullMode).toBe(true);
    expect(res.items).toEqual([]);
  });

  it('A17-16 / FIN-PRZ-01: pagina e filtra por search sem acento, position e aceita alias ratings -> mvp/rating', async () => {
    const useCase = makeUseCase({
      resultDetailLevel: 'full_with_cards',
      playerRatingsMode: 'off',
    });

    // Busca sem acento "kaka" encontra "Kaká"
    const res = await useCase.execute({
      federationId: 'fed-1',
      competitionId: 'comp-1',
      slug: 'scorers',
      search: 'kaka',
      page: 1,
      limit: 1,
    });
    expect(res.available).toBe(true);
    expect(res.pagination.total).toBe(1);
    expect(res.items[0].playerId).toBe('p1');

    // Alias 'ratings' mapeia para mvp/rating e informa indisponível quando playerRatingsMode = off
    const ratingsRes = await useCase.execute({
      federationId: 'fed-1',
      competitionId: 'comp-1',
      slug: 'ratings',
    });
    expect(ratingsRes.slug).toBe('mvp');
    expect(ratingsRes.mvpMode).toBe('rating');
    expect(ratingsRes.available).toBe(false);

    // Slug inválido lança 400 InvalidRankingSlugError
    await expect(
      useCase.execute({
        federationId: 'fed-1',
        competitionId: 'comp-1',
        slug: 'unknown_slug',
      }),
    ).rejects.toBeInstanceOf(InvalidRankingSlugError);
  });

  it('FIN-PRZ-01: preserva nos rankings atletas dispensados/transferidos via findPlayersByIds', async () => {
    const comp = new Competition(
      {
        federationId: 'fed-1',
        seasonId: 'season-1',
        seriesId: 'ser-1',
        kind: 'league',
        name: 'Série A',
        acronym: 'SRA',
        color: '#22c55e',
        divisionLevel: 1,
        clubsCount: 2,
        format: 'points',
        status: 'active',
        scheduleConfig: {},
      },
      'comp-1',
    );
    const stage = new CompetitionStage({
      federationId: 'fed-1',
      competitionId: 'comp-1',
      order: 1,
      name: 'Pontos Corridos',
      type: 'LEAGUE',
      config: {},
    });

    const useCase = new GetCompetitionRankingUseCase(
      {
        findById: jest.fn().mockResolvedValue({
          competition: comp,
          stages: [stage],
          qualificationRules: [],
        }),
      } as unknown as CompetitionRepository,
      {
        findParticipantsByCompetition: jest.fn().mockResolvedValue([]),
        findStandingsByStage: jest.fn().mockResolvedValue([]),
        findMatchesByCompetition: jest.fn().mockResolvedValue([
          {
            id: 'm1',
            stageId: stage.id,
            competitionRoundId: null,
            groupId: null,
            knockoutTieId: null,
            legNumber: null,
            roundNumber: 1,
            homeClubId: 'c1',
            awayClubId: 'c2',
            homeScore: 1,
            awayScore: 0,
            penaltiesHome: null,
            penaltiesAway: null,
            outcomeKind: 'normal',
            status: 'confirmed',
            motmPlayerId: null,
            confirmedAt: new Date('2026-06-05T12:00:00.000Z'),
          },
        ]),
        findMatchEventsByCompetition: jest.fn().mockResolvedValue([
          {
            id: 'e1',
            matchId: 'm1',
            clubId: 'c1',
            playerId: 'p-released',
            relatedPlayerId: null,
            type: 'goal',
            goalStyle: 'normal',
          },
        ]),
        findAppearancesByCompetition: jest.fn().mockResolvedValue([]),
        findActiveSuspensionsBySeason: jest.fn().mockResolvedValue([]),
      } as unknown as CompetitionStandingsRepository,
      {
        findFederationMeta: jest.fn().mockResolvedValue({
          id: 'fed-1',
          name: 'Fed',
          slug: 'fed',
          timezone: 'America/Sao_Paulo',
          currencySymbol: '€',
          assignmentMode: 'self_pick',
          hidePreDrawnRoster: false,
        }),
        listSeasonsByFederation: jest.fn().mockResolvedValue([
          {
            id: 'season-1',
            number: 1,
            name: 'T1',
            status: 'active',
            operationsConfig: { resultDetailLevel: 'full_with_cards' },
            financesConfig: {},
            draftConfig: {},
          },
        ]),
        listSeasonClubs: jest.fn().mockResolvedValue([
          {
            id: 'c1',
            name: 'Milan',
            abbreviation: 'MIL',
            logoUrl: '',
            divisionCompetitionId: 'comp-1',
            managerName: 'A',
          },
          {
            id: 'c2',
            name: 'Inter',
            abbreviation: 'INT',
            logoUrl: '',
            divisionCompetitionId: 'comp-1',
            managerName: 'B',
          },
        ]),
        listSeasonClubPlayers: jest.fn().mockResolvedValue([]),
        findPlayersByIds: jest.fn().mockResolvedValue(
          new Map([
            [
              'p-released',
              {
                playerId: 'p-released',
                playerName: 'Shevchenko',
                position: 'CF',
                overall: 92,
              },
            ],
          ]),
        ),
        findPrimaryGoalkeeperIdsByClub: jest.fn().mockResolvedValue(new Map()),
      } as unknown as CompetitionFederationReadPort,
    );

    const res = await useCase.execute({
      federationId: 'fed-1',
      competitionId: 'comp-1',
      slug: 'scorers',
    });
    expect(res.items).toHaveLength(1);
    expect(res.items[0].playerId).toBe('p-released');
    expect(res.items[0].playerName).toBe('Shevchenko');
    expect(res.items[0].goals).toBe(1);
  });
});
