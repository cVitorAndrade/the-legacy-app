import { Injectable } from '@nestjs/common';
import { ClubPlayer } from 'src/modules/club/domain/entities/club-player.entity';
import {
  ClubPlayerRepository,
  ClubRosterHighlight,
  ClubRosterStats,
  ClubSquadPayrollPlayerRecord,
  ListSeasonPayrollPlayersOptions,
} from 'src/modules/club/domain/repositories/club-player.repository';
import { selectActiveOrDraftSeason } from 'src/shared/domain/federation/federation-visibility.policy';
import { PrismaService } from 'src/shared/infrastructure/database/prisma/prisma.service';
import { PrismaClubPlayerMapper } from '../mappers/prisma-club-player.mapper';

const CREATE_MANY_CHUNK_SIZE = 500;
const HIGHLIGHT_PLAYERS_LIMIT = 3;

@Injectable()
export class PrismaClubPlayerRepository implements ClubPlayerRepository {
  constructor(private readonly prismaService: PrismaService) {}

  async createMany(clubPlayers: ClubPlayer[]): Promise<void> {
    if (clubPlayers.length === 0) return;

    const rows = clubPlayers.map((item) =>
      PrismaClubPlayerMapper.toPersistence(item),
    );

    for (let i = 0; i < rows.length; i += CREATE_MANY_CHUNK_SIZE) {
      await this.prismaService.clubPlayer.createMany({
        data: rows.slice(i, i + CREATE_MANY_CHUNK_SIZE),
      });
    }
  }

  async getRosterStatsByClubIds(
    federationIds: string[],
    clubIds: string[],
    seasonIds: string[],
  ): Promise<Map<string, ClubRosterStats>> {
    const statsMap = new Map<string, ClubRosterStats>();
    if (
      federationIds.length === 0 ||
      clubIds.length === 0 ||
      seasonIds.length === 0
    ) {
      return statsMap;
    }

    const rows = await this.prismaService.clubPlayer.findMany({
      where: {
        federationId: { in: federationIds },
        clubId: { in: clubIds },
        seasonId: { in: seasonIds },
      },
      include: {
        season: {
          select: {
            id: true,
            number: true,
            status: true,
          },
        },
        player: {
          select: {
            id: true,
            name: true,
            registeredPosition: true,
            overall: true,
          },
        },
      },
      orderBy: [{ player: { overall: 'desc' } }, { player: { name: 'asc' } }],
    });

    // Regra: SQD-ELE-03 (A16-06) — agrupa por (seasonId, clubId) para impedir colisão/duplicação
    // quando seasonIds incluir mais de uma temporada do mesmo clube; escolhe apenas a temporada prioritária.
    const groupedByClubAndSeason = new Map<
      string,
      Map<
        string,
        {
          seasonId: string;
          seasonNumber: number;
          status: string;
          players: Array<{
            playerId: string;
            name: string;
            position: string;
            overall: number;
            isPreAllocated: boolean;
          }>;
        }
      >
    >();

    for (const row of rows) {
      const seasonId = row.seasonId ?? row.season?.id ?? '__default__';
      const seasonNumber = row.season?.number ?? 0;
      const status = row.season?.status ?? 'active';

      let bySeason = groupedByClubAndSeason.get(row.clubId);
      if (!bySeason) {
        bySeason = new Map();
        groupedByClubAndSeason.set(row.clubId, bySeason);
      }
      let bucket = bySeason.get(seasonId);
      if (!bucket) {
        bucket = { seasonId, seasonNumber, status, players: [] };
        bySeason.set(seasonId, bucket);
      }
      bucket.players.push({
        playerId: row.player.id,
        name: row.player.name,
        position: row.player.registeredPosition,
        overall: row.player.overall,
        isPreAllocated: row.isPreAllocated,
      });
    }

    for (const [clubId, bySeason] of groupedByClubAndSeason.entries()) {
      const orderedBuckets = Array.from(bySeason.values()).sort(
        (a, b) => b.seasonNumber - a.seasonNumber,
      );
      const selectedBucket =
        selectActiveOrDraftSeason(orderedBuckets) ?? orderedBuckets[0];
      if (!selectedBucket) continue;

      const players = selectedBucket.players;
      const squadCount = players.length;
      const ovrSum = players.reduce((acc, p) => acc + p.overall, 0);
      const averageOvr =
        squadCount > 0 ? Number((ovrSum / squadCount).toFixed(1)) : null;
      const highlightPlayers: ClubRosterHighlight[] = players.slice(
        0,
        HIGHLIGHT_PLAYERS_LIMIT,
      );

      statsMap.set(clubId, {
        clubId,
        squadCount,
        averageOvr,
        highlightPlayers,
      });
    }

    return statsMap;
  }

