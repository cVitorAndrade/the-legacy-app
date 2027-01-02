import {
  MAX_CONNECTION_TYPE_LENGTH,
  MAX_PATCH_LABEL_LENGTH,
  MAX_SEASON_NAME_LENGTH,
  MIN_SEASON_NAME_LENGTH,
  calculateCupTotalCycles,
  calculateLeagueMatchesPerClub,
  calculateLeagueTotalCycles,
  calculateLeagueTotalRounds,
  evaluateCupMissingOrigins,
  isSingleCycleCompetition,
} from "@repo/contracts";
import {
  createDefaultClubAssignmentPolicy,
  normalizeClubAssignmentPolicyForContext,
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
  getActiveTiebreakerIds,
  type CupConfig,
  type LeagueConfig,
} from "../../competitions/_components/types";
import {
  createInitialFinancesConfig,
  type FinancesConfig,
  type WizardClubContext,
  type WizardCupContext,
  type WizardDivisionContext,
} from "../../finances/_components/finances-types";
import {
  createInitialOperationsConfig,
  resolveOperationFinancesContext,
  type OperationCompetitionContext,
  type OperationFinancesContext,
  type OperationsConfig,
} from "../../market/_components/operations-types";
import { buildOperationCompetitionsFromStep2 } from "../../market/_components/use-operations-wizard";
import {
  DEFAULT_AUCTION_ANTI_SNIPING_EXTENSION_SEC,
  DEFAULT_AUCTION_ANTI_SNIPING_WINDOW_SEC,
  DEFAULT_AUCTION_LOT_TIMER_SECONDS,
  DEFAULT_FIXED_OPENING_BID,
  DEFAULT_MIN_BID_INCREMENT,
  DEFAULT_OPENING_BID_OVR_PERCENT,
  DRAFT_CONFIG_VERSION,
  DRAFT_ENGINE_VERSION,
  createInitialDraftConfig,
  type DraftConfig,
  type DraftMode,
  type DraftSetupContext,
  type DraftSimulationResult,
} from "../../draft/_components/draft-types";
import {
  resolveEffectiveOpeningBidMode,
  type DraftFinancesValidationContext,
} from "../../draft/_components/draft-validation";

export const REVIEW_MANIFEST_SCHEMA_VERSION = "2.0.0";
// TODO(fonte-unica): promover limites de identidade e SLUG_PATTERN de `federation.entity.ts` para `@repo/contracts`
export const MAX_FEDERATION_NAME_LENGTH = 60;
export const MIN_FEDERATION_NAME_LENGTH = 3;
export const MAX_FEDERATION_SLUG_LENGTH = 48;
export const MIN_FEDERATION_SLUG_LENGTH = 3;
export const MAX_FEDERATION_DESCRIPTION_LENGTH = 280;
export {
  MAX_CONNECTION_TYPE_LENGTH,
  MAX_PATCH_LABEL_LENGTH,
  MAX_SEASON_NAME_LENGTH,
  MIN_SEASON_NAME_LENGTH,
};

export const CONNECTION_TYPE_PRESETS = [
  "PES6J",
  "PES.es",
  "Radmin VPN",
  "ZeroTier",
  "PS2 / Parsec",
  "Offline",
] as const;

export const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export type FederationVisibility = "public" | "request" | "private";

// Regra: FED-CAD-01 (A11-16) — removido `draft_only` redundante; somente 2 modos canônicos
export type FederationLaunchMode = "open_registrations" | "active_season";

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
  connectionType: string;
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

export interface ManifestScheduleSummary {
  startTrigger: LeagueConfig["startTrigger"];
  startDateTime: string | null;
  startReferenceCompetitionId: string | null;
  startReferenceCompetitionIds: string[];
  startAfterRound: number | null;
  roundDateModel: LeagueConfig["roundDateModel"];
  roundDurationDays: number | null;
  roundOpeningWeekdays: LeagueConfig["roundOpeningWeekdays"];
  autoOpenNextRound: boolean;
}

