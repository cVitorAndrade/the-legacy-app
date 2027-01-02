import axios from "axios";
import {
  DEFAULT_PUBLIC_FEDERATIONS_PAGE_SIZE,
  MAX_PATCH_LABEL_LENGTH,
  calculateCupTotalCycles,
  calculateLeagueTotalCycles,
  evaluateCupMissingOrigins,
  isSingleCycleCompetition,
  type FederationCatalogSortOption,
  type FederationCatalogStatusFilter,
  type SeasonOperationsPublicSummary,
} from "@repo/contracts";
import { api } from "./api";
import { mapDashboardCupToOnboardingCup } from "./competitions";
import type { PublicFederationsCatalogApiResponse } from "../types/federation-catalog";
import type {
  DashboardClubFinanceState,
  DashboardCupSummary,
  DashboardDivisionSummary,
  FederationCatalogMetadata,
  FederationOnboardingScenario,
} from "../types/federation-dashboard";
import {
  normalizeClubAssignmentPolicyForContext,
  type ClubAssignmentPolicy,
  type ClubBindingAuditEntry,
  type ClubDrawMode,
  type ClubDrawPair,
  type ClubDrawParticipant,
  type ClubDrawPotValidationResult,
  type ClubPreferenceRequest,
  type LockedClubDrawRound,
  type OnboardingClub,
  type OnboardingDivision,
  type OnboardingUnassignedMember,
  type WaitlistEntry,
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
  UserFederationClubSummary,
  UserFederationMembership,
  UserFederationRole,
  UserPendingJoinRequest,
} from "../app/app/federations/_shared/user-memberships";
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
import {
  DEFAULT_AUCTION_ANTI_SNIPING_EXTENSION_SEC,
  DEFAULT_AUCTION_ANTI_SNIPING_WINDOW_SEC,
  DEFAULT_AUCTION_LOT_TIMER_SECONDS,
  DEFAULT_FIXED_OPENING_BID,
  DEFAULT_MIN_BID_INCREMENT,
  DEFAULT_OPENING_BID_OVR_PERCENT,
  DRAFT_CONFIG_VERSION,
  type DraftConfig,
} from "../app/app/federations/new/draft/_components/draft-types";
import { resolveEffectiveOpeningBidMode } from "../app/app/federations/new/draft/_components/draft-validation";

export interface FederationDashboardApiResponse {
  federation: {
    id: string;
    name: string;
    slug: string;
    description: string | null;
    logo?: string;
    coverImage?: string;
    timezone: string;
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
    isPreDrawnRoster: boolean;
    isLiveDraftPending: boolean;
    marketStatus: FederationMarketWindowStatus;
    operationsSummary?: SeasonOperationsPublicSummary;
  } | null;
  membership: {
    memberId: string;
    role: UserFederationRole;
    status: UserFederationMembership["status"];
    clubId: string | null;
    bindingOrigin: UserFederationMembership["bindingOrigin"];
    waitlistPosition: number | null;
    adminPendingActionsCount: number;
  };
  viewerClubFinance: DashboardClubFinanceState | null;
  divisions: DashboardDivisionSummary[];
  cups: DashboardCupSummary[];
  clubs: UserFederationClubSummary[];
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

export interface MyFederationsApiResponse {
  memberships: UserFederationMembership[];
  pendingJoinRequests: UserPendingJoinRequest[];
}

export interface PublicFederationsQueryParams {
  search?: string;
  status?: FederationCatalogStatusFilter;
  patch?: string;
  format?: string;
  onlyWithSlots?: boolean;
  onlyVerified?: boolean;
  sortBy?: FederationCatalogSortOption;
  page?: number;
  limit?: number;
}

export type FetchPublicFederationsServerResult =
  | {
      ok: true;
      data: PublicFederationsCatalogApiResponse;
    }
  | {
      ok: false;
      errorCode: string | null;
      errorMessage: string;
    };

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
    connectionType?: string | null;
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
      missingOriginContingency?: MissingOriginContingency;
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
  finances: FinancesConfig;
  operations: OperationsConfig;
  draft: {
    engineVersion: string;
    configVersion: number;
    draftMode: ReviewHydratedSnapshot["step5"]["draftMode"];
    executionTiming: ReviewHydratedSnapshot["step5"]["executionTiming"];
    seed: string;
    isDrawLocked: boolean;
    allowPostDeployReroll: boolean;
    maxPostDeployRerolls: number;
    balanceOvrEnabled: boolean;
    maxOvrSpreadTenths: number;
    clubOrderMode: DraftConfig["clubOrderMode"];
    divisionPriority: DraftConfig["divisionPriority"];
    manualClubOrder: string[];
    surplusPolicy: DraftConfig["surplusPolicy"];
    pickTimerSeconds: number;
    timeoutPolicy: DraftConfig["timeoutPolicy"];
    openingBidMode?: DraftConfig["openingBidMode"];
    fixedOpeningBid?: number;
    openingBidOvrPercent?: number;
    minBidIncrement?: number;
    auctionLotTimerSeconds?: number;
    auctionAntiSnipingWindowSec?: number;
    auctionAntiSnipingExtensionSec?: number;
    rosterSnapshot: {
      clubs: Array<{
        clubId: string;
        playerIds: string[];
      }>;
    } | null;
  };
  manifestFingerprint?: string;
  manifestSnapshot?: FederationDeployManifest;
}