  async listSeasonPayrollPlayers(
    federationId: string,
    seasonId: string,
    clubIds?: string[],
    options?: ListSeasonPayrollPlayersOptions,
  ): Promise<ClubSquadPayrollPlayerRecord[]> {
    if (clubIds && clubIds.length === 0) {
      return [];
    }

    const includeLoanedOutByOriginClub =
      options?.includeLoanedOutByOriginClub === true;
    const clubIdFilterSet = clubIds ? new Set(clubIds) : null;

    // Regra: FIN-SAL-01 (A15-04) — quando `includeLoanedOutByOriginClub` está ativo, inclui atletas
    // cedidos por empréstimo (`isOnLoan = true`, `loanFromClubId IN clubIds`) na folha do clube de origem.
    const rows = await this.prismaService.clubPlayer.findMany({
      where: {
        federationId,
        seasonId,
        ...(clubIds
          ? includeLoanedOutByOriginClub
            ? {
                OR: [
                  { clubId: { in: clubIds } },
                  { isOnLoan: true, loanFromClubId: { in: clubIds } },
                ],
              }
            : { clubId: { in: clubIds } }
          : {}),
      },
      include: {
        player: {
          select: {
            id: true,
            name: true,
            registeredPosition: true,
            overall: true,
            age: true,
          },
        },
      },
      orderBy: [
        { clubId: 'asc' },
        { player: { overall: 'desc' } },
        { shirtNumber: 'asc' },
      ],
    });

    const results: ClubSquadPayrollPlayerRecord[] = [];
    for (const row of rows) {
      if (!clubIdFilterSet || clubIdFilterSet.has(row.clubId)) {
        results.push({
          clubId: row.clubId,
          playerId: row.player.id,
          shirtNumber: row.shirtNumber,
          name: row.player.name,
          registeredPosition: row.player.registeredPosition,
          overall: row.player.overall,
          age: row.player.age,
          salary: row.salary,
          acquiredPrice: row.acquiredPrice,
          isOnLoan: row.isOnLoan,
          loanFromClubId: row.loanFromClubId,
          isPreAllocated: row.isPreAllocated,
          isLoanedOutByClub: false,
        });
      }

      if (
        includeLoanedOutByOriginClub &&
        row.isOnLoan &&
        row.loanFromClubId &&
        row.loanFromClubId !== row.clubId &&
        (!clubIdFilterSet || clubIdFilterSet.has(row.loanFromClubId))
      ) {
        results.push({
          clubId: row.loanFromClubId,
          playerId: row.player.id,
          shirtNumber: row.shirtNumber,
          name: row.player.name,
          registeredPosition: row.player.registeredPosition,
          overall: row.player.overall,
          age: row.player.age,
          salary: row.salary,
          acquiredPrice: row.acquiredPrice,
          isOnLoan: true,
          loanFromClubId: row.loanFromClubId,
          isPreAllocated: row.isPreAllocated,
          isLoanedOutByClub: true,
        });
      }
    }

    return results;
  }
}
