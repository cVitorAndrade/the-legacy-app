"use client";

import { useCallback, useEffect, useMemo, useReducer, useRef } from "react";
import { useRouter } from "next/navigation";
import { MAX_OVR, MIN_OVR } from "@repo/contracts";
import axios from "axios";
import z from "zod";
import {
  buildDeployFederationApiPayload,
  deployFederationClient,
} from "../../../../../../lib/federations.api";
import {
  EMPTY_OPT_CATALOG,
  type OptionFileCatalogResponse,
} from "../../../../../../lib/option-file.api";
import { useActiveOptCatalog } from "../../_shared/use-active-opt-catalog";
import {
  createDefaultClubAssignmentPolicy,
  type ClubAssignmentPolicy,
} from "../../../_shared/club-assignment";
import {
  notifyUserMembershipsChanged,
  saveActiveFederationId,
} from "../../../_shared/user-memberships-store";
import {
  WIZARD_ROUTES,
  WIZARD_STORAGE_KEYS,
} from "../../_shared/wizard-steps";
import {
  MAX_PLAYERS_PER_CLUB,
  MIN_PLAYERS_PER_CLUB,
} from "../../setup/_components/draft-setup-types";
import type {
  CupConfig,
  LeagueConfig,
} from "../../competitions/_components/types";
import {
  DEFAULT_PLATFORM_BUDGET,
  createDefaultCupPrizeConfig,
  createDefaultDivisionPositionPrizes,
  createInitialFinancesConfig,
  getDefaultDivisionBudget,
  type CupPrizeConfig,
  type DivisionPositionPrizeTier,
  type FinancesConfig,
} from "../../finances/_components/finances-types";
import {
  createInitialOperationsConfig,
  type OperationsConfig,
} from "../../market/_components/operations-types";
import {
  MAX_DRAFT_SEED_LENGTH,
  MAX_OVR_SPREAD_TENTHS,
  MAX_PICK_TIMER_SECONDS,
  MAX_POST_DEPLOY_REROLLS,
  MIN_OVR_SPREAD_TENTHS,
  MIN_PICK_TIMER_SECONDS,
  MIN_POST_DEPLOY_REROLLS,
  createInitialDraftConfig,
  type DraftConfig,
  type DraftSimulationResult,
} from "../../draft/_components/draft-types";
import { simulateBalancedDraft } from "../../draft/_components/draft-engine";
import {
  MAX_FEDERATION_DESCRIPTION_LENGTH,
  MAX_FEDERATION_NAME_LENGTH,
  MAX_FEDERATION_SLUG_LENGTH,
  MAX_PATCH_LABEL_LENGTH,
  MAX_SEASON_NAME_LENGTH,
  buildDeployManifest,
  buildDraftSetupContext,
  buildFinancesContexts,
  createDefaultReviewSnapshot,
  createInitialReviewIdentity,
  slugifyFederationName,
  type DeployedFederationReceipt,
  type FederationDeployManifest,
  type FederationLaunchMode,
  type FederationVisibility,
  type ReviewHydratedSnapshot,
  type ReviewIdentityConfig,
  type ReviewSectionId,
} from "./review-types";
import { validateReviewAudit } from "./review-validation";

const step1StorageSchema = z.object({
  optSnapshotId: z.string().nullable().optional(),
  optStatus: z
    .enum(["idle", "ready", "uploading", "completed", "error"])
    .optional(),
  optFileName: z.string().nullable().optional(),
  positionCounts: z
    .object({
      goalkeepers: z.number().int().min(1).max(MAX_PLAYERS_PER_CLUB),
      defenders: z.number().int().min(1).max(MAX_PLAYERS_PER_CLUB),
      midfielders: z.number().int().min(1).max(MAX_PLAYERS_PER_CLUB),
      forwards: z.number().int().min(1).max(MAX_PLAYERS_PER_CLUB),
    })
    .refine(
      (counts) => {
        const total =
          counts.goalkeepers +
          counts.defenders +
          counts.midfielders +
          counts.forwards;
        return total >= MIN_PLAYERS_PER_CLUB && total <= MAX_PLAYERS_PER_CLUB;
      },
      { message: "Total de atletas fora da faixa" },
    )
    .optional(),
  selectedClubIds: z.array(z.string()).optional(),
  selectedPlayerIds: z.array(z.string()).optional(),
  overallRules: z
    .array(
      z
        .object({
          id: z.string().min(1),
          range: z.object({
            min: z.number().int().min(MIN_OVR).max(MAX_OVR),
            max: z.number().int().min(MIN_OVR).max(MAX_OVR),
          }),
          quantity: z.number().int().min(1).max(MAX_PLAYERS_PER_CLUB),
        })
        .refine((rule) => rule.range.min <= rule.range.max),
    )
    .optional(),
  preAllocatedPlayers: z
    .array(
      z.object({
        id: z.string().min(1),
        playerId: z.string().min(1),
        name: z.string().min(1),
        positions: z.array(z.string()),
        allocatedClubId: z.string().min(1),
        allocatedAt: z.string().min(1),
        overall: z.number().int().min(1).max(99),
      }),
    )
    .optional(),
});

const tiebreakerCriterionSchema = z.object({
  id: z.string().min(1),
  title: z.string(),
  description: z.string(),
});

const scheduleSettingsSchema = z.object({
  startTrigger: z.enum(["date", "after_round", "after_competition", "manual"]),
  startDateTime: z.string(),
  startReferenceCompetitionId: z.string(),
  startAfterRound: z.number().int(),
  roundDateModel: z.enum(["manual", "fixed", "recurrent", "none"]),
  roundDurationDays: z.number().int().min(1),
  roundOpeningWeekday: z.string(),
  autoOpenNextRound: z.boolean(),
});

const leagueConfigSchema = scheduleSettingsSchema.extend({
  id: z.string().min(1),
  name: z.string(),
  acronym: z.string(),
  divisionLevel: z.number().int().min(1),
  clubsCount: z.number().int().min(2),
  color: z.string(),
  leagueFormat: z.enum(["points", "points_knockout"]),
  format: z.enum(["single", "round_trip"]),
  playoffQualifiers: z.number().int().min(0),
  playoffLegs: z.enum(["single_leg", "two_legs"]),
  playoffFinalLegs: z.enum(["single_leg", "two_legs"]),
  pointsWin: z.number().int(),
  pointsDraw: z.number().int(),
  pointsLoss: z.number().int(),
  calendarMode: z.enum(["auto", "manual"]),
  alternateHomeAway: z.boolean(),
  tiebreakers: z.array(tiebreakerCriterionSchema),
  promotionSlots: z.number().int().min(0),
  promotionDestinationId: z.string(),
  relegationSlots: z.number().int().min(0),
  relegationDestinationId: z.string(),
  promotionPlayoffSlots: z.number().int().min(0),
  promotionPlayoffTarget: z.string(),
  relegationPlayoffSlots: z.number().int().min(0),
});

const cupQualificationRuleSchema = z.object({
  id: z.string().min(1),
  sourceType: z.enum([
    "league_positions",
    "league_all",
    "cup_champion",
    "all_federation",
    "manual_invite",
  ]),
  sourceCompetitionId: z.string(),
  positionFrom: z.number().int().min(1),
  slotsCount: z.number().int().min(1),
  entryStage: z.enum(["initial", "knockout_bye"]),
});

