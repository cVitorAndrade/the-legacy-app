import {
  AUCTION_OPENER_ROLES,
  BID_INCREMENT_MODES,
  CARD_COUNT_SCOPES,
  CONFLICT_RESOLVER_ROLES,
  DEADLINE_EXPIRE_ACTIONS,
  DIRECT_PROPOSAL_APPROVAL_MODES,
  MAX_AUCTION_ANTI_SNIPING_MINUTES,
  MAX_AUCTION_DURATION_HOURS,
  MAX_AUCTION_INCREMENT_PERCENT,
  MAX_AUTO_APPROVAL_HOURS,
  MAX_DIRECT_PROPOSAL_RESPONSE_HOURS,
  MAX_EARLY_WARNING_HOURS,
  MAX_EXPIRE_EXTEND_HOURS,
  MAX_LEAGUE_ROUNDS,
  MAX_LOAN_DURATION_ROUNDS,
  MAX_MAX_ATTRIBUTE_CAP,
  MAX_MONETARY_ENTRY_AMOUNT_NUMBER,
  MAX_POST_ROUND_GRACE_HOURS,
  MAX_RED_CARD_SUSPENSION_MATCHES,
  MAX_TRAINING_CLUB_SLOTS,
  MAX_TRANSFER_PRICE_OVR_PERCENT,
  MAX_TRANSFER_WINDOWS,
  MAX_WINDOW_TRANSFER_LIMIT,
  MAX_WO_SEASON_LIMIT,
  MAX_WO_WINNER_GOALS,
  MAX_YELLOW_CARD_RESET_ROUNDS,
  MAX_YELLOW_CARDS_THRESHOLD,
  MIN_AUCTION_ANTI_SNIPING_MINUTES,
  MIN_AUCTION_DURATION_HOURS,
  MIN_AUCTION_INCREMENT_PERCENT,
  MIN_AUTO_APPROVAL_HOURS,
  MIN_DIRECT_PROPOSAL_RESPONSE_HOURS,
  MIN_EARLY_WARNING_HOURS,
  MIN_EXPIRE_EXTEND_HOURS,
  MIN_LOAN_DURATION_ROUNDS,
  MIN_MAX_ATTRIBUTE_CAP,
  MIN_POST_ROUND_GRACE_HOURS,
  MIN_RED_CARD_SUSPENSION_MATCHES,
  MIN_TRAINING_CLUB_SLOTS,
  MIN_TRANSFER_PRICE_MODES,
  MIN_TRANSFER_PRICE_OVR_PERCENT,
  MIN_WINDOW_TRANSFER_LIMIT,
  MIN_WO_SEASON_LIMIT,
  MIN_WO_WINNER_GOALS,
  MIN_YELLOW_CARD_RESET_ROUNDS,
  MIN_YELLOW_CARDS_THRESHOLD,
  PLAYER_RATINGS_MODES,
  RESULT_APPROVAL_MODES,
  RESULT_DETAIL_LEVELS,
  RESULT_REGISTER_MODES,
  TRAINING_DURATION_MULTIPLIERS,
  TRAINING_PROGRESS_MODES,
  TRANSFER_WINDOW_REGIMES,
  WINDOW_BOUNDARY_TYPES,
  YELLOW_CARD_RESET_MODES,
  isStrictUtcIsoDateTime,
  type AuctionOpenerRole,
  type BidIncrementMode,
  type CardCountScope,
  type ConflictResolverRole,
  type DeadlineExpireAction,
  type DirectProposalApprovalMode,
  type MinTransferPriceMode,
  type PlayerRatingsMode,
  type ResultApprovalMode,
  type ResultDetailLevel,
  type ResultRegisterMode,
  type TrainingDurationMultiplier,
  type TrainingProgressMode,
  type TransferWindowRegime,
  type WindowBoundaryType,
  type YellowCardResetMode,
} from '@repo/contracts';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';
import {
  IsTrimmedNotEmpty,
  MinWhen,
  SatisfiesConstraint,
} from './deploy-validation.decorators';

export class DeployTransferWindowDto {
  @IsTrimmedNotEmpty()
  @MaxLength(64)
  id!: string;

  @IsTrimmedNotEmpty()
  @MinLength(2)
  @MaxLength(60)
  name!: string;

