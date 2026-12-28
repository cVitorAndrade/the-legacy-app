import axios from "axios";
import { api } from "./api";
import type { Federation } from "../app/app/federations/_components/federation-types";
import type {
  ClubAssignmentPolicy,
  ClubBindingAuditEntry,
  ClubDrawPair,
  ClubDrawParticipant,
  ClubPreferenceRequest,
  OnboardingClub,
  OnboardingDivision,
  WaitlistEntry,
} from "../app/app/federations/_shared/club-assignment";
import type {
  CreateInviteInput,
  FederationInvite,
  FederationInviteKind,
  FederationInviteRole,
  FederationInviteStatus,
  InviteAuditEntry,
} from "../app/app/federations/_shared/federation-invites";
import type {
  FederationMarketWindowStatus,
  UserFederationMembership,
  UserFederationRole,
} from "../app/app/federations/_shared/user-memberships";
import type { FederationOnboardingScenario } from "../app/app/federations/[federationId]/onboarding/_components/onboarding-mock-data";
import type {
  DeployedFederationReceipt,
  FederationDeployManifest,
  ReviewHydratedSnapshot,
  ReviewIdentityConfig,
} from "../app/app/federations/new/review/_components/review-types";
import type { OverallDistributionRule } from "../app/app/federations/new/setup/_components/draft-setup-types";
import {
  getActiveTiebreakerIds,
  type MissingOriginContingency,
  type RoundDateModel,
  type StartTrigger,
  type Weekday,
} from "../app/app/federations/new/competitions/_components/types";
import type { FinancesConfig } from "../app/app/federations/new/finances/_components/finances-types";
import type { OperationsConfig } from "../app/app/federations/new/market/_components/operations-types";
import type { DraftConfig } from "../app/app/federations/new/draft/_components/draft-types";
import type { FederationCatalogMetadata } from "../app/app/_components/active-federation-dashboard-utils";

export interface FederationDashboardApiResponse {
  federation: {
    id: string;
    name: string;
    slug: string;
    description: string | null;
    logo?: string;
    coverImage?: string;
    established: string;
    status: "open" | "request" | "closed";
    verified: boolean;
    formatLabel: string;
    connectionType: string | null;
    economyModel: string | null;
    scheduleCadence: string | null;
    organizerName: string;
    policy: ClubAssignmentPolicy;
  };
  season: {
    id: string;
    number: number;
    name: string;
    status: string;
    patchLabel: string;
    currencySymbol: string;
    isLiveDraftPending: boolean;
    marketStatus: FederationMarketWindowStatus;
    draftSeed: string;
  } | null;
  membership: {
    memberId: string;
    role: UserFederationRole;
    status: UserFederationMembership["status"];
    clubId: string | null;
    bindingOrigin: UserFederationMembership["bindingOrigin"];
    waitlistPosition: number | null;
  };
  divisions: OnboardingDivision[];
  cups: Array<{
    id: string;
    name: string;
    acronym: string;
    category: string;
    format: string;
    clubsCount: number;
  }>;
  clubs: OnboardingClub[];
  occupancy: {
    totalClubs: number;
    occupiedClubs: number;
    vacantClubs: number;
    occupancyPercent: number;
  };
  recentAuditLogs: Array<{
    id: string;
    action: string;
    actorName: string;
    summary: string;
    timestampIso: string;
  }>;
}

export interface DeployBaseScheduleConfigPayload {
  startTrigger: StartTrigger;
  startDateTime?: string;
  startReferenceCompetitionId?: string;
  startReferenceCompetitionIds?: string[];
  startAfterRound?: number;
  roundDateModel: RoundDateModel;
  roundDurationDays?: number;
  roundOpeningWeekdays?: Weekday[];
  autoOpenNextRound: boolean;
}

export interface DeployFederationApiPayload {
  identity: {
    name: string;
    slug: string;
    seasonName: string;
    patchLabel: string;
    description: string;
    timezone: string;
    visibility: ReviewIdentityConfig["visibility"];
    launchMode: ReviewIdentityConfig["launchMode"];
  };
  clubAssignment: ClubAssignmentPolicy;
  setup: {
    optSnapshotId: string | null;
    positionCounts: ReviewHydratedSnapshot["step1"]["positionCounts"];
    selectedClubIds: string[];
    selectedPlayerIds: string[];
    overallRules: OverallDistributionRule[];
    preAllocatedPlayers: Array<{
      playerId: string;
      allocatedClubId: string;
    }>;
  };
  competitions: {
    leagues: Array<{
      id: string;
      name: string;
      acronym: string;
      divisionLevel: number;
      clubsCount: number;
      clubIds: string[];
      color: string;
      leagueFormat: "points" | "points_knockout";
      format: "single" | "round_trip";
      alternateHomeAway: boolean;
      knockoutQualifiers?: number;
      knockoutLegs?: "single_leg" | "two_legs";
      knockoutFinalLegs?: "single_leg" | "two_legs";
      knockoutTiebreak?: "extra_time_penalties" | "penalties_direct";
      knockoutAwayGoalsRule?: boolean;
      knockoutThirdPlaceMatch?: boolean;
      pointsWin: number;
      pointsDraw: number;
      pointsLoss: number;
      tiebreakers: string[];
      promotionSlots: number;
      promotionDestinationId: string;
      relegationSlots: number;
      relegationDestinationId: string;
      scheduleConfig: DeployBaseScheduleConfigPayload;
    }>;
    cups: Array<{
      id: string;
      name: string;
      acronym: string;
      category: "main" | "secondary" | "supercup" | "special";
      color: string;
      totalSlots: number;
      cupFormat: "knockout" | "groups_knockout" | "league_knockout";
      groupsCount?: number;
      advancePerGroup?: number;
      groupStageMatchFormat?: "single" | "round_trip";
      leagueStageQualifiers?: number;
      pointsWin?: number;
      pointsDraw?: number;
      pointsLoss?: number;
      knockoutLegs: "single_leg" | "two_legs";
      finalLegs: "single_leg" | "two_legs";
      knockoutTiebreak: "extra_time_penalties" | "penalties_direct";
      awayGoalsRule: boolean;
      seedingMode: "random" | "seeded_ranking" | "fixed_bracket";
      thirdPlaceMatch: boolean;
      missingOriginContingency: MissingOriginContingency;
      tiebreakers?: string[];
      qualificationRules: Array<{
        sourceType:
          | "league_positions"
          | "league_all"
          | "cup_champion"
          | "all_federation"
          | "manual_invite";
        sourceCompetitionId?: string;
        positionFrom: number;
        slotsCount: number;
        entryStage: "initial" | "knockout_bye";
        priority: number;
      }>;
      scheduleConfig: DeployBaseScheduleConfigPayload;
    }>;
  };
  finances: {
    budgetMode: ReviewHydratedSnapshot["step3"]["budgetMode"];
    singleBudget: number;
    divisionBudgets: Record<string, number>;
    clubBudgets: Record<string, number>;
    currencyPreset: string;
    currencySymbol: string;
    rawConfig: FinancesConfig;
  };
  operations: {
    rawConfig: OperationsConfig;
  };
  draft: {
    engineVersion: string;
    draftMode: ReviewHydratedSnapshot["step5"]["draftMode"];
    executionTiming: ReviewHydratedSnapshot["step5"]["executionTiming"];
    seed: string;
    isDrawLocked: boolean;
    rosterSnapshot: {
      clubs: Array<{
        clubId: string;
        playerIds: string[];
      }>;
    } | null;
    rawConfig: DraftConfig;
  };
  manifestFingerprint: string;
  manifestSnapshot: FederationDeployManifest;
}