export interface FederationDeployManifestPayload {
  schemaVersion: string;
  identity: {
    name: string;
    slug: string;
    seasonName: string;
    patchLabel: string;
    connectionType: string | null;
    timezone: string;
    description: string;
    visibility: FederationVisibility;
    launchMode: FederationLaunchMode;
  };
  clubAssignment: ClubAssignmentPolicy;
  baseSetup: {
    optSnapshotId: string | null;
    optFileName: string | null;
    optStatus: OptFileStatus;
    positionCounts: PositionCounts;
    selectedClubIds: string[];
    selectedPlayerIds: string[];
    selectedPlayersCount: number;
    overallRules: OverallDistributionRule[];
    preAllocatedPlayers: Array<{
      playerId: string;
      allocatedClubId: string;
    }>;
    preAllocatedPlayersCount: number;
  };
  competitions: {
    timezone: string;
    leaguesCount: number;
    cupsCount: number;
    leagues: Array<{
      id: string;
      name: string;
      acronym: string;
      divisionLevel: number;
      clubsCount: number;
      clubIds: string[];
      color: string;
      leagueFormat: LeagueConfig["leagueFormat"];
      matchFormat: LeagueConfig["format"];
      alternateHomeAway: boolean;
      knockoutQualifiers: number | null;
      knockoutLegs: LeagueConfig["knockoutLegs"] | null;
      knockoutFinalLegs: LeagueConfig["knockoutFinalLegs"] | null;
      knockoutTiebreak: LeagueConfig["knockoutTiebreak"] | null;
      knockoutAwayGoalsRule: boolean | null;
      knockoutThirdPlaceMatch: boolean | null;
      pointsWin: number;
      pointsDraw: number;
      pointsLoss: number;
      tiebreakers: string[];
      promotionSlots: number;
      promotionDestinationId: string;
      relegationSlots: number;
      relegationDestinationId: string;
      scheduleConfig: ManifestScheduleSummary;
    }>;
    cups: Array<{
      id: string;
      name: string;
      acronym: string;
      category: CupConfig["category"];
      color: string;
      cupFormat: CupConfig["cupFormat"];
      totalSlots: number;
      groupsCount: number | null;
      advancePerGroup: number | null;
      groupStageMatchFormat: CupConfig["groupStageMatchFormat"] | null;
      leagueStageQualifiers: number | null;
      pointsWin: number | null;
      pointsDraw: number | null;
      pointsLoss: number | null;
      knockoutLegs: CupConfig["knockoutLegs"];
      finalLegs: CupConfig["finalLegs"];
      knockoutTiebreak: CupConfig["knockoutTiebreak"];
      awayGoalsRule: boolean;
      seedingMode: CupConfig["seedingMode"];
      thirdPlaceMatch: boolean;
      missingOriginContingency: CupConfig["missingOriginContingency"];
      tiebreakers: string[];
      qualificationRules: Array<{
        sourceType: CupConfig["qualificationRules"][number]["sourceType"];
        sourceCompetitionId: string | null;
        positionFrom: number;
        slotsCount: number;
        entryStage: CupConfig["qualificationRules"][number]["entryStage"];
        priority: number;
      }>;
      scheduleConfig: ManifestScheduleSummary;
    }>;
  };
  finances: FinancesConfig;
  operations: OperationsConfig;
  draft: {
    engineVersion: string;
    configVersion: number;
    draftMode: DraftMode;
    executionTiming: DraftConfig["executionTiming"];
    allowPostDeployReroll: boolean;
    maxPostDeployRerolls: number;
    clubOrderMode: DraftConfig["clubOrderMode"];
    divisionPriority: DraftConfig["divisionPriority"];
    manualClubOrder: string[];
    balanceOvrEnabled: boolean;
    maxOvrSpreadTenths: number;
    surplusPolicy: DraftConfig["surplusPolicy"];
    pickTimerSeconds: number;
    timeoutPolicy: DraftConfig["timeoutPolicy"];
    openingBidMode: NonNullable<DraftConfig["openingBidMode"]>;
    fixedOpeningBid: number | null;
    openingBidOvrPercent: number | null;
    minBidIncrement: number;
    auctionLotTimerSeconds: number;
    auctionAntiSnipingWindowSec: number;
    auctionAntiSnipingExtensionSec: number;
    seed: string;
    isDrawLocked: boolean;
    rosterSnapshot: DeployRosterSnapshot | null;
  };
}

