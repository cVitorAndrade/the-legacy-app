import { DomainError } from 'src/shared/domain/errors/domain.error';
import {
  compileCupStages,
  compileLeagueStages,
  resolveQualificationTargetStageOrder,
} from './competition-stage-compiler';

describe('competition-stage-compiler (ADR 0002, A05, A06, T04-03)', () => {
  const createdAt = new Date('2026-12-07T00:00:00.000Z');
  let seq = 0;
  const generateId = () => `stage-${++seq}`;
  const validTiebreakers = ['wins', 'goal_diff', 'goals_for', 'draw'] as const;

  beforeEach(() => {
    seq = 0;
  });

  it('CMP-FMT-01 / CMP-CAL-01: compila liga points em [1: LEAGUE] com alternateHomeAway e points_knockout em [1: LEAGUE -> 2: KNOCKOUT (Mata-Mata Final)]', () => {
    const pointsStages = compileLeagueStages({
      federationId: 'fed-1',
      competitionId: 'comp-1',
      clubsCount: 16,
      leagueFormat: 'points',
      matchFormat: 'round_trip',
      alternateHomeAway: false,
      pointsWin: 3,
      pointsDraw: 1,
      pointsLoss: 0,
      tiebreakers: validTiebreakers,
      createdAt,
      generateId,
    });
    expect(pointsStages).toHaveLength(1);
    expect(pointsStages[0].order).toBe(1);
    expect(pointsStages[0].type).toBe('LEAGUE');
    expect(pointsStages[0].config['alternateHomeAway']).toBe(false);
    expect(pointsStages[0].config['tiebreakers']).toEqual(validTiebreakers);

    const finalStages = compileLeagueStages({
      federationId: 'fed-1',
      competitionId: 'comp-2',
      clubsCount: 8,
      leagueFormat: 'points_knockout',
      matchFormat: 'single',
      pointsWin: 3,
      pointsDraw: 1,
      pointsLoss: 0,
      tiebreakers: validTiebreakers,
      knockoutQualifiers: 4,
      knockoutLegs: 'two_legs',
      knockoutFinalLegs: 'single_leg',
      knockoutTiebreak: 'penalties_direct',
      knockoutAwayGoalsRule: true,
      knockoutThirdPlaceMatch: true,
      createdAt,
      generateId,
    });
    expect(finalStages.map((s) => [s.order, s.type, s.name])).toEqual([
      [1, 'LEAGUE', 'Fase Classificatória'],
      [2, 'KNOCKOUT', 'Mata-Mata Final'],
    ]);
    expect(finalStages[0].config['alternateHomeAway']).toBe(true);
    expect(finalStages[0].config['advancementRule']).toEqual({
      qualifiersCount: 4,
      targetStageOrder: 2,
    });
    expect(finalStages[1].config).toEqual({
      qualifiersCount: 4,
      legs: 'two_legs',
      finalLegs: 'single_leg',
      tiebreak: 'penalties_direct',
      awayGoalsRule: true,
      seedingMode: 'seeded_ranking',
      thirdPlaceMatch: true,
    });

    // Permite qualifiers === clubsCount (4 de 4 clubes usando 1ª fase para seeding)
    const allFourQualifiers = compileLeagueStages({
      federationId: 'fed-1',
      competitionId: 'comp-3a',
      clubsCount: 4,
      leagueFormat: 'points_knockout',
      matchFormat: 'round_trip',
      pointsWin: 3,
      pointsDraw: 1,
      pointsLoss: 0,
      tiebreakers: validTiebreakers,
      knockoutQualifiers: 4,
      knockoutLegs: 'two_legs',
      knockoutFinalLegs: 'single_leg',
      knockoutAwayGoalsRule: true,
      knockoutThirdPlaceMatch: true,
      createdAt,
      generateId,
    });
    expect(allFourQualifiers[1].config['qualifiersCount']).toBe(4);
    expect(allFourQualifiers[1].config['thirdPlaceMatch']).toBe(true);

    // Normaliza thirdPlaceMatch/awayGoalsRule/legs para 2 classificados (só Final em jogo único)
    const twoQualifiers = compileLeagueStages({
      federationId: 'fed-1',
      competitionId: 'comp-3',
      clubsCount: 4,
      leagueFormat: 'points_knockout',
      matchFormat: 'round_trip',
      pointsWin: 3,
      pointsDraw: 1,
      pointsLoss: 0,
      tiebreakers: validTiebreakers,
      knockoutQualifiers: 2,
      knockoutLegs: 'two_legs',
      knockoutFinalLegs: 'single_leg',
      knockoutAwayGoalsRule: true,
      knockoutThirdPlaceMatch: true,
      createdAt,
      generateId,
    });
    expect(twoQualifiers[1].config['awayGoalsRule']).toBe(false);
    expect(twoQualifiers[1].config['thirdPlaceMatch']).toBe(false);
    expect(twoQualifiers[1].config['legs']).toBe('single_leg');
  });

  it('CMP-FMT-01 / CMP-PTS-01: rejeita liga points_knockout com < 4 clubes, qualifiers > clubsCount ou fora de potência de 2, pontuação e desempates inválidos', () => {
    // clubsCount = 3 (< 4)
    expect(() =>
      compileLeagueStages({
        federationId: 'fed-1',
        competitionId: 'comp-1',
        clubsCount: 3,
        leagueFormat: 'points_knockout',
        matchFormat: 'round_trip',
        pointsWin: 3,
        pointsDraw: 1,
        pointsLoss: 0,
        tiebreakers: validTiebreakers,
        knockoutQualifiers: 2,
        createdAt,
        generateId,
      }),
    ).toThrow(DomainError);

    // qualifiers > clubsCount
    expect(() =>
      compileLeagueStages({
        federationId: 'fed-1',
        competitionId: 'comp-1',
        clubsCount: 4,
        leagueFormat: 'points_knockout',
        matchFormat: 'round_trip',
        pointsWin: 3,
        pointsDraw: 1,
        pointsLoss: 0,
        tiebreakers: validTiebreakers,
        knockoutQualifiers: 8,
        createdAt,
        generateId,
      }),
    ).toThrow(DomainError);

    // qualifiers = 6 (não é potência de 2)
    expect(() =>
      compileLeagueStages({
        federationId: 'fed-1',
        competitionId: 'comp-1',
        clubsCount: 8,
        leagueFormat: 'points_knockout',
        matchFormat: 'round_trip',
        pointsWin: 3,
        pointsDraw: 1,
        pointsLoss: 0,
        tiebreakers: validTiebreakers,
        knockoutQualifiers: 6,
        createdAt,
        generateId,
      }),
    ).toThrow(DomainError);

    // Pontuação incoerente (pointsWin <= pointsDraw)
    expect(() =>
      compileLeagueStages({
        federationId: 'fed-1',
        competitionId: 'comp-1',
        clubsCount: 8,
        leagueFormat: 'points',
        matchFormat: 'round_trip',
        pointsWin: 1,
        pointsDraw: 1,
        pointsLoss: 0,
        tiebreakers: validTiebreakers,
        createdAt,
        generateId,
      }),
    ).toThrow(DomainError);

    // tiebreakers sem "draw" por último ou com "goals_pro"
    expect(() =>
      compileLeagueStages({
        federationId: 'fed-1',
        competitionId: 'comp-1',
        clubsCount: 8,
        leagueFormat: 'points',
        matchFormat: 'round_trip',
        pointsWin: 3,
        pointsDraw: 1,
        pointsLoss: 0,
        tiebreakers: ['wins', 'goals_pro', 'draw'],
        createdAt,
        generateId,
      }),
    ).toThrow(DomainError);

    expect(() =>
      compileLeagueStages({
        federationId: 'fed-1',
        competitionId: 'comp-1',
        clubsCount: 8,
        leagueFormat: 'points',
        matchFormat: 'round_trip',
        pointsWin: 3,
        pointsDraw: 1,
        pointsLoss: 0,
        tiebreakers: ['draw', 'wins'],
        createdAt,
        generateId,
      }),
    ).toThrow(DomainError);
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
    'CMP-FMT-01: compila copa formato %s na sequência correta de stages puras com default round_trip na fase inicial',
    (cupFormat, expected) => {
      const stages = compileCupStages({
        federationId: 'fed-1',
        competitionId: 'cup-1',
        cupFormat,
        totalSlots: 16,
        groupsCount: 4,
        advancePerGroup: 2,
        leagueStageQualifiers: 8,
        knockoutLegs: 'two_legs',
        finalLegs: 'single_leg',
        knockoutTiebreak: 'extra_time_penalties',
        awayGoalsRule: false,
        seedingMode: 'seeded_ranking',
        thirdPlaceMatch: true,
        createdAt,
        generateId,
      });

      expect(stages.map((s) => [s.order, s.type])).toEqual(expected);
      if (cupFormat !== 'knockout') {
        expect(stages[0].config['matchFormat']).toBe('round_trip');
      }
    },
  );

  it('CMP-FMT-01 / CMP-QLF-01: separa initialStageSlots e byeStageSlots, suporta Supercopa 2 clubes e valida regras de todos avançam', () => {
    // Supercopa de 2 clubes normaliza legs=finalLegs, awayGoalsRule=false (jogo único) e thirdPlaceMatch=false
    const supercup = compileCupStages({
      federationId: 'fed-1',
      competitionId: 'supercup',
      cupFormat: 'knockout',
      totalSlots: 2,
      knockoutLegs: 'two_legs',
      finalLegs: 'single_leg',
      knockoutTiebreak: 'penalties_direct',
      awayGoalsRule: true,
      seedingMode: 'random',
      thirdPlaceMatch: true,
      createdAt,
      generateId,
    });
    expect(supercup[0].config['legs']).toBe('single_leg');
    expect(supercup[0].config['awayGoalsRule']).toBe(false);
    expect(supercup[0].config['thirdPlaceMatch']).toBe(false);

    // groups_knockout com 12 initial (4 grupos de 3, avançam 2 = 8) + 4 knockout_bye = 12 no mata-mata
    const withByes = compileCupStages({
      federationId: 'fed-1',
      competitionId: 'cup-bye',
      cupFormat: 'groups_knockout',
      totalSlots: 16,
      initialStageSlots: 12,
      byeStageSlots: 4,
      groupsCount: 4,
      advancePerGroup: 2,
      knockoutLegs: 'two_legs',
      finalLegs: 'single_leg',
      knockoutTiebreak: 'extra_time_penalties',
      awayGoalsRule: true,
      seedingMode: 'seeded_ranking',
      thirdPlaceMatch: true,
      createdAt,
      generateId,
    });
    expect(withByes[0].config['initialStageSlots']).toBe(12);
    expect(withByes[1].config['advancingCount']).toBe(8);
    expect(withByes[1].config['byeSlotsCount']).toBe(4);
    expect(withByes[1].config['totalKnockoutClubs']).toBe(12);

    // Rejeita knockout_bye em copa knockout direto
    expect(() =>
      compileCupStages({
        federationId: 'fed-1',
        competitionId: 'cup-ko',
        cupFormat: 'knockout',
        totalSlots: 8,
        initialStageSlots: 6,
        byeStageSlots: 2,
        knockoutLegs: 'two_legs',
        finalLegs: 'single_leg',
        knockoutTiebreak: 'extra_time_penalties',
        awayGoalsRule: false,
        seedingMode: 'seeded_ranking',
        thirdPlaceMatch: false,
        createdAt,
        generateId,
      }),
    ).toThrow(DomainError);

    // Rejeita groups_knockout onde todos avançam com < 3 clubes/grupo ou seedingMode = 'random'
    expect(() =>
      compileCupStages({
        federationId: 'fed-1',
        competitionId: 'cup-g',
        cupFormat: 'groups_knockout',
        totalSlots: 4,
        groupsCount: 2,
        advancePerGroup: 2,
        knockoutLegs: 'single_leg',
        finalLegs: 'single_leg',
        knockoutTiebreak: 'penalties_direct',
        awayGoalsRule: false,
        seedingMode: 'seeded_ranking',
        thirdPlaceMatch: false,
        createdAt,
        generateId,
      }),
    ).toThrow(DomainError);

    expect(() =>
      compileCupStages({
        federationId: 'fed-1',
        competitionId: 'cup-g',
        cupFormat: 'groups_knockout',
        totalSlots: 6,
        groupsCount: 2,
        advancePerGroup: 3,
        knockoutLegs: 'single_leg',
        finalLegs: 'single_leg',
        knockoutTiebreak: 'penalties_direct',
        awayGoalsRule: false,
        seedingMode: 'random',
        thirdPlaceMatch: false,
        createdAt,
        generateId,
      }),
    ).toThrow(DomainError);

    // Rejeita league_knockout onde todos avançam sem seedingMode = 'seeded_ranking'
    expect(() =>
      compileCupStages({
        federationId: 'fed-1',
        competitionId: 'cup-l',
        cupFormat: 'league_knockout',
        totalSlots: 8,
        leagueStageQualifiers: 8,
        knockoutLegs: 'two_legs',
        finalLegs: 'single_leg',
        knockoutTiebreak: 'extra_time_penalties',
        awayGoalsRule: false,
        seedingMode: 'fixed_bracket',
        thirdPlaceMatch: false,
        createdAt,
        generateId,
      }),
    ).toThrow(DomainError);

    // Rejeita groups_knockout com fase inicial vazia/subdimensionada (< 4) por excesso de knockout_bye
    expect(() =>
      compileCupStages({
        federationId: 'fed-1',
        competitionId: 'cup-empty-initial',
        cupFormat: 'groups_knockout',
        totalSlots: 8,
        initialStageSlots: 0,
        byeStageSlots: 8,
        groupsCount: 2,
        advancePerGroup: 1,
        knockoutLegs: 'two_legs',
        finalLegs: 'single_leg',
        knockoutTiebreak: 'extra_time_penalties',
        awayGoalsRule: false,
        seedingMode: 'seeded_ranking',
        thirdPlaceMatch: false,
        createdAt,
        generateId,
      }),
    ).toThrow(DomainError);

    // Aceita groups_knockout onde todos avançam com >= 3/grupo e fixed_bracket
    const groupsAllAdvanceValid = compileCupStages({
      federationId: 'fed-1',
      competitionId: 'cup-g-ok',
      cupFormat: 'groups_knockout',
      totalSlots: 6,
      groupsCount: 2,
      advancePerGroup: 3,
      knockoutLegs: 'single_leg',
      finalLegs: 'single_leg',
      knockoutTiebreak: 'penalties_direct',
      awayGoalsRule: false,
      seedingMode: 'fixed_bracket',
      thirdPlaceMatch: true,
      createdAt,
      generateId,
    });
    expect(groupsAllAdvanceValid[1].config['totalKnockoutClubs']).toBe(6);

    // Aceita league_knockout onde todos avançam com seeded_ranking + byeStageSlots > 0
    const leagueAllAdvanceWithByes = compileCupStages({
      federationId: 'fed-1',
      competitionId: 'cup-l-ok',
      cupFormat: 'league_knockout',
      totalSlots: 8,
      initialStageSlots: 4,
      byeStageSlots: 4,
      leagueStageQualifiers: 4,
      knockoutLegs: 'two_legs',
      finalLegs: 'single_leg',
      knockoutTiebreak: 'extra_time_penalties',
      awayGoalsRule: false,
      seedingMode: 'seeded_ranking',
      thirdPlaceMatch: true,
      createdAt,
      generateId,
    });
    expect(leagueAllAdvanceWithByes[1].config['byeSlotsCount']).toBe(4);
    expect(leagueAllAdvanceWithByes[1].config['totalKnockoutClubs']).toBe(8);
  });

  it('CMP-QLF-01: resolve targetStageOrder e rejeita knockout_bye em competições de 1 fase', () => {
    expect(resolveQualificationTargetStageOrder('initial', 2)).toBe(1);
    expect(resolveQualificationTargetStageOrder('initial', 1)).toBe(1);
    expect(resolveQualificationTargetStageOrder('knockout_bye', 2)).toBe(2);
    expect(() =>
      resolveQualificationTargetStageOrder('knockout_bye', 1),
    ).toThrow(DomainError);
  });
});
