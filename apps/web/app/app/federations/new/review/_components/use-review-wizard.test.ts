import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { EMPTY_OPT_CATALOG } from "../../../../../../lib/option-file.api";
import { normalizeClubAssignmentPolicyForContext } from "../../../_shared/club-assignment";
import { createInitialFinancesConfig } from "../../finances/_components/finances-types";
import { createInitialOperationsConfig } from "../../market/_components/operations-types";
import {
  createInitialReviewState,
  reconcileFinancesConfig,
  reconcileOperationsConfig,
  reviewWizardReducer,
} from "./use-review-wizard";

describe("use-review-wizard reducer & reconcilers (FED-CAD-01, A11-01, A11-10)", () => {
  it("FED-CAD-01: SET_FEDERATION_NAME sincroniza slug até edição manual e SYNC_SLUG_FROM_NAME restaura vínculo", () => {
    const initial = createInitialReviewState(EMPTY_OPT_CATALOG);

    const renamed = reviewWizardReducer(initial, {
      type: "SET_FEDERATION_NAME",
      name: "Liga Clássica Sul-Americana",
    });
    assert.equal(renamed.identity.slug, "liga-classica-sul-americana");
    assert.equal(renamed.identity.slugTouched, false);

    const customSlug = reviewWizardReducer(renamed, {
      type: "SET_SLUG",
      slug: "LIGA_SUL 2026!",
    });
    assert.equal(customSlug.identity.slug, "ligasul2026");
    assert.equal(customSlug.identity.slugTouched, true);

    const renamedAgain = reviewWizardReducer(customSlug, {
      type: "SET_FEDERATION_NAME",
      name: "Outro Nome",
    });
    assert.equal(renamedAgain.identity.slug, "ligasul2026");

    const resynced = reviewWizardReducer(renamedAgain, {
      type: "SYNC_SLUG_FROM_NAME",
    });
    assert.equal(resynced.identity.slug, "outro-nome");
    assert.equal(resynced.identity.slugTouched, false);
  });

  it("FED-CAD-01 / A11-01 / A11-10: UPDATE_CLUB_ASSIGNMENT sincroniza drawMode <-> respectDivisionsOnDraw e rebaixa active_season ao escolher club_draw", () => {
    const initial = createInitialReviewState(EMPTY_OPT_CATALOG);
    const multiDivisionState = {
      ...initial,
      snapshot: {
        ...initial.snapshot,
        step2: {
          ...initial.snapshot.step2,
          leagues: [
            initial.snapshot.step2.leagues[0]!,
            {
              ...initial.snapshot.step2.leagues[0]!,
              id: "league-serie-b",
              name: "Série B",
              acronym: "SRB",
              divisionLevel: 2,
            },
          ],
        },
      },
      identity: {
        ...initial.identity,
        launchMode: "active_season" as const,
      },
    };

    const switchedToDraw = reviewWizardReducer(multiDivisionState, {
      type: "UPDATE_CLUB_ASSIGNMENT",
      patch: { mode: "club_draw", drawMode: "division_pots" },
    });
    assert.equal(switchedToDraw.identity.launchMode, "open_registrations");
    assert.equal(switchedToDraw.identity.clubAssignment.drawMode, "division_pots");
    assert.equal(
      switchedToDraw.identity.clubAssignment.respectDivisionsOnDraw,
      true,
    );

    const switchedToTopDown = reviewWizardReducer(switchedToDraw, {
      type: "UPDATE_CLUB_ASSIGNMENT",
      patch: { drawMode: "top_down_divisions" },
    });
    assert.equal(
      switchedToTopDown.identity.clubAssignment.respectDivisionsOnDraw,
      false,
    );

    // FAIL_DEPLOY armazena código para CTA de foco no campo de slug
    const failed = reviewWizardReducer(switchedToTopDown, {
      type: "FAIL_DEPLOY",
      message: "Slug já utilizado.",
      code: "FEDERATION_SLUG_ALREADY_EXISTS",
    });
    assert.equal(failed.isDeploying, false);
    assert.equal(failed.submitErrorCode, "FEDERATION_SLUG_ALREADY_EXISTS");
  });

  it("A11-10: normalizeClubAssignmentPolicyForContext alinha 100% com o backend para single/multi-division e pré-deploy", () => {
    // 1 divisão + club_draw → random_all + respectDivisionsOnDraw=false
    const singleDivDraw = normalizeClubAssignmentPolicyForContext({
      policy: {
        mode: "club_draw",
        drawMode: "division_pots",
        allowPreferenceList: true,
        hidePreDrawnRoster: true,
        respectDivisionsOnDraw: true,
        allowWaitlistWhenFull: true,
        allowSpectatorOrAdminWithoutClub: false,
      },
      leaguesCount: 1,
      hasPreDeployAutoRoster: false,
    });
    assert.equal(singleDivDraw.drawMode, "random_all");
    assert.equal(singleDivDraw.respectDivisionsOnDraw, false);
    assert.equal(singleDivDraw.allowPreferenceList, false);
    assert.equal(singleDivDraw.hidePreDrawnRoster, false);

    // Multi-divisão + club_draw + pre_deploy → preserva division_pots; hidePreDrawnRoster é exclusivo de self_pick
    const multiDivDraw = normalizeClubAssignmentPolicyForContext({
      policy: {
        mode: "club_draw",
        drawMode: "division_pots",
        allowPreferenceList: false,
        hidePreDrawnRoster: true,
        respectDivisionsOnDraw: false,
        allowWaitlistWhenFull: true,
        allowSpectatorOrAdminWithoutClub: true,
      },
      leaguesCount: 2,
      hasPreDeployAutoRoster: true,
    });
    assert.equal(multiDivDraw.drawMode, "division_pots");
    assert.equal(multiDivDraw.respectDivisionsOnDraw, true);
    assert.equal(multiDivDraw.hidePreDrawnRoster, false);

    // self_pick nunca usa drawMode/respectDivisionsOnDraw/allowPreferenceList, mas preserva hidePreDrawnRoster em pre_deploy
    const selfPick = normalizeClubAssignmentPolicyForContext({
      policy: {
        mode: "self_pick",
        drawMode: "division_pots",
        allowPreferenceList: true,
        hidePreDrawnRoster: true,
        respectDivisionsOnDraw: true,
        allowWaitlistWhenFull: false,
        allowSpectatorOrAdminWithoutClub: false,
      },
      leaguesCount: 2,
      hasPreDeployAutoRoster: true,
    });
    assert.equal(selfPick.drawMode, undefined);
    assert.equal(selfPick.respectDivisionsOnDraw, false);
    assert.equal(selfPick.allowPreferenceList, false);
    assert.equal(selfPick.hidePreDrawnRoster, true);

    // self_pick sem sorteio pré-deploy força hidePreDrawnRoster=false; admin_assign preserva allowPreferenceList
    const selfPickPostDeploy = normalizeClubAssignmentPolicyForContext({
      policy: selfPick,
      leaguesCount: 2,
      hasPreDeployAutoRoster: false,
    });
    assert.equal(selfPickPostDeploy.hidePreDrawnRoster, false);

    const adminAssign = normalizeClubAssignmentPolicyForContext({
      policy: {
        mode: "admin_assign",
        allowPreferenceList: true,
        hidePreDrawnRoster: true,
        respectDivisionsOnDraw: true,
        allowWaitlistWhenFull: true,
        allowSpectatorOrAdminWithoutClub: true,
      },
      leaguesCount: 2,
      hasPreDeployAutoRoster: true,
    });
    assert.equal(adminAssign.allowPreferenceList, true);
    assert.equal(adminAssign.hidePreDrawnRoster, false);
    assert.equal(adminAssign.drawMode, undefined);
  });

  it("FIN-PRZ-01 / MKT-TRF-02: reconcileFinancesConfig remove overrides órfãos e zera semifinalista de Supercopa; reconcileOperationsConfig normaliza flags acopladas", () => {
    const divisions = [
      {
        id: "div-1",
        name: "Série A",
        acronym: "SRA",
        divisionLevel: 1,
        clubsCount: 8,
        clubIds: ["c1", "c2"],
        color: "#9cff93",
        roundsCount: 14,
      },
    ];
    const clubs = [
      { id: "c1", name: "Clube 1", abbreviation: "CL1" },
      { id: "c2", name: "Clube 2", abbreviation: "CL2" },
    ];
    const cups = [
      {
        id: "supercup-1",
        name: "Supercopa",
        acronym: "SUP",
        category: "supercup" as const,
        color: "#facc15",
        totalSlots: 2,
        cupFormat: "knockout" as const,
      },
    ];

    const baseFinances = createInitialFinancesConfig(divisions, clubs, cups);
    baseFinances.cupPrizesByCup["supercup-1"] = {
      enabled: true,
      championAmount: 5_000_000,
      runnerUpAmount: 2_000_000,
      semifinalistAmount: 1_000_000, // Supercopa de 2 times não tem semifinal
    };
    baseFinances.matchBonusOverridesByCompetition = {
      "div-1": {
        mode: "custom",
        winBonusEnabled: true,
        winBonusAmount: 1_000_000,
        drawBonusEnabled: false,
        drawBonusAmount: 0,
        goalScoredBonusEnabled: false,
        goalScoredBonusAmount: 0,
        cleanSheetBonusEnabled: false,
        cleanSheetBonusAmount: 0,
        lossPenaltyEnabled: false,
        lossPenaltyAmount: 0,
      },
      "orphan-comp": {
        mode: "disabled",
        winBonusEnabled: false,
        winBonusAmount: 0,
        drawBonusEnabled: false,
        drawBonusAmount: 0,
        goalScoredBonusEnabled: false,
        goalScoredBonusAmount: 0,
        cleanSheetBonusEnabled: false,
        cleanSheetBonusAmount: 0,
        lossPenaltyEnabled: false,
        lossPenaltyAmount: 0,
      },
    };
    baseFinances.individualPrizeOverridesByCompetition = {
      "orphan-comp": {
        mode: "disabled",
        topScorerPrizeEnabled: false,
        topScorerPrizeAmount: 0,
        bestGoalkeeperPrizeEnabled: false,
        bestGoalkeeperPrizeAmount: 0,
        fairPlayPrizeEnabled: false,
        fairPlayPrizeAmount: 0,
        topAssisterPrizeEnabled: false,
        topAssisterPrizeAmount: 0,
        mostMotmsPrizeEnabled: false,
        mostMotmsPrizeAmount: 0,
        highestAvgRatingPrizeEnabled: false,
        highestAvgRatingPrizeAmount: 0,
      },
    };

    const reconciledFin = reconcileFinancesConfig(
      baseFinances,
      divisions,
      clubs,
      cups,
    );
    assert.equal(reconciledFin.cupPrizesByCup["supercup-1"]?.semifinalistAmount, null);
    assert.equal("div-1" in reconciledFin.matchBonusOverridesByCompetition, true);
    assert.equal("orphan-comp" in reconciledFin.matchBonusOverridesByCompetition, false);
    assert.equal(
      "orphan-comp" in reconciledFin.individualPrizeOverridesByCompetition,
      false,
    );

    const dirtyOps = createInitialOperationsConfig();
    dirtyOps.registerMode = "admin";
    dirtyOps.requireScoreScreenshot = true;
    dirtyOps.autoConfirmMatchingScore = true;
    dirtyOps.resultDetailLevel = "score_only";
    dirtyOps.playerRatingsMode = "required";
    dirtyOps.windowRegime = "closed";
    dirtyOps.transferWindows = [
      {
        id: "w1",
        name: "Janela 1",
        openType: "manual",
        openDateTime: "",
        openCompetitionId: "none",
        openRound: 1,
        closeType: "manual",
        closeDateTime: "",
        closeCompetitionId: "none",
        closeRound: 1,
      },
    ];

    const reconciledOps = reconcileOperationsConfig(
      dirtyOps,
      "America/Sao_Paulo",
    );
    assert.equal(reconciledOps.requireScoreScreenshot, false);
    assert.equal(reconciledOps.autoConfirmMatchingScore, false);
    assert.equal(reconciledOps.playerRatingsMode, "off");
    assert.deepEqual(reconciledOps.transferWindows, []);
  });
});
