import { ClubPlayer as PrismaClubPlayer, Prisma } from '@repo/database';
import {
  CLUB_PLAYER_TRANSFER_LISTINGS,
  ClubPlayer,
  ClubPlayerTransferListing,
} from 'src/modules/club/domain/entities/club-player.entity';
import { DomainError } from 'src/shared/domain/errors/domain.error';

const VALID_TRANSFER_LISTINGS: ReadonlySet<string> = new Set(
  CLUB_PLAYER_TRANSFER_LISTINGS,
);

function parseTransferListing(raw: unknown): ClubPlayerTransferListing {
  if (raw === undefined || raw === null) {
    return 'none';
  }
  if (typeof raw === 'string' && VALID_TRANSFER_LISTINGS.has(raw)) {
    return raw as ClubPlayerTransferListing;
  }
  const rendered = typeof raw === 'string' ? raw : typeof raw;
  throw new DomainError(
    `Status de vitrine corrompido em club_players: "${rendered}".`,
    { code: 'CORRUPTED_CLUB_PLAYER_DATA' },
  );
}

export class PrismaClubPlayerMapper {
  static toPersistence(
    clubPlayer: ClubPlayer,
  ): Prisma.ClubPlayerCreateManyInput {
    return {
      id: clubPlayer.id,
      federationId: clubPlayer.federationId,
      seasonId: clubPlayer.seasonId,
      clubId: clubPlayer.clubId,
      playerId: clubPlayer.playerId,
      optSlotIndex: clubPlayer.optSlotIndex,
      shirtNumber: clubPlayer.shirtNumber,
      acquiredPrice: clubPlayer.acquiredPrice,
      salary: clubPlayer.salary,
      isPreAllocated: clubPlayer.isPreAllocated,
      isOnLoan: clubPlayer.isOnLoan,
      loanFromClubId: clubPlayer.loanFromClubId,
      transferListing: clubPlayer.transferListing,
      closingOverall: clubPlayer.closingOverall,
      closingAge: clubPlayer.closingAge,
      createdAt: clubPlayer.createdAt,
      updatedAt: clubPlayer.updatedAt,
    };
  }

  static toDomain(raw: PrismaClubPlayer): ClubPlayer {
    return new ClubPlayer(
      {
        federationId: raw.federationId,
        seasonId: raw.seasonId,
        clubId: raw.clubId,
        playerId: raw.playerId,
        optSlotIndex: raw.optSlotIndex,
        shirtNumber: raw.shirtNumber,
        acquiredPrice: raw.acquiredPrice,
        salary: raw.salary,
        isPreAllocated: raw.isPreAllocated,
        isOnLoan: raw.isOnLoan,
        loanFromClubId: raw.loanFromClubId,
        transferListing: parseTransferListing(raw.transferListing),
        closingOverall: raw.closingOverall,
        closingAge: raw.closingAge,
        createdAt: raw.createdAt,
        updatedAt: raw.updatedAt,
      },
      raw.id,
    );
  }
}