function getServerApiBaseUrl(): string {
  return process.env.NEXT_PUBLIC_API_URL || "http://localhost:3333";
}

export async function fetchPublicFederationsServer(): Promise<Federation[]> {
  try {
    const response = await fetch(`${getServerApiBaseUrl()}/federations`, {
      cache: "no-store",
    });
    if (!response.ok) {
      return [];
    }
    const data = (await response.json()) as { federations?: Federation[] };
    return Array.isArray(data.federations) ? data.federations : [];
  } catch {
    return [];
  }
}

export async function getMyFederationsClient(): Promise<
  UserFederationMembership[]
> {
  const { data } = await api.get<{ memberships: UserFederationMembership[] }>(
    "/me/federations",
  );
  return Array.isArray(data.memberships) ? data.memberships : [];
}

export async function getFederationDashboardClient(
  federationId: string,
): Promise<FederationDashboardApiResponse> {
  const { data } = await api.get<FederationDashboardApiResponse>(
    `/federations/${encodeURIComponent(federationId)}/dashboard`,
  );
  return data;
}

export async function deployFederationClient(
  payload: DeployFederationApiPayload,
): Promise<DeployedFederationReceipt> {
  const { data } = await api.post<{ receipt: DeployedFederationReceipt }>(
    "/federations/deploy",
    payload,
    { timeout: 30_000 },
  );
  return data.receipt;
}

