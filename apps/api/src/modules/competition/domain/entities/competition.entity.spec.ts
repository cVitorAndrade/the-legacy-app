import { DomainError } from 'src/shared/domain/errors/domain.error';
import { CompetitionQualificationRule } from './competition-qualification-rule.entity';
import { CompetitionStage } from './competition-stage.entity';
import { Competition } from './competition.entity';

describe('Competition, CompetitionStage & CompetitionQualificationRule Entities', () => {
  it('cria Competition válida normalizando sigla e rejeita invariantes quebrados', () => {
    const comp = new Competition(
      {
        federationId: 'fed-1',
        seasonId: 'season-1',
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
    expect(comp.acronym).toBe('SAE');
    expect(comp.status).toBe('pending');

    expect(
      () =>
        new Competition({
          federationId: '',
          seasonId: 'season-1',
          kind: 'league',
          name: 'Série A',
          acronym: 'SA',
          color: '#fff',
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
          kind: 'league',
          name: 'A',
          acronym: 'SA',
          color: '#fff',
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
          kind: 'league',
          name: 'Série A',
          acronym: 'SA',
          color: '#fff',
          clubsCount: 1,
          format: 'points',
          scheduleConfig: {},
        }),
    ).toThrow(DomainError);
  });

  it('valida invariantes de CompetitionStage e CompetitionQualificationRule', () => {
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
    });
    expect(rule.targetStageOrder).toBe(2);

    expect(
      () =>
        new CompetitionQualificationRule({
          federationId: 'fed-1',
          targetCompetitionId: 'cup-1',
          sourceType: 'league_positions',
          slotsCount: 0,
          entryStage: 'initial',
        }),
    ).toThrow(DomainError);
  });
});
