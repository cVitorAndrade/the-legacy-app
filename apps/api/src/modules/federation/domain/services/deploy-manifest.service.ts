import { createHash } from 'crypto';
import type {
  AuctionOpenerRole,
  BalanceVisibility,
  BidIncrementMode,
  BudgetMode,
  CanonicalSalaryBillingCycle,
  CardCountScope,
  ClubDrawMode,
  CompetitionIndividualPrizeOverride,
  CompetitionMatchBonusOverride,
  ConflictResolverRole,
  ContractDraftClubOrderMode,
  ContractDraftDivisionPriority,
  ContractDraftExecutionTiming,
  ContractDraftMode,
  ContractDraftTimeoutPolicy,
  ContractOpeningBidMode,
  CupCategory,
  CupFormat,
  CupSeedingMode,
  CurrencyPresetId,
  DeadlineExpireAction,
  DirectProposalApprovalMode,
  DivisionPositionPrizeTier,
  KnockoutLegsFormat,
  KnockoutTiebreakMode,
  LeagueFormat,
  LeagueMatchFormat,
  LoanSalaryPayer,
  MinTransferPriceMode,
  MissingOriginContingency,
  NegativeBalanceMode,
  OvrReferenceValueTier,
  OvrSalaryTier,
  PlayerRatingsMode,
  PlayerReleaseRefundMode,
  PrizePayoutTiming,
  QualificationEntryStage,
  QualificationSourceType,
  ResultApprovalMode,
  ResultDetailLevel,
  ResultRegisterMode,
  RoundDateModel,
  SalaryCapExceedAction,
  SeasonRolloverMode,
  StartTrigger,
  SurplusPolicy,
  TrainingDurationMultiplier,
  TrainingProgressMode,
  TransferWindowRegime,
  Weekday,
  WindowBoundaryType,
  YellowCardResetMode,
} from '@repo/contracts';
import {
  DEFAULT_FEDERATION_TIMEZONE,
  WEEKDAYS,
  hasCupSemifinals,
} from '@repo/contracts';
import {
  ClubAssignmentPolicy,
  FederationVisibility,
} from 'src/modules/federation/domain/enums/federation.enum';
import { FederationLaunchMode } from 'src/shared/domain/enums/federation-launch-mode.enum';
import { JsonObject, JsonValue } from 'src/shared/domain/types/json.type';

const FORBIDDEN_JSON_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

const WEEKDAY_LABELS_PT: Record<Weekday, string> = {
  mon: 'Seg',
  tue: 'Ter',
  wed: 'Qua',
  thu: 'Qui',
  fri: 'Sex',
  sat: 'Sáb',
  sun: 'Dom',
};

export const DEPLOY_MANIFEST_VERSION = 2;

export function isForbiddenObjectKey(key: string): boolean {
  return FORBIDDEN_JSON_KEYS.has(key) || FORBIDDEN_JSON_KEYS.has(key.trim());
}

function setSafeProperty<T>(
  target: Record<string, T>,
  key: string,
  value: T,
): void {
  if (isForbiddenObjectKey(key)) {
    return;
  }
  Object.defineProperty(target, key, {
    value,
    enumerable: true,
    writable: true,
    configurable: true,
  });
}

export interface ManifestScheduleConfigInput {
  startTrigger?: StartTrigger;
  startDateTime?: string | null;
  startReferenceCompetitionId?: string | null;
  startReferenceCompetitionIds?: readonly string[];
  startAfterRound?: number | null;
  roundDateModel?: RoundDateModel;
  roundDurationDays?: number | null;
  roundOpeningWeekdays?: readonly Weekday[];
  autoOpenNextRound?: boolean;
}

export interface ManifestLeagueInput {
  id: string;
  name: string;
  acronym: string;
  divisionLevel: number;
  clubsCount: number;
  clubIds?: readonly string[];
  color: string;
  leagueFormat: LeagueFormat;
  format: LeagueMatchFormat;
  alternateHomeAway?: boolean;
  knockoutQualifiers?: number;
  knockoutLegs?: KnockoutLegsFormat;
  knockoutFinalLegs?: KnockoutLegsFormat;
  knockoutTiebreak?: KnockoutTiebreakMode;
  knockoutAwayGoalsRule?: boolean;
  knockoutThirdPlaceMatch?: boolean;
  pointsWin?: number;
  pointsDraw?: number;
  pointsLoss?: number;
  tiebreakers?: readonly string[];
  promotionSlots?: number;
  promotionDestinationId?: string;
  relegationSlots?: number;
  relegationDestinationId?: string;
  scheduleConfig?: ManifestScheduleConfigInput;
}

export interface ManifestCupQualificationInput {
  sourceType: QualificationSourceType;
  sourceCompetitionId?: string | null;
  positionFrom: number;
  slotsCount: number;
  entryStage: QualificationEntryStage;
  priority?: number;
}

export interface ManifestCupInput {
  id: string;
  name: string;
  acronym: string;
  category: CupCategory;
  color: string;
  totalSlots: number;
  cupFormat: CupFormat;
  groupsCount?: number;
  advancePerGroup?: number;
  groupStageMatchFormat?: LeagueMatchFormat;
  leagueStageQualifiers?: number;
  pointsWin?: number;
  pointsDraw?: number;
  pointsLoss?: number;
  knockoutLegs?: KnockoutLegsFormat;
  finalLegs?: KnockoutLegsFormat;
  knockoutTiebreak?: KnockoutTiebreakMode;
  awayGoalsRule?: boolean;
  seedingMode?: CupSeedingMode;
  thirdPlaceMatch?: boolean;
  tiebreakers?: readonly string[];
  missingOriginContingency?: MissingOriginContingency;
  qualificationRules?: readonly ManifestCupQualificationInput[];
  scheduleConfig?: ManifestScheduleConfigInput;
}

export interface ManifestCupPrizeInput {
  enabled: boolean;
  championAmount: number;
  runnerUpAmount?: number | null;
  semifinalistAmount?: number | null;
}

export interface ManifestFinancesInput {
  budgetMode: BudgetMode;
  singleBudget?: number;
  divisionBudgets?: Record<string, number>;
  clubBudgets?: Record<string, number>;
  currencyPreset: CurrencyPresetId;
  currencySymbol: string;
  seasonRolloverMode: SeasonRolloverMode;
  seasonInjection?: number | null;
  balanceCap?: number | null;
  divisionMovementAdjustmentEnabled: boolean;
  promotionBonus: number;
  relegationPenalty: number;
  reserveBalanceOnBid: boolean;
  negativeBalanceMode: NegativeBalanceMode;
  negativeBalanceLimit: number;
  salariesEnabled: boolean;
  ovrSalaryTiers: readonly OvrSalaryTier[];
  salaryBillingCycle: CanonicalSalaryBillingCycle;
  loanSalaryPayer: LoanSalaryPayer;
  salaryCapEnabled: boolean;
  salaryCapAmount: number;
  salaryCapExceedAction: SalaryCapExceedAction;
  salaryCapFineAmount: number;
  salaryCapPointsDeduction: number;
  winBonusEnabled: boolean;
  winBonusAmount: number;
  drawBonusEnabled: boolean;
  drawBonusAmount: number;
  goalScoredBonusEnabled: boolean;
  goalScoredBonusAmount: number;
  cleanSheetBonusEnabled: boolean;
  cleanSheetBonusAmount: number;
  lossPenaltyEnabled: boolean;
  lossPenaltyAmount: number;
  matchBonusAppliesTo: {
    leagues: boolean;
    cups: boolean;
  };
  matchBonusOverridesByCompetition?: Record<
    string,
    CompetitionMatchBonusOverride
  >;
  positionPrizesEnabled: boolean;
  positionPrizesByDivision?: Record<string, DivisionPositionPrizeTier[]>;
  cupPrizesEnabled: boolean;
  cupPrizesByCup?: Record<string, ManifestCupPrizeInput>;
  topScorerPrizeEnabled: boolean;
  topScorerPrizeAmount: number;
  bestGoalkeeperPrizeEnabled: boolean;
  bestGoalkeeperPrizeAmount: number;
  fairPlayPrizeEnabled: boolean;
  fairPlayPrizeAmount: number;
  topAssisterPrizeEnabled: boolean;
  topAssisterPrizeAmount: number;
  mostMotmsPrizeEnabled: boolean;
  mostMotmsPrizeAmount: number;
  highestAvgRatingPrizeEnabled: boolean;
  highestAvgRatingPrizeAmount: number;
  individualPrizeOverridesByCompetition?: Record<
    string,
    CompetitionIndividualPrizeOverride
  >;
  prizePayoutTiming: PrizePayoutTiming;
  balanceVisibility: BalanceVisibility;
  manualAdminAdjustmentEnabled: boolean;
  marketPurchaseTaxEnabled: boolean;
  marketPurchaseTaxPercent: number;
  playerReleaseRefundMode: PlayerReleaseRefundMode;
  playerReleaseRefundPercent: number;
  ovrReferenceValueEnabled: boolean;
  ovrReferenceValueTiers: readonly OvrReferenceValueTier[];
  fixedRoundRevenueEnabled: boolean;
  fixedRoundRevenueAmount: number;
  negativeBalanceRoundFineEnabled: boolean;
  negativeBalanceRoundFineAmount: number;
}

