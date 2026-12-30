import { Injectable } from '@nestjs/common';
import { Prisma } from '@repo/database';
import {
  DraftConflictError,
  DraftInvalidStateError,
} from 'src/modules/draft/application/errors/draft.errors';
import {
  AssignDraftedClubPlayerInput,
  DraftFederationContext,
  DraftFederationContextPort,
} from 'src/modules/draft/application/ports/draft-federation-context.port';
import { DomainError } from 'src/shared/domain/errors/domain.error';
import {
  CLUB_ASSIGNMENT_MODES,
  SEASON_STATUSES,
  SharedClubAssignmentMode,
  SharedSeasonStatus,
  selectActiveOrDraftSeason,
} from 'src/shared/domain/federation/federation-visibility.policy';
import {
  PES6_ATTRIBUTE_99_KEYS,
  PES6_POSITIONS,
  Pes6Attributes99,
  Pes6Position,
} from 'src/shared/domain/pes6/pes6-player.constants';
import {
  PES6_MAX_CLUB_SQUAD_SIZE,
  PES6_SHIRT_NUMBER_MAX,
  PES6_SHIRT_NUMBER_MIN,
} from 'src/shared/domain/pes6/pes6-squad.constants';
import { ParsedOptFormation } from 'src/shared/domain/pes6/pes6-tactics.constants';
import { JsonObject } from 'src/shared/domain/types/json.type';
import { PrismaService } from 'src/shared/infrastructure/database/prisma/prisma.service';

const VALID_SEASON_STATUSES = new Set<string>(SEASON_STATUSES);
const VALID_ASSIGNMENT_MODES = new Set<string>(CLUB_ASSIGNMENT_MODES);
const VALID_POSITIONS = new Set<string>(PES6_POSITIONS);

function parseClubAssignmentMode(rawMode: unknown): SharedClubAssignmentMode {
  if (typeof rawMode === 'string' && VALID_ASSIGNMENT_MODES.has(rawMode)) {
    return rawMode as SharedClubAssignmentMode;
  }
  return 'self_pick';
}

function parseHidePreDrawnRoster(rawPolicy: unknown): boolean {
  if (
    typeof rawPolicy === 'object' &&
    rawPolicy !== null &&
    !Array.isArray(rawPolicy)
  ) {
    return (
      (rawPolicy as Record<string, unknown>)['hidePreDrawnRoster'] === true
    );
  }
  return false;
}

function toJsonObject(raw: Prisma.JsonValue | null | undefined): JsonObject {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return {};
  }
  return raw as unknown as JsonObject;
}

function parseSeasonStatus(raw: string): SharedSeasonStatus {
  if (!VALID_SEASON_STATUSES.has(raw)) {
    throw new DomainError(
      `Status de temporada corrompido no banco: "${raw}".`,
      {
        code: 'CORRUPTED_SEASON_STATUS',
      },
    );
  }
  return raw as SharedSeasonStatus;
}

function parsePosition(raw: string): Pes6Position {
  if (!VALID_POSITIONS.has(raw)) {
    return 'CF';
  }
  return raw as Pes6Position;
}

function parseAttributes99(raw: Prisma.JsonValue): Pes6Attributes99 {
  const obj =
    raw && typeof raw === 'object' && !Array.isArray(raw)
      ? (raw as Record<string, unknown>)
      : {};
  const out = {} as Pes6Attributes99;
  for (const key of PES6_ATTRIBUTE_99_KEYS) {
    const val = obj[key];
    out[key] = typeof val === 'number' && Number.isFinite(val) ? val : 70;
  }
  return out;
}

function pickNextFreeShirt(used: Set<number>): number {
  for (let num = PES6_SHIRT_NUMBER_MIN; num <= PES6_SHIRT_NUMBER_MAX; num++) {
    if (!used.has(num)) {
      used.add(num);
      return num;
    }
  }
  throw new DomainError(
    'Não há número de camisa livre (1..99) disponível para o atleta.',
    { code: 'NO_FREE_SHIRT_NUMBER' },
  );
}

