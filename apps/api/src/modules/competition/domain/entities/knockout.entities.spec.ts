import { DomainError } from 'src/shared/domain/errors/domain.error';
import { KnockoutRound, KnockoutTie } from './knockout.entities';

describe('KnockoutRound & KnockoutTie Entities (CMP-FMT-01, MAT-WO-01)', () => {
  it('CMP-FMT-01: valida coerência isThirdPlace <-> roundType e legsFormat em KnockoutRound', () => {
    const thirdPlace = new KnockoutRound(
      {
        federationId: 'fed-1',
        seasonId: 'season-1',
        competitionId: 'cup-1',
        stageId: 'st-1',
        name: 'Disputa de 3º Lugar',
        shortName: '3º',
        roundOrder: 3,
        roundType: 'third_place',
        legsFormat: 'single_leg',
        isThirdPlace: true,
      },
      'kr-3p',
    );
    expect(thirdPlace.isThirdPlace).toBe(true);

    expect(
      () =>
        new KnockoutRound({
          federationId: 'fed-1',
          seasonId: 'season-1',
          competitionId: 'cup-1',
          stageId: 'st-1',
          name: 'Final',
          shortName: 'FIN',
          roundOrder: 4,
          roundType: 'final',
          legsFormat: 'single_leg',
          isThirdPlace: true,
        }),
    ).toThrow(DomainError);

    expect(
      () =>
        new KnockoutRound({
          federationId: 'fed-1',
          seasonId: 'season-1',
          competitionId: 'cup-1',
          stageId: 'st-1',
          name: 'Semis',
          shortName: 'SF',
          roundOrder: 0,
          roundType: 'regular',
          legsFormat: 'two_legs',
          isThirdPlace: false,
        }),
    ).toThrow(DomainError);
  });

  it('CMP-FMT-01 / MAT-WO-01: valida KnockoutTie (BYE, walkover, admin_decision, ponteiros pareados e anti-auto-confronto)', () => {
    const byeTie = new KnockoutTie(
      {
        federationId: 'fed-1',
        seasonId: 'season-1',
        competitionId: 'cup-1',
        stageId: 'st-1',
        roundId: 'kr-1',
        tieCode: 'PREL-1',
        slotOrder: 1,
        status: 'finished',
        isBye: true,
        homeClubId: 'c1',
        awayClubId: null,
        homeSeedLabel: 'Seed #1',
        awaySeedLabel: 'BYE',
        winnerClubId: 'c1',
        loserClubId: null,
        decidedBy: 'bye',
        nextTieId: 'tie-qf-1',
        nextTieSlot: 'home',
      },
      'tie-bye',
    );
    expect(byeTie.isBye).toBe(true);
    expect(byeTie.decidedBy).toBe('bye');

    const woTie = new KnockoutTie({
      federationId: 'fed-1',
      seasonId: 'season-1',
      competitionId: 'cup-1',
      stageId: 'st-1',
      roundId: 'kr-2',
      tieCode: 'FIN-1',
      slotOrder: 1,
      status: 'finished',
      homeClubId: 'c1',
      awayClubId: 'c2',
      homeSeedLabel: 'A',
      awaySeedLabel: 'B',
      winnerClubId: 'c1',
      loserClubId: 'c2',
      decidedBy: 'walkover',
    });
    expect(woTie.decidedBy).toBe('walkover');

    // Rejeita BYE com 2 clubes
    expect(
      () =>
        new KnockoutTie({
          federationId: 'fed-1',
          seasonId: 'season-1',
          competitionId: 'cup-1',
          stageId: 'st-1',
          roundId: 'kr-1',
          tieCode: 'PREL-2',
          slotOrder: 2,
          status: 'finished',
          isBye: true,
          homeClubId: 'c1',
          awayClubId: 'c2',
          homeSeedLabel: 'A',
          awaySeedLabel: 'B',
          winnerClubId: 'c1',
          decidedBy: 'bye',
        }),
    ).toThrow(DomainError);

    // Rejeita homeClubId === awayClubId
    expect(
      () =>
        new KnockoutTie({
          federationId: 'fed-1',
          seasonId: 'season-1',
          competitionId: 'cup-1',
          stageId: 'st-1',
          roundId: 'kr-1',
          tieCode: 'SF-1',
          slotOrder: 1,
          status: 'scheduled',
          homeClubId: 'c1',
          awayClubId: 'c1',
          homeSeedLabel: 'A',
          awaySeedLabel: 'A',
        }),
    ).toThrow(DomainError);

    // Rejeita nextTieId sem nextTieSlot
    expect(
      () =>
        new KnockoutTie({
          federationId: 'fed-1',
          seasonId: 'season-1',
          competitionId: 'cup-1',
          stageId: 'st-1',
          roundId: 'kr-1',
          tieCode: 'SF-1',
          slotOrder: 1,
          homeSeedLabel: 'A',
          awaySeedLabel: 'B',
          nextTieId: 'tie-fin',
          nextTieSlot: null,
        }),
    ).toThrow(DomainError);

    // Rejeita status 'finished' sem winnerClubId ou decidedBy
    expect(
      () =>
        new KnockoutTie({
          federationId: 'fed-1',
          seasonId: 'season-1',
          competitionId: 'cup-1',
          stageId: 'st-1',
          roundId: 'kr-1',
          tieCode: 'SF-2',
          slotOrder: 2,
          status: 'finished',
          homeClubId: 'c1',
          awayClubId: 'c2',
          homeSeedLabel: 'A',
          awaySeedLabel: 'B',
          winnerClubId: null,
          decidedBy: null,
        }),
    ).toThrow(DomainError);
  });
});
