import { CompetitionParticipant } from '../entities/competition-participant.entity';
import { CompetitionQualificationRule } from '../entities/competition-qualification-rule.entity';
import { Competition } from '../entities/competition.entity';
import {
  assignKnockoutSeedRanks,
  drawRandomContingencyParticipants,
  resolveCupQualification,
} from './qualification-resolver.service';

describe('QualificationResolverService (CMP-QLF-01, CMP-QLF-02, CMP-QLF-03, CMP-FMT-01)', () => {
  const now = new Date('2026-06-01T12:00:00.000Z');

  function makeCup(
    overrides: Partial<{
      id: string;
      clubsCount: number;
      format: 'knockout' | 'groups_knockout' | 'league_knockout';
      status: 'pending' | 'active' | 'finished' | 'skipped';
      missingOriginContingency: 'SKIP' | 'MANUAL' | 'RANDOM' | null;
    }> = {},
  ): Competition {
    return new Competition(
      {
        federationId: 'fed-1',
        seasonId: 'season-1',
        seriesId: 'series-cup',
        kind: 'cup',
        category: 'main',
        name: 'Copa Nacional',
        acronym: 'CN',
        color: '#00e3fd',
        clubsCount: overrides.clubsCount ?? 4,
        format: overrides.format ?? 'knockout',
        status: overrides.status ?? 'pending',
        scheduleConfig: overrides.missingOriginContingency
          ? { missingOriginContingency: overrides.missingOriginContingency }
          : {},
        createdAt: now,
        updatedAt: now,
      },
      overrides.id ?? 'cup-1',
    );
  }

  it('CMP-QLF-03: prioriza knockout_bye sobre initial e escorrega vaga redundante da liga automaticamente', () => {
    const cup = makeCup({ clubsCount: 4, format: 'groups_knockout' });
    // Regra 0 (initial): 1º..3º da Liga A; Regra 1 (knockout_bye): Campeão da Copa X (que também foi 1º da Liga A!)
    const rules = [
      new CompetitionQualificationRule(
        {
          federationId: 'fed-1',
          targetCompetitionId: cup.id,
          sourceType: 'league_positions',
          sourceCompetitionId: 'league-a',
          sourceSeriesId: 'ser-a',
          positionFrom: 1,
          slotsCount: 3,
          entryStage: 'initial',
          targetStageOrder: 1,
          priority: 0,
        },
        'r-league',
      ),
      new CompetitionQualificationRule(
        {
          federationId: 'fed-1',
          targetCompetitionId: cup.id,
          sourceType: 'cup_champion',
          sourceCompetitionId: 'cup-prev',
          sourceSeriesId: 'ser-cup-prev',
          positionFrom: 1,
          slotsCount: 1,
          entryStage: 'knockout_bye',
          targetStageOrder: 2,
          priority: 1,
        },
        'r-cup',
      ),
    ];

    const res = resolveCupQualification({
      competition: cup,
      qualificationRules: rules,
      allSeasonClubIds: ['c1', 'c2', 'c3', 'c4', 'c5'],
      clubIdsByDivisionCompetitionId: new Map(),
      finishedLeagueByCompetitionId: new Map([
        [
          'league-a',
          {
            competitionId: 'league-a',
            seriesId: 'ser-a',
            rankedClubIds: ['c1', 'c2', 'c3', 'c4', 'c5'],
          },
        ],
      ]),
      finishedLeagueBySeriesId: new Map(),
      finishedCupByCompetitionId: new Map([
        [
          'cup-prev',
          {
            competitionId: 'cup-prev',
            seriesId: 'ser-cup-prev',
            championClubId: 'c1',
            runnerUpClubId: 'c5',
          },
        ],
      ]),
      finishedCupBySeriesId: new Map(),
      skippedCompetitionIds: new Set(),
      existingParticipants: [],
    });

    expect(res.canStart).toBe(true);
    expect(res.resolvedSlots).toHaveLength(4);
    const c1Slot = res.resolvedSlots.find((s) => s.clubId === 'c1')!;
    expect(c1Slot.entryStage).toBe('knockout_bye');

    const initialSlots = res.resolvedSlots.filter(
      (s) => s.entryStage === 'initial',
    );
    expect(initialSlots.map((s) => s.clubId)).toEqual(['c2', 'c3', 'c4']);
    expect(initialSlots[2].originType).toBe('duplicate_fallback');
    expect(initialSlots[2].originPosition).toBe(4);
  });

  it('CMP-QLF-03: em dobradinha de Supercopa (1º Liga + Campeão Copa = mesmo clube), herda Vice da Liga (2º colocado); sem liga, cai para Vice da Copa', () => {
    const supercup = makeCup({ clubsCount: 2, format: 'knockout' });
    const rulesWithLeague = [
      new CompetitionQualificationRule(
        {
          federationId: 'fed-1',
          targetCompetitionId: supercup.id,
          sourceType: 'league_positions',
          sourceCompetitionId: 'league-a',
          sourceSeriesId: 'ser-a',
          positionFrom: 1,
          slotsCount: 1,
          entryStage: 'initial',
          priority: 0,
        },
        'r-1',
      ),
      new CompetitionQualificationRule(
        {
          federationId: 'fed-1',
          targetCompetitionId: supercup.id,
          sourceType: 'cup_champion',
          sourceCompetitionId: 'cup-a',
          sourceSeriesId: 'ser-cup-a',
          positionFrom: 1,
          slotsCount: 1,
          entryStage: 'initial',
          priority: 1,
        },
        'r-2',
      ),
    ];

    const resWithLeague = resolveCupQualification({
      competition: supercup,
      qualificationRules: rulesWithLeague,
      allSeasonClubIds: ['c1', 'c2', 'c3', 'c4'],
      clubIdsByDivisionCompetitionId: new Map(),
      finishedLeagueByCompetitionId: new Map([
        [
          'league-a',
          {
            competitionId: 'league-a',
            seriesId: 'ser-a',
            rankedClubIds: ['c1', 'c2', 'c3', 'c4'],
          },
        ],
      ]),
      finishedLeagueBySeriesId: new Map(),
      finishedCupByCompetitionId: new Map([
        [
          'cup-a',
          {
            competitionId: 'cup-a',
            seriesId: 'ser-cup-a',
            championClubId: 'c1',
            runnerUpClubId: 'c4',
          },
        ],
      ]),
      finishedCupBySeriesId: new Map(),
      skippedCompetitionIds: new Set(),
      existingParticipants: [],
    });

    expect(resWithLeague.canStart).toBe(true);
    expect(resWithLeague.resolvedSlots.map((s) => s.clubId)).toEqual([
      'c1',
      'c2',
    ]);
    expect(resWithLeague.resolvedSlots[1].originType).toBe(
      'duplicate_fallback',
    );

    // Sem liga entre as origens (duas copas ganhas pelo mesmo clube) -> fallback Vice da Copa
    const rulesOnlyCups = [
      new CompetitionQualificationRule(
        {
          federationId: 'fed-1',
          targetCompetitionId: supercup.id,
          sourceType: 'cup_champion',
          sourceCompetitionId: 'cup-a',
          sourceSeriesId: 'ser-cup-a',
          positionFrom: 1,
          slotsCount: 1,
          entryStage: 'initial',
          priority: 0,
        },
        'rc-1',
      ),
      new CompetitionQualificationRule(
        {
          federationId: 'fed-1',
          targetCompetitionId: supercup.id,
          sourceType: 'cup_champion',
          sourceCompetitionId: 'cup-b',
          sourceSeriesId: 'ser-cup-b',
          positionFrom: 1,
          slotsCount: 1,
          entryStage: 'initial',
          priority: 1,
        },
        'rc-2',
      ),
    ];

    const resOnlyCups = resolveCupQualification({
      competition: supercup,
      qualificationRules: rulesOnlyCups,
      allSeasonClubIds: ['c1', 'c2', 'c3', 'c4'],
      clubIdsByDivisionCompetitionId: new Map(),
      finishedLeagueByCompetitionId: new Map(),
      finishedLeagueBySeriesId: new Map(),
      finishedCupByCompetitionId: new Map([
        [
          'cup-a',
          {
            competitionId: 'cup-a',
            seriesId: 'ser-cup-a',
            championClubId: 'c1',
            runnerUpClubId: 'c3',
          },
        ],
        [
          'cup-b',
          {
            competitionId: 'cup-b',
            seriesId: 'ser-cup-b',
            championClubId: 'c1',
            runnerUpClubId: 'c4',
          },
        ],
      ]),
      finishedCupBySeriesId: new Map(),
      skippedCompetitionIds: new Set(),
      existingParticipants: [],
    });

    expect(resOnlyCups.canStart).toBe(true);
    expect(resOnlyCups.resolvedSlots.map((s) => s.clubId)).toEqual([
      'c1',
      'c4',
    ]);
    expect(resOnlyCups.resolvedSlots[1].originType).toBe('duplicate_fallback');
  });

  it('CMP-QLF-02: trata contingências SKIP, MANUAL e RANDOM quando liga de origem não foi encerrada (nunca usa tabela parcial)', () => {
    const rule = new CompetitionQualificationRule(
      {
        federationId: 'fed-1',
        targetCompetitionId: 'cup-1',
        sourceType: 'league_positions',
        sourceCompetitionId: 'league-a',
        sourceSeriesId: 'ser-a',
        positionFrom: 1,
        slotsCount: 4,
        entryStage: 'initial',
        priority: 0,
      },
      'r-1',
    );

    const baseArgs = {
      qualificationRules: [rule],
      allSeasonClubIds: ['c1', 'c2', 'c3', 'c4', 'c5', 'c6'],
      clubIdsByDivisionCompetitionId: new Map(),
      finishedLeagueByCompetitionId: new Map(),
      finishedLeagueBySeriesId: new Map(),
      finishedCupByCompetitionId: new Map(),
      finishedCupBySeriesId: new Map(),
      skippedCompetitionIds: new Set<string>(),
      existingParticipants: [] as CompetitionParticipant[],
    };

    const skipRes = resolveCupQualification({
      ...baseArgs,
      competition: makeCup({ missingOriginContingency: 'SKIP' }),
    });
    expect(skipRes.effectiveStatus).toBe('skipped');
    expect(skipRes.canStart).toBe(false);

    const manualPending = resolveCupQualification({
      ...baseArgs,
      competition: makeCup({ missingOriginContingency: 'MANUAL' }),
    });
    expect(manualPending.effectiveStatus).toBe('pending_participants');
    expect(manualPending.needsManualSelection).toBe(true);
    expect(manualPending.missingContingencySlots).toBe(4);
    expect(manualPending.canStart).toBe(false);

    const randomPending = resolveCupQualification({
      ...baseArgs,
      competition: makeCup({ missingOriginContingency: 'RANDOM' }),
    });
    expect(randomPending.needsRandomDraw).toBe(true);
    expect(randomPending.missingContingencySlots).toBe(4);

    // Sorteio determinístico preenche exatamente 4 vagas sem duplicar
    const drawn = drawRandomContingencyParticipants({
      allSeasonClubIds: baseArgs.allSeasonClubIds,
      alreadySelectedClubIds: new Set(),
      neededByeSlots: 0,
      neededInitialSlots: 4,
      drawSeed: 'draw-seed-abc',
    });
    expect(drawn).toHaveLength(4);
    expect(new Set(drawn.map((d) => d.clubId)).size).toBe(4);

    const drawnParticipants = drawn.map(
      (d) =>
        new CompetitionParticipant({
          federationId: 'fed-1',
          seasonId: 'season-1',
          competitionId: 'cup-1',
          clubId: d.clubId,
          originType: 'contingency_random',
          entryStage: d.entryStage,
          manualOrder: d.manualOrder,
          drawSeed: d.drawSeed,
        }),
    );

    const randomReady = resolveCupQualification({
      ...baseArgs,
      competition: makeCup({ missingOriginContingency: 'RANDOM' }),
      existingParticipants: drawnParticipants,
    });
    expect(randomReady.canStart).toBe(true);
    expect(randomReady.effectiveStatus).toBe('ready');
    expect(randomReady.resolvedCount).toBe(4);

    // Copa aguardando after_competition (contingency null) NÃO aciona seleção manual nem sorteio
    const waitingOrigin = resolveCupQualification({
      ...baseArgs,
      competition: makeCup({ missingOriginContingency: null }),
    });
    expect(waitingOrigin.effectiveStatus).toBe('pending_participants');
    expect(waitingOrigin.needsManualSelection).toBe(false);
    expect(waitingOrigin.needsRandomDraw).toBe(false);
    expect(waitingOrigin.canStart).toBe(false);
  });

  it('CMP-FMT-01 (A06 Decisão #4): assignKnockoutSeedRanks ordena knockout_bye por rulePriority ASC e Stage 1 de grupos por posição no grupo + tiebreakers (ignorando head_to_head entre grupos)', () => {
    const seeds = assignKnockoutSeedRanks({
      stageId: 'stage-ko',
      stage1Type: 'GROUP_STAGE',
      tiebreakers: ['wins', 'goal_diff', 'goals_for', 'head_to_head', 'draw'],
      hasCards: true,
      byeEntries: [
        {
          clubId: 'bye-rule-1',
          rulePriority: 1,
          originPosition: 1,
          manualOrder: null,
        },
        {
          clubId: 'bye-rule-0-pos2',
          rulePriority: 0,
          originPosition: 2,
          manualOrder: null,
        },
        {
          clubId: 'bye-rule-0-pos1',
          rulePriority: 0,
          originPosition: 1,
          manualOrder: null,
        },
      ],
      stage1Qualifiers: [
        {
          clubId: 'gB-1st',
          rankInGroupOrLeague: 1,
          points: 9,
          won: 3,
          goalDifference: 7,
          goalsFor: 9,
          goalsAgainst: 2,
          yellowCards: 1,
          secondYellowCards: 0,
          redCards: 0,
        },
        {
          clubId: 'gA-1st',
          rankInGroupOrLeague: 1,
          points: 9,
          won: 3,
          goalDifference: 4,
          goalsFor: 6,
          goalsAgainst: 2,
          yellowCards: 0,
          secondYellowCards: 0,
          redCards: 0,
        },
        {
          clubId: 'gA-2nd',
          rankInGroupOrLeague: 2,
          points: 6,
          won: 2,
          goalDifference: 2,
          goalsFor: 5,
          goalsAgainst: 3,
          yellowCards: 2,
          secondYellowCards: 0,
          redCards: 0,
        },
      ],
    });

    expect(seeds.map((s) => ({ id: s.clubId, rank: s.seedRank }))).toEqual([
      { id: 'bye-rule-0-pos1', rank: 1 },
      { id: 'bye-rule-0-pos2', rank: 2 },
      { id: 'bye-rule-1', rank: 3 },
      { id: 'gB-1st', rank: 4 },
      { id: 'gA-1st', rank: 5 },
      { id: 'gA-2nd', rank: 6 },
    ]);
  });

  it('CMP-QLF-03: league_all sobreposto com knockout_bye (cup_champion) usa Vice em duplicate_fallback ou abre shortfall sem deadlock', () => {
    const cup = makeCup({ clubsCount: 5, format: 'groups_knockout' });
    const rules = [
      new CompetitionQualificationRule(
        {
          federationId: 'fed-1',
          targetCompetitionId: cup.id,
          sourceType: 'league_all',
          sourceCompetitionId: 'div-b',
          slotsCount: 4,
          entryStage: 'initial',
          priority: 0,
        },
        'r-div-b',
      ),
      new CompetitionQualificationRule(
        {
          federationId: 'fed-1',
          targetCompetitionId: cup.id,
          sourceType: 'cup_champion',
          sourceCompetitionId: 'cup-origin',
          sourceSeriesId: 'ser-origin',
          slotsCount: 1,
          entryStage: 'knockout_bye',
          priority: 1,
        },
        'r-cup-bye',
      ),
    ];

    // c1 (da Série B) venceu cup-origin sobre c5 (fora da Série B) -> c5 entra como duplicate_fallback e copa fica pronta!
    const withRunnerUp = resolveCupQualification({
      competition: cup,
      qualificationRules: rules,
      allSeasonClubIds: ['c1', 'c2', 'c3', 'c4', 'c5', 'c6'],
      clubIdsByDivisionCompetitionId: new Map([
        ['div-b', ['c1', 'c2', 'c3', 'c4']],
      ]),
      finishedLeagueByCompetitionId: new Map(),
      finishedLeagueBySeriesId: new Map(),
      finishedCupByCompetitionId: new Map([
        [
          'cup-origin',
          {
            competitionId: 'cup-origin',
            seriesId: 'ser-origin',
            championClubId: 'c1',
            runnerUpClubId: 'c5',
          },
        ],
      ]),
      finishedCupBySeriesId: new Map(),
      skippedCompetitionIds: new Set(),
      existingParticipants: [],
    });
    expect(withRunnerUp.canStart).toBe(true);
    expect(withRunnerUp.resolvedSlots).toHaveLength(5);
    expect(
      withRunnerUp.resolvedSlots.find((s) => s.clubId === 'c5')?.originType,
    ).toBe('duplicate_fallback');

    // Caso extremo: Vice também era da Série B -> abre shortfall + needsManualSelection=true (zero deadlock!)
    const bothInDivB = resolveCupQualification({
      competition: cup,
      qualificationRules: rules,
      allSeasonClubIds: ['c1', 'c2', 'c3', 'c4', 'c5', 'c6'],
      clubIdsByDivisionCompetitionId: new Map([
        ['div-b', ['c1', 'c2', 'c3', 'c4']],
      ]),
      finishedLeagueByCompetitionId: new Map(),
      finishedLeagueBySeriesId: new Map(),
      finishedCupByCompetitionId: new Map([
        [
          'cup-origin',
          {
            competitionId: 'cup-origin',
            seriesId: 'ser-origin',
            championClubId: 'c1',
            runnerUpClubId: 'c2',
          },
        ],
      ]),
      finishedCupBySeriesId: new Map(),
      skippedCompetitionIds: new Set(),
      existingParticipants: [],
    });
    expect(bothInDivB.canStart).toBe(false);
    expect(bothInDivB.missingContingencyInitial).toBe(1);
    expect(bothInDivB.needsManualSelection).toBe(true);
  });

  it('CMP-QLF-02: em T2+, copa com startTrigger=after_competition não antecipa resultado de T-1 via seriesId', () => {
    const supercupT2 = new Competition(
      {
        federationId: 'fed-1',
        seasonId: 'season-2',
        seriesId: 'ser-supercup',
        kind: 'cup',
        category: 'supercup',
        name: 'Supercopa T2',
        acronym: 'SUP',
        color: '#f59e0b',
        clubsCount: 2,
        format: 'knockout',
        status: 'pending',
        scheduleConfig: {
          startTrigger: 'after_competition',
          startReferenceCompetitionIds: ['league-t2'],
        },
      },
      'supercup-t2',
    );
    const rule = new CompetitionQualificationRule({
      federationId: 'fed-1',
      targetCompetitionId: 'supercup-t2',
      sourceType: 'league_positions',
      sourceCompetitionId: 'league-t2',
      sourceSeriesId: 'ser-league',
      positionFrom: 1,
      slotsCount: 2,
      entryStage: 'initial',
    });

    const res = resolveCupQualification({
      competition: supercupT2,
      qualificationRules: [rule],
      allSeasonClubIds: ['c1', 'c2', 'c3', 'c4'],
      clubIdsByDivisionCompetitionId: new Map(),
      finishedLeagueByCompetitionId: new Map(), // league-t2 ainda em andamento!
      finishedLeagueBySeriesId: new Map([
        [
          'ser-league',
          {
            competitionId: 'league-t1',
            seriesId: 'ser-league',
            rankedClubIds: ['c1', 'c2', 'c3', 'c4'],
          },
        ],
      ]),
      finishedCupByCompetitionId: new Map(),
      finishedCupBySeriesId: new Map(),
      skippedCompetitionIds: new Set(),
      existingParticipants: [],
    });

    expect(res.canStart).toBe(false);
    expect(res.hasPendingOrigins).toBe(true);
    expect(res.needsManualSelection).toBe(false);
  });
});