export interface FederationBySlugApiResponse {
  federationId: string;
  slug: string;
  name: string;
  visibility: "public" | "request" | "private";
  status: "open" | "request" | "closed";
  isMember: boolean;
  targetPath: string;
}

function getServerApiBaseUrl(): string {
  return (process.env.NEXT_PUBLIC_API_URL || "http://localhost:3333").replace(
    /\/+$/,
    "",
  );
}

function buildPublicFederationsQueryString(
  params?: PublicFederationsQueryParams,
): string {
  if (!params) return "";
  const searchParams = new URLSearchParams();
  if (params.search?.trim()) {
    searchParams.set("search", params.search.trim());
  }
  if (params.status && params.status !== "all") {
    searchParams.set("status", params.status);
  }
  if (params.patch && params.patch !== "all") {
    searchParams.set("patch", params.patch);
  }
  if (params.format && params.format !== "all") {
    searchParams.set("format", params.format);
  }
  if (params.onlyWithSlots) {
    searchParams.set("onlyWithSlots", "true");
  }
  if (params.onlyVerified) {
    searchParams.set("onlyVerified", "true");
  }
  if (params.sortBy && params.sortBy !== "featured") {
    searchParams.set("sortBy", params.sortBy);
  }
  if (params.page && params.page > 1) {
    searchParams.set("page", String(params.page));
  }
  if (params.limit && params.limit > 0) {
    searchParams.set("limit", String(params.limit));
  }
  const qs = searchParams.toString();
  return qs ? `?${qs}` : "";
}

function normalizePublicCatalogResponse(
  raw: Partial<PublicFederationsCatalogApiResponse> | null | undefined,
  requestedLimit = DEFAULT_PUBLIC_FEDERATIONS_PAGE_SIZE,
): PublicFederationsCatalogApiResponse {
  const federations = Array.isArray(raw?.federations) ? raw.federations : [];
  const totalItems =
    typeof raw?.pagination?.totalItems === "number"
      ? raw.pagination.totalItems
      : federations.length;
  const limit =
    typeof raw?.pagination?.limit === "number"
      ? raw.pagination.limit
      : requestedLimit;
  const page =
    typeof raw?.pagination?.page === "number" ? raw.pagination.page : 1;
  const totalPages =
    typeof raw?.pagination?.totalPages === "number"
      ? raw.pagination.totalPages
      : Math.max(1, Math.ceil(totalItems / Math.max(1, limit)));

  return {
    federations,
    pagination: {
      page,
      limit,
      totalItems,
      totalPages,
      startItem:
        typeof raw?.pagination?.startItem === "number"
          ? raw.pagination.startItem
          : totalItems === 0
            ? 0
            : (page - 1) * limit + 1,
      endItem:
        typeof raw?.pagination?.endItem === "number"
          ? raw.pagination.endItem
          : totalItems === 0
            ? 0
            : (page - 1) * limit + federations.length,
      hasPreviousPage:
        typeof raw?.pagination?.hasPreviousPage === "boolean"
          ? raw.pagination.hasPreviousPage
          : page > 1,
      hasNextPage:
        typeof raw?.pagination?.hasNextPage === "boolean"
          ? raw.pagination.hasNextPage
          : page < totalPages,
    },
    totalCatalogCount:
      typeof raw?.totalCatalogCount === "number"
        ? raw.totalCatalogCount
        : totalItems,
    filterOptions: {
      formats: Array.isArray(raw?.filterOptions?.formats)
        ? raw.filterOptions.formats
        : [],
      patches: Array.isArray(raw?.filterOptions?.patches)
        ? raw.filterOptions.patches
        : [],
    },
  };
}

// Regra: A02-08, A02-10, estados-de-interface — nunca silencia falhas HTTP/rede como estado vazio
export async function fetchPublicFederationsServer(
  params?: PublicFederationsQueryParams,
): Promise<FetchPublicFederationsServerResult> {
  const queryString = buildPublicFederationsQueryString(params);
  try {
    const response = await fetch(
      `${getServerApiBaseUrl()}/federations${queryString}`,
      {
        cache: "no-store",
        signal: AbortSignal.timeout(8_000),
      },
    );
    if (!response.ok) {
      let errorCode: string | null = null;
      try {
        const body = (await response.json()) as { code?: unknown };
        if (typeof body?.code === "string") {
          errorCode = body.code;
        }
      } catch {
        // corpo não JSON
      }
      return {
        ok: false,
        errorCode,
        errorMessage:
          errorCode === "TOO_MANY_REQUESTS"
            ? "Muitas consultas em sequência ao catálogo. Aguarde alguns segundos e tente novamente."
            : "Não foi possível carregar o catálogo de federações no servidor. Tente novamente.",
      };
    }

    const raw = (await response.json()) as Partial<PublicFederationsCatalogApiResponse>;
    return {
      ok: true,
      data: normalizePublicCatalogResponse(raw, params?.limit),
    };
  } catch {
    return {
      ok: false,
      errorCode: "NETWORK_ERROR",
      errorMessage:
        "Não foi possível conectar ao servidor para carregar o catálogo de federações. Verifique sua conexão e tente novamente.",
    };
  }
}