const cupConfigSchema = scheduleSettingsSchema.extend({
  id: z.string().min(1),
  name: z.string(),
  acronym: z.string(),
  category: z.enum(["main", "secondary", "supercup", "special"]),
  color: z.string(),
  totalSlots: z.number().int().min(2),
  cupFormat: z.enum(["knockout", "groups_knockout", "league_knockout"]),
  groupsCount: z.number().int().min(1),
  advancePerGroup: z.number().int().min(1),
  groupStageMatchFormat: z.enum(["single", "round_trip"]),
  leagueStageQualifiers: z.number().int().min(0),
  pointsWin: z.number().int(),
  pointsDraw: z.number().int(),
  pointsLoss: z.number().int(),
  knockoutLegs: z.enum(["single_leg", "two_legs"]),
  finalLegs: z.enum(["single_leg", "two_legs"]),
  knockoutTiebreak: z.enum(["extra_time_penalties", "penalties_direct"]),
  awayGoalsRule: z.boolean(),
  seedingMode: z.enum(["random", "seeded_ranking", "fixed_bracket"]),
  thirdPlaceMatch: z.boolean(),
  tiebreakers: z.array(tiebreakerCriterionSchema),
  qualificationRules: z.array(cupQualificationRuleSchema),
});

const step2StorageSchema = z.object({
  leagues: z.array(leagueConfigSchema).min(1),
  cups: z.array(cupConfigSchema),
});

const matchBonusOverrideSchema = z.object({
  mode: z.enum(["inherit", "custom", "disabled"]),
  winBonusEnabled: z.boolean(),
  winBonusAmount: z.number().int().min(0),
  drawBonusEnabled: z.boolean(),
  drawBonusAmount: z.number().int().min(0),
  goalScoredBonusEnabled: z.boolean(),
  goalScoredBonusAmount: z.number().int().min(0),
  cleanSheetBonusEnabled: z.boolean(),
  cleanSheetBonusAmount: z.number().int().min(0),
  lossPenaltyEnabled: z.boolean(),
  lossPenaltyAmount: z.number().int().min(0),
});

const cupPrizeSchema = z.object({
  enabled: z.boolean(),
  championAmount: z.number().int().min(0),
  runnerUpAmount: z.number().int().min(0).nullable(),
  semifinalistAmount: z.number().int().min(0).nullable(),
});

const step3StorageSchema = z.object({
  config: z
    .object({
      budgetMode: z
        .enum(["platform_default", "single_value", "by_division", "by_club"])
        .optional(),
      singleBudget: z.number().int().min(0).optional(),
      divisionBudgets: z.record(z.string(), z.number().int().min(0)).optional(),
      clubBudgets: z.record(z.string(), z.number().int().min(0)).optional(),
      currencyPreset: z
        .enum(["EUR", "BRL", "USD", "GBP", "LC", "CUSTOM"])
        .optional(),
      currencySymbol: z.string().max(10).optional(),
      seasonRolloverMode: z.enum(["accumulate", "reset"]).optional(),
      seasonInjection: z.number().int().min(0).nullable().optional(),
      balanceCap: z.number().int().min(0).nullable().optional(),
      divisionMovementAdjustmentEnabled: z.boolean().optional(),
      promotionBonus: z.number().int().min(0).optional(),
      relegationPenalty: z.number().int().min(0).optional(),
      reserveBalanceOnBid: z.boolean().optional(),
      negativeBalanceMode: z.enum(["block", "allow_up_to_limit"]).optional(),
      negativeBalanceLimit: z.number().int().min(0).optional(),
      salariesEnabled: z.boolean().optional(),
      ovrSalaryTiers: z
        .array(
          z.object({
            id: z.string().min(1),
            minOverall: z.number().int(),
            maxOverall: z.number().int(),
            salaryPerRound: z.number().int().min(0),
          }),
        )
        .optional(),
      salaryBillingCycle: z
        .enum(["per_closed_round", "season_upfront"])
        .optional(),
      loanSalaryPayer: z.enum(["receiving_club", "origin_club"]).optional(),
      salaryCapEnabled: z.boolean().optional(),
      salaryCapAmount: z.number().int().min(0).optional(),
      salaryCapExceedAction: z
        .enum(["block_signings", "fine", "points_deduction"])
        .optional(),
      salaryCapFineAmount: z.number().int().min(0).optional(),
      salaryCapPointsDeduction: z.number().int().min(1).max(30).optional(),
      winBonusEnabled: z.boolean().optional(),
      winBonusAmount: z.number().int().min(0).optional(),
      drawBonusEnabled: z.boolean().optional(),
      drawBonusAmount: z.number().int().min(0).optional(),
      goalScoredBonusEnabled: z.boolean().optional(),
      goalScoredBonusAmount: z.number().int().min(0).optional(),
      cleanSheetBonusEnabled: z.boolean().optional(),
      cleanSheetBonusAmount: z.number().int().min(0).optional(),
      lossPenaltyEnabled: z.boolean().optional(),
      lossPenaltyAmount: z.number().int().min(0).optional(),
      matchBonusAppliesTo: z
        .object({
          leagues: z.boolean(),
          cups: z.boolean(),
        })
        .optional(),
      matchBonusOverridesByCompetition: z
        .record(z.string(), matchBonusOverrideSchema)
        .optional(),
      positionPrizesEnabled: z.boolean().optional(),
      positionPrizesByDivision: z
        .record(
          z.string(),
          z.array(
            z.object({
              id: z.string().min(1),
              positionFrom: z.number().int(),
              positionTo: z.number().int(),
              amount: z.number().int().min(0),
            }),
          ),
        )
        .optional(),
      cupPrizesEnabled: z.boolean().optional(),
      cupPrizesByCup: z.record(z.string(), cupPrizeSchema).optional(),
      topScorerPrizeEnabled: z.boolean().optional(),
      topScorerPrizeAmount: z.number().int().min(0).optional(),
      bestGoalkeeperPrizeEnabled: z.boolean().optional(),
      bestGoalkeeperPrizeAmount: z.number().int().min(0).optional(),
      fairPlayPrizeEnabled: z.boolean().optional(),
      fairPlayPrizeAmount: z.number().int().min(0).optional(),
      prizePayoutTiming: z
        .enum(["on_competition_end", "on_season_close"])
        .optional(),
      balanceVisibility: z.enum(["public", "club_and_admins"]).optional(),
      manualAdminAdjustmentEnabled: z.boolean().optional(),
      unassignedClubBehavior: z.enum(["frozen_economy", "normal"]).optional(),
      marketPurchaseTaxEnabled: z.boolean().optional(),
      marketPurchaseTaxPct: z.number().int().min(0).max(50).optional(),
      playerReleaseRefundMode: z.enum(["none", "percentage"]).optional(),
      playerReleaseRefundPct: z.number().int().min(0).max(100).optional(),
      ovrReferenceValueEnabled: z.boolean().optional(),
      ovrReferenceValueTiers: z
        .array(
          z.object({
            id: z.string().min(1),
            minOverall: z.number().int(),
            maxOverall: z.number().int(),
            referenceValue: z.number().int().min(0),
          }),
        )
        .optional(),
      fixedRoundRevenueEnabled: z.boolean().optional(),
      fixedRoundRevenueAmount: z.number().int().min(0).optional(),
      negativeBalanceRoundFineEnabled: z.boolean().optional(),
      negativeBalanceRoundFineAmount: z.number().int().min(0).optional(),
      dynamicMarketValueEnabled: z.boolean().optional(),
      dynamicMarketVolatility: z
        .enum(["conservative", "moderate", "aggressive"])
        .optional(),
    })
    .optional(),
});