  @IsIn(WINDOW_BOUNDARY_TYPES)
  @SatisfiesConstraint<DeployTransferWindowDto>(
    'validWindowOpenBoundary',
    (value, obj) => {
      if (value === 'date') {
        return (
          typeof obj.openDateTime === 'string' &&
          isStrictUtcIsoDateTime(obj.openDateTime)
        );
      }
      if (value === 'competition_round') {
        return (
          typeof obj.openCompetitionId === 'string' &&
          obj.openCompetitionId.trim().length > 0 &&
          obj.openCompetitionId.trim() !== 'none' &&
          typeof obj.openRound === 'number' &&
          Number.isInteger(obj.openRound) &&
          obj.openRound >= 1 &&
          obj.openRound <= MAX_LEAGUE_ROUNDS
        );
      }
      return true;
    },
    'Abertura de janela inválida: informe openDateTime em UTC ("Z") para tipo "date" ou openCompetitionId + openRound (1..62) para tipo "competition_round".',
  )
  openType!: WindowBoundaryType;

  @IsOptional()
  @IsString()
  @SatisfiesConstraint<DeployTransferWindowDto>(
    'validWindowOpenDateTimeFormat',
    (value, obj) =>
      obj.openType !== 'date' ||
      (typeof value === 'string' && isStrictUtcIsoDateTime(value)),
    'openDateTime deve estar em formato ISO-8601 UTC ("Z") válido.',
  )
  openDateTime?: string | null;

  @IsOptional()
  @IsString()
  openCompetitionId?: string | null;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(MAX_LEAGUE_ROUNDS)
  openRound?: number | null;

  @IsIn(WINDOW_BOUNDARY_TYPES)
  @SatisfiesConstraint<DeployTransferWindowDto>(
    'validWindowCloseBoundary',
    (value, obj) => {
      if (value === 'date') {
        if (
          typeof obj.closeDateTime !== 'string' ||
          !isStrictUtcIsoDateTime(obj.closeDateTime)
        ) {
          return false;
        }
        if (
          obj.openType === 'date' &&
          typeof obj.openDateTime === 'string' &&
          isStrictUtcIsoDateTime(obj.openDateTime)
        ) {
          return Date.parse(obj.closeDateTime) > Date.parse(obj.openDateTime);
        }
        return true;
      }
      if (value === 'competition_round') {
        if (
          typeof obj.closeCompetitionId !== 'string' ||
          obj.closeCompetitionId.trim().length === 0 ||
          obj.closeCompetitionId.trim() === 'none' ||
          typeof obj.closeRound !== 'number' ||
          !Number.isInteger(obj.closeRound) ||
          obj.closeRound < 1 ||
          obj.closeRound > MAX_LEAGUE_ROUNDS
        ) {
          return false;
        }
        if (
          obj.openType === 'competition_round' &&
          typeof obj.openCompetitionId === 'string' &&
          obj.openCompetitionId.trim() === obj.closeCompetitionId.trim() &&
          typeof obj.openRound === 'number'
        ) {
          return obj.closeRound >= obj.openRound;
        }
        return true;
      }
      return true;
    },
    'Fechamento de janela inválido: informe closeDateTime UTC posterior a openDateTime para "date" ou closeCompetitionId + closeRound >= openRound para "competition_round".',
  )
  closeType!: WindowBoundaryType;

  @IsOptional()
  @IsString()
  @SatisfiesConstraint<DeployTransferWindowDto>(
    'validWindowCloseDateTimeFormat',
    (value, obj) =>
      obj.closeType !== 'date' ||
      (typeof value === 'string' && isStrictUtcIsoDateTime(value)),
    'closeDateTime deve estar em formato ISO-8601 UTC ("Z") válido.',
  )
  closeDateTime?: string | null;

  @IsOptional()
  @IsString()
  closeCompetitionId?: string | null;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(MAX_LEAGUE_ROUNDS)
  closeRound?: number | null;
}

function validateTransferWindowsNoDuplicatesOrOverlap(
  windows: readonly DeployTransferWindowDto[],
): boolean {
  const seenIds = new Set<string>();
  const dateRanges: Array<{ start: number; end: number }> = [];
  const roundRangesByComp = new Map<
    string,
    Array<{ start: number; end: number }>
  >();

  for (const win of windows) {
    if (typeof win !== 'object' || win === null) {
      return false;
    }
    const id = typeof win.id === 'string' ? win.id.trim() : '';
    if (!id || seenIds.has(id)) {
      return false;
    }
    seenIds.add(id);

    if (
      win.openType === 'date' &&
      win.closeType === 'date' &&
      typeof win.openDateTime === 'string' &&
      typeof win.closeDateTime === 'string' &&
      isStrictUtcIsoDateTime(win.openDateTime) &&
      isStrictUtcIsoDateTime(win.closeDateTime)
    ) {
      const start = Date.parse(win.openDateTime);
      const end = Date.parse(win.closeDateTime);
      for (const existing of dateRanges) {
        if (start <= existing.end && existing.start <= end) {
          return false;
        }
      }
      dateRanges.push({ start, end });
    }

    if (
      win.openType === 'competition_round' &&
      win.closeType === 'competition_round' &&
      typeof win.openCompetitionId === 'string' &&
      typeof win.closeCompetitionId === 'string' &&
      win.openCompetitionId.trim() === win.closeCompetitionId.trim() &&
      typeof win.openRound === 'number' &&
      typeof win.closeRound === 'number'
    ) {
      const compId = win.openCompetitionId.trim();
      const existingList = roundRangesByComp.get(compId) ?? [];
      for (const existing of existingList) {
        if (win.openRound <= existing.end && existing.start <= win.closeRound) {
          return false;
        }
      }
      existingList.push({ start: win.openRound, end: win.closeRound });
      roundRangesByComp.set(compId, existingList);
    }
  }

  return true;
}

