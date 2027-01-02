import { Injectable } from '@nestjs/common';
import type {
  AuctionOpenerRole,
  BalanceVisibility,
  BidIncrementMode,
  BudgetMode,
  CanonicalSalaryBillingCycle,
  CardCountScope,
  CompetitionIndividualPrizeOverride,
  CompetitionMatchBonusOverride,
  ConflictResolverRole,
  ContractDraftClubOrderMode,
  ContractDraftDivisionPriority,
  ContractDraftExecutionTiming,
  ContractDraftMode,
  ContractDraftTimeoutPolicy,
  ContractOpeningBidMode,
  CurrencyPresetId,
  DeadlineExpireAction,
  DirectProposalApprovalMode,
  DivisionPositionPrizeTier,
  LoanSalaryPayer,
  MinTransferPriceMode,
  NegativeBalanceMode,
  OvrReferenceValueTier,
  OvrSalaryTier,
  PlayerRatingsMode,
  PlayerReleaseRefundMode,
  PrizePayoutTiming,
  ResultApprovalMode,
  ResultDetailLevel,
  ResultRegisterMode,
  SalaryCapExceedAction,
  SeasonRolloverMode,
  SurplusPolicy,
  TrainingDurationMultiplier,
  TrainingProgressMode,
  TransferWindowRegime,
  WindowBoundaryType,
  YellowCardResetMode,
} from '@repo/contracts';
import {
  MAX_CLUBS,
  MAX_CLUBS_PER_LEAGUE,
  MAX_IDEMPOTENCY_KEY_LENGTH,
  MAX_MONETARY_ENTRY_AMOUNT_NUMBER,
  MAX_OPENING_BID_OVR_PERCENT,
  MAX_OVR,
  MAX_SQUAD_SIZE,
  MIN_CLUBS,
  MIN_CLUBS_PER_LEAGUE,
  MIN_IDEMPOTENCY_KEY_LENGTH,
  MIN_OPENING_BID_OVR_PERCENT,
  MIN_OVR,
  MIN_SQUAD_SIZE,
  WINDOW_BOUNDARY_TYPES,
  calculateCupStage1TotalRounds,
  calculateLeagueTotalRounds,
  isStrictUtcIsoDateTime,
  validateContinuousOverallTiers,
  validateDivisionPyramid,
} from '@repo/contracts';
import {
  DEFAULT_OPENING_BID_OVR_PERCENT,
  checkInitialDraftSetupFeasibility,
  checkOpeningAuctionFinancialFeasibility,
  validateOverallRulesStructure,
  type FeasibilityClubDemand,
  type FeasibilityPlayerInput,
  type OpeningAuctionPricingPolicy,
} from '@repo/draft-core';
import { RecordAuditLogUseCase } from 'src/modules/audit/application/use-cases/record-audit-log/record-audit-log.use-case';
import {
  ProvisionClubInput,
  ProvisionClubPlayerInput,
  ProvisionSeasonClubsUseCase,
} from 'src/modules/club/application/use-cases/provision-season-clubs/provision-season-clubs.use-case';
import {
  ProvisionCupInput,
  ProvisionCupQualificationInput,
  ProvisionLeagueInput,
  ProvisionScheduleConfigInput,
  ProvisionSeasonCompetitionsUseCase,
} from 'src/modules/competition/application/use-cases/provision-season-competitions/provision-season-competitions.use-case';
import { InitializeSeasonLeagueFixturesUseCase } from 'src/modules/competition/application/use-cases/initialize-season-league-fixtures/initialize-season-league-fixtures.use-case';
import {
  DeployIdempotencyKeyConflictError,
  InvalidDeployIdempotencyKeyError,
} from 'src/modules/federation/application/errors/deploy-idempotency.errors';
import { FederationInviteConflictError } from 'src/modules/federation/application/errors/federation-invite-conflict.error';
import { FederationSlugAlreadyExistsError } from 'src/modules/federation/application/errors/federation-slug-already-exists.error';
import { InvalidDeployManifestError } from 'src/modules/federation/application/errors/invalid-deploy-manifest.error';
import { FederationInvite } from 'src/modules/federation/domain/entities/federation-invite.entity';
import { FederationMember } from 'src/modules/federation/domain/entities/federation-member.entity';
import { Federation } from 'src/modules/federation/domain/entities/federation.entity';
import {
  ClubAssignmentPolicy,
  FederationVisibility,
  deriveFederationStatus,
} from 'src/modules/federation/domain/enums/federation.enum';
import { DeployIdempotencyRepository } from 'src/modules/federation/domain/repositories/deploy-idempotency.repository';
import { FederationInviteRepository } from 'src/modules/federation/domain/repositories/federation-invite.repository';
import { FederationMemberRepository } from 'src/modules/federation/domain/repositories/federation-member.repository';
import { FederationRepository } from 'src/modules/federation/domain/repositories/federation.repository';
import {
  buildCanonicalDeployManifest,
  computeDeployRequestPayloadHash,
  deriveFederationFormatLabel,
  deriveScheduleCadence,
  isForbiddenObjectKey,
  normalizeClubAssignmentPolicy,
  toSafeJsonObject,
  translateSeasonConfigsToRealUuids,
} from 'src/modules/federation/domain/services/deploy-manifest.service';
import { generateInviteCode } from 'src/modules/federation/domain/services/invite-code.service';
import { InitializeClubFinancialAccountsUseCase } from 'src/modules/finance/application/use-cases/initialize-club-financial-accounts/initialize-club-financial-accounts.use-case';
import { OptionFileSnapshotNotFoundError } from 'src/modules/option-file/application/errors/option-file-snapshot-not-found.error';
import { GetDefaultOptionFileCatalogUseCase } from 'src/modules/option-file/application/use-cases/get-default-option-file-catalog/get-default-option-file-catalog.use-case';
import { GetOptionFileSnapshotUseCase } from 'src/modules/option-file/application/use-cases/get-option-file-snapshot/get-option-file-snapshot.use-case';
import {
  ParsedOptClub,
  ParsedOptPlayer,
} from 'src/modules/option-file/domain/types/opt-snapshot.types';
import { EnqueueOutboxEventUseCase } from 'src/modules/outbox/application/use-cases/enqueue-outbox-event/enqueue-outbox-event.use-case';
import { ProvisionFederationPlayersUseCase } from 'src/modules/player/application/use-cases/provision-federation-players/provision-federation-players.use-case';
import { CreateSeasonUseCase } from 'src/modules/season/application/use-cases/create-season/create-season.use-case';
import { UpdateSeasonConfigsUseCase } from 'src/modules/season/application/use-cases/update-season-configs/update-season-configs.use-case';
import {
  InitializeClubSquadGamePlanItem,
  InitializeClubSquadGamePlansUseCase,
} from 'src/modules/squad/application/use-cases/initialize-club-squad-game-plans/initialize-club-squad-game-plans.use-case';
import { TransactionManagerService } from 'src/shared/application/database/protocols/transaction-manager.protocol';
import { FederationLaunchMode } from 'src/shared/domain/enums/federation-launch-mode.enum';
import { FederationMemberRole } from 'src/shared/domain/enums/federation-member-role.enum';
import { DomainError } from 'src/shared/domain/errors/domain.error';
import { bigIntToSafeMonetaryNumber } from 'src/shared/domain/money/to-safe-monetary-number';
import {
  Pes6PositionCategory,
  getPes6PositionCategory,
} from 'src/shared/domain/pes6/pes6-player.constants';
import {
  SharedOvrSalaryTier,
  resolveSharedSalaryPerRoundByOverall,
} from 'src/shared/domain/pes6/pes6-salary.policy';
import { Clock } from 'src/shared/domain/protocols/clock.protocol';
import { PlayerOverallCalculator } from 'src/shared/domain/protocols/player-overall-calculator.protocol';
import { Random } from 'src/shared/domain/protocols/random.protocol';
import { JsonObject } from 'src/shared/domain/types/json.type';

const DEFAULT_PLATFORM_BUDGET = 100_000_000n;
const MAX_INVITE_CODE_PRECHECK_ATTEMPTS = 5;
const MAX_INVITE_TX_CONFLICT_RETRIES = 3;
const VALID_WINDOW_BOUNDARY_TYPES = new Set<string>(WINDOW_BOUNDARY_TYPES);

export type DeployScheduleConfigInput = ProvisionScheduleConfigInput;
export type DeployLeagueInput = ProvisionLeagueInput;
export type DeployCupQualificationRuleInput = ProvisionCupQualificationInput;
export type DeployCupInput = ProvisionCupInput;

export interface DeployCupPrizeConfigInput {
  enabled: boolean;
  championAmount: number;
  runnerUpAmount?: number | null;
  semifinalistAmount?: number | null;
}

export interface DeployFinancesInput {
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
  ovrSalaryTiers: OvrSalaryTier[];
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
  cupPrizesByCup?: Record<string, DeployCupPrizeConfigInput>;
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
  ovrReferenceValueTiers: OvrReferenceValueTier[];
  fixedRoundRevenueEnabled: boolean;
  fixedRoundRevenueAmount: number;
  negativeBalanceRoundFineEnabled: boolean;
  negativeBalanceRoundFineAmount: number;
}

export interface DeployTransferWindowInput {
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

export interface DeployOperationsInput {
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
  transferWindows: DeployTransferWindowInput[];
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

export interface DeployOverallRuleInput {
  id: string;
  range: {
    min: number;
    max: number;
  };
  quantity: number;
}

export interface DeployPreAllocationInput {
  playerId: string;
  allocatedClubId: string;
}

export interface DeployRosterSnapshotClubInput {
  clubId: string;
  playerIds: string[];
}

export interface DeployDraftInput {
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
  manualClubOrder: string[];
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
  rosterSnapshot?: {
    clubs: DeployRosterSnapshotClubInput[];
  } | null;
}

export interface DeployFederationRequest {
  ownerUserId: string;
  ipAddress?: string | null;
  idempotencyKey?: string | null;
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
  setup: {
    optSnapshotId?: string | null;
    positionCounts: {
      goalkeepers: number;
      defenders: number;
      midfielders: number;
      forwards: number;
    };
    selectedClubIds: string[];
    selectedPlayerIds: string[];
    overallRules: DeployOverallRuleInput[];
    preAllocatedPlayers: DeployPreAllocationInput[];
  };
  competitions: {
    leagues: DeployLeagueInput[];
    cups: DeployCupInput[];
  };
  finances: DeployFinancesInput;
  operations: DeployOperationsInput;
  draft: DeployDraftInput;
  manifestFingerprint?: string | null;
  manifestSnapshot?: JsonObject | null;
}

export interface DeployedFederationReceipt {
  federationId: string;
  seasonId: string;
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
  draftMode: 'balanced_auto' | 'snake' | 'position_snake' | 'opening_auction';
  draftSeed: string;
  isDrawLocked: boolean;
  launchMode: FederationLaunchMode;
  visibility: FederationVisibility;
  clubAssignmentMode: ClubAssignmentPolicy['mode'];
}

function parseNonNegativeIntId(raw: string): number | null {
  if (!/^\d+$/.test(raw.trim())) {
    return null;
  }
  const value = Number.parseInt(raw.trim(), 10);
  return Number.isSafeInteger(value) ? value : null;
}

function hasAsciiControlChars(value: string): boolean {
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i);
    if (code <= 0x1f || code === 0x7f) {
      return true;
    }
  }
  return false;
}