export function buildDeployFederationApiPayload(params: {
  snapshot: ReviewHydratedSnapshot;
  identity: ReviewIdentityConfig;
  manifest: FederationDeployManifest;
  optSnapshotId: string | null;
}): DeployFederationApiPayload {
  const { snapshot, identity, manifest, optSnapshotId } = params;
  const selectedClubIdSet = new Set(snapshot.step1.selectedClubIds);
  const selectedPlayerIdSet = new Set(snapshot.step1.selectedPlayerIds);
  const seenPreAllocatedPlayerIds = new Set<string>();
  const activePreAllocatedPlayers: Array<{
    playerId: string;
    allocatedClubId: string;
  }> = [];

  for (const alloc of snapshot.step1.preAllocatedPlayers) {
    if (
      !selectedClubIdSet.has(alloc.allocatedClubId) ||
      !selectedPlayerIdSet.has(alloc.playerId) ||
      seenPreAllocatedPlayerIds.has(alloc.playerId)
    ) {
      continue;
    }
    seenPreAllocatedPlayerIds.add(alloc.playerId);
    activePreAllocatedPlayers.push({
      playerId: alloc.playerId,
      allocatedClubId: alloc.allocatedClubId,
    });
  }

  const totalFederationClubsCount = snapshot.step2.leagues.reduce(
    (sum, league) => sum + league.clubsCount,
    0,
  );
  const leagueClubsCountById = new Map(
    snapshot.step2.leagues.map((league) => [league.id, league.clubsCount]),
  );

  const filterStartRefIds = (ids: readonly string[]): string[] =>
    Array.from(
      new Set(
        ids
          .map((id) => id.trim())
          .filter((id) => id.length > 0 && id !== "none"),
      ),
    );

  return {
    identity: {
      name: identity.federationName.trim(),
      slug: identity.slug.trim(),
      seasonName: identity.seasonName.trim(),
      patchLabel: (identity.patchLabel.trim() || "PES 6 Vanilla").slice(0, 48),
      description: identity.description.trim(),
      timezone: snapshot.step2.timezone,
      visibility: identity.visibility,
      launchMode: identity.launchMode,
    },
    clubAssignment: { ...identity.clubAssignment },
    setup: {
      optSnapshotId,
      positionCounts: { ...snapshot.step1.positionCounts },
      selectedClubIds: [...snapshot.step1.selectedClubIds],
      selectedPlayerIds: [...snapshot.step1.selectedPlayerIds],
      overallRules: snapshot.step1.overallRules.map((rule) => ({
        id: rule.id,
        range: { min: rule.range.min, max: rule.range.max },
        quantity: rule.quantity,
      })),
      preAllocatedPlayers: activePreAllocatedPlayers,
    },
    competitions: {
      leagues: snapshot.step2.leagues.map((league) => ({
        id: league.id,
        name: league.name.trim(),
        acronym: league.acronym.trim(),
        divisionLevel: league.divisionLevel,
        clubsCount: league.clubsCount,
        clubIds: [...league.clubIds],
        color: league.color,
        leagueFormat: league.leagueFormat,
        format: league.format,
        alternateHomeAway: league.alternateHomeAway,
        ...(league.leagueFormat === "points_knockout"
          ? {
              knockoutQualifiers: league.knockoutQualifiers,
              knockoutLegs: league.knockoutLegs,
              knockoutFinalLegs: league.knockoutFinalLegs,
              knockoutTiebreak: league.knockoutTiebreak,
              knockoutAwayGoalsRule: league.knockoutAwayGoalsRule,
              knockoutThirdPlaceMatch: league.knockoutThirdPlaceMatch,
            }
          : {}),
        pointsWin: league.pointsWin,
        pointsDraw: league.pointsDraw,
        pointsLoss: league.pointsLoss,
        tiebreakers: getActiveTiebreakerIds(league.tiebreakers),
        promotionSlots: league.promotionSlots,
        promotionDestinationId: league.promotionDestinationId,
        relegationSlots: league.relegationSlots,
        relegationDestinationId: league.relegationDestinationId,
        scheduleConfig: {
          startTrigger: league.startTrigger,
          ...(league.startTrigger === "date"
            ? { startDateTime: league.startDateTime }
            : {}),
          ...(league.startTrigger === "after_round"
            ? {
                startReferenceCompetitionId: league.startReferenceCompetitionId,
                startAfterRound: league.startAfterRound,
              }
            : {}),
          ...(league.startTrigger === "after_competition"
            ? {
                startReferenceCompetitionIds: filterStartRefIds(
                  league.startReferenceCompetitionIds,
                ),
              }
            : {}),
          roundDateModel: league.roundDateModel,
          ...(league.roundDateModel === "fixed"
            ? { roundDurationDays: league.roundDurationDays }
            : {}),
          ...(league.roundDateModel === "recurrent"
            ? { roundOpeningWeekdays: [...league.roundOpeningWeekdays] }
            : {}),
          autoOpenNextRound:
            league.roundDateModel === "fixed" ||
            league.roundDateModel === "recurrent"
              ? league.autoOpenNextRound
              : false,
        },
      })),
      cups: snapshot.step2.cups.map((cup) => ({
        id: cup.id,
        name: cup.name.trim(),
        acronym: cup.acronym.trim(),
        category: cup.category,
        color: cup.color,
        totalSlots: cup.totalSlots,
        cupFormat: cup.cupFormat,
        ...(cup.cupFormat === "groups_knockout"
          ? {
              groupsCount: cup.groupsCount,
              advancePerGroup: cup.advancePerGroup,
            }
          : {}),
        ...(cup.cupFormat === "league_knockout"
          ? {
              leagueStageQualifiers: cup.leagueStageQualifiers,
            }
          : {}),
        ...(cup.cupFormat !== "knockout"
          ? {
              groupStageMatchFormat: cup.groupStageMatchFormat,
              pointsWin: cup.pointsWin,
              pointsDraw: cup.pointsDraw,
              pointsLoss: cup.pointsLoss,
              tiebreakers: getActiveTiebreakerIds(cup.tiebreakers),
            }
          : {}),
        knockoutLegs: cup.knockoutLegs,
        finalLegs: cup.finalLegs,
        knockoutTiebreak: cup.knockoutTiebreak,
        awayGoalsRule: cup.awayGoalsRule,
        seedingMode: cup.seedingMode,
        thirdPlaceMatch: cup.thirdPlaceMatch,
        missingOriginContingency: cup.missingOriginContingency,
        qualificationRules: cup.qualificationRules.map((rule, ruleIndex) => {
          const requiresCompetitionRef =
            rule.sourceType === "league_positions" ||
            rule.sourceType === "league_all" ||
            rule.sourceType === "cup_champion";
          const trimmedSourceId = rule.sourceCompetitionId.trim();
          const hasValidCompetitionRef =
            requiresCompetitionRef &&
            trimmedSourceId.length > 0 &&
            trimmedSourceId !== "none";

          // Regra: CMP-QLF-01 — calcula slotsCount dinâmico a partir das ligas reais em all_federation/league_all
          const resolvedSlotsCount =
            rule.sourceType === "all_federation"
              ? totalFederationClubsCount
              : rule.sourceType === "league_all"
                ? (leagueClubsCountById.get(trimmedSourceId) ?? rule.slotsCount)
                : rule.slotsCount;

          return {
            sourceType: rule.sourceType,
            ...(hasValidCompetitionRef
              ? { sourceCompetitionId: trimmedSourceId }
              : {}),
            positionFrom:
              rule.sourceType === "league_positions" ? rule.positionFrom : 1,
            slotsCount: resolvedSlotsCount,
            entryStage: cup.cupFormat === "knockout" ? "initial" : rule.entryStage,
            priority: ruleIndex,
          };
        }),
        scheduleConfig: {
          startTrigger: cup.startTrigger,
          ...(cup.startTrigger === "date"
            ? { startDateTime: cup.startDateTime }
            : {}),
          ...(cup.startTrigger === "after_round"
            ? {
                startReferenceCompetitionId: cup.startReferenceCompetitionId,
                startAfterRound: cup.startAfterRound,
              }
            : {}),
          ...(cup.startTrigger === "after_competition"
            ? {
                startReferenceCompetitionIds: filterStartRefIds(
                  cup.startReferenceCompetitionIds,
                ),
              }
            : {}),
          roundDateModel: cup.roundDateModel,
          ...(cup.roundDateModel === "fixed"
            ? { roundDurationDays: cup.roundDurationDays }
            : {}),
          ...(cup.roundDateModel === "recurrent"
            ? { roundOpeningWeekdays: [...cup.roundOpeningWeekdays] }
            : {}),
          autoOpenNextRound:
            cup.roundDateModel === "fixed" ||
            cup.roundDateModel === "recurrent"
              ? cup.autoOpenNextRound
              : false,
        },
      })),
    },
    finances: {
      budgetMode: snapshot.step3.budgetMode,
      singleBudget: snapshot.step3.singleBudget,
      divisionBudgets: { ...snapshot.step3.divisionBudgets },
      clubBudgets: { ...snapshot.step3.clubBudgets },
      currencyPreset: snapshot.step3.currencyPreset,
      currencySymbol: snapshot.step3.currencySymbol.trim() || "€",
      rawConfig: snapshot.step3,
    },
    operations: {
      rawConfig: snapshot.step4,
    },
    draft: {
      engineVersion: manifest.draft.engineVersion,
      draftMode: snapshot.step5.draftMode,
      executionTiming: snapshot.step5.executionTiming,
      seed: snapshot.step5.seed,
      isDrawLocked: manifest.draft.isDrawLocked,
      rosterSnapshot: manifest.draft.rosterSnapshot
        ? {
            clubs: manifest.draft.rosterSnapshot.clubs.map((club) => ({
              clubId: club.clubId,
              playerIds: [...club.playerIds],
            })),
          }
        : null,
      rawConfig: snapshot.step5,
    },
    manifestFingerprint: manifest.fingerprint,
    manifestSnapshot: manifest,
  };
}