export async function getPublicFederationsClient(
  params?: PublicFederationsQueryParams,
): Promise<PublicFederationsCatalogApiResponse> {
  const queryString = buildPublicFederationsQueryString(params);
  const { data } = await api.get<Partial<PublicFederationsCatalogApiResponse>>(
    `/federations${queryString}`,
  );
  return normalizePublicCatalogResponse(data, params?.limit);
}

export async function getMyFederationsClient(): Promise<MyFederationsApiResponse> {
  const { data } = await api.get<{
    memberships?: UserFederationMembership[];
    pendingJoinRequests?: UserPendingJoinRequest[];
  }>("/me/federations");
  return {
    memberships: Array.isArray(data.memberships) ? data.memberships : [],
    pendingJoinRequests: Array.isArray(data.pendingJoinRequests)
      ? data.pendingJoinRequests
      : [],
  };
}

export async function getFederationDashboardClient(
  federationId: string,
): Promise<FederationDashboardApiResponse> {
  const { data } = await api.get<FederationDashboardApiResponse>(
    `/federations/${encodeURIComponent(federationId)}/dashboard`,
  );
  return data;
}

export async function resolveFederationBySlugClient(
  slug: string,
): Promise<FederationBySlugApiResponse> {
  const normalizedSlug = slug.trim().toLowerCase();
  const { data } = await api.get<FederationBySlugApiResponse>(
    `/federations/by-slug/${encodeURIComponent(normalizedSlug)}`,
  );
  return data;
}