function normalizeAndValidateIdempotencyKey(
  raw: string | null | undefined,
): string | null {
  if (raw === undefined || raw === null) {
    return null;
  }
  if (hasAsciiControlChars(raw)) {
    throw new InvalidDeployIdempotencyKeyError();
  }
  const trimmed = raw.trim();
  if (
    trimmed.length < MIN_IDEMPOTENCY_KEY_LENGTH ||
    trimmed.length > MAX_IDEMPOTENCY_KEY_LENGTH
  ) {
    throw new InvalidDeployIdempotencyKeyError();
  }
  return trimmed;
}

function assertPositiveBudgetAmount(value: unknown, label: string): bigint {
  if (
    typeof value !== 'number' ||
    !Number.isFinite(value) ||
    !Number.isSafeInteger(value) ||
    value < 1 ||
    value > MAX_MONETARY_ENTRY_AMOUNT_NUMBER
  ) {
    throw new InvalidDeployManifestError(
      `Orçamento inválido em "${label}": informe um valor inteiro positivo entre 1 e ${MAX_MONETARY_ENTRY_AMOUNT_NUMBER}.`,
      { field: label },
    );
  }
  return BigInt(value);
}

/**
 * Regra: T02-04, A08-01 — resolve orçamento inicial estritamente pelo budgetMode ativo
 * sem jamais cair silenciosamente em 100M quando faltar chave configurada.
 */
function resolveInitialClubBudget(params: {
  finances: DeployFinancesInput;
  sourceClubId: string;
  sourceDivisionId: string;
}): bigint {
  const { finances, sourceClubId, sourceDivisionId } = params;

  if (finances.budgetMode === 'platform_default') {
    return DEFAULT_PLATFORM_BUDGET;
  }

  if (finances.budgetMode === 'single_value') {
    if (finances.singleBudget === undefined) {
      throw new InvalidDeployManifestError(
        'Orçamento único (singleBudget) é obrigatório quando budgetMode = "single_value".',
        { field: 'finances.singleBudget' },
      );
    }
    return assertPositiveBudgetAmount(
      finances.singleBudget,
      'finances.singleBudget',
    );
  }

  if (finances.budgetMode === 'by_division') {
    const budget = finances.divisionBudgets?.[sourceDivisionId];
    if (budget === undefined) {
      throw new InvalidDeployManifestError(
        `Orçamento inicial ausente para a divisão "${sourceDivisionId}" em finances.divisionBudgets.`,
        { field: `finances.divisionBudgets.${sourceDivisionId}` },
      );
    }
    return assertPositiveBudgetAmount(
      budget,
      `finances.divisionBudgets.${sourceDivisionId}`,
    );
  }

  if (finances.budgetMode === 'by_club') {
    const budget = finances.clubBudgets?.[sourceClubId];
    if (budget === undefined) {
      throw new InvalidDeployManifestError(
        `Orçamento inicial ausente para o clube "${sourceClubId}" em finances.clubBudgets.`,
        { field: `finances.clubBudgets.${sourceClubId}` },
      );
    }
    return assertPositiveBudgetAmount(
      budget,
      `finances.clubBudgets.${sourceClubId}`,
    );
  }

  throw new InvalidDeployManifestError(
    `Modo de orçamento inicial inválido: "${String(finances.budgetMode)}".`,
    { field: 'finances.budgetMode' },
  );
}

function parseStoredDeployReceipt(
  raw: JsonObject,
): DeployedFederationReceipt | null {
  if (
    typeof raw['federationId'] !== 'string' ||
    typeof raw['seasonId'] !== 'string' ||
    typeof raw['federationName'] !== 'string' ||
    typeof raw['slug'] !== 'string' ||
    typeof raw['seasonName'] !== 'string' ||
    typeof raw['patchLabel'] !== 'string' ||
    typeof raw['inviteCode'] !== 'string' ||
    typeof raw['deployedAtIso'] !== 'string' ||
    typeof raw['manifestHash'] !== 'string' ||
    typeof raw['clubsCount'] !== 'number' ||
    typeof raw['playersPoolCount'] !== 'number' ||
    typeof raw['leaguesCount'] !== 'number' ||
    typeof raw['cupsCount'] !== 'number' ||
    typeof raw['draftMode'] !== 'string' ||
    typeof raw['draftSeed'] !== 'string' ||
    typeof raw['isDrawLocked'] !== 'boolean' ||
    typeof raw['launchMode'] !== 'string' ||
    typeof raw['visibility'] !== 'string' ||
    typeof raw['clubAssignmentMode'] !== 'string'
  ) {
    return null;
  }

  return {
    federationId: raw['federationId'],
    seasonId: raw['seasonId'],
    federationName: raw['federationName'],
    slug: raw['slug'],
    seasonName: raw['seasonName'],
    patchLabel: raw['patchLabel'],
    inviteCode: raw['inviteCode'],
    deployedAtIso: raw['deployedAtIso'],
    manifestHash: raw['manifestHash'],
    clubsCount: raw['clubsCount'],
    playersPoolCount: raw['playersPoolCount'],
    leaguesCount: raw['leaguesCount'],
    cupsCount: raw['cupsCount'],
    draftMode: raw['draftMode'] as DeployedFederationReceipt['draftMode'],
    draftSeed: raw['draftSeed'],
    isDrawLocked: raw['isDrawLocked'],
    launchMode: raw['launchMode'] as FederationLaunchMode,
    visibility: raw['visibility'] as FederationVisibility,
    clubAssignmentMode: raw[
      'clubAssignmentMode'
    ] as ClubAssignmentPolicy['mode'],
  };
}

function pickNextFreeShirtNumber(
  preferred: number | undefined,
  used: Set<number>,
): number {
  if (
    preferred !== undefined &&
    preferred >= 1 &&
    preferred <= 99 &&
    !used.has(preferred)
  ) {
    used.add(preferred);
    return preferred;
  }

  for (let num = 1; num <= 99; num++) {
    if (!used.has(num)) {
      used.add(num);
      return num;
    }
  }

  throw new InvalidDeployManifestError(
    'Não há número de camisa disponível (1..99) para alocar o jogador no clube.',
  );
}

