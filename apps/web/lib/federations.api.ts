import { api } from "./api";
import type { Federation } from "../app/app/federations/_components/federation-types";
import type {
  ClubAssignmentPolicy,
  ClubBindingAuditEntry,
  OnboardingClub,
  OnboardingDivision,
} from "../app/app/federations/_shared/club-assignment";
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
import type {
  CalendarGenerationMode,
  RoundDateModel,
  StartTrigger,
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
    status: "open" | "request" | "pending" | "closed";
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
  startDateTime: string;
  startReferenceCompetitionId: string;
  startAfterRound: number;
  roundDateModel: RoundDateModel;
  roundDurationDays: number;
  roundOpeningWeekday: string;
  autoOpenNextRound: boolean;
}

export interface DeployLeagueScheduleConfigPayload
  extends DeployBaseScheduleConfigPayload {
  calendarMode: CalendarGenerationMode;
  alternateHomeAway: boolean;
}

export interface DeployFederationApiPayload {
  identity: {
    name: string;
    slug: string;
    seasonName: string;
    patchLabel: string;
    description: string;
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
      color: string;
      leagueFormat: "points" | "points_knockout";
      format: "single" | "round_trip";
      playoffQualifiers: number;
      playoffLegs: "single_leg" | "two_legs";
      playoffFinalLegs: "single_leg" | "two_legs";
      pointsWin: number;
      pointsDraw: number;
      pointsLoss: number;
      tiebreakers: string[];
      promotionSlots: number;
      promotionDestinationId: string;
      relegationSlots: number;
      relegationDestinationId: string;
      promotionPlayoffSlots: number;
      relegationPlayoffSlots: number;
      scheduleConfig: DeployLeagueScheduleConfigPayload;
    }>;
    cups: Array<{
      id: string;
      name: string;
      acronym: string;
      category: "main" | "secondary" | "supercup" | "special";
      color: string;
      totalSlots: number;
      cupFormat: "knockout" | "groups_knockout" | "league_knockout";
      groupsCount: number;
      advancePerGroup: number;
      groupStageMatchFormat: "single" | "round_trip";
      leagueStageQualifiers: number;
      pointsWin: number;
      pointsDraw: number;
      pointsLoss: number;
      knockoutLegs: "single_leg" | "two_legs";
      finalLegs: "single_leg" | "two_legs";
      knockoutTiebreak: "extra_time_penalties" | "penalties_direct";
      awayGoalsRule: boolean;
      seedingMode: "random" | "seeded_ranking" | "fixed_bracket";
      thirdPlaceMatch: boolean;
      tiebreakers: string[];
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

  return {
    identity: {
      name: identity.federationName.trim(),
      slug: identity.slug.trim(),
      seasonName: identity.seasonName.trim(),
      patchLabel: (identity.patchLabel.trim() || "PES 6 Vanilla").slice(0, 48),
      description: identity.description.trim(),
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
        color: league.color,
        leagueFormat: league.leagueFormat,
        format: league.format,
        playoffQualifiers: league.playoffQualifiers,
        playoffLegs: league.playoffLegs,
        playoffFinalLegs: league.playoffFinalLegs,
        pointsWin: league.pointsWin,
        pointsDraw: league.pointsDraw,
        pointsLoss: league.pointsLoss,
        tiebreakers: league.tiebreakers.map((item) => item.id),
        promotionSlots: league.promotionSlots,
        promotionDestinationId: league.promotionDestinationId,
        relegationSlots: league.relegationSlots,
        relegationDestinationId: league.relegationDestinationId,
        promotionPlayoffSlots: league.promotionPlayoffSlots,
        relegationPlayoffSlots: league.relegationPlayoffSlots,
        scheduleConfig: {
          startTrigger: league.startTrigger,
          startDateTime: league.startDateTime,
          startReferenceCompetitionId: league.startReferenceCompetitionId,
          startAfterRound: league.startAfterRound,
          roundDateModel: league.roundDateModel,
          roundDurationDays: league.roundDurationDays,
          roundOpeningWeekday: league.roundOpeningWeekday,
          autoOpenNextRound: league.autoOpenNextRound,
          calendarMode: league.calendarMode,
          alternateHomeAway: league.alternateHomeAway,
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
        groupsCount: cup.groupsCount,
        advancePerGroup: cup.advancePerGroup,
        groupStageMatchFormat: cup.groupStageMatchFormat,
        leagueStageQualifiers: cup.leagueStageQualifiers,
        pointsWin: cup.pointsWin,
        pointsDraw: cup.pointsDraw,
        pointsLoss: cup.pointsLoss,
        knockoutLegs: cup.knockoutLegs,
        finalLegs: cup.finalLegs,
        knockoutTiebreak: cup.knockoutTiebreak,
        awayGoalsRule: cup.awayGoalsRule,
        seedingMode: cup.seedingMode,
        thirdPlaceMatch: cup.thirdPlaceMatch,
        tiebreakers: cup.tiebreakers.map((item) => item.id),
        qualificationRules: cup.qualificationRules.map((rule) => {
          const requiresCompetitionRef =
            rule.sourceType === "league_positions" ||
            rule.sourceType === "league_all" ||
            rule.sourceType === "cup_champion";
          const trimmedSourceId = rule.sourceCompetitionId.trim();
          const hasValidCompetitionRef =
            requiresCompetitionRef &&
            trimmedSourceId.length > 0 &&
            trimmedSourceId !== "none";

          return {
            sourceType: rule.sourceType,
            ...(hasValidCompetitionRef
              ? { sourceCompetitionId: trimmedSourceId }
              : {}),
            positionFrom: rule.positionFrom,
            slotsCount: rule.slotsCount,
            entryStage: rule.entryStage,
          };
        }),
        scheduleConfig: {
          startTrigger: cup.startTrigger,
          startDateTime: cup.startDateTime,
          startReferenceCompetitionId: cup.startReferenceCompetitionId,
          startAfterRound: cup.startAfterRound,
          roundDateModel: cup.roundDateModel,
          roundDurationDays: cup.roundDurationDays,
          roundOpeningWeekday: cup.roundOpeningWeekday,
          autoOpenNextRound: cup.autoOpenNextRound,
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
      isNewcomer: false,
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