export async function deployFederationClient(
  payload: DeployFederationApiPayload,
  options?: { idempotencyKey?: string },
): Promise<DeployedFederationReceipt> {
  const headers: Record<string, string> = {};
  if (options?.idempotencyKey?.trim()) {
    headers["Idempotency-Key"] = options.idempotencyKey.trim();
  }

  const { data } = await api.post<{ receipt: DeployedFederationReceipt }>(
    "/federations/deploy",
    payload,
    { timeout: 30_000, headers },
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

  // Regra: A04-04, T01-06 — não descarta silenciosamente pré-alocações; mantém fidelidade exata ao manifesto assinado
  const preAllocatedPlayers = snapshot.step1.preAllocatedPlayers.map((alloc) => ({
    playerId: alloc.playerId,
    allocatedClubId: alloc.allocatedClubId,
  }));

  const sortedLeagues = [...snapshot.step2.leagues].sort(
    (a, b) => a.divisionLevel - b.divisionLevel,
  );
  const totalFederationClubsCount = sortedLeagues.reduce(
    (sum, league) => sum + league.clubsCount,
    0,
  );
  const leagueClubsCountById = new Map(
    sortedLeagues.map((league) => [league.id, league.clubsCount]),
  );

  const filterStartRefIds = (ids: readonly string[]): string[] =>
    Array.from(
      new Set(
        ids
          .map((id) => id.trim())
          .filter((id) => id.length > 0 && id !== "none"),
      ),
    );

  const isPreDeployAuto =
    snapshot.step5.draftMode === "balanced_auto" &&
    snapshot.step5.executionTiming === "pre_deploy";
  const isPostDeployBalancedAuto =
    snapshot.step5.draftMode === "balanced_auto" &&
    snapshot.step5.executionTiming === "post_deploy";
  const effectiveAllowPostDeployReroll =
    isPostDeployBalancedAuto && snapshot.step5.allowPostDeployReroll;

  // Regra: A11-10 — normaliza ClubAssignmentPolicy conforme nº de divisões e modo do draft
  const normalizedClubAssignment = normalizeClubAssignmentPolicyForContext({
    policy: identity.clubAssignment,
    leaguesCount: sortedLeagues.length,
    hasPreDeployAutoRoster: isPreDeployAuto,
  });

  const openingBidMode = resolveEffectiveOpeningBidMode(snapshot.step5);
  const trimmedConnectionType = identity.connectionType.trim() || null;

  const cleanedTransferWindows =
    snapshot.step4.windowRegime === "fixed_windows"
      ? snapshot.step4.transferWindows.map((win) => ({
          id: win.id,
          name: win.name.trim(),
          openType: win.openType,
          openDateTime:
            win.openType === "date" ? win.openDateTime.trim() : "",
          openCompetitionId:
            win.openType === "competition_round"
              ? win.openCompetitionId.trim()
              : "none",
          openRound: win.openType === "competition_round" ? win.openRound : 1,
          closeType: win.closeType,
          closeDateTime:
            win.closeType === "date" ? win.closeDateTime.trim() : "",
          closeCompetitionId:
            win.closeType === "competition_round"
              ? win.closeCompetitionId.trim()
              : "none",
          closeRound:
            win.closeType === "competition_round" ? win.closeRound : 1,
        }))
      : [];

  return {
    identity: {
      name: identity.federationName.trim(),
      slug: identity.slug.trim(),
      seasonName: identity.seasonName.trim(),
      patchLabel: (identity.patchLabel.trim() || "PES 6 Vanilla").slice(
        0,
        MAX_PATCH_LABEL_LENGTH,
      ),
      description: identity.description.trim(),
      timezone: snapshot.step2.timezone,
      connectionType: trimmedConnectionType,
      visibility: identity.visibility,
      launchMode: identity.launchMode,
    },
    clubAssignment: normalizedClubAssignment,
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
      preAllocatedPlayers,
    },
    competitions: {
      leagues: sortedLeagues.map((league) => ({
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
            !isSingleCycleCompetition(
              calculateLeagueTotalCycles({
                clubsCount: league.clubsCount,
                format: league.format,
                leagueFormat: league.leagueFormat,
                knockoutQualifiers: league.knockoutQualifiers,
                knockoutLegs: league.knockoutLegs,
                knockoutFinalLegs: league.knockoutFinalLegs,
              }),
            ) &&
            (league.roundDateModel === "fixed" ||
              league.roundDateModel === "recurrent")
              ? league.autoOpenNextRound
              : false,
        },
      })),
      cups: snapshot.step2.cups.map((cup) => {
        const missingEval = evaluateCupMissingOrigins(
          cup,
          sortedLeagues,
          snapshot.step2.cups,
        );
        const isSingleCycle = isSingleCycleCompetition(
          calculateCupTotalCycles({
            cupFormat: cup.cupFormat,
            totalSlots: cup.totalSlots,
            groupsCount: cup.groupsCount,
            advancePerGroup: cup.advancePerGroup,
            groupStageMatchFormat: cup.groupStageMatchFormat,
            leagueStageQualifiers: cup.leagueStageQualifiers,
            qualificationRules: cup.qualificationRules,
            knockoutLegs: cup.knockoutLegs,
            finalLegs: cup.finalLegs,
          }),
        );

        return {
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
          // Regra: CMP-QLF-02 (7C-2) — envia missingOriginContingency apenas quando há origens pendentes na T1
          ...(missingEval.hasPendingOrigins &&
          cup.missingOriginContingency !== null
            ? { missingOriginContingency: cup.missingOriginContingency }
            : {}),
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
                  ? (leagueClubsCountById.get(trimmedSourceId) ??
                    rule.slotsCount)
                  : rule.slotsCount;

            return {
              sourceType: rule.sourceType,
              ...(hasValidCompetitionRef
                ? { sourceCompetitionId: trimmedSourceId }
                : {}),
              positionFrom:
                rule.sourceType === "league_positions" ? rule.positionFrom : 1,
              slotsCount: resolvedSlotsCount,
              entryStage:
                cup.cupFormat === "knockout" ? "initial" : rule.entryStage,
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
              !isSingleCycle &&
              (cup.roundDateModel === "fixed" ||
                cup.roundDateModel === "recurrent")
                ? cup.autoOpenNextRound
                : false,
          },
        };
      }),
    },
    finances: {
      ...snapshot.step3,
      currencySymbol: snapshot.step3.currencySymbol.trim() || "€",
      seasonRolloverMode: "accumulate",
      salaryBillingCycle: "per_closed_round",
      singleBudget:
        snapshot.step3.budgetMode === "single_value"
          ? snapshot.step3.singleBudget
          : Math.max(1, snapshot.step3.singleBudget),
      divisionBudgets:
        snapshot.step3.budgetMode === "by_division"
          ? { ...snapshot.step3.divisionBudgets }
          : {},
      clubBudgets:
        snapshot.step3.budgetMode === "by_club"
          ? { ...snapshot.step3.clubBudgets }
          : {},
      ovrSalaryTiers: snapshot.step3.salariesEnabled
        ? snapshot.step3.ovrSalaryTiers.map((tier) => ({ ...tier }))
        : [],
      ovrReferenceValueTiers: snapshot.step3.ovrReferenceValueEnabled
        ? snapshot.step3.ovrReferenceValueTiers.map((tier) => ({ ...tier }))
        : [],
      matchBonusAppliesTo: { ...snapshot.step3.matchBonusAppliesTo },
      matchBonusOverridesByCompetition: Object.fromEntries(
        Object.entries(snapshot.step3.matchBonusOverridesByCompetition).map(
          ([id, value]) => [id, { ...value }],
        ),
      ),
      positionPrizesByDivision: snapshot.step3.positionPrizesEnabled
        ? Object.fromEntries(
            Object.entries(snapshot.step3.positionPrizesByDivision).map(
              ([id, tiers]) => [id, tiers.map((tier) => ({ ...tier }))],
            ),
          )
        : {},
      cupPrizesByCup: snapshot.step3.cupPrizesEnabled
        ? Object.fromEntries(
            Object.entries(snapshot.step3.cupPrizesByCup).map(([id, value]) => {
              const isDisabled = !value.enabled;
              return [
                id,
                {
                  ...value,
                  runnerUpAmount:
                    isDisabled && value.runnerUpAmount === 0
                      ? null
                      : value.runnerUpAmount,
                  semifinalistAmount:
                    isDisabled && value.semifinalistAmount === 0
                      ? null
                      : value.semifinalistAmount,
                },
              ];
            }),
          )
        : {},
      individualPrizeOverridesByCompetition: Object.fromEntries(
        Object.entries(
          snapshot.step3.individualPrizeOverridesByCompetition,
        ).map(([id, value]) => [id, { ...value }]),
      ),
    },
    operations: {
      ...snapshot.step4,
      trainingProgressBy: "closed_round",
      transferWindows: cleanedTransferWindows,
    },
    draft: {
      engineVersion: manifest.draft.engineVersion,
      configVersion: snapshot.step5.configVersion ?? DRAFT_CONFIG_VERSION,
      draftMode: snapshot.step5.draftMode,
      executionTiming: snapshot.step5.executionTiming,
      seed: snapshot.step5.seed.trim(),
      isDrawLocked: isPreDeployAuto ? true : manifest.draft.isDrawLocked,
      allowPostDeployReroll: effectiveAllowPostDeployReroll,
      maxPostDeployRerolls: effectiveAllowPostDeployReroll
        ? snapshot.step5.maxPostDeployRerolls
        : 0,
      balanceOvrEnabled: snapshot.step5.balanceOvrEnabled,
      maxOvrSpreadTenths: snapshot.step5.maxOvrSpreadTenths,
      clubOrderMode: snapshot.step5.clubOrderMode,
      divisionPriority: snapshot.step5.divisionPriority,
      manualClubOrder: [...snapshot.step5.manualClubOrder],
      surplusPolicy: snapshot.step5.surplusPolicy,
      pickTimerSeconds: snapshot.step5.pickTimerSeconds,
      timeoutPolicy: snapshot.step5.timeoutPolicy,
      ...(snapshot.step5.draftMode === "opening_auction"
        ? {
            openingBidMode,
            ...(openingBidMode === "fixed"
              ? {
                  fixedOpeningBid:
                    snapshot.step5.fixedOpeningBid ?? DEFAULT_FIXED_OPENING_BID,
                }
              : {
                  openingBidOvrPercent:
                    snapshot.step5.openingBidOvrPercent ??
                    DEFAULT_OPENING_BID_OVR_PERCENT,
                }),
            minBidIncrement:
              snapshot.step5.minBidIncrement ?? DEFAULT_MIN_BID_INCREMENT,
            auctionLotTimerSeconds:
              snapshot.step5.auctionLotTimerSeconds ??
              DEFAULT_AUCTION_LOT_TIMER_SECONDS,
            auctionAntiSnipingWindowSec:
              snapshot.step5.auctionAntiSnipingWindowSec ??
              DEFAULT_AUCTION_ANTI_SNIPING_WINDOW_SEC,
            auctionAntiSnipingExtensionSec:
              snapshot.step5.auctionAntiSnipingExtensionSec ??
              DEFAULT_AUCTION_ANTI_SNIPING_EXTENSION_SEC,
          }
        : {}),
      rosterSnapshot:
        isPreDeployAuto && manifest.draft.rosterSnapshot
          ? {
              clubs: manifest.draft.rosterSnapshot.clubs.map((club) => ({
                clubId: club.clubId,
                playerIds: [...club.playerIds],
              })),
            }
          : null,
    },
    manifestFingerprint: manifest.fingerprint,
  };
}

