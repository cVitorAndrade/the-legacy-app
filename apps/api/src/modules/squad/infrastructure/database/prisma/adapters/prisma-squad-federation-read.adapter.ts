import { Injectable } from '@nestjs/common';
import { Prisma } from '@repo/database';
import {
  SquadClubAuditEntry,
  SquadFederationMetaRecord,
  SquadFederationReadPort,
  SquadSeasonClubSummary,
  SquadSeasonRecord,
} from 'src/modules/squad/application/ports/squad-federation-read.port';
import { FederationMemberRole } from 'src/shared/domain/enums/federation-member-role.enum';
import { DomainError } from 'src/shared/domain/errors/domain.error';
import {
  CLUB_ASSIGNMENT_MODES,
  SEASON_STATUSES,
  SharedClubAssignmentMode,
  SharedSeasonStatus,
} from 'src/shared/domain/federation/federation-visibility.policy';
import { ParsedOptFormation } from 'src/shared/domain/pes6/pes6-tactics.constants';
import { JsonObject } from 'src/shared/domain/types/json.type';
import { PrismaService } from 'src/shared/infrastructure/database/prisma/prisma.service';

const SQUAD_AUDIT_ACTIONS = [
  'SQUAD_TACTICS_UPDATED',
  'SQUAD_ACTIVE_PLAN_SWITCHED',
  'SQUAD_PRIMARY_PLAN_PROMOTED',
  'SQUAD_SHIRT_NUMBER_UPDATED',
  'SQUAD_TRANSFER_LISTING_UPDATED',
];

const VALID_MEMBER_ROLES: ReadonlySet<string> = new Set(
  Object.values(FederationMemberRole),
);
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

function parseRoleOrNull(raw: string | undefined): FederationMemberRole | null {
  if (!raw || !VALID_MEMBER_ROLES.has(raw)) return null;
  return raw as FederationMemberRole;
}

function readStringField(
  obj: JsonObject,
  key: string,
  fallback: string,
): string {
  const value = obj[key];
  if (typeof value === 'string') return value;
  if (typeof value === 'number' || typeof value === 'boolean') {
    return String(value);
  }
  return fallback;
}

function formatSquadAuditSummary(action: string, after: JsonObject): string {
  if (action === 'SQUAD_TACTICS_UPDATED') {
    const plan = readStringField(after, 'activePlanId', 'plan_a').toUpperCase();
    const formation = readStringField(after, 'formationId', 'custom');
    return `Tática atualizada (${plan} · ${formation}).`;
  }
  if (action === 'SQUAD_ACTIVE_PLAN_SWITCHED') {
    const plan = readStringField(after, 'activePlanId', 'plan_a').toUpperCase();
    return `Plano tático selecionado alterado para ${plan}.`;
  }
  if (action === 'SQUAD_PRIMARY_PLAN_PROMOTED') {
    const sourcePlanId = readStringField(after, 'sourcePlanId', 'plan_b');
    const sourceLabel = sourcePlanId === 'plan_c' ? 'Plano C' : 'Plano B';
    const formation = readStringField(after, 'primaryFormationId', 'custom');
    return `${sourceLabel} (${formation}) promovido para Plano A (Normal).`;
  }
  if (action === 'SQUAD_SHIRT_NUMBER_UPDATED') {
    const playerName = readStringField(after, 'playerName', 'Atleta');
    const shirt = readStringField(after, 'shirtNumber', '?');
    const swapped =
      typeof after['swappedWithPlayerName'] === 'string' &&
      after['swappedWithPlayerName'].length > 0
        ? after['swappedWithPlayerName']
        : null;
    return swapped
      ? `${playerName} assumiu a camisa #${shirt} (troca com ${swapped}).`
      : `${playerName} assumiu a camisa #${shirt}.`;
  }
  if (action === 'SQUAD_TRANSFER_LISTING_UPDATED') {
    const playerName = readStringField(after, 'playerName', 'Atleta');
    const listing = readStringField(after, 'transferListing', 'none');
    const label =
      listing === 'for_sale'
        ? 'À Venda'
        : listing === 'for_loan'
          ? 'Disponível p/ Empréstimo'
          : 'Fora da Vitrine';
    return `${playerName} marcado como "${label}".`;
  }
  return action;
}

