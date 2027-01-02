import { DomainError } from 'src/shared/domain/errors/domain.error';
import { CompetitionQualificationRule } from './competition-qualification-rule.entity';
import { CompetitionSeries } from './competition-series.entity';
import { CompetitionStage } from './competition-stage.entity';
import { Competition } from './competition.entity';

describe('CompetitionSeries, Competition, CompetitionStage & CompetitionQualificationRule Entities', () => {
  it('CMP-SER-01 & CMP-DIV-01: cria CompetitionSeries válida com troféu opcional e rejeita campos inválidos', () => {
    const series = new CompetitionSeries(
      {
        federationId: 'fed-1',
        kind: 'league',
        name: 'Série A Elite',
        acronym: 'sae',
        color: '#9cff93',
        divisionLevel: 1,
        trophyName: 'Taça Elite',
      },
      'series-1',
    );
    expect(series.id).toBe('series-1');
    expect(series.acronym).toBe('SAE');
    expect(series.trophyName).toBe('Taça Elite');
    expect(series.isActive).toBe(true);

    expect(
      () =>
        new CompetitionSeries({
          federationId: '  ',
          kind: 'league',
          name: 'Série A',
          acronym: 'SA',
          color: '#9cff93',
          divisionLevel: 1,
        }),
    ).toThrow(DomainError);

    expect(
      () =>
        new CompetitionSeries({
          federationId: 'fed-1',
          kind: 'league',
          name: 'Série A',
          acronym: 'SA',
          color: '#9cff93',
          divisionLevel: 0,
        }),
    ).toThrow(DomainError);

    expect(
      () =>
        new CompetitionSeries({
          federationId: 'fed-1',
          kind: 'league',
          name: 'Série A',
          acronym: 'SA',
          color: '#fff',
          divisionLevel: 1,
        }),
    ).toThrow(DomainError);
  });

  it('CMP-SER-01, CMP-DIV-01 & CMP-ZON-01: cria Competition válida com seriesId obrigatório e rejeita invariantes quebrados (zero playoffs, cor, teto 32/140, extremos)', () => {
    const comp = new Competition(
      {
        federationId: 'fed-1',
        seasonId: 'season-1',
        seriesId: 'series-1',
        kind: 'league',
        name: 'Série A Elite',
        acronym: 'sae',
        color: '#9cff93',
        divisionLevel: 1,
        clubsCount: 20,
        format: 'points',
        scheduleConfig: {},
      },
      'comp-1',
    );
    expect(comp.id).toBe('comp-1');
    expect(comp.seriesId).toBe('series-1');
    expect(comp.acronym).toBe('SAE');
    expect(comp.status).toBe('pending');

    expect(
      () =>
        new Competition({
          federationId: '',
          seasonId: 'season-1',
          seriesId: 'series-1',
          kind: 'league',
          name: 'Série A',
          acronym: 'SA',
          color: '#9cff93',
          divisionLevel: 1,
          clubsCount: 2,
          format: 'points',
          scheduleConfig: {},
        }),
    ).toThrow(DomainError);

    expect(
      () =>
        new Competition({
          federationId: 'fed-1',
          seasonId: 'season-1',
          seriesId: '  ',
          kind: 'league',
          name: 'Série A',
          acronym: 'SA',
          color: '#9cff93',
          divisionLevel: 1,
          clubsCount: 2,
          format: 'points',
          scheduleConfig: {},
        }),
    ).toThrow(DomainError);

    expect(
      () =>
        new Competition({
          federationId: 'fed-1',
          seasonId: 'season-1',
          seriesId: 'series-1',
          kind: 'league',
          name: 'A',
          acronym: 'SA',
          color: '#9cff93',
          divisionLevel: 1,
          clubsCount: 2,
          format: 'points',
          scheduleConfig: {},
        }),
    ).toThrow(DomainError);

    expect(
      () =>
        new Competition({
          federationId: 'fed-1',
          seasonId: 'season-1',
          seriesId: 'series-1',
          kind: 'league',
          name: 'Série A',
          acronym: 'SA',
          color: '#9cff93',
          divisionLevel: 1,
          clubsCount: 1,
          format: 'points',
          scheduleConfig: {},
        }),
    ).toThrow(DomainError);

    expect(
      () =>
        new Competition({
          federationId: 'fed-1',
          seasonId: 'season-1',
          seriesId: 'series-1',
          kind: 'league',
          name: 'Série B',
          acronym: 'SB',
          color: '#9cff93',
          divisionLevel: 2,
          clubsCount: 4,
          format: 'points',
          promotionSlots: 2,
          relegationSlots: 2,
          scheduleConfig: {},
        }),
    ).toThrow(DomainError);

    // 1ª divisão não pode ter promotionSlots > 0 (CMP-ZON-01)
    expect(
      () =>
        new Competition({
          federationId: 'fed-1',
          seasonId: 'season-1',
          seriesId: 'series-1',
          kind: 'league',
          name: 'Série A',
          acronym: 'SA',
          color: '#9cff93',
          divisionLevel: 1,
          clubsCount: 16,
          format: 'points',
          promotionSlots: 1,
          scheduleConfig: {},
        }),
    ).toThrow(DomainError);

    // Liga acima de 32 clubes rejeitada (CMP-DIV-01)
    expect(
      () =>
        new Competition({
          federationId: 'fed-1',
          seasonId: 'season-1',
          seriesId: 'series-1',
          kind: 'league',
          name: 'Liga 33',
          acronym: 'L33',
          color: '#9cff93',
          divisionLevel: 1,
          clubsCount: 33,
          format: 'points',
          scheduleConfig: {},
        }),
    ).toThrow(DomainError);

    // Cor não-hex ou vazia rejeitada sem fallback silencioso (CMP-DIV-01, A05-16)
    expect(
      () =>
        new Competition({
          federationId: 'fed-1',
          seasonId: 'season-1',
          seriesId: 'series-1',
          kind: 'league',
          name: 'Série A',
          acronym: 'SA',
          color: '#fff',
          divisionLevel: 1,
          clubsCount: 16,
          format: 'points',
          scheduleConfig: {},
        }),
    ).toThrow(DomainError);

    expect(
      () =>
        new Competition({
          federationId: 'fed-1',
          seasonId: 'season-1',
          seriesId: 'series-1',
          kind: 'league',
          name: 'Série A',
          acronym: 'SA',
          color: '   ',
          divisionLevel: 1,
          clubsCount: 16,
          format: 'points',
          scheduleConfig: {},
        }),
    ).toThrow(DomainError);

    // Tetos de name (> 60) e acronym (> 10) e auto-referência em destinos (A05-16)
    expect(
      () =>
        new Competition({
          federationId: 'fed-1',
          seasonId: 'season-1',
          seriesId: 'series-1',
          kind: 'league',
          name: 'A'.repeat(61),
          acronym: 'SA',
          color: '#9cff93',
          divisionLevel: 1,
          clubsCount: 16,
          format: 'points',
          scheduleConfig: {},
        }),
    ).toThrow(DomainError);

    expect(
      () =>
        new Competition({
          federationId: 'fed-1',
          seasonId: 'season-1',
          seriesId: 'series-1',
          kind: 'league',
          name: 'Série A',
          acronym: 'A'.repeat(11),
          color: '#9cff93',
          divisionLevel: 1,
          clubsCount: 16,
          format: 'points',
          scheduleConfig: {},
        }),
    ).toThrow(DomainError);

    expect(
      () =>
        new Competition(
          {
            federationId: 'fed-1',
            seasonId: 'season-1',
            seriesId: 'series-1',
            kind: 'league',
            name: 'Série B',
            acronym: 'SB',
            color: '#9cff93',
            divisionLevel: 2,
            clubsCount: 16,
            format: 'points',
            relegationSlots: 2,
            relegationDestinationId: 'comp-self',
            scheduleConfig: {},
          },
          'comp-self',
        ),
    ).toThrow(DomainError);

    expect(
      () =>
        new CompetitionSeries({
          federationId: 'fed-1',
          kind: 'league',
          name: 'S'.repeat(61),
          acronym: 'SA',
          color: '#9cff93',
          divisionLevel: 1,
        }),
    ).toThrow(DomainError);

    expect(
      () =>
        new CompetitionSeries({
          federationId: 'fed-1',
          kind: 'league',
          name: 'Série A',
          acronym: 'S'.repeat(11),
          color: '#9cff93',
          divisionLevel: 1,
        }),
    ).toThrow(DomainError);

    expect(
      () =>
        new CompetitionSeries({
          federationId: 'fed-1',
          kind: 'league',
          name: 'Série A',
          acronym: 'SA',
          color: '',
          divisionLevel: 1,
        }),
    ).toThrow(DomainError);

    const skippedCup = new Competition({
      federationId: 'fed-1',
      seasonId: 'season-1',
      seriesId: 'series-2',
      kind: 'cup',
      category: 'supercup',
      name: 'Supercopa',
      acronym: 'SPC',
      color: '#00e3fd',
      clubsCount: 2,
      format: 'knockout',
      status: 'skipped',
      scheduleConfig: {},
    });
    expect(skippedCup.status).toBe('skipped');
  });

  it('CMP-QLF-01, CMP-QLF-02 & CMP-QLF-03: valida invariantes de CompetitionStage e CompetitionQualificationRule (priority, anti-auto-referência, consistência)', () => {
    const stage = new CompetitionStage({
      federationId: 'fed-1',
      competitionId: 'comp-1',
      order: 1,
      name: 'Fase de Grupos',
      type: 'GROUP_STAGE',
      config: {},
    });
    expect(stage.order).toBe(1);
    expect(stage.type).toBe('GROUP_STAGE');

    expect(
      () =>
        new CompetitionStage({
          federationId: 'fed-1',
          competitionId: 'comp-1',
          order: 0,
          name: 'Bad',
          type: 'LEAGUE',
          config: {},
        }),
    ).toThrow(DomainError);

    const rule = new CompetitionQualificationRule({
      federationId: 'fed-1',
      targetCompetitionId: 'cup-1',
      sourceCompetitionId: 'league-1',
      sourceType: 'league_positions',
      positionFrom: 1,
      slotsCount: 4,
      entryStage: 'knockout_bye',
      targetStageOrder: 2,
      priority: 3,
    });
    expect(rule.targetStageOrder).toBe(2);
    expect(rule.priority).toBe(3);

    expect(
      () =>
        new CompetitionQualificationRule({
          federationId: 'fed-1',
          targetCompetitionId: 'cup-1',
          sourceCompetitionId: 'league-1',
          sourceType: 'league_positions',
          slotsCount: 1,
          entryStage: 'initial',
          priority: -1,
        }),
    ).toThrow(DomainError);

    // Anti-auto-referência (A06-02)
    expect(
      () =>
        new CompetitionQualificationRule({
          federationId: 'fed-1',
          targetCompetitionId: 'cup-1',
          sourceCompetitionId: 'cup-1',
          sourceType: 'cup_champion',
          slotsCount: 1,
          entryStage: 'initial',
        }),
    ).toThrow(DomainError);

    // Origem obrigatória sem sourceCompetitionId (A06-11)
    expect(
      () =>
        new CompetitionQualificationRule({
          federationId: 'fed-1',
          targetCompetitionId: 'cup-1',
          sourceCompetitionId: null,
          sourceType: 'league_positions',
          slotsCount: 4,
          entryStage: 'initial',
        }),
    ).toThrow(DomainError);

    // cup_champion > 2 vagas (A06-11)
    expect(
      () =>
        new CompetitionQualificationRule({
          federationId: 'fed-1',
          targetCompetitionId: 'cup-1',
          sourceCompetitionId: 'cup-2',
          sourceType: 'cup_champion',
          slotsCount: 3,
          entryStage: 'initial',
        }),
    ).toThrow(DomainError);

    expect(
      () =>
        new CompetitionQualificationRule({
          federationId: 'fed-1',
          targetCompetitionId: 'cup-1',
          sourceCompetitionId: 'league-1',
          sourceType: 'league_positions',
          slotsCount: 0,
          entryStage: 'initial',
        }),
    ).toThrow(DomainError);
  });

  it('CMP-FMT-01 / CMP-QLF-02: valida transições de ciclo de vida start(), finish() e markSkipped() em Competition e CompetitionStage', () => {
    const t0 = new Date('2026-06-01T12:00:00.000Z');
    const t1 = new Date('2026-06-02T12:00:00.000Z');

    const comp = new Competition(
      {
        federationId: 'fed-1',
        seasonId: 'season-1',
        seriesId: 'series-1',
        kind: 'cup',
        category: 'main',
        name: 'Copa A',
        acronym: 'CPA',
        color: '#00e3fd',
        clubsCount: 4,
        format: 'knockout',
        scheduleConfig: {},
      },
      'comp-life',
    );
    comp.start(t0);
    expect(comp.status).toBe('active');
    expect(() => comp.start(t1)).toThrow(DomainError);
    comp.finish(t1);
    expect(comp.status).toBe('finished');
    expect(() => comp.markSkipped(t1)).toThrow(DomainError);

    const skippedComp = new Competition(
      {
        federationId: 'fed-1',
        seasonId: 'season-1',
        seriesId: 'series-2',
        kind: 'cup',
        category: 'supercup',
        name: 'Supercopa',
        acronym: 'SUP',
        color: '#f59e0b',
        clubsCount: 2,
        format: 'knockout',
        scheduleConfig: {},
      },
      'comp-skip',
    );
    skippedComp.markSkipped(t0);
    expect(skippedComp.status).toBe('skipped');
    expect(() => skippedComp.start(t1)).toThrow(DomainError);

    const stage = new CompetitionStage(
      {
        federationId: 'fed-1',
        competitionId: 'comp-life',
        order: 1,
        name: 'Fase 1',
        type: 'LEAGUE',
        config: {},
      },
      'stage-life',
    );
    stage.start(t0);
    expect(stage.status).toBe('active');
    expect(() => stage.start(t1)).toThrow(DomainError);
    stage.finish(t1);
    expect(stage.status).toBe('finished');
    expect(() => stage.finish(t1)).toThrow(DomainError);

    const skippedStage = new CompetitionStage(
      {
        federationId: 'fed-1',
        competitionId: 'comp-skip',
        order: 1,
        name: 'Final',
        type: 'KNOCKOUT',
        config: {},
      },
      'stage-skip',
    );
    skippedStage.markSkipped(t0);
    expect(skippedStage.status).toBe('skipped');
    expect(() => skippedStage.start(t1)).toThrow(DomainError);
  });
});
