import {
  calculateLeagueMatchesPerClub,
  calculateLeagueTotalRounds,
} from "@repo/contracts";
import {
  createDefaultClubAssignmentPolicy,
  type ClubAssignmentMode,
  type ClubAssignmentPolicy,
} from "../../../_shared/club-assignment";
import {
  selectDefaultCatalogClubIds,
  selectDefaultCatalogPlayerIds,
} from "../../_shared/default-player-pool";
import {
  INITIAL_OVERALL_RULES,
  INITIAL_POSITION_COUNTS,
  type FederationClub,
  type OverallDistributionRule,
  type OptFileStatus,
  type PositionCounts,
  type PreAllocatedPlayer,
} from "../../setup/_components/draft-setup-types";
import type { Player as TablePlayer } from "../../setup/_components/player-selection-table/columns";
import {
  DEFAULT_FEDERATION_TIMEZONE,
  INITIAL_CUPS,
  INITIAL_LEAGUES,
  type CupConfig,
  type LeagueConfig,
} from "../../competitions/_components/types";
import {
  calculateTotalRounds,
  getCupStage1RoundsCount,
} from "../../competitions/_components/competition-validation";
import {
  createInitialFinancesConfig,
  type FinancesConfig,
  type WizardClubContext,
  type WizardCupContext,
  type WizardDivisionContext,
} from "../../finances/_components/finances-types";
import {
  createInitialOperationsConfig,
  type OperationCompetitionContext,
  type OperationFinancesContext,
  type OperationsConfig,
} from "../../market/_components/operations-types";
import {
  DRAFT_ENGINE_VERSION,
  createInitialDraftConfig,
  type DraftConfig,
  type DraftMode,
  type DraftSetupContext,
  type DraftSimulationResult,
} from "../../draft/_components/draft-types";

export const REVIEW_MANIFEST_SCHEMA_VERSION = "1.0.0";
export const MAX_FEDERATION_NAME_LENGTH = 60;
export const MIN_FEDERATION_NAME_LENGTH = 3;
export const MAX_FEDERATION_SLUG_LENGTH = 48;
export const MIN_FEDERATION_SLUG_LENGTH = 3;
export const MAX_SEASON_NAME_LENGTH = 50;
export const MIN_SEASON_NAME_LENGTH = 2;
export const MAX_FEDERATION_DESCRIPTION_LENGTH = 280;
export const MAX_PATCH_LABEL_LENGTH = 48;

export const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export type FederationVisibility = "public" | "request" | "private";

export type FederationLaunchMode =
  | "open_registrations"
  | "draft_only"
  | "active_season";

export type ReviewSectionId =
  | "step6-identity"
  | "step6-publication"
  | "step6-club-assignment"
  | "step6-dossier"
  | "step6-manifest"
  | "step6-signoff";

export interface ReviewIdentityConfig {
  federationName: string;
  slug: string;
  slugTouched: boolean;
  seasonName: string;
  patchLabel: string;
  description: string;
  visibility: FederationVisibility;
  launchMode: FederationLaunchMode;
  clubAssignment: ClubAssignmentPolicy;
  confirmRulesReviewed: boolean;
  confirmLedgerImmutability: boolean;
}

export interface Step1ReviewSnapshot {
  optSnapshotId?: string | null;
  optStatus: OptFileStatus;
  optFileName: string | null;
  positionCounts: PositionCounts;
  selectedClubIds: string[];
  selectedPlayerIds: string[];
  overallRules: OverallDistributionRule[];
  preAllocatedPlayers: PreAllocatedPlayer[];
}

export interface Step2ReviewSnapshot {
  timezone: string;
  leagues: LeagueConfig[];
  cups: CupConfig[];
}

export interface WizardStepPersistenceMap {
  step1: boolean;
  step2: boolean;
  step3: boolean;
  step4: boolean;
  step5: boolean;
}

export interface ReviewHydratedSnapshot {
  step1: Step1ReviewSnapshot;
  step2: Step2ReviewSnapshot;
  step3: FinancesConfig;
  step4: OperationsConfig;
  step5: DraftConfig;
  step5HasExecutedDraw: boolean;
  step5IsDrawLocked: boolean;
  step5LockedFingerprint: string | null;
  persistedSteps: WizardStepPersistenceMap;
}

