import { CompetitionStage } from 'src/modules/competition/domain/entities/competition-stage.entity';
import { Competition } from 'src/modules/competition/domain/entities/competition.entity';
import { KnockoutTie } from 'src/modules/competition/domain/entities/knockout.entities';
import { StageStanding } from 'src/modules/competition/domain/entities/stage-standing.entity';
import {
  buildFinishedOriginMaps,
  extractCompetitionStageRules,
} from './competition-config-reader';

describe('competition-config-reader (CMP-FMT-01, CMP-QLF-02, CMP-PTS-01)', () => {
  const now = new Date('2026-06-01T12:00:00.000Z');

  it('CMP-PTS-01 / CMP-FMT-01: extrai regras de stages de liga points_knockout e copa groups_knockout com defaults seguros', () => {
    const comp = new Competition(
      {
        federationId: 'fed-1',
        seasonId: 'season-1',
        seriesId: 'ser-1',
        kind: 'cup',
        category: 'main',
        name: 'Copa Legacy',
        acronym: 'CL',
        color: '#00e3fd',
        clubsCount: 16,
        format: 'groups_knockout',
        scheduleConfig: { missingOriginContingency: 'RANDOM' },
      },
      'cup-1',
    );
    const st1 = new CompetitionStage(
      {
        federationId: 'fed-1',
        competitionId: 'cup-1',
        order: 1,
        name: 'Grupos',
        type: 'GROUP_STAGE',
        config: {
          matchFormat: 'single',
          pointsWin: 3,
          pointsDraw: 1,
          pointsLoss: 0,
          groupsCount: 4,
          advancePerGroup: 2,
          tiebreakers: ['goal_diff', 'goals_for', 'draw'],
        },
      },
      'st-1',
    );
    const st2 = new CompetitionStage(
      {
        federationId: 'fed-1',
        competitionId: 'cup-1',
        order: 2,
        name: 'Mata-Mata',
        type: 'KNOCKOUT',
        config: {
          legs: 'two_legs',
          finalLegs: 'single_leg',
          tiebreak: 'penalties_direct',
          awayGoalsRule: true,
          seedingMode: 'fixed_bracket',
          thirdPlaceMatch: true,
        },
      },
      'st-2',
    );

    const rules = extractCompetitionStageRules(comp, [st2, st1]);
    expect(rules.stage1?.id).toBe('st-1');
    expect(rules.knockoutStage?.id).toBe('st-2');
    expect(rules.matchFormat).toBe('single');
    expect(rules.groupsCount).toBe(4);
    expect(rules.advancePerGroup).toBe(2);
    expect(rules.knockoutTiebreak).toBe('penalties_direct');
    expect(rules.awayGoalsRule).toBe(true);
    expect(rules.seedingMode).toBe('fixed_bracket');
    expect(rules.thirdPlaceMatch).toBe(true);
    expect(rules.missingOriginContingency).toBe('RANDOM');
  });

  it('CMP-FMT-01 / CMP-QLF-02: buildFinishedOriginMaps promove campeão e vice do Mata-Mata Final em liga points_knockout e ignora ligas não encerradas', () => {
    const leaguePk = new Competition(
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
        format: 'points_knockout',
        status: 'finished',
        scheduleConfig: {},
      },
      'league-pk',
    );
    const st1 = new CompetitionStage(
      {
        federationId: 'fed-1',
        competitionId: 'league-pk',
        order: 1,
        name: 'Fase Classificatória',
        type: 'LEAGUE',
        status: 'finished',
        config: {},
      },
      'st-pk-1',
    );
    const leagueActive = new Competition(
      {
        federationId: 'fed-1',
        seasonId: 'season-1',
        seriesId: 'ser-b',
        kind: 'league',
        name: 'Série B',
        acronym: 'SRB',
        color: '#3b82f6',
        divisionLevel: 2,
        clubsCount: 4,
        format: 'points',
        status: 'active',
        scheduleConfig: {},
      },
      'league-active',
    );
    const cupSkipped = new Competition(
      {
        federationId: 'fed-1',
        seasonId: 'season-1',
        seriesId: 'ser-cup',
        kind: 'cup',
        category: 'supercup',
        name: 'Supercopa',
        acronym: 'SUP',
        color: '#f59e0b',
        clubsCount: 2,
        format: 'knockout',
        status: 'skipped',
        scheduleConfig: {},
      },
      'cup-skipped',
    );

    // Na Fase 1, a ordem foi c1, c2, c3, c4; porém c4 venceu a Final sobre c2!
    const standings = ['c1', 'c2', 'c3', 'c4'].map(
      (clubId, idx) =>
        new StageStanding({
          federationId: 'fed-1',
          seasonId: 'season-1',
          competitionId: 'league-pk',
          stageId: 'st-pk-1',
          clubId,
          position: idx + 1,
        }),
    );

    const finalTie = new KnockoutTie({
      federationId: 'fed-1',
      seasonId: 'season-1',
      competitionId: 'league-pk',
      stageId: 'st-pk-2',
      roundId: 'kr-fin',
      tieCode: 'FIN-1',
      slotOrder: 1,
      status: 'finished',
      homeClubId: 'c2',
      awayClubId: 'c4',
      homeSeedLabel: '2º',
      awaySeedLabel: '4º',
      winnerClubId: 'c4',
      loserClubId: 'c2',
      decidedBy: 'regular',
      createdAt: now,
      updatedAt: now,
    });

    const maps = buildFinishedOriginMaps({
      currentCompetitions: [
        { competition: leaguePk, stages: [st1], qualificationRules: [] },
        { competition: leagueActive, stages: [], qualificationRules: [] },
        { competition: cupSkipped, stages: [], qualificationRules: [] },
      ],
      currentStandings: standings,
      currentFinalTies: new Map([['league-pk', finalTie]]),
    });

    // Campeão oficial = c4 (1º), Vice = c2 (2º), seguidos de c1 e c3!
    expect(
      maps.finishedLeagueByCompetitionId.get('league-pk')?.rankedClubIds,
    ).toEqual(['c4', 'c2', 'c1', 'c3']);
    expect(maps.finishedLeagueByCompetitionId.has('league-active')).toBe(false);
    expect(maps.skippedCompetitionIds.has('cup-skipped')).toBe(true);
  });
});
