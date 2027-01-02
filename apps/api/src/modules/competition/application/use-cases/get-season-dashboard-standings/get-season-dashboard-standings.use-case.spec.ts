import { CompetitionFederationReadPort } from 'src/modules/competition/application/ports/competition-federation-read.port';
import { CompetitionParticipant } from 'src/modules/competition/domain/entities/competition-participant.entity';
import { CompetitionQualificationRule } from 'src/modules/competition/domain/entities/competition-qualification-rule.entity';
import { CompetitionStage } from 'src/modules/competition/domain/entities/competition-stage.entity';
import { Competition } from 'src/modules/competition/domain/entities/competition.entity';
import { StageStanding } from 'src/modules/competition/domain/entities/stage-standing.entity';
import { CompetitionRepository } from 'src/modules/competition/domain/repositories/competition.repository';
import { CompetitionStandingsRepository } from 'src/modules/competition/domain/repositories/competition-standings.repository';
import { GetSeasonDashboardStandingsUseCase } from './get-season-dashboard-standings.use-case';

describe('GetSeasonDashboardStandingsUseCase (A17-12, A06-07, CMP-QLF-02)', () => {
  it('retorna standing real para ligas ativas, contabiliza pendências reais e não gera falso-positivo em copa mista já completa', async () => {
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
        format: 'points',
        status: 'active',
        scheduleConfig: {},
      },
      'div-1',
    );
    const leagueStage = new CompetitionStage(
      {
        federationId: 'fed-1',
        competitionId: 'div-1',
        order: 1,
        name: 'Pontos Corridos',
        type: 'LEAGUE',
        config: {},
      },
      'st-league',
    );
    const cupPending = new Competition(
      {
        federationId: 'fed-1',
        seasonId: 'season-1',
        seriesId: 'ser-cup',
        kind: 'cup',
        category: 'main',
        name: 'Copa Manual',
        acronym: 'CM',
        color: '#00e3fd',
        clubsCount: 4,
        format: 'knockout',
        status: 'pending',
        scheduleConfig: { missingOriginContingency: 'MANUAL' },
      },
      'cup-1',
    );
    // Copa mista: 2 vagas automáticas (league_all de div-1) + 2 vagas manual_invite já preenchidas -> 0 pendências!
    const cupMixedReady = new Competition(
      {
        federationId: 'fed-1',
        seasonId: 'season-1',
        seriesId: 'ser-cup-2',
        kind: 'cup',
        category: 'main',
        name: 'Copa Mista Pronta',
        acronym: 'CMP',
        color: '#f59e0b',
        clubsCount: 4,
        format: 'knockout',
        status: 'pending',
        scheduleConfig: {},
      },
      'cup-2',
    );

    const standing = new StageStanding({
      federationId: 'fed-1',
      seasonId: 'season-1',
      competitionId: 'div-1',
      stageId: 'st-league',
      clubId: 'c1',
      position: 1,
      homeWon: 2,
      homeGoalsFor: 5,
      homeGoalsAgainst: 1,
      homePoints: 6,
    });

    const useCase = new GetSeasonDashboardStandingsUseCase(
      {
        findManyBySeason: jest.fn().mockResolvedValue([
          {
            competition: league,
            stages: [leagueStage],
            qualificationRules: [],
          },
          {
            competition: cupPending,
            stages: [],
            qualificationRules: [
              new CompetitionQualificationRule({
                federationId: 'fed-1',
                targetCompetitionId: 'cup-1',
                sourceType: 'manual_invite',
                slotsCount: 4,
                entryStage: 'initial',
              }),
            ],
          },
          {
            competition: cupMixedReady,
            stages: [],
            qualificationRules: [
              new CompetitionQualificationRule(
                {
                  federationId: 'fed-1',
                  targetCompetitionId: 'cup-2',
                  sourceType: 'league_all',
                  sourceCompetitionId: 'div-1',
                  slotsCount: 2,
                  entryStage: 'initial',
                  priority: 0,
                },
                'r-div1',
              ),
              new CompetitionQualificationRule(
                {
                  federationId: 'fed-1',
                  targetCompetitionId: 'cup-2',
                  sourceType: 'manual_invite',
                  slotsCount: 2,
                  entryStage: 'initial',
                  priority: 1,
                },
                'r-man2',
              ),
            ],
          },
        ]),
      } as unknown as CompetitionRepository,
      {
        findStandingsBySeason: jest.fn().mockResolvedValue([standing]),
        findFinalTiesBySeason: jest.fn().mockResolvedValue(new Map()),
        findParticipantsBySeason: jest.fn().mockResolvedValue([
          new CompetitionParticipant({
            federationId: 'fed-1',
            seasonId: 'season-1',
            competitionId: 'cup-2',
            clubId: 'c3',
            qualificationRuleId: 'r-man2',
            originType: 'manual_invite',
            manualOrder: 1,
          }),
          new CompetitionParticipant({
            federationId: 'fed-1',
            seasonId: 'season-1',
            competitionId: 'cup-2',
            clubId: 'c4',
            qualificationRuleId: 'r-man2',
            originType: 'manual_invite',
            manualOrder: 2,
          }),
        ]),
      } as unknown as CompetitionStandingsRepository,
      {
        listSeasonsByFederation: jest.fn().mockResolvedValue([
          {
            id: 'season-1',
            number: 1,
            name: 'T1',
            status: 'active',
            operationsConfig: {},
            financesConfig: {},
            draftConfig: {},
          },
        ]),
        listSeasonClubs: jest.fn().mockResolvedValue([
          { id: 'c1', name: 'A', divisionCompetitionId: 'div-1' },
          { id: 'c2', name: 'B', divisionCompetitionId: 'div-1' },
          { id: 'c3', name: 'C', divisionCompetitionId: 'div-2' },
          { id: 'c4', name: 'D', divisionCompetitionId: 'div-2' },
        ]),
      } as unknown as CompetitionFederationReadPort,
    );

    const res = await useCase.execute({
      federationId: 'fed-1',
      seasonId: 'season-1',
      seasonStatus: 'active',
    });

    expect(res.standingByClubId.get('c1')).toEqual({
      position: 1,
      played: 2,
      points: 6,
      wins: 2,
      draws: 0,
      losses: 0,
    });
    // Apenas cup-1 conta como pendente; cup-2 (mista com 2 automáticos + 2 manuais preenchidos) NÃO é falso-positivo!
    expect(res.pendingCupParticipantsCount).toBe(1);

    // Em draft, retorna vazio sem consultas
    const draftRes = await useCase.execute({
      federationId: 'fed-1',
      seasonId: 'season-1',
      seasonStatus: 'draft',
    });
    expect(draftRes.standingByClubId.size).toBe(0);
    expect(draftRes.pendingCupParticipantsCount).toBe(0);
  });
});
