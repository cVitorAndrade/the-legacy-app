import {
  compileCupStages,
  compileLeagueStages,
  resolveQualificationTargetStageOrder,
} from './competition-stage-compiler';

describe('competition-stage-compiler (ADR 0002)', () => {
  const createdAt = new Date('2026-12-07T00:00:00.000Z');
  let seq = 0;
  const generateId = () => `stage-${++seq}`;

  beforeEach(() => {
    seq = 0;
  });

  it('compila liga points em [1: LEAGUE] e points_knockout em [1: LEAGUE -> 2: KNOCKOUT]', () => {
    const pointsStages = compileLeagueStages({
      federationId: 'fed-1',
      competitionId: 'comp-1',
      leagueFormat: 'points',
      matchFormat: 'round_trip',
      pointsWin: 3,
      pointsDraw: 1,
      pointsLoss: 0,
      tiebreakers: ['wins', 'goal_diff'],
      createdAt,
      generateId,
    });
    expect(pointsStages).toHaveLength(1);
    expect(pointsStages[0].order).toBe(1);
    expect(pointsStages[0].type).toBe('LEAGUE');

    const playoffStages = compileLeagueStages({
      federationId: 'fed-1',
      competitionId: 'comp-2',
      leagueFormat: 'points_knockout',
      matchFormat: 'single',
      pointsWin: 3,
      pointsDraw: 1,
      pointsLoss: 0,
      tiebreakers: ['wins'],
      playoffQualifiers: 4,
      playoffLegs: 'two_legs',
      playoffFinalLegs: 'single_leg',
      createdAt,
      generateId,
    });
    expect(playoffStages.map((s) => [s.order, s.type])).toEqual([
      [1, 'LEAGUE'],
      [2, 'KNOCKOUT'],
    ]);
    expect(playoffStages[0].config['advancementRule']).toEqual({
      qualifiersCount: 4,
      targetStageOrder: 2,
    });
  });

  it.each([
    ['knockout', [[1, 'KNOCKOUT']]],
    [
      'groups_knockout',
      [
        [1, 'GROUP_STAGE'],
        [2, 'KNOCKOUT'],
      ],
    ],
    [
      'league_knockout',
      [
        [1, 'LEAGUE'],
        [2, 'KNOCKOUT'],
      ],
    ],
  ] as const)(
    'compila copa formato %s na sequência correta de stages puras',
    (cupFormat, expected) => {
      const stages = compileCupStages({
        federationId: 'fed-1',
        competitionId: 'cup-1',
        cupFormat,
        totalSlots: 16,
        groupsCount: 4,
        advancePerGroup: 2,
        groupStageMatchFormat: 'round_trip',
        leagueStageQualifiers: 8,
        knockoutLegs: 'two_legs',
        finalLegs: 'single_leg',
        knockoutTiebreak: 'extra_time_penalties',
        awayGoalsRule: false,
        seedingMode: 'seeded_ranking',
        thirdPlaceMatch: false,
        createdAt,
        generateId,
      });

      expect(stages.map((s) => [s.order, s.type])).toEqual(expected);
    },
  );

  it('resolve targetStageOrder para entrada initial e knockout_bye', () => {
    expect(resolveQualificationTargetStageOrder('initial', 2)).toBe(1);
    expect(resolveQualificationTargetStageOrder('knockout_bye', 2)).toBe(2);
    expect(resolveQualificationTargetStageOrder('knockout_bye', 1)).toBe(1);
  });
});
