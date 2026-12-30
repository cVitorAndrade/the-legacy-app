import { DomainError } from 'src/shared/domain/errors/domain.error';
import { ClubPlayer } from './club-player.entity';
import { Club } from './club.entity';
import { SeasonClub } from './season-club.entity';

describe('Club, SeasonClub & ClubPlayer Entities', () => {
  it('FED-CLB-01: cria Club permanente válido e SeasonClub por temporada, rejeitando invariantes inválidos', () => {
    const club = new Club(
      {
        federationId: 'fed-1',
        optClubIndex: 0,
        name: '  Arsenal  ',
        abbreviation: 'asn',
      },
      'club-1',
    );
    expect(club.id).toBe('club-1');
    expect(club.name).toBe('Arsenal');
    expect(club.abbreviation).toBe('ASN');
    expect(club.isEconomyFrozen).toBe(true);
    expect(club.version).toBe(1);

    const seasonClub = new SeasonClub(
      {
        federationId: 'fed-1',
        seasonId: 'season-1',
        clubId: club.id,
        divisionCompetitionId: 'comp-1',
        initialBudget: 50_000_000n,
      },
      'sc-1',
    );
    expect(seasonClub.id).toBe('sc-1');
    expect(seasonClub.initialBudget).toBe(50_000_000n);
    expect(seasonClub.divisionCompetitionId).toBe('comp-1');

    expect(
      () =>
        new Club({
          federationId: 'fed-1',
          optClubIndex: 140,
          name: 'Bad',
          abbreviation: 'BAD',
        }),
    ).toThrow(DomainError);

    expect(
      () =>
        new Club({
          federationId: 'fed-1',
          name: 'Bad',
          abbreviation: 'B',
        }),
    ).toThrow(DomainError);

    expect(
      () =>
        new Club({
          federationId: 'fed-1',
          name: 'Bad Color',
          abbreviation: 'BDC',
          primaryColor: 'red',
        }),
    ).toThrow(DomainError);

    expect(
      () =>
        new Club({
          federationId: 'fed-1',
          name: 'Bad Secondary',
          abbreviation: 'BDS',
          secondaryColor: '#123',
        }),
    ).toThrow(DomainError);

    const coloredClub = new Club({
      federationId: 'fed-1',
      name: 'Valid Hex',
      abbreviation: 'VHX',
      primaryColor: '#a1b2c3',
      secondaryColor: '#FFFFFF',
    });
    expect(coloredClub.primaryColor).toBe('#a1b2c3');
    expect(coloredClub.secondaryColor).toBe('#FFFFFF');

    expect(
      () =>
        new SeasonClub({
          federationId: 'fed-1',
          seasonId: 'season-1',
          clubId: 'club-1',
          initialBudget: -1n,
        }),
    ).toThrow(DomainError);
  });

  it('SQD-ELE-02 / SQD-ELE-03: valida limites de ClubPlayer, empréstimo com origem obrigatória e retrato de encerramento', () => {
    const cp = new ClubPlayer({
      federationId: 'fed-1',
      seasonId: 'season-1',
      clubId: 'club-1',
      playerId: 'player-1',
      optSlotIndex: 0,
      shirtNumber: 10,
      isPreAllocated: true,
      isOnLoan: true,
      loanFromClubId: 'club-origin',
      transferListing: 'for_sale',
      closingOverall: 88,
      closingAge: 26,
    });
    expect(cp.shirtNumber).toBe(10);
    expect(cp.isPreAllocated).toBe(true);
    expect(cp.isOnLoan).toBe(true);
    expect(cp.loanFromClubId).toBe('club-origin');
    expect(cp.transferListing).toBe('for_sale');
    expect(cp.closingOverall).toBe(88);
    expect(cp.closingAge).toBe(26);

    expect(
      () =>
        new ClubPlayer({
          federationId: 'fed-1',
          seasonId: 'season-1',
          clubId: 'club-1',
          playerId: 'player-1',
          shirtNumber: 10,
          transferListing: 'invalid_listing' as unknown as 'none',
        }),
    ).toThrow(DomainError);

    expect(
      () =>
        new ClubPlayer({
          federationId: 'fed-1',
          seasonId: 'season-1',
          clubId: 'club-1',
          playerId: 'player-1',
          shirtNumber: 10,
          isOnLoan: true,
          loanFromClubId: null,
        }),
    ).toThrow(DomainError);

    expect(
      () =>
        new ClubPlayer({
          federationId: 'fed-1',
          seasonId: 'season-1',
          clubId: 'club-1',
          playerId: 'player-1',
          shirtNumber: 10,
          isOnLoan: false,
          loanFromClubId: 'club-origin',
        }),
    ).toThrow(DomainError);

    expect(
      () =>
        new ClubPlayer({
          federationId: 'fed-1',
          seasonId: 'season-1',
          clubId: 'club-1',
          playerId: 'player-1',
          optSlotIndex: 32,
          shirtNumber: 10,
        }),
    ).toThrow(DomainError);

    expect(
      () =>
        new ClubPlayer({
          federationId: 'fed-1',
          seasonId: 'season-1',
          clubId: 'club-1',
          playerId: 'player-1',
          shirtNumber: 0,
        }),
    ).toThrow(DomainError);

    expect(
      () =>
        new ClubPlayer({
          federationId: 'fed-1',
          seasonId: 'season-1',
          clubId: 'club-1',
          playerId: 'player-1',
          shirtNumber: 100,
        }),
    ).toThrow(DomainError);

    expect(
      () =>
        new ClubPlayer({
          federationId: 'fed-1',
          seasonId: 'season-1',
          clubId: 'club-1',
          playerId: 'player-1',
          shirtNumber: 10,
          closingOverall: 100,
        }),
    ).toThrow(DomainError);

    expect(
      () =>
        new ClubPlayer({
          federationId: 'fed-1',
          seasonId: 'season-1',
          clubId: 'club-1',
          playerId: 'player-1',
          shirtNumber: 10,
          closingAge: 14,
        }),
    ).toThrow(DomainError);
  });
});
