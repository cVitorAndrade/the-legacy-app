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
    return `Plano tático ativo alterado para ${plan}.`;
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
    const listing = readStringField(after, 'transferListing', 'none');
    const label =
      listing === 'for_sale'
        ? 'À Venda'
        : listing === 'for_loan'
          ? 'Disponível p/ Empréstimo'
          : 'Fora da Vitrine';
    return `Status de mercado atualizado para "${label}".`;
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
      setupConfig: toJsonObject(row.setupConfig),
      updatedAt: row.updatedAt,
    }));
  }

  async listSeasonClubs(
    federationId: string,
    seasonId: string,
  ): Promise<SquadSeasonClubSummary[]> {
    const [seasonClubs, members] = await Promise.all([
      this.prismaService.seasonClub.findMany({
        where: { federationId, seasonId },
        include: {
          club: true,
          divisionCompetition: {
            select: {
              id: true,
              name: true,
              divisionLevel: true,
            },
          },
        },
      }),
      this.prismaService.federationMember.findMany({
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
      }),
    ]);

    const managerByClubId = new Map(
      members
        .filter((m): m is typeof m & { clubId: string } => m.clubId !== null)
        .map((m) => [m.clubId, m]),
    );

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
          managerUserId: manager?.user.id ?? null,
          managerName: manager?.user.name ?? null,
          managerUsername: manager?.user.username ?? null,
          managerRole: parseRoleOrNull(manager?.role),
        };
      })
      .sort((a, b) => {
        if (a.divisionLevel !== b.divisionLevel) {
          return a.divisionLevel - b.divisionLevel;
        }
        return a.name.localeCompare(b.name, 'pt-BR');
      });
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
    limit: number;
  }): Promise<SquadClubAuditEntry[]> {
    const rows = await this.prismaService.auditLog.findMany({
      where: {
        federationId: params.federationId,
        entityId: params.clubId,
        action: { in: SQUAD_AUDIT_ACTIONS },
      },
      orderBy: { createdAt: 'desc' },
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
