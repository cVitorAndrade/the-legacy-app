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
import { FederationInviteRepository } from 'src/modules/federation/domain/repositories/federation-invite.repository';
import { FederationMemberRepository } from 'src/modules/federation/domain/repositories/federation-member.repository';
import { FederationRepository } from 'src/modules/federation/domain/repositories/federation.repository';
import { InitializeClubFinancialAccountsUseCase } from 'src/modules/finance/application/use-cases/initialize-club-financial-accounts/initialize-club-financial-accounts.use-case';
import {
  parseOvrSalaryTiers,
  resolveSalaryPerRoundByOverall,
} from 'src/modules/finance/domain/services/finance-policy.service';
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
import {
  InitializeClubSquadGamePlanItem,
  InitializeClubSquadGamePlansUseCase,
} from 'src/modules/squad/application/use-cases/initialize-club-squad-game-plans/initialize-club-squad-game-plans.use-case';
import { TransactionManagerService } from 'src/shared/application/database/protocols/transaction-manager.protocol';
import { FederationLaunchMode } from 'src/shared/domain/enums/federation-launch-mode.enum';
import { FederationMemberRole } from 'src/shared/domain/enums/federation-member-role.enum';
import {
  Pes6PositionCategory,
  getPes6PositionCategory,
} from 'src/shared/domain/pes6/pes6-player.constants';
import { Clock } from 'src/shared/domain/protocols/clock.protocol';
import { Random } from 'src/shared/domain/protocols/random.protocol';
import { JsonObject, JsonValue } from 'src/shared/domain/types/json.type';

const DEFAULT_PLATFORM_BUDGET = 100_000_000;
const PES6_MAX_CLUB_SQUAD_SIZE = 32;
const INVITE_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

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
  manifestFingerprint: string;
  manifestSnapshot?: JsonObject | null;
}

const FORBIDDEN_JSON_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

function toJsonValue(value: unknown): JsonValue | undefined {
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
      const serialized = toJsonValue(entry);
      if (serialized !== undefined) {
        items.push(serialized);
      }
    }
    return items;
  }
  if (typeof value === 'object') {
    const out: JsonObject = {};
    for (const [key, entry] of Object.entries(value)) {
      if (FORBIDDEN_JSON_KEYS.has(key)) {
        continue;
      }
      const serialized = toJsonValue(entry);
      if (serialized !== undefined) {
        out[key] = serialized;
      }
    }
    return out;
  }
  return undefined;
}