function mapBackendAuditAction(
  action: string,
): ClubBindingAuditEntry["action"] {
  switch (action) {
    case "CLUB_SELF_PICKED":
      return "self_pick_claimed";
    case "CLUB_INVITE_CLAIMED":
      return "club_invite_claimed";
    case "CLUB_DRAW_LOCKED":
      return "club_draw_locked";
    case "CLUB_RELEASED":
      return "club_released";
    default:
      return "admin_assigned";
  }
}

export function mapDashboardApiToScenarioAndMetadata(
  dashboard: FederationDashboardApiResponse,
  currentUser: { id: string; name: string; username: string },
): {
  scenario: FederationOnboardingScenario;
  metadata: FederationCatalogMetadata;
  auditLog: ClubBindingAuditEntry[];
} {
  const scenario: FederationOnboardingScenario = {
    federationId: dashboard.federation.id,
    federationName: dashboard.federation.name,
    slug: dashboard.federation.slug,
    logo: dashboard.federation.logo,
    coverImage: dashboard.federation.coverImage,
    formatLabel: dashboard.federation.formatLabel,
    seasonLabel: dashboard.season?.name ?? "Temporada 01",
    patchLabel: dashboard.season?.patchLabel ?? "PES 6 Vanilla",
    organizerName: dashboard.federation.organizerName,
    admissionStatus: dashboard.federation.status,
    isMidSeason: dashboard.season?.status === "active",
    isPreDrawnRoster: !(dashboard.season?.isLiveDraftPending ?? false),
    isLiveDraftPending: dashboard.season?.isLiveDraftPending ?? false,
    currencySymbol: dashboard.season?.currencySymbol ?? "€",
    policy: dashboard.federation.policy,
    divisions: dashboard.divisions,
    clubs: dashboard.clubs,
    drawSeed: dashboard.season?.draftSeed ?? "LEGACY-2026",
    drawParticipants: [],
    preferenceRequests: [],
    waitlist: [],
    auditLog: [],
    currentUser: {
      id: currentUser.id,
      name: currentUser.name,
      username: currentUser.username,
    },
    initialMemberClubId: dashboard.membership.clubId,
    initialBindingOrigin: dashboard.membership.bindingOrigin,
    initialUserRole: dashboard.membership.role,
    initialEnteredWithoutClub: dashboard.membership.status === "unassigned",
  };

  const metadata: FederationCatalogMetadata = {
    description: dashboard.federation.description,
    established: dashboard.federation.established,
    verified: dashboard.federation.verified,
    connectionType: dashboard.federation.connectionType,
    economyModel: dashboard.federation.economyModel,
    scheduleCadence: dashboard.federation.scheduleCadence,
    competitions: [
      ...dashboard.divisions.map((div) => ({
        name: div.name,
        type: "league" as const,
        clubsCount: div.clubsCount,
      })),
      ...dashboard.cups.map((cup) => ({
        name: cup.name,
        type: "cup" as const,
        clubsCount: cup.clubsCount,
      })),
    ],
    rules: [],
  };

  const auditLog: ClubBindingAuditEntry[] = dashboard.recentAuditLogs.map(
    (entry) => ({
      id: entry.id,
      timestampIso: entry.timestampIso,
      actorName: entry.actorName,
      action: mapBackendAuditAction(entry.action),
      summary: entry.summary,
    }),
  );

  return { scenario, metadata, auditLog };
}

// =============================================================================
// Onda 1 (Fase 2): Erros por `code`, Convites & Onboarding Real
// =============================================================================

export interface ExtractedApiError {
  statusCode: number | null;
  code: string | null;
  message: string;
}