export interface DeployRosterSnapshot {
  isDryRun: true;
  engineVersion: string;
  configVersion: number;
  snapshotFingerprint: string;
  seed: string;
  isLocked: boolean;
  clubs: Array<{
    clubId: string;
    averageOvr: number;
    playerIds: string[];
  }>;
}

export interface FederationDeployManifestPayload {
  schemaVersion: string;
  identity: {
    name: string;
    slug: string;
    seasonName: string;
    patchLabel: string;
    description: string;
    visibility: FederationVisibility;
    launchMode: FederationLaunchMode;
  };
  clubAssignment: ClubAssignmentPolicy;
  baseSetup: {
    optFileName: string | null;
    optStatus: OptFileStatus;
    positionCounts: PositionCounts;
    selectedClubIds: string[];
    selectedPlayersCount: number;
    overallRules: OverallDistributionRule[];
    preAllocatedPlayersCount: number;
  };
  competitions: {
    leaguesCount: number;
    cupsCount: number;
    leagues: Array<{
      id: string;
      name: string;
      acronym: string;
      divisionLevel: number;
      clubsCount: number;
      leagueFormat: LeagueConfig["leagueFormat"];
      matchFormat: LeagueConfig["format"];
      promotionSlots: number;
      relegationSlots: number;
    }>;
    cups: Array<{
      id: string;
      name: string;
      acronym: string;
      category: CupConfig["category"];
      cupFormat: CupConfig["cupFormat"];
      totalSlots: number;
    }>;
  };
  finances: {
    budgetMode: FinancesConfig["budgetMode"];
    currencyPreset: FinancesConfig["currencyPreset"];
    currencySymbol: string;
    salariesEnabled: boolean;
    salaryCapEnabled: boolean;
    reserveBalanceOnBid: boolean;
    negativeBalanceMode: FinancesConfig["negativeBalanceMode"];
    positionPrizesEnabled: boolean;
    cupPrizesEnabled: boolean;
  };
  operations: {
    registerMode: OperationsConfig["registerMode"];
    resultDetailLevel: OperationsConfig["resultDetailLevel"];
    approvalMode: OperationsConfig["approvalMode"];
    expireAction: OperationsConfig["expireAction"];
    trainingEnabled: boolean;
    windowRegime: OperationsConfig["windowRegime"];
    transferWindowsCount: number;
    loansEnabled: boolean;
    releaseClauseEnabled: boolean;
  };
  draft: {
    engineVersion: string;
    draftMode: DraftMode;
    executionTiming: DraftConfig["executionTiming"];
    clubOrderMode: DraftConfig["clubOrderMode"];
    balanceOvrEnabled: boolean;
    maxOvrSpreadTenths: number;
    surplusPolicy: DraftConfig["surplusPolicy"];
    seed: string;
    isDrawLocked: boolean;
    rosterSnapshot: DeployRosterSnapshot | null;
  };
}

export interface FederationDeployManifest extends FederationDeployManifestPayload {
  fingerprint: string;
}

export interface DeployedFederationReceipt {
  federationId: string;
  seasonId?: string;
  federationName: string;
  slug: string;
  seasonName: string;
  patchLabel: string;
  inviteCode: string;
  deployedAtIso: string;
  manifestHash: string;
  clubsCount: number;
  playersPoolCount: number;
  leaguesCount: number;
  cupsCount: number;
  draftMode: DraftMode;
  draftSeed: string;
  isDrawLocked: boolean;
  launchMode: FederationLaunchMode;
  visibility: FederationVisibility;
  clubAssignmentMode: ClubAssignmentMode;
}

export const FEDERATION_VISIBILITY_LABELS: Record<
  FederationVisibility,
  string
> = {
  public: "Pública (Entrada imediata)",
  request: "Sob Aprovação (Moderação)",
  private: "Privada (Somente Convite)",
};

export const FEDERATION_LAUNCH_MODE_LABELS: Record<
  FederationLaunchMode,
  string
> = {
  open_registrations: "Inscrições Abertas",
  draft_only: "Pré-Temporada (Rascunho)",
  active_season: "Temporada Ativa Imediata",
};

