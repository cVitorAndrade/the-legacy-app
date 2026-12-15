import { ClubPlayer as PrismaClubPlayer, Prisma } from '@repo/database';
import {
  ClubPlayer,
  ClubPlayerTransferListing,
} from 'src/modules/club/domain/entities/club-player.entity';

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
      releaseClause: clubPlayer.releaseClause,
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
        transferListing:
          (raw.transferListing as ClubPlayerTransferListing | undefined) ??
          'none',
        releaseClause: raw.releaseClause,
        closingOverall: raw.closingOverall,
        closingAge: raw.closingAge,
        createdAt: raw.createdAt,
        updatedAt: raw.updatedAt,
      },
      raw.id,
    );
  }
}