@Injectable()
export class PrismaDraftFederationContextAdapter
  implements DraftFederationContextPort
{
  constructor(private readonly prismaService: PrismaService) {}

  /**
   * Consulta mínima para handshake WebSocket e catch-up (`AUC-RT-01`), evitando carregar
   * milhares de jogadores/atributos/formações apenas para resolver o `seasonId` da sala.
   * Regra: PLT-TEN-01 / PLT-TEN-02 — sempre escopado por `federationId`.
   */
  async resolveActiveSeasonId(params: {
    federationId: string;
    seasonId?: string;
  }): Promise<string | null> {
    if (params.seasonId) {
      const requested = await this.prismaService.season.findFirst({
        where: {
          id: params.seasonId,
          federationId: params.federationId,
        },
        select: { id: true },
      });
      return requested?.id ?? null;
    }

    // Regra: CMP-TEM-01 / T05-07 — mesma política única usada por loadFederationDraftContext
    const seasons = await this.prismaService.season.findMany({
      where: { federationId: params.federationId },
      orderBy: { number: 'desc' },
      select: { id: true, status: true },
    });
    return selectActiveOrDraftSeason(seasons)?.id ?? null;
  }

  async loadFederationDraftContext(params: {
    federationId: string;
    seasonId?: string;
  }): Promise<DraftFederationContext | null> {
    const federation = await this.prismaService.federation.findUnique({
      where: { id: params.federationId },
      select: {
        id: true,
        name: true,
        slug: true,
        patchUsed: true,
        currencySymbol: true,
        optSnapshotId: true,
        clubAssignmentMode: true,
        clubAssignmentPolicy: true,
        owner: { select: { name: true } },
      },
    });
    if (!federation) return null;

    const seasons = await this.prismaService.season.findMany({
      where: { federationId: federation.id },
      orderBy: { number: 'desc' },
      select: {
        id: true,
        number: true,
        name: true,
        status: true,
        setupConfig: true,
        draftConfig: true,
        financesConfig: true,
        operationsConfig: true,
        createdAt: true,
        updatedAt: true,
      },
    });
    const season = params.seasonId
      ? seasons.find((s) => s.id === params.seasonId)
      : selectActiveOrDraftSeason(seasons);
    if (!season) return null;

    const [
      seasonClubs,
      members,
      accounts,
      players,
      existingClubPlayers,
      optSnapshot,
    ] = await Promise.all([
      this.prismaService.seasonClub.findMany({
        where: { federationId: federation.id, seasonId: season.id },
        include: {
          club: true,
          divisionCompetition: {
            select: { id: true, name: true, divisionLevel: true },
          },
        },
      }),
      this.prismaService.federationMember.findMany({
        where: { federationId: federation.id, clubId: { not: null } },
        include: {
          user: { select: { id: true, name: true, username: true } },
        },
      }),
      this.prismaService.clubFinancialAccount.findMany({
        where: { federationId: federation.id },
        select: {
          clubId: true,
          availableBalance: true,
          escrowReserved: true,
        },
      }),
      this.prismaService.player.findMany({
        where: { federationId: federation.id, isRetired: false },
        orderBy: [{ overall: 'desc' }, { name: 'asc' }],
      }),
      // Regra: T01-06 — filtra atletas aposentados de forma consistente com `players`
      this.prismaService.clubPlayer.findMany({
        where: {
          federationId: federation.id,
          seasonId: season.id,
          player: { isRetired: false },
        },
        orderBy: [{ optSlotIndex: 'asc' }, { createdAt: 'asc' }],
      }),
      federation.optSnapshotId
        ? this.prismaService.optionFileSnapshot.findUnique({
            where: { id: federation.optSnapshotId },
            select: { formationsJson: true },
          })
        : Promise.resolve(null),
    ]);

    const memberByClubId = new Map(
      members
        .filter((m): m is typeof m & { clubId: string } => m.clubId !== null)
        .map((m) => [m.clubId, m]),
    );
    const accountByClubId = new Map(accounts.map((a) => [a.clubId, a]));

    const optFormationsByClubIndex = new Map<number, ParsedOptFormation>();
    if (
      optSnapshot?.formationsJson &&
      Array.isArray(optSnapshot.formationsJson)
    ) {
      const formations =
        optSnapshot.formationsJson as unknown as ParsedOptFormation[];
      for (const f of formations) {
        if (typeof f?.optClubIndex === 'number') {
          optFormationsByClubIndex.set(f.optClubIndex, f);
        }
      }
    }

    return {
      federation: {
        id: federation.id,
        name: federation.name,
        slug: federation.slug,
        patchUsed: federation.patchUsed,
        currencySymbol: federation.currencySymbol,
        optSnapshotId: federation.optSnapshotId,
        ownerName: federation.owner.name,
        clubAssignmentMode: parseClubAssignmentMode(
          federation.clubAssignmentMode,
        ),
        hidePreDrawnRoster: parseHidePreDrawnRoster(
          federation.clubAssignmentPolicy,
        ),
      },
      season: {
        id: season.id,
        number: season.number,
        name: season.name,
        status: parseSeasonStatus(season.status),
        setupConfig: toJsonObject(season.setupConfig),
        draftConfig: toJsonObject(season.draftConfig),
        financesConfig: toJsonObject(season.financesConfig),
        operationsConfig: toJsonObject(season.operationsConfig),
        createdAt: season.createdAt,
        updatedAt: season.updatedAt,
      },
      clubs: seasonClubs
        .map((sc) => {
          const manager = memberByClubId.get(sc.clubId) ?? null;
          const acc = accountByClubId.get(sc.clubId);
          return {
            clubId: sc.clubId,
            optClubIndex: sc.club.optClubIndex,
            name: sc.club.name,
            abbreviation: sc.club.abbreviation,
            logoUrl: sc.club.logoUrl,
            divisionId: sc.divisionCompetition?.id ?? null,
            divisionName: sc.divisionCompetition?.name ?? 'Divisão Principal',
            divisionLevel: sc.divisionCompetition?.divisionLevel ?? 1,
            initialBudget: sc.initialBudget,
            availableBalance: acc ? acc.availableBalance : sc.initialBudget,
            escrowReserved: acc ? acc.escrowReserved : 0n,
            managerMemberId: manager?.id ?? null,
            managerUserId: manager?.user.id ?? null,
            managerName: manager?.user.name ?? null,
            managerUsername: manager?.user.username ?? null,
          };
        })
        .sort((a, b) => {
          if (a.divisionLevel !== b.divisionLevel) {
            return a.divisionLevel - b.divisionLevel;
          }
          return a.name.localeCompare(b.name, 'pt-BR');
        }),
      players: players.map((p) => ({
        id: p.id,
        optPlayerId: p.optPlayerId,
        name: p.name,
        registeredPosition: parsePosition(p.registeredPosition),
        playablePositions: p.playablePositions.map(parsePosition),
        overall: p.overall,
        nationality: p.nationality,
        originalClubName: p.originalClubName,
        attributes99: parseAttributes99(p.attributes99),
      })),
      existingClubPlayers: existingClubPlayers.map((cp) => ({
        id: cp.id,
        clubId: cp.clubId,
        playerId: cp.playerId,
        optSlotIndex: cp.optSlotIndex,
        shirtNumber: cp.shirtNumber,
        acquiredPrice: cp.acquiredPrice,
        salary: cp.salary,
        isPreAllocated: cp.isPreAllocated,
        createdAt: cp.createdAt,
      })),
      optFormationsByClubIndex,
    };
  }

  async assignDraftedPlayerToClub(
    input: AssignDraftedClubPlayerInput,
  ): Promise<{ shirtNumber: number; optSlotIndex: number }> {
    const existingRows = await this.prismaService.clubPlayer.findMany({
      where: {
        federationId: input.federationId,
        seasonId: input.seasonId,
        clubId: input.clubId,
      },
      select: { shirtNumber: true, optSlotIndex: true },
    });

    // Regra: SQD-ELE-01 — limite máximo de 32 atletas no PES 6
    if (existingRows.length >= PES6_MAX_CLUB_SQUAD_SIZE) {
      throw new DraftInvalidStateError(
        'DRAFT_SQUAD_FULL',
        `O clube já atingiu o limite máximo de ${PES6_MAX_CLUB_SQUAD_SIZE} atletas do PES 6.`,
        'DOMAIN_RULE',
      );
    }

    const usedShirts = new Set(existingRows.map((r) => r.shirtNumber));
    const shirtNumber = pickNextFreeShirt(usedShirts);
    const nextSlot = existingRows.length;

    try {
      await this.prismaService.clubPlayer.create({
        data: {
          id: input.id,
          federationId: input.federationId,
          seasonId: input.seasonId,
          clubId: input.clubId,
          playerId: input.playerId,
          optSlotIndex: nextSlot,
          shirtNumber,
          acquiredPrice: input.acquiredPrice,
          salary: input.salary,
          isPreAllocated: input.isPreAllocated,
          transferListing: 'none',
          createdAt: input.createdAt,
          updatedAt: input.createdAt,
        },
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new DraftConflictError(
          'Conflito ao vincular atleta ao elenco do clube nesta temporada.',
          'DRAFT_PICK_CONFLICT',
        );
      }
      throw error;
    }

    return { shirtNumber, optSlotIndex: nextSlot };
  }

  async assignDraftedPlayersBatch(
    entries: AssignDraftedClubPlayerInput[],
  ): Promise<void> {
    if (entries.length === 0) return;

    const byClub = new Map<string, AssignDraftedClubPlayerInput[]>();
    for (const entry of entries) {
      const list = byClub.get(entry.clubId) ?? [];
      list.push(entry);
      byClub.set(entry.clubId, list);
    }

    const rowsToCreate: Prisma.ClubPlayerCreateManyInput[] = [];
    for (const [clubId, clubEntries] of byClub.entries()) {
      const first = clubEntries[0];
      const existing = await this.prismaService.clubPlayer.findMany({
        where: {
          federationId: first.federationId,
          seasonId: first.seasonId,
          clubId,
        },
        select: { shirtNumber: true },
      });
      // Regra: SQD-ELE-01 — limite máximo de 32 atletas por clube no PES 6
      if (existing.length + clubEntries.length > PES6_MAX_CLUB_SQUAD_SIZE) {
        throw new DraftInvalidStateError(
          'DRAFT_SQUAD_FULL',
          `A alocação excede o limite máximo de ${PES6_MAX_CLUB_SQUAD_SIZE} atletas do PES 6 no elenco do clube.`,
          'DOMAIN_RULE',
        );
      }

      const usedShirts = new Set(existing.map((r) => r.shirtNumber));
      let slotCursor = existing.length;

      for (const item of clubEntries) {
        const shirtNumber = pickNextFreeShirt(usedShirts);
        const optSlotIndex = slotCursor++;
        rowsToCreate.push({
          id: item.id,
          federationId: item.federationId,
          seasonId: item.seasonId,
          clubId: item.clubId,
          playerId: item.playerId,
          optSlotIndex,
          shirtNumber,
          acquiredPrice: item.acquiredPrice,
          salary: item.salary,
          isPreAllocated: item.isPreAllocated,
          transferListing: 'none',
          createdAt: item.createdAt,
          updatedAt: item.createdAt,
        });
      }
    }

    try {
      await this.prismaService.clubPlayer.createMany({
        data: rowsToCreate,
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new DraftConflictError(
          'Conflito ao persistir lote de elencos do Draft (jogador ou camisa já vinculado nesta temporada).',
          'DRAFT_PICK_CONFLICT',
        );
      }
      throw error;
    }
  }

  async activateSeasonIfDraft(params: {
    federationId: string;
    seasonId: string;
    updatedAt: Date;
  }): Promise<void> {
    try {
      await this.prismaService.season.updateMany({
        where: {
          id: params.seasonId,
          federationId: params.federationId,
          status: 'draft',
        },
        data: {
          status: 'active',
          updatedAt: params.updatedAt,
        },
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new DraftConflictError(
          'Já existe outra temporada ativa nesta federação (CMP-TEM-01).',
          'DRAFT_CONFLICT',
        );
      }
      throw error;
    }
  }
}
