import { Injectable } from '@nestjs/common';
import {
  DEFAULT_FEDERATION_TIMEZONE,
  FEDERATION_STATUSES,
  FEDERATION_VISIBILITIES,
  MAX_OVR,
  MIN_OVR,
  deriveFederationStatus,
  type FederationStatus,
  type FederationVisibility,
} from '@repo/contracts';
import { Prisma } from '@repo/database';
import {
  DraftConflictError,
  DraftInvalidStateError,
} from 'src/modules/draft/application/errors/draft.errors';
import {
  AssignDraftedClubPlayerInput,
  DraftFederationContext,
  DraftFederationContextPort,
  DraftLockedClubFinancialBalance,
  UpdateLobbyAuctionSettingsInput,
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
const VALID_VISIBILITIES = new Set<string>(FEDERATION_VISIBILITIES);
const VALID_FEDERATION_STATUSES = new Set<string>(FEDERATION_STATUSES);

function parseFederationVisibility(raw: unknown): FederationVisibility {
  if (typeof raw === 'string' && VALID_VISIBILITIES.has(raw)) {
    return raw as FederationVisibility;
  }
  return 'public';
}

function parseFederationStatus(
  raw: unknown,
  visibility: FederationVisibility,
): FederationStatus {
  if (typeof raw === 'string' && VALID_FEDERATION_STATUSES.has(raw)) {
    return raw as FederationStatus;
  }
  return deriveFederationStatus(visibility);
}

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

// Regra: SQD-PLY-01 (A14-16) — rejeita posição corrompida no banco em vez de fabricar 'CF'
function parsePosition(raw: string): Pes6Position {
  if (!VALID_POSITIONS.has(raw)) {
    throw new DomainError(
      `Posição PES 6 corrompida no banco de dados: "${raw}".`,
      { code: 'CORRUPTED_PLAYER_POSITION' },
    );
  }
  return raw as Pes6Position;
}

// Regra: SQD-PLY-01 (T01-09, A14-16) — valida atributos 1..99 sem fabricar 70 silenciosamente
function parseAttributes99(raw: Prisma.JsonValue): Pes6Attributes99 {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new DomainError(
      'Dados de atributos 1–99 do atleta estão corrompidos no banco de dados.',
      { code: 'CORRUPTED_PLAYER_DATA' },
    );
  }
  const obj = raw as Record<string, unknown>;
  const out = {} as Pes6Attributes99;
  for (const key of PES6_ATTRIBUTE_99_KEYS) {
    const val = obj[key];
    if (
      typeof val !== 'number' ||
      !Number.isFinite(val) ||
      val < MIN_OVR ||
      val > MAX_OVR
    ) {
      throw new DomainError(
        `Atributo PES 6 corrompido no banco de dados ("${key}").`,
        { code: 'CORRUPTED_PLAYER_DATA' },
      );
    }
    out[key] = val;
  }
  return out;
}

/**
 * Regra: SQD-ELE-01 (A14-16) — calcula o próximo `optSlotIndex` (0..31) a partir de
 * `max(existing) + 1` (com fallback para o menor slot livre em 0..31 caso existam buracos
 * no fim da faixa), evitando colisões com índices parciais quando houve saídas anteriores.
 */