const KNOWN_ONBOARDING_ERROR_MESSAGES: Readonly<Record<string, string>> = {
  FEDERATION_NOT_FOUND: "Federação não encontrada ou sem permissão de acesso.",
  INSUFFICIENT_FEDERATION_ROLE:
    "Você não possui permissão administrativa para executar esta ação.",
  NO_ACTIVE_SEASON:
    "Esta federação não possui temporada ativa configurada no momento.",
  INVITE_NOT_FOUND:
    "Código de convite não localizado. Verifique se o link está correto.",
  INVITE_REVOKED:
    "Este convite foi revogado e não aceita novos resgates.",
  INVITE_EXPIRED:
    "O prazo de validade deste convite expirou.",
  INVITE_EXHAUSTED:
    "Este convite atingiu o limite máximo de utilizações.",
  ALREADY_REDEEMED_BY_MEMBER:
    "Você já resgatou este convite anteriormente.",
  INVITE_VERSION_CONFLICT:
    "O convite foi alterado simultaneamente por outra ação. Atualizamos a lista para você.",
  FEDERATION_INVITE_CONFLICT:
    "Já existe um convite ativo conflitante para este clube ou código.",
  CLUB_REQUIRED: "Selecione um clube vago para vincular a este convite.",
  CLUB_NOT_FOUND: "O clube selecionado não foi encontrado nesta federação.",
  CLUB_ALREADY_OCCUPIED:
    "Este clube já possui técnico vinculado nesta temporada.",
  CLUB_ALREADY_HAS_ACTIVE_INVITE:
    "Este clube já possui um convite direto ativo. Revogue ou rotacione o existente.",
  INVALID_STAFF_ROLE:
    "Convites de Staff devem atribuir o papel de Comissário ou Administrador.",
  INVALID_MAX_USES: "Informe um limite de usos válido para o convite.",
  INVALID_EXPIRY_HOURS: "Informe um prazo de expiração válido em horas.",
  CLUB_ALREADY_CLAIMED:
    "Este clube acabou de ser assumido por outro técnico. Escolha outra vaga livre.",
  CLUB_VERSION_CONFLICT:
    "O estado deste clube mudou neste instante. Recarregamos as vagas disponíveis.",
  VERSION_CONFLICT:
    "O estado deste clube mudou neste instante. Recarregamos as vagas disponíveis.",
  FEDERATION_PRIVATE:
    "Esta federação é privada e aceita entrada somente por convite.",
  CLUB_DRAW_SESSION_NOT_FOUND:
    "Sessão de sorteio de clubes não encontrada para esta temporada.",
  ALREADY_HAS_CLUB:
    "Você já comanda um clube nesta federação. Para trocar ou sair, envie uma solicitação à comissão.",
  MEMBER_HAS_NO_CLUB:
    "Você não possui um clube vinculado no momento.",
  MEMBER_NOT_FOUND:
    "Membro não localizado nesta federação.",
  MODE_NOT_SELF_PICK:
    "Esta federação não permite escolha livre direta de clubes.",
  MODE_NOT_ADMIN_ASSIGN:
    "Esta federação não utiliza envio de lista de preferências.",
  MODE_NOT_CLUB_DRAW:
    "Esta federação não está configurada para Sorteio de Clubes.",
  FEDERATION_REQUIRES_APPROVAL:
    "Esta federação exige aprovação prévia da comissão. Envie um pedido de entrada.",
  FEDERATION_IS_PUBLIC:
    "Esta federação é aberta — entre diretamente sem precisar aguardar aprovação.",
  ALREADY_FEDERATION_MEMBER:
    "Você já é membro desta federação.",
  JOIN_REQUEST_ALREADY_PENDING:
    "Você já possui um pedido de entrada pendente para esta federação.",
  JOIN_REQUEST_NOT_FOUND:
    "Pedido de entrada não encontrado.",
  PREFERENCE_REQUEST_ALREADY_PENDING:
    "Você já possui uma solicitação de preferências pendente nesta temporada.",
  PREFERENCE_REQUEST_NOT_FOUND:
    "Solicitação de preferências não encontrada.",
  CLUB_CHANGE_REQUEST_ALREADY_PENDING:
    "Você já possui uma solicitação de troca ou liberação de clube pendente.",
  CLUB_CHANGE_REQUEST_NOT_FOUND:
    "Solicitação de troca ou liberação não encontrada.",
  SAME_CLUB_CHANGE_REQUEST:
    "Selecione um clube diferente do seu clube atual para solicitar a troca.",
  CLUB_DRAW_ALREADY_LOCKED:
    "O sorteio oficial de clubes desta temporada já foi executado e travado.",
  CLUB_DRAW_NO_PARTICIPANTS:
    "Confirme pelo menos 1 técnico elegível sem clube no lobby antes de sortear.",
  CLUB_DRAW_NO_VACANT_CLUBS:
    "Não há clubes vagos disponíveis para sortear nesta temporada.",
  CLUB_DRAW_FINGERPRINT_MISMATCH:
    "Os check-ins ou clubes vagos mudaram desde a prévia exibida. Revise a lista e confirme novamente.",
  WAITLIST_DISABLED:
    "A fila de espera não está habilitada nesta federação.",
  WAITLIST_REQUIRES_FULL_FEDERATION:
    "Ainda há clubes vagos disponíveis; a fila de espera só é usada com a federação lotada.",
  ENTER_WITHOUT_CLUB_NOT_ALLOWED:
    "A política desta federação exige vínculo a um clube.",
  JOIN_REQUEST_NOT_PENDING:
    "Este pedido de entrada já foi analisado anteriormente.",
  PREFERENCE_REQUEST_NOT_PENDING:
    "Esta solicitação de preferências já foi encerrada anteriormente.",
  CLUB_CHANGE_REQUEST_NOT_PENDING:
    "Esta solicitação de troca ou liberação já foi analisada anteriormente.",
  INVALID_CLUB_DRAW_SEED:
    "A seed informada para o sorteio é inválida. Use até 40 caracteres.",
  INVALID_FEDERATION_INVITE:
    "Os dados informados para o convite são inválidos. Verifique os campos.",
  INVITE_ALREADY_REVOKED: "Este convite já foi revogado anteriormente.",
  VALIDATION_ERROR:
    "Os dados enviados são inválidos. Revise os campos e tente novamente.",
  UNAUTHENTICATED:
    "Sua sessão expirou ou você não está autenticado. Faça login novamente.",
};