export interface ManifestTransferWindowInput {
  id: string;
  name: string;
  openType: WindowBoundaryType;
  openDateTime?: string | null;
  openCompetitionId?: string | null;
  openRound?: number | null;
  closeType: WindowBoundaryType;
  closeDateTime?: string | null;
  closeCompetitionId?: string | null;
  closeRound?: number | null;
}

export interface ManifestOperationsInput {
  registerMode: ResultRegisterMode;
  autoConfirmMatchingScore: boolean;
  resultDetailLevel: ResultDetailLevel;
  playerRatingsMode: PlayerRatingsMode;
  technicalStatsEnabled: boolean;
  requireScoreScreenshot: boolean;
  approvalMode: ResultApprovalMode;
  autoApprovalHours: number;
  conflictResolver: ConflictResolverRole;
  postRoundGraceHours: number;
  expireAction: DeadlineExpireAction;
  expireExtendHours: number;
  earlyWarningEnabled: boolean;
  earlyWarningHours: number;
  woDefaultWinnerGoals: number;
  woFineEnabled: boolean;
  woFineAmount: number;
  woSeasonLimitEnabled: boolean;
  woSeasonLimitCount: number;
  cardCountScope: CardCountScope;
  yellowCardSuspensionEnabled: boolean;
  yellowCardsThreshold: number;
  yellowCardResetMode: YellowCardResetMode;
  yellowCardResetRounds: number;
  redCardSuspensionEnabled: boolean;
  redCardSuspensionMatches: number;
  trainingEnabled: boolean;
  trainingProgressBy: TrainingProgressMode;
  trainingAllowStats: boolean;
  trainingAllowSpecialSkills: boolean;
  trainingAllowPositions: boolean;
  trainingDurationMultiplier: TrainingDurationMultiplier;
  trainingClubSlotLimit: number;
  maxAttributeCap: number;
  auctionOpenerRole: AuctionOpenerRole;
  directProposalsEnabled: boolean;
  directProposalApprovalMode: DirectProposalApprovalMode;
  directProposalResponseHours: number;
  allowCounterProposals: boolean;
  allowPlayerSwaps: boolean;
  minTransferPriceMode: MinTransferPriceMode;
  minTransferPriceFixedAmount: number;
  minTransferPriceOvrPercent: number;
  windowRegime: TransferWindowRegime;
  transferWindows: readonly ManifestTransferWindowInput[];
  windowTransferLimitsEnabled: boolean;
  maxIncomingPerWindow: number;
  maxOutgoingPerWindow: number;
  auctionDefaultDurationHours: number;
  auctionMinIncrementMode: BidIncrementMode;
  auctionMinIncrementFixedAmount: number;
  auctionMinIncrementPercent: number;
  auctionHiddenReserveEnabled: boolean;
  auctionAntiSnipingEnabled: boolean;
  auctionAntiSnipingWindowMinutes: number;
  auctionAntiSnipingExtensionMinutes: number;
  loansEnabled: boolean;
  loanMaxDurationRounds: number;
  loanOriginCanRecall: boolean;
}

export interface ManifestDraftInput {
  engineVersion: string;
  configVersion?: number;
  draftMode: ContractDraftMode;
  executionTiming: ContractDraftExecutionTiming;
  seed: string;
  isDrawLocked: boolean;
  allowPostDeployReroll: boolean;
  maxPostDeployRerolls: number;
  balanceOvrEnabled: boolean;
  maxOvrSpreadTenths: number;
  clubOrderMode: ContractDraftClubOrderMode;
  divisionPriority: ContractDraftDivisionPriority;
  manualClubOrder: readonly string[];
  surplusPolicy: SurplusPolicy;
  pickTimerSeconds: number;
  timeoutPolicy: ContractDraftTimeoutPolicy;
  openingBidMode?: ContractOpeningBidMode;
  fixedOpeningBid?: number;
  openingBidOvrPercent?: number;
  minBidIncrement?: number;
  auctionLotTimerSeconds?: number;
  auctionAntiSnipingWindowSec?: number;
  auctionAntiSnipingExtensionSec?: number;
}

export interface CanonicalManifestBuildInput {
  identity: {
    name: string;
    slug: string;
    seasonName: string;
    patchLabel: string;
    description?: string;
    visibility: FederationVisibility;
    launchMode: FederationLaunchMode;
    timezone?: string;
    connectionType?: string | null;
  };
  clubAssignment: ClubAssignmentPolicy;
  optSnapshot: {
    id: string;
    sha256: string;
    platform: string;
  };
  setup: {
    positionCounts: {
      goalkeepers: number;
      defenders: number;
      midfielders: number;
      forwards: number;
    };
    selectedClubIds: readonly string[];
    selectedPlayerIds: readonly string[];
    overallRules: ReadonlyArray<{
      id: string;
      range: { min: number; max: number };
      quantity: number;
    }>;
    preAllocatedPlayers: ReadonlyArray<{
      playerId: string;
      allocatedClubId: string;
    }>;
  };
  leagues: readonly ManifestLeagueInput[];
  cups: readonly ManifestCupInput[];
  finances: ManifestFinancesInput;
  operations: ManifestOperationsInput;
  draft: ManifestDraftInput;
  effectiveIsDrawLocked: boolean;
}

export interface CanonicalDeployManifestResult {
  manifestSnapshot: JsonObject;
  manifestFingerprint: string;
}

export interface TranslateSeasonConfigsInput {
  snapshotId: string;
  positionCounts: {
    goalkeepers: number;
    defenders: number;
    midfielders: number;
    forwards: number;
  };
  overallRules: ReadonlyArray<{
    id: string;
    range: { min: number; max: number };
    quantity: number;
  }>;
  selectedClubs: ReadonlyArray<{
    sourceClubId: string;
    optClubIndex: number;
    clubUuid: string;
  }>;
  selectedPlayers: ReadonlyArray<{
    sourcePlayerId: string;
    optPlayerId: number;
    playerUuid: string;
  }>;
  preAllocatedPlayers: ReadonlyArray<{
    playerId: string;
    allocatedClubId: string;
  }>;
  leagues: readonly ManifestLeagueInput[];
  cups: readonly ManifestCupInput[];
  competitionIdByTempId: ReadonlyMap<string, string>;
  seriesIdByTempId: ReadonlyMap<string, string>;
  finances: ManifestFinancesInput;
  operations: ManifestOperationsInput;
  draft: ManifestDraftInput;
  effectiveIsDrawLocked: boolean;
}

