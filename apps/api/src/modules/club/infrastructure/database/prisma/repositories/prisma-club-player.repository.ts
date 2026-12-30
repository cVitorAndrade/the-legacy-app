import { Injectable } from '@nestjs/common';
import { roundOverallDecimal } from '@repo/contracts';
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

  // Regra: SQD-ELE-03, SQD-OVR-01 (A16-06, A02-10) — agregação SQL + ROW_NUMBER() retorna apenas
  // contagem, média OVR e top 3 destaques por (seasonId, clubId), sem carregar todo o elenco em RAM.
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

    const uniqueFederationIds = Array.from(new Set(federationIds));
    const uniqueClubIds = Array.from(new Set(clubIds));
    const uniqueSeasonIds = Array.from(new Set(seasonIds));

    interface RankedRosterStatRow {
      clubId: string;
      seasonId: string;
      seasonNumber: number;
      seasonStatus: string;
      squadCount: number;
      averageOvr: number | null;
      playerId: string;
      name: string;
      registeredPosition: string;
      overall: number;
      isPreAllocated: boolean;
    }

    const rows = await this.prismaService.$queryRaw<RankedRosterStatRow[]>`
      WITH ranked AS (
        SELECT
          cp."clubId" AS "clubId",
          cp."seasonId" AS "seasonId",
          s."number" AS "seasonNumber",
          s."status" AS "seasonStatus",
          COUNT(*) OVER (PARTITION BY cp."seasonId", cp."clubId")::int AS "squadCount",
          AVG(p."overall") OVER (PARTITION BY cp."seasonId", cp."clubId")::double precision AS "averageOvr",
          p."id" AS "playerId",
          p."name" AS "name",
          p."registeredPosition" AS "registeredPosition",
          p."overall" AS "overall",
          cp."isPreAllocated" AS "isPreAllocated",
          ROW_NUMBER() OVER (
            PARTITION BY cp."seasonId", cp."clubId"
            ORDER BY p."overall" DESC, p."name" ASC, p."id" ASC
          ) AS "rn"
        FROM "club_players" cp
        INNER JOIN "players" p
          ON p."id" = cp."playerId"
         AND p."federationId" = cp."federationId"
        INNER JOIN "seasons" s
          ON s."id" = cp."seasonId"
         AND s."federationId" = cp."federationId"
        WHERE cp."federationId" = ANY(${uniqueFederationIds}::text[])
          AND cp."clubId" = ANY(${uniqueClubIds}::text[])
          AND cp."seasonId" = ANY(${uniqueSeasonIds}::text[])
      )
      SELECT
        "clubId",
        "seasonId",
        "seasonNumber",
        "seasonStatus",
        "squadCount",
        "averageOvr",
        "playerId",
        "name",
        "registeredPosition",
        "overall",
        "isPreAllocated"
      FROM ranked
      WHERE "rn" <= ${HIGHLIGHT_PLAYERS_LIMIT}
      ORDER BY
        "clubId" ASC,
        CASE "seasonStatus" WHEN 'active' THEN 0 WHEN 'draft' THEN 1 ELSE 2 END ASC,
        "seasonNumber" DESC,
        "rn" ASC
    `;

    // Agrupa por (clubId, seasonId) e seleciona estritamente a temporada prioritária via selectActiveOrDraftSeason
    const groupedByClubAndSeason = new Map<
      string,
      Map<
        string,
        {
          seasonId: string;
          seasonNumber: number;
          status: string;
          squadCount: number;
          averageOvr: number | null;
          highlights: ClubRosterHighlight[];
        }
      >
    >();

    for (const row of rows) {
      let bySeason = groupedByClubAndSeason.get(row.clubId);
      if (!bySeason) {
        bySeason = new Map();
        groupedByClubAndSeason.set(row.clubId, bySeason);
      }
      let bucket = bySeason.get(row.seasonId);
      if (!bucket) {
        const numericAvg =
          row.averageOvr !== null && Number.isFinite(Number(row.averageOvr))
            ? roundOverallDecimal(Number(row.averageOvr))
            : null;
        bucket = {
          seasonId: row.seasonId,
          seasonNumber: Number(row.seasonNumber),
          status: row.seasonStatus,
          squadCount: Number(row.squadCount),
          averageOvr: numericAvg,
          highlights: [],
        };
        bySeason.set(row.seasonId, bucket);
      }
      if (bucket.highlights.length < HIGHLIGHT_PLAYERS_LIMIT) {
        bucket.highlights.push({
          playerId: row.playerId,
          name: row.name,
          position: row.registeredPosition,
          overall: Number(row.overall),
          isPreAllocated: Boolean(row.isPreAllocated),
        });
      }
    }

    for (const [clubId, bySeason] of groupedByClubAndSeason.entries()) {
      const orderedBuckets = Array.from(bySeason.values()).sort(
        (a, b) => b.seasonNumber - a.seasonNumber,
      );
      const selectedBucket =
        selectActiveOrDraftSeason(orderedBuckets) ?? orderedBuckets[0];
      if (!selectedBucket) continue;

      statsMap.set(clubId, {
        clubId,
        squadCount: selectedBucket.squadCount,
        averageOvr: selectedBucket.averageOvr,
        highlightPlayers: selectedBucket.highlights,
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