function validateFinancesAndOperationsDomainRules(params: {
  finances: DeployFinancesInput;
  operations: DeployOperationsInput;
  leagues: readonly DeployLeagueInput[];
  cups: readonly DeployCupInput[];
}): void {
  const { finances, operations, leagues, cups } = params;

  // Regra: FIN-SAL-01 (A08-01, A08-02) — cobertura contínua 1..99 obrigatória quando salários estão ativos
  if (finances.salariesEnabled) {
    const tiersResult = validateContinuousOverallTiers(
      finances.ovrSalaryTiers,
      MIN_OVR,
      MAX_OVR,
    );
    if (!tiersResult.valid) {
      throw new InvalidDeployManifestError(
        'As faixas salariais por Overall (ovrSalaryTiers) devem ser disjuntas, sem buracos e cobrir continuamente 1..99.',
        { field: 'finances.ovrSalaryTiers', reason: tiersResult.reason },
      );
    }
    for (const tier of finances.ovrSalaryTiers) {
      if (
        !Number.isSafeInteger(tier.salaryPerRound) ||
        tier.salaryPerRound < 0 ||
        tier.salaryPerRound > MAX_MONETARY_ENTRY_AMOUNT_NUMBER
      ) {
        throw new InvalidDeployManifestError(
          `Salário inválido na faixa "${tier.id}": informe inteiro entre 0 e ${MAX_MONETARY_ENTRY_AMOUNT_NUMBER}.`,
          { field: 'finances.ovrSalaryTiers', tierId: tier.id },
        );
      }
    }
  }

  // Regra: FIN-VAL-01 (A08-02, A08-03) — cobertura contínua 1..99 com valores > 0 quando tabela OVR ativa
  if (finances.ovrReferenceValueEnabled) {
    const refResult = validateContinuousOverallTiers(
      finances.ovrReferenceValueTiers,
      MIN_OVR,
      MAX_OVR,
    );
    if (!refResult.valid) {
      throw new InvalidDeployManifestError(
        'A tabela de valor de referência por Overall (ovrReferenceValueTiers) deve ser disjunta, sem buracos e cobrir continuamente 1..99.',
        { field: 'finances.ovrReferenceValueTiers', reason: refResult.reason },
      );
    }
    for (const tier of finances.ovrReferenceValueTiers) {
      if (
        !Number.isSafeInteger(tier.referenceValue) ||
        tier.referenceValue < 1 ||
        tier.referenceValue > MAX_MONETARY_ENTRY_AMOUNT_NUMBER
      ) {
        throw new InvalidDeployManifestError(
          `Valor de referência inválido na faixa "${tier.id}": informe inteiro positivo.`,
          { field: 'finances.ovrReferenceValueTiers', tierId: tier.id },
        );
      }
    }
  }

  // Regra: FIN-VAL-01 (A10-03) — piso % OVR exige tabela OVR ativa
  if (
    operations.minTransferPriceMode === 'ovr_reference_pct' &&
    !finances.ovrReferenceValueEnabled
  ) {
    throw new InvalidDeployManifestError(
      'O piso mínimo de transferência em % do Valor de Referência por OVR exige finances.ovrReferenceValueEnabled = true.',
      { field: 'operations.minTransferPriceMode' },
    );
  }

  // Regra: FIN-PRZ-01 / MAT-RPT-01 (A09-02, A09-08) — prêmios individuais compatíveis com resultDetailLevel e playerRatingsMode
  const overrides = finances.individualPrizeOverridesByCompetition ?? {};
  const allComps: Array<{ id: string; kind: 'league' | 'cup' }> = [
    ...leagues.map((l) => ({ id: l.id.trim(), kind: 'league' as const })),
    ...cups.map((c) => ({ id: c.id.trim(), kind: 'cup' as const })),
  ];
  for (const comp of allComps) {
    const ov = overrides[comp.id];
    const effectiveMode =
      ov?.mode ?? (comp.kind === 'league' ? 'inherit' : 'disabled');
    if (effectiveMode === 'disabled') {
      continue;
    }
    const source = effectiveMode === 'custom' && ov ? ov : finances;

    if (
      source.topScorerPrizeEnabled &&
      operations.resultDetailLevel === 'score_only'
    ) {
      throw new InvalidDeployManifestError(
        'Prêmio de Artilheiro exige coleta mínima de marcadores (resultDetailLevel != "score_only").',
        { field: 'finances.topScorerPrizeEnabled', competitionId: comp.id },
      );
    }
    if (
      (source.fairPlayPrizeEnabled ||
        source.topAssisterPrizeEnabled ||
        source.mostMotmsPrizeEnabled ||
        source.highestAvgRatingPrizeEnabled) &&
      operations.resultDetailLevel !== 'full_with_cards'
    ) {
      throw new InvalidDeployManifestError(
        'Prêmios de Fair Play, Assistências, MOTM e Maior Nota Média exigem resultDetailLevel = "full_with_cards".',
        { field: 'operations.resultDetailLevel', competitionId: comp.id },
      );
    }
    if (
      source.highestAvgRatingPrizeEnabled &&
      operations.playerRatingsMode !== 'required'
    ) {
      throw new InvalidDeployManifestError(
        'Prêmio de Maior Nota Média exige operations.playerRatingsMode = "required".',
        { field: 'operations.playerRatingsMode', competitionId: comp.id },
      );
    }
  }

  // Regra: FIN-PRZ-01 / T02-08 — prêmios por posição respeitam clubsCount real de cada divisão sem sobreposição
  if (finances.positionPrizesEnabled && finances.positionPrizesByDivision) {
    const leagueByTempId = new Map(leagues.map((l) => [l.id.trim(), l]));
    for (const [rawDivId, tiers] of Object.entries(
      finances.positionPrizesByDivision,
    )) {
      const league = leagueByTempId.get(rawDivId.trim());
      if (!league) continue;
      const usedPositions = new Set<number>();
      for (const tier of tiers) {
        if (
          !Number.isInteger(tier.positionFrom) ||
          !Number.isInteger(tier.positionTo) ||
          tier.positionFrom < 1 ||
          tier.positionTo < tier.positionFrom ||
          tier.positionTo > league.clubsCount ||
          !Number.isSafeInteger(tier.amount) ||
          tier.amount < 1
        ) {
          throw new InvalidDeployManifestError(
            `Faixa de premiação por posição inválida em "${league.name}": posições devem estar em 1..${league.clubsCount} com valor inteiro positivo.`,
            {
              field: 'finances.positionPrizesByDivision',
              competitionId: league.id,
              tierId: tier.id,
            },
          );
        }
        for (let pos = tier.positionFrom; pos <= tier.positionTo; pos += 1) {
          if (usedPositions.has(pos)) {
            throw new InvalidDeployManifestError(
              `Sobreposição de premiação detectada na ${pos}ª posição de "${league.name}".`,
              {
                field: 'finances.positionPrizesByDivision',
                competitionId: league.id,
              },
            );
          }
          usedPositions.add(pos);
        }
      }
    }
  }

  // Regra: MAT-RPT-01, MAT-PRZ-01, MAT-WO-01, MAT-DIS-01, TRN-EVO-01, MKT-LOA-01 (defesa em profundidade no domínio)
  if (
    operations.autoConfirmMatchingScore &&
    (operations.approvalMode !== 'auto_timed' ||
      operations.registerMode === 'admin')
  ) {
    throw new InvalidDeployManifestError(
      'autoConfirmMatchingScore só pode ser ativo quando approvalMode = "auto_timed" e registerMode != "admin".',
      { field: 'operations.autoConfirmMatchingScore' },
    );
  }
  if (
    operations.registerMode === 'admin' &&
    operations.requireScoreScreenshot
  ) {
    throw new InvalidDeployManifestError(
      'requireScoreScreenshot deve ser false quando registerMode = "admin".',
      { field: 'operations.requireScoreScreenshot' },
    );
  }
  if (
    operations.registerMode === 'admin' &&
    (operations.expireAction === 'auto_wo' ||
      operations.expireAction === 'mark_not_played')
  ) {
    throw new InvalidDeployManifestError(
      'Com registerMode = "admin", expireAction não pode ser "auto_wo" nem "mark_not_played".',
      { field: 'operations.expireAction' },
    );
  }
  if (
    operations.playerRatingsMode !== 'off' &&
    operations.resultDetailLevel !== 'full_with_cards'
  ) {
    throw new InvalidDeployManifestError(
      'playerRatingsMode diferente de "off" exige resultDetailLevel = "full_with_cards".',
      { field: 'operations.playerRatingsMode' },
    );
  }
  if (
    (operations.yellowCardSuspensionEnabled ||
      operations.redCardSuspensionEnabled) &&
    operations.resultDetailLevel !== 'full_with_cards'
  ) {
    throw new InvalidDeployManifestError(
      'Suspensões por cartão amarelo ou vermelho exigem resultDetailLevel = "full_with_cards".',
      { field: 'operations.resultDetailLevel' },
    );
  }
  if (
    operations.yellowCardSuspensionEnabled &&
    operations.cardCountScope === 'federation_wide' &&
    operations.yellowCardResetMode === 'each_knockout_phase'
  ) {
    throw new InvalidDeployManifestError(
      'yellowCardResetMode = "each_knockout_phase" é proibido sob cardCountScope = "federation_wide".',
      { field: 'operations.yellowCardResetMode' },
    );
  }
  if (
    operations.trainingEnabled &&
    !operations.trainingAllowStats &&
    !operations.trainingAllowSpecialSkills &&
    !operations.trainingAllowPositions
  ) {
    throw new InvalidDeployManifestError(
      'Quando trainingEnabled = true, habilite ao menos uma categoria treinável (stats, estrelas ou posições).',
      { field: 'operations.trainingEnabled' },
    );
  }
  if (operations.loansEnabled && !operations.directProposalsEnabled) {
    throw new InvalidDeployManifestError(
      'Empréstimos exigem operations.directProposalsEnabled = true.',
      { field: 'operations.loansEnabled' },
    );
  }

  // Regra: MKT-TRF-02, PLT-TIM-01 (A10-02, A10-07) — validação de domínio das janelas de transferência (date | competition_round | manual)
  if (operations.windowRegime === 'fixed_windows') {
    const roundsByCompId = new Map<string, number | null>();
    for (const league of leagues) {
      roundsByCompId.set(
        league.id.trim(),
        calculateLeagueTotalRounds(league.clubsCount, league.format),
      );
    }
    for (const cup of cups) {
      const byeSlots = (cup.qualificationRules ?? [])
        .filter((rule) => rule.entryStage === 'knockout_bye')
        .reduce((sum, rule) => sum + rule.slotsCount, 0);
      const initialStageSlots = Math.max(0, cup.totalSlots - byeSlots);
      roundsByCompId.set(
        cup.id.trim(),
        calculateCupStage1TotalRounds({
          cupFormat: cup.cupFormat,
          initialStageSlots,
          groupsCount: cup.groupsCount,
          groupStageMatchFormat: cup.groupStageMatchFormat ?? 'round_trip',
        }),
      );
    }

    const seenIds = new Set<string>();
    const dateRanges: Array<{ start: number; end: number }> = [];
    const roundRangesByComp = new Map<
      string,
      Array<{ start: number; end: number }>
    >();

    for (const win of operations.transferWindows) {
      const winId = win.id.trim();
      if (!winId || isForbiddenObjectKey(winId) || seenIds.has(winId)) {
        throw new InvalidDeployManifestError(
          `Identificador de janela de transferência duplicado, vazio ou reservado: "${win.id}".`,
          { field: 'operations.transferWindows', windowId: win.id },
        );
      }
      seenIds.add(winId);

      if (
        !VALID_WINDOW_BOUNDARY_TYPES.has(win.openType) ||
        !VALID_WINDOW_BOUNDARY_TYPES.has(win.closeType)
      ) {
        throw new InvalidDeployManifestError(
          `Tipo de fronteira inválido na janela "${win.name}".`,
          { field: 'operations.transferWindows', windowId: winId },
        );
      }

      if (win.openType === 'date') {
        if (!win.openDateTime || !isStrictUtcIsoDateTime(win.openDateTime)) {
          throw new InvalidDeployManifestError(
            `Abertura da janela "${win.name}" exige openDateTime em ISO-8601 UTC ("Z").`,
            { field: 'operations.transferWindows', windowId: winId },
          );
        }
      } else if (win.openType === 'competition_round') {
        const compId = win.openCompetitionId?.trim() ?? '';
        const totalRounds = roundsByCompId.get(compId);
        if (
          totalRounds === undefined ||
          totalRounds === null ||
          typeof win.openRound !== 'number' ||
          !Number.isInteger(win.openRound) ||
          win.openRound < 1 ||
          win.openRound > totalRounds
        ) {
          throw new InvalidDeployManifestError(
            `Abertura da janela "${win.name}" referencia competição/rodada inválida ("${compId}" / rodada ${String(win.openRound)}).`,
            { field: 'operations.transferWindows', windowId: winId },
          );
        }
      }

      if (win.closeType === 'date') {
        if (!win.closeDateTime || !isStrictUtcIsoDateTime(win.closeDateTime)) {
          throw new InvalidDeployManifestError(
            `Fechamento da janela "${win.name}" exige closeDateTime em ISO-8601 UTC ("Z").`,
            { field: 'operations.transferWindows', windowId: winId },
          );
        }
        if (win.openType === 'date' && win.openDateTime) {
          const start = Date.parse(win.openDateTime);
          const end = Date.parse(win.closeDateTime);
          if (end <= start) {
            throw new InvalidDeployManifestError(
              `A janela "${win.name}" deve encerrar após sua data/hora de abertura.`,
              { field: 'operations.transferWindows', windowId: winId },
            );
          }
          for (const existing of dateRanges) {
            if (start <= existing.end && existing.start <= end) {
              throw new InvalidDeployManifestError(
                `A janela "${win.name}" sobrepõe outra janela de transferência por data.`,
                { field: 'operations.transferWindows', windowId: winId },
              );
            }
          }
          dateRanges.push({ start, end });
        }
      } else if (win.closeType === 'competition_round') {
        const compId = win.closeCompetitionId?.trim() ?? '';
        const totalRounds = roundsByCompId.get(compId);
        if (
          totalRounds === undefined ||
          totalRounds === null ||
          typeof win.closeRound !== 'number' ||
          !Number.isInteger(win.closeRound) ||
          win.closeRound < 1 ||
          win.closeRound > totalRounds
        ) {
          throw new InvalidDeployManifestError(
            `Fechamento da janela "${win.name}" referencia competição/rodada inválida ("${compId}" / rodada ${String(win.closeRound)}).`,
            { field: 'operations.transferWindows', windowId: winId },
          );
        }
        if (
          win.openType === 'competition_round' &&
          win.openCompetitionId?.trim() === compId &&
          typeof win.openRound === 'number'
        ) {
          if (win.closeRound < win.openRound) {
            throw new InvalidDeployManifestError(
              `A janela "${win.name}" possui rodada de fechamento menor que a de abertura.`,
              { field: 'operations.transferWindows', windowId: winId },
            );
          }
          const existingList = roundRangesByComp.get(compId) ?? [];
          for (const existing of existingList) {
            if (
              win.openRound <= existing.end &&
              existing.start <= win.closeRound
            ) {
              throw new InvalidDeployManifestError(
                `A janela "${win.name}" sobrepõe outra janela nas rodadas da mesma competição.`,
                { field: 'operations.transferWindows', windowId: winId },
              );
            }
          }
          existingList.push({ start: win.openRound, end: win.closeRound });
          roundRangesByComp.set(compId, existingList);
        }
      }
    }
  }
}