export interface FederationDeployManifest
  extends FederationDeployManifestPayload {
  fingerprint: string;
  /** Hash SHA-256 canônico emitido pelo servidor ao confirmar o deploy (preenchido pós-deploy). */
  serverManifestHash?: string;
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
  /** Metadados opcionais derivados do deploy/snapshot para exibição na tela de sucesso. */
  timezone?: string;
  executionTiming?: DraftConfig["executionTiming"];
  connectionType?: string | null;
}

// Regra: A11-18 — terminologia administrativa padronizada (sem "Moderação")
export const FEDERATION_VISIBILITY_LABELS: Record<
  FederationVisibility,
  string
> = {
  public: "Pública (Entrada imediata)",
  request: "Sob Aprovação Administrativa",
  private: "Privada (Somente Convite)",
};

export const FEDERATION_LAUNCH_MODE_LABELS: Record<
  FederationLaunchMode,
  string
> = {
  open_registrations: "Inscrições Abertas",
  active_season: "Temporada Ativa Imediata",
};

export function suggestConnectionTypeFromPlatform(
  platform?: string | null,
): string {
  if (!platform) return "PES6J";
  if (platform.startsWith("ps2_")) return "PS2 / Parsec";
  return "PES6J";
}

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
  optPlatform?: string | null,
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
    connectionType: suggestConnectionTypeFromPlatform(optPlatform),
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
  const clubById = new Map(catalogClubs.map((club) => [club.id, club]));
  const clubs: WizardClubContext[] = step1.selectedClubIds
    .map((id) => clubById.get(id))
    .filter((club): club is FederationClub => Boolean(club))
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
  const competitions = buildOperationCompetitionsFromStep2(
    step2.leagues,
    step2.cups,
  );
  const finances = resolveOperationFinancesContext(step3, competitions);

  return {
    competitions,
    finances,
  };
}

export function buildDraftFinancesContext(
  step3: FinancesConfig,
): DraftFinancesValidationContext {
  return {
    budgetMode: step3.budgetMode,
    singleBudget: step3.singleBudget,
    divisionBudgets: { ...step3.divisionBudgets },
    clubBudgets: { ...step3.clubBudgets },
    ovrReferenceValueEnabled: step3.ovrReferenceValueEnabled,
    ovrReferenceValueTiers: step3.ovrReferenceValueTiers.map((tier) => ({
      ...tier,
    })),
    currencySymbol: step3.currencySymbol.trim() || "€",
  };
}