export function mapOnboardingApiErrorMessage(
  code: string | null,
  fallback = "Não foi possível concluir a operação. Tente novamente.",
): string {
  if (code && KNOWN_ONBOARDING_ERROR_MESSAGES[code]) {
    return KNOWN_ONBOARDING_ERROR_MESSAGES[code];
  }
  return fallback;
}

export function extractOnboardingApiError(
  error: unknown,
  fallback = "Não foi possível concluir a operação. Tente novamente.",
): ExtractedApiError {
  if (axios.isAxiosError(error)) {
    const statusCode = error.response?.status ?? null;
    const payload = error.response?.data as
      | { code?: unknown; message?: unknown }
      | undefined;
    const code = typeof payload?.code === "string" ? payload.code : null;
    return {
      statusCode,
      code,
      message: mapOnboardingApiErrorMessage(code, fallback),
    };
  }
  return {
    statusCode: null,
    code: null,
    message: fallback,
  };
}

export interface ListFederationInvitesApiResponse {
  federation: {
    id: string;
    name: string;
    slug: string;
    logo?: string;
    patchLabel: string;
    seasonLabel: string;
    policy: ClubAssignmentPolicy;
  };
  clubs: OnboardingClub[];
  invites: Array<
    FederationInvite & { effectiveStatus: FederationInviteStatus }
  >;
  auditLog: InviteAuditEntry[];
  nowIso: string;
}

export interface PreviewInviteApiResponse {
  invite: {
    id: string;
    code: string;
    kind: FederationInviteKind;
    label: string;
    targetRole: FederationInviteRole;
    targetClubId: string | null;
    targetClubName: string | null;
    maxUses: number | null;
    usedCount: number;
    effectiveStatus: FederationInviteStatus;
    expiresAtIso: string | null;
    revokedAtIso: string | null;
    revokedBy: string | null;
    createdAtIso: string;
    createdBy: string;
    version: number;
  };
  federation: {
    id: string;
    name: string;
    slug: string;
    logo?: string;
    patchLabel: string;
    seasonLabel: string;
    organizerName: string;
    policy: ClubAssignmentPolicy;
    totalClubs: number;
    occupiedClubs: number;
    vacantClubs: number;
  };
  targetClub: {
    id: string;
    name: string;
    abbreviation: string;
    logoUrl: string;
    divisionId: string;
    divisionName: string;
    divisionLevel: number;
    budget: number;
    currencySymbol: string;
    averageOvr: number | null;
    squadCount: number;
    isOccupied: boolean;
  } | null;
  viewer: {
    isMember: boolean;
    memberRole: UserFederationRole | null;
    currentClubId: string | null;
    alreadyRedeemed: boolean;
  };
  nowIso: string;
}

export interface RedeemInviteApiResponse {
  federationId: string;
  federationName: string;
  inviteId: string;
  inviteCode: string;
  memberId: string;
  redirectTarget: "onboarding" | "club_bound" | "staff_panel";
  assignedRole: UserFederationRole;
  assignedClub: {
    id: string;
    name: string;
    abbreviation: string;
    divisionName: string;
    budget: number;
    currencySymbol: string;
  } | null;
}

export interface OnboardingClubChangeRequestItem {
  id: string;
  memberId: string;
  memberName: string;
  memberUsername: string;
  currentClubId: string;
  currentClubName: string;
  requestedClubId: string | null;
  requestedClubName: string | null;
  reason: string;
  status: "pending" | "approved" | "rejected" | "cancelled";
  submittedAtIso: string;
  reviewedAtIso: string | null;
  reviewedBy: string | null;
}

export interface OnboardingJoinRequestItem {
  id: string;
  userId: string;
  userName: string;
  username: string;
  message: string | null;
  status: "pending" | "approved" | "rejected" | "cancelled";
  reviewedBy: string | null;
  reviewedAtIso: string | null;
  createdAtIso: string;
}

export interface FederationOnboardingApiResponse {
  accessState: "member" | "not_joined" | "join_request_pending";
  federation: {
    id: string;
    name: string;
    slug: string;
    logo?: string;
    coverImage?: string;
    formatLabel: string;
    patchLabel: string;
    organizerName: string;
    visibility: "public" | "request" | "private";
    status: "open" | "request" | "closed";
    currencySymbol: string;
    policy: ClubAssignmentPolicy;
  };
  season: {
    id: string;
    name: string;
    status: string;
    isMidSeason: boolean;
    isPreDrawnRoster: boolean;
    isLiveDraftPending: boolean;
  } | null;
  membership: {
    memberId: string;
    role: UserFederationRole;
    status: UserFederationMembership["status"];
    clubId: string | null;
    bindingOrigin: UserFederationMembership["bindingOrigin"];
    waitlistPosition: number | null;
  } | null;
  pendingJoinRequest: OnboardingJoinRequestItem | null;
  divisions: OnboardingDivision[];
  clubs: OnboardingClub[];
  preferenceRequests: ClubPreferenceRequest[];
  clubChangeRequests: OnboardingClubChangeRequestItem[];
  joinRequests: OnboardingJoinRequestItem[];
  drawSession: {
    id: string | null;
    seed: string;
    fingerprint: string | null;
    respectDivisions: boolean;
    status: "lobby" | "locked" | "cancelled";
    pairs: ClubDrawPair[];
    executedAtIso: string | null;
    participants: ClubDrawParticipant[];
  } | null;
  waitlist: WaitlistEntry[];
  auditLog: ClubBindingAuditEntry[];
  nowIso: string;
}