export interface TranslatedSeasonConfigs {
  setupConfig: JsonObject;
  financesConfig: JsonObject;
  operationsConfig: JsonObject;
  draftConfig: JsonObject;
}

export function toSafeJsonValue(value: unknown): JsonValue | undefined {
  if (
    value === null ||
    typeof value === 'string' ||
    typeof value === 'number' ||
    typeof value === 'boolean'
  ) {
    return value;
  }
  if (Array.isArray(value)) {
    const items: JsonValue[] = [];
    for (const entry of value) {
      const serialized = toSafeJsonValue(entry);
      if (serialized !== undefined) {
        items.push(serialized);
      }
    }
    return items;
  }
  if (typeof value === 'object') {
    const out: JsonObject = {};
    for (const [key, entry] of Object.entries(value)) {
      if (isForbiddenObjectKey(key)) {
        continue;
      }
      const serialized = toSafeJsonValue(entry);
      if (serialized !== undefined) {
        setSafeProperty(out, key, serialized);
      }
    }
    return out;
  }
  return undefined;
}

export function toSafeJsonObject(value: object): JsonObject {
  const serialized = toSafeJsonValue(value);
  return serialized &&
    typeof serialized === 'object' &&
    !Array.isArray(serialized)
    ? serialized
    : {};
}

function sortJsonKeysDeep(value: JsonValue): JsonValue {
  if (
    value === null ||
    typeof value === 'string' ||
    typeof value === 'number' ||
    typeof value === 'boolean'
  ) {
    return value;
  }
  if (Array.isArray(value)) {
    return value.map((item) => sortJsonKeysDeep(item));
  }
  const sortedKeys = Object.keys(value).sort((a, b) =>
    a < b ? -1 : a > b ? 1 : 0,
  );
  const out: JsonObject = {};
  for (const key of sortedKeys) {
    if (isForbiddenObjectKey(key)) {
      continue;
    }
    setSafeProperty(out, key, sortJsonKeysDeep(value[key]));
  }
  return out;
}

export function canonicalJsonStringify(value: JsonValue): string {
  return JSON.stringify(sortJsonKeysDeep(value));
}

export function computeSha256Hex(input: string): string {
  return createHash('sha256').update(input, 'utf8').digest('hex');
}

/**
 * Regra: FED-MEM-02, FED-MEM-05, A11-10, A11-16 — normaliza política de vínculo de clube
 * removendo flags contraditórias para o modo ativo, nº de divisões e timing de draft.
 */
export function normalizeClubAssignmentPolicy(
  policy: ClubAssignmentPolicy,
  context: {
    leaguesCount: number;
    hasPreDeployAutoRoster: boolean;
  },
): ClubAssignmentPolicy {
  const hasMultipleDivisions = context.leaguesCount > 1;
  const isClubDraw = policy.mode === 'club_draw';
  const isSelfPick = policy.mode === 'self_pick';
  const isAdminAssign = policy.mode === 'admin_assign';

  let drawMode: ClubDrawMode | undefined;
  let respectDivisionsOnDraw = false;

  if (isClubDraw) {
    if (!hasMultipleDivisions) {
      drawMode = 'random_all';
      respectDivisionsOnDraw = false;
    } else {
      drawMode =
        policy.drawMode ??
        (policy.respectDivisionsOnDraw
          ? 'division_pots'
          : 'top_down_divisions');
      respectDivisionsOnDraw = drawMode === 'division_pots';
    }
  }

  return {
    mode: policy.mode,
    allowPreferenceList: isAdminAssign ? policy.allowPreferenceList : false,
    hidePreDrawnRoster:
      isSelfPick && context.hasPreDeployAutoRoster
        ? policy.hidePreDrawnRoster
        : false,
    respectDivisionsOnDraw,
    allowWaitlistWhenFull: policy.allowWaitlistWhenFull,
    allowSpectatorOrAdminWithoutClub: policy.allowSpectatorOrAdminWithoutClub,
    ...(drawMode !== undefined ? { drawMode } : {}),
  };
}

/**
 * Regra: CMP-CAL-02, A07-05, A11-08 — deriva scheduleCadence deterministicamente da liga principal (divisionLevel === 1).
 */
export function deriveScheduleCadence(
  scheduleConfig?: ManifestScheduleConfigInput | null,
): string {
  if (!scheduleConfig || !scheduleConfig.roundDateModel) {
    return 'Sem datas fixas';
  }

  if (scheduleConfig.roundDateModel === 'manual') {
    return 'Manual por rodada';
  }

  if (scheduleConfig.roundDateModel === 'none') {
    return 'Sem datas fixas';
  }

  if (scheduleConfig.roundDateModel === 'fixed') {
    const days = scheduleConfig.roundDurationDays;
    if (typeof days === 'number' && Number.isInteger(days) && days >= 1) {
      if (days === 1) return 'Diário';
      if (days === 7) return 'Semanal (7d)';
      if (days === 14) return 'Quinzenal (14d)';
      return `A cada ${days} dias`;
    }
    return 'Ciclo fixo';
  }

  const rawWeekdays = scheduleConfig.roundOpeningWeekdays ?? [];
  const weekdaySet = new Set<Weekday>(rawWeekdays);
  const orderedWeekdays = WEEKDAYS.filter((day) => weekdaySet.has(day));
  if (orderedWeekdays.length === 0) {
    return 'Recorrente';
  }
  if (orderedWeekdays.length === WEEKDAYS.length) {
    return 'Diário';
  }
  if (orderedWeekdays.length === 1) {
    return `Semanal (${WEEKDAY_LABELS_PT[orderedWeekdays[0]]})`;
  }
  return `Recorrente (${orderedWeekdays
    .map((day) => WEEKDAY_LABELS_PT[day])
    .join(', ')})`;
}

/**
 * Regra: CMP-FMT-01, T02-08 — deriva formatLabel a partir das competições reais configuradas
 * (refletindo pontos corridos, Mata-Mata Final, divisões e copas).
 */
export function deriveFederationFormatLabel(
  leagues: ReadonlyArray<Pick<ManifestLeagueInput, 'leagueFormat'>>,
  cups: ReadonlyArray<unknown>,
): string {
  const hasPointsKnockout = leagues.some(
    (league) => league.leagueFormat === 'points_knockout',
  );
  const allPointsKnockout =
    leagues.length > 0 &&
    leagues.every((league) => league.leagueFormat === 'points_knockout');

  let base: string;
  if (allPointsKnockout) {
    base =
      leagues.length > 1
        ? `Liga + Mata-Mata (${leagues.length} Div.)`
        : 'Liga + Mata-Mata';
  } else if (hasPointsKnockout) {
    base =
      leagues.length > 1
        ? `Master Liga (Mista, ${leagues.length} Div.)`
        : 'Liga + Mata-Mata';
  } else {
    base =
      leagues.length > 1
        ? `Master Liga (${leagues.length} Div.)`
        : 'Master Liga';
  }

  if (cups.length === 1) {
    return `${base} + 1 Copa`;
  }
  if (cups.length > 1) {
    return `${base} + ${cups.length} Copas`;
  }
  return base;
}

function normalizeUtcIsoString(
  value: string | null | undefined,
): string | null {
  if (!value) return null;
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    return value;
  }
  return parsed.toISOString();
}