@Injectable()
export class DeployFederationUseCase {
  constructor(
    private readonly federationRepository: FederationRepository,
    private readonly federationMemberRepository: FederationMemberRepository,
    private readonly federationInviteRepository: FederationInviteRepository,
    private readonly deployIdempotencyRepository: DeployIdempotencyRepository,
    private readonly createSeasonUseCase: CreateSeasonUseCase,
    private readonly updateSeasonConfigsUseCase: UpdateSeasonConfigsUseCase,
    private readonly provisionSeasonCompetitionsUseCase: ProvisionSeasonCompetitionsUseCase,
    private readonly initializeSeasonLeagueFixturesUseCase: InitializeSeasonLeagueFixturesUseCase,
    private readonly provisionSeasonClubsUseCase: ProvisionSeasonClubsUseCase,
    private readonly initializeClubFinancialAccountsUseCase: InitializeClubFinancialAccountsUseCase,
    private readonly initializeClubSquadGamePlansUseCase: InitializeClubSquadGamePlansUseCase,
    private readonly provisionFederationPlayersUseCase: ProvisionFederationPlayersUseCase,
    private readonly playerOverallCalculator: PlayerOverallCalculator,
    private readonly getOptionFileSnapshotUseCase: GetOptionFileSnapshotUseCase,
    private readonly getDefaultOptionFileCatalogUseCase: GetDefaultOptionFileCatalogUseCase,
    private readonly recordAuditLogUseCase: RecordAuditLogUseCase,
    private readonly enqueueOutboxEventUseCase: EnqueueOutboxEventUseCase,
    private readonly transactionManagerService: TransactionManagerService,
    private readonly clock: Clock,
    private readonly random: Random,
  ) {}

  /**
   * Regra: A11-06, FED-INV-01 — gera código único de convite com pré-checagem para evitar
   * colisão P2002 dentro da transação principal.
   */
  private async resolveUniqueInviteCode(): Promise<string> {
    for (
      let attempt = 0;
      attempt < MAX_INVITE_CODE_PRECHECK_ATTEMPTS;
      attempt += 1
    ) {
      const candidate = generateInviteCode(this.random);
      const existing =
        await this.federationInviteRepository.findByCode(candidate);
      if (!existing) {
        return candidate;
      }
    }
    throw new FederationInviteConflictError(
      'Não foi possível gerar um código único para o convite inicial após múltiplas tentativas.',
    );
  }

  private async tryResolveIdempotentReplay(
    ownerUserId: string,
    idempotencyKey: string,
    requestPayloadHash: string,
  ): Promise<DeployedFederationReceipt | null> {
    const existingRecord =
      await this.deployIdempotencyRepository.findByOwnerAndKey(
        ownerUserId,
        idempotencyKey,
      );
    if (!existingRecord) {
      return null;
    }
    if (existingRecord.requestPayloadHash !== requestPayloadHash) {
      throw new DeployIdempotencyKeyConflictError(idempotencyKey);
    }
    const storedReceipt = parseStoredDeployReceipt(existingRecord.responseJson);
    if (!storedReceipt) {
      throw new DomainError(
        'Registro de idempotência do deploy está corrompido no banco de dados.',
        { code: 'CORRUPTED_IDEMPOTENCY_RECORD' },
      );
    }
    return storedReceipt;
  }