function pickNextFreeOptSlot(usedSlots: Set<number>): number {
  let maxUsed = -1;
  for (const slot of usedSlots) {
    if (slot > maxUsed) {
      maxUsed = slot;
    }
  }
  if (maxUsed + 1 < PES6_MAX_CLUB_SQUAD_SIZE && !usedSlots.has(maxUsed + 1)) {
    const next = maxUsed + 1;
    usedSlots.add(next);
    return next;
  }
  for (let slot = 0; slot < PES6_MAX_CLUB_SQUAD_SIZE; slot += 1) {
    if (!usedSlots.has(slot)) {
      usedSlots.add(slot);
      return slot;
    }
  }
  throw new DraftInvalidStateError(
    'DRAFT_SQUAD_FULL',
    `Não há slot livre (0..${PES6_MAX_CLUB_SQUAD_SIZE - 1}) disponível no elenco do clube.`,
    'DOMAIN_RULE',
  );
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
    includeFinalizationData?: boolean;
  }): Promise<DraftFederationContext | null> {
    const includeFinalizationData = params.includeFinalizationData === true;
    const federation = await this.prismaService.federation.findUnique({
      where: { id: params.federationId },
      select: {
        id: true,
        name: true,
        slug: true,
        patchUsed: true,
        currencySymbol: true,
        timezone: true,
        optSnapshotId: true,
        visibility: true,
        status: true,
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
      lockedClubDrawCount,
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
      // Regra: A14-13 — omite `attributes99` (26 campos JSONB × 5k atletas) fora da finalização
      this.prismaService.player.findMany({
        where: { federationId: federation.id, isRetired: false },
        orderBy: [{ overall: 'desc' }, { name: 'asc' }],
        select: {
          id: true,
          optPlayerId: true,
          name: true,
          registeredPosition: true,
          playablePositions: true,
          overall: true,
          nationality: true,
          originalClubName: true,
          growthType: true,
          ...(includeFinalizationData ? { attributes99: true } : {}),
        },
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
      // Regra: A14-13 — carrega `formationsJson` (364B × 140 clubes) exclusivamente na finalização
      includeFinalizationData && federation.optSnapshotId
        ? this.prismaService.optionFileSnapshot.findUnique({
            where: { id: federation.optSnapshotId },
            select: { formationsJson: true },
          })
        : Promise.resolve(null),
      // Regra: FED-MEM-05 / FED-MEM-08 (A13-12, A14-11) — verifica se ao menos 1 rodada de club_draw foi travada
      federation.clubAssignmentMode === 'club_draw'
        ? this.prismaService.clubDrawSession.count({
            where: {
              federationId: federation.id,
              seasonId: season.id,
              status: 'locked',
            },
          })
        : Promise.resolve(0),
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

    const visibility = parseFederationVisibility(federation.visibility);
    const status = parseFederationStatus(federation.status, visibility);

    return {
      federation: {
        id: federation.id,
        name: federation.name,
        slug: federation.slug,
        patchUsed: federation.patchUsed,
        currencySymbol: federation.currencySymbol,
        timezone:
          typeof federation.timezone === 'string' &&
          federation.timezone.trim().length > 0
            ? federation.timezone.trim()
            : DEFAULT_FEDERATION_TIMEZONE,
        optSnapshotId: federation.optSnapshotId,
        ownerName: federation.owner.name,
        visibility,
        status,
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
      hasLockedClubDrawSession: lockedClubDrawCount > 0,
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
      players: players.map((p) => {
        const rawWithAttrs = p as typeof p & {
          attributes99?: Prisma.JsonValue;
        };
        return {
          id: p.id,
          optPlayerId: p.optPlayerId,
          name: p.name,
          registeredPosition: parsePosition(p.registeredPosition),
          playablePositions: p.playablePositions.map(parsePosition),
          overall: p.overall,
          nationality: p.nationality,
          originalClubName: p.originalClubName,
          growthType: typeof p.growthType === 'number' ? p.growthType : null,
          ...(includeFinalizationData
            ? {
                attributes99: parseAttributes99(
                  rawWithAttrs.attributes99 ?? null,
                ),
              }
            : {}),
        };
      }),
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
    // Regra: SQD-ELE-01 (A14-16) — calcula optSlotIndex a partir de max + 1 (nunca assume ausência de buracos)
    const usedSlots = new Set<number>(
      existingRows
        .map((r) => r.optSlotIndex)
        .filter(
          (slot): slot is number =>
            slot !== null && slot >= 0 && slot < PES6_MAX_CLUB_SQUAD_SIZE,
        ),
    );
    const nextSlot = pickNextFreeOptSlot(usedSlots);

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
        select: { shirtNumber: true, optSlotIndex: true },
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
      const usedSlots = new Set<number>(
        existing
          .map((r) => r.optSlotIndex)
          .filter(
            (slot): slot is number =>
              slot !== null && slot >= 0 && slot < PES6_MAX_CLUB_SQUAD_SIZE,
          ),
      );

      for (const item of clubEntries) {
        const shirtNumber = pickNextFreeShirt(usedShirts);
        const optSlotIndex = pickNextFreeOptSlot(usedSlots);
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

  async lockClubFinancialBalancesForUpdate(params: {
    federationId: string;
    clubIds: string[];
  }): Promise<Map<string, DraftLockedClubFinancialBalance>> {
    const result = new Map<string, DraftLockedClubFinancialBalance>();
    if (params.clubIds.length === 0) {
      return result;
    }

    // Regra: consistencia-e-concorrencia / FIN-LED-05 (A14-02) — lock pessimista ordenado por clubId (anti-deadlock)
    const sortedClubIds = Array.from(new Set(params.clubIds)).sort((a, b) =>
      a < b ? -1 : a > b ? 1 : 0,
    );

    await this.prismaService.$queryRaw`
      SELECT id
      FROM club_financial_accounts
      WHERE "federationId" = ${params.federationId}
        AND "clubId" = ANY(${sortedClubIds}::text[])
      ORDER BY "clubId" ASC
      FOR UPDATE
    `;

    const rows = await this.prismaService.clubFinancialAccount.findMany({
      where: {
        federationId: params.federationId,
        clubId: { in: sortedClubIds },
      },
      select: {
        clubId: true,
        availableBalance: true,
        escrowReserved: true,
      },
      orderBy: { clubId: 'asc' },
    });

    for (const row of rows) {
      result.set(row.clubId, {
        clubId: row.clubId,
        availableBalance: row.availableBalance,
        escrowReserved: row.escrowReserved,
      });
    }
    return result;
  }

  async updateLobbyAuctionSettings(
    input: UpdateLobbyAuctionSettingsInput,
  ): Promise<void> {
    await this.prismaService.season.updateMany({
      where: {
        id: input.seasonId,
        federationId: input.federationId,
      },
      data: {
        draftConfig: input.nextDraftConfig as unknown as Prisma.InputJsonValue,
        financesConfig:
          input.nextFinancesConfig as unknown as Prisma.InputJsonValue,
        updatedAt: input.updatedAt,
      },
    });

    for (const item of input.clubInitialBudgets) {
      await this.prismaService.seasonClub.updateMany({
        where: {
          federationId: input.federationId,
          seasonId: input.seasonId,
          clubId: item.clubId,
        },
        data: {
          initialBudget: item.initialBudget,
        },
      });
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

      // Regra: FED-CAD-01 (A14-11) — garante que federations.status permaneça sincronizado à visibilidade canônica
      const federation = await this.prismaService.federation.findUnique({
        where: { id: params.federationId },
        select: { visibility: true, status: true },
      });
      if (federation) {
        const expectedStatus = deriveFederationStatus(
          parseFederationVisibility(federation.visibility),
        );
        if (federation.status !== expectedStatus) {
          await this.prismaService.federation.update({
            where: { id: params.federationId },
            data: {
              status: expectedStatus,
              updatedAt: params.updatedAt,
            },
          });
        }
      }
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