const transferWindowItemSchema = z.object({
  id: z.string().min(1),
  name: z.string(),
  openType: z.enum(["date", "competition_round", "manual"]),
  openDateTime: z.string().default(""),
  openCompetitionId: z.string().default("none"),
  openRound: z.number().int().min(1).default(1),
  closeType: z.enum(["date", "competition_round", "manual"]),
  closeDateTime: z.string().default(""),
  closeCompetitionId: z.string().default("none"),
  closeRound: z.number().int().min(1).default(1),
});

const step4StorageSchema = z.object({
  loansEnabled: z.boolean().optional(),
  config: z
    .object({
      registerMode: z.enum(["any", "winner", "admin"]).optional(),
      autoConfirmMatchingScore: z.boolean().optional(),
      resultDetailLevel: z
        .enum(["score_only", "score_goals_assists", "full_with_cards"])
        .optional(),
      requireScoreScreenshot: z.boolean().optional(),
      approvalMode: z
        .enum(["manual", "auto_timed", "auto_immediate"])
        .optional(),
      autoApprovalHours: z.number().int().optional(),
      conflictResolver: z.enum(["admin", "admin_or_moderator"]).optional(),
      postRoundGraceHours: z.number().int().optional(),
      expireAction: z
        .enum(["notify_admin", "auto_wo", "extend_once", "mark_not_played"])
        .optional(),
      expireExtendHours: z.number().int().optional(),
      earlyWarningEnabled: z.boolean().optional(),
      earlyWarningHours: z.number().int().optional(),
      woDefaultWinnerGoals: z.number().int().optional(),
      woFineEnabled: z.boolean().optional(),
      woFineAmount: z.number().int().optional(),
      woSeasonLimitEnabled: z.boolean().optional(),
      woSeasonLimitCount: z.number().int().optional(),
      cardCountScope: z
        .enum(["per_competition", "federation_wide"])
        .optional(),
      yellowCardSuspensionEnabled: z.boolean().optional(),
      yellowCardsThreshold: z.number().int().optional(),
      yellowCardResetMode: z
        .enum(["never", "each_knockout_phase", "every_x_rounds"])
        .optional(),
      yellowCardResetRounds: z.number().int().optional(),
      redCardSuspensionEnabled: z.boolean().optional(),
      redCardSuspensionMatches: z.number().int().optional(),
      trainingEnabled: z.boolean().optional(),
      trainingProgressBy: z
        .enum(["closed_round", "calendar_week"])
        .optional(),
      trainingAllowStats: z.boolean().optional(),
      trainingAllowSpecialSkills: z.boolean().optional(),
      trainingDurationMultiplier: z.enum(["0.5", "1", "2"]).optional(),
      trainingClubSlotLimit: z.number().int().min(1).max(32).nullable().optional(),
      auctionOpenerRole: z
        .enum([
          "admin_only",
          "members_with_approval",
          "members_without_approval",
        ])
        .optional(),
      directProposalsEnabled: z.boolean().optional(),
      directProposalApprovalMode: z
        .enum(["admin_or_moderator_after_accept", "auto_on_accept"])
        .optional(),
      directProposalResponseHours: z.number().int().optional(),
      allowCounterProposals: z.boolean().optional(),
      allowPlayerSwaps: z.boolean().optional(),
      minTransferPriceMode: z
        .enum(["none", "fixed_amount", "ovr_reference_pct"])
        .optional(),
      minTransferPriceFixedAmount: z.number().int().optional(),
      minTransferPriceOvrPct: z.number().int().optional(),
      windowRegime: z
        .enum(["always_open", "fixed_windows", "closed"])
        .optional(),
      transferWindows: z.array(transferWindowItemSchema).optional(),
      windowAppliesToDirectProposals: z.boolean().optional(),
      windowAppliesToAuctions: z.boolean().optional(),
      emergencyWindowEnabled: z.boolean().optional(),
      windowTransferLimitsEnabled: z.boolean().optional(),
      maxIncomingPerWindow: z.number().int().min(0).max(32).optional(),
      maxOutgoingPerWindow: z.number().int().min(0).max(32).optional(),
      auctionDefaultDurationHours: z.number().int().optional(),
      auctionMinIncrementMode: z
        .enum(["fixed_amount", "percentage"])
        .optional(),
      auctionMinIncrementFixedAmount: z.number().int().optional(),
      auctionMinIncrementPct: z.number().int().optional(),
      auctionHiddenReserveEnabled: z.boolean().optional(),
      auctionAntiSnipingEnabled: z.boolean().optional(),
      auctionAntiSnipingWindowMinutes: z.number().int().optional(),
      auctionAntiSnipingExtensionMinutes: z.number().int().optional(),
      loansEnabled: z.boolean().optional(),
      loanMaxDurationRounds: z.number().int().optional(),
      loanOriginCanRecall: z.boolean().optional(),
      releaseClauseEnabled: z.boolean().optional(),
      releaseClauseMandatory: z.boolean().optional(),
    })
    .optional(),
});

const step5StorageSchema = z.object({
  isDrawLocked: z.boolean().optional(),
  lockedFingerprint: z.string().nullable().optional(),
  hasExecutedDraw: z.boolean().optional(),
  config: z
    .object({
      configVersion: z.number().int().min(1).optional(),
      draftMode: z
        .enum(["balanced_auto", "snake", "position_snake", "opening_auction"])
        .optional(),
      executionTiming: z.enum(["pre_deploy", "post_deploy"]).optional(),
      allowPostDeployReroll: z.boolean().optional(),
      maxPostDeployRerolls: z
        .number()
        .int()
        .min(MIN_POST_DEPLOY_REROLLS)
        .max(MAX_POST_DEPLOY_REROLLS)
        .optional(),
      balanceOvrEnabled: z.boolean().optional(),
      maxOvrSpreadTenths: z
        .number()
        .int()
        .min(MIN_OVR_SPREAD_TENTHS)
        .max(MAX_OVR_SPREAD_TENTHS)
        .optional(),
      clubOrderMode: z.enum(["random_seed", "manual", "by_division"]).optional(),
      divisionPriority: z.enum(["lower_first", "top_first"]).optional(),
      manualClubOrder: z.array(z.string()).optional(),
      surplusPolicy: z
        .enum(["free_agents", "admin_pool", "auction_pool", "excluded"])
        .transform((val): "free_agents" | "admin_pool" =>
          val === "free_agents" ? "free_agents" : "admin_pool",
        )
        .optional(),
      seed: z.string().max(MAX_DRAFT_SEED_LENGTH).optional(),
      pickTimerSeconds: z
        .number()
        .int()
        .min(MIN_PICK_TIMER_SECONDS)
        .max(MAX_PICK_TIMER_SECONDS)
        .optional(),
      timeoutPolicy: z
        .enum(["auto_pick_best_fit", "auto_pick_random_fit", "skip_turn"])
        .transform((val): "auto_pick_best_fit" | "auto_pick_random_fit" =>
          val === "auto_pick_random_fit"
            ? "auto_pick_random_fit"
            : "auto_pick_best_fit",
        )
        .optional(),
      openingBidByOvrReference: z.boolean().optional(),
    })
    .optional(),
});

