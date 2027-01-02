import {
  type KnockoutLegsFormat,
  type KnockoutTiebreakMode,
} from '@repo/contracts';
import { Injectable } from '@nestjs/common';
import { Prisma } from '@repo/database';
import {
  MatchClubReadRecord,
  MatchCompetitionMetaRecord,
  MatchFederationMetaRecord,
  MatchFederationReadPort,
  MatchKnockoutTieMetaRecord,
  MatchRosterPlayerRecord,
  MatchSeasonRecord,
  MatchStaffMemberRecord,
  MatchStageGroupMetaRecord,
} from 'src/modules/match/application/ports/match-federation-read.port';
import { FederationMemberRole } from 'src/shared/domain/enums/federation-member-role.enum';
import {
  CLUB_ASSIGNMENT_MODES,
  SEASON_STATUSES,
  type SharedClubAssignmentMode,
  type SharedSeasonStatus,
} from 'src/shared/domain/federation/federation-visibility.policy';
import { JsonObject } from 'src/shared/domain/types/json.type';
import { PrismaService } from 'src/shared/infrastructure/database/prisma/prisma.service';

const VALID_ASSIGNMENT_MODES = new Set<string>(CLUB_ASSIGNMENT_MODES);
const VALID_SEASON_STATUSES = new Set<string>(SEASON_STATUSES);

function toJsonObject(raw: Prisma.JsonValue | null | undefined): JsonObject {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return {};
  }
  return raw as unknown as JsonObject;
}