function buildSafeMappedRecord<T, R>(
  source: Record<string, T> | undefined,
  resolveKey: (trimmedKey: string) => string | undefined,
  mapValue: (trimmedKey: string, value: T) => R,
): Record<string, R> | undefined {
  if (!source) return undefined;
  const out: Record<string, R> = {};
  for (const [rawKey, value] of Object.entries(source)) {
    const trimmedKey = rawKey.trim();
    if (!trimmedKey || isForbiddenObjectKey(trimmedKey)) {
      continue;
    }
    const targetKey = resolveKey(trimmedKey);
    if (!targetKey || isForbiddenObjectKey(targetKey)) {
      continue;
    }
    setSafeProperty(out, targetKey, mapValue(trimmedKey, value));
  }
  return out;
}

function mapMatchBonusOverride(
  ov: CompetitionMatchBonusOverride,
): CompetitionMatchBonusOverride {
  return {
    mode: ov.mode,
    winBonusEnabled: ov.winBonusEnabled,
    winBonusAmount: ov.winBonusAmount,
    drawBonusEnabled: ov.drawBonusEnabled,
    drawBonusAmount: ov.drawBonusAmount,
    goalScoredBonusEnabled: ov.goalScoredBonusEnabled,
    goalScoredBonusAmount: ov.goalScoredBonusAmount,
    cleanSheetBonusEnabled: ov.cleanSheetBonusEnabled,
    cleanSheetBonusAmount: ov.cleanSheetBonusAmount,
    lossPenaltyEnabled: ov.lossPenaltyEnabled,
    lossPenaltyAmount: ov.lossPenaltyAmount,
  };
}

function mapIndividualPrizeOverride(
  ov: CompetitionIndividualPrizeOverride,
): CompetitionIndividualPrizeOverride {
  return {
    mode: ov.mode,
    topScorerPrizeEnabled: ov.topScorerPrizeEnabled,
    topScorerPrizeAmount: ov.topScorerPrizeAmount,
    bestGoalkeeperPrizeEnabled: ov.bestGoalkeeperPrizeEnabled,
    bestGoalkeeperPrizeAmount: ov.bestGoalkeeperPrizeAmount,
    fairPlayPrizeEnabled: ov.fairPlayPrizeEnabled,
    fairPlayPrizeAmount: ov.fairPlayPrizeAmount,
    topAssisterPrizeEnabled: ov.topAssisterPrizeEnabled,
    topAssisterPrizeAmount: ov.topAssisterPrizeAmount,
    mostMotmsPrizeEnabled: ov.mostMotmsPrizeEnabled,
    mostMotmsPrizeAmount: ov.mostMotmsPrizeAmount,
    highestAvgRatingPrizeEnabled: ov.highestAvgRatingPrizeEnabled,
    highestAvgRatingPrizeAmount: ov.highestAvgRatingPrizeAmount,
  };
}

/**
 * Regra: seguranca-de-aplicacao (sem mass assignment) — mapeia campo a campo o bloco Finances
 * eliminando propriedades extras desconhecidas e limpando coleções inativas.
 */
function buildExplicitFinancesPayload(params: {
  finances: ManifestFinancesInput;
  divisionBudgets?: Record<string, number>;
  clubBudgets?: Record<string, number>;
  matchBonusOverridesByCompetition?: Record<
    string,
    CompetitionMatchBonusOverride
  >;
  positionPrizesByDivision?: Record<string, DivisionPositionPrizeTier[]>;
  cupPrizesByCup?: Record<string, ManifestCupPrizeInput>;
  individualPrizeOverridesByCompetition?: Record<
    string,
    CompetitionIndividualPrizeOverride
  >;
  includeActiveBonusCount?: boolean;
}): Record<string, unknown> {
  const { finances } = params;
  const activeBonusCount = [
    finances.winBonusEnabled,
    finances.drawBonusEnabled,
    finances.goalScoredBonusEnabled,
    finances.cleanSheetBonusEnabled,
    finances.lossPenaltyEnabled,
  ].filter(Boolean).length;

  return {
    budgetMode: finances.budgetMode,
    singleBudget:
      finances.budgetMode === 'single_value'
        ? finances.singleBudget
        : undefined,
    divisionBudgets: params.divisionBudgets,
    clubBudgets: params.clubBudgets,
    currencyPreset: finances.currencyPreset,
    currencySymbol: finances.currencySymbol.trim(),
    seasonRolloverMode: finances.seasonRolloverMode,
    seasonInjection: finances.seasonInjection ?? null,
    balanceCap: finances.balanceCap ?? null,
    divisionMovementAdjustmentEnabled:
      finances.divisionMovementAdjustmentEnabled,
    promotionBonus: finances.divisionMovementAdjustmentEnabled
      ? finances.promotionBonus
      : 0,
    relegationPenalty: finances.divisionMovementAdjustmentEnabled
      ? finances.relegationPenalty
      : 0,
    reserveBalanceOnBid: finances.reserveBalanceOnBid,
    negativeBalanceMode: finances.negativeBalanceMode,
    negativeBalanceLimit:
      finances.negativeBalanceMode === 'allow_up_to_limit'
        ? finances.negativeBalanceLimit
        : 0,
    salariesEnabled: finances.salariesEnabled,
    ovrSalaryTiers: finances.salariesEnabled
      ? finances.ovrSalaryTiers.map((tier) => ({
          id: tier.id.trim(),
          minOverall: tier.minOverall,
          maxOverall: tier.maxOverall,
          salaryPerRound: tier.salaryPerRound,
        }))
      : [],
    salaryBillingCycle: finances.salaryBillingCycle,
    loanSalaryPayer: finances.loanSalaryPayer,
    salaryCapEnabled: finances.salaryCapEnabled,
    salaryCapAmount: finances.salaryCapEnabled ? finances.salaryCapAmount : 0,
    salaryCapExceedAction: finances.salaryCapExceedAction,
    salaryCapFineAmount:
      finances.salaryCapEnabled && finances.salaryCapExceedAction === 'fine'
        ? finances.salaryCapFineAmount
        : 0,
    salaryCapPointsDeduction:
      finances.salaryCapEnabled &&
      finances.salaryCapExceedAction === 'points_deduction'
        ? finances.salaryCapPointsDeduction
        : 0,
    winBonusEnabled: finances.winBonusEnabled,
    winBonusAmount: finances.winBonusEnabled ? finances.winBonusAmount : 0,
    drawBonusEnabled: finances.drawBonusEnabled,
    drawBonusAmount: finances.drawBonusEnabled ? finances.drawBonusAmount : 0,
    goalScoredBonusEnabled: finances.goalScoredBonusEnabled,
    goalScoredBonusAmount: finances.goalScoredBonusEnabled
      ? finances.goalScoredBonusAmount
      : 0,
    cleanSheetBonusEnabled: finances.cleanSheetBonusEnabled,
    cleanSheetBonusAmount: finances.cleanSheetBonusEnabled
      ? finances.cleanSheetBonusAmount
      : 0,
    lossPenaltyEnabled: finances.lossPenaltyEnabled,
    lossPenaltyAmount: finances.lossPenaltyEnabled
      ? finances.lossPenaltyAmount
      : 0,
    matchBonusAppliesTo: {
      leagues: finances.matchBonusAppliesTo.leagues,
      cups: finances.matchBonusAppliesTo.cups,
    },
    matchBonusOverridesByCompetition: params.matchBonusOverridesByCompetition,
    positionPrizesEnabled: finances.positionPrizesEnabled,
    positionPrizesByDivision: finances.positionPrizesEnabled
      ? params.positionPrizesByDivision
      : undefined,
    cupPrizesEnabled: finances.cupPrizesEnabled,
    cupPrizesByCup: finances.cupPrizesEnabled
      ? params.cupPrizesByCup
      : undefined,
    topScorerPrizeEnabled: finances.topScorerPrizeEnabled,
    topScorerPrizeAmount: finances.topScorerPrizeEnabled
      ? finances.topScorerPrizeAmount
      : 0,
    bestGoalkeeperPrizeEnabled: finances.bestGoalkeeperPrizeEnabled,
    bestGoalkeeperPrizeAmount: finances.bestGoalkeeperPrizeEnabled
      ? finances.bestGoalkeeperPrizeAmount
      : 0,
    fairPlayPrizeEnabled: finances.fairPlayPrizeEnabled,
    fairPlayPrizeAmount: finances.fairPlayPrizeEnabled
      ? finances.fairPlayPrizeAmount
      : 0,
    topAssisterPrizeEnabled: finances.topAssisterPrizeEnabled,
    topAssisterPrizeAmount: finances.topAssisterPrizeEnabled
      ? finances.topAssisterPrizeAmount
      : 0,
    mostMotmsPrizeEnabled: finances.mostMotmsPrizeEnabled,
    mostMotmsPrizeAmount: finances.mostMotmsPrizeEnabled
      ? finances.mostMotmsPrizeAmount
      : 0,
    highestAvgRatingPrizeEnabled: finances.highestAvgRatingPrizeEnabled,
    highestAvgRatingPrizeAmount: finances.highestAvgRatingPrizeEnabled
      ? finances.highestAvgRatingPrizeAmount
      : 0,
    individualPrizeOverridesByCompetition:
      params.individualPrizeOverridesByCompetition,
    prizePayoutTiming: finances.prizePayoutTiming,
    balanceVisibility: finances.balanceVisibility,
    manualAdminAdjustmentEnabled: finances.manualAdminAdjustmentEnabled,
    marketPurchaseTaxEnabled: finances.marketPurchaseTaxEnabled,
    marketPurchaseTaxPercent: finances.marketPurchaseTaxEnabled
      ? finances.marketPurchaseTaxPercent
      : 0,
    playerReleaseRefundMode: finances.playerReleaseRefundMode,
    playerReleaseRefundPercent:
      finances.playerReleaseRefundMode === 'percentage'
        ? finances.playerReleaseRefundPercent
        : 0,
    ovrReferenceValueEnabled: finances.ovrReferenceValueEnabled,
    ovrReferenceValueTiers: finances.ovrReferenceValueEnabled
      ? finances.ovrReferenceValueTiers.map((tier) => ({
          id: tier.id.trim(),
          minOverall: tier.minOverall,
          maxOverall: tier.maxOverall,
          referenceValue: tier.referenceValue,
        }))
      : [],
    fixedRoundRevenueEnabled: finances.fixedRoundRevenueEnabled,
    fixedRoundRevenueAmount: finances.fixedRoundRevenueEnabled
      ? finances.fixedRoundRevenueAmount
      : 0,
    negativeBalanceRoundFineEnabled: finances.negativeBalanceRoundFineEnabled,
    negativeBalanceRoundFineAmount: finances.negativeBalanceRoundFineEnabled
      ? finances.negativeBalanceRoundFineAmount
      : 0,
    ...(params.includeActiveBonusCount ? { activeBonusCount } : {}),
  };
}