const clubAssignmentPolicyStorageSchema = z.object({
  mode: z.enum(["self_pick", "admin_assign", "club_draw"]).optional(),
  allowPreferenceList: z.boolean().optional(),
  hidePreDrawnRoster: z.boolean().optional(),
  respectDivisionsOnDraw: z.boolean().optional(),
  allowWaitlistWhenFull: z.boolean().optional(),
  allowSpectatorOrAdminWithoutClub: z.boolean().optional(),
});

const step6IdentityStorageSchema = z.object({
  federationName: z.string().max(MAX_FEDERATION_NAME_LENGTH + 20).optional(),
  slug: z.string().max(MAX_FEDERATION_SLUG_LENGTH + 20).optional(),
  slugTouched: z.boolean().optional(),
  seasonName: z.string().max(MAX_SEASON_NAME_LENGTH + 20).optional(),
  patchLabel: z.string().max(MAX_PATCH_LABEL_LENGTH + 20).optional(),
  description: z
    .string()
    .max(MAX_FEDERATION_DESCRIPTION_LENGTH + 40)
    .optional(),
  visibility: z.enum(["public", "request", "private"]).optional(),
  launchMode: z
    .enum(["open_registrations", "draft_only", "active_season"])
    .optional(),
  clubAssignment: clubAssignmentPolicyStorageSchema.optional(),
});

const deployedReceiptSchema = z.object({
  federationId: z.string().min(1),
  federationName: z.string().min(1),
  slug: z.string().min(1),
  seasonName: z.string().min(1),
  patchLabel: z.string(),
  inviteCode: z.string().min(1),
  deployedAtIso: z.string().min(1),
  manifestHash: z.string().min(1),
  clubsCount: z.number().int().min(0),
  playersPoolCount: z.number().int().min(0),
  leaguesCount: z.number().int().min(0),
  cupsCount: z.number().int().min(0),
  draftMode: z.enum([
    "balanced_auto",
    "snake",
    "position_snake",
    "opening_auction",
  ]),
  draftSeed: z.string(),
  isDrawLocked: z.boolean(),
  launchMode: z.enum(["open_registrations", "draft_only", "active_season"]),
  visibility: z.enum(["public", "request", "private"]),
  clubAssignmentMode: z
    .enum(["self_pick", "admin_assign", "club_draw"])
    .default("self_pick"),
});

const deployedStorageEnvelopeSchema = z.object({
  receipt: deployedReceiptSchema,
  manifestSnapshot: z.unknown().optional(),
});

function reconcileManualOrder(
  currentOrder: readonly string[],
  clubIds: readonly string[],
): string[] {
  const validSet = new Set(clubIds);
  const seen = new Set<string>();
  const next: string[] = [];

  for (const id of currentOrder) {
    if (validSet.has(id) && !seen.has(id)) {
      next.push(id);
      seen.add(id);
    }
  }
  for (const id of clubIds) {
    if (!seen.has(id)) {
      next.push(id);
      seen.add(id);
    }
  }
  return next;
}

function reconcileFinancesConfig(
  merged: FinancesConfig,
  divisions: ReturnType<typeof buildFinancesContexts>["divisions"],
  clubs: ReturnType<typeof buildFinancesContexts>["clubs"],
  cups: ReturnType<typeof buildFinancesContexts>["cups"],
): FinancesConfig {
  const divisionBudgets: Record<string, number> = {};
  const positionPrizesByDivision: Record<string, DivisionPositionPrizeTier[]> =
    {};

  for (const division of divisions) {
    divisionBudgets[division.id] =
      merged.divisionBudgets[division.id] ??
      getDefaultDivisionBudget(division.divisionLevel);
    positionPrizesByDivision[division.id] =
      merged.positionPrizesByDivision[division.id] ??
      createDefaultDivisionPositionPrizes(division);
  }

  const cupPrizesByCup: Record<string, CupPrizeConfig> = {};
  for (const cup of cups) {
    cupPrizesByCup[cup.id] =
      merged.cupPrizesByCup[cup.id] ?? createDefaultCupPrizeConfig(cup);
  }

  const clubBudgets: Record<string, number> = {};
  for (const club of clubs) {
    clubBudgets[club.id] = merged.clubBudgets[club.id] ?? DEFAULT_PLATFORM_BUDGET;
  }

  return {
    ...merged,
    divisionBudgets,
    clubBudgets,
    positionPrizesByDivision,
    cupPrizesByCup,
  };
}

function reconcileOperationsConfig(
  merged: OperationsConfig,
  leagues: readonly LeagueConfig[],
  cups: readonly CupConfig[],
): OperationsConfig {
  const validCompIds = new Set<string>([
    ...leagues.map((l) => l.id),
    ...cups.map((c) => c.id),
  ]);
  const fallbackCompId = leagues[0]?.id ?? cups[0]?.id ?? "none";

  const reconciledWindows = merged.transferWindows.map((win) => ({
    ...win,
    openCompetitionId:
      win.openCompetitionId !== "none" && validCompIds.has(win.openCompetitionId)
        ? win.openCompetitionId
        : win.openType === "competition_round"
          ? fallbackCompId
          : "none",
    closeCompetitionId:
      win.closeCompetitionId !== "none" &&
      validCompIds.has(win.closeCompetitionId)
        ? win.closeCompetitionId
        : win.closeType === "competition_round"
          ? fallbackCompId
          : "none",
  }));

  return {
    ...merged,
    transferWindows: reconciledWindows,
  };
}

type ReviewWizardState = {
  isHydrated: boolean;
  snapshot: ReviewHydratedSnapshot;
  identity: ReviewIdentityConfig;
  isConfirmDialogOpen: boolean;
  isDeploying: boolean;
  deployedReceipt: DeployedFederationReceipt | null;
  deployedManifest: FederationDeployManifest | null;
  copiedField: "manifest" | "invite" | null;
  submitError: string | null;
};