export function slugifyFederationName(rawName: string): string {
  return rawName
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, MAX_FEDERATION_SLUG_LENGTH)
    .replace(/-+$/g, "");
}

export function createInitialReviewIdentity(
  optFileName?: string | null,
): ReviewIdentityConfig {
  const defaultName = "Liga Legacy PES 6";
  return {
    federationName: defaultName,
    slug: slugifyFederationName(defaultName),
    slugTouched: false,
    seasonName: "Temporada 01 — 2026",
    patchLabel: (optFileName?.trim() || "PES 6 Vanilla").slice(
      0,
      MAX_PATCH_LABEL_LENGTH,
    ),
    description: "",
    visibility: "request",
    launchMode: "open_registrations",
    clubAssignment: createDefaultClubAssignmentPolicy(),
    confirmRulesReviewed: false,
    confirmLedgerImmutability: false,
  };
}

export function createDefaultStep1Snapshot(
  allPlayers: readonly TablePlayer[],
  catalogClubs: readonly FederationClub[] = [],
  optSnapshotId?: string | null,
): Step1ReviewSnapshot {
  return {
    optSnapshotId: optSnapshotId ?? null,
    optStatus: "idle",
    optFileName: null,
    positionCounts: { ...INITIAL_POSITION_COUNTS },
    selectedClubIds: selectDefaultCatalogClubIds(catalogClubs),
    selectedPlayerIds: selectDefaultCatalogPlayerIds(allPlayers),
    overallRules: INITIAL_OVERALL_RULES.map((rule) => ({
      ...rule,
      range: { ...rule.range },
    })),
    preAllocatedPlayers: [],
  };
}

export function buildFinancesContexts(
  step1: Step1ReviewSnapshot,
  step2: Step2ReviewSnapshot,
  catalogClubs: readonly FederationClub[] = [],
): {
  divisions: WizardDivisionContext[];
  cups: WizardCupContext[];
  clubs: WizardClubContext[];
} {
  const clubIdSet = new Set(step1.selectedClubIds);
  const clubs: WizardClubContext[] = catalogClubs
    .filter((club) => clubIdSet.has(club.id))
    .map((club) => ({
      id: club.id,
      name: club.name,
      abbreviation: club.abbreviation,
      logoUrl: club.logoUrl,
    }));

  const divisions: WizardDivisionContext[] = [...step2.leagues]
    .sort((a, b) => a.divisionLevel - b.divisionLevel)
    .map((league) => ({
      id: league.id,
      name: league.name.trim() || `${league.divisionLevel}ª Divisão`,
      acronym: league.acronym,
      divisionLevel: league.divisionLevel,
      clubsCount: league.clubsCount,
      clubIds: [...league.clubIds],
      color: league.color,
      roundsCount: calculateLeagueTotalRounds(league.clubsCount, league.format),
      matchesPerClub: calculateLeagueMatchesPerClub(
        league.clubsCount,
        league.format,
      ),
      promotionSlots: league.promotionSlots,
      relegationSlots: league.relegationSlots,
      leagueFormat: league.leagueFormat,
      knockoutQualifiers: league.knockoutQualifiers,
    }));

  const cups: WizardCupContext[] = step2.cups.map((cup) => ({
    id: cup.id,
    name: cup.name.trim() || "Copa",
    acronym: cup.acronym,
    category: cup.category,
    color: cup.color,
    totalSlots: cup.totalSlots,
    cupFormat: cup.cupFormat,
    groupStageMatchFormat: cup.groupStageMatchFormat,
    groupsCount: cup.groupsCount,
    advancePerGroup: cup.advancePerGroup,
    leagueStageQualifiers: cup.leagueStageQualifiers,
    qualificationRules: cup.qualificationRules.map((rule) => ({
      entryStage: rule.entryStage,
      slotsCount: rule.slotsCount,
    })),
  }));

  return { divisions, cups, clubs };
}