function toJsonObject(value: object): JsonObject {
  const serialized = toJsonValue(value);
  return serialized &&
    typeof serialized === 'object' &&
    !Array.isArray(serialized)
    ? serialized
    : {};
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

function assertValidBudgetAmount(value: unknown, label: string): bigint {
  if (
    typeof value !== 'number' ||
    !Number.isFinite(value) ||
    !Number.isSafeInteger(value) ||
    value < 0
  ) {
    throw new InvalidDeployManifestError(
      `Orçamento inválido em "${label}": informe um valor inteiro maior ou igual a zero.`,
      { field: label },
    );
  }
  return BigInt(value);
}

function resolveInitialClubBudget(params: {
  finances: DeployFederationRequest['finances'];
  sourceClubId: string;
  sourceDivisionId: string | null;
}): bigint {
  const { finances, sourceClubId, sourceDivisionId } = params;

  if (
    finances.budgetMode === 'single_value' &&
    finances.singleBudget !== undefined
  ) {
    return assertValidBudgetAmount(
      finances.singleBudget,
      'finances.singleBudget',
    );
  }

  if (
    finances.budgetMode === 'by_division' &&
    sourceDivisionId &&
    finances.divisionBudgets?.[sourceDivisionId] !== undefined
  ) {
    return assertValidBudgetAmount(
      finances.divisionBudgets[sourceDivisionId],
      `finances.divisionBudgets.${sourceDivisionId}`,
    );
  }

  if (
    finances.budgetMode === 'by_club' &&
    finances.clubBudgets?.[sourceClubId] !== undefined
  ) {
    return assertValidBudgetAmount(
      finances.clubBudgets[sourceClubId],
      `finances.clubBudgets.${sourceClubId}`,
    );
  }

  return BigInt(DEFAULT_PLATFORM_BUDGET);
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

@Injectable()
export class DeployFederationUseCase {
  constructor(
    private readonly federationRepository: FederationRepository,
    private readonly federationMemberRepository: FederationMemberRepository,
    private readonly federationInviteRepository: FederationInviteRepository,
    private readonly createSeasonUseCase: CreateSeasonUseCase,
    private readonly provisionSeasonCompetitionsUseCase: ProvisionSeasonCompetitionsUseCase,
    private readonly provisionSeasonClubsUseCase: ProvisionSeasonClubsUseCase,
    private readonly initializeClubFinancialAccountsUseCase: InitializeClubFinancialAccountsUseCase,
    private readonly initializeClubSquadGamePlansUseCase: InitializeClubSquadGamePlansUseCase,
    private readonly provisionFederationPlayersUseCase: ProvisionFederationPlayersUseCase,
    private readonly getOptionFileSnapshotUseCase: GetOptionFileSnapshotUseCase,
    private readonly getDefaultOptionFileCatalogUseCase: GetDefaultOptionFileCatalogUseCase,
    private readonly recordAuditLogUseCase: RecordAuditLogUseCase,
    private readonly enqueueOutboxEventUseCase: EnqueueOutboxEventUseCase,
    private readonly transactionManagerService: TransactionManagerService,
    private readonly clock: Clock,
    private readonly random: Random,
  ) {}

  private generateInviteCode(): string {
    const segment = () => {
      let out = '';
      for (let i = 0; i < 4; i++) {
        out +=
          INVITE_CODE_ALPHABET[
            this.random.nextInt(0, INVITE_CODE_ALPHABET.length - 1)
          ];
      }
      return out;
    };
    return `LGCY-${segment()}-${segment()}`;
  }

  async execute(
    request: DeployFederationRequest,
  ): Promise<DeployedFederationReceipt> {
    const normalizedSlug = request.identity.slug.trim().toLowerCase();
    const existingSlug =
      await this.federationRepository.findBySlug(normalizedSlug);
    if (existingSlug) {
      throw new FederationSlugAlreadyExistsError(normalizedSlug);
    }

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
      if (seenCompetitionIds.has(normalizedCompId)) {
        throw new InvalidDeployManifestError(
          `Identificador de competição duplicado: "${normalizedCompId}".`,
          { competitionId: normalizedCompId },
        );
      }
      seenCompetitionIds.add(normalizedCompId);
    }

    const totalPerClub =
      request.setup.positionCounts.goalkeepers +
      request.setup.positionCounts.defenders +
      request.setup.positionCounts.midfielders +
      request.setup.positionCounts.forwards;

    if (totalPerClub < 11 || totalPerClub > PES6_MAX_CLUB_SQUAD_SIZE) {
      throw new InvalidDeployManifestError(
        `O tamanho do elenco configurado (${totalPerClub}) deve estar entre 11 e ${PES6_MAX_CLUB_SQUAD_SIZE} jogadores.`,
      );
    }

    let totalOverallRuleSlots = 0;
    for (const rule of request.setup.overallRules) {
      if (rule.range.min > rule.range.max) {
        throw new InvalidDeployManifestError(
          `Faixa de Overall inválida em "${rule.id}": o mínimo (${rule.range.min}) não pode ser maior que o máximo (${rule.range.max}).`,
          { ruleId: rule.id },
        );
      }
      totalOverallRuleSlots += rule.quantity;
    }

    if (totalOverallRuleSlots > totalPerClub) {
      throw new InvalidDeployManifestError(
        `A soma das cotas de Overall (${totalOverallRuleSlots}) excede o tamanho do elenco por clube (${totalPerClub}).`,
      );
    }

    // Resolve snapshot real do Option File via use cases do contexto option-file
    let snapshot: Awaited<
      ReturnType<GetDefaultOptionFileCatalogUseCase['execute']>
    > = null;
    if (request.setup.optSnapshotId) {
      try {
        snapshot = await this.getOptionFileSnapshotUseCase.execute(
          request.setup.optSnapshotId,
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
        'Nenhum Option File válido foi encontrado para provisionar clubes e jogadores. Importe um arquivo .opt no Passo 01.',
      );
    }

    const uniqueSelectedClubIds = Array.from(
      new Set(request.setup.selectedClubIds.map((id) => id.trim())),
    );
    if (uniqueSelectedClubIds.length < 2) {
      throw new InvalidDeployManifestError(
        'Selecione pelo menos 2 clubes para criar a federação.',
      );
    }

    const totalDivisionSlots = request.competitions.leagues.reduce(
      (sum, league) => sum + league.clubsCount,
      0,
    );
    if (totalDivisionSlots !== uniqueSelectedClubIds.length) {
      throw new InvalidDeployManifestError(
        `A soma de vagas das divisões (${totalDivisionSlots}) deve coincidir exatamente com a quantidade de clubes selecionados (${uniqueSelectedClubIds.length}).`,
      );
    }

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
    );
    const minPlayersRequired = selectedOptClubs.length * totalPerClub;
    if (uniqueSelectedPlayerIds.length < minPlayersRequired) {
      throw new InvalidDeployManifestError(
        `A pool selecionada (${uniqueSelectedPlayerIds.length}) é insuficiente para ${selectedOptClubs.length} clubes × ${totalPerClub} atletas (${minPlayersRequired} obrigatórios).`,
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
      return { sourcePlayerId: rawPlayerId, optPlayer };
    });

    const selectedClubBySourceId = new Map(
      selectedOptClubs.map((entry) => [entry.sourceClubId, entry.optClub]),
    );
    const selectedPlayerBySourceId = new Map(
      selectedOptPlayers.map((entry) => [
        entry.sourcePlayerId,
        entry.optPlayer,
      ]),
    );

    // Valida previamente os orçamentos antes de abrir a transação
    const sortedLeagues = [...request.competitions.leagues].sort(
      (a, b) => a.divisionLevel - b.divisionLevel,
    );
    const clubDivisionTempIdBySourceClubId = new Map<string, string>();
    const clubBudgetBySourceClubId = new Map<string, bigint>();
    let leagueCursor = 0;
    let filledInLeague = 0;

    for (const { sourceClubId } of selectedOptClubs) {
      while (
        leagueCursor < sortedLeagues.length - 1 &&
        filledInLeague >= sortedLeagues[leagueCursor].clubsCount
      ) {
        leagueCursor++;
        filledInLeague = 0;
      }

      const assignedLeague = sortedLeagues[leagueCursor];
      filledInLeague++;
      clubDivisionTempIdBySourceClubId.set(sourceClubId, assignedLeague.id);
      clubBudgetBySourceClubId.set(
        sourceClubId,
        resolveInitialClubBudget({
          finances: request.finances,
          sourceClubId,
          sourceDivisionId: assignedLeague.id,
        }),
      );
    }

    // Valida pré-alocações e rosterSnapshot (Invariante 3: backend sempre revalida o que a UI simulou)
    const preAllocatedSet = new Set(
      request.setup.preAllocatedPlayers.map(
        (item) => `${item.allocatedClubId}:${item.playerId}`,
      ),
    );
    const assignedPlayerToSourceClub = new Map<string, string>();
    const playersBySourceClubId = new Map<string, string[]>();

    const registerAssignment = (
      sourceClubId: string,
      sourcePlayerId: string,
    ) => {
      const optClub = selectedClubBySourceId.get(sourceClubId);
      const optPlayer = selectedPlayerBySourceId.get(sourcePlayerId);
      if (!optClub || !optPlayer) {
        throw new InvalidDeployManifestError(
          `Alocação inválida: clube "${sourceClubId}" ou jogador "${sourcePlayerId}" fora do escopo selecionado.`,
        );
      }

      const alreadyAssignedClub =
        assignedPlayerToSourceClub.get(sourcePlayerId);
      if (alreadyAssignedClub && alreadyAssignedClub !== sourceClubId) {
        throw new InvalidDeployManifestError(
          `O jogador "${optPlayer.name}" está alocado em dois clubes simultaneamente.`,
        );
      }
      if (alreadyAssignedClub === sourceClubId) {
        return;
      }

      const clubRoster = playersBySourceClubId.get(sourceClubId) ?? [];
      if (clubRoster.length >= PES6_MAX_CLUB_SQUAD_SIZE) {
        throw new InvalidDeployManifestError(
          `O clube "${optClub.name}" excedeu o limite máximo de ${PES6_MAX_CLUB_SQUAD_SIZE} jogadores do PES 6.`,
        );
      }

      assignedPlayerToSourceClub.set(sourcePlayerId, sourceClubId);
      clubRoster.push(sourcePlayerId);
      playersBySourceClubId.set(sourceClubId, clubRoster);
    };

    for (const preAlloc of request.setup.preAllocatedPlayers) {
      registerAssignment(preAlloc.allocatedClubId, preAlloc.playerId);
    }

    const positionLimitByCategory: Record<Pes6PositionCategory, number> = {
      GK: request.setup.positionCounts.goalkeepers,
      DEF: request.setup.positionCounts.defenders,
      MID: request.setup.positionCounts.midfielders,
      FWD: request.setup.positionCounts.forwards,
    };

    // Revalida cotas das pré-alocações por clube mesmo em modo post_deploy
    for (const { sourceClubId, optClub } of selectedOptClubs) {
      const preAssigned = playersBySourceClubId.get(sourceClubId) ?? [];
      if (preAssigned.length > totalPerClub) {
        throw new InvalidDeployManifestError(
          `As pré-alocações de "${optClub.name}" (${preAssigned.length}) excedem o tamanho configurado do elenco (${totalPerClub}).`,
        );
      }
      const preCounts: Record<Pes6PositionCategory, number> = {
        GK: 0,
        DEF: 0,
        MID: 0,
        FWD: 0,
      };
      for (const sourcePlayerId of preAssigned) {
        const optPlayer = selectedPlayerBySourceId.get(sourcePlayerId)!;
        const category = getPes6PositionCategory(optPlayer.registeredPosition);
        preCounts[category] += 1;
        if (preCounts[category] > positionLimitByCategory[category]) {
          throw new InvalidDeployManifestError(
            `As pré-alocações de "${optClub.name}" excedem o limite de ${positionLimitByCategory[category]} atleta(s) na categoria ${category}.`,
          );
        }
      }
    }

    const hasPreDeployAutoRoster =
      request.draft.draftMode === 'balanced_auto' &&
      request.draft.executionTiming === 'pre_deploy' &&
      Boolean(request.draft.rosterSnapshot);

    if (hasPreDeployAutoRoster && request.draft.rosterSnapshot) {
      for (const clubRoster of request.draft.rosterSnapshot.clubs) {
        for (const sourcePlayerId of clubRoster.playerIds) {
          registerAssignment(clubRoster.clubId, sourcePlayerId);
        }
      }

      // Revalida cotas por clube (total, GK/DEF/MID/FWD e faixas de Overall) no backend
      for (const { sourceClubId, optClub } of selectedOptClubs) {
        const assignedSourcePlayers =
          playersBySourceClubId.get(sourceClubId) ?? [];
        if (assignedSourcePlayers.length !== totalPerClub) {
          throw new InvalidDeployManifestError(
            `Elenco pré-sorteado inválido para "${optClub.name}": esperados ${totalPerClub} atletas, recebidos ${assignedSourcePlayers.length}.`,
          );
        }

        const countsByCategory: Record<Pes6PositionCategory, number> = {
          GK: 0,
          DEF: 0,
          MID: 0,
          FWD: 0,
        };
        const clubOveralls: number[] = [];
        for (const sourcePlayerId of assignedSourcePlayers) {
          const optPlayer = selectedPlayerBySourceId.get(sourcePlayerId)!;
          const category = getPes6PositionCategory(
            optPlayer.registeredPosition,
          );
          countsByCategory[category] += 1;
          clubOveralls.push(optPlayer.overall);
        }

        if (
          countsByCategory.GK !== request.setup.positionCounts.goalkeepers ||
          countsByCategory.DEF !== request.setup.positionCounts.defenders ||
          countsByCategory.MID !== request.setup.positionCounts.midfielders ||
          countsByCategory.FWD !== request.setup.positionCounts.forwards
        ) {
          throw new InvalidDeployManifestError(
            `Elenco pré-sorteado de "${optClub.name}" não respeita a estrutura posicional configurada (${request.setup.positionCounts.goalkeepers} GK, ${request.setup.positionCounts.defenders} DEF, ${request.setup.positionCounts.midfielders} MID, ${request.setup.positionCounts.forwards} FWD).`,
          );
        }

        for (const rule of request.setup.overallRules) {
          const matchedCount = clubOveralls.filter(
            (ovr) => ovr >= rule.range.min && ovr <= rule.range.max,
          ).length;
          if (matchedCount < rule.quantity) {
            throw new InvalidDeployManifestError(
              `Elenco pré-sorteado de "${optClub.name}" não atende à faixa de Overall ${rule.range.min}–${rule.range.max} (esperado mínimo ${rule.quantity}, encontrado ${matchedCount}).`,
              { ruleId: rule.id },
            );
          }
        }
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

    const now = this.clock.now();
    const federationId = this.random.uuid();
    const seasonId = this.random.uuid();
    const status = deriveFederationStatus(
      request.identity.visibility,
      request.identity.launchMode,
    );

    const financesConfigJson = toJsonObject(request.finances);
    const operationsConfigJson = toJsonObject(request.operations);
    const { rosterSnapshot: _rosterSnapshot, ...draftConfigWithoutSnapshot } =
      request.draft;
    void _rosterSnapshot;
    const draftConfigJson = toJsonObject(draftConfigWithoutSnapshot);

    const salariesEnabled = request.finances.salariesEnabled === true;
    const economyModel = salariesEnabled
      ? 'Ledger + Salários'
      : 'Ledger Isolado';
    const formatLabel =
      request.competitions.leagues.length > 1
        ? `Master Liga (${request.competitions.leagues.length} Div.)`
        : 'Master Liga';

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
        scheduleCadence: 'Semanal',
        clubAssignmentMode: request.clubAssignment.mode,
        clubAssignmentPolicy: request.clubAssignment,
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
        manifestFingerprint: request.manifestFingerprint,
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
        code: this.generateInviteCode(),
        label: 'Convite Inicial',
        targetRole: FederationMemberRole.MEMBER,
        maxUses: null,
        createdAt: now,
        updatedAt: now,
      },
      this.random.uuid(),
    );

    let seasonName = request.identity.seasonName.trim();
    const patchLabel = federation.patchUsed;

    await this.transactionManagerService.execute(async () => {
      await this.federationRepository.create(federation);
      await this.federationMemberRepository.create(ownerMember);

      const createdSeason = await this.createSeasonUseCase.execute({
        id: seasonId,
        federationId,
        number: 1,
        name: request.identity.seasonName,
        launchMode: request.identity.launchMode,
        rulesVersion: 1,
        setupConfig: {
          optSnapshotId: snapshot.id,
          positionCounts: request.setup.positionCounts,
          overallRules: request.setup.overallRules.map((rule) => ({
            id: rule.id,
            range: { min: rule.range.min, max: rule.range.max },
            quantity: rule.quantity,
          })),
          preAllocatedPlayers: request.setup.preAllocatedPlayers.map(
            (item) => ({
              playerId: item.playerId,
              allocatedClubId: item.allocatedClubId,
            }),
          ),
        },
        financesConfig: financesConfigJson,
        operationsConfig: operationsConfigJson,
        draftConfig: draftConfigJson,
        manifestSnapshot: request.manifestSnapshot ?? null,
        manifestFingerprint: request.manifestFingerprint,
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
            provisionedCompetitions.competitionIdByTempId.get(tempDivisionId) ??
            null;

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

      const ovrSalaryTiers = parseOvrSalaryTiers(financesConfigJson);
      const clubPlayersInput: ProvisionClubPlayerInput[] = [];
      for (const { sourceClubId, optClub } of selectedOptClubs) {
        const assignedSourcePlayers =
          playersBySourceClubId.get(sourceClubId) ?? [];
        const usedShirts = new Set<number>();

        assignedSourcePlayers.forEach((sourcePlayerId, slotIndex) => {
          const optPlayer = selectedPlayerBySourceId.get(sourcePlayerId)!;
          const persistedPlayer = provisionedPlayersByOptId.get(
            optPlayer.optPlayerId,
          )!;
          const preferredShirt = originalShirtByClubAndPlayer.get(
            `${optClub.optClubIndex}:${optPlayer.optPlayerId}`,
          );
          const shirtNumber = pickNextFreeShirtNumber(
            preferredShirt,
            usedShirts,
          );
          // Regra: FIN-SAL-01 — persiste salário inicial real baseado no OVR canônico persistido e tabela OvrSalaryTier
          const salary = salariesEnabled
            ? resolveSalaryPerRoundByOverall(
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

      const provisionedClubs = await this.provisionSeasonClubsUseCase.execute({
        federationId,
        seasonId,
        clubs: clubsInput,
        clubPlayers: clubPlayersInput,
        createdAt: now,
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

      // Regra: SQD-TAC-01 — inicializa planos táticos 364B para clubes com elenco já provisionado (>= 11 atletas)
      if (clubPlayersInput.length > 0) {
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
          if (assignedSourcePlayers.length < 11) continue;

          squadPlanItems.push({
            clubId,
            optFormation:
              formationByOptClubIndex.get(optClub.optClubIndex) ?? null,
            // Elenco pré-sorteado não preserva ordem física da .opt: escolhe XI ótimo com GK no slot 0
            preserveOptStarterSlots: false,
            roster: assignedSourcePlayers.map((sourcePlayerId, slotIndex) => {
              const optPlayer = selectedPlayerBySourceId.get(sourcePlayerId)!;
              const persistedPlayer = provisionedPlayersByOptId.get(
                optPlayer.optPlayerId,
              )!;
              return {
                playerId: persistedPlayer.id,
                optSlotIndex: slotIndex,
                registeredPosition: optPlayer.registeredPosition,
                playablePositions: optPlayer.playablePositions,
                overall: persistedPlayer.overall,
                attributes99: optPlayer.attributes99,
              };
            }),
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

      await this.federationInviteRepository.create(invite);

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
          manifestFingerprint: request.manifestFingerprint,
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
    });

    return {
      federationId,
      seasonId,
      federationName: federation.name,
      slug: federation.slug,
      seasonName,
      patchLabel,
      inviteCode: invite.code,
      deployedAtIso: now.toISOString(),
      manifestHash: request.manifestFingerprint,
      clubsCount: selectedOptClubs.length,
      playersPoolCount: selectedOptPlayers.length,
      leaguesCount: request.competitions.leagues.length,
      cupsCount: request.competitions.cups.length,
      draftMode: request.draft.draftMode,
      draftSeed: request.draft.seed,
      isDrawLocked: request.draft.isDrawLocked,
      launchMode: request.identity.launchMode,
      visibility: request.identity.visibility,
      clubAssignmentMode: request.clubAssignment.mode,
    };
  }
}
