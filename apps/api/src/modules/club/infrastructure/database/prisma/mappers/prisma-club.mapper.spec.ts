import {
  Club as PrismaClub,
  ClubPlayer as PrismaClubPlayer,
} from '@repo/database';
import { ClubPlayer } from 'src/modules/club/domain/entities/club-player.entity';
import { Club } from 'src/modules/club/domain/entities/club.entity';
import { PrismaClubPlayerMapper } from './prisma-club-player.mapper';
import { PrismaClubMapper } from './prisma-club.mapper';

describe('PrismaClubMapper & PrismaClubPlayerMapper', () => {
  const now = new Date('2026-12-07T00:00:00.000Z');

  it('executa round-trip para Club e ClubPlayer preservando BigInt e campos nulos', () => {
    const club = new Club(
      {
        federationId: 'fed-1',
        seasonId: 'season-1',
        divisionCompetitionId: 'comp-1',
        optClubIndex: 5,
        name: 'Real Madrid',
        abbreviation: 'RMA',
        initialBudget: 120_000_000n,
        isEconomyFrozen: false,
        createdAt: now,
        updatedAt: now,
      },
      'club-1',
    );
    const clubDomain = PrismaClubMapper.toDomain(
      PrismaClubMapper.toPersistence(club) as unknown as PrismaClub,
    );
    expect(clubDomain.id).toBe('club-1');
    expect(clubDomain.initialBudget).toBe(120_000_000n);
    expect(clubDomain.isEconomyFrozen).toBe(false);

    const cp = new ClubPlayer(
      {
        federationId: 'fed-1',
        seasonId: 'season-1',
        clubId: 'club-1',
        playerId: 'player-1',
        optSlotIndex: 7,
        shirtNumber: 7,
        acquiredPrice: 10_000_000n,
        salary: 250_000n,
        isPreAllocated: true,
        releaseClause: null,
        createdAt: now,
        updatedAt: now,
      },
      'cp-1',
    );
    const cpDomain = PrismaClubPlayerMapper.toDomain(
      PrismaClubPlayerMapper.toPersistence(cp) as unknown as PrismaClubPlayer,
    );
    expect(cpDomain.id).toBe('cp-1');
    expect(cpDomain.acquiredPrice).toBe(10_000_000n);
    expect(cpDomain.releaseClause).toBeNull();
  });
});
