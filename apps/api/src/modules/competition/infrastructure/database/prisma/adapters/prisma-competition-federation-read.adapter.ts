import { Injectable } from '@nestjs/common';
import { Prisma } from '@repo/database';
import {
  CompetitionClubReadRecord,
  CompetitionFederationMetaRecord,
  CompetitionFederationReadPort,
  CompetitionSeasonRecord,
} from 'src/modules/competition/application/ports/competition-federation-read.port';
import { type RankingPlayerInfo } from 'src/modules/competition/domain/services/rankings-calculator.service';
import { DomainError } from 'src/shared/domain/errors/domain.error';
import {
  CLUB_ASSIGNMENT_MODES,
  SEASON_STATUSES,
  SharedClubAssignmentMode,
  SharedSeasonStatus,
} from 'src/shared/domain/federation/federation-visibility.policy';
import { JsonObject } from 'src/shared/domain/types/json.type';
import { PrismaService } from 'src/shared/infrastructure/database/prisma/prisma.service';

const VALID_ASSIGNMENT_MODES: ReadonlySet<string> = new Set(
  CLUB_ASSIGNMENT_MODES,
);
const VALID_SEASON_STATUSES: ReadonlySet<string> = new Set(SEASON_STATUSES);

function toJsonObject(raw: Prisma.JsonValue | null | undefined): JsonObject {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return {};
  }
  return raw as unknown as JsonObject;
}

function parseAssignmentMode(raw: unknown): SharedClubAssignmentMode {
  if (typeof raw === 'string' && VALID_ASSIGNMENT_MODES.has(raw)) {
    return raw as SharedClubAssignmentMode;
  }
  throw new DomainError(
    `Modo de atribuição de clubes corrompido no banco: "${String(raw)}".`,
    { code: 'CORRUPTED_CLUB_ASSIGNMENT_MODE' },
  );
}

function parseSeasonStatus(raw: string): SharedSeasonStatus {
  if (VALID_SEASON_STATUSES.has(raw)) {
    return raw as SharedSeasonStatus;
  }
  throw new DomainError(`Status de temporada corrompido no banco: "${raw}".`, {
    code: 'CORRUPTED_SEASON_STATUS',
  });
}