/**
 * Regra: seguranca-de-aplicacao (sem mass assignment) — mapeia campo a campo o bloco Operations.
 */
function buildExplicitOperationsPayload(params: {
  operations: ManifestOperationsInput;
  transferWindows: ReadonlyArray<Record<string, unknown>>;
}): Record<string, unknown> {
  const { operations } = params;
  const isFixedWindows = operations.windowRegime === 'fixed_windows';

  return {
    registerMode: operations.registerMode,
    autoConfirmMatchingScore: operations.autoConfirmMatchingScore,
    resultDetailLevel: operations.resultDetailLevel,
    playerRatingsMode: operations.playerRatingsMode,
    technicalStatsEnabled: operations.technicalStatsEnabled,
    requireScoreScreenshot: operations.requireScoreScreenshot,
    approvalMode: operations.approvalMode,
    autoApprovalHours: operations.autoApprovalHours,
    conflictResolver: operations.conflictResolver,
    postRoundGraceHours: operations.postRoundGraceHours,
    expireAction: operations.expireAction,
    expireExtendHours: operations.expireExtendHours,
    earlyWarningEnabled: operations.earlyWarningEnabled,
    earlyWarningHours: operations.earlyWarningHours,
    woDefaultWinnerGoals: operations.woDefaultWinnerGoals,
    woFineEnabled: operations.woFineEnabled,
    woFineAmount: operations.woFineEnabled ? operations.woFineAmount : 0,
    woSeasonLimitEnabled: operations.woSeasonLimitEnabled,
    woSeasonLimitCount: operations.woSeasonLimitCount,
    cardCountScope: operations.cardCountScope,
    yellowCardSuspensionEnabled: operations.yellowCardSuspensionEnabled,
    yellowCardsThreshold: operations.yellowCardsThreshold,
    yellowCardResetMode: operations.yellowCardResetMode,
    yellowCardResetRounds: operations.yellowCardResetRounds,
    redCardSuspensionEnabled: operations.redCardSuspensionEnabled,
    redCardSuspensionMatches: operations.redCardSuspensionMatches,
    trainingEnabled: operations.trainingEnabled,
    trainingProgressBy: operations.trainingProgressBy,
    trainingAllowStats: operations.trainingAllowStats,
    trainingAllowSpecialSkills: operations.trainingAllowSpecialSkills,
    trainingAllowPositions: operations.trainingAllowPositions,
    trainingDurationMultiplier: operations.trainingDurationMultiplier,
    trainingClubSlotLimit: operations.trainingClubSlotLimit,
    maxAttributeCap: operations.maxAttributeCap,
    auctionOpenerRole: operations.auctionOpenerRole,
    directProposalsEnabled: operations.directProposalsEnabled,
    directProposalApprovalMode: operations.directProposalApprovalMode,
    directProposalResponseHours: operations.directProposalResponseHours,
    allowCounterProposals: operations.allowCounterProposals,
    allowPlayerSwaps: operations.allowPlayerSwaps,
    minTransferPriceMode: operations.minTransferPriceMode,
    minTransferPriceFixedAmount:
      operations.minTransferPriceMode === 'fixed_amount'
        ? operations.minTransferPriceFixedAmount
        : 0,
    minTransferPriceOvrPercent:
      operations.minTransferPriceMode === 'ovr_reference_pct'
        ? operations.minTransferPriceOvrPercent
        : 0,
    windowRegime: operations.windowRegime,
    transferWindows: isFixedWindows ? params.transferWindows : [],
    windowTransferLimitsEnabled: isFixedWindows
      ? operations.windowTransferLimitsEnabled
      : false,
    maxIncomingPerWindow: operations.maxIncomingPerWindow,
    maxOutgoingPerWindow: operations.maxOutgoingPerWindow,
    auctionDefaultDurationHours: operations.auctionDefaultDurationHours,
    auctionMinIncrementMode: operations.auctionMinIncrementMode,
    auctionMinIncrementFixedAmount:
      operations.auctionMinIncrementMode === 'fixed_amount'
        ? operations.auctionMinIncrementFixedAmount
        : 0,
    auctionMinIncrementPercent:
      operations.auctionMinIncrementMode === 'percentage'
        ? operations.auctionMinIncrementPercent
        : 0,
    auctionHiddenReserveEnabled: operations.auctionHiddenReserveEnabled,
    auctionAntiSnipingEnabled: operations.auctionAntiSnipingEnabled,
    auctionAntiSnipingWindowMinutes: operations.auctionAntiSnipingWindowMinutes,
    auctionAntiSnipingExtensionMinutes:
      operations.auctionAntiSnipingExtensionMinutes,
    loansEnabled: operations.loansEnabled,
    loanMaxDurationRounds: operations.loanMaxDurationRounds,
    loanOriginCanRecall: operations.loanOriginCanRecall,
  };
}