const KNOWN_DEPLOY_ERROR_MESSAGES: Readonly<Record<string, string>> = {
  FEDERATION_SLUG_ALREADY_EXISTS:
    "Já existe uma federação usando este slug. Escolha outro identificador na seção de Identidade e tente novamente.",
  INVALID_DEPLOY_MANIFEST:
    "Uma ou mais regras configuradas no wizard foram rejeitadas na validação do servidor. Revise os alertas e tente novamente.",
  DEPLOY_IDEMPOTENCY_KEY_CONFLICT:
    "Detectamos um conflito de chave de publicação com dados diferentes. Tente publicar novamente para gerar uma nova tentativa segura.",
  INVALID_DEPLOY_IDEMPOTENCY_KEY:
    "A chave de segurança da publicação está inválida. Recarregue a página e tente novamente.",
  FEDERATION_INVITE_CONFLICT:
    "Não foi possível reservar um código de convite exclusivo agora. Tente publicar novamente.",
  VALIDATION_ERROR:
    "Alguns campos enviados estão fora do formato permitido pelo servidor. Revise a identidade e os passos do wizard.",
  UNAUTHENTICATED:
    "Sua sessão expirou. Faça login novamente para publicar a federação.",
  TOO_MANY_REQUESTS:
    "Muitas tentativas de publicação em sequência. Aguarde um minuto e tente novamente.",
  OPTION_FILE_SNAPSHOT_NOT_FOUND:
    "O Option File selecionado não foi encontrado ou não pertence à sua conta. Reimporte o arquivo no Passo 01.",
  MONETARY_RANGE_OVERFLOW:
    "Um ou mais valores monetários ultrapassam o limite seguro suportado. Revise os valores no Passo 03.",
};

/**
 * Mapeia erros de `POST /federations/deploy` estritamente por `code` (`A11-11`, `estados-de-interface`).
 * Nunca expõe `message` cru do backend (evita vazar paths/inglês de `VALIDATION_ERROR`).
 */
