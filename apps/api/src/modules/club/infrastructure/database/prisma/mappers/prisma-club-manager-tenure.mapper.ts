import {
  ClubManagerTenure as PrismaClubManagerTenure,
  Prisma,
} from '@repo/database';
import {
  ClubManagerTenure,
  ClubManagerTenureBindingOrigin,
  ClubManagerTenureEndReason,
} from 'src/modules/club/domain/entities/club-manager-tenure.entity';

export class PrismaClubManagerTenureMapper {
  static toPersistence(
    tenure: ClubManagerTenure,
  ): Prisma.ClubManagerTenureUncheckedCreateInput {
    return {
      id: tenure.id,
      federationId: tenure.federationId,
      clubId: tenure.clubId,
      memberId: tenure.memberId,
      startedSeasonId: tenure.startedSeasonId,
      endedSeasonId: tenure.endedSeasonId,
      bindingOrigin: tenure.bindingOrigin,
      startedAt: tenure.startedAt,
      endedAt: tenure.endedAt,
      endReason: tenure.endReason,
    };
  }

  static toDomain(raw: PrismaClubManagerTenure): ClubManagerTenure {
    return new ClubManagerTenure(
      {
        federationId: raw.federationId,
        clubId: raw.clubId,
        memberId: raw.memberId,
        startedSeasonId: raw.startedSeasonId,
        endedSeasonId: raw.endedSeasonId,
        bindingOrigin: raw.bindingOrigin as ClubManagerTenureBindingOrigin,
        startedAt: raw.startedAt,
        endedAt: raw.endedAt,
        endReason: raw.endReason as ClubManagerTenureEndReason | null,
      },
      raw.id,
    );
  }
}
