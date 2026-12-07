import { DomainError } from 'src/shared/domain/errors/domain.error';
import { ClubPlayer } from './club-player.entity';
import { Club } from './club.entity';

describe('Club & ClubPlayer Entities', () => {
  it('cria Club válido com defaults e rejeita invariantes inválidos', () => {
    const club = new Club(
      {
        federationId: 'fed-1',
        seasonId: 'season-1',
        optClubIndex: 0,
        name: '  Arsenal  ',
        abbreviation: 'asn',
        initialBudget: 50_000_000n,
      },
      'club-1',
    );
    expect(club.id).toBe('club-1');
    expect(club.name).toBe('Arsenal');
    expect(club.abbreviation).toBe('ASN');
    expect(club.isEconomyFrozen).toBe(true);
    expect(club.version).toBe(1);

    expect(
      () =>
        new Club({
          federationId: 'fed-1',
          seasonId: 'season-1',
          optClubIndex: 140,
          name: 'Bad',
          abbreviation: 'BAD',
        }),
    ).toThrow(DomainError);

    expect(
      () =>
        new Club({
          federationId: 'fed-1',
          seasonId: 'season-1',
          name: 'Bad',
          abbreviation: 'B',
        }),
    ).toThrow(DomainError);

    expect(
      () =>
        new Club({
          federationId: 'fed-1',
          seasonId: 'season-1',
          name: 'Bad',
          abbreviation: 'BAD',
          initialBudget: -1n,
        }),
    ).toThrow(DomainError);
  });

  it('valida limites de ClubPlayer (optSlotIndex 0..31, shirtNumber 1..99, valores não negativos)', () => {
    const cp = new ClubPlayer({
      federationId: 'fed-1',
      seasonId: 'season-1',
      clubId: 'club-1',
      playerId: 'player-1',
      optSlotIndex: 0,
      shirtNumber: 10,
      isPreAllocated: true,
    });
    expect(cp.shirtNumber).toBe(10);
    expect(cp.isPreAllocated).toBe(true);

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
  });
});