export function buildOperationsContexts(
  step2: Step2ReviewSnapshot,
  step3: FinancesConfig,
): {
  competitions: OperationCompetitionContext[];
  finances: OperationFinancesContext;
} {
  const leagues: OperationCompetitionContext[] = step2.leagues.map((league) => ({
    id: league.id,
    name: league.name.trim() || `${league.divisionLevel}ª Divisão`,
    kind: "league",
    color: league.color,
    hasKnockout: league.leagueFormat === "points_knockout",
    roundDateModel: league.roundDateModel,
    roundDurationDays: league.roundDurationDays,
    roundsCount: calculateTotalRounds(league.clubsCount, league.format),
    hasYellowCardTiebreaker: league.tiebreakers.some(
      (item) => item.id === "yellow_cards" && item.enabled,
    ),
    hasRedCardTiebreaker: league.tiebreakers.some(
      (item) => item.id === "red_cards" && item.enabled,
    ),
  }));

  const cups: OperationCompetitionContext[] = step2.cups.map((cup) => {
    const hasPointsStage = cup.cupFormat !== "knockout";
    return {
      id: cup.id,
      name: cup.name.trim() || "Copa",
      kind: "cup",
      color: cup.color,
      hasKnockout: true,
      roundDateModel: cup.roundDateModel,
      roundDurationDays: cup.roundDurationDays,
      roundsCount: getCupStage1RoundsCount(cup, step2.leagues, step2.cups),
      hasYellowCardTiebreaker:
        hasPointsStage &&
        cup.tiebreakers.some(
          (item) => item.id === "yellow_cards" && item.enabled,
        ),
      hasRedCardTiebreaker:
        hasPointsStage &&
        cup.tiebreakers.some(
          (item) => item.id === "red_cards" && item.enabled,
        ),
    };
  });

  const finances: OperationFinancesContext = {
    currencySymbol: step3.currencySymbol.trim() || "€",
    topScorerPrizeEnabled: step3.topScorerPrizeEnabled,
    fairPlayPrizeEnabled: step3.fairPlayPrizeEnabled,
    ovrReferenceValueEnabled: step3.ovrReferenceValueEnabled,
  };

  return {
    competitions: [...leagues, ...cups],
    finances,
  };
}

export function buildDraftSetupContext(
  snapshot: Pick<ReviewHydratedSnapshot, "step1" | "step2" | "step3" | "step4">,
  allPlayers: readonly TablePlayer[],
  catalogClubs: readonly FederationClub[] = [],
): DraftSetupContext {
  const clubSet = new Set(snapshot.step1.selectedClubIds);
  const playerSet = new Set(snapshot.step1.selectedPlayerIds);

  return {
    optFileName: snapshot.step1.optFileName,
    positionCounts: snapshot.step1.positionCounts,
    selectedClubs: catalogClubs
      .filter((club) => clubSet.has(club.id))
      .map((club) => ({
        ...club,
        logoUrl: club.logoUrl ?? "",
      })),
    selectedPlayers: allPlayers.filter((player) => playerSet.has(player.id)),
    overallRules: snapshot.step1.overallRules,
    preAllocatedPlayers: snapshot.step1.preAllocatedPlayers,
    divisions: snapshot.step2.leagues.map((league) => ({
      id: league.id,
      name: league.name.trim() || `${league.divisionLevel}ª Divisão`,
      acronym: league.acronym,
      divisionLevel: league.divisionLevel,
      clubsCount: league.clubsCount,
      color: league.color,
    })),
    marketWindowRegime: snapshot.step4.windowRegime,
    currencySymbol: snapshot.step3.currencySymbol.trim() || "€",
  };
}

export function createDefaultReviewSnapshot(
  allPlayers: readonly TablePlayer[],
  catalogClubs?: readonly FederationClub[],
  optSnapshotId?: string | null,
): ReviewHydratedSnapshot {
  const step1 = createDefaultStep1Snapshot(
    allPlayers,
    catalogClubs,
    optSnapshotId,
  );
  const step2: Step2ReviewSnapshot = {
    timezone: DEFAULT_FEDERATION_TIMEZONE,
    leagues: INITIAL_LEAGUES.map((league) => ({
      ...league,
      clubIds: [...league.clubIds],
      tiebreakers: league.tiebreakers.map((item) => ({ ...item })),
    })),
    cups: INITIAL_CUPS.map((cup) => ({
      ...cup,
      tiebreakers: cup.tiebreakers.map((item) => ({ ...item })),
      qualificationRules: cup.qualificationRules.map((rule) => ({ ...rule })),
    })),
  };

  const { divisions, cups, clubs } = buildFinancesContexts(
    step1,
    step2,
    catalogClubs,
  );
  const step3 = createInitialFinancesConfig(divisions, clubs, cups);
  const step4 = createInitialOperationsConfig(step2.leagues[0]?.id);
  const step5 = createInitialDraftConfig(step1.selectedClubIds);

  return {
    step1,
    step2,
    step3,
    step4,
    step5,
    step5HasExecutedDraw: true,
    step5IsDrawLocked: false,
    step5LockedFingerprint: null,
    persistedSteps: {
      step1: false,
      step2: false,
      step3: false,
      step4: false,
      step5: false,
    },
  };
}