/**
 * Regra: seguranca-de-aplicacao, A11-03, A11-09 — mapeia campo a campo o bloco Draft
 * excluindo estritamente rosterSnapshot e campos inativos.
 */
function buildExplicitDraftPayload(params: {
  draft: ManifestDraftInput;
  manualClubOrder: readonly string[];
  effectiveIsDrawLocked: boolean;
}): Record<string, unknown> {
  const { draft } = params;
  const isOpeningAuction = draft.draftMode === 'opening_auction';
  const openingBidByOvrReference =
    isOpeningAuction && draft.openingBidMode === 'ovr_reference_pct';

  return {
    engineVersion: draft.engineVersion.trim(),
    configVersion: draft.configVersion ?? 1,
    draftMode: draft.draftMode,
    executionTiming: draft.executionTiming,
    seed: draft.seed.trim(),
    isDrawLocked: params.effectiveIsDrawLocked,
    allowPostDeployReroll: draft.allowPostDeployReroll,
    maxPostDeployRerolls: draft.allowPostDeployReroll
      ? draft.maxPostDeployRerolls
      : 0,
    balanceOvrEnabled: draft.balanceOvrEnabled,
    maxOvrSpreadTenths: draft.maxOvrSpreadTenths,
    clubOrderMode: draft.clubOrderMode,
    divisionPriority: draft.divisionPriority,
    manualClubOrder: [...params.manualClubOrder],
    surplusPolicy: draft.surplusPolicy,
    pickTimerSeconds: draft.pickTimerSeconds,
    timeoutPolicy: draft.timeoutPolicy,
    openingBidByOvrReference,
    ...(isOpeningAuction
      ? {
          openingBidMode: draft.openingBidMode,
          fixedOpeningBid:
            draft.openingBidMode === 'fixed'
              ? draft.fixedOpeningBid
              : undefined,
          openingBidOvrPercent:
            draft.openingBidMode === 'ovr_reference_pct'
              ? draft.openingBidOvrPercent
              : undefined,
          minBidIncrement: draft.minBidIncrement,
          auctionLotTimerSeconds: draft.auctionLotTimerSeconds,
          auctionAntiSnipingWindowSec: draft.auctionAntiSnipingWindowSec,
          auctionAntiSnipingExtensionSec: draft.auctionAntiSnipingExtensionSec,
          ...(draft.openingBidMode === 'fixed' &&
          typeof draft.fixedOpeningBid === 'number'
            ? { minReservePerRemainingSlot: draft.fixedOpeningBid }
            : {}),
        }
      : {}),
  };
}

/**
 * Regra: A11-06, A11-09, A08-11, A09-11, T04-02 — constrói manifesto normativo completo server-side
 * (sem rosterSnapshot nem mass assignment) e calcula manifestFingerprint SHA-256 determinístico (64 hex chars).
 */
