import { DomainError } from 'src/shared/domain/errors/domain.error';
import { StageGroup, StageStanding } from './stage-standing.entity';

describe('StageGroup & StageStanding Entities (CMP-STG-01, CMP-PTS-01, FIN-CAP-01)', () => {
  it('CMP-STG-01: cria StageGroup válido e rejeita nome/shortName vazios ou order <= 0', () => {
    const group = new StageGroup(
      {
        federationId: 'fed-1',
        seasonId: 'season-1',
        competitionId: 'cup-1',
        stageId: 'stage-1',
        name: 'Grupo A',
        shortName: 'A',
        order: 1,
      },
      'grp-1',
    );
    expect(group.id).toBe('grp-1');
    expect(group.shortName).toBe('A');

    expect(
      () =>
        new StageGroup({
          federationId: 'fed-1',
          seasonId: 'season-1',
          competitionId: 'cup-1',
          stageId: 'stage-1',
          name: 'Grupo A',
          shortName: 'A',
          order: 0,
        }),
    ).toThrow(DomainError);

    expect(
      () =>
        new StageGroup({
          federationId: 'fed-1',
          seasonId: 'season-1',
          competitionId: 'cup-1',
          stageId: 'stage-1',
          name: ' ',
          shortName: 'A',
          order: 1,
        }),
    ).toThrow(DomainError);
  });

  it('CMP-STG-01 / FIN-CAP-01: cria StageStanding derivando totais dos splits (incluindo pointsDeduction negativo) e valida invariantes M10', () => {
    const standing = new StageStanding(
      {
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
        awayDrawn: 1,
        awayGoalsFor: 1,
        awayGoalsAgainst: 1,
        awayPoints: 1,
        pointsDeduction: 6,
        form: ['W', 'D'],
        homeForm: ['W'],
        awayForm: ['D'],
      },
      'std-1',
    );

    expect(standing.played).toBe(2);
    expect(standing.won).toBe(1);
    expect(standing.drawn).toBe(1);
    expect(standing.lost).toBe(0);
    expect(standing.goalsFor).toBe(3);
    expect(standing.goalsAgainst).toBe(1);
    expect(standing.goalDifference).toBe(2);
    expect(standing.points).toBe(-2); // (3 + 1) - 6

    // Rejeita inconsistência de splits (played != homePlayed + awayPlayed)
    expect(
      () =>
        new StageStanding({
          federationId: 'fed-1',
          seasonId: 'season-1',
          competitionId: 'league-1',
          stageId: 'st-1',
          clubId: 'c1',
          position: 1,
          played: 5,
          homePlayed: 1,
          homeWon: 1,
        }),
    ).toThrow(DomainError);

    // Rejeita pointsDeduction < 0, position <= 0, form > 5 e símbolo inválido
    expect(
      () =>
        new StageStanding({
          federationId: 'fed-1',
          seasonId: 'season-1',
          competitionId: 'league-1',
          stageId: 'st-1',
          clubId: 'c1',
          position: 1,
          pointsDeduction: -1,
        }),
    ).toThrow(DomainError);

    expect(
      () =>
        new StageStanding({
          federationId: 'fed-1',
          seasonId: 'season-1',
          competitionId: 'league-1',
          stageId: 'st-1',
          clubId: 'c1',
          position: 0,
        }),
    ).toThrow(DomainError);

    expect(
      () =>
        new StageStanding({
          federationId: 'fed-1',
          seasonId: 'season-1',
          competitionId: 'league-1',
          stageId: 'st-1',
          clubId: 'c1',
          position: 1,
          form: ['W', 'W', 'W', 'W', 'W', 'W'],
        }),
    ).toThrow(DomainError);
  });
});