export function buildDraftSetupContext(
  snapshot: Pick<ReviewHydratedSnapshot, "step1" | "step2" | "step3" | "step4">,
  allPlayers: readonly TablePlayer[],
  catalogClubs: readonly FederationClub[] = [],
): DraftSetupContext {
  const clubById = new Map(catalogClubs.map((club) => [club.id, club]));
  const playerById = new Map(allPlayers.map((player) => [player.id, player]));

  // Regra: CMP-DIV-01, T01-04, T02-08 — ordena divisões por divisionLevel ASC e preserva clubIds explícitos
  const divisions = [...snapshot.step2.leagues]
    .sort((a, b) => a.divisionLevel - b.divisionLevel)
    .map((league) => ({
      id: league.id,
      name: league.name.trim() || `${league.divisionLevel}ª Divisão`,
      acronym: league.acronym,
      divisionLevel: league.divisionLevel,
      clubsCount:
        league.clubIds.length > 0 ? league.clubIds.length : league.clubsCount,
      clubIds: [...league.clubIds],
      color: league.color,
    }));

  const divisionByClubId = new Map<string, string>();
  for (const div of divisions) {
    for (const cid of div.clubIds) {
      divisionByClubId.set(cid, div.id);
    }
  }

  return {
    optFileName: snapshot.step1.optFileName,
    positionCounts: snapshot.step1.positionCounts,
    selectedClubs: snapshot.step1.selectedClubIds
      .map((id) => clubById.get(id))
      .filter((club): club is FederationClub => Boolean(club))
      .map((club) => ({
        ...club,
        logoUrl: club.logoUrl ?? "",
        divisionId: divisionByClubId.get(club.id),
      })),
    selectedPlayers: snapshot.step1.selectedPlayerIds
      .map((id) => playerById.get(id))
      .filter((player): player is TablePlayer => Boolean(player)),
    overallRules: snapshot.step1.overallRules,
    preAllocatedPlayers: snapshot.step1.preAllocatedPlayers,
    divisions,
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
    leagues: INITIAL_LEAGUES.map((league, idx, arr) => ({
      ...league,
      clubsCount:
        arr.length === 1 && step1.selectedClubIds.length > 0
          ? step1.selectedClubIds.length
          : league.clubsCount,
      clubIds:
        arr.length === 1 && step1.selectedClubIds.length > 0
          ? [...step1.selectedClubIds]
          : [...league.clubIds],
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

// =============================================================================
// SHA-256 determinístico puro (FIPS 180-4) para cálculo síncrono do fingerprint
// do manifesto no cliente (`A11-09`); o servidor recalcula o SHA-256 autoritativo.
// =============================================================================

const SHA256_K = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1,
  0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3,
  0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786,
  0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147,
  0x06ca6351, 0x14292967, 0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13,
  0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b,
  0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a,
  0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208,
  0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
]);

function sha256HexSync(message: string): string {
  const utf8 = new TextEncoder().encode(message);
  const bitLen = utf8.length * 8;
  const paddedLen = Math.ceil((utf8.length + 9) / 64) * 64;
  const padded = new Uint8Array(paddedLen);
  padded.set(utf8);
  padded[utf8.length] = 0x80;

  const view = new DataView(padded.buffer);
  const highBits = Math.floor(bitLen / 0x100000000);
  const lowBits = bitLen >>> 0;
  view.setUint32(paddedLen - 8, highBits, false);
  view.setUint32(paddedLen - 4, lowBits, false);

  let h0 = 0x6a09e667;
  let h1 = 0xbb67ae85;
  let h2 = 0x3c6ef372;
  let h3 = 0xa54ff53a;
  let h4 = 0x510e527f;
  let h5 = 0x9b05688c;
  let h6 = 0x1f83d9ab;
  let h7 = 0x5be0cd19;

  const w = new Uint32Array(64);

  for (let offset = 0; offset < paddedLen; offset += 64) {
    for (let i = 0; i < 16; i += 1) {
      w[i] = view.getUint32(offset + i * 4, false);
    }
    for (let i = 16; i < 64; i += 1) {
      const w15 = w[i - 15]!;
      const s0 =
        ((w15 >>> 7) | (w15 << 25)) ^
        ((w15 >>> 18) | (w15 << 14)) ^
        (w15 >>> 3);
      const w2 = w[i - 2]!;
      const s1 =
        ((w2 >>> 17) | (w2 << 15)) ^
        ((w2 >>> 19) | (w2 << 13)) ^
        (w2 >>> 10);
      w[i] = (w[i - 16]! + s0 + w[i - 7]! + s1) >>> 0;
    }

    let a = h0;
    let b = h1;
    let c = h2;
    let d = h3;
    let e = h4;
    let f = h5;
    let g = h6;
    let h = h7;

    for (let i = 0; i < 64; i += 1) {
      const S1 =
        ((e >>> 6) | (e << 26)) ^
        ((e >>> 11) | (e << 21)) ^
        ((e >>> 25) | (e << 7));
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + S1 + ch + SHA256_K[i]! + w[i]!) >>> 0;
      const S0 =
        ((a >>> 2) | (a << 30)) ^
        ((a >>> 13) | (a << 19)) ^
        ((a >>> 22) | (a << 10));
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) >>> 0;

      h = g;
      g = f;
      f = e;
      e = (d + temp1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (temp1 + temp2) >>> 0;
    }

    h0 = (h0 + a) >>> 0;
    h1 = (h1 + b) >>> 0;
    h2 = (h2 + c) >>> 0;
    h3 = (h3 + d) >>> 0;
    h4 = (h4 + e) >>> 0;
    h5 = (h5 + f) >>> 0;
    h6 = (h6 + g) >>> 0;
    h7 = (h7 + h) >>> 0;
  }

  return [h0, h1, h2, h3, h4, h5, h6, h7]
    .map((word) => word.toString(16).padStart(8, "0"))
    .join("");
}

function canonicalizeValue(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(canonicalizeValue);
  }
  if (value !== null && typeof value === "object") {
    const record = value as Record<string, unknown>;
    const sorted: Record<string, unknown> = {};
    for (const key of Object.keys(record).sort()) {
      const entry = record[key];
      if (entry !== undefined) {
        sorted[key] = canonicalizeValue(entry);
      }
    }
    return sorted;
  }
  return value;
}

export function computeManifestFingerprint(
  payload: FederationDeployManifestPayload,
): string {
  const canonicalJson = JSON.stringify(canonicalizeValue(payload));
  return sha256HexSync(canonicalJson);
}

function buildScheduleSummary(
  item: Pick<
    LeagueConfig,
    | "startTrigger"
    | "startDateTime"
    | "startReferenceCompetitionId"
    | "startReferenceCompetitionIds"
    | "startAfterRound"
    | "roundDateModel"
    | "roundDurationDays"
    | "roundOpeningWeekdays"
    | "autoOpenNextRound"
  >,
  totalCycles?: number,
): ManifestScheduleSummary {
  const isSingleCycle =
    totalCycles !== undefined && isSingleCycleCompetition(totalCycles);
  const refIds = Array.from(
    new Set(
      item.startReferenceCompetitionIds
        .map((id) => id.trim())
        .filter((id) => id.length > 0 && id !== "none"),
    ),
  );
  return {
    startTrigger: item.startTrigger,
    startDateTime:
      item.startTrigger === "date" ? item.startDateTime.trim() || null : null,
    startReferenceCompetitionId:
      item.startTrigger === "after_round"
        ? item.startReferenceCompetitionId.trim() || null
        : null,
    startReferenceCompetitionIds:
      item.startTrigger === "after_competition" ? refIds : [],
    startAfterRound:
      item.startTrigger === "after_round" ? item.startAfterRound : null,
    roundDateModel: item.roundDateModel,
    roundDurationDays:
      item.roundDateModel === "fixed" ? item.roundDurationDays : null,
    roundOpeningWeekdays:
      item.roundDateModel === "recurrent"
        ? [...item.roundOpeningWeekdays]
        : [],
    autoOpenNextRound:
      !isSingleCycle &&
      (item.roundDateModel === "fixed" || item.roundDateModel === "recurrent")
        ? item.autoOpenNextRound
        : false,
  };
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

  // Regra: A11 Decisão #5a — no deploy em `balanced_auto + pre_deploy`, a trava definitiva é sempre aplicada automaticamente
  const effectiveIsDrawLocked =
    isDrawLockedEffective !== undefined
      ? isDrawLockedEffective
      : isPreDeployAuto
        ? true
        : false;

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

  const normalizedClubAssignment = normalizeClubAssignmentPolicyForContext({
    policy: identity.clubAssignment,
    leaguesCount: sortedLeagues.length,
    hasPreDeployAutoRoster: isPreDeployAuto,
  });

  const isPostDeployBalancedAuto =
    snapshot.step5.draftMode === "balanced_auto" &&
    snapshot.step5.executionTiming === "post_deploy";
  const effectiveAllowPostDeployReroll =
    isPostDeployBalancedAuto && snapshot.step5.allowPostDeployReroll;
  const openingBidMode = resolveEffectiveOpeningBidMode(snapshot.step5);
  const trimmedConnectionType = identity.connectionType.trim() || null;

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
      connectionType: trimmedConnectionType,
      timezone: snapshot.step2.timezone,
      description: identity.description.trim(),
      visibility: identity.visibility,
      launchMode: identity.launchMode,
    },
    clubAssignment: normalizedClubAssignment,
    baseSetup: {
      optSnapshotId: snapshot.step1.optSnapshotId ?? null,
      optFileName: snapshot.step1.optFileName,
      optStatus: snapshot.step1.optStatus,
      positionCounts: { ...snapshot.step1.positionCounts },
      selectedClubIds: [...snapshot.step1.selectedClubIds],
      selectedPlayerIds: [...snapshot.step1.selectedPlayerIds],
      selectedPlayersCount: snapshot.step1.selectedPlayerIds.length,
      overallRules: snapshot.step1.overallRules.map((rule) => ({
        id: rule.id,
        range: { min: rule.range.min, max: rule.range.max },
        quantity: rule.quantity,
      })),
      preAllocatedPlayers: snapshot.step1.preAllocatedPlayers.map((item) => ({
        playerId: item.playerId,
        allocatedClubId: item.allocatedClubId,
      })),
      preAllocatedPlayersCount: snapshot.step1.preAllocatedPlayers.length,
    },
    competitions: {
      timezone: snapshot.step2.timezone,
      leaguesCount: sortedLeagues.length,
      cupsCount: snapshot.step2.cups.length,
      leagues: sortedLeagues.map((league) => ({
        id: league.id,
        name: league.name.trim(),
        acronym: league.acronym.trim(),
        divisionLevel: league.divisionLevel,
        clubsCount: league.clubsCount,
        clubIds: [...league.clubIds],
        color: league.color,
        leagueFormat: league.leagueFormat,
        matchFormat: league.format,
        alternateHomeAway: league.alternateHomeAway,
        knockoutQualifiers:
          league.leagueFormat === "points_knockout"
            ? league.knockoutQualifiers
            : null,
        knockoutLegs:
          league.leagueFormat === "points_knockout" ? league.knockoutLegs : null,
        knockoutFinalLegs:
          league.leagueFormat === "points_knockout"
            ? league.knockoutFinalLegs
            : null,
        knockoutTiebreak:
          league.leagueFormat === "points_knockout"
            ? league.knockoutTiebreak
            : null,
        knockoutAwayGoalsRule:
          league.leagueFormat === "points_knockout"
            ? league.knockoutAwayGoalsRule
            : null,
        knockoutThirdPlaceMatch:
          league.leagueFormat === "points_knockout"
            ? league.knockoutThirdPlaceMatch
            : null,
        pointsWin: league.pointsWin,
        pointsDraw: league.pointsDraw,
        pointsLoss: league.pointsLoss,
        tiebreakers: getActiveTiebreakerIds(league.tiebreakers),
        promotionSlots: league.promotionSlots,
        promotionDestinationId: league.promotionDestinationId,
        relegationSlots: league.relegationSlots,
        relegationDestinationId: league.relegationDestinationId,
        scheduleConfig: buildScheduleSummary(
          league,
          calculateLeagueTotalCycles({
            clubsCount: league.clubsCount,
            format: league.format,
            leagueFormat: league.leagueFormat,
            knockoutQualifiers: league.knockoutQualifiers,
            knockoutLegs: league.knockoutLegs,
            knockoutFinalLegs: league.knockoutFinalLegs,
          }),
        ),
      })),
      cups: snapshot.step2.cups.map((cup) => {
        const missingEval = evaluateCupMissingOrigins(
          cup,
          sortedLeagues,
          snapshot.step2.cups,
        );
        const totalCycles = calculateCupTotalCycles({
          cupFormat: cup.cupFormat,
          totalSlots: cup.totalSlots,
          groupsCount: cup.groupsCount,
          advancePerGroup: cup.advancePerGroup,
          groupStageMatchFormat: cup.groupStageMatchFormat,
          leagueStageQualifiers: cup.leagueStageQualifiers,
          qualificationRules: cup.qualificationRules,
          knockoutLegs: cup.knockoutLegs,
          finalLegs: cup.finalLegs,
        });

        return {
          id: cup.id,
          name: cup.name.trim(),
          acronym: cup.acronym.trim(),
          category: cup.category,
          color: cup.color,
          cupFormat: cup.cupFormat,
          totalSlots: cup.totalSlots,
          groupsCount:
            cup.cupFormat === "groups_knockout" ? cup.groupsCount : null,
          advancePerGroup:
            cup.cupFormat === "groups_knockout" ? cup.advancePerGroup : null,
          groupStageMatchFormat:
            cup.cupFormat !== "knockout" ? cup.groupStageMatchFormat : null,
          leagueStageQualifiers:
            cup.cupFormat === "league_knockout"
              ? cup.leagueStageQualifiers
              : null,
          pointsWin: cup.cupFormat !== "knockout" ? cup.pointsWin : null,
          pointsDraw: cup.cupFormat !== "knockout" ? cup.pointsDraw : null,
          pointsLoss: cup.cupFormat !== "knockout" ? cup.pointsLoss : null,
          knockoutLegs: cup.knockoutLegs,
          finalLegs: cup.finalLegs,
          knockoutTiebreak: cup.knockoutTiebreak,
          awayGoalsRule: cup.awayGoalsRule,
          seedingMode: cup.seedingMode,
          thirdPlaceMatch: cup.thirdPlaceMatch,
          missingOriginContingency: missingEval.hasPendingOrigins
            ? cup.missingOriginContingency
            : null,
          tiebreakers:
            cup.cupFormat !== "knockout"
              ? getActiveTiebreakerIds(cup.tiebreakers)
              : [],
          qualificationRules: cup.qualificationRules.map((rule, ruleIndex) => {
            const trimmedSourceId = rule.sourceCompetitionId.trim();
            const resolvedSlotsCount =
              rule.sourceType === "all_federation"
                ? totalFederationClubsCount
                : rule.sourceType === "league_all"
                  ? (leagueClubsCountById.get(trimmedSourceId) ??
                    rule.slotsCount)
                  : rule.slotsCount;
            return {
              sourceType: rule.sourceType,
              sourceCompetitionId:
                rule.sourceType === "all_federation" ||
                rule.sourceType === "manual_invite"
                  ? null
                  : trimmedSourceId || null,
              positionFrom:
                rule.sourceType === "league_positions" ? rule.positionFrom : 1,
              slotsCount: resolvedSlotsCount,
              entryStage:
                cup.cupFormat === "knockout" ? "initial" : rule.entryStage,
              priority: ruleIndex,
            };
          }),
          scheduleConfig: buildScheduleSummary(cup, totalCycles),
        };
      }),
    },
    finances: {
      ...snapshot.step3,
      currencySymbol: snapshot.step3.currencySymbol.trim() || "€",
    },
    operations: {
      ...snapshot.step4,
      transferWindows:
        snapshot.step4.windowRegime === "fixed_windows"
          ? snapshot.step4.transferWindows.map((win) => ({ ...win }))
          : [],
    },
    draft: {
      engineVersion: DRAFT_ENGINE_VERSION,
      configVersion: snapshot.step5.configVersion ?? DRAFT_CONFIG_VERSION,
      draftMode: snapshot.step5.draftMode,
      executionTiming: snapshot.step5.executionTiming,
      allowPostDeployReroll: effectiveAllowPostDeployReroll,
      maxPostDeployRerolls: effectiveAllowPostDeployReroll
        ? snapshot.step5.maxPostDeployRerolls
        : 0,
      clubOrderMode: snapshot.step5.clubOrderMode,
      divisionPriority: snapshot.step5.divisionPriority,
      manualClubOrder: [...snapshot.step5.manualClubOrder],
      balanceOvrEnabled: snapshot.step5.balanceOvrEnabled,
      maxOvrSpreadTenths: snapshot.step5.maxOvrSpreadTenths,
      surplusPolicy: snapshot.step5.surplusPolicy,
      pickTimerSeconds: snapshot.step5.pickTimerSeconds,
      timeoutPolicy: snapshot.step5.timeoutPolicy,
      openingBidMode,
      fixedOpeningBid:
        openingBidMode === "fixed"
          ? (snapshot.step5.fixedOpeningBid ?? DEFAULT_FIXED_OPENING_BID)
          : null,
      openingBidOvrPercent:
        openingBidMode === "ovr_reference_pct"
          ? (snapshot.step5.openingBidOvrPercent ??
            DEFAULT_OPENING_BID_OVR_PERCENT)
          : null,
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