export function buildCanonicalDeployManifest(
  input: CanonicalManifestBuildInput,
): CanonicalDeployManifestResult {
  const sortedLeagues = [...input.leagues].sort(
    (a, b) => a.divisionLevel - b.divisionLevel,
  );
  const validLeagueIds = new Set(sortedLeagues.map((l) => l.id.trim()));
  const validCupIds = new Set(input.cups.map((c) => c.id.trim()));
  const validCompIds = new Set([...validLeagueIds, ...validCupIds]);
  const validClubIds = new Set(input.setup.selectedClubIds);

  const cupHasSemisByTempId = new Map<string, boolean>(
    input.cups.map((cup) => [
      cup.id.trim(),
      hasCupSemifinals({
        cupFormat: cup.cupFormat,
        totalSlots: cup.totalSlots,
        groupsCount: cup.groupsCount,
        advancePerGroup: cup.advancePerGroup,
        leagueStageQualifiers: cup.leagueStageQualifiers,
        qualificationRules: cup.qualificationRules,
      }),
    ]),
  );

  const canonicalDivisionBudgets =
    input.finances.budgetMode === 'by_division'
      ? buildSafeMappedRecord(
          input.finances.divisionBudgets,
          (k) => (validLeagueIds.has(k) ? k : undefined),
          (_k, v) => v,
        )
      : undefined;

  const canonicalClubBudgets =
    input.finances.budgetMode === 'by_club'
      ? buildSafeMappedRecord(
          input.finances.clubBudgets,
          (k) => (validClubIds.has(k) ? k : undefined),
          (_k, v) => v,
        )
      : undefined;

  const canonicalMatchBonusOverrides = buildSafeMappedRecord(
    input.finances.matchBonusOverridesByCompetition,
    (k) => (validCompIds.has(k) ? k : undefined),
    (_k, v) => mapMatchBonusOverride(v),
  );

  const canonicalPositionPrizes = buildSafeMappedRecord(
    input.finances.positionPrizesByDivision,
    (k) => (validLeagueIds.has(k) ? k : undefined),
    (_k, tiers) =>
      tiers.map((t) => ({
        id: t.id.trim(),
        positionFrom: t.positionFrom,
        positionTo: t.positionTo,
        amount: t.amount,
      })),
  );

  const canonicalCupPrizes = buildSafeMappedRecord(
    input.finances.cupPrizesByCup,
    (k) => (validCupIds.has(k) ? k : undefined),
    (cupId, prize) => ({
      enabled: prize.enabled,
      championAmount: prize.championAmount,
      runnerUpAmount: prize.runnerUpAmount ?? null,
      semifinalistAmount: cupHasSemisByTempId.get(cupId)
        ? (prize.semifinalistAmount ?? null)
        : null,
    }),
  );

  const canonicalIndividualOverrides = buildSafeMappedRecord(
    input.finances.individualPrizeOverridesByCompetition,
    (k) => (validCompIds.has(k) ? k : undefined),
    (_k, v) => mapIndividualPrizeOverride(v),
  );

  const canonicalTransferWindows =
    input.operations.windowRegime === 'fixed_windows'
      ? input.operations.transferWindows.map((win) => ({
          id: win.id.trim(),
          name: win.name.trim(),
          openType: win.openType,
          openDateTime:
            win.openType === 'date'
              ? normalizeUtcIsoString(win.openDateTime)
              : null,
          openCompetitionId:
            win.openType === 'competition_round'
              ? (win.openCompetitionId?.trim() ?? null)
              : null,
          openRound:
            win.openType === 'competition_round'
              ? (win.openRound ?? null)
              : null,
          closeType: win.closeType,
          closeDateTime:
            win.closeType === 'date'
              ? normalizeUtcIsoString(win.closeDateTime)
              : null,
          closeCompetitionId:
            win.closeType === 'competition_round'
              ? (win.closeCompetitionId?.trim() ?? null)
              : null,
          closeRound:
            win.closeType === 'competition_round'
              ? (win.closeRound ?? null)
              : null,
        }))
      : [];

  const canonicalManualOrder: string[] = [];
  const seenManual = new Set<string>();
  for (const rawId of input.draft.manualClubOrder) {
    const trimmed = rawId.trim();
    if (validClubIds.has(trimmed) && !seenManual.has(trimmed)) {
      seenManual.add(trimmed);
      canonicalManualOrder.push(trimmed);
    }
  }

  const manifestSnapshot = toSafeJsonObject({
    manifestVersion: DEPLOY_MANIFEST_VERSION,
    identity: {
      name: input.identity.name.trim(),
      slug: input.identity.slug.trim().toLowerCase(),
      seasonName: input.identity.seasonName.trim(),
      patchLabel: input.identity.patchLabel.trim(),
      description: input.identity.description?.trim() || null,
      visibility: input.identity.visibility,
      launchMode: input.identity.launchMode,
      timezone: input.identity.timezone?.trim() || DEFAULT_FEDERATION_TIMEZONE,
      connectionType: input.identity.connectionType?.trim() || null,
    },
    clubAssignment: {
      mode: input.clubAssignment.mode,
      allowPreferenceList: input.clubAssignment.allowPreferenceList,
      hidePreDrawnRoster: input.clubAssignment.hidePreDrawnRoster,
      respectDivisionsOnDraw: input.clubAssignment.respectDivisionsOnDraw,
      allowWaitlistWhenFull: input.clubAssignment.allowWaitlistWhenFull,
      allowSpectatorOrAdminWithoutClub:
        input.clubAssignment.allowSpectatorOrAdminWithoutClub,
      ...(input.clubAssignment.drawMode !== undefined
        ? { drawMode: input.clubAssignment.drawMode }
        : {}),
    },
    setup: {
      optSnapshotId: input.optSnapshot.id,
      optSnapshotSha256: input.optSnapshot.sha256,
      optPlatform: input.optSnapshot.platform,
      positionCounts: {
        goalkeepers: input.setup.positionCounts.goalkeepers,
        defenders: input.setup.positionCounts.defenders,
        midfielders: input.setup.positionCounts.midfielders,
        forwards: input.setup.positionCounts.forwards,
      },
      selectedClubIds: [...input.setup.selectedClubIds],
      selectedPlayerIds: [...input.setup.selectedPlayerIds],
      overallRules: input.setup.overallRules.map((rule) => ({
        id: rule.id.trim(),
        range: { min: rule.range.min, max: rule.range.max },
        quantity: rule.quantity,
      })),
      preAllocatedPlayers: input.setup.preAllocatedPlayers.map((item) => ({
        playerId: item.playerId.trim(),
        allocatedClubId: item.allocatedClubId.trim(),
      })),
    },
    competitions: {
      leagues: sortedLeagues.map((league) => ({
        id: league.id.trim(),
        name: league.name.trim(),
        acronym: league.acronym.trim(),
        divisionLevel: league.divisionLevel,
        clubsCount: league.clubsCount,
        clubIds: [...(league.clubIds ?? [])],
        color: league.color,
        leagueFormat: league.leagueFormat,
        format: league.format,
        alternateHomeAway: league.alternateHomeAway ?? true,
        knockoutQualifiers: league.knockoutQualifiers ?? null,
        knockoutLegs: league.knockoutLegs ?? null,
        knockoutFinalLegs: league.knockoutFinalLegs ?? null,
        knockoutTiebreak: league.knockoutTiebreak ?? null,
        knockoutAwayGoalsRule: league.knockoutAwayGoalsRule ?? null,
        knockoutThirdPlaceMatch: league.knockoutThirdPlaceMatch ?? null,
        pointsWin: league.pointsWin ?? 3,
        pointsDraw: league.pointsDraw ?? 1,
        pointsLoss: league.pointsLoss ?? 0,
        tiebreakers: [...(league.tiebreakers ?? [])],
        promotionSlots: league.promotionSlots ?? 0,
        promotionDestinationId: league.promotionDestinationId?.trim() ?? null,
        relegationSlots: league.relegationSlots ?? 0,
        relegationDestinationId: league.relegationDestinationId?.trim() ?? null,
        scheduleConfig: league.scheduleConfig ?? null,
      })),
      cups: input.cups.map((cup) => ({
        id: cup.id.trim(),
        name: cup.name.trim(),
        acronym: cup.acronym.trim(),
        category: cup.category,
        color: cup.color,
        totalSlots: cup.totalSlots,
        cupFormat: cup.cupFormat,
        groupsCount: cup.groupsCount ?? null,
        advancePerGroup: cup.advancePerGroup ?? null,
        groupStageMatchFormat: cup.groupStageMatchFormat ?? null,
        leagueStageQualifiers: cup.leagueStageQualifiers ?? null,
        pointsWin: cup.pointsWin ?? null,
        pointsDraw: cup.pointsDraw ?? null,
        pointsLoss: cup.pointsLoss ?? null,
        knockoutLegs: cup.knockoutLegs ?? null,
        finalLegs: cup.finalLegs ?? null,
        knockoutTiebreak: cup.knockoutTiebreak ?? null,
        awayGoalsRule: cup.awayGoalsRule ?? false,
        seedingMode: cup.seedingMode ?? null,
        thirdPlaceMatch: cup.thirdPlaceMatch ?? false,
        tiebreakers: cup.tiebreakers ? [...cup.tiebreakers] : null,
        missingOriginContingency: cup.missingOriginContingency ?? null,
        qualificationRules: (cup.qualificationRules ?? []).map((rule, idx) => ({
          sourceType: rule.sourceType,
          sourceCompetitionId: rule.sourceCompetitionId?.trim() ?? null,
          positionFrom: rule.positionFrom,
          slotsCount: rule.slotsCount,
          entryStage: rule.entryStage,
          priority: rule.priority ?? idx,
        })),
        scheduleConfig: cup.scheduleConfig ?? null,
      })),
    },
    finances: buildExplicitFinancesPayload({
      finances: input.finances,
      divisionBudgets: canonicalDivisionBudgets,
      clubBudgets: canonicalClubBudgets,
      matchBonusOverridesByCompetition: canonicalMatchBonusOverrides,
      positionPrizesByDivision: canonicalPositionPrizes,
      cupPrizesByCup: canonicalCupPrizes,
      individualPrizeOverridesByCompetition: canonicalIndividualOverrides,
      includeActiveBonusCount: true,
    }),
    operations: buildExplicitOperationsPayload({
      operations: input.operations,
      transferWindows: canonicalTransferWindows,
    }),
    draft: buildExplicitDraftPayload({
      draft: input.draft,
      manualClubOrder: canonicalManualOrder,
      effectiveIsDrawLocked: input.effectiveIsDrawLocked,
    }),
  });

  const manifestFingerprint = computeSha256Hex(
    canonicalJsonStringify(manifestSnapshot),
  );

  return {
    manifestSnapshot,
    manifestFingerprint,
  };
}

/**
 * Regra: A11-06, consistencia-e-concorrencia — calcula SHA-256 determinístico (64 hex chars)
 * do payload de deploy para validação de idempotência (ignorando ipAddress e fingerprint do cliente).
 */
export function computeDeployRequestPayloadHash(payload: {
  ownerUserId: string;
  identity: object;
  clubAssignment: object;
  setup: object;
  competitions: object;
  finances: object;
  operations: object;
  draft: object;
}): string {
  const safePayload = toSafeJsonObject(payload);
  return computeSha256Hex(canonicalJsonStringify(safePayload));
}

/**
 * Regra: A11-05, A07-02, A08-01, A10-02, T04-02, T05-08 — traduz 100% das chaves temporárias
 * de competições, clubes e jogadores para UUIDs reais nos JSONBs canônicos da Season (mapeamento explícito campo a campo).
 */