export async function listFederationInvitesClient(
  federationId: string,
): Promise<ListFederationInvitesApiResponse> {
  const { data } = await api.get<ListFederationInvitesApiResponse>(
    `/federations/${encodeURIComponent(federationId)}/invites`,
  );
  return data;
}

export async function createFederationInviteClient(
  federationId: string,
  input: CreateInviteInput,
): Promise<{ invite: FederationInvite }> {
  const { data } = await api.post<{ invite: FederationInvite }>(
    `/federations/${encodeURIComponent(federationId)}/invites`,
    {
      kind: input.kind,
      label: input.label,
      ...(input.kind === "staff" ? { targetRole: input.targetRole } : {}),
      ...(input.kind === "club_locked" && input.targetClubId
        ? { targetClubId: input.targetClubId }
        : {}),
      ...(input.kind !== "club_locked" && input.maxUses !== null
        ? { maxUses: input.maxUses }
        : {}),
      ...(input.expiresInHours !== null
        ? { expiresInHours: input.expiresInHours }
        : {}),
    },
  );
  return data;
}

export async function revokeFederationInviteClient(
  federationId: string,
  inviteId: string,
  expectedVersion?: number,
): Promise<{ inviteId: string; code: string; revokedAtIso: string; version: number }> {
  const { data } = await api.post(
    `/federations/${encodeURIComponent(federationId)}/invites/${encodeURIComponent(inviteId)}/revoke`,
    expectedVersion !== undefined ? { expectedVersion } : {},
  );
  return data;
}

export async function rotateFederationInviteClient(
  federationId: string,
  inviteId: string,
  expectedVersion?: number,
): Promise<{ revokedInviteId: string; invite: FederationInvite }> {
  const { data } = await api.post(
    `/federations/${encodeURIComponent(federationId)}/invites/${encodeURIComponent(inviteId)}/rotate`,
    expectedVersion !== undefined ? { expectedVersion } : {},
  );
  return data;
}

export async function previewInviteClient(
  code: string,
): Promise<PreviewInviteApiResponse> {
  const { data } = await api.get<PreviewInviteApiResponse>(
    `/invites/${encodeURIComponent(code)}`,
  );
  return data;
}

export async function redeemInviteClient(
  code: string,
): Promise<RedeemInviteApiResponse> {
  const { data } = await api.post<RedeemInviteApiResponse>(
    `/invites/${encodeURIComponent(code)}/redeem`,
    {},
  );
  return data;
}

export async function getFederationOnboardingClient(
  federationId: string,
): Promise<FederationOnboardingApiResponse> {
  const { data } = await api.get<FederationOnboardingApiResponse>(
    `/federations/${encodeURIComponent(federationId)}/onboarding`,
  );
  return data;
}

export async function joinFederationClient(
  federationId: string,
): Promise<{ memberId: string; role: UserFederationRole; status: string; alreadyMember: boolean }> {
  const { data } = await api.post(
    `/federations/${encodeURIComponent(federationId)}/join`,
    {},
  );
  return data;
}

export async function submitJoinRequestClient(
  federationId: string,
  message?: string,
): Promise<{ joinRequest: OnboardingJoinRequestItem }> {
  const { data } = await api.post(
    `/federations/${encodeURIComponent(federationId)}/join-requests`,
    message?.trim() ? { message: message.trim() } : {},
  );
  return data;
}

export async function cancelMyJoinRequestClient(
  federationId: string,
): Promise<{ cancelledRequestId: string }> {
  const { data } = await api.delete(
    `/federations/${encodeURIComponent(federationId)}/join-requests/me`,
  );
  return data;
}

export async function reviewJoinRequestClient(
  federationId: string,
  requestId: string,
  decision: "approve" | "reject",
): Promise<{ requestId: string; status: string; createdMemberId: string | null }> {
  const { data } = await api.post(
    `/federations/${encodeURIComponent(federationId)}/join-requests/${encodeURIComponent(requestId)}/review`,
    { decision },
  );
  return data;
}

export async function claimClubClient(
  federationId: string,
  clubId: string,
  expectedVersion?: number,
): Promise<{ clubId: string; memberId: string; version: number }> {
  const { data } = await api.post(
    `/federations/${encodeURIComponent(federationId)}/clubs/${encodeURIComponent(clubId)}/claim`,
    expectedVersion !== undefined ? { expectedVersion } : {},
  );
  return data;
}

export async function enterWithoutClubClient(
  federationId: string,
): Promise<{ memberId: string; status: string }> {
  const { data } = await api.post(
    `/federations/${encodeURIComponent(federationId)}/enter-without-club`,
    {},
  );
  return data;
}

export async function submitClubPreferenceClient(
  federationId: string,
  payload: {
    preferredClubIds: string[];
    anyAvailableClub: boolean;
    note?: string;
  },
): Promise<{ requestId: string; status: string }> {
  const { data } = await api.post(
    `/federations/${encodeURIComponent(federationId)}/club-preferences`,
    {
      preferredClubIds: payload.preferredClubIds,
      anyAvailableClub: payload.anyAvailableClub,
      ...(payload.note?.trim() ? { note: payload.note.trim() } : {}),
    },
  );
  return data;
}