@Injectable()
export class PrismaSquadFederationReadAdapter
  implements SquadFederationReadPort
{
  constructor(private readonly prismaService: PrismaService) {}

  async findFederationMeta(
    federationId: string,
  ): Promise<SquadFederationMetaRecord | null> {
    const raw = await this.prismaService.federation.findUnique({
      where: { id: federationId },
      select: {
        id: true,
        name: true,
        slug: true,
        currencySymbol: true,
        timezone: true,
        optSnapshotId: true,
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
      currencySymbol: raw.currencySymbol,
      timezone: raw.timezone || 'America/Sao_Paulo',
      optSnapshotId: raw.optSnapshotId,
      // Regra: FED-MEM-02 — lê a coluna canônica clubAssignmentMode (sem fallback silencioso para self_pick)
      assignmentMode: parseAssignmentMode(
        raw.clubAssignmentMode ?? policy['mode'],
      ),
      hidePreDrawnRoster: policy['hidePreDrawnRoster'] === true,
    };
  }

  async listSeasonsByFederation(
    federationId: string,
  ): Promise<SquadSeasonRecord[]> {
    const rows = await this.prismaService.season.findMany({
      where: { federationId },
      orderBy: { number: 'desc' },
      select: {
        id: true,
        number: true,
        name: true,
        status: true,
        draftConfig: true,
        financesConfig: true,
        operationsConfig: true,
        setupConfig: true,
        updatedAt: true,
      },
    });

    return rows.map((row) => ({
      id: row.id,
      number: row.number,
      name: row.name,
      status: parseSeasonStatus(row.status),
      draftConfig: toJsonObject(row.draftConfig),
      financesConfig: toJsonObject(row.financesConfig),
      operationsConfig: toJsonObject(row.operationsConfig),
      setupConfig: toJsonObject(row.setupConfig),
      updatedAt: row.updatedAt,
    }));
  }

  async listSeasonClubs(
    federationId: string,
    seasonId: string,
    options?: { isFinishedSeason?: boolean },
  ): Promise<SquadSeasonClubSummary[]> {
    const isFinishedSeason = options?.isFinishedSeason === true;

    const seasonClubs = await this.prismaService.seasonClub.findMany({
      where: { federationId, seasonId },
      include: {
        club: true,
        season: {
          select: {
            number: true,
          },
        },
        divisionCompetition: {
          select: {
            id: true,
            name: true,
            divisionLevel: true,
          },
        },
      },
    });

    if (seasonClubs.length === 0) {
      return [];
    }

    const managerByClubId = new Map<
      string,
      {
        userId: string;
        name: string;
        username: string;
        role: FederationMemberRole | null;
      }
    >();

    if (isFinishedSeason) {
      // Regra: CMP-TEM-01, FED-MEM-11 (A16-04) — resolve técnico histórico da temporada encerrada via club_manager_tenures
      const targetSeasonNumber = seasonClubs[0]?.season?.number ?? null;
      const clubIds = seasonClubs.map((sc) => sc.clubId);
      const tenures = await this.prismaService.clubManagerTenure.findMany({
        where: {
          federationId,
          clubId: { in: clubIds },
        },
        include: {
          startedSeason: {
            select: { number: true },
          },
          endedSeason: {
            select: { number: true },
          },
          member: {
            select: {
              role: true,
              user: {
                select: {
                  id: true,
                  name: true,
                  username: true,
                },
              },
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
          userId: tenure.member.user.id,
          name: tenure.member.user.name,
          username: tenure.member.user.username,
          role: parseRoleOrNull(tenure.member.role),
        });
      }
    } else {
      const members = await this.prismaService.federationMember.findMany({
        where: {
          federationId,
          clubId: { not: null },
        },
        include: {
          user: {
            select: {
              id: true,
              name: true,
              username: true,
            },
          },
        },
      });

      for (const member of members) {
        if (!member.clubId) continue;
        managerByClubId.set(member.clubId, {
          userId: member.user.id,
          name: member.user.name,
          username: member.user.username,
          role: parseRoleOrNull(member.role),
        });
      }
    }

    return seasonClubs
      .map((sc) => {
        const manager = managerByClubId.get(sc.clubId) ?? null;
        return {
          clubId: sc.clubId,
          optClubIndex: sc.club.optClubIndex,
          name: sc.club.name,
          abbreviation: sc.club.abbreviation,
          primaryColor: sc.club.primaryColor ?? '#10b981',
          secondaryColor: sc.club.secondaryColor ?? '#0284c7',
          logoUrl: sc.club.logoUrl,
          divisionId: sc.divisionCompetition?.id ?? null,
          divisionName: sc.divisionCompetition?.name ?? 'Divisão Principal',
          divisionLevel: sc.divisionCompetition?.divisionLevel ?? 1,
          initialBudget: sc.initialBudget,
          isEconomyFrozen: sc.club.isEconomyFrozen,
          managerUserId: manager?.userId ?? null,
          managerName: manager?.name ?? null,
          managerUsername: manager?.username ?? null,
          managerRole: manager?.role ?? null,
        };
      })
      .sort((a, b) => {
        if (a.divisionLevel !== b.divisionLevel) {
          return a.divisionLevel - b.divisionLevel;
        }
        return a.name.localeCompare(b.name, 'pt-BR');
      });
  }

  async hasActiveDraftSession(params: {
    federationId: string;
    seasonId: string;
  }): Promise<boolean> {
    const existing = await this.prismaService.draftSession.findFirst({
      where: {
        federationId: params.federationId,
        seasonId: params.seasonId,
        status: { in: ['live', 'paused'] },
      },
      select: { id: true },
    });
    return existing !== null;
  }

  async findOptClubFormation(params: {
    optSnapshotId: string;
    optClubIndex: number;
  }): Promise<ParsedOptFormation | null> {
    const snapshot = await this.prismaService.optionFileSnapshot.findUnique({
      where: { id: params.optSnapshotId },
      select: { formationsJson: true },
    });
    if (!snapshot?.formationsJson || !Array.isArray(snapshot.formationsJson)) {
      return null;
    }

    const formations =
      snapshot.formationsJson as unknown as ParsedOptFormation[];
    return (
      formations.find((item) => item.optClubIndex === params.optClubIndex) ??
      null
    );
  }

  async listRecentSquadAuditLogs(params: {
    federationId: string;
    clubId: string;
    seasonId: string;
    limit: number;
  }): Promise<SquadClubAuditEntry[]> {
    // Regra: CMP-TEM-01, PLT-AUD-01 (A16-04) — filtra logs estritamente pela temporada selecionada no SQL
    const rows = await this.prismaService.auditLog.findMany({
      where: {
        federationId: params.federationId,
        entityId: params.clubId,
        action: { in: SQUAD_AUDIT_ACTIONS },
        after: {
          path: ['seasonId'],
          equals: params.seasonId,
        },
      },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: params.limit,
      select: {
        id: true,
        action: true,
        actorUserId: true,
        after: true,
        createdAt: true,
      },
    });

    const actorIds = Array.from(
      new Set(
        rows
          .map((r) => r.actorUserId)
          .filter(
            (id): id is string => typeof id === 'string' && id.length > 0,
          ),
      ),
    );
    const users =
      actorIds.length > 0
        ? await this.prismaService.user.findMany({
            where: { id: { in: actorIds } },
            select: { id: true, name: true },
          })
        : [];
    const userNameById = new Map(users.map((u) => [u.id, u.name]));

    return rows.map((row) => ({
      id: row.id,
      action: row.action,
      actorName:
        (row.actorUserId ? userNameById.get(row.actorUserId) : null) ??
        'Sistema',
      summary: formatSquadAuditSummary(row.action, toJsonObject(row.after)),
      timestampIso: row.createdAt.toISOString(),
    }));
  }
}