function fnv1a32(input: string, seed: number): string {
  let hash = seed >>> 0;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(16).toUpperCase().padStart(8, "0");
}

export function computeManifestFingerprint(
  payload: FederationDeployManifestPayload,
): string {
  const serialized = JSON.stringify(payload);
  const high = fnv1a32(serialized, 0x811c9dc5);
  const low = fnv1a32(`${serialized}|legacy-v1`, 0x9e3779b9);
  return `${high.slice(0, 4)}-${high.slice(4, 8)}-${low.slice(0, 4)}-${low.slice(4, 8)}`;
}

export function buildDeployManifest(params: {
  snapshot: ReviewHydratedSnapshot;
  identity: ReviewIdentityConfig;
  simulation: DraftSimulationResult | null;
  isDrawLockedEffective?: boolean;
}): FederationDeployManifest {
  const { snapshot, identity, simulation, isDrawLockedEffective } = params;
  const isPreDeployAuto =
    snapshot.step5.draftMode === "balanced_auto" &&
    snapshot.step5.executionTiming === "pre_deploy";

  const effectiveIsDrawLocked =
    isDrawLockedEffective !== undefined
      ? isDrawLockedEffective
      : snapshot.step5IsDrawLocked &&
        snapshot.step5LockedFingerprint !== null &&
        simulation !== null &&
        snapshot.step5LockedFingerprint === simulation.snapshotFingerprint;

  const rosterSnapshot: DeployRosterSnapshot | null =
    isPreDeployAuto && simulation
      ? {
          isDryRun: true,
          engineVersion: simulation.engineVersion,
          configVersion: simulation.configVersion,
          snapshotFingerprint: simulation.snapshotFingerprint,
          seed: simulation.seed,
          isLocked: effectiveIsDrawLocked,
          clubs: simulation.clubResults.map((clubResult) => ({
            clubId: clubResult.club.id,
            averageOvr: clubResult.averageOvr,
            playerIds: clubResult.players.map((entry) => entry.player.id),
          })),
        }
      : null;

  const payload: FederationDeployManifestPayload = {
    schemaVersion: REVIEW_MANIFEST_SCHEMA_VERSION,
    identity: {
      name: identity.federationName.trim(),
      slug: identity.slug.trim(),
      seasonName: identity.seasonName.trim(),
      patchLabel: (identity.patchLabel.trim() || "PES 6 Vanilla").slice(
        0,
        MAX_PATCH_LABEL_LENGTH,
      ),
      description: identity.description.trim(),
      visibility: identity.visibility,
      launchMode: identity.launchMode,
    },
    clubAssignment: { ...identity.clubAssignment },
    baseSetup: {
      optFileName: snapshot.step1.optFileName,
      optStatus: snapshot.step1.optStatus,
      positionCounts: { ...snapshot.step1.positionCounts },
      selectedClubIds: [...snapshot.step1.selectedClubIds],
      selectedPlayersCount: snapshot.step1.selectedPlayerIds.length,
      overallRules: snapshot.step1.overallRules.map((rule) => ({
        id: rule.id,
        range: { min: rule.range.min, max: rule.range.max },
        quantity: rule.quantity,
      })),
      preAllocatedPlayersCount: snapshot.step1.preAllocatedPlayers.length,
    },
    competitions: {
      leaguesCount: snapshot.step2.leagues.length,
      cupsCount: snapshot.step2.cups.length,
      leagues: snapshot.step2.leagues.map((league) => ({
        id: league.id,
        name: league.name.trim(),
        acronym: league.acronym.trim(),
        divisionLevel: league.divisionLevel,
        clubsCount: league.clubsCount,
        leagueFormat: league.leagueFormat,
        matchFormat: league.format,
        promotionSlots: league.promotionSlots,
        relegationSlots: league.relegationSlots,
      })),
      cups: snapshot.step2.cups.map((cup) => ({
        id: cup.id,
        name: cup.name.trim(),
        acronym: cup.acronym.trim(),
        category: cup.category,
        cupFormat: cup.cupFormat,
        totalSlots: cup.totalSlots,
      })),
    },
    finances: {
      budgetMode: snapshot.step3.budgetMode,
      currencyPreset: snapshot.step3.currencyPreset,
      currencySymbol: snapshot.step3.currencySymbol.trim() || "€",
      salariesEnabled: snapshot.step3.salariesEnabled,
      salaryCapEnabled: snapshot.step3.salaryCapEnabled,
      reserveBalanceOnBid: snapshot.step3.reserveBalanceOnBid,
      negativeBalanceMode: snapshot.step3.negativeBalanceMode,
      positionPrizesEnabled: snapshot.step3.positionPrizesEnabled,
      cupPrizesEnabled: snapshot.step3.cupPrizesEnabled,
    },
    operations: {
      registerMode: snapshot.step4.registerMode,
      resultDetailLevel: snapshot.step4.resultDetailLevel,
      approvalMode: snapshot.step4.approvalMode,
      expireAction: snapshot.step4.expireAction,
      trainingEnabled: snapshot.step4.trainingEnabled,
      windowRegime: snapshot.step4.windowRegime,
      transferWindowsCount: snapshot.step4.transferWindows.length,
      loansEnabled: snapshot.step4.loansEnabled,
      releaseClauseEnabled: snapshot.step4.releaseClauseEnabled,
    },
    draft: {
      engineVersion: DRAFT_ENGINE_VERSION,
      draftMode: snapshot.step5.draftMode,
      executionTiming: snapshot.step5.executionTiming,
      clubOrderMode: snapshot.step5.clubOrderMode,
      balanceOvrEnabled: snapshot.step5.balanceOvrEnabled,
      maxOvrSpreadTenths: snapshot.step5.maxOvrSpreadTenths,
      surplusPolicy: snapshot.step5.surplusPolicy,
      seed: snapshot.step5.seed,
      isDrawLocked: effectiveIsDrawLocked,
      rosterSnapshot,
    },
  };

  return {
    ...payload,
    fingerprint: computeManifestFingerprint(payload),
  };
}