export async function cancelMyClubPreferenceClient(
  federationId: string,
): Promise<{ cancelledRequestId: string }> {
  const { data } = await api.delete(
    `/federations/${encodeURIComponent(federationId)}/club-preferences/me`,
  );
  return data;
}

export async function reviewClubPreferenceClient(
  federationId: string,
  requestId: string,
  payload: { decision: "approve" | "reject"; clubId?: string },
): Promise<{ requestId: string; status: string; assignedClubId: string | null }> {
  const { data } = await api.post(
    `/federations/${encodeURIComponent(federationId)}/club-preferences/${encodeURIComponent(requestId)}/review`,
    payload,
  );
  return data;
}

export async function assignClubToMemberClient(
  federationId: string,
  memberId: string,
  clubId: string,
): Promise<{ clubId: string; memberId: string; version: number }> {
  const { data } = await api.post(
    `/federations/${encodeURIComponent(federationId)}/members/${encodeURIComponent(memberId)}/assign-club`,
    { clubId },
  );
  return data;
}

export async function toggleClubDrawCheckinClient(
  federationId: string,
): Promise<{ sessionId: string; checkedIn: boolean }> {
  const { data } = await api.post(
    `/federations/${encodeURIComponent(federationId)}/club-draw/check-in`,
    {},
  );
  return data;
}

export async function updateClubDrawSeedClient(
  federationId: string,
  payload: { seed?: string; reroll?: boolean },
): Promise<{ sessionId: string; seed: string }> {
  const { data } = await api.patch(
    `/federations/${encodeURIComponent(federationId)}/club-draw/seed`,
    payload,
  );
  return data;
}

export async function lockClubDrawClient(
  federationId: string,
  expectedFingerprint?: string,
): Promise<{ sessionId: string; seed: string; fingerprint: string; pairs: ClubDrawPair[] }> {
  const { data } = await api.post(
    `/federations/${encodeURIComponent(federationId)}/club-draw/lock`,
    expectedFingerprint ? { expectedFingerprint } : {},
  );
  return data;
}

export async function joinWaitlistClient(
  federationId: string,
): Promise<{ position: number }> {
  const { data } = await api.post(
    `/federations/${encodeURIComponent(federationId)}/waitlist`,
    {},
  );
  return data;
}

export async function leaveWaitlistClient(
  federationId: string,
): Promise<{ removed: boolean }> {
  const { data } = await api.delete(
    `/federations/${encodeURIComponent(federationId)}/waitlist`,
  );
  return data;
}

export async function submitClubChangeRequestClient(
  federationId: string,
  payload: { requestedClubId?: string | null; reason?: string },
): Promise<{ requestId: string; status: string }> {
  const { data } = await api.post(
    `/federations/${encodeURIComponent(federationId)}/club-change-requests`,
    {
      ...(payload.requestedClubId ? { requestedClubId: payload.requestedClubId } : {}),
      ...(payload.reason?.trim() ? { reason: payload.reason.trim() } : {}),
    },
  );
  return data;
}

export async function cancelMyClubChangeRequestClient(
  federationId: string,
): Promise<{ cancelledRequestId: string }> {
  const { data } = await api.delete(
    `/federations/${encodeURIComponent(federationId)}/club-change-requests/me`,
  );
  return data;
}

export async function reviewClubChangeRequestClient(
  federationId: string,
  requestId: string,
  decision: "approve" | "reject",
): Promise<{ requestId: string; status: string; newClubId: string | null }> {
  const { data } = await api.post(
    `/federations/${encodeURIComponent(federationId)}/club-change-requests/${encodeURIComponent(requestId)}/review`,
    { decision },
  );
  return data;
}

export async function unassignMemberClubClient(
  federationId: string,
  memberId: string,
): Promise<{ memberId: string; releasedClubId: string }> {
  const { data } = await api.post(
    `/federations/${encodeURIComponent(federationId)}/members/${encodeURIComponent(memberId)}/unassign-club`,
    {},
  );
  return data;
}

export function mapOnboardingApiToScenario(
  response: FederationOnboardingApiResponse,
  currentUser: { id: string; name: string; username: string },
): FederationOnboardingScenario {
  return {
    federationId: response.federation.id,
    federationName: response.federation.name,
    slug: response.federation.slug,
    logo: response.federation.logo,
    coverImage: response.federation.coverImage,
    formatLabel: response.federation.formatLabel,
    seasonLabel: response.season?.name ?? "Temporada 01",
    patchLabel: response.federation.patchLabel,
    organizerName: response.federation.organizerName,
    admissionStatus: response.federation.status,
    isMidSeason: response.season?.isMidSeason ?? false,
    isPreDrawnRoster: response.season?.isPreDrawnRoster ?? true,
    isLiveDraftPending: response.season?.isLiveDraftPending ?? false,
    currencySymbol: response.federation.currencySymbol,
    policy: response.federation.policy,
    divisions: response.divisions,
    clubs: response.clubs,
    drawSeed: response.drawSession?.seed ?? "CLUBS-2026-01",
    drawParticipants: response.drawSession?.participants ?? [],
    preferenceRequests: response.preferenceRequests,
    waitlist: response.waitlist,
    auditLog: response.auditLog,
    currentUser: {
      // Usa memberId quando membro para alinhamento canônico com club.managerId, drawParticipants e waitlist
      id: response.membership?.memberId ?? currentUser.id,
      name: currentUser.name,
      username: currentUser.username,
    },
    initialMemberClubId: response.membership?.clubId ?? null,
    initialBindingOrigin: response.membership?.bindingOrigin ?? null,
    initialUserRole: response.membership?.role ?? "member",
    initialEnteredWithoutClub:
      response.membership !== null &&
      response.membership.clubId === null &&
      response.membership.status === "staff",
  };
}
