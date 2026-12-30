import {
  Club as PrismaClub,
  ClubPlayer as PrismaClubPlayer,
  SeasonClub as PrismaSeasonClub,
} from '@repo/database';
import { ClubPlayer } from 'src/modules/club/domain/entities/club-player.entity';
import { Club } from 'src/modules/club/domain/entities/club.entity';
import { SeasonClub } from 'src/modules/club/domain/entities/season-club.entity';
import { DomainError } from 'src/shared/domain/errors/domain.error';
import { PrismaClubPlayerMapper } from './prisma-club-player.mapper';
import { PrismaClubMapper } from './prisma-club.mapper';

describe('PrismaClubMapper & PrismaClubPlayerMapper', () => {
  const now = new Date('2026-12-07T00:00:00.000Z');

  it('executa round-trip para Club, SeasonClub e ClubPlayer preservando BigInt e campos nulos', () => {
    const club = new Club(
      {
        federationId: 'fed-1',
        optClubIndex: 5,
        name: 'Real Madrid',
        abbreviation: 'RMA',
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
    expect(clubDomain.isEconomyFrozen).toBe(false);

    const seasonClub = new SeasonClub(
      {
        federationId: 'fed-1',
        seasonId: 'season-1',
        clubId: 'club-1',
        divisionCompetitionId: 'comp-1',
        initialBudget: 120_000_000n,
        createdAt: now,
        updatedAt: now,
      },
      'sc-1',
    );
    const seasonClubDomain = PrismaClubMapper.toSeasonClubDomain(
      PrismaClubMapper.toSeasonClubPersistence(
        seasonClub,
      ) as unknown as PrismaSeasonClub,
    );
    expect(seasonClubDomain.id).toBe('sc-1');
    expect(seasonClubDomain.initialBudget).toBe(120_000_000n);
    expect(seasonClubDomain.divisionCompetitionId).toBe('comp-1');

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
        transferListing: 'for_loan',
        closingOverall: 89,
        closingAge: 25,
        createdAt: now,
        updatedAt: now,
      },
      'cp-1',
    );
    const persistedCp = PrismaClubPlayerMapper.toPersistence(
      cp,
    ) as unknown as PrismaClubPlayer;
    const cpDomain = PrismaClubPlayerMapper.toDomain(persistedCp);
    expect(cpDomain.id).toBe('cp-1');
    expect(cpDomain.acquiredPrice).toBe(10_000_000n);
    expect(cpDomain.transferListing).toBe('for_loan');
    expect(cpDomain.closingOverall).toBe(89);
    expect(cpDomain.closingAge).toBe(25);

    // Regra: A16-14 — rejeita transferListing corrompido no banco com DomainError
    expect(() =>
      PrismaClubPlayerMapper.toDomain({
        ...persistedCp,
        transferListing: 'invalid_db_status',
      }),
    ).toThrow(DomainError);
  });
});