/**
 * Regra: MAT-RPT-01, MAT-PRZ-01, MAT-WO-01, MAT-DIS-01, MAT-AUT-01, TRN-EVO-01, MKT-TRF-02, MKT-AUT-01, MKT-LOA-01 (A07/A09/A10)
 * Contrato estrito do Passo 04 (sem rawConfig opaco, sem auto_immediate/releaseClause/windowAppliesTo/emergencyWindowEnabled/calendar_week/admin_or_moderator).
 */
export class DeployOperationsDto {
  // 04A. Registro de Resultados, Notas & Conflitos
  @IsIn(RESULT_REGISTER_MODES)
  registerMode!: ResultRegisterMode;

  @IsBoolean()
  @SatisfiesConstraint<DeployOperationsDto>(
    'validAutoConfirmMatchingScore',
    (value, obj) => {
      if (value !== true) {
        return true;
      }
      return obj.approvalMode === 'auto_timed' && obj.registerMode !== 'admin';
    },
    'autoConfirmMatchingScore só pode ser ativo quando approvalMode = "auto_timed" e registerMode != "admin".',
  )
  autoConfirmMatchingScore!: boolean;

  @IsIn(RESULT_DETAIL_LEVELS)
  resultDetailLevel!: ResultDetailLevel;

  @IsIn(PLAYER_RATINGS_MODES)
  @SatisfiesConstraint<DeployOperationsDto>(
    'validPlayerRatingsMode',
    (value, obj) => {
      if (value === 'off') {
        return true;
      }
      return obj.resultDetailLevel === 'full_with_cards';
    },
    'playerRatingsMode só pode ser "optional" ou "required" quando resultDetailLevel = "full_with_cards".',
  )
  playerRatingsMode!: PlayerRatingsMode;

  @IsBoolean()
  technicalStatsEnabled!: boolean;

  @IsBoolean()
  @SatisfiesConstraint<DeployOperationsDto>(
    'requireScreenshotDisabledForAdminOnly',
    (value, obj) => value !== true || obj.registerMode !== 'admin',
    'requireScoreScreenshot deve ser false quando registerMode = "admin".',
  )
  requireScoreScreenshot!: boolean;

  @IsIn(RESULT_APPROVAL_MODES)
  approvalMode!: ResultApprovalMode;

  @IsInt()
  @Min(MIN_AUTO_APPROVAL_HOURS)
  @Max(MAX_AUTO_APPROVAL_HOURS)
  autoApprovalHours!: number;

  @IsIn(CONFLICT_RESOLVER_ROLES)
  conflictResolver!: ConflictResolverRole;

  // 04B. Prazos e W.O.
  @IsInt()
  @Min(MIN_POST_ROUND_GRACE_HOURS)
  @Max(MAX_POST_ROUND_GRACE_HOURS)
  postRoundGraceHours!: number;

  @IsIn(DEADLINE_EXPIRE_ACTIONS)
  @SatisfiesConstraint<DeployOperationsDto>(
    'validExpireActionForRegisterMode',
    (value, obj) => {
      if (obj.registerMode !== 'admin') {
        return true;
      }
      return value !== 'auto_wo' && value !== 'mark_not_played';
    },
    'Com registerMode = "admin", expireAction não pode ser "auto_wo" nem "mark_not_played".',
  )
  expireAction!: DeadlineExpireAction;

  @IsInt()
  @Min(MIN_EXPIRE_EXTEND_HOURS)
  @Max(MAX_EXPIRE_EXTEND_HOURS)
  expireExtendHours!: number;

  @IsBoolean()
  earlyWarningEnabled!: boolean;

  @IsInt()
  @Min(MIN_EARLY_WARNING_HOURS)
  @Max(MAX_EARLY_WARNING_HOURS)
  earlyWarningHours!: number;