@Injectable()
export class PrismaCompetitionFederationReadAdapter
  implements CompetitionFederationReadPort
{
  constructor(private readonly prismaService: PrismaService) {}

  async findFederationMeta(
    federationId: string,
  ): Promise<CompetitionFederationMetaRecord | null> {
    const raw = await this.prismaService.federation.findUnique({
      where: { id: federationId },
      select: {
        id: true,
        name: true,
        slug: true,
        timezone: true,
        currencySymbol: true,
        clubAssignmentMode: true,
        clubAssignmentPolicy: true,
      },
    });
    if (!raw) return null;

    const policy = toJsonObject(raw.clubAssignmentPolicy);
    return {
      id: raw.id,
      name: raw.name,
      slug: raw.slug,
      timezone: raw.timezone || 'America/Sao_Paulo',
      currencySymbol: raw.currencySymbol,
      assignmentMode: parseAssignmentMode(
        raw.clubAssignmentMode ?? policy['mode'],
      ),
      hidePreDrawnRoster: policy['hidePreDrawnRoster'] === true,
    };
  }

  async listSeasonsByFederation(
    federationId: string,
  ): Promise<CompetitionSeasonRecord[]> {
    const rows = await this.prismaService.season.findMany({
      where: { federationId },
      orderBy: [{ number: 'desc' }, { id: 'asc' }],
      select: {
        id: true,
        number: true,
        name: true,
        status: true,
        operationsConfig: true,
        financesConfig: true,
        draftConfig: true,
      },
    });

    return rows.map((row) => ({
      id: row.id,
      number: row.number,
      name: row.name,
      status: parseSeasonStatus(row.status),
      operationsConfig: toJsonObject(row.operationsConfig),
      financesConfig: toJsonObject(row.financesConfig),
      draftConfig: toJsonObject(row.draftConfig),
    }));
  }

  async listSeasonClubs(
    federationId: string,
    seasonId: string,
    options?: { isFinishedSeason?: boolean },
  ): Promise<CompetitionClubReadRecord[]> {
    const isFinishedSeason = options?.isFinishedSeason === true;
    const seasonClubs = await this.prismaService.seasonClub.findMany({
      where: { federationId, seasonId },
      include: {
        club: true,
        season: { select: { number: true } },
      },
      orderBy: [{ createdAt: 'asc' }, { clubId: 'asc' }],
    });

    if (seasonClubs.length === 0) {
      return [];
    }

    const clubIds = seasonClubs.map((sc) => sc.clubId);
    const managerByClubId = new Map<
      string,
      { memberId: string; name: string; username: string }
    >();

    if (isFinishedSeason) {
      const targetSeasonNumber = seasonClubs[0]?.season?.number ?? null;
      const tenures = await this.prismaService.clubManagerTenure.findMany({
        where: { federationId, clubId: { in: clubIds } },
        include: {
          startedSeason: { select: { number: true } },
          endedSeason: { select: { number: true } },
          member: {
            select: {
              id: true,
              user: { select: { name: true, username: true } },
            },
          },
        },
        orderBy: [{ startedAt: 'desc' }, { id: 'desc' }],
      });

      for (const tenure of tenures) {
        if (managerByClubId.has(tenure.clubId)) continue;
        if (targetSeasonNumber !== null) {
          const startedNum = tenure.startedSeason?.number ?? 0;
          const endedNum = tenure.endedSeason?.number ?? null;
          if (startedNum > targetSeasonNumber) continue;
          if (endedNum !== null && endedNum < targetSeasonNumber) continue;
        }
        managerByClubId.set(tenure.clubId, {
          memberId: tenure.member.id,
          name: tenure.member.user.name,
          username: tenure.member.user.username,
        });
      }
    } else {
      const members = await this.prismaService.federationMember.findMany({
        where: { federationId, clubId: { in: clubIds } },
        include: {
          user: { select: { name: true, username: true } },
        },
      });
      for (const m of members) {
        if (m.clubId) {
          managerByClubId.set(m.clubId, {
            memberId: m.id,
            name: m.user.name,
            username: m.user.username,
          });
        }
      }
    }

    // Calcula averageOvr (SQD-OVR-01: precisão 1 casa decimal)
    const rosterRows = await this.prismaService.clubPlayer.findMany({
      where: { federationId, seasonId, clubId: { in: clubIds } },
      select: {
        clubId: true,
        closingOverall: true,
        player: { select: { overall: true } },
      },
    });
    const ovrAccByClub = new Map<string, { sum: number; count: number }>();
    for (const row of rosterRows) {
      const ovr = isFinishedSeason
        ? (row.closingOverall ?? row.player.overall)
        : row.player.overall;
      const entry = ovrAccByClub.get(row.clubId) ?? { sum: 0, count: 0 };
      entry.sum += ovr;
      entry.count += 1;
      ovrAccByClub.set(row.clubId, entry);
    }

    return seasonClubs.map((sc) => {
      const manager = managerByClubId.get(sc.clubId) ?? null;
      const ovrAcc = ovrAccByClub.get(sc.clubId);
      const averageOvr =
        ovrAcc && ovrAcc.count > 0
          ? Number((ovrAcc.sum / ovrAcc.count).toFixed(1))
          : null;

      return {
        id: sc.club.id,
        name: sc.club.name,
        abbreviation: sc.club.abbreviation,
        logoUrl: sc.club.logoUrl ?? '',
        primaryColor: sc.club.primaryColor,
        divisionCompetitionId: sc.divisionCompetitionId,
        managerId: manager?.memberId ?? null,
        managerName: manager?.name ?? null,
        managerUsername: manager?.username ?? null,
        isOccupied: manager !== null,
        averageOvr,
      };
    });
  }

  async listSeasonClubPlayers(
    federationId: string,
    seasonId: string,
    clubIds?: readonly string[],
  ): Promise<RankingPlayerInfo[]> {
    const rows = await this.prismaService.clubPlayer.findMany({
      where: {
        federationId,
        seasonId,
        ...(clubIds && clubIds.length > 0
          ? { clubId: { in: [...clubIds] } }
          : {}),
      },
      select: {
        clubId: true,
        optSlotIndex: true,
        closingOverall: true,
        season: {
          select: { status: true },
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
      orderBy: [
        { clubId: 'asc' },
        { optSlotIndex: 'asc' },
        { playerId: 'asc' },
      ],
    });

    return rows.map((row) => ({
      playerId: row.player.id,
      playerName: row.player.name,
      position: row.player.registeredPosition,
      // Regra: CMP-TEM-01, SQD-ELE-03 — em temporada encerrada preserva closingOverall histórico
      overall:
        row.season.status === 'finished'
          ? (row.closingOverall ?? row.player.overall)
          : row.player.overall,
      clubId: row.clubId,
      optSlotIndex: row.optSlotIndex,
    }));
  }

  async findPlayersByIds(
    federationId: string,
    playerIds: readonly string[],
  ): Promise<
    Map<
      string,
      {
        readonly playerId: string;
        readonly playerName: string;
        readonly position: string;
        readonly overall: number;
      }
    >
  > {
    const result = new Map<
      string,
      {
        readonly playerId: string;
        readonly playerName: string;
        readonly position: string;
        readonly overall: number;
      }
    >();
    const uniqueIds = Array.from(new Set(playerIds));
    if (uniqueIds.length === 0) return result;

    // Regra: PLT-TEN-01, FIN-PRZ-01 — preserva nos rankings atletas dispensados ou transferidos
    const rows = await this.prismaService.player.findMany({
      where: {
        federationId,
        id: { in: uniqueIds },
      },
      select: {
        id: true,
        name: true,
        registeredPosition: true,
        overall: true,
      },
    });

    for (const row of rows) {
      result.set(row.id, {
        playerId: row.id,
        playerName: row.name,
        position: row.registeredPosition,
        overall: row.overall,
      });
    }
    return result;
  }

  async findPrimaryGoalkeeperIdsByClub(
    federationId: string,
    seasonId: string,
    clubIds: readonly string[],
  ): Promise<Map<string, string>> {
    const result = new Map<string, string>();
    if (clubIds.length === 0) return result;

    // Regra: FIN-PRZ-01, SQD-TAC-01 — fallback oficial da Luva de Ouro: titular Slot 0 do Plano A (starterPlayerIdsJson[0])
    const plans = await this.prismaService.squadGamePlan.findMany({
      where: {
        federationId,
        seasonId,
        clubId: { in: [...clubIds] },
      },
      select: {
        clubId: true,
        starterPlayerIdsJson: true,
      },
    });

    for (const plan of plans) {
      const rawStarters: unknown = plan.starterPlayerIdsJson;
      if (
        Array.isArray(rawStarters) &&
        typeof rawStarters[0] === 'string' &&
        rawStarters[0].trim().length > 0
      ) {
        result.set(plan.clubId, rawStarters[0]);
      }
    }

    return result;
  }
}