export function createDeployedReceipt(
  manifest: FederationDeployManifest,
  deployedAtIso: string,
): DeployedFederationReceipt {
  const hashTokens = manifest.fingerprint.split("-");
  const shortHash = `${hashTokens[0] ?? "0000"}${hashTokens[1] ?? "0000"}`.toLowerCase();
  const inviteSegmentA = hashTokens[0] ?? "LGCY";
  const inviteSegmentB = hashTokens[2] ?? "2026";

  return {
    federationId: `fed-${manifest.identity.slug}-${shortHash.slice(0, 6)}`,
    federationName: manifest.identity.name,
    slug: manifest.identity.slug,
    seasonName: manifest.identity.seasonName,
    patchLabel: manifest.identity.patchLabel,
    inviteCode: `LGCY-${inviteSegmentA}-${inviteSegmentB}`,
    deployedAtIso,
    manifestHash: manifest.fingerprint,
    clubsCount: manifest.baseSetup.selectedClubIds.length,
    playersPoolCount: manifest.baseSetup.selectedPlayersCount,
    leaguesCount: manifest.competitions.leaguesCount,
    cupsCount: manifest.competitions.cupsCount,
    draftMode: manifest.draft.draftMode,
    draftSeed: manifest.draft.seed,
    isDrawLocked: manifest.draft.isDrawLocked,
    launchMode: manifest.identity.launchMode,
    visibility: manifest.identity.visibility,
    clubAssignmentMode: manifest.clubAssignment.mode,
  };
}