  @IsInt()
  @Min(MIN_WO_WINNER_GOALS)
  @Max(MAX_WO_WINNER_GOALS)
  woDefaultWinnerGoals!: number;

  @IsBoolean()
  woFineEnabled!: boolean;

  @IsInt()
  @Min(0)
  @Max(MAX_MONETARY_ENTRY_AMOUNT_NUMBER)
  @MinWhen<DeployOperationsDto>(1, (o) => o.woFineEnabled)
  woFineAmount!: number;

  @IsBoolean()
  woSeasonLimitEnabled!: boolean;

  @IsInt()
  @Min(MIN_WO_SEASON_LIMIT)
  @Max(MAX_WO_SEASON_LIMIT)
  woSeasonLimitCount!: number;

  // 04C. Disciplina
  @IsIn(CARD_COUNT_SCOPES)
  cardCountScope!: CardCountScope;

  @IsBoolean()
  @SatisfiesConstraint<DeployOperationsDto>(
    'yellowSuspensionRequiresFullDetail',
    (value, obj) =>
      value !== true || obj.resultDetailLevel === 'full_with_cards',
    'Suspensão por cartões amarelos exige resultDetailLevel = "full_with_cards".',
  )
  yellowCardSuspensionEnabled!: boolean;

  @IsInt()
  @Min(MIN_YELLOW_CARDS_THRESHOLD)
  @Max(MAX_YELLOW_CARDS_THRESHOLD)
  yellowCardsThreshold!: number;

  @IsIn(YELLOW_CARD_RESET_MODES)
  @SatisfiesConstraint<DeployOperationsDto>(
    'yellowResetIncompatibleWithFederationWide',
    (value, obj) =>
      !obj.yellowCardSuspensionEnabled ||
      obj.cardCountScope !== 'federation_wide' ||
      value !== 'each_knockout_phase',
    'yellowCardResetMode = "each_knockout_phase" é proibido sob cardCountScope = "federation_wide".',
  )
  yellowCardResetMode!: YellowCardResetMode;

  @IsInt()
  @Min(MIN_YELLOW_CARD_RESET_ROUNDS)
  @Max(MAX_YELLOW_CARD_RESET_ROUNDS)
  yellowCardResetRounds!: number;

  @IsBoolean()
  @SatisfiesConstraint<DeployOperationsDto>(
    'redSuspensionRequiresFullDetail',
    (value, obj) =>
      value !== true || obj.resultDetailLevel === 'full_with_cards',
    'Suspensão por cartão vermelho exige resultDetailLevel = "full_with_cards".',
  )
  redCardSuspensionEnabled!: boolean;

  @IsInt()
  @Min(MIN_RED_CARD_SUSPENSION_MATCHES)
  @Max(MAX_RED_CARD_SUSPENSION_MATCHES)
  redCardSuspensionMatches!: number;

  // 04D. Treinos & Evolução (toggle mestre único, 6 estações, maxAttributeCap 85..99, closed_round, sem aceleração)
  @IsBoolean()
  trainingEnabled!: boolean;

  @IsIn(TRAINING_PROGRESS_MODES)
  trainingProgressBy!: TrainingProgressMode;

  @IsBoolean()
  trainingAllowStats!: boolean;

  @IsBoolean()
  trainingAllowSpecialSkills!: boolean;

  @IsBoolean()
  @SatisfiesConstraint<DeployOperationsDto>(
    'trainingRequiresAtLeastOneCategory',
    (value, obj) =>
      !obj.trainingEnabled ||
      obj.trainingAllowStats ||
      obj.trainingAllowSpecialSkills ||
      value === true,
    'Quando trainingEnabled = true, habilite ao menos uma categoria treinável (stats, estrelas ou posições).',
  )
  trainingAllowPositions!: boolean;

  @IsIn(TRAINING_DURATION_MULTIPLIERS)
  trainingDurationMultiplier!: TrainingDurationMultiplier;

  @IsInt()
  @Min(MIN_TRAINING_CLUB_SLOTS)
  @Max(MAX_TRAINING_CLUB_SLOTS)
  trainingClubSlotLimit!: number;

  @IsInt()
  @Min(MIN_MAX_ATTRIBUTE_CAP)
  @Max(MAX_MAX_ATTRIBUTE_CAP)
  maxAttributeCap!: number;

  // 04E. Mercado, Propostas, Janelas, Leilões & Empréstimos (sem windowAppliesTo*, emergencyWindowEnabled, releaseClause*)
  @IsIn(AUCTION_OPENER_ROLES)
  auctionOpenerRole!: AuctionOpenerRole;