type ReviewWizardAction =
  | {
      type: "HYDRATE";
      snapshot: ReviewHydratedSnapshot;
      identity: ReviewIdentityConfig;
      deployedReceipt: DeployedFederationReceipt | null;
      deployedManifest: FederationDeployManifest | null;
    }
  | { type: "UPDATE_IDENTITY"; patch: Partial<ReviewIdentityConfig> }
  | { type: "SET_FEDERATION_NAME"; name: string }
  | { type: "SET_SLUG"; slug: string }
  | { type: "SYNC_SLUG_FROM_NAME" }
  | { type: "SET_VISIBILITY"; visibility: FederationVisibility }
  | { type: "SET_LAUNCH_MODE"; launchMode: FederationLaunchMode }
  | { type: "UPDATE_CLUB_ASSIGNMENT"; patch: Partial<ClubAssignmentPolicy> }
  | { type: "SET_CONFIRM_DIALOG_OPEN"; open: boolean }
  | { type: "START_DEPLOY" }
  | {
      type: "COMPLETE_DEPLOY";
      receipt: DeployedFederationReceipt;
      manifest: FederationDeployManifest;
    }
  | { type: "FAIL_DEPLOY"; message: string }
  | { type: "SET_COPIED_FIELD"; field: "manifest" | "invite" | null }
  | { type: "REOPEN_REVIEW" }
  | { type: "RESET_DEPLOYED_STATE"; snapshot: ReviewHydratedSnapshot };

function createInitialReviewState(
  initialCatalog: OptionFileCatalogResponse,
): ReviewWizardState {
  const snapshot = createDefaultReviewSnapshot(
    initialCatalog.players,
    initialCatalog.clubs,
    initialCatalog.snapshot?.id ?? null,
  );
  return {
    isHydrated: false,
    snapshot,
    identity: createInitialReviewIdentity(
      snapshot.step1.optFileName ?? initialCatalog.snapshot?.name ?? null,
    ),
    isConfirmDialogOpen: false,
    isDeploying: false,
    deployedReceipt: null,
    deployedManifest: null,
    copiedField: null,
    submitError: null,
  };
}

function reviewWizardReducer(
  state: ReviewWizardState,
  action: ReviewWizardAction,
): ReviewWizardState {
  switch (action.type) {
    case "HYDRATE":
      return {
        ...state,
        isHydrated: true,
        snapshot: action.snapshot,
        identity: action.identity,
        deployedReceipt: action.deployedReceipt,
        deployedManifest: action.deployedManifest,
        submitError: null,
      };

    case "UPDATE_IDENTITY":
      return {
        ...state,
        identity: {
          ...state.identity,
          ...action.patch,
        },
        submitError: null,
      };

    case "SET_FEDERATION_NAME": {
      const nextSlug = state.identity.slugTouched
        ? state.identity.slug
        : slugifyFederationName(action.name);
      return {
        ...state,
        identity: {
          ...state.identity,
          federationName: action.name,
          slug: nextSlug,
        },
        submitError: null,
      };
    }

    case "SET_SLUG":
      return {
        ...state,
        identity: {
          ...state.identity,
          slug: action.slug
            .toLowerCase()
            .replace(/[^a-z0-9-]/g, "")
            .slice(0, MAX_FEDERATION_SLUG_LENGTH),
          slugTouched: true,
        },
        submitError: null,
      };

    case "SYNC_SLUG_FROM_NAME":
      return {
        ...state,
        identity: {
          ...state.identity,
          slug: slugifyFederationName(state.identity.federationName),
          slugTouched: false,
        },
        submitError: null,
      };

    case "SET_VISIBILITY":
      return {
        ...state,
        identity: {
          ...state.identity,
          visibility: action.visibility,
        },
        submitError: null,
      };

    case "SET_LAUNCH_MODE":
      return {
        ...state,
        identity: {
          ...state.identity,
          launchMode: action.launchMode,
        },
        submitError: null,
      };

    case "UPDATE_CLUB_ASSIGNMENT":
      return {
        ...state,
        identity: {
          ...state.identity,
          clubAssignment: {
            ...state.identity.clubAssignment,
            ...action.patch,
          },
        },
        submitError: null,
      };

    case "SET_CONFIRM_DIALOG_OPEN":
      return {
        ...state,
        isConfirmDialogOpen: action.open,
        submitError: action.open ? null : state.submitError,
      };

    case "START_DEPLOY":
      return {
        ...state,
        isDeploying: true,
        submitError: null,
      };

    case "COMPLETE_DEPLOY":
      return {
        ...state,
        isDeploying: false,
        isConfirmDialogOpen: false,
        deployedReceipt: action.receipt,
        deployedManifest: action.manifest,
        submitError: null,
      };

    case "FAIL_DEPLOY":
      return {
        ...state,
        isDeploying: false,
        isConfirmDialogOpen: false,
        submitError: action.message,
      };

    case "SET_COPIED_FIELD":
      return {
        ...state,
        copiedField: action.field,
      };

    case "REOPEN_REVIEW":
      return {
        ...state,
        deployedReceipt: null,
        deployedManifest: null,
        copiedField: null,
        submitError: null,
      };

    case "RESET_DEPLOYED_STATE":
      return {
        ...state,
        isHydrated: false,
        snapshot: action.snapshot,
        identity: createInitialReviewIdentity(action.snapshot.step1.optFileName),
        isConfirmDialogOpen: false,
        isDeploying: false,
        deployedReceipt: null,
        deployedManifest: null,
        copiedField: null,
        submitError: null,
      };
  }
}

export function scrollToReviewSection(sectionId: ReviewSectionId) {
  if (typeof window === "undefined") return;
  const element = document.getElementById(sectionId);
  if (!element) return;

  const prefersReducedMotion = window.matchMedia(
    "(prefers-reduced-motion: reduce)",
  ).matches;

  element.scrollIntoView({
    behavior: prefersReducedMotion ? "auto" : "smooth",
    block: "start",
  });

  const firstFocusable = element.querySelector<HTMLElement>(
    'input:not(:disabled):not([tabindex="-1"]), textarea:not(:disabled):not([tabindex="-1"]), button:not(:disabled):not([tabindex="-1"]), [tabindex]:not([tabindex="-1"])',
  );
  if (firstFocusable) {
    firstFocusable.focus({ preventScroll: true });
    return;
  }

  element.setAttribute("tabindex", "-1");
  element.focus({ preventScroll: true });
}

function extractDeployErrorMessage(error: unknown): string {
  if (axios.isAxiosError(error)) {
    const data = error.response?.data as
      | { message?: string | string[] }
      | undefined;
    if (typeof data?.message === "string" && data.message.trim().length > 0) {
      return data.message;
    }
    if (Array.isArray(data?.message) && data.message.length > 0) {
      return data.message.join(" ");
    }
    if (error.response?.status === 401) {
      return "Sua sessão expirou. Faça login novamente para publicar a federação.";
    }
    if (error.response?.status === 409) {
      return "Já existe uma federação usando este slug. Escolha outro slug e tente novamente.";
    }
  }
  return "Não foi possível publicar a federação no servidor. Verifique sua conexão e tente novamente.";
}

