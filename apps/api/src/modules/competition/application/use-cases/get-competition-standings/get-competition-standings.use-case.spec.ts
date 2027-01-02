import { CompetitionNotFoundError } from 'src/modules/competition/application/errors/competition-standings.errors';
import { CompetitionFederationReadPort } from 'src/modules/competition/application/ports/competition-federation-read.port';
import { Trophy } from 'src/modules/competition/domain/entities/competition-round.entity';
import { CompetitionSeries } from 'src/modules/competition/domain/entities/competition-series.entity';
import { CompetitionStage } from 'src/modules/competition/domain/entities/competition-stage.entity';
import { Competition } from 'src/modules/competition/domain/entities/competition.entity';
import { StageStanding } from 'src/modules/competition/domain/entities/stage-standing.entity';
import { CompetitionRepository } from 'src/modules/competition/domain/repositories/competition.repository';
import { CompetitionStandingsRepository } from 'src/modules/competition/domain/repositories/competition-standings.repository';
import { FederationMemberRole } from 'src/shared/domain/enums/federation-member-role.enum';
import { GetCompetitionStandingsUseCase } from './get-competition-standings.use-case';

describe('GetCompetitionStandingsUseCase (FED-MEM-02, CMP-ZON-01, A17-08/10/12)', () => {
  const now = new Date('2026-06-15T12:00:00.000Z');

  it('FED-MEM-02 / CMP-ZON-01 / GAM-TRF-01: mascara averageOvr de clubes vagos em pre_deploy para não-admins, expõe troféus e remove zonas em scope=home', async () => {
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
        clubsCount: 4,
        format: 'points_knockout',
        status: 'active',
        scheduleConfig: {},
      },
      'league-1',
    );
    const st1 = new CompetitionStage(
      {
        federationId: 'fed-1',
        competitionId: 'league-1',
        order: 1,
        name: 'Fase Classificatória',
        type: 'LEAGUE',
        status: 'active',
        config: {
          pointsWin: 3,
          pointsDraw: 1,
          pointsLoss: 0,
          advancementRule: { qualifiersCount: 2 },
        },
      },
      'st-1',
    );
    const st2 = new CompetitionStage(
      {
        federationId: 'fed-1',
        competitionId: 'league-1',
        order: 2,
        name: 'Mata-Mata Final',
        type: 'KNOCKOUT',
        status: 'pending',
        config: { qualifiersCount: 2 },
      },
      'st-2',
    );

    const series = new CompetitionSeries(
      {
        federationId: 'fed-1',
        kind: 'league',
        name: 'Série A',
        acronym: 'SRA',
        color: '#22c55e',
        divisionLevel: 1,
        trophyName: 'Taça Legacy',
      },
      'ser-1',
    );

    const standings = [
      new StageStanding({
        federationId: 'fed-1',
        seasonId: 'season-1',
        competitionId: 'league-1',
        stageId: 'st-1',
        clubId: 'c1',
        position: 1,
        homeWon: 1,
        homeGoalsFor: 2,
        homeGoalsAgainst: 0,
        homePoints: 3,
        form: ['W'],
        homeForm: ['W'],
      }),
      new StageStanding({
        federationId: 'fed-1',
        seasonId: 'season-1',
        competitionId: 'league-1',
        stageId: 'st-1',
        clubId: 'c2',
        position: 2,
        awayLost: 1,
        awayGoalsFor: 0,
        awayGoalsAgainst: 2,
        awayPoints: 0,
        form: ['L'],
        awayForm: ['L'],
      }),
    ];

    const trophy = new Trophy(
      {
        federationId: 'fed-1',
        seasonId: 'season-1',
        competitionSeriesId: 'ser-1',
        competitionId: 'league-1',
        clubId: 'c1',
        category: 'champion',
        title: 'Campeão Série A',
        awardedAt: now,
      },
      'tr-1',
    );

    const useCase = new GetCompetitionStandingsUseCase(
      {
        findById: jest.fn().mockResolvedValue({
          competition: league,
          stages: [st1, st2],
          qualificationRules: [],
        }),
        findSeriesByFederation: jest.fn().mockResolvedValue([series]),
        findManyBySeason: jest
          .fn()
          .mockResolvedValue([
            { competition: league, stages: [st1, st2], qualificationRules: [] },
          ]),
      } as unknown as CompetitionRepository,
      {
        findParticipantsByCompetition: jest.fn().mockResolvedValue([]),
        findMatchesByCompetition: jest.fn().mockResolvedValue([]),
        findMatchEventsByCompetition: jest.fn().mockResolvedValue([]),
        findAppearancesByCompetition: jest.fn().mockResolvedValue([]),
        findActiveSuspensionsBySeason: jest.fn().mockResolvedValue([]),
        findTrophiesByCompetition: jest.fn().mockResolvedValue([trophy]),
        findStandingsBySeason: jest.fn().mockResolvedValue(standings),
        findFinalTiesBySeason: jest.fn().mockResolvedValue(new Map()),
        findStandingsByStage: jest.fn().mockResolvedValue(standings),
        findRoundsByStage: jest.fn().mockResolvedValue([]),
        findKnockoutRoundsByStage: jest.fn().mockResolvedValue([]),
        findKnockoutTiesByStage: jest.fn().mockResolvedValue([]),
      } as unknown as CompetitionStandingsRepository,
      {
        findFederationMeta: jest.fn().mockResolvedValue({
          id: 'fed-1',
          name: 'Liga',
          slug: 'liga',
          timezone: 'America/Sao_Paulo',
          currencySymbol: '€',
          assignmentMode: 'self_pick',
          hidePreDrawnRoster: true,
        }),
        listSeasonsByFederation: jest.fn().mockResolvedValue([
          {
            id: 'season-1',
            number: 1,
            name: 'T1',
            status: 'active',
            operationsConfig: {},
            financesConfig: {},
            draftConfig: {
              draftMode: 'balanced_auto',
              executionTiming: 'pre_deploy',
            },
          },
        ]),
        listSeasonClubs: jest.fn().mockResolvedValue([
          {
            id: 'c1',
            name: 'Clube Ocupado',
            abbreviation: 'OCU',
            logoUrl: '',
            primaryColor: null,
            divisionCompetitionId: 'league-1',
            managerId: 'm1',
            managerName: 'Tech 1',
            managerUsername: 'tech1',
            isOccupied: true,
            averageOvr: 84.5,
          },
          {
            id: 'c2',
            name: 'Clube Vago',
            abbreviation: 'VAG',
            logoUrl: '',
            primaryColor: null,
            divisionCompetitionId: 'league-1',
            managerId: null,
            managerName: null,
            managerUsername: null,
            isOccupied: false,
            averageOvr: 85.2,
          },
        ]),
        listSeasonClubPlayers: jest.fn().mockResolvedValue([]),
        findPlayersByIds: jest.fn().mockResolvedValue(new Map()),
        findPrimaryGoalkeeperIdsByClub: jest.fn().mockResolvedValue(new Map()),
      } as unknown as CompetitionFederationReadPort,
    );

    const overall = await useCase.execute({
      federationId: 'fed-1',
      competitionId: 'league-1',
      viewerRole: FederationMemberRole.MEMBER,
      viewerClubId: 'c1',
      scope: 'overall',
    });

    expect(overall.competition.trophyName).toBe('Taça Legacy');
    expect(overall.trophies).toHaveLength(1);
    expect(overall.standings[0].club.averageOvr).toBe(84.5);
    // Clube vago mascarado para MEMBER sob hidePreDrawnRoster + pre_deploy
    expect(overall.standings[1].club.averageOvr).toBeNull();
    expect(overall.standings[0].zones).toHaveLength(1);
    expect(overall.standings[0].isOfficialLeader).toBe(true);

    // Scope home: sem zonas oficiais nem coroa
    const home = await useCase.execute({
      federationId: 'fed-1',
      competitionId: 'league-1',
      viewerRole: FederationMemberRole.OWNER,
      viewerClubId: null,
      scope: 'home',
    });
    expect(home.zones).toEqual([]);
    expect(home.standings[0].zones).toEqual([]);
    expect(home.standings[0].isOfficialLeader).toBe(false);
    // OWNER enxerga averageOvr mesmo em clube vago
    expect(
      home.standings.find((s) => s.club.id === 'c2')!.club.averageOvr,
    ).toBe(85.2);
    // A17-10: summary permanece refletindo o desempenho geral mesmo sob scope='home' (bestAway continua populado!)
    expect(home.summary.bestAttack?.club.id).toBe('c1');
    expect(home.summary.bestAway?.club.id).toBe('c2');
  });

  it('PLT-TEN-01: lança CompetitionNotFoundError quando competição não pertence ao tenant', async () => {
    const useCase = new GetCompetitionStandingsUseCase(
      {
        findById: jest.fn().mockResolvedValue(null),
      } as unknown as CompetitionRepository,
      {} as unknown as CompetitionStandingsRepository,
      {
        findFederationMeta: jest.fn().mockResolvedValue({
          id: 'fed-1',
          name: 'Liga',
          slug: 'liga',
          timezone: 'America/Sao_Paulo',
          currencySymbol: '€',
          assignmentMode: 'self_pick',
          hidePreDrawnRoster: false,
        }),
      } as unknown as CompetitionFederationReadPort,
    );

    await expect(
      useCase.execute({
        federationId: 'fed-1',
        competitionId: 'other-comp',
        viewerRole: FederationMemberRole.MEMBER,
        viewerClubId: null,
      }),
    ).rejects.toBeInstanceOf(CompetitionNotFoundError);
  });
});