@Injectable()
export class PrismaMatchFederationReadAdapter
  implements MatchFederationReadPort
{
  constructor(private readonly prismaService: PrismaService) {}

  async findFederationMeta(
    federationId: string,
  ): Promise<MatchFederationMetaRecord | null> {
    const raw = await this.prismaService.federation.findUnique({
      where: { id: federationId },
      select: {
        id: true,
        name: true,
        slug: true,
        timezone: true,
        currencySymbol: true,
        economyModel: true,
        connectionType: true,
        clubAssignmentMode: true,
        clubAssignmentPolicy: true,
      },
    });
    if (!raw) return null;

    const policy = toJsonObject(raw.clubAssignmentPolicy);
    const modeCandidate = raw.clubAssignmentMode ?? policy['mode'];
    const assignmentMode: SharedClubAssignmentMode =
      typeof modeCandidate === 'string' &&
      VALID_ASSIGNMENT_MODES.has(modeCandidate)
        ? (modeCandidate as SharedClubAssignmentMode)
        : 'self_pick';

    return {
      id: raw.id,
      name: raw.name,
      slug: raw.slug,
      timezone: raw.timezone || 'America/Sao_Paulo',
      currencySymbol: raw.currencySymbol,
      economyModel: raw.economyModel,
      connectionType: raw.connectionType,
      assignmentMode,
      hidePreDrawnRoster: policy['hidePreDrawnRoster'] === true,
    };
  }

  async listSeasonsByFederation(
    federationId: string,
  ): Promise<MatchSeasonRecord[]> {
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
      status: VALID_SEASON_STATUSES.has(row.status)
        ? (row.status as SharedSeasonStatus)
        : 'draft',
      operationsConfig: toJsonObject(row.operationsConfig),
      financesConfig: toJsonObject(row.financesConfig),
      draftConfig: toJsonObject(row.draftConfig),
    }));
  }

  async listSeasonClubs(
    federationId: string,
    seasonId: string,
  ): Promise<MatchClubReadRecord[]> {
    const seasonClubs = await this.prismaService.seasonClub.findMany({
      where: { federationId, seasonId },
      include: { club: true },
      orderBy: [{ createdAt: 'asc' }, { clubId: 'asc' }],
    });
    if (seasonClubs.length === 0) return [];

    const clubIds = seasonClubs.map((sc) => sc.clubId);
    const [members, rosterRows] = await Promise.all([
      this.prismaService.federationMember.findMany({
        where: { federationId, clubId: { in: clubIds } },
        include: {
          user: { select: { id: true, name: true, username: true } },
        },
      }),
      this.prismaService.clubPlayer.findMany({
        where: { federationId, seasonId, clubId: { in: clubIds } },
        select: {
          clubId: true,
          player: { select: { overall: true } },
        },
      }),
    ]);

    const managerByClubId = new Map<
      string,
      { memberId: string; userId: string; name: string; username: string }
    >();
    for (const m of members) {
      if (m.clubId) {
        managerByClubId.set(m.clubId, {
          memberId: m.id,
          userId: m.user.id,
          name: m.user.name,
          username: m.user.username,
        });
      }
    }

    const ovrAccByClub = new Map<string, { sum: number; count: number }>();
    for (const row of rosterRows) {
      const entry = ovrAccByClub.get(row.clubId) ?? { sum: 0, count: 0 };
      entry.sum += row.player.overall;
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
        managerUserId: manager?.userId ?? null,
        managerName: manager?.name ?? null,
        managerUsername: manager?.username ?? null,
        isOccupied: manager !== null,
        isEconomyFrozen: sc.club.isEconomyFrozen,
        averageOvr,
      };
    });
  }

  async listSeasonClubPlayers(
    federationId: string,
    seasonId: string,
    clubIds: readonly string[],
  ): Promise<MatchRosterPlayerRecord[]> {
    if (clubIds.length === 0) return [];
    const rows = await this.prismaService.clubPlayer.findMany({
      where: {
        federationId,
        seasonId,
        clubId: { in: [...clubIds] },
      },
      select: {
        clubId: true,
        shirtNumber: true,
        player: {
          select: {
            id: true,
            name: true,
            shirtName: true,
            registeredPosition: true,
            overall: true,
          },
        },
      },
      orderBy: [{ shirtNumber: 'asc' }, { id: 'asc' }],
    });

    return rows.map((r) => ({
      playerId: r.player.id,
      clubId: r.clubId,
      name: r.player.name,
      shirtName: r.player.shirtName,
      shirtNumber: r.shirtNumber,
      registeredPosition: r.player.registeredPosition,
      overall: r.player.overall,
    }));
  }

  async listSeasonCompetitions(
    federationId: string,
    seasonId: string,
  ): Promise<MatchCompetitionMetaRecord[]> {
    const rows = await this.prismaService.competition.findMany({
      where: { federationId, seasonId },
      include: {
        stages: {
          orderBy: [{ order: 'asc' }, { id: 'asc' }],
        },
      },
      orderBy: [
        { kind: 'desc' },
        { divisionLevel: 'asc' },
        { name: 'asc' },
        { id: 'asc' },
      ],
    });

    return rows.map((comp) => ({
      id: comp.id,
      seasonId: comp.seasonId,
      name: comp.name,
      acronym: comp.acronym,
      kind: comp.kind === 'cup' ? 'cup' : 'league',
      format: comp.format,
      color: comp.color,
      status: comp.status,
      divisionLevel: comp.divisionLevel,
      scheduleConfig: toJsonObject(comp.scheduleConfig),
      stages: comp.stages.map((s) => ({
        id: s.id,
        name: s.name,
        order: s.order,
        type:
          s.type === 'GROUP_STAGE'
            ? 'GROUP_STAGE'
            : s.type === 'KNOCKOUT'
              ? 'KNOCKOUT'
              : 'LEAGUE',
        status: s.status,
        config: toJsonObject(s.config),
      })),
    }));
  }

  async listKnockoutTiesBySeason(
    federationId: string,
    seasonId: string,
  ): Promise<Map<string, MatchKnockoutTieMetaRecord>> {
    const rows = await this.prismaService.knockoutTie.findMany({
      where: { federationId, seasonId },
      include: {
        round: {
          select: {
            id: true,
            name: true,
            shortName: true,
            legsFormat: true,
          },
        },
        stage: {
          select: {
            config: true,
          },
        },
      },
    });

    const map = new Map<string, MatchKnockoutTieMetaRecord>();
    for (const row of rows) {
      const stageCfg = toJsonObject(row.stage.config);
      const knockoutTiebreak: KnockoutTiebreakMode =
        stageCfg['tiebreak'] === 'penalties_direct'
          ? 'penalties_direct'
          : 'extra_time_penalties';
      const awayGoalsRule = stageCfg['awayGoalsRule'] === true;

      map.set(row.id, {
        id: row.id,
        roundId: row.round.id,
        roundName: row.round.name,
        roundShortName: row.round.shortName,
        tieCode: row.tieCode,
        legsFormat:
          row.round.legsFormat === 'two_legs'
            ? ('two_legs' as KnockoutLegsFormat)
            : ('single_leg' as KnockoutLegsFormat),
        knockoutTiebreak,
        awayGoalsRule,
        homeClubId: row.homeClubId,
        awayClubId: row.awayClubId,
        aggregateHome: row.aggregateHome,
        aggregateAway: row.aggregateAway,
        winnerClubId: row.winnerClubId,
        decidedBy: row.decidedBy,
        status: row.status,
      });
    }
    return map;
  }

  async listStageGroupsBySeason(
    federationId: string,
    seasonId: string,
  ): Promise<Map<string, MatchStageGroupMetaRecord>> {
    const rows = await this.prismaService.stageGroup.findMany({
      where: { federationId, seasonId },
      orderBy: [{ order: 'asc' }, { id: 'asc' }],
    });
    const map = new Map<string, MatchStageGroupMetaRecord>();
    for (const r of rows) {
      map.set(r.id, {
        id: r.id,
        stageId: r.stageId,
        name: r.name,
        shortName: r.shortName,
        order: r.order,
      });
    }
    return map;
  }

  async listFederationStaffMembers(
    federationId: string,
  ): Promise<MatchStaffMemberRecord[]> {
    const rows = await this.prismaService.federationMember.findMany({
      where: {
        federationId,
        role: { in: ['owner', 'admin', 'commissioner'] },
      },
      include: {
        user: { select: { name: true } },
      },
    });
    return rows.map((r) => ({
      memberId: r.id,
      userId: r.userId,
      role: r.role as FederationMemberRole,
      clubId: r.clubId,
      userName: r.user.name,
    }));
  }

  async findUserNamesByIds(
    userIds: readonly string[],
  ): Promise<Map<string, string>> {
    const unique = Array.from(new Set(userIds.filter(Boolean)));
    if (unique.length === 0) return new Map();
    const rows = await this.prismaService.user.findMany({
      where: { id: { in: unique } },
      select: { id: true, name: true },
    });
    return new Map(rows.map((u) => [u.id, u.name]));
  }
}