export function useReviewWizard(initialCatalog?: OptionFileCatalogResponse) {
  const router = useRouter();
  const {
    catalog,
    defaultCatalog,
    resetToDefault,
    retry: retryCatalog,
    isLoadingSnapshot,
    isSnapshotSettled,
    snapshotLoadError,
    snapshotFallbackNotice,
  } = useActiveOptCatalog(initialCatalog);
  const [state, dispatch] = useReducer(
    reviewWizardReducer,
    initialCatalog ?? catalog ?? EMPTY_OPT_CATALOG,
    createInitialReviewState,
  );
  const hydratedSnapshotKeyRef = useRef<string | null>(null);
  const isMountedRef = useRef(true);
  const deployInFlightRef = useRef(false);
  const copyTimeoutRef = useRef<number | null>(null);

  const clearPendingTimers = useCallback(() => {
    if (copyTimeoutRef.current !== null) {
      window.clearTimeout(copyTimeoutRef.current);
      copyTimeoutRef.current = null;
    }
  }, []);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      clearPendingTimers();
    };
  }, [clearPendingTimers]);

  // Hidrata os 5 passos anteriores + rascunho de identidade do Passo 06 com validação Zod e reconciliação
  useEffect(() => {
    if (!isSnapshotSettled) return;
    const snapshotKey = catalog.snapshot?.id ?? "__empty__";
    if (hydratedSnapshotKeyRef.current === snapshotKey) return;
    hydratedSnapshotKeyRef.current = snapshotKey;

    const snapshot = createDefaultReviewSnapshot(
      catalog.players,
      catalog.clubs,
      catalog.snapshot?.id ?? null,
    );

    const validClubIds = new Set(catalog.clubs.map((club) => club.id));
    const validPlayerIds = new Set(catalog.players.map((player) => player.id));

    // Passo 01
    try {
      const rawStep1 = window.sessionStorage.getItem(
        WIZARD_STORAGE_KEYS.step1Setup,
      );
      if (rawStep1) {
        const parsed = step1StorageSchema.safeParse(JSON.parse(rawStep1));
        if (parsed.success) {
          snapshot.persistedSteps.step1 = true;
          const data = parsed.data;
          snapshot.step1.optSnapshotId = catalog.snapshot?.id ?? null;
          if (data.optStatus) snapshot.step1.optStatus = data.optStatus;
          if (data.optFileName !== undefined) {
            snapshot.step1.optFileName = data.optFileName;
          }
          if (data.positionCounts) {
            snapshot.step1.positionCounts = data.positionCounts;
          }
          if (data.selectedClubIds) {
            const resolvedClubIds = data.selectedClubIds.filter((id) =>
              validClubIds.has(id),
            );
            if (resolvedClubIds.length > 0) {
              snapshot.step1.selectedClubIds = resolvedClubIds;
            }
          }
          if (data.selectedPlayerIds) {
            const resolvedPlayerIds = data.selectedPlayerIds.filter((id) =>
              validPlayerIds.has(id),
            );
            if (resolvedPlayerIds.length > 0) {
              snapshot.step1.selectedPlayerIds = resolvedPlayerIds;
            }
          }
          if (data.overallRules) {
            snapshot.step1.overallRules = data.overallRules;
          }
          if (data.preAllocatedPlayers) {
            snapshot.step1.preAllocatedPlayers =
              data.preAllocatedPlayers.filter(
                (item) =>
                  validClubIds.has(item.allocatedClubId) &&
                  validPlayerIds.has(item.playerId),
              );
          }
        }
      }
    } catch {
      // Mantém defaults do Passo 01
    }

    // Passo 02
    try {
      const rawStep2 = window.sessionStorage.getItem(
        WIZARD_STORAGE_KEYS.step2Competitions,
      );
      if (rawStep2) {
        const parsed = step2StorageSchema.safeParse(JSON.parse(rawStep2));
        if (parsed.success) {
          snapshot.persistedSteps.step2 = true;
          snapshot.step2 = {
            leagues: parsed.data.leagues,
            cups: parsed.data.cups,
          };
        }
      }
    } catch {
      // Mantém defaults do Passo 02
    }

    // Passo 03 (reconciliado com clubes do Passo 01 e competições do Passo 02)
    const { divisions, cups, clubs } = buildFinancesContexts(
      snapshot.step1,
      snapshot.step2,
      catalog.clubs,
    );
    const defaultFinances = createInitialFinancesConfig(divisions, clubs, cups);
    snapshot.step3 = defaultFinances;

    try {
      const rawStep3 = window.sessionStorage.getItem(
        WIZARD_STORAGE_KEYS.step3Finances,
      );
      if (rawStep3) {
        const parsed = step3StorageSchema.safeParse(JSON.parse(rawStep3));
        if (parsed.success && parsed.data.config) {
          snapshot.persistedSteps.step3 = true;
          snapshot.step3 = reconcileFinancesConfig(
            {
              ...defaultFinances,
              ...(parsed.data.config as Partial<FinancesConfig>),
              // Regra: FIN-ROL-01 (ADR 0006) — normaliza rascunho legado ("reset") para acumulação contínua
              seasonRolloverMode: "accumulate",
            },
            divisions,
            clubs,
            cups,
          );
        }
      }
    } catch {
      // Mantém defaults do Passo 03
    }

    // Passo 04 (incluindo top-level loansEnabled salvo pelo Passo 03 + reconciliação de janelas)
    const defaultOperations = createInitialOperationsConfig(
      snapshot.step2.leagues[0]?.id,
    );
    snapshot.step4 = defaultOperations;

    try {
      const rawStep4 = window.sessionStorage.getItem(
        WIZARD_STORAGE_KEYS.step4Market,
      );
      if (rawStep4) {
        const parsed = step4StorageSchema.safeParse(JSON.parse(rawStep4));
        if (parsed.success) {
          const hasFullConfig = Boolean(parsed.data.config);
          if (hasFullConfig) {
            snapshot.persistedSteps.step4 = true;
          }
          const resolvedLoansEnabled =
            parsed.data.loansEnabled ??
            parsed.data.config?.loansEnabled ??
            defaultOperations.loansEnabled;
          snapshot.step4 = reconcileOperationsConfig(
            {
              ...defaultOperations,
              ...(parsed.data.config as Partial<OperationsConfig> | undefined),
              loansEnabled: resolvedLoansEnabled,
              // Regra: MKT-TRF-02 (ADR 0006) — multa rescisória desabilitada por ora
              releaseClauseEnabled: false,
              releaseClauseMandatory: false,
            },
            snapshot.step2.leagues,
            snapshot.step2.cups,
          );
        }
      }
    } catch {
      // Mantém defaults do Passo 04
    }

    // Passo 05 (reconciliando manualClubOrder com selectedClubIds)
    const defaultDraft = createInitialDraftConfig(
      snapshot.step1.selectedClubIds,
    );
    snapshot.step5 = defaultDraft;

    try {
      const rawStep5 = window.sessionStorage.getItem(
        WIZARD_STORAGE_KEYS.step5Draft,
      );
      if (rawStep5) {
        const parsed = step5StorageSchema.safeParse(JSON.parse(rawStep5));
        if (parsed.success && parsed.data.config) {
          snapshot.persistedSteps.step5 = true;
          const mergedDraft: DraftConfig = {
            ...defaultDraft,
            ...(parsed.data.config as Partial<DraftConfig>),
          };
          mergedDraft.manualClubOrder = reconcileManualOrder(
            mergedDraft.manualClubOrder,
            snapshot.step1.selectedClubIds,
          );
          snapshot.step5 = mergedDraft;
          snapshot.step5IsDrawLocked = parsed.data.isDrawLocked ?? false;
          snapshot.step5LockedFingerprint =
            parsed.data.lockedFingerprint ?? null;
          snapshot.step5HasExecutedDraw = parsed.data.hasExecutedDraw ?? true;
        }
      }
    } catch {
      // Mantém defaults do Passo 05
    }

    // Rascunho do Passo 06 (identidade/publicação)
    let identity = createInitialReviewIdentity(
      snapshot.step1.optFileName ?? catalog.snapshot?.name ?? null,
    );
    try {
      const rawStep6 = window.sessionStorage.getItem(
        WIZARD_STORAGE_KEYS.step6Review,
      );
      if (rawStep6) {
        const parsed = step6IdentityStorageSchema.safeParse(
          JSON.parse(rawStep6),
        );
        if (parsed.success) {
          const { clubAssignment: parsedClubAssignment, ...restIdentity } =
            parsed.data;
          identity = {
            ...identity,
            ...restIdentity,
            clubAssignment: createDefaultClubAssignmentPolicy(
              parsedClubAssignment,
            ),
          };
        }
      }
    } catch {
      // Ignora rascunho corrompido
    }

    // Calcula o manifesto atual para descartar recibo obsoleto caso passos 01–05 tenham sido editados
    const draftContext = buildDraftSetupContext(
      snapshot,
      catalog.players,
      catalog.clubs,
    );
    const hydratedSimulation =
      snapshot.step5HasExecutedDraw &&
      snapshot.step5.seed.trim() &&
      draftContext.selectedClubs.length > 0
        ? simulateBalancedDraft(draftContext, snapshot.step5)
        : null;
    const currentManifest = buildDeployManifest({
      snapshot,
      identity,
      simulation: hydratedSimulation,
    });

    // Recibo de deploy anterior (somente se ainda corresponder ao manifesto atual)
    let deployedReceipt: DeployedFederationReceipt | null = null;
    let deployedManifest: FederationDeployManifest | null = null;
    try {
      const rawDeployed = window.sessionStorage.getItem(
        WIZARD_STORAGE_KEYS.deployedFederation,
      );
      if (rawDeployed) {
        const parsedJson: unknown = JSON.parse(rawDeployed);
        const envelope = deployedStorageEnvelopeSchema.safeParse(parsedJson);
        if (
          envelope.success &&
          envelope.data.receipt.manifestHash === currentManifest.fingerprint
        ) {
          deployedReceipt = envelope.data.receipt;
          deployedManifest = currentManifest;
        } else {
          window.sessionStorage.removeItem(
            WIZARD_STORAGE_KEYS.deployedFederation,
          );
        }
      }
    } catch {
      // Ignora recibo corrompido
    }

    dispatch({
      type: "HYDRATE",
      snapshot,
      identity,
      deployedReceipt,
      deployedManifest,
    });
  }, [catalog, isSnapshotSettled]);

  // Persiste alterações de identidade SOMENTE após hidratação concluída (nunca no 1º mount nem pós-reset)
  useEffect(() => {
    if (!state.isHydrated) return;
    try {
      window.sessionStorage.setItem(
        WIZARD_STORAGE_KEYS.step6Review,
        JSON.stringify({
          federationName: state.identity.federationName,
          slug: state.identity.slug,
          slugTouched: state.identity.slugTouched,
          seasonName: state.identity.seasonName,
          patchLabel: state.identity.patchLabel,
          description: state.identity.description,
          visibility: state.identity.visibility,
          launchMode: state.identity.launchMode,
          clubAssignment: state.identity.clubAssignment,
        }),
      );
    } catch {
      // Ignora erro de quota/storage privado
    }
  }, [
    state.isHydrated,
    state.identity.federationName,
    state.identity.slug,
    state.identity.slugTouched,
    state.identity.seasonName,
    state.identity.patchLabel,
    state.identity.description,
    state.identity.visibility,
    state.identity.launchMode,
    state.identity.clubAssignment,
  ]);

  const draftSetupContext = useMemo(
    () => buildDraftSetupContext(state.snapshot, catalog.players, catalog.clubs),
    [state.snapshot, catalog.players, catalog.clubs],
  );

  const simulation = useMemo<DraftSimulationResult | null>(() => {
    if (!state.snapshot.step5HasExecutedDraw) return null;
    if (!state.snapshot.step5.seed.trim()) return null;
    if (draftSetupContext.selectedClubs.length === 0) return null;
    return simulateBalancedDraft(draftSetupContext, state.snapshot.step5);
  }, [
    state.snapshot.step5HasExecutedDraw,
    state.snapshot.step5,
    draftSetupContext,
  ]);

  const audit = useMemo(
    () =>
      validateReviewAudit({
        snapshot: state.snapshot,
        identity: state.identity,
        allPlayers: catalog.players,
        catalogClubs: catalog.clubs,
        simulation,
      }),
    [state.snapshot, state.identity, catalog.players, catalog.clubs, simulation],
  );

  const manifest = useMemo(
    () =>
      buildDeployManifest({
        snapshot: state.snapshot,
        identity: state.identity,
        simulation,
        isDrawLockedEffective:
          state.snapshot.step5IsDrawLocked && audit.step5FingerprintMatches,
      }),
    [
      state.snapshot,
      state.identity,
      simulation,
      audit.step5FingerprintMatches,
    ],
  );

  const activeExportManifest = state.deployedManifest ?? manifest;

  const updateIdentity = useCallback((patch: Partial<ReviewIdentityConfig>) => {
    dispatch({ type: "UPDATE_IDENTITY", patch });
  }, []);

  const setFederationName = useCallback((name: string) => {
    dispatch({ type: "SET_FEDERATION_NAME", name });
  }, []);

  const setSlug = useCallback((slug: string) => {
    dispatch({ type: "SET_SLUG", slug });
  }, []);

  const syncSlugFromName = useCallback(() => {
    dispatch({ type: "SYNC_SLUG_FROM_NAME" });
  }, []);

  const setVisibility = useCallback((visibility: FederationVisibility) => {
    dispatch({ type: "SET_VISIBILITY", visibility });
  }, []);

  const setLaunchMode = useCallback((launchMode: FederationLaunchMode) => {
    dispatch({ type: "SET_LAUNCH_MODE", launchMode });
  }, []);

  const updateClubAssignment = useCallback(
    (patch: Partial<ClubAssignmentPolicy>) => {
      dispatch({ type: "UPDATE_CLUB_ASSIGNMENT", patch });
    },
    [],
  );

  const effectiveIsLoadingSnapshot = isLoadingSnapshot || !isSnapshotSettled;

  const openConfirmDeploy = useCallback(() => {
    if (effectiveIsLoadingSnapshot || deployInFlightRef.current) {
      return;
    }
    if (snapshotLoadError) {
      dispatch({
        type: "FAIL_DEPLOY",
        message: snapshotLoadError,
      });
      return;
    }
    if (!audit.canDeploy) {
      dispatch({
        type: "FAIL_DEPLOY",
        message: "Resolva os itens bloqueantes antes de publicar a federação.",
      });
      return;
    }
    dispatch({ type: "SET_CONFIRM_DIALOG_OPEN", open: true });
  }, [audit.canDeploy, effectiveIsLoadingSnapshot, snapshotLoadError]);

  const setConfirmDialogOpen = useCallback((open: boolean) => {
    dispatch({ type: "SET_CONFIRM_DIALOG_OPEN", open });
  }, []);

  const executeDeploy = useCallback(async () => {
    if (
      !audit.canDeploy ||
      state.isDeploying ||
      effectiveIsLoadingSnapshot ||
      Boolean(snapshotLoadError) ||
      deployInFlightRef.current
    ) {
      return;
    }

    deployInFlightRef.current = true;
    dispatch({ type: "START_DEPLOY" });

    try {
      const payload = buildDeployFederationApiPayload({
        snapshot: state.snapshot,
        identity: state.identity,
        manifest,
        optSnapshotId: catalog.snapshot?.id ?? null,
      });

      const receipt = await deployFederationClient(payload);
      if (!isMountedRef.current) return;

      try {
        window.sessionStorage.removeItem(WIZARD_STORAGE_KEYS.step1Setup);
        window.sessionStorage.removeItem(WIZARD_STORAGE_KEYS.step2Competitions);
        window.sessionStorage.removeItem(WIZARD_STORAGE_KEYS.step3Finances);
        window.sessionStorage.removeItem(WIZARD_STORAGE_KEYS.step4Market);
        window.sessionStorage.removeItem(WIZARD_STORAGE_KEYS.step5Draft);
        window.sessionStorage.removeItem(WIZARD_STORAGE_KEYS.step6Review);
        window.sessionStorage.removeItem(WIZARD_STORAGE_KEYS.deployedFederation);
      } catch {
        // Ignora storage indisponível
      }

      saveActiveFederationId(receipt.federationId);
      notifyUserMembershipsChanged();
      dispatch({ type: "COMPLETE_DEPLOY", receipt, manifest });
    } catch (error) {
      if (!isMountedRef.current) return;
      dispatch({
        type: "FAIL_DEPLOY",
        message: extractDeployErrorMessage(error),
      });
    } finally {
      deployInFlightRef.current = false;
    }
  }, [
    audit.canDeploy,
    catalog.snapshot?.id,
    effectiveIsLoadingSnapshot,
    manifest,
    snapshotLoadError,
    state.identity,
    state.isDeploying,
    state.snapshot,
  ]);

  const scheduleCopiedReset = useCallback((field: "manifest" | "invite") => {
    if (!isMountedRef.current) return;
    dispatch({ type: "SET_COPIED_FIELD", field });
    if (copyTimeoutRef.current !== null) {
      window.clearTimeout(copyTimeoutRef.current);
    }
    copyTimeoutRef.current = window.setTimeout(() => {
      copyTimeoutRef.current = null;
      if (!isMountedRef.current) return;
      dispatch({ type: "SET_COPIED_FIELD", field: null });
    }, 2200);
  }, []);

  const copyManifestJson = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(
        JSON.stringify(activeExportManifest, null, 2),
      );
      scheduleCopiedReset("manifest");
    } catch {
      if (!isMountedRef.current) return;
      dispatch({
        type: "FAIL_DEPLOY",
        message:
          "Não foi possível copiar o manifesto para a área de transferência.",
      });
    }
  }, [activeExportManifest, scheduleCopiedReset]);

  const copyInviteCode = useCallback(async () => {
    if (!state.deployedReceipt) return;
    try {
      await navigator.clipboard.writeText(state.deployedReceipt.inviteCode);
      scheduleCopiedReset("invite");
    } catch {
      if (!isMountedRef.current) return;
      dispatch({
        type: "FAIL_DEPLOY",
        message:
          "Não foi possível copiar o código de convite para a área de transferência.",
      });
    }
  }, [state.deployedReceipt, scheduleCopiedReset]);

  const downloadManifestJson = useCallback(() => {
    let url: string | null = null;
    try {
      const json = JSON.stringify(activeExportManifest, null, 2);
      const blob = new Blob([json], { type: "application/json;charset=utf-8" });
      url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      const safeSlug = activeExportManifest.identity.slug || "federacao";
      anchor.href = url;
      anchor.download = `the-legacy-${safeSlug}-manifest.json`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
    } catch {
      if (!isMountedRef.current) return;
      dispatch({
        type: "FAIL_DEPLOY",
        message: "Não foi possível exportar o arquivo JSON do manifesto.",
      });
    } finally {
      if (url !== null) {
        const objectUrl = url;
        window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
      }
    }
  }, [activeExportManifest]);

  const startFreshFederation = useCallback(() => {
    clearPendingTimers();
    try {
      window.sessionStorage.removeItem(WIZARD_STORAGE_KEYS.step1Setup);
      window.sessionStorage.removeItem(WIZARD_STORAGE_KEYS.step2Competitions);
      window.sessionStorage.removeItem(WIZARD_STORAGE_KEYS.step3Finances);
      window.sessionStorage.removeItem(WIZARD_STORAGE_KEYS.step4Market);
      window.sessionStorage.removeItem(WIZARD_STORAGE_KEYS.step5Draft);
      window.sessionStorage.removeItem(WIZARD_STORAGE_KEYS.step6Review);
      window.sessionStorage.removeItem(WIZARD_STORAGE_KEYS.deployedFederation);
      notifyUserMembershipsChanged();
    } catch {
      // Continua mesmo sem acesso ao storage
    }

    // Aviso #4: limpa OPT customizado da federação anterior no contexto do layout
    void resetToDefault();
    const freshCatalog = defaultCatalog.snapshot ? defaultCatalog : catalog;
    dispatch({
      type: "RESET_DEPLOYED_STATE",
      snapshot: createDefaultReviewSnapshot(
        freshCatalog.players,
        freshCatalog.clubs,
        freshCatalog.snapshot?.id ?? null,
      ),
    });
    router.push(WIZARD_ROUTES.setup);
  }, [
    catalog,
    clearPendingTimers,
    defaultCatalog,
    resetToDefault,
    router,
  ]);

  const reopenReviewFromReceipt = useCallback(() => {
    clearPendingTimers();
    try {
      window.sessionStorage.removeItem(WIZARD_STORAGE_KEYS.deployedFederation);
      notifyUserMembershipsChanged();
    } catch {
      // Ignora erro de storage
    }
    dispatch({ type: "REOPEN_REVIEW" });
  }, [clearPendingTimers]);

  return {
    catalog,
    isLoadingSnapshot: effectiveIsLoadingSnapshot,
    snapshotLoadError,
    snapshotFallbackNotice,
    retryCatalog,
    snapshot: state.snapshot,
    identity: state.identity,
    simulation,
    audit,
    manifest,
    isConfirmDialogOpen: state.isConfirmDialogOpen,
    isDeploying: state.isDeploying,
    deployedReceipt: state.deployedReceipt,
    copiedField: state.copiedField,
    submitError: state.submitError,
    updateIdentity,
    setFederationName,
    setSlug,
    syncSlugFromName,
    setVisibility,
    setLaunchMode,
    updateClubAssignment,
    openConfirmDeploy,
    setConfirmDialogOpen,
    executeDeploy,
    copyManifestJson,
    copyInviteCode,
    downloadManifestJson,
    startFreshFederation,
    reopenReviewFromReceipt,
  };
}