export function extractDeployApiError(error: unknown): ExtractedApiError {
  if (axios.isAxiosError(error)) {
    const statusCode = error.response?.status ?? null;
    if (error.code === "ECONNABORTED") {
      return {
        statusCode,
        code: "REQUEST_TIMEOUT",
        message:
          "A publicação demorou mais que o esperado. Clique em 'Publicar Federação' novamente — o envio usa chave idempotente segura para evitar duplicação.",
      };
    }

    const payload = error.response?.data as
      | { code?: unknown }
      | undefined;
    const rawCode =
      typeof payload?.code === "string" && payload.code.trim().length > 0
        ? payload.code.trim()
        : null;

    if (rawCode && KNOWN_DEPLOY_ERROR_MESSAGES[rawCode]) {
      return {
        statusCode,
        code: rawCode,
        message: KNOWN_DEPLOY_ERROR_MESSAGES[rawCode]!,
      };
    }

    if (statusCode === 401) {
      return {
        statusCode,
        code: rawCode ?? "UNAUTHENTICATED",
        message: KNOWN_DEPLOY_ERROR_MESSAGES.UNAUTHENTICATED!,
      };
    }
    if (statusCode === 409) {
      return {
        statusCode,
        code: rawCode ?? "CONFLICT",
        message:
          "Conflito ao publicar a federação. Revise os dados informados e tente novamente.",
      };
    }
    if (statusCode === 413) {
      return {
        statusCode,
        code: rawCode ?? "PAYLOAD_TOO_LARGE",
        message:
          "Os dados de configuração excederam o tamanho máximo aceito pelo servidor. Reduza o volume de seleções e tente novamente.",
      };
    }
    if (statusCode === 429) {
      return {
        statusCode,
        code: rawCode ?? "TOO_MANY_REQUESTS",
        message: KNOWN_DEPLOY_ERROR_MESSAGES.TOO_MANY_REQUESTS!,
      };
    }
    if (statusCode === 400) {
      return {
        statusCode,
        code: rawCode ?? "VALIDATION_ERROR",
        message: KNOWN_DEPLOY_ERROR_MESSAGES.VALIDATION_ERROR!,
      };
    }
    if (statusCode === 422) {
      return {
        statusCode,
        code: rawCode ?? "INVALID_DEPLOY_MANIFEST",
        message: KNOWN_DEPLOY_ERROR_MESSAGES.INVALID_DEPLOY_MANIFEST!,
      };
    }
    if (statusCode !== null && statusCode >= 500) {
      return {
        statusCode,
        code: rawCode ?? "INTERNAL_SERVER_ERROR",
        message:
          "O servidor encontrou uma falha interna ao provisionar a federação. Tente novamente em instantes.",
      };
    }
  }

  return {
    statusCode: null,
    code: null,
    message:
      "Não foi possível publicar a federação no servidor. Verifique sua conexão e tente novamente.",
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
  const normalizedClubs: OnboardingClub[] = dashboard.clubs.map((club) => ({
    ...club,
    divisionId: club.divisionId ?? "unassigned",
    divisionName: club.divisionName ?? "Sem divisão",
    divisionLevel: club.divisionLevel ?? 99,
  }));

  const scenario: FederationOnboardingScenario = {
    federationId: dashboard.federation.id,
    federationName: dashboard.federation.name,
    slug: dashboard.federation.slug,
    logo: dashboard.federation.logo,
    coverImage: dashboard.federation.coverImage,
    formatLabel: dashboard.federation.formatLabel,
    seasonLabel: dashboard.season?.name ?? "Entre temporadas",
    patchLabel: dashboard.season?.patchLabel ?? "PES 6 Vanilla",
    organizerName: dashboard.federation.organizerName,
    admissionStatus: dashboard.federation.status,
    isMidSeason: dashboard.season?.status === "active",
    // Regra: FED-MEM-02 (A02-03) — usa isPreDrawnRoster real da API, nunca !(isLiveDraftPending)
    isPreDrawnRoster: dashboard.season?.isPreDrawnRoster ?? false,
    isLiveDraftPending: dashboard.season?.isLiveDraftPending ?? false,
    currencySymbol: dashboard.season?.currencySymbol ?? "€",
    timezone: dashboard.federation.timezone,
    policy: dashboard.federation.policy,
    divisions: dashboard.divisions,
    cups: dashboard.cups.map(mapDashboardCupToOnboardingCup),
    clubs: normalizedClubs,
    // Regra: A02-04 — Dashboard não expõe seed do draft
    drawSeed: "",
    drawParticipants: [],
    preferenceRequests: [],
    waitlist: [],
    auditLog: [],
    // Regra: A02-09, T05-08 — identifica o membro pelo memberId canônico (igual a club.managerId)
    currentUser: {
      id: dashboard.membership.memberId || currentUser.id,
      name: currentUser.name,
      username: currentUser.username,
    },
    initialMemberClubId: dashboard.membership.clubId,
    initialBindingOrigin: dashboard.membership.bindingOrigin,
    initialUserRole: dashboard.membership.role,
    initialEnteredWithoutClub:
      dashboard.membership.clubId === null &&
      (dashboard.membership.status === "spectator" ||
        dashboard.membership.status === "staff"),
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
        id: div.id,
        name: div.name,
        type: "league" as const,
        clubsCount: div.clubsCount,
      })),
      ...dashboard.cups.map((cup) => ({
        id: cup.id,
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
  TOO_MANY_REQUESTS:
    "Muitas solicitações em sequência. Aguarde um instante e tente novamente.",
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
  CLUB_NOT_ALLOWED:
    "Este tipo de convite não permite vincular um clube específico.",
  CLUB_ALREADY_OCCUPIED:
    "Este clube já possui técnico vinculado nesta temporada.",
  CLUB_ALREADY_HAS_ACTIVE_INVITE:
    "Este clube já possui um convite direto ativo. Revogue ou rotacione o existente.",
  CLUB_RESERVED_BY_INVITE:
    "Este clube está reservado por um convite direto ativo. Escolha outro clube vago.",
  CLUB_MANAGER_TENURE_CONFLICT:
    "Houve conflito simultâneo no histórico de comando deste clube. Recarregue e tente novamente.",
  MEMBER_VERSION_CONFLICT:
    "Seu estado de vínculo foi alterado simultaneamente por outra operação. Recarregamos os dados.",
  DRAFT_IN_PROGRESS:
    "Não é possível alterar vínculos de clubes enquanto a Sala de Draft ao vivo estiver em andamento ou pausada.",
  REQUEST_SEASON_MISMATCH:
    "Esta solicitação pertence a uma temporada anterior e não pode mais ser processada.",
  NO_VACANT_CLUBS_FOR_PREFERENCE:
    "Não há clubes vagos disponíveis para atender a esta solicitação de preferência no momento.",
  CANNOT_UNASSIGN_OWNER_CLUB:
    "Apenas o próprio fundador (owner) pode desvincular o clube sob seu comando.",
  INVALID_STAFF_ROLE:
    "Convites de Staff devem atribuir o papel de Comissário ou Administrador.",
  ALREADY_HAS_STAFF_ROLE:
    "Você já possui este papel administrativo ou superior nesta federação.",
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
  FEDERATION_FULL:
    "Esta federação está lotada no momento e não possui fila de espera nem modo espectador habilitados.",
  CLUB_DRAW_SESSION_NOT_FOUND:
    "Sessão de sorteio de clubes não encontrada para esta temporada.",
  CLUB_DRAW_SESSION_CONFLICT:
    "Outra operação alterou o lobby do sorteio simultaneamente. Atualizamos os dados.",
  CLUB_DRAW_LOBBY_ALREADY_OPEN:
    "Já existe uma rodada de sorteio aberta em lobby nesta temporada.",
  CLUB_DRAW_SINGLE_DIVISION_MODE_ONLY:
    "Federações com apenas 1 divisão utilizam exclusivamente o modo Pote Único.",
  CLUB_DRAW_POT_OVERFLOW:
    "Há mais técnicos alocados em um pote de divisão do que clubes vagos elegíveis nessa divisão.",
  CLUB_DRAW_INVALID_POT_DIVISION:
    "A divisão informada para o pote não existe nesta temporada.",
  CLUB_DRAW_PARTICIPANT_NOT_CHECKED_IN:
    "Confirme a presença do técnico no lobby antes de alocá-lo em um pote de divisão.",
  CLUB_DRAW_POT_REQUIRES_DIVISION_POTS:
    "Alterne o modo do sorteio para Potes por Divisão antes de alocar técnicos em potes.",
  INVALID_CLUB_DRAW_SESSION:
    "Não foi possível concluir o sorteio devido a uma atualização concorrente. Recarregue o lobby.",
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
    "A rodada atual do sorteio oficial de clubes já foi executada e travada.",
  CLUB_DRAW_NO_PARTICIPANTS:
    "Confirme pelo menos 1 técnico elegível sem clube no lobby antes de sortear.",
  CLUB_DRAW_NO_VACANT_CLUBS:
    "Não há clubes vagos elegíveis disponíveis para sortear nesta temporada.",
  CLUB_DRAW_FINGERPRINT_MISMATCH:
    "Os check-ins ou clubes vagos mudaram. Revise a lista e confirme novamente.",
  WAITLIST_DISABLED:
    "A fila de espera não está habilitada nesta federação.",
  WAITLIST_REQUIRES_FULL_FEDERATION:
    "Ainda há clubes vagos disponíveis; a fila de espera só é usada com a federação lotada.",
  WAITLIST_POSITION_CONFLICT:
    "A fila de espera foi atualizada simultaneamente. Recarregamos sua posição.",
  WAITLIST_PRIORITY_BLOCKED:
    "Há técnicos aguardando na Fila de Espera FIFO. A vaga está reservada para o #1 da fila ou promoção pela comissão.",
  WAITLIST_CONFLICTS_WITH_PREFERENCE:
    "Saia da fila de espera ou cancele sua preferência pendente antes de enviar outra solicitação.",
  ENTER_WITHOUT_CLUB_NOT_ALLOWED:
    "A política desta federação exige vínculo a um clube.",
  JOIN_REQUEST_NOT_PENDING:
    "Este pedido de entrada já foi analisado anteriormente.",
  PREFERENCE_REQUEST_NOT_PENDING:
    "Esta solicitação de preferências já foi encerrada anteriormente.",
  CLUB_CHANGE_REQUEST_NOT_PENDING:
    "Esta solicitação de troca ou liberação já foi analisada anteriormente.",
  INVALID_CLUB_DRAW_SEED:
    "A tag informada para o sorteio é inválida. Use até 40 caracteres sem caracteres de controle.",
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
  actorRole: UserFederationRole;
  canManageInvites: boolean;
  federation: {
    id: string;
    name: string;
    slug: string;
    logo?: string;
    patchLabel: string;
    seasonLabel: string;
    timezone?: string;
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
    isBudgetMasked?: boolean;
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
  isLiveDraftPending?: boolean;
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

export interface OnboardingDrawSessionApiResponse {
  id: string | null;
  roundNumber: number;
  drawMode: ClubDrawMode;
  seed: string | null;
  serverNonce: string | null;
  adminTag: string | null;
  fingerprint: string | null;
  respectDivisions: boolean;
  status: "lobby" | "locked" | "cancelled";
  pairs: ClubDrawPair[];
  unassignedClubIds: string[];
  unassignedMemberIds: string[];
  executedAtIso: string | null;
  participants: ClubDrawParticipant[];
  potValidation: ClubDrawPotValidationResult | null;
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
    timezone?: string;
    policy: ClubAssignmentPolicy;
  };
  season: {
    id: string;
    name: string;
    status: string;
    isMidSeason: boolean;
    isPreDrawnRoster: boolean;
    isLiveDraftPending: boolean;
    hasActiveDraftSession?: boolean;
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
  unassignedMembers?: OnboardingUnassignedMember[];
  preferenceRequests: ClubPreferenceRequest[];
  clubChangeRequests: OnboardingClubChangeRequestItem[];
  joinRequests: OnboardingJoinRequestItem[];
  drawSession: OnboardingDrawSessionApiResponse | null;
  drawRounds?: LockedClubDrawRound[];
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
): Promise<{ sessionId: string; roundNumber: number; checkedIn: boolean }> {
  const { data } = await api.post(
    `/federations/${encodeURIComponent(federationId)}/club-draw/check-in`,
    {},
  );
  return data;
}

export async function openClubDrawRoundClient(
  federationId: string,
  drawMode?: ClubDrawMode,
): Promise<{
  sessionId: string;
  roundNumber: number;
  drawMode: ClubDrawMode;
  respectDivisions: boolean;
  status: "lobby";
}> {
  const { data } = await api.post(
    `/federations/${encodeURIComponent(federationId)}/club-draw/rounds`,
    drawMode ? { drawMode } : {},
  );
  return data;
}

export async function updateClubDrawModeClient(
  federationId: string,
  drawMode: ClubDrawMode,
): Promise<{
  sessionId: string;
  roundNumber: number;
  drawMode: ClubDrawMode;
  respectDivisions: boolean;
}> {
  const { data } = await api.patch(
    `/federations/${encodeURIComponent(federationId)}/club-draw/mode`,
    { drawMode },
  );
  return data;
}

export async function setClubDrawParticipantCheckinClient(
  federationId: string,
  memberId: string,
  payload: { checkedIn: boolean; potDivisionId?: string | null },
): Promise<{
  sessionId: string;
  roundNumber: number;
  memberId: string;
  checkedIn: boolean;
  potDivisionId: string | null;
}> {
  const { data } = await api.patch(
    `/federations/${encodeURIComponent(federationId)}/club-draw/participants/${encodeURIComponent(memberId)}/check-in`,
    {
      checkedIn: payload.checkedIn,
      ...(payload.potDivisionId !== undefined
        ? { potDivisionId: payload.potDivisionId }
        : {}),
    },
  );
  return data;
}

export async function setClubDrawParticipantPotClient(
  federationId: string,
  memberId: string,
  potDivisionId: string | null,
): Promise<{
  sessionId: string;
  roundNumber: number;
  memberId: string;
  potDivisionId: string | null;
}> {
  const { data } = await api.patch(
    `/federations/${encodeURIComponent(federationId)}/club-draw/participants/${encodeURIComponent(memberId)}/pot`,
    { potDivisionId },
  );
  return data;
}

export async function lockClubDrawClient(
  federationId: string,
  adminTag?: string,
): Promise<{
  sessionId: string;
  roundNumber: number;
  drawMode: ClubDrawMode;
  seed: string;
  serverNonce: string;
  adminTag: string | null;
  fingerprint: string;
  pairs: ClubDrawPair[];
  unassignedClubIds: string[];
  unassignedMemberIds: string[];
  migratedToWaitlist: Array<{ memberId: string; position: number }>;
}> {
  const trimmedTag = adminTag?.trim();
  const { data } = await api.post(
    `/federations/${encodeURIComponent(federationId)}/club-draw/lock`,
    trimmedTag ? { adminTag: trimmedTag } : {},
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
    isPreDrawnRoster: response.season?.isPreDrawnRoster ?? false,
    isLiveDraftPending: response.season?.isLiveDraftPending ?? false,
    hasActiveDraftSession: response.season?.hasActiveDraftSession ?? false,
    currencySymbol: response.federation.currencySymbol,
    timezone: response.federation.timezone ?? "America/Sao_Paulo",
    policy: response.federation.policy,
    divisions: response.divisions,
    clubs: response.clubs,
    drawSeed: response.drawSession?.seed ?? "",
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
      (response.membership.status === "spectator" ||
        response.membership.status === "staff"),
  };
}