export function translateSeasonConfigsToRealUuids(
  input: TranslateSeasonConfigsInput,
): TranslatedSeasonConfigs {
  const clubUuidBySourceId = new Map<string, string>();
  const optClubIndexBySourceId = new Map<string, number>();
  for (const club of input.selectedClubs) {
    clubUuidBySourceId.set(club.sourceClubId, club.clubUuid);
    optClubIndexBySourceId.set(club.sourceClubId, club.optClubIndex);
  }

  const playerUuidBySourceId = new Map<string, string>();
  const optPlayerIdBySourceId = new Map<string, number>();
  for (const player of input.selectedPlayers) {
    playerUuidBySourceId.set(player.sourcePlayerId, player.playerUuid);
    optPlayerIdBySourceId.set(player.sourcePlayerId, player.optPlayerId);
  }

  const validLeagueTempIds = new Set(input.leagues.map((l) => l.id.trim()));
  const validCupTempIds = new Set(input.cups.map((c) => c.id.trim()));
  const cupHasSemisByTempId = new Map<string, boolean>(
    input.cups.map((cup) => [
      cup.id.trim(),
      hasCupSemifinals({
        cupFormat: cup.cupFormat,
        totalSlots: cup.totalSlots,
        groupsCount: cup.groupsCount,
        advancePerGroup: cup.advancePerGroup,
        leagueStageQualifiers: cup.leagueStageQualifiers,
        qualificationRules: cup.qualificationRules,
      }),
    ]),
  );

  // 1. setupConfig (T05-08: playerId/allocatedClubId em UUIDs reais + metadados OPT explícitos)
  const setupConfig = toSafeJsonObject({
    optSnapshotId: input.snapshotId,
    positionCounts: {
      goalkeepers: input.positionCounts.goalkeepers,
      defenders: input.positionCounts.defenders,
      midfielders: input.positionCounts.midfielders,
      forwards: input.positionCounts.forwards,
    },
    selectedClubIds: input.selectedClubs.map((c) => c.clubUuid),
    selectedPlayerIds: input.selectedPlayers.map((p) => p.playerUuid),
    overallRules: input.overallRules.map((rule) => ({
      id: rule.id.trim(),
      range: { min: rule.range.min, max: rule.range.max },
      quantity: rule.quantity,
    })),
    preAllocatedPlayers: input.preAllocatedPlayers.map((item) => {
      const sourcePlayerId = item.playerId.trim();
      const sourceClubId = item.allocatedClubId.trim();
      return {
        playerId: playerUuidBySourceId.get(sourcePlayerId) ?? sourcePlayerId,
        allocatedClubId: clubUuidBySourceId.get(sourceClubId) ?? sourceClubId,
        optPlayerId: optPlayerIdBySourceId.get(sourcePlayerId) ?? null,
        optClubIndex: optClubIndexBySourceId.get(sourceClubId) ?? null,
      };
    }),
  });

  // 2. financesConfig (A08-01, A11-05, T04-02: mapeamento explícito + tradução UUID + poda de chaves órfãs)
  const translatedDivisionBudgets =
    input.finances.budgetMode === 'by_division'
      ? buildSafeMappedRecord(
          input.finances.divisionBudgets,
          (tempId) =>
            validLeagueTempIds.has(tempId)
              ? input.competitionIdByTempId.get(tempId)
              : undefined,
          (_tempId, value) => value,
        )
      : undefined;

  const translatedClubBudgets =
    input.finances.budgetMode === 'by_club'
      ? buildSafeMappedRecord(
          input.finances.clubBudgets,
          (tempClubId) => clubUuidBySourceId.get(tempClubId),
          (_tempId, value) => value,
        )
      : undefined;

  const translatedPositionPrizesByDivision = buildSafeMappedRecord(
    input.finances.positionPrizesByDivision,
    (tempId) =>
      validLeagueTempIds.has(tempId)
        ? input.competitionIdByTempId.get(tempId)
        : undefined,
    (_tempId, tiers) =>
      tiers.map((t) => ({
        id: t.id.trim(),
        positionFrom: t.positionFrom,
        positionTo: t.positionTo,
        amount: t.amount,
      })),
  );

  const translatedCupPrizesByCup = buildSafeMappedRecord(
    input.finances.cupPrizesByCup,
    (tempId) =>
      validCupTempIds.has(tempId)
        ? input.competitionIdByTempId.get(tempId)
        : undefined,
    (tempId, prize) => ({
      enabled: prize.enabled,
      championAmount: prize.championAmount,
      runnerUpAmount: prize.runnerUpAmount ?? null,
      semifinalistAmount: cupHasSemisByTempId.get(tempId)
        ? (prize.semifinalistAmount ?? null)
        : null,
    }),
  );

  const translatedMatchBonusOverrides = buildSafeMappedRecord(
    input.finances.matchBonusOverridesByCompetition,
    (tempId) => input.competitionIdByTempId.get(tempId),
    (_tempId, ov) => mapMatchBonusOverride(ov),
  );

  const translatedIndividualPrizeOverrides = buildSafeMappedRecord(
    input.finances.individualPrizeOverridesByCompetition,
    (tempId) => input.competitionIdByTempId.get(tempId),
    (_tempId, ov) => mapIndividualPrizeOverride(ov),
  );

  const financesConfig = toSafeJsonObject(
    buildExplicitFinancesPayload({
      finances: input.finances,
      divisionBudgets: translatedDivisionBudgets,
      clubBudgets: translatedClubBudgets,
      matchBonusOverridesByCompetition: translatedMatchBonusOverrides,
      positionPrizesByDivision: translatedPositionPrizesByDivision,
      cupPrizesByCup: translatedCupPrizesByCup,
      individualPrizeOverridesByCompetition: translatedIndividualPrizeOverrides,
    }),
  );

  // 3. operationsConfig (A10-02, A10-13, A11-05: traduz transferWindows para UUIDs + seriesId + UTC ISO-8601 Z)
  const translatedWindows =
    input.operations.windowRegime === 'fixed_windows'
      ? input.operations.transferWindows.map((win) => {
          const openTempId =
            win.openType === 'competition_round'
              ? (win.openCompetitionId?.trim() ?? null)
              : null;
          const closeTempId =
            win.closeType === 'competition_round'
              ? (win.closeCompetitionId?.trim() ?? null)
              : null;

          return {
            id: win.id.trim(),
            name: win.name.trim(),
            openType: win.openType,
            openDateTime:
              win.openType === 'date'
                ? normalizeUtcIsoString(win.openDateTime)
                : null,
            openCompetitionId: openTempId
              ? (input.competitionIdByTempId.get(openTempId) ?? null)
              : null,
            openSeriesId: openTempId
              ? (input.seriesIdByTempId.get(openTempId) ?? null)
              : null,
            openRound:
              win.openType === 'competition_round'
                ? (win.openRound ?? null)
                : null,
            closeType: win.closeType,
            closeDateTime:
              win.closeType === 'date'
                ? normalizeUtcIsoString(win.closeDateTime)
                : null,
            closeCompetitionId: closeTempId
              ? (input.competitionIdByTempId.get(closeTempId) ?? null)
              : null,
            closeSeriesId: closeTempId
              ? (input.seriesIdByTempId.get(closeTempId) ?? null)
              : null,
            closeRound:
              win.closeType === 'competition_round'
                ? (win.closeRound ?? null)
                : null,
          };
        })
      : [];

  const operationsConfig = toSafeJsonObject(
    buildExplicitOperationsPayload({
      operations: input.operations,
      transferWindows: translatedWindows,
    }),
  );

  // 4. draftConfig (A11-03, A11-05, T05-08: manualClubOrder em UUIDs reais, isDrawLocked efetivo, sem rosterSnapshot)
  const translatedManualClubOrder: string[] = [];
  const seenManualClubUuids = new Set<string>();
  for (const rawClubId of input.draft.manualClubOrder) {
    const uuid = clubUuidBySourceId.get(rawClubId.trim());
    if (uuid && !seenManualClubUuids.has(uuid)) {
      seenManualClubUuids.add(uuid);
      translatedManualClubOrder.push(uuid);
    }
  }

  const draftConfig = toSafeJsonObject(
    buildExplicitDraftPayload({
      draft: input.draft,
      manualClubOrder: translatedManualClubOrder,
      effectiveIsDrawLocked: input.effectiveIsDrawLocked,
    }),
  );

  return {
    setupConfig,
    financesConfig,
    operationsConfig,
    draftConfig,
  };
}