  async execute(
    request: DeployFederationRequest,
  ): Promise<DeployedFederationReceipt> {
    // 1. Validação e consulta de idempotência (A11-06)
    const normalizedIdempotencyKey = normalizeAndValidateIdempotencyKey(
      request.idempotencyKey,
    );
    const requestPayloadHash = computeDeployRequestPayloadHash({
      ownerUserId: request.ownerUserId,
      identity: request.identity,
      clubAssignment: request.clubAssignment,
      setup: request.setup,
      competitions: request.competitions,
      finances: request.finances,
      operations: request.operations,
      draft: request.draft,
    });

    if (normalizedIdempotencyKey) {
      const replayed = await this.tryResolveIdempotentReplay(
        request.ownerUserId,
        normalizedIdempotencyKey,
        requestPayloadHash,
      );
      if (replayed) {
        return replayed;
      }
    }

    // 2. Validação inicial de slug (com proteção contra corrida TOCTOU de mesma Idempotency-Key)
    const normalizedSlug = request.identity.slug.trim().toLowerCase();
    const existingSlug =
      await this.federationRepository.findBySlug(normalizedSlug);
    if (existingSlug) {
      if (normalizedIdempotencyKey) {
        const replayedAfterRace = await this.tryResolveIdempotentReplay(
          request.ownerUserId,
          normalizedIdempotencyKey,
          requestPayloadHash,
        );
        if (replayedAfterRace) {
          return replayedAfterRace;
        }
      }
      throw new FederationSlugAlreadyExistsError(normalizedSlug);
    }

    // 3. Estrutura de ligas/copas & partição exata por division.clubIds (CMP-DIV-01, A11-05)
    if (request.competitions.leagues.length === 0) {
      throw new InvalidDeployManifestError(
        'A federação precisa de pelo menos uma liga/divisão configurada.',
      );
    }

    const seenCompetitionIds = new Set<string>();
    for (const comp of [
      ...request.competitions.leagues,
      ...request.competitions.cups,
    ]) {
      const normalizedCompId = comp.id.trim();
      if (
        !normalizedCompId ||
        isForbiddenObjectKey(normalizedCompId) ||
        seenCompetitionIds.has(normalizedCompId)
      ) {
        throw new InvalidDeployManifestError(
          `Identificador de competição duplicado, vazio ou reservado: "${normalizedCompId}".`,
          { competitionId: normalizedCompId },
        );
      }
      seenCompetitionIds.add(normalizedCompId);
    }

    const uniqueSelectedClubIds = Array.from(
      new Set(request.setup.selectedClubIds.map((id) => id.trim())),
    ).filter((id) => id.length > 0);
    if (
      uniqueSelectedClubIds.length !== request.setup.selectedClubIds.length ||
      uniqueSelectedClubIds.length < MIN_CLUBS ||
      uniqueSelectedClubIds.length > MAX_CLUBS
    ) {
      throw new InvalidDeployManifestError(
        `Selecione entre ${MIN_CLUBS} e ${MAX_CLUBS} clubes distintos para criar a federação.`,
      );
    }

    const sortedLeagues = [...request.competitions.leagues].sort(
      (a, b) => a.divisionLevel - b.divisionLevel,
    );

    const divisionsClubIdsMatrix: string[][] = [];
    const clubDivisionTempIdBySourceClubId = new Map<string, string>();
    for (const league of sortedLeagues) {
      const leagueClubIds: readonly string[] | undefined = league.clubIds;
      if (!leagueClubIds || leagueClubIds.length === 0) {
        throw new InvalidDeployManifestError(
          `A divisão "${league.name}" precisa informar explicitamente a lista clubIds com seus clubes alocados.`,
          { competitionId: league.id, field: 'competitions.leagues.clubIds' },
        );
      }
      const normalizedDivClubIds: string[] = leagueClubIds.map((id) =>
        id.trim(),
      );
      if (
        normalizedDivClubIds.length !== league.clubsCount ||
        league.clubsCount < MIN_CLUBS_PER_LEAGUE ||
        league.clubsCount > MAX_CLUBS_PER_LEAGUE
      ) {
        throw new InvalidDeployManifestError(
          `A divisão "${league.name}" deve possuir clubIds.length igual a clubsCount (${MIN_CLUBS_PER_LEAGUE}..${MAX_CLUBS_PER_LEAGUE}).`,
          { competitionId: league.id },
        );
      }
      divisionsClubIdsMatrix.push(normalizedDivClubIds);
      const tempLeagueId = league.id.trim();
      for (const clubId of normalizedDivClubIds) {
        clubDivisionTempIdBySourceClubId.set(clubId, tempLeagueId);
      }
    }

    const conservation = validateDivisionPyramid(
      divisionsClubIdsMatrix,
      uniqueSelectedClubIds,
    );
    if (!conservation.valid) {
      throw new InvalidDeployManifestError(
        'A alocação de clubes por divisão (division.clubIds) deve formar uma partição exata e disjunta de selectedClubIds.',
        { violations: conservation.violations },
      );
    }

    // 4. Estrutura de elenco, cotas posicionais e regras de Overall disjuntas (DRF-QUO-01, DRF-OVR-01, A04-07)
    const { goalkeepers, defenders, midfielders, forwards } =
      request.setup.positionCounts;
    if (goalkeepers < 1 || defenders < 1 || midfielders < 1 || forwards < 1) {
      throw new InvalidDeployManifestError(
        'Configure pelo menos 1 atleta em cada setor posicional (GK, DEF, MID e FWD).',
      );
    }

    const totalPerClub = goalkeepers + defenders + midfielders + forwards;
    if (totalPerClub < MIN_SQUAD_SIZE || totalPerClub > MAX_SQUAD_SIZE) {
      throw new InvalidDeployManifestError(
        `O tamanho do elenco configurado (${totalPerClub}) deve estar entre ${MIN_SQUAD_SIZE} e ${MAX_SQUAD_SIZE} jogadores.`,
      );
    }

    const overallRulesStructure = validateOverallRulesStructure(
      request.setup.overallRules,
    );
    if (!overallRulesStructure.valid) {
      const firstError = overallRulesStructure.errors[0];
      const message =
        firstError.code === 'OVERLAPPING_OVERALL_RULES'
          ? `Faixas de Overall sobrepostas entre "${firstError.ruleId}" e "${firstError.conflictingRuleId ?? ''}". Todas as faixas devem ser disjuntas.`
          : firstError.code === 'DUPLICATE_OVERALL_RULE_ID'
            ? `Identificador de regra de Overall duplicado ou vazio: "${firstError.ruleId}".`
            : `Faixa de Overall inválida em "${firstError.ruleId}": use inteiros em ${MIN_OVR}..${MAX_OVR} com mínimo <= máximo e quantidade >= 1.`;
      throw new InvalidDeployManifestError(message, {
        ruleId: firstError.ruleId,
        reason: firstError.code,
        errors: overallRulesStructure.errors,
      });
    }
    for (const rule of request.setup.overallRules) {
      if (isForbiddenObjectKey(rule.id)) {
        throw new InvalidDeployManifestError(
          `Identificador de regra de Overall reservado: "${rule.id}".`,
          { ruleId: rule.id },
        );
      }
    }

    const totalOverallRuleSlots = request.setup.overallRules.reduce(
      (sum, rule) => sum + rule.quantity,
      0,
    );
    if (totalOverallRuleSlots > totalPerClub) {
      throw new InvalidDeployManifestError(
        `A soma das cotas de Overall (${totalOverallRuleSlots}) excede o tamanho do elenco por clube (${totalPerClub}).`,
      );
    }

    // 5. Regras de draftMode / executionTiming / launchMode / rosterSnapshot (A11-01, A11-16, FED-CAD-01, DRF-CFG-01)
    if (
      request.draft.draftMode !== 'balanced_auto' &&
      request.draft.executionTiming === 'pre_deploy'
    ) {
      throw new InvalidDeployManifestError(
        'Modos interativos de draft ("snake", "position_snake", "opening_auction") exigem execução pós-deploy (post_deploy).',
        { field: 'draft.executionTiming' },
      );
    }

    const isPreDeployAutoDraft =
      request.draft.draftMode === 'balanced_auto' &&
      request.draft.executionTiming === 'pre_deploy';

    if (isPreDeployAutoDraft && !request.draft.rosterSnapshot) {
      throw new InvalidDeployManifestError(
        'O modo Sorteio Balanceado pré-deploy exige rosterSnapshot válido e completo.',
        { field: 'draft.rosterSnapshot' },
      );
    }

    if (
      !isPreDeployAutoDraft &&
      request.draft.rosterSnapshot !== undefined &&
      request.draft.rosterSnapshot !== null
    ) {
      throw new InvalidDeployManifestError(
        'rosterSnapshot só pode ser enviado quando draftMode = "balanced_auto" e executionTiming = "pre_deploy".',
        { field: 'draft.rosterSnapshot' },
      );
    }

    if (request.identity.launchMode === 'active_season') {
      if (!isPreDeployAutoDraft) {
        throw new InvalidDeployManifestError(
          'O lançamento como temporada ativa (active_season) é bloqueado quando o draft ocorre pós-deploy ou em modo interativo.',
          { field: 'identity.launchMode' },
        );
      }
      if (request.clubAssignment.mode === 'club_draw') {
        throw new InvalidDeployManifestError(
          'O lançamento como temporada ativa (active_season) é bloqueado com vínculo por sorteio de clubes (club_draw).',
          { field: 'identity.launchMode' },
        );
      }
    }

    if (request.draft.seed.trim().length === 0) {
      throw new InvalidDeployManifestError(
        'A seed do draft não pode ser vazia.',
        { field: 'draft.seed' },
      );
    }

    // Regra: A11-05, T05-08 — valida que manualClubOrder referencia somente clubes selecionados sem duplicatas
    if (request.draft.manualClubOrder.length > 0) {
      const selectedClubSet = new Set(uniqueSelectedClubIds);
      const seenManual = new Set<string>();
      for (const rawClubId of request.draft.manualClubOrder) {
        const trimmed = rawClubId.trim();
        if (!selectedClubSet.has(trimmed) || seenManual.has(trimmed)) {
          throw new InvalidDeployManifestError(
            `Ordem manual do draft contém clube inválido ou duplicado: "${rawClubId}".`,
            { field: 'draft.manualClubOrder', clubId: rawClubId },
          );
        }
        seenManual.add(trimmed);
      }
    }

    if (request.draft.draftMode === 'opening_auction') {
      if (request.draft.openingBidMode === 'ovr_reference_pct') {
        const pct = request.draft.openingBidOvrPercent;
        if (
          !request.finances.ovrReferenceValueEnabled ||
          typeof pct !== 'number' ||
          !Number.isInteger(pct) ||
          pct < MIN_OPENING_BID_OVR_PERCENT ||
          pct > MAX_OPENING_BID_OVR_PERCENT
        ) {
          throw new InvalidDeployManifestError(
            'Leilão de Abertura com lance inicial em % da Tabela OVR exige finances.ovrReferenceValueEnabled = true e openingBidOvrPercent entre 10 e 100.',
            { field: 'draft.openingBidMode' },
          );
        }
      } else if (request.draft.openingBidMode === 'fixed') {
        if (
          typeof request.draft.fixedOpeningBid !== 'number' ||
          !Number.isSafeInteger(request.draft.fixedOpeningBid) ||
          request.draft.fixedOpeningBid < 1
        ) {
          throw new InvalidDeployManifestError(
            'Leilão de Abertura com lance inicial fixo exige fixedOpeningBid inteiro >= 1.',
            { field: 'draft.fixedOpeningBid' },
          );
        }
      } else {
        throw new InvalidDeployManifestError(
          'Informe openingBidMode ("fixed" ou "ovr_reference_pct") para o Leilão de Abertura.',
          { field: 'draft.openingBidMode' },
        );
      }
    }

    // 6. Validações de domínio cruzadas de Finanças e Operações (FIN-SAL-01, FIN-VAL-01, FIN-PRZ-01, MKT-TRF-02)
    validateFinancesAndOperationsDomainRules({
      finances: request.finances,
      operations: request.operations,
      leagues: sortedLeagues,
      cups: request.competitions.cups,
    });

    // Resolve orçamentos iniciais clube a clube sem fallback silencioso 100M (T02-04, A08-01)
    const clubBudgetBySourceClubId = new Map<string, bigint>();
    for (const sourceClubId of uniqueSelectedClubIds) {
      const sourceDivisionId =
        clubDivisionTempIdBySourceClubId.get(sourceClubId)!;
      clubBudgetBySourceClubId.set(
        sourceClubId,
        resolveInitialClubBudget({
          finances: request.finances,
          sourceClubId,
          sourceDivisionId,
        }),
      );
    }

    // 7. Resolve snapshot real do Option File com autorização por usuário contra IDOR (OPT-ISO-01, A11-12)
    let snapshot: Awaited<
      ReturnType<GetDefaultOptionFileCatalogUseCase['execute']>
    > = null;
    if (
      request.setup.optSnapshotId !== undefined &&
      request.setup.optSnapshotId !== null
    ) {
      const trimmedSnapshotId = request.setup.optSnapshotId.trim();
      if (!trimmedSnapshotId) {
        throw new InvalidDeployManifestError(
          'Identificador do Option File (optSnapshotId) inválido.',
          { field: 'setup.optSnapshotId' },
        );
      }
      try {
        snapshot = await this.getOptionFileSnapshotUseCase.execute(
          trimmedSnapshotId,
          request.ownerUserId,
        );
      } catch (error) {
        if (error instanceof OptionFileSnapshotNotFoundError) {
          snapshot = null;
        } else {
          throw error;
        }
      }
    } else {
      snapshot = await this.getDefaultOptionFileCatalogUseCase.execute();
    }

    if (!snapshot) {
      throw new InvalidDeployManifestError(
        'Nenhum Option File válido ou autorizado foi encontrado para provisionar clubes e jogadores. Importe um arquivo .opt no Passo 01.',
      );
    }

    // 8. Resolve clubes e jogadores no snapshot + recalcula OVR canônico (SQD-OVR-01, A11-02)
    const snapshotClubByIndex = new Map<number, ParsedOptClub>(
      snapshot.clubs.map((club) => [club.optClubIndex, club]),
    );
    const selectedOptClubs: Array<{
      sourceClubId: string;
      optClub: ParsedOptClub;
    }> = [];

    for (const rawClubId of uniqueSelectedClubIds) {
      const optClubIndex = parseNonNegativeIntId(rawClubId);
      const optClub =
        optClubIndex !== null
          ? snapshotClubByIndex.get(optClubIndex)
          : undefined;
      if (!optClub) {
        throw new InvalidDeployManifestError(
          `Clube "${rawClubId}" não existe no Option File selecionado.`,
          { clubId: rawClubId },
        );
      }
      selectedOptClubs.push({ sourceClubId: rawClubId, optClub });
    }

    const uniqueSelectedPlayerIds = Array.from(
      new Set(request.setup.selectedPlayerIds.map((id) => id.trim())),
    ).filter((id) => id.length > 0);
    const minPlayersRequired = selectedOptClubs.length * totalPerClub;
    if (
      uniqueSelectedPlayerIds.length !==
        request.setup.selectedPlayerIds.length ||
      uniqueSelectedPlayerIds.length < minPlayersRequired
    ) {
      throw new InvalidDeployManifestError(
        `A pool selecionada (${uniqueSelectedPlayerIds.length}) é insuficiente ou contém duplicatas para ${selectedOptClubs.length} clubes × ${totalPerClub} atletas (${minPlayersRequired} obrigatórios).`,
      );
    }

    const snapshotPlayerById = new Map<number, ParsedOptPlayer>(
      snapshot.players.map((p) => [p.optPlayerId, p]),
    );
    const selectedOptPlayers = uniqueSelectedPlayerIds.map((rawPlayerId) => {
      const optPlayerId = parseNonNegativeIntId(rawPlayerId);
      const optPlayer =
        optPlayerId !== null ? snapshotPlayerById.get(optPlayerId) : undefined;
      if (!optPlayer) {
        throw new InvalidDeployManifestError(
          `Jogador "${rawPlayerId}" não existe no Option File selecionado.`,
          { playerId: rawPlayerId },
        );
      }
      // Regra: SQD-OVR-01, A11-02 — recalcula OVR canônico antes de validar overallRules, DRF-VIA-02, DRF-FIN-01 e rosterSnapshot
      const canonicalOverall = this.playerOverallCalculator.calculate({
        registeredPosition: optPlayer.registeredPosition,
        attributes99: optPlayer.attributes99,
        attributes8: optPlayer.attributes8,
        specialSkills: optPlayer.specialSkills,
      });
      return {
        sourcePlayerId: rawPlayerId,
        optPlayer,
        canonicalOverall,
        category: getPes6PositionCategory(optPlayer.registeredPosition),
      };
    });

    const selectedClubBySourceId = new Map(
      selectedOptClubs.map((entry) => [entry.sourceClubId, entry.optClub]),
    );
    const selectedPlayerBySourceId = new Map(
      selectedOptPlayers.map((entry) => [entry.sourcePlayerId, entry]),
    );

    // 9. Valida pré-alocações sem duplicatas/órfãs (A04-04, T01-06) + Viabilidade 2D (DRF-VIA-02) + DRF-FIN-01
    const preAllocatedSet = new Set<string>();
    const preAllocatedClubByPlayerId = new Map<string, string>();
    const preAllocatedPlayersByClubId = new Map<string, string[]>();
    const positionLimitByCategory: Record<Pes6PositionCategory, number> = {
      GK: goalkeepers,
      DEF: defenders,
      MID: midfielders,
      FWD: forwards,
    };

    for (const preAlloc of request.setup.preAllocatedPlayers) {
      const sourceClubId = preAlloc.allocatedClubId.trim();
      const sourcePlayerId = preAlloc.playerId.trim();

      const optClub = selectedClubBySourceId.get(sourceClubId);
      const selectedPlayer = selectedPlayerBySourceId.get(sourcePlayerId);
      if (!optClub || !selectedPlayer) {
        throw new InvalidDeployManifestError(
          `Pré-alocação inválida: clube "${sourceClubId}" ou jogador "${sourcePlayerId}" fora do escopo selecionado.`,
          { clubId: sourceClubId, playerId: sourcePlayerId },
        );
      }

      // Regra: T01-06 — proibido jogador duplicado em preAllocatedPlayers (mesmo no próprio clube)
      if (preAllocatedClubByPlayerId.has(sourcePlayerId)) {
        throw new InvalidDeployManifestError(
          `O jogador "${selectedPlayer.optPlayer.name}" está duplicado nas pré-alocações.`,
          { playerId: sourcePlayerId },
        );
      }

      const clubList = preAllocatedPlayersByClubId.get(sourceClubId) ?? [];
      if (clubList.length >= totalPerClub) {
        throw new InvalidDeployManifestError(
          `As pré-alocações de "${optClub.name}" excedem o tamanho configurado do elenco (${totalPerClub}).`,
          { clubId: sourceClubId },
        );
      }

      preAllocatedClubByPlayerId.set(sourcePlayerId, sourceClubId);
      preAllocatedSet.add(`${sourceClubId}:${sourcePlayerId}`);
      clubList.push(sourcePlayerId);
      preAllocatedPlayersByClubId.set(sourceClubId, clubList);
    }

    const remainingClubDemands: FeasibilityClubDemand[] = [];
    for (const { sourceClubId, optClub } of selectedOptClubs) {
      const preAssigned = preAllocatedPlayersByClubId.get(sourceClubId) ?? [];
      const preCounts: Record<Pes6PositionCategory, number> = {
        GK: 0,
        DEF: 0,
        MID: 0,
        FWD: 0,
      };
      const preOveralls: number[] = [];

      for (const sourcePlayerId of preAssigned) {
        const entry = selectedPlayerBySourceId.get(sourcePlayerId)!;
        preCounts[entry.category] += 1;
        if (
          preCounts[entry.category] > positionLimitByCategory[entry.category]
        ) {
          throw new InvalidDeployManifestError(
            `As pré-alocações de "${optClub.name}" excedem o limite de ${positionLimitByCategory[entry.category]} atleta(s) na categoria ${entry.category}.`,
            { clubId: sourceClubId, category: entry.category },
          );
        }
        preOveralls.push(entry.canonicalOverall);
      }

      const remainingPositions: Record<Pes6PositionCategory, number> = {
        GK: goalkeepers - preCounts.GK,
        DEF: defenders - preCounts.DEF,
        MID: midfielders - preCounts.MID,
        FWD: forwards - preCounts.FWD,
      };
      const remainingOverallRules: Record<string, number> = {};
      let totalRemainingRuleSlots = 0;
      for (const rule of request.setup.overallRules) {
        const matched = preOveralls.filter(
          (ovr) => ovr >= rule.range.min && ovr <= rule.range.max,
        ).length;
        const remaining = Math.max(0, rule.quantity - matched);
        remainingOverallRules[rule.id] = remaining;
        totalRemainingRuleSlots += remaining;
      }

      const remainingSlots = totalPerClub - preAssigned.length;
      if (totalRemainingRuleSlots > remainingSlots) {
        throw new InvalidDeployManifestError(
          `As pré-alocações de "${optClub.name}" não deixam vagas restantes (${remainingSlots}) suficientes para cumprir as cotas de Overall pendentes (${totalRemainingRuleSlots}).`,
          { clubId: sourceClubId },
        );
      }

      remainingClubDemands.push({
        clubId: sourceClubId,
        remainingPositions,
        remainingOverallRules,
        remainingSlots,
      });
    }

    const availablePoolForSolver: FeasibilityPlayerInput[] = selectedOptPlayers
      .filter((entry) => !preAllocatedClubByPlayerId.has(entry.sourcePlayerId))
      .map((entry) => ({
        id: entry.sourcePlayerId,
        category: entry.category,
        overall: entry.canonicalOverall,
      }));

    // Regra: DRF-VIA-02, DRF-OVR-01, A04-04, A04-08, A11-02 — valida viabilidade 2D em pre_deploy E post_deploy
    const initialFeasibility = checkInitialDraftSetupFeasibility({
      availablePool: availablePoolForSolver,
      clubs: remainingClubDemands,
      overallRules: request.setup.overallRules,
    });
    if (!initialFeasibility.feasible) {
      throw new InvalidDeployManifestError(
        'Configuração de draft inviável: a pool selecionada não possui combinação válida Posição × Faixas de Overall para completar todos os clubes.',
        {
          blockingCategory: initialFeasibility.blockingCategory,
          blockingRuleId: initialFeasibility.blockingRule?.id ?? null,
          structureError: initialFeasibility.structureError ?? null,
        },
      );
    }

    // Regra: DRF-FIN-01, FIN-VAL-01, A08-04, A11-02 — valida viabilidade financeira clube a clube no Leilão de Abertura
    if (request.draft.draftMode === 'opening_auction') {
      const pricingPolicy: OpeningAuctionPricingPolicy = {
        openingBidMode: request.draft.openingBidMode!,
        fixedOpeningBid: request.draft.fixedOpeningBid ?? 1,
        openingBidOvrPercent:
          request.draft.openingBidOvrPercent ?? DEFAULT_OPENING_BID_OVR_PERCENT,
        ovrReferenceValueEnabled: request.finances.ovrReferenceValueEnabled,
        ovrReferenceValueTiers: request.finances.ovrReferenceValueTiers,
      };

      const auctionClubs = remainingClubDemands.map((demand) => ({
        ...demand,
        initialBudget: bigIntToSafeMonetaryNumber(
          clubBudgetBySourceClubId.get(demand.clubId)!,
        ),
      }));

      const financialFeasibility = checkOpeningAuctionFinancialFeasibility({
        availablePool: availablePoolForSolver,
        clubs: auctionClubs,
        overallRules: request.setup.overallRules,
        pricingPolicy,
      });

      if (!financialFeasibility.feasible) {
        throw new InvalidDeployManifestError(
          'Configuração do Leilão de Abertura financeiramente inviável (DRF-FIN-01): o orçamento inicial de um ou mais clubes não cobre as vagas restantes no piso mínimo configurado.',
          {
            blockingReason: financialFeasibility.blockingReason,
            clubDeficits: financialFeasibility.clubDeficits,
          },
        );
      }
    }

    // Revalida rosterSnapshot no modo pre_deploy usando OVR canônico recalculado (A11-01, A11-02, DRF-VAL-02)
    const playersBySourceClubId = new Map<string, string[]>();
    if (isPreDeployAutoDraft && request.draft.rosterSnapshot) {
      const snapshotClubs = request.draft.rosterSnapshot.clubs;
      if (snapshotClubs.length !== selectedOptClubs.length) {
        throw new InvalidDeployManifestError(
          `rosterSnapshot deve conter exatamente os ${selectedOptClubs.length} clubes selecionados (recebidos ${snapshotClubs.length}).`,
        );
      }

      const seenSnapshotClubIds = new Set<string>();
      const seenSnapshotPlayerIds = new Map<string, string>();

      for (const clubRoster of snapshotClubs) {
        const sourceClubId = clubRoster.clubId.trim();
        const optClub = selectedClubBySourceId.get(sourceClubId);
        if (!optClub) {
          throw new InvalidDeployManifestError(
            `rosterSnapshot referencia clube "${sourceClubId}" fora dos clubes selecionados.`,
            { clubId: sourceClubId },
          );
        }
        if (seenSnapshotClubIds.has(sourceClubId)) {
          throw new InvalidDeployManifestError(
            `Clube "${optClub.name}" está duplicado no rosterSnapshot.`,
            { clubId: sourceClubId },
          );
        }
        seenSnapshotClubIds.add(sourceClubId);

        const assignedSourcePlayers: string[] = [];
        for (const rawPlayerId of clubRoster.playerIds) {
          const sourcePlayerId = rawPlayerId.trim();
          const selectedPlayer = selectedPlayerBySourceId.get(sourcePlayerId);
          if (!selectedPlayer) {
            throw new InvalidDeployManifestError(
              `rosterSnapshot referencia jogador "${sourcePlayerId}" fora da pool selecionada.`,
              { clubId: sourceClubId, playerId: sourcePlayerId },
            );
          }
          const alreadyAssignedClub = seenSnapshotPlayerIds.get(sourcePlayerId);
          if (alreadyAssignedClub) {
            throw new InvalidDeployManifestError(
              `O jogador "${selectedPlayer.optPlayer.name}" aparece duplicado no rosterSnapshot.`,
              { playerId: sourcePlayerId },
            );
          }
          seenSnapshotPlayerIds.set(sourcePlayerId, sourceClubId);
          assignedSourcePlayers.push(sourcePlayerId);
        }

        if (assignedSourcePlayers.length !== totalPerClub) {
          throw new InvalidDeployManifestError(
            `Elenco pré-sorteado inválido para "${optClub.name}": esperados ${totalPerClub} atletas, recebidos ${assignedSourcePlayers.length}.`,
            { clubId: sourceClubId },
          );
        }

        const countsByCategory: Record<Pes6PositionCategory, number> = {
          GK: 0,
          DEF: 0,
          MID: 0,
          FWD: 0,
        };
        const clubCanonicalOveralls: number[] = [];
        for (const sourcePlayerId of assignedSourcePlayers) {
          const entry = selectedPlayerBySourceId.get(sourcePlayerId)!;
          countsByCategory[entry.category] += 1;
          clubCanonicalOveralls.push(entry.canonicalOverall);
        }

        if (
          countsByCategory.GK !== goalkeepers ||
          countsByCategory.DEF !== defenders ||
          countsByCategory.MID !== midfielders ||
          countsByCategory.FWD !== forwards
        ) {
          throw new InvalidDeployManifestError(
            `Elenco pré-sorteado de "${optClub.name}" não respeita a estrutura posicional configurada (${goalkeepers} GK, ${defenders} DEF, ${midfielders} MID, ${forwards} FWD).`,
            { clubId: sourceClubId },
          );
        }

        // Regra: A11-02, SQD-OVR-01 — avalia overallRules estritamente contra o OVR canônico recalculado
        for (const rule of request.setup.overallRules) {
          const matchedCount = clubCanonicalOveralls.filter(
            (ovr) => ovr >= rule.range.min && ovr <= rule.range.max,
          ).length;
          if (matchedCount < rule.quantity) {
            throw new InvalidDeployManifestError(
              `Elenco pré-sorteado de "${optClub.name}" não atende à faixa de Overall ${rule.range.min}–${rule.range.max} (esperado mínimo ${rule.quantity}, encontrado ${matchedCount}).`,
              { clubId: sourceClubId, ruleId: rule.id },
            );
          }
        }

        playersBySourceClubId.set(sourceClubId, assignedSourcePlayers);
      }

      // Garante que toda pré-alocação foi preservada no clube correto dentro do rosterSnapshot
      for (const [
        sourcePlayerId,
        expectedClubId,
      ] of preAllocatedClubByPlayerId.entries()) {
        if (seenSnapshotPlayerIds.get(sourcePlayerId) !== expectedClubId) {
          throw new InvalidDeployManifestError(
            `O jogador pré-alocado "${sourcePlayerId}" não está no clube "${expectedClubId}" dentro do rosterSnapshot.`,
            { playerId: sourcePlayerId, clubId: expectedClubId },
          );
        }
      }
    } else {
      // Em post_deploy, apenas os jogadores pré-alocados são atribuídos inicialmente
      for (const [
        sourceClubId,
        preList,
      ] of preAllocatedPlayersByClubId.entries()) {
        playersBySourceClubId.set(sourceClubId, preList);
      }
    }

    // Constrói mapa de camisas originais do OPT para preservar numeração real quando possível
    const originalShirtByClubAndPlayer = new Map<string, number>();
    for (const squad of snapshot.squads) {
      for (const slot of squad.slots) {
        if (
          slot.shirtNumber !== null &&
          slot.shirtNumber >= 1 &&
          slot.shirtNumber <= 99
        ) {
          originalShirtByClubAndPlayer.set(
            `${squad.optClubIndex}:${slot.optPlayerId}`,
            slot.shirtNumber,
          );
        }
      }
    }

    // 10. Normalização de metadados, política de vínculo e Manifesto SHA-256 server-side (A07-05, A11-06/08/09/10, T02-08)
    const now = this.clock.now();
    const effectiveIsDrawLocked = isPreDeployAutoDraft;
    const normalizedClubAssignment = normalizeClubAssignmentPolicy(
      request.clubAssignment,
      {
        leaguesCount: sortedLeagues.length,
        hasPreDeployAutoRoster: isPreDeployAutoDraft,
      },
    );
    const status = deriveFederationStatus(request.identity.visibility);
    const salariesEnabled = request.finances.salariesEnabled === true;
    const economyModel = salariesEnabled
      ? 'Ledger + Salários'
      : 'Ledger Isolado';
    const formatLabel = deriveFederationFormatLabel(
      sortedLeagues,
      request.competitions.cups,
    );
    const scheduleCadence = deriveScheduleCadence(
      sortedLeagues[0]?.scheduleConfig,
    );

    const { rosterSnapshot: _excludedRosterSnapshot, ...draftWithoutSnapshot } =
      request.draft;
    void _excludedRosterSnapshot;

    const { manifestSnapshot, manifestFingerprint } =
      buildCanonicalDeployManifest({
        identity: request.identity,
        clubAssignment: normalizedClubAssignment,
        optSnapshot: {
          id: snapshot.id,
          sha256: snapshot.sha256,
          platform: snapshot.platform,
        },
        setup: {
          positionCounts: request.setup.positionCounts,
          selectedClubIds: uniqueSelectedClubIds,
          selectedPlayerIds: uniqueSelectedPlayerIds,
          overallRules: request.setup.overallRules,
          preAllocatedPlayers: request.setup.preAllocatedPlayers,
        },
        leagues: sortedLeagues,
        cups: request.competitions.cups,
        finances: request.finances,
        operations: request.operations,
        draft: draftWithoutSnapshot,
        effectiveIsDrawLocked,
      });

    const ovrSalaryTiers: SharedOvrSalaryTier[] = salariesEnabled
      ? request.finances.ovrSalaryTiers.map((tier) => ({
          id: tier.id.trim(),
          minOverall: tier.minOverall,
          maxOverall: tier.maxOverall,
          salaryPerRound: BigInt(tier.salaryPerRound),
        }))
      : [];

    // 11. Provisionamento atômico com retry em colisão P2002 de inviteCode + persistência idempotente (A11-05, A11-06, T01-02)
    for (
      let txAttempt = 1;
      txAttempt <= MAX_INVITE_TX_CONFLICT_RETRIES;
      txAttempt += 1
    ) {
      const inviteCode = await this.resolveUniqueInviteCode();
      const federationId = this.random.uuid();
      const seasonId = this.random.uuid();

      const federation = new Federation(
        {
          ownerId: request.ownerUserId,
          name: request.identity.name,
          slug: normalizedSlug,
          description: request.identity.description ?? null,
          visibility: request.identity.visibility,
          status,
          formatLabel,
          connectionType: request.identity.connectionType ?? null,
          economyModel,
          scheduleCadence,
          clubAssignmentMode: normalizedClubAssignment.mode,
          clubAssignmentPolicy: normalizedClubAssignment,
          // Regra: FED-OPT-01, FIN-MOE-01, PLT-TIM-01
          patchUsed: request.identity.patchLabel || snapshot.name,
          optSnapshotId: snapshot.id,
          baseOptPlatform: snapshot.platform,
          baseOptStorageKey: snapshot.storageKey,
          baseOptSha256: snapshot.sha256,
          baseOptContainerMeta: snapshot.containerMeta
            ? (snapshot.containerMeta as unknown as JsonObject)
            : null,
          currencySymbol: request.finances.currencySymbol,
          currencyPreset: request.finances.currencyPreset,
          timezone: request.identity.timezone ?? undefined,
          manifestFingerprint,
          createdAt: now,
          updatedAt: now,
        },
        federationId,
      );

      const ownerMember = new FederationMember(
        {
          federationId,
          userId: request.ownerUserId,
          role: FederationMemberRole.OWNER,
          status: 'staff',
          joinedAt: now,
          updatedAt: now,
        },
        this.random.uuid(),
      );

      const invite = new FederationInvite(
        {
          federationId,
          createdByUserId: request.ownerUserId,
          kind: 'general',
          code: inviteCode,
          label: 'Convite Inicial',
          targetRole: FederationMemberRole.MEMBER,
          maxUses: null,
          createdAt: now,
          updatedAt: now,
        },
        this.random.uuid(),
      );

      const patchLabel = federation.patchUsed;
      let seasonName = request.identity.seasonName.trim();

      try {
        const receipt = await this.transactionManagerService.execute(
          async () => {
            await this.federationRepository.create(federation);
            await this.federationMemberRepository.create(ownerMember);
            // Fail-fast em colisão P2002 do código de convite antes de inserir competições/jogadores/clubes
            await this.federationInviteRepository.create(invite);

            // Cria a Season para satisfazer FKs de competições/clubes e atualiza com 100% UUIDs na mesma tx (A11-05)
            const createdSeason = await this.createSeasonUseCase.execute({
              id: seasonId,
              federationId,
              number: 1,
              name: request.identity.seasonName,
              launchMode: request.identity.launchMode,
              rulesVersion: 1,
              setupConfig: {},
              financesConfig: {},
              operationsConfig: {},
              draftConfig: {},
              manifestSnapshot,
              manifestFingerprint,
              createdAt: now,
            });
            seasonName = createdSeason.name;

            const provisionedCompetitions =
              await this.provisionSeasonCompetitionsUseCase.execute({
                federationId,
                seasonId,
                leagues: sortedLeagues,
                cups: request.competitions.cups,
                createdAt: now,
              });

            const provisionedPlayersByOptId =
              await this.provisionFederationPlayersUseCase.execute({
                federationId,
                players: selectedOptPlayers.map(({ optPlayer }) => ({
                  optPlayerId: optPlayer.optPlayerId,
                  name: optPlayer.name,
                  shirtName: optPlayer.shirtName,
                  originalClubName: optPlayer.originalClubName,
                  nationality: optPlayer.nationality,
                  nationalityCode: optPlayer.nationalityCode,
                  age: optPlayer.age,
                  heightCm: optPlayer.heightCm,
                  weightKg: optPlayer.weightKg,
                  preferredFoot: optPlayer.preferredFoot,
                  favouredSide: optPlayer.favouredSide,
                  injuryTolerance: optPlayer.injuryTolerance,
                  registeredPosition: optPlayer.registeredPosition,
                  playablePositions: optPlayer.playablePositions,
                  attributes99: optPlayer.attributes99,
                  attributes8: optPlayer.attributes8,
                  specialSkills: optPlayer.specialSkills,
                  growthType: optPlayer.growthType ?? null,
                })),
                createdAt: now,
              });

            const clubsInput: ProvisionClubInput[] = selectedOptClubs.map(
              ({ sourceClubId, optClub }) => {
                const tempDivisionId =
                  clubDivisionTempIdBySourceClubId.get(sourceClubId)!;
                const divisionCompetitionId =
                  provisionedCompetitions.competitionIdByTempId.get(
                    tempDivisionId,
                  ) ?? null;

                return {
                  optClubIndex: optClub.optClubIndex,
                  name: optClub.name,
                  abbreviation: optClub.abbreviation,
                  primaryColor: optClub.primaryColorHex,
                  secondaryColor: optClub.secondaryColorHex,
                  divisionCompetitionId,
                  initialBudget: clubBudgetBySourceClubId.get(sourceClubId)!,
                  isEconomyFrozen: true,
                };
              },
            );

            const clubPlayersInput: ProvisionClubPlayerInput[] = [];
            for (const { sourceClubId, optClub } of selectedOptClubs) {
              const assignedSourcePlayers =
                playersBySourceClubId.get(sourceClubId) ?? [];
              const usedShirts = new Set<number>();

              assignedSourcePlayers.forEach((sourcePlayerId, slotIndex) => {
                const selectedPlayer =
                  selectedPlayerBySourceId.get(sourcePlayerId)!;
                const persistedPlayer = provisionedPlayersByOptId.get(
                  selectedPlayer.optPlayer.optPlayerId,
                )!;
                const preferredShirt = originalShirtByClubAndPlayer.get(
                  `${optClub.optClubIndex}:${selectedPlayer.optPlayer.optPlayerId}`,
                );
                const shirtNumber = pickNextFreeShirtNumber(
                  preferredShirt,
                  usedShirts,
                );
                // Regra: FIN-SAL-01 — persiste salário inicial real baseado no OVR canônico persistido
                const salary = salariesEnabled
                  ? resolveSharedSalaryPerRoundByOverall(
                      persistedPlayer.overall,
                      ovrSalaryTiers,
                    ).salaryPerRound
                  : 0n;

                clubPlayersInput.push({
                  optClubIndex: optClub.optClubIndex,
                  playerId: persistedPlayer.id,
                  optSlotIndex: slotIndex,
                  shirtNumber,
                  salary,
                  isPreAllocated: preAllocatedSet.has(
                    `${sourceClubId}:${sourcePlayerId}`,
                  ),
                });
              });
            }

            const provisionedClubs =
              await this.provisionSeasonClubsUseCase.execute({
                federationId,
                seasonId,
                clubs: clubsInput,
                clubPlayers: clubPlayersInput,
                createdAt: now,
              });

            // Regra: CMP-CAL-01 (8B) — gera grade automática Berger, rodadas e standings iniciais das ligas no Deploy
            await this.initializeSeasonLeagueFixturesUseCase.execute({
              federationId,
              seasonId,
              clubs: clubsInput
                .map((clubInput) => {
                  const clubId = provisionedClubs.clubIdByOptIndex.get(
                    clubInput.optClubIndex,
                  );
                  if (!clubId) return null;
                  return {
                    clubId,
                    divisionCompetitionId: clubInput.divisionCompetitionId,
                  };
                })
                .filter(
                  (
                    item,
                  ): item is {
                    clubId: string;
                    divisionCompetitionId: string | null;
                  } => item !== null,
                ),
              createdAt: now,
            });

            // Regra: A11-05, A07-02, A08-01, A10-02, T04-02, T05-08 — traduz 100% para UUIDs reais na mesma tx ACID
            const translatedConfigs = translateSeasonConfigsToRealUuids({
              snapshotId: snapshot.id,
              positionCounts: request.setup.positionCounts,
              overallRules: request.setup.overallRules,
              selectedClubs: selectedOptClubs.map(
                ({ sourceClubId, optClub }) => ({
                  sourceClubId,
                  optClubIndex: optClub.optClubIndex,
                  clubUuid: provisionedClubs.clubIdByOptIndex.get(
                    optClub.optClubIndex,
                  )!,
                }),
              ),
              selectedPlayers: selectedOptPlayers.map(
                ({ sourcePlayerId, optPlayer }) => ({
                  sourcePlayerId,
                  optPlayerId: optPlayer.optPlayerId,
                  playerUuid: provisionedPlayersByOptId.get(
                    optPlayer.optPlayerId,
                  )!.id,
                }),
              ),
              preAllocatedPlayers: request.setup.preAllocatedPlayers,
              leagues: sortedLeagues,
              cups: request.competitions.cups,
              competitionIdByTempId:
                provisionedCompetitions.competitionIdByTempId,
              seriesIdByTempId: provisionedCompetitions.seriesIdByTempId,
              finances: request.finances,
              operations: request.operations,
              draft: draftWithoutSnapshot,
              effectiveIsDrawLocked,
            });

            await this.updateSeasonConfigsUseCase.execute({
              id: seasonId,
              federationId,
              setupConfig: translatedConfigs.setupConfig,
              financesConfig: translatedConfigs.financesConfig,
              operationsConfig: translatedConfigs.operationsConfig,
              draftConfig: translatedConfigs.draftConfig,
              manifestSnapshot,
              manifestFingerprint,
              updatedAt: now,
            });

            // Regra: FIN-LED-01, FIN-LED-04, FIN-LED-05 — abre contas financeiras + lançamento #1 opening_balance atomicamente
            await this.initializeClubFinancialAccountsUseCase.execute({
              federationId,
              seasonId,
              seasonName,
              actorUserId: request.ownerUserId,
              clubs: provisionedClubs.clubs.map((club) => ({
                clubId: club.clubId,
                clubName: club.name,
                initialBudget: club.initialBudget,
              })),
            });

            // Regra: SQD-TAC-01, T01-02 — inicializa planos táticos 364B EXCLUSIVAMENTE em pre_deploy (nunca em post_deploy)
            if (isPreDeployAutoDraft && clubPlayersInput.length > 0) {
              const formationByOptClubIndex = new Map(
                (snapshot.formations ?? []).map((f) => [f.optClubIndex, f]),
              );
              const squadPlanItems: InitializeClubSquadGamePlanItem[] = [];
              for (const { sourceClubId, optClub } of selectedOptClubs) {
                const clubId = provisionedClubs.clubIdByOptIndex.get(
                  optClub.optClubIndex,
                );
                if (!clubId) continue;
                const assignedSourcePlayers =
                  playersBySourceClubId.get(sourceClubId) ?? [];
                if (assignedSourcePlayers.length < MIN_SQUAD_SIZE) continue;

                squadPlanItems.push({
                  clubId,
                  optFormation:
                    formationByOptClubIndex.get(optClub.optClubIndex) ?? null,
                  preserveOptStarterSlots: false,
                  roster: assignedSourcePlayers.map(
                    (sourcePlayerId, slotIndex) => {
                      const entry =
                        selectedPlayerBySourceId.get(sourcePlayerId)!;
                      const persistedPlayer = provisionedPlayersByOptId.get(
                        entry.optPlayer.optPlayerId,
                      )!;
                      return {
                        playerId: persistedPlayer.id,
                        optSlotIndex: slotIndex,
                        registeredPosition: entry.optPlayer.registeredPosition,
                        playablePositions: entry.optPlayer.playablePositions,
                        overall: persistedPlayer.overall,
                        attributes99: entry.optPlayer.attributes99,
                      };
                    },
                  ),
                });
              }

              if (squadPlanItems.length > 0) {
                await this.initializeClubSquadGamePlansUseCase.execute({
                  federationId,
                  seasonId,
                  clubs: squadPlanItems,
                  createdAt: now,
                });
              }
            }

            await this.recordAuditLogUseCase.execute({
              federationId,
              actorUserId: request.ownerUserId,
              actorRole: FederationMemberRole.OWNER,
              action: 'FEDERATION_DEPLOYED',
              entityType: 'Federation',
              entityId: federationId,
              after: {
                slug: federation.slug,
                seasonId,
                clubsCount: selectedOptClubs.length,
                playersCount: selectedOptPlayers.length,
                competitionsCount:
                  provisionedCompetitions.leaguesCount +
                  provisionedCompetitions.cupsCount,
                inviteCode: invite.code,
                manifestFingerprint,
              },
              ipAddress: request.ipAddress ?? null,
            });

            await this.enqueueOutboxEventUseCase.execute({
              federationId,
              aggregateType: 'Federation',
              aggregateId: federationId,
              eventType: 'FederationDeployed',
              payload: {
                federationId,
                seasonId,
                slug: federation.slug,
                ownerUserId: request.ownerUserId,
                clubsCount: selectedOptClubs.length,
                playersCount: selectedOptPlayers.length,
              },
            });

            const builtReceipt: DeployedFederationReceipt = {
              federationId,
              seasonId,
              federationName: federation.name,
              slug: federation.slug,
              seasonName,
              patchLabel,
              inviteCode: invite.code,
              deployedAtIso: now.toISOString(),
              manifestHash: manifestFingerprint,
              clubsCount: selectedOptClubs.length,
              playersPoolCount: selectedOptPlayers.length,
              leaguesCount: sortedLeagues.length,
              cupsCount: request.competitions.cups.length,
              draftMode: request.draft.draftMode,
              draftSeed: request.draft.seed.trim(),
              isDrawLocked: effectiveIsDrawLocked,
              launchMode: request.identity.launchMode,
              visibility: request.identity.visibility,
              clubAssignmentMode: normalizedClubAssignment.mode,
            };

            if (normalizedIdempotencyKey) {
              await this.deployIdempotencyRepository.create({
                ownerUserId: request.ownerUserId,
                idempotencyKey: normalizedIdempotencyKey,
                federationId,
                requestPayloadHash,
                responseJson: toSafeJsonObject(builtReceipt),
                createdAt: now,
              });
            }

            return builtReceipt;
          },
        );

        return receipt;
      } catch (error: unknown) {
        if (
          error instanceof FederationInviteConflictError &&
          txAttempt < MAX_INVITE_TX_CONFLICT_RETRIES
        ) {
          continue;
        }

        // Corrida concorrente de mesma Idempotency-Key (A11-06): após rollback limpo, devolve recibo original se payload idêntico
        if (
          normalizedIdempotencyKey &&
          (error instanceof DeployIdempotencyKeyConflictError ||
            error instanceof FederationSlugAlreadyExistsError)
        ) {
          const racedReceipt = await this.tryResolveIdempotentReplay(
            request.ownerUserId,
            normalizedIdempotencyKey,
            requestPayloadHash,
          );
          if (racedReceipt) {
            return racedReceipt;
          }
        }

        throw error;
      }
    }

    throw new FederationInviteConflictError(
      'Não foi possível concluir a criação da federação devido a colisões consecutivas no código de convite.',
    );
  }
}
