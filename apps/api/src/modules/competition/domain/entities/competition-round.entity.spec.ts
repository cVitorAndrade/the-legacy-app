import { DomainError } from 'src/shared/domain/errors/domain.error';
import { CompetitionRound, Trophy } from './competition-round.entity';

describe('CompetitionRound & Trophy Entities (MAT-PRZ-01, PLT-TIM-01, GAM-TRF-01)', () => {
  const opensAt = new Date('2026-06-01T12:00:00.000Z');
  const closesAt = new Date('2026-06-08T12:00:00.000Z');
  const graceEndsAt = new Date('2026-06-08T18:00:00.000Z');
  const extendedClosesAt = new Date('2026-06-09T18:00:00.000Z');

  it('MAT-PRZ-01 / PLT-TIM-01: cria CompetitionRound válida e enforça invariantes temporais UTC da M10', () => {
    const round = new CompetitionRound(
      {
        federationId: 'fed-1',
        seasonId: 'season-1',
        competitionId: 'league-1',
        stageId: 'st-1',
        roundNumber: 1,
        label: 'Rodada 1',
        opensAt,
        closesAt,
        graceEndsAt,
        extendedClosesAt,
        status: 'extended',
      },
      'rnd-1',
    );
    expect(round.id).toBe('rnd-1');
    expect(round.status).toBe('extended');

    // Rodada não-pending exige opensAt
    expect(
      () =>
        new CompetitionRound({
          federationId: 'fed-1',
          seasonId: 'season-1',
          competitionId: 'league-1',
          stageId: 'st-1',
          roundNumber: 1,
          label: 'Rodada 1',
          opensAt: null,
          status: 'open',
        }),
    ).toThrow(DomainError);

    // closesAt deve ser estritamente posterior a opensAt
    expect(
      () =>
        new CompetitionRound({
          federationId: 'fed-1',
          seasonId: 'season-1',
          competitionId: 'league-1',
          stageId: 'st-1',
          roundNumber: 1,
          label: 'Rodada 1',
          opensAt,
          closesAt: opensAt,
          status: 'open',
        }),
    ).toThrow(DomainError);

    // graceEndsAt deve ser >= closesAt
    expect(
      () =>
        new CompetitionRound({
          federationId: 'fed-1',
          seasonId: 'season-1',
          competitionId: 'league-1',
          stageId: 'st-1',
          roundNumber: 1,
          label: 'Rodada 1',
          opensAt,
          closesAt,
          graceEndsAt: opensAt,
          status: 'open',
        }),
    ).toThrow(DomainError);

    // status 'extended' exige extendedClosesAt > closesAt
    expect(
      () =>
        new CompetitionRound({
          federationId: 'fed-1',
          seasonId: 'season-1',
          competitionId: 'league-1',
          stageId: 'st-1',
          roundNumber: 1,
          label: 'Rodada 1',
          opensAt,
          closesAt,
          graceEndsAt,
          extendedClosesAt: null,
          status: 'extended',
        }),
    ).toThrow(DomainError);
  });

  it('GAM-TRF-01: cria Trophy válido e rejeita categoria inválida ou título vazio', () => {
    const trophy = new Trophy(
      {
        federationId: 'fed-1',
        seasonId: 'season-1',
        competitionSeriesId: 'ser-1',
        competitionId: 'league-1',
        clubId: 'c1',
        managerMemberId: 'mem-1',
        userId: 'user-1',
        playerId: 'p-1',
        category: 'top_scorer',
        title: 'Artilheiro da Série A',
        awardedAt: opensAt,
      },
      'tr-1',
    );
    expect(trophy.id).toBe('tr-1');
    expect(trophy.category).toBe('top_scorer');

    expect(
      () =>
        new Trophy({
          federationId: 'fed-1',
          seasonId: 'season-1',
          category: 'invalid_cat' as never,
          title: 'Prêmio',
          awardedAt: opensAt,
        }),
    ).toThrow(DomainError);

    expect(
      () =>
        new Trophy({
          federationId: 'fed-1',
          seasonId: 'season-1',
          category: 'champion',
          title: '   ',
          awardedAt: opensAt,
        }),
    ).toThrow(DomainError);
  });
});