  @IsBoolean()
  directProposalsEnabled!: boolean;

  @IsIn(DIRECT_PROPOSAL_APPROVAL_MODES)
  directProposalApprovalMode!: DirectProposalApprovalMode;

  @IsInt()
  @Min(MIN_DIRECT_PROPOSAL_RESPONSE_HOURS)
  @Max(MAX_DIRECT_PROPOSAL_RESPONSE_HOURS)
  directProposalResponseHours!: number;

  @IsBoolean()
  allowCounterProposals!: boolean;

  @IsBoolean()
  allowPlayerSwaps!: boolean;

  @IsIn(MIN_TRANSFER_PRICE_MODES)
  minTransferPriceMode!: MinTransferPriceMode;

  @IsInt()
  @Min(0)
  @Max(MAX_MONETARY_ENTRY_AMOUNT_NUMBER)
  minTransferPriceFixedAmount!: number;

  @IsInt()
  @Min(MIN_TRANSFER_PRICE_OVR_PERCENT)
  @Max(MAX_TRANSFER_PRICE_OVR_PERCENT)
  minTransferPriceOvrPercent!: number;

  @IsIn(TRANSFER_WINDOW_REGIMES)
  windowRegime!: TransferWindowRegime;

  // Regra: MKT-TRF-02 (A10-07) — IDs únicos e sem sobreposição entre janelas do mesmo tipo
  @IsArray()
  @ArrayMaxSize(MAX_TRANSFER_WINDOWS)
  @ValidateNested({ each: true })
  @Type(() => DeployTransferWindowDto)
  @SatisfiesConstraint<DeployOperationsDto>(
    'validTransferWindowsNoOverlap',
    (value) =>
      Array.isArray(value) &&
      validateTransferWindowsNoDuplicatesOrOverlap(
        value as readonly DeployTransferWindowDto[],
      ),
    'transferWindows não pode conter IDs duplicados nem janelas sobrepostas de datas ou rodadas da mesma competição.',
  )
  transferWindows!: DeployTransferWindowDto[];

  @IsBoolean()
  windowTransferLimitsEnabled!: boolean;

  @IsInt()
  @Min(MIN_WINDOW_TRANSFER_LIMIT)
  @Max(MAX_WINDOW_TRANSFER_LIMIT)
  maxIncomingPerWindow!: number;

  @IsInt()
  @Min(MIN_WINDOW_TRANSFER_LIMIT)
  @Max(MAX_WINDOW_TRANSFER_LIMIT)
  maxOutgoingPerWindow!: number;

  @IsInt()
  @Min(MIN_AUCTION_DURATION_HOURS)
  @Max(MAX_AUCTION_DURATION_HOURS)
  auctionDefaultDurationHours!: number;

  @IsIn(BID_INCREMENT_MODES)
  auctionMinIncrementMode!: BidIncrementMode;

  @IsInt()
  @Min(0)
  @Max(MAX_MONETARY_ENTRY_AMOUNT_NUMBER)
  @MinWhen<DeployOperationsDto>(
    1,
    (o) => o.auctionMinIncrementMode === 'fixed_amount',
  )
  auctionMinIncrementFixedAmount!: number;

  @IsInt()
  @Min(MIN_AUCTION_INCREMENT_PERCENT)
  @Max(MAX_AUCTION_INCREMENT_PERCENT)
  auctionMinIncrementPercent!: number;

  @IsBoolean()
  auctionHiddenReserveEnabled!: boolean;

  @IsBoolean()
  auctionAntiSnipingEnabled!: boolean;

  @IsInt()
  @Min(MIN_AUCTION_ANTI_SNIPING_MINUTES)
  @Max(MAX_AUCTION_ANTI_SNIPING_MINUTES)
  auctionAntiSnipingWindowMinutes!: number;

  @IsInt()
  @Min(MIN_AUCTION_ANTI_SNIPING_MINUTES)
  @Max(MAX_AUCTION_ANTI_SNIPING_MINUTES)
  auctionAntiSnipingExtensionMinutes!: number;

  @IsBoolean()
  @SatisfiesConstraint<DeployOperationsDto>(
    'loansRequireDirectProposals',
    (value, obj) => value !== true || obj.directProposalsEnabled === true,
    'Empréstimos exigem directProposalsEnabled = true.',
  )
  loansEnabled!: boolean;

  @IsInt()
  @Min(MIN_LOAN_DURATION_ROUNDS)
  @Max(MAX_LOAN_DURATION_ROUNDS)
  loanMaxDurationRounds!: number;

  @IsBoolean()
  loanOriginCanRecall!: boolean;
}
