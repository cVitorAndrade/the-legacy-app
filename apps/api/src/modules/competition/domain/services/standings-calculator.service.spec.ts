import { CompetitionQualificationRule } from '../entities/competition-qualification-rule.entity';
import { CompetitionStage } from '../entities/competition-stage.entity';
import { Competition } from '../entities/competition.entity';
import { StageStanding } from '../entities/stage-standing.entity';
import {
  buildScopedStandingRows,
  computeCompetitionZones,
  computeStageStandings,
  resolveZonesForPosition,
} from './standings-calculator.service';

describe('StandingsCalculatorService (CMP-PTS-01, CMP-ZON-01, FIN-CAP-01, T04-05, A17-02/04/10)', () => {
  const now = new Date('2026-06-10T12:00:00.000Z');
  let idSeq = 0;
  const nextId = () => `st-${++idSeq}`;

  beforeEach(() => {
    idSeq = 0;
  });

  it('CMP-PTS-01 / FIN-CAP-01 / T04-05: aplica pontuação customizada, pointsDeduction, head_to_head e pula cartões sem coleta (nunca usa averageOvr)', () => {
    const standings = computeStageStandings({
      federationId: 'fed-1',
      seasonId: 'season-1',
      competitionId: 'comp-1',
      stageId: 'stage-1',
      groupId: null,
      clubIds: ['c1', 'c2', 'c3'],
      confirmedMatches: [
        {
          id: 'm1',
          groupId: null,
          roundNumber: 1,
          homeClubId: 'c1',
          awayClubId: 'c2',
          homeScore: 2,
          awayScore: 1,
          outcomeKind: 'normal',
          confirmedAt: new Date('2026-06-02T12:00:00.000Z'),
        },
        {
          id: 'm2',
          groupId: null,
          roundNumber: 2,
          homeClubId: 'c2',
          awayClubId: 'c3',
          homeScore: 3,
          awayScore: 0,
          outcomeKind: 'normal',
          confirmedAt: new Date('2026-06-04T12:00:00.000Z'),
        },
      ],
      cardEvents: [
        { clubId: 'c1', type: 'yellow' },
        { clubId: 'c1', type: 'red' },
      ],
      pointsWin: 5,
      pointsDraw: 2,
      pointsLoss: 0,
      // c1 e c2 empatam em 5 pontos (1V cada); head_to_head desempata a favor de c1 (venceu c2 por 2x1)
      tiebreakers: ['head_to_head', 'goal_diff', 'yellow_cards', 'draw'],
      resultDetailLevel: 'score_only', // cartões devem ser pulados
      pointsDeductionByClubId: new Map([['c3', 1]]),
      previousRankByClubId: new Map([
        ['c1', 2],
        ['c2', 1],
      ]),
      now,
      generateId: nextId,
    });

    expect(standings.map((s) => s.clubId)).toEqual(['c1', 'c2', 'c3']);
    expect(standings[0].points).toBe(5);
    expect(standings[0].previousRank).toBe(2);
    expect(standings[1].points).toBe(5);
    expect(standings[1].goalDifference).toBe(2); // melhor SG, mas perdeu no H2H
    expect(standings[2].points).toBe(-1); // 0 - 1 dedução
    expect(standings[2].pointsDeduction).toBe(1);

    // Splits home + away batem exatamente com overall
    for (const row of standings) {
      expect(row.played).toBe(row.homePlayed + row.awayPlayed);
      expect(row.goalsFor).toBe(row.homeGoalsFor + row.awayGoalsFor);
      expect(row.points).toBe(
        row.homePoints + row.awayPoints - row.pointsDeduction,
      );
    }
  });

  it('CMP-ZON-01 / A17-02 / A17-D3: projeta múltiplas zonas simultâneas sem playoffs e sem rebaixamento em liga única', () => {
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
        clubsCount: 8,
        format: 'points_knockout',
        scheduleConfig: {},
        promotionSlots: 0,
        relegationSlots: 0, // liga única: zero rebaixamento
        createdAt: now,
        updatedAt: now,
      },
      'league-a',
    );
    const leagueStages = [
      new CompetitionStage({
        federationId: 'fed-1',
        competitionId: 'league-a',
        order: 1,
        name: 'Fase Classificatória',
        type: 'LEAGUE',
        config: { advancementRule: { qualifiersCount: 4 } },
      }),
      new CompetitionStage({
        federationId: 'fed-1',
        competitionId: 'league-a',
        order: 2,
        name: 'Mata-Mata Final',
        type: 'KNOCKOUT',
        config: { qualifiersCount: 4 },
      }),
    ];

    const cup = new Competition(
      {
        federationId: 'fed-1',
        seasonId: 'season-1',
        seriesId: 'ser-cup',
        kind: 'cup',
        category: 'main',
        name: 'Copa Elite',
        acronym: 'CPE',
        color: '#00e3fd',
        clubsCount: 8,
        format: 'groups_knockout',
        scheduleConfig: {},
        createdAt: now,
        updatedAt: now,
      },
      'cup-1',
    );
    const cupRule = new CompetitionQualificationRule({
      federationId: 'fed-1',
      targetCompetitionId: 'cup-1',
      sourceType: 'league_positions',
      sourceCompetitionId: 'league-a',
      positionFrom: 1,
      slotsCount: 2,
      entryStage: 'knockout_bye',
      targetStageOrder: 2,
    });

    const zones = computeCompetitionZones({
      competition: serieA,
      stages: leagueStages,
      allSeasonCompetitions: [
        { competition: serieA, qualificationRules: [] },
        { competition: cup, qualificationRules: [cupRule] },
      ],
    });

    expect(zones.some((z) => z.kind === 'relegation')).toBe(false);
    expect(zones.map((z) => z.kind)).toEqual(['knockout', 'cup_bye']);

    // Posição 1 acumula Mata-Mata Final (precedência 1) + Copa Bye (precedência 2)
    const pos1 = resolveZonesForPosition(zones, 1);
    expect(pos1.zones).toHaveLength(2);
    expect(pos1.primaryZone?.kind).toBe('knockout');

    // Posição 3 tem apenas Mata-Mata Final
    const pos3 = resolveZonesForPosition(zones, 3);
    expect(pos3.zones).toHaveLength(1);
    expect(pos3.primaryZone?.kind).toBe('knockout');

    // Posição 8 não tem zona nenhuma
    const pos8 = resolveZonesForPosition(zones, 8);
    expect(pos8.zones).toHaveLength(0);
    expect(pos8.primaryZone).toBeNull();
  });

  it('A17-10 / A17-04: splits home/away removem zonas oficiais e coroa de líder e calculam winRate sobre pointsWin real', () => {
    const standings = computeStageStandings({
      federationId: 'fed-1',
      seasonId: 'season-1',
      competitionId: 'comp-1',
      stageId: 'stage-1',
      groupId: null,
      clubIds: ['c1', 'c2'],
      confirmedMatches: [
        {
          id: 'm1',
          groupId: null,
          roundNumber: 1,
          homeClubId: 'c1',
          awayClubId: 'c2',
          homeScore: 0,
          awayScore: 1,
          outcomeKind: 'normal',
          confirmedAt: now,
        },
      ],
      cardEvents: [],
      pointsWin: 2,
      pointsDraw: 1,
      pointsLoss: 0,
      tiebreakers: ['wins', 'draw'],
      resultDetailLevel: 'full_with_cards',
      now,
      generateId: nextId,
    });

    const zones = [
      {
        id: 'z-1',
        kind: 'promotion' as const,
        label: 'Acesso',
        shortLabel: 'ACESSO',
        description: 'Acesso',
        fromPosition: 1,
        toPosition: 1,
        color: '#22c55e',
        targetCompetitionId: null,
        targetCompetitionName: null,
      },
    ];

    const overall = buildScopedStandingRows({
      standings,
      scope: 'overall',
      zones,
      pointsWin: 2,
    });
    expect(overall[0].clubId).toBe('c2');
    expect(overall[0].winRate).toBe(100); // 2 / (1 * 2) = 100%
    expect(overall[0].isOfficialLeader).toBe(true);
    expect(overall[0].primaryZone?.kind).toBe('promotion');

    const away = buildScopedStandingRows({
      standings,
      scope: 'away',
      zones,
      pointsWin: 2,
    });
    expect(away[0].clubId).toBe('c2');
    expect(away[0].zones).toEqual([]);
    expect(away[0].primaryZone).toBeNull();
    expect(away[0].isOfficialLeader).toBe(false);

    // Clampa winRate em >= 0 quando pointsDeduction deixa pontuação negativa
    const negativeStanding = new StageStanding({
      federationId: 'fed-1',
      seasonId: 'season-1',
      competitionId: 'league-1',
      stageId: 'stage-1',
      clubId: 'c-neg',
      position: 1,
      homeLost: 1,
      homeGoalsFor: 0,
      homeGoalsAgainst: 1,
      homePoints: 0,
      pointsDeduction: 6,
    });
    const overallNeg = buildScopedStandingRows({
      standings: [negativeStanding],
      scope: 'overall',
      zones: [],
      pointsWin: 3,
    });
    expect(overallNeg[0].points).toBe(-6);
    expect(overallNeg[0].winRate).toBe(0);
  });
});
