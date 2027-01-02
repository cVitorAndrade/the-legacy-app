import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { describe, it } from "node:test";
import {
  AGING_PHYSICAL_ATTRIBUTES,
  AGING_TECHNICAL_ATTRIBUTES,
  ALLOWED_ADMIN_ADJUSTMENT_CATEGORIES,
  ALLOWED_DIRECTIONS_BY_ADMIN_ADJUSTMENT_CATEGORY,
  CLUB_DRAW_FINGERPRINT_PATTERN,
  CLUB_DRAW_SESSION_STATUSES,
  CLUB_MARKET_VALUE_BASES,
  COMPETITION_PARTICIPANT_ORIGIN_TYPES,
  COMPETITION_ROUND_STATUSES,
  COMPETITION_ZONE_KINDS,
  COMPETITION_ZONE_PRECEDENCE,
  DISCIPLINE_RANKING_MODES,
  MVP_RANKING_MODES,
  NON_PLAYED_MATCH_OUTCOME_KINDS,
  STANDING_RANKING_SLUGS,
  TABLE_SCOPE_FILTERS,
  calculateFairPlayPoints,
  calculateHighestAvgRatingMinMatches,
  extractFullMatchPolicy,
  isPlayedMatchOutcome,
  resolveAvailableStandingRankings,
  DEFAULT_AGING_POLICY_CONFIG,
  DEFAULT_CLUB_DRAW_SEED,
  DEFAULT_PUBLIC_FEDERATIONS_PAGE_SIZE,
  FAIR_PLAY_RED_POINTS,
  FAIR_PLAY_SECOND_YELLOW_POINTS,
  FAIR_PLAY_YELLOW_POINTS,
  FEDERATION_CATALOG_SORT_OPTIONS,
  FEDERATION_CATALOG_STATUS_FILTERS,
  FEDERATION_MEMBER_STATUSES,
  FEDERATION_STATUSES,
  KNOCKOUT_DECIDED_BY_VALUES,
  KNOCKOUT_ROUND_TYPES,
  KNOCKOUT_TIE_SLOTS,
  KNOCKOUT_TIE_STATUSES,
  MATCH_ATTACHMENT_STATUSES,
  MATCH_CLASSIFICATION_SOURCES,
  MATCH_CONFLICT_EVIDENCE_REQUEST_STATUSES,
  MATCH_CONFLICT_EVIDENCE_TARGET_SIDES,
  MATCH_CONFLICT_SCOPES,
  MATCH_CONFLICT_STATUSES,
  MATCH_CONFLICT_VERDICTS,
  MATCH_EVENT_TYPES,
  MATCH_GOAL_STYLES,
  MATCH_OUTCOME_KINDS,
  MATCH_PROOF_MAX_BYTES,
  MATCH_PROOF_MIME_TYPES,
  MATCH_PROOF_ORPHAN_TTL_HOURS,
  MATCH_PROOF_SCREEN_TYPES,
  MATCH_REGISTRATION_METHODS,
  MATCH_REPORT_ROLES,
  MATCH_SCHEDULE_STATUSES,
  MATCH_STATUSES,
  MATCH_WALKOVER_SIDES,
  MAX_CONFLICT_EVIDENCE_MESSAGE_LENGTH,
  MAX_CONFLICT_JUSTIFICATION_LENGTH,
  MAX_MATCH_EVENT_MINUTE,
  MAX_MATCH_PENALTIES_SCORE,
  MAX_MATCH_SCORE,
  MAX_PLAYER_MATCH_RATING,
  MAX_PLAYER_SUSPENSION_MATCHES,
  MAX_PUBLIC_FEDERATIONS_PAGE_SIZE,
  MIN_CONFLICT_EVIDENCE_MESSAGE_LENGTH,
  MIN_CONFLICT_JUSTIFICATION_LENGTH,
  MIN_MATCH_EVENT_MINUTE,
  MIN_MATCH_PENALTIES_SCORE,
  MIN_MATCH_SCORE,
  MIN_PLAYER_MATCH_RATING,
  MIN_PLAYER_SUSPENSION_MATCHES,
  PLAYER_SUSPENSION_REASONS,
  PLAYER_SUSPENSION_RESET_RULES,
  PLAYER_SUSPENSION_STATUSES,
  SECOND_YELLOW_SUSPENSION_MATCHES,
  TROPHY_CATEGORIES,
  USUAL_MAX_PLAYER_MATCH_RATING,
  USUAL_MIN_PLAYER_MATCH_RATING,
  extractMatchReportingPublicSummary,
  extractSeasonOperationsPublicSummary,
  normalizeCatalogSearchText,
  FINANCE_MAX_ROUND_NUMBER,
  LAUNCH_MODES,
  LEDGER_CATEGORIES,
  LEDGER_CATEGORY_GROUP_BY_CATEGORY,
  MANUALLY_REVERSIBLE_LEDGER_CATEGORIES,
  MAX_CLUBS,
  MAX_CLUBS_PER_LEAGUE,
  MAX_CLUB_DRAW_EFFECTIVE_SEED_LENGTH,
  MAX_CLUB_DRAW_SEED_LENGTH,
  MAX_CUPS,
  MAX_DIVISIONS,
  MAX_LEAGUE_ROUNDS,
  MAX_MONETARY_ENTRY_AMOUNT,
  MAX_MONETARY_ENTRY_AMOUNT_NUMBER,
  MAX_OVR,
  MAX_SQUAD_SIZE,
  MIN_CLUBS,
  MIN_CLUBS_PER_LEAGUE,
  MIN_CLUB_DRAW_SERVER_NONCE_LENGTH,
  MIN_OVR,
  MIN_SQUAD_SIZE,
  OPT_MAX_UPLOAD_BYTES,
  OPT_PAYLOAD_LENGTH,
  PAYROLL_BILLING_SOURCES,
  PES6_ATTRIBUTE_8_KEYS,
  PES6_ATTRIBUTE_8_TRAINING_CATALOG,
  PES6_ATTRIBUTE_99_KEYS,
  PES6_ATTRIBUTE_99_TRAINING_CATALOG,
  PES6_FORMATION_PRESETS,
  PES6_GROWTH_CURVE_IDS,
  PES6_GROWTH_TYPE_CODES_BY_CURVE,
  PES6_OUTFIELD_POSITIONS,
  PES6_POSITIONS,
  PES6_POSITION_ALIAS_MAP,
  PES6_ROLE_CODE_TABLE,
  PES6_SPECIAL_SKILLS,
  PES6_SPECIAL_SKILL_TRAINING_CATALOG,
  POSITION_TRAINING_STATION_MAP,
  SURPLUS_POLICIES,
  computeClubDrawFingerprint,
  deriveClubDrawEffectiveSeed,
  deriveNextClubDrawSeed,
  normalizeClubAssignmentPolicy,
  runDeterministicClubDraw,
  sha256Hex,
  validateClubDrawPots,
  verifyClubDrawFingerprint,
  TIEBREAKER_IDS,
  WEEKDAYS,
  WO_FINE_LEDGER_CATEGORY,
  addDivisionToPyramid,
  applyBasisPointsHalfUp,
  applyPercentHalfUp,
  applyPercentHalfUpNumber,
  calculateAverageOverall,
  calculateCupStage1TotalRounds,
  calculateCupTotalCycles,
  calculateLeagueMatchesPerClub,
  calculateLeagueTotalCycles,
  calculateLeagueTotalRounds,
  evaluateCupMissingOrigins,
  isSingleCycleCompetition,
  calculateStartingElevenAverageOverall,
  calculateTopElevenAverageOverall,
  canAutoAllocateRuleForPosition,
  canPositionTrainAttribute8,
  canPositionTrainAttribute99,
  canPositionTrainSpecialSkill,
  canPositionTrainTargetPosition,
  clampPes6CoordsForRole,
  computeDivisionBounds,
  computeEditableDivisionClubBounds,
  countSetBits8,
  decodeDefenseMentality,
  decodePes6GrowthType,
  decodeTeamSettingLevel,
  distributeClubsInitialPyramid,
  encodeDefenseMentality,
  encodeTeamSettingLevel,
  formatCompactCurrency,
  formatExactCurrency,
  formatOverallDecimal,
  getEffectiveCupKnockoutSlots,
  getPositionTrainingBaseCycles,
  hasCupSemifinals,
  isAllowedAdminAdjustmentDirection,
  isCenterBackRoleCode,
  isStrictUtcIsoDateTime,
  isValidBasisPoints,
  isValidIanaTimezone,
  isValidOptPlayerId,
  moveClubBetweenDivisions,
  normalizePes6Position,
  percentToBps,
  rebalanceDivisionCounts,
  rebalancePyramidOnCountChange,
  removeDivisionFromPyramid,
  resolveAgingCurveFromGrowthType,
  resolveAgingPhaseForPlayer,
  resolvePes6PositionCategory,
  roundOverallDecimal,
  syncPyramidWithSelectedClubs,
  validateCompetitionsDag,
  validateContinuousOverallTiers,
  validateDivisionPyramid,
  validatePointsScoring,
  validateTiebreakers,
} from "./index";

describe("@repo/contracts — Constantes e Enums Canônicos (ADR 0008)", () => {
  it("OPT-VAL-01 / SQD-ELE-01 / CMP-DIV-01: expõe limites canônicos oficiais da plataforma", () => {
    assert.equal(MIN_SQUAD_SIZE, 11);
    assert.equal(MAX_SQUAD_SIZE, 32);
    assert.equal(MIN_OVR, 1);
    assert.deepEqual(CLUB_MARKET_VALUE_BASES, [
      "ovr_reference",
      "acquisition_cost",
      "disabled",
    ]);
    assert.deepEqual(ALLOWED_ADMIN_ADJUSTMENT_CATEGORIES, [
      "admin_adjustment",
      "fine",
      "match_bonus",
      "season_prize",
      "cup_prize",
    ]);
    assert.deepEqual(ALLOWED_DIRECTIONS_BY_ADMIN_ADJUSTMENT_CATEGORY.fine, [
      "debit",
    ]);
    assert.equal(isAllowedAdminAdjustmentDirection("fine", "debit"), true);
    assert.equal(isAllowedAdminAdjustmentDirection("fine", "credit"), false);
    assert.equal(
      isAllowedAdminAdjustmentDirection("season_prize", "credit"),
      true,
    );
    assert.equal(
      isAllowedAdminAdjustmentDirection("season_prize", "debit"),
      false,
    );
    assert.equal(MAX_OVR, 99);
    assert.equal(MIN_CLUBS, 2);
    assert.equal(MAX_CLUBS, 140);
    assert.equal(MIN_CLUBS_PER_LEAGUE, 2);
    assert.equal(MAX_CLUBS_PER_LEAGUE, 32);
    assert.equal(MAX_DIVISIONS, 5);
    assert.equal(MAX_CUPS, 10);
    assert.equal(MAX_LEAGUE_ROUNDS, 62);
    assert.equal(FINANCE_MAX_ROUND_NUMBER, 62);
    assert.equal(MAX_MONETARY_ENTRY_AMOUNT, 1_000_000_000_000n);
    assert.equal(OPT_PAYLOAD_LENGTH, 1_191_936);
    assert.equal(OPT_MAX_UPLOAD_BYTES, 5 * 1024 * 1024);
  });

  it("FED-CAD-01 / FED-MEM-09 / CMP-PTS-01 / FIN-ROL-01 / FIN-LED-02 / MAT-WO-01 / FIN-SAL-01: mantém enums canônicos sem estados mortos e com balance_cap_adjustment", () => {
    assert.deepEqual(FEDERATION_STATUSES, ["open", "request", "closed"]);
    assert.deepEqual(FEDERATION_MEMBER_STATUSES, [
      "bound",
      "staff",
      "waitlist",
      "unassigned",
      "spectator",
    ]);
    assert.deepEqual(LAUNCH_MODES, ["open_registrations", "active_season"]);
    assert.deepEqual(SURPLUS_POLICIES, ["free_agents", "admin_pool"]);
    assert.deepEqual(WEEKDAYS, ["mon", "tue", "wed", "thu", "fri", "sat", "sun"]);
    assert.ok(TIEBREAKER_IDS.includes("goals_for"));
    assert.equal(TIEBREAKER_IDS[TIEBREAKER_IDS.length - 1], "draw");
    assert.ok(LEDGER_CATEGORIES.includes("balance_cap_adjustment"));
    for (const category of LEDGER_CATEGORIES) {
      assert.ok(LEDGER_CATEGORY_GROUP_BY_CATEGORY[category]);
    }
    assert.equal(MANUALLY_REVERSIBLE_LEDGER_CATEGORIES.length, 10);
    assert.equal(new Set(MANUALLY_REVERSIBLE_LEDGER_CATEGORIES).size, 10);
    for (const coupled of [
      "opening_balance",
      "reversal",
      "escrow_hold",
      "escrow_release",
      "auction_win",
      "transfer_in",
      "transfer_out",
      "market_tax",
      "release_refund",
      "salary_payroll",
    ] as const) {
      assert.equal(
        (MANUALLY_REVERSIBLE_LEDGER_CATEGORIES as readonly string[]).includes(
          coupled,
        ),
        false,
      );
    }
    assert.equal(WO_FINE_LEDGER_CATEGORY, "fine");
    assert.deepEqual(PAYROLL_BILLING_SOURCES, [
      "auto_round_close",
      "manual_admin",
    ]);
  });
});

describe("@repo/contracts — Posições, Atributos, Táticas e GrowthType PES 6", () => {
  it("SQD-PLY-01: mantém 12 posições oficiais sem sigla inexistente SWB e reconhece todos os aliases", () => {
    assert.equal(PES6_POSITIONS.length, 12);
    assert.equal(PES6_OUTFIELD_POSITIONS.length, 11);
    assert.equal("SWB" in PES6_POSITION_ALIAS_MAP, false);
    assert.equal(normalizePes6Position("SWB"), null);
    assert.equal(resolvePes6PositionCategory("SWB"), null);
    assert.equal(resolvePes6PositionCategory(""), null);
    assert.equal(resolvePes6PositionCategory("INVALID"), null);

    const aliasCases: Array<[string, string, string]> = [
      ["GK", "GK", "GK"],
      ["gol", "GK", "GK"],
      ["CBT", "CB", "DEF"],
      ["CWP", "SW", "DEF"],
      ["ASW", "SW", "DEF"],
      ["LB", "SB", "DEF"],
      ["RB", "SB", "DEF"],
      ["LWB", "WB", "DEF"],
      ["RWB", "WB", "DEF"],
      ["LM", "SM", "MID"],
      ["RM", "SM", "MID"],
      ["SMF", "SM", "MID"],
      ["DMF", "DM", "MID"],
      ["CMF", "CM", "MID"],
      ["AMF", "AM", "MID"],
      ["LW", "WF", "FWD"],
      ["RW", "WF", "FWD"],
      ["WG", "WF", "FWD"],
      ["ST", "CF", "FWD"],
      ["SS", "SS", "FWD"],
    ];

    for (const [raw, expectedPos, expectedCat] of aliasCases) {
      assert.equal(normalizePes6Position(raw), expectedPos);
      assert.equal(resolvePes6PositionCategory(raw), expectedCat);
    }
  });

  it("SQD-PLY-01: valida catálogos de 26 atributos 1–99, 4 atributos 1–8, 23 estrelas e limites de optPlayerId", () => {
    assert.equal(PES6_ATTRIBUTE_99_KEYS.length, 26);
    assert.equal(PES6_ATTRIBUTE_8_KEYS.length, 4);
    assert.equal(PES6_SPECIAL_SKILLS.length, 23);
    assert.equal(isValidOptPlayerId(0), false);
    assert.equal(isValidOptPlayerId(1), true);
    assert.equal(isValidOptPlayerId(4999), true);
    assert.equal(isValidOptPlayerId(5000), false);
    assert.equal(isValidOptPlayerId(32768), true);
    assert.equal(isValidOptPlayerId(32951), true);
    assert.equal(isValidOptPlayerId(32952), false);
    assert.equal(isValidOptPlayerId(1.5), false);
  });

  it("SQD-TAC-01: valida 41 tactical roles, 21 presets 31B, mentalidade, team settings, CB check e clamp de coordenadas", () => {
    assert.equal(Object.keys(PES6_ROLE_CODE_TABLE).length, 41);
    assert.equal(Object.keys(PES6_FORMATION_PRESETS).length, 21);
    for (const preset of Object.values(PES6_FORMATION_PRESETS)) {
      assert.equal(preset.length, 31);
    }

    assert.equal(countSetBits8(0x00), 0);
    assert.equal(countSetBits8(0x11), 2);
    assert.equal(countSetBits8(0xff), 8);

    assert.equal(decodeDefenseMentality(0), "high");
    assert.equal(decodeDefenseMentality(1), "normal");
    assert.equal(decodeDefenseMentality(2), "low");
    assert.equal(encodeDefenseMentality("high"), 0);
    assert.equal(encodeDefenseMentality("normal"), 1);
    assert.equal(encodeDefenseMentality("low"), 2);

    assert.equal(decodeTeamSettingLevel(0), "A");
    assert.equal(decodeTeamSettingLevel(1), "B");
    assert.equal(decodeTeamSettingLevel(2), "C");
    assert.equal(encodeTeamSettingLevel("A"), 0);
    assert.equal(encodeTeamSettingLevel("B"), 1);
    assert.equal(encodeTeamSettingLevel("C"), 2);

    assert.equal(isCenterBackRoleCode(0), false);
    assert.equal(isCenterBackRoleCode(1), true);
    assert.equal(isCenterBackRoleCode(7), true);
    assert.equal(isCenterBackRoleCode(8), false);

    // GK fixo em (2, 52), flanco esquerdo <= 50, flanco direito >= 54, NaN usa defaults seguros
    assert.deepEqual(clampPes6CoordsForRole(0, 30, 80), { pesX: 2, pesY: 52 });
    assert.deepEqual(clampPes6CoordsForRole(8, 100, 90), { pesX: 15, pesY: 50 });
    assert.deepEqual(clampPes6CoordsForRole(9, 1, 10), { pesX: 2, pesY: 54 });
    assert.deepEqual(clampPes6CoordsForRole(19, Number.NaN, Number.NaN), {
      pesX: 25,
      pesY: 52,
    });
  });

  it("TRN-AGE-01: decodifica os 228 códigos oficiais do byte 86 (growthType) sem colisões e cai com segurança em standard", () => {
    const seen = new Set<number>();
    for (const curveId of PES6_GROWTH_CURVE_IDS) {
      for (const code of PES6_GROWTH_TYPE_CODES_BY_CURVE[curveId]) {
        assert.equal(
          seen.has(code),
          false,
          `Código duplicado na tabela growthType: ${code}`,
        );
        seen.add(code);
        const decoded = decodePes6GrowthType(code);
        assert.equal(decoded.curveId, curveId);
        assert.equal(decoded.isKnownCode, true);
        assert.equal(decoded.rawCode, code);
      }
    }
    assert.equal(seen.size, 228);

    assert.equal(decodePes6GrowthType(9).curveId, "early");
    assert.equal(decodePes6GrowthType(51).curveId, "early_lasting");
    assert.equal(decodePes6GrowthType(55).curveId, "standard");
    assert.equal(decodePes6GrowthType(11).curveId, "standard_lasting");
    assert.equal(decodePes6GrowthType(8).curveId, "late");
    assert.equal(decodePes6GrowthType(10).curveId, "late_lasting");

    const unknown = decodePes6GrowthType(255);
    assert.equal(unknown.curveId, "standard");
    assert.equal(unknown.isKnownCode, false);
    assert.equal(unknown.rawCode, 255);

    assert.equal(decodePes6GrowthType(null).rawCode, null);
    assert.equal(decodePes6GrowthType(300).rawCode, null);
  });
});

describe("@repo/contracts — Catálogo GK ↔ Linha e AgingPolicyConfig", () => {
  it("TRN-POS-01: particiona exatamente os 26 stats 1–99 (1+7+12+6) e 23 estrelas (2+2+19)", () => {
    let gkOnly99 = 0;
    let bothAutoGk99 = 0;
    let bothManualGk99 = 0;
    let outfieldOnly99 = 0;

    for (const key of PES6_ATTRIBUTE_99_KEYS) {
      const rule = PES6_ATTRIBUTE_99_TRAINING_CATALOG[key];
      if (rule.eligibility === "gk_only") {
        assert.equal(rule.allowAutoAllocateForGK, true);
        gkOnly99 += 1;
      } else if (rule.eligibility === "both" && rule.allowAutoAllocateForGK) {
        bothAutoGk99 += 1;
      } else if (rule.eligibility === "both" && !rule.allowAutoAllocateForGK) {
        bothManualGk99 += 1;
      } else {
        assert.equal(rule.allowAutoAllocateForGK, false);
        outfieldOnly99 += 1;
      }
    }

    assert.equal(gkOnly99, 1);
    assert.equal(bothAutoGk99, 7);
    assert.equal(bothManualGk99, 12);
    assert.equal(outfieldOnly99, 6);

    let gkOnlySkill = 0;
    let bothSkill = 0;
    let outfieldSkill = 0;
    for (const skill of PES6_SPECIAL_SKILLS) {
      const rule = PES6_SPECIAL_SKILL_TRAINING_CATALOG[skill];
      if (rule.eligibility === "gk_only") {
        assert.equal(rule.allowAutoAllocateForGK, true);
        gkOnlySkill += 1;
      } else if (rule.eligibility === "both") {
        assert.equal(rule.allowAutoAllocateForGK, false);
        bothSkill += 1;
      } else {
        assert.equal(rule.allowAutoAllocateForGK, false);
        outfieldSkill += 1;
      }
    }

    assert.equal(gkOnlySkill, 2);
    assert.equal(bothSkill, 2);
    assert.equal(outfieldSkill, 19);

    assert.equal(canPositionTrainAttribute99("CF", "goalkeepingSkills"), false);
    assert.equal(canPositionTrainAttribute99("GK", "goalkeepingSkills"), true);
    assert.equal(canPositionTrainAttribute99("GK", "freeKickAccuracy"), true);
    assert.equal(
      canAutoAllocateRuleForPosition(
        "GK",
        PES6_ATTRIBUTE_99_TRAINING_CATALOG.freeKickAccuracy,
      ),
      false,
    );
    assert.equal(
      canAutoAllocateRuleForPosition(
        "GK",
        PES6_ATTRIBUTE_99_TRAINING_CATALOG.response,
      ),
      true,
    );
    assert.equal(canPositionTrainAttribute99("GK", "attack"), false);
    assert.equal(canPositionTrainSpecialSkill("CF", "goleiro_1x1"), false);
    assert.equal(canPositionTrainSpecialSkill("GK", "penaltis"), true);
    assert.equal(canPositionTrainSpecialSkill("GK", "artilheiro"), false);
    assert.equal(canPositionTrainTargetPosition("GK", "CB"), false);
    assert.equal(canPositionTrainTargetPosition("CB", "GK"), false);
    assert.equal(canPositionTrainTargetPosition("CB", "CF"), true);
  });

  it("TRN-EVO-01: habilita os 4 atributos 1–8 com ciclos base 6/6/5/4 e elegibilidade manual para GK", () => {
    assert.equal(PES6_ATTRIBUTE_8_TRAINING_CATALOG.condition.baseCycles, 6);
    assert.equal(PES6_ATTRIBUTE_8_TRAINING_CATALOG.consistency.baseCycles, 6);
    assert.equal(
      PES6_ATTRIBUTE_8_TRAINING_CATALOG.weakFootAccuracy.baseCycles,
      5,
    );
    assert.equal(
      PES6_ATTRIBUTE_8_TRAINING_CATALOG.weakFootFrequency.baseCycles,
      4,
    );

    for (const attr8 of PES6_ATTRIBUTE_8_KEYS) {
      assert.equal(canPositionTrainAttribute8("GK", attr8), true);
      assert.equal(canPositionTrainAttribute8("CF", attr8), true);
      assert.equal(
        canAutoAllocateRuleForPosition(
          "GK",
          PES6_ATTRIBUTE_8_TRAINING_CATALOG[attr8],
        ),
        false,
      );
    }
  });

  it("TRN-POS-02: calcula distância posicional 3 / 5 / 8 pela posição mais próxima e mapeia as 11 posições de linha em estações", () => {
    for (const pos of PES6_OUTFIELD_POSITIONS) {
      assert.ok(POSITION_TRAINING_STATION_MAP[pos]);
    }
    assert.equal(Object.keys(POSITION_TRAINING_STATION_MAP).length, 11);

    assert.equal(getPositionTrainingBaseCycles("GK", ["GK"], "CB"), null);
    assert.equal(getPositionTrainingBaseCycles("CB", ["CB"], "GK"), null);
    assert.equal(getPositionTrainingBaseCycles("CB", ["CB"], "CB"), null);
    assert.equal(getPositionTrainingBaseCycles("CB", ["CB"], "SB"), 3);
    assert.equal(getPositionTrainingBaseCycles("CB", ["CB"], "DM"), 5);
    assert.equal(getPositionTrainingBaseCycles("CB", ["CB"], "CF"), 8);
    assert.equal(getPositionTrainingBaseCycles("CB", ["CB", "CM"], "CF"), 5);
  });

  it("TRN-AGE-01: particiona 7 físicos + 19 técnicos e resolve fases das curvas early, standard e late com offset GK +3", () => {
    assert.equal(AGING_PHYSICAL_ATTRIBUTES.length, 7);
    assert.equal(AGING_TECHNICAL_ATTRIBUTES.length, 19);
    assert.equal(
      new Set([...AGING_PHYSICAL_ATTRIBUTES, ...AGING_TECHNICAL_ATTRIBUTES])
        .size,
      26,
    );
    assert.equal(DEFAULT_AGING_POLICY_CONFIG.naturalAttributeFloor, 40);
    assert.equal(DEFAULT_AGING_POLICY_CONFIG.naturalAttributeCap, 99);

    // Early (crescimento <=21 +2F/+1T, auge 22-27, leve 28-30, forte 31+, risco 33-37)
    const early21 = resolveAgingPhaseForPlayer({
      age: 21,
      registeredPosition: "CF",
      growthType: 9,
    });
    assert.equal(early21.phase, "growth");
    assert.deepEqual(early21.deltas, { physicalDelta: 2, technicalDelta: 1 });
    assert.equal(
      resolveAgingPhaseForPlayer({
        age: 22,
        registeredPosition: "CF",
        growthType: 9,
      }).phase,
      "peak",
    );
    assert.equal(
      resolveAgingPhaseForPlayer({
        age: 28,
        registeredPosition: "CF",
        growthType: 9,
      }).phase,
      "mild_decline",
    );
    assert.equal(
      resolveAgingPhaseForPlayer({
        age: 31,
        registeredPosition: "CF",
        growthType: 9,
      }).phase,
      "steep_decline",
    );
    assert.equal(
      resolveAgingPhaseForPlayer({
        age: 33,
        registeredPosition: "CF",
        growthType: 9,
      }).retirementProbabilityBps,
      1_500,
    );
    assert.equal(
      resolveAgingPhaseForPlayer({
        age: 37,
        registeredPosition: "CF",
        growthType: 9,
      }).retirementProbabilityBps,
      10_000,
    );

    // Standard + offset GK +3
    const gk35 = resolveAgingPhaseForPlayer({
      age: 35,
      registeredPosition: "GK",
      growthType: 55,
    });
    assert.equal(gk35.effectiveAge, 32);
    assert.equal(gk35.phase, "mild_decline");
    assert.equal(gk35.retirementProbabilityBps, 0);
    assert.equal(
      resolveAgingPhaseForPlayer({
        age: 42,
        registeredPosition: "GK",
        growthType: 55,
      }).retirementProbabilityBps,
      10_000,
    );

    // Late (crescimento <=25, auge 26-31, leve 32-34, forte 35+, risco 37-41; GK +3 -> risco 40-44)
    assert.equal(
      resolveAgingPhaseForPlayer({
        age: 25,
        registeredPosition: "CM",
        growthType: 8,
      }).phase,
      "growth",
    );
    assert.equal(
      resolveAgingPhaseForPlayer({
        age: 37,
        registeredPosition: "CM",
        growthType: 8,
      }).retirementProbabilityBps,
      1_500,
    );
    assert.equal(
      resolveAgingPhaseForPlayer({
        age: 41,
        registeredPosition: "CM",
        growthType: 8,
      }).retirementProbabilityBps,
      10_000,
    );
    assert.equal(
      resolveAgingPhaseForPlayer({
        age: 40,
        registeredPosition: "GK",
        growthType: 8,
      }).retirementProbabilityBps,
      1_500,
    );

    // Respeita policy.defaultCurve para código desconhecido e rejeita age NaN/Infinity
    const customPolicy = {
      ...DEFAULT_AGING_POLICY_CONFIG,
      defaultCurve: "late" as const,
    };
    assert.equal(resolveAgingCurveFromGrowthType(255, customPolicy), "late");
    assert.equal(resolveAgingCurveFromGrowthType(null, customPolicy), "late");
    assert.throws(
      () =>
        resolveAgingPhaseForPlayer({
          age: Number.NaN,
          registeredPosition: "CF",
          growthType: 55,
        }),
      RangeError,
    );
  });
});

describe("@repo/contracts — Dinheiro BigInt, Formatação e Overall", () => {
  it("FIN-LED-03: calcula percentuais em BigInt com arredondamento half_up e rejeita float, limites negativos e overflow", () => {
    assert.equal(percentToBps(0), 0);
    assert.equal(percentToBps(5), 500);
    assert.equal(percentToBps(100), 10_000);
    assert.throws(() => percentToBps(-1), RangeError);
    assert.throws(() => percentToBps(101), RangeError);
    assert.throws(() => percentToBps(2.5), RangeError);

    assert.equal(isValidBasisPoints(0), true);
    assert.equal(isValidBasisPoints(10_000), true);
    assert.equal(isValidBasisPoints(-1), false);
    assert.equal(isValidBasisPoints(10_001), false);

    assert.equal(applyPercentHalfUp(105n, 5), 5n);
    assert.equal(applyPercentHalfUp(110n, 5), 6n);
    assert.equal(applyPercentHalfUp(150n, 5), 8n);
    assert.equal(applyPercentHalfUp(-150n, 5), -8n);
    assert.equal(applyBasisPointsHalfUp(1000n, 250), 25n);
    assert.throws(() => applyBasisPointsHalfUp(1000n, -1), RangeError);
    assert.throws(() => applyBasisPointsHalfUp(1000n, 2.5), RangeError);

    assert.equal(applyPercentHalfUpNumber(110, 5), 6);
    assert.throws(() => applyPercentHalfUpNumber(10.5, 5), RangeError);
    assert.throws(
      () => applyPercentHalfUpNumber(Number.MAX_SAFE_INTEGER + 1, 5),
      RangeError,
    );
  });

  it("FIN-MOE-01: formata moeda exata e compacta sem 1000K/1000M, cobrindo B, negativos e entradas não-finitas", () => {
    assert.equal(formatExactCurrency(10_500_000, "€"), "€ 10.500.000");
    assert.equal(formatExactCurrency(-500_000n, "R$"), "-R$ 500.000");
    assert.equal(formatExactCurrency(0, "  "), "€ 0");
    assert.equal(formatExactCurrency(Number.NaN, "€"), "€ 0");
    assert.equal(formatExactCurrency(Number.POSITIVE_INFINITY, "€"), "€ 0");

    const cases: Array<[number | bigint, string, string]> = [
      [0, "€", "€ 0"],
      [-0, "€", "€ 0"],
      [Number.NaN, "€", "€ 0"],
      [Number.POSITIVE_INFINITY, "€", "€ 0"],
      [999, "€", "€ 999"],
      [1_000, "€", "€ 1K"],
      [1_500, "€", "€ 1,5K"],
      [9_949, "€", "€ 9,9K"],
      [9_950, "€", "€ 10K"],
      [10_499, "€", "€ 10K"],
      [10_500, "€", "€ 11K"],
      [50_000, "€", "€ 50K"],
      [999_499, "€", "€ 999K"],
      [999_500, "€", "€ 1M"],
      [999_600, "€", "€ 1M"],
      [1_000_000, "€", "€ 1M"],
      [1_500_000, "€", "€ 1,5M"],
      [999_949_999, "€", "€ 999,9M"],
      [999_950_000, "€", "€ 1B"],
      [999_960_000, "€", "€ 1B"],
      [1_500_000_000n, "R$", "R$ 1,5B"],
      [-999_500, "€", "-€ 1M"],
    ];

    for (const [amount, symbol, expected] of cases) {
      assert.equal(formatCompactCurrency(amount, symbol), expected);
    }
  });

  it("SQD-OVR-01: padroniza médias OVR em 1 casa decimal, normaliza -0/NaN e separa Top 11 de XI Titular", () => {
    assert.equal(roundOverallDecimal(81.46), 81.5);
    assert.equal(roundOverallDecimal(-0.01), 0);
    assert.equal(Object.is(roundOverallDecimal(-0.01), -0), false);
    assert.equal(roundOverallDecimal(Number.NaN), 0);
    assert.equal(roundOverallDecimal(Number.POSITIVE_INFINITY), 0);
    assert.equal(formatOverallDecimal(81.46), "81,5");
    assert.equal(formatOverallDecimal(-0.01), "0,0");
    assert.equal(formatOverallDecimal(81.46, "en"), "81.5");

    assert.equal(calculateAverageOverall([]), null);
    assert.equal(calculateAverageOverall([Number.NaN]), null);
    assert.equal(calculateAverageOverall([80, 81, 82]), 81);

    // Top 11 pega os 11 maiores OVRs (e funciona com < 11 atletas)
    const roster = [90, 88, 86, 85, 84, 83, 82, 81, 80, 79, 78, 50, 40];
    assert.equal(calculateTopElevenAverageOverall(roster), 83.3);
    assert.equal(calculateTopElevenAverageOverall([80, 82]), 81);

    // XI Titular considera estritamente os 11 primeiros titulares naturais
    const startersPlusExtra = [75, 75, 75, 75, 75, 75, 75, 75, 75, 75, 76, 99];
    assert.equal(calculateStartingElevenAverageOverall(startersPlusExtra), 75.1);
  });
});

describe("@repo/contracts — Competições e Pirâmide de Divisões", () => {
  it("CMP-FMT-01 / FIN-PRZ-01: diferencia rodadas de jogos em ligas ímpares e deriva hasCupSemifinals pela Stage KNOCKOUT", () => {
    assert.equal(calculateLeagueTotalRounds(1, "round_trip"), 0);
    assert.equal(calculateLeagueTotalRounds(20, "round_trip"), 38);
    assert.equal(calculateLeagueMatchesPerClub(20, "round_trip"), 38);
    assert.equal(calculateLeagueTotalRounds(32, "round_trip"), 62);
    assert.equal(calculateLeagueTotalRounds(5, "single"), 5);
    assert.equal(calculateLeagueMatchesPerClub(5, "single"), 4);
    assert.equal(calculateLeagueTotalRounds(5, "round_trip"), 10);
    assert.equal(calculateLeagueMatchesPerClub(5, "round_trip"), 8);

    assert.equal(
      hasCupSemifinals({ cupFormat: "knockout", totalSlots: 2 }),
      false,
    );
    assert.equal(
      hasCupSemifinals({ cupFormat: "knockout", totalSlots: 4 }),
      true,
    );
    assert.equal(
      getEffectiveCupKnockoutSlots({
        cupFormat: "knockout",
        totalSlots: Number.NaN,
      }),
      0,
    );
    assert.equal(
      hasCupSemifinals({
        cupFormat: "groups_knockout",
        totalSlots: 8,
        groupsCount: 2,
        advancePerGroup: 1,
      }),
      false,
    );
    assert.equal(
      hasCupSemifinals({
        cupFormat: "groups_knockout",
        totalSlots: 10,
        groupsCount: 2,
        advancePerGroup: 1,
        qualificationRules: [
          { entryStage: "initial", slotsCount: 8 },
          { entryStage: "knockout_bye", slotsCount: 2 },
        ],
      }),
      true,
    );
    assert.equal(
      hasCupSemifinals({
        cupFormat: "league_knockout",
        totalSlots: 8,
        leagueStageQualifiers: 2,
      }),
      false,
    );
  });

  it("CMP-DIV-01: calcula limites válidos, bloqueia divisão única > 32 clubes e inicializa pirâmide equilibrada", () => {
    assert.deepEqual(computeDivisionBounds(1), {
      minDivisions: 0,
      maxDivisions: 0,
      defaultDivisions: 0,
    });
    assert.deepEqual(computeDivisionBounds(141), {
      minDivisions: 0,
      maxDivisions: 0,
      defaultDivisions: 0,
    });
    assert.deepEqual(computeDivisionBounds(16), {
      minDivisions: 1,
      maxDivisions: 5,
      defaultDivisions: 1,
    });
    assert.deepEqual(computeDivisionBounds(100), {
      minDivisions: 4,
      maxDivisions: 5,
      defaultDivisions: 5,
    });
    assert.deepEqual(computeDivisionBounds(140), {
      minDivisions: 5,
      maxDivisions: 5,
      defaultDivisions: 5,
    });

    assert.deepEqual(computeEditableDivisionClubBounds(16, 1), {
      min: 16,
      max: 16,
      editable: false,
    });
    // Regressão: 40 clubes em 1 divisão viola MAX_CLUBS_PER_LEAGUE = 32 -> inválido
    assert.deepEqual(computeEditableDivisionClubBounds(40, 1), {
      min: 0,
      max: 0,
      editable: false,
    });
    assert.equal(rebalanceDivisionCounts([40], 0, 40), null);

    const clubs101 = Array.from({ length: 101 }, (_, i) => `c-${i + 1}`);
    const init101 = distributeClubsInitialPyramid(clubs101);
    assert.deepEqual(
      init101.map((d) => d.length),
      [21, 20, 20, 20, 20],
    );
    assert.equal(validateDivisionPyramid(init101, clubs101).valid, true);

    const clubs140 = Array.from({ length: 140 }, (_, i) => `c-${i + 1}`);
    const init140 = distributeClubsInitialPyramid(clubs140);
    assert.deepEqual(
      init140.map((d) => d.length),
      [28, 28, 28, 28, 28],
    );
    assert.equal(validateDivisionPyramid(init140, clubs140).valid, true);
  });

  it("CMP-DIV-01: rebalanceia fila contínua, move manualmente, adiciona/remove divisões e ressincroniza bordas", () => {
    assert.deepEqual(rebalanceDivisionCounts([20, 20, 20], 0, 24), [24, 20, 16]);
    assert.deepEqual(rebalanceDivisionCounts([20, 20, 20], 0, 16), [16, 20, 24]);
    assert.deepEqual(rebalanceDivisionCounts([20, 20, 20], 2, 24), [20, 16, 24]);
    assert.deepEqual(rebalanceDivisionCounts([20, 20, 2], 1, 24), [16, 24, 2]);
    assert.equal(rebalanceDivisionCounts([20, 20, 20], 0, 33), null);
    assert.equal(rebalanceDivisionCounts([20, 20, 20], 0, 1), null);

    const pyramid = [
      ["a1", "a2", "a3"],
      ["b1", "b2", "b3"],
      ["c1", "c2", "c3"],
    ];
    assert.deepEqual(rebalancePyramidOnCountChange(pyramid, 0, 4), [
      ["a1", "a2", "a3", "b1"],
      ["b2", "b3", "c1"],
      ["c2", "c3"],
    ]);

    // Movimento manual pontual + bloqueios nos limites 2 e 32
    const moved = moveClubBetweenDivisions(pyramid, "a3", 0, 2);
    assert.deepEqual(moved, [
      ["a1", "a2"],
      ["b1", "b2", "b3"],
      ["c1", "c2", "c3", "a3"],
    ]);
    assert.equal(moveClubBetweenDivisions(moved!, "a1", 0, 1), null);

    const full32 = Array.from({ length: 32 }, (_, i) => `f-${i}`);
    assert.equal(
      moveClubBetweenDivisions([["x1", "x2", "x3"], full32], "x3", 0, 1),
      null,
    );

    // Adicionar e remover divisões (incl. removeIndex = 0, removeIndex = 1 e bloqueio D_min)
    const added = addDivisionToPyramid([
      ["c1", "c2", "c3", "c4", "c5", "c6"],
      ["c7", "c8", "c9", "c10", "c11", "c12"],
    ]);
    assert.deepEqual(
      added?.map((d) => d.length),
      [6, 3, 3],
    );
    assert.deepEqual(
      removeDivisionFromPyramid(added!, 0)?.map((d) => d.length),
      [9, 3],
    );
    assert.deepEqual(
      removeDivisionFromPyramid(added!, 1)?.map((d) => d.length),
      [9, 3],
    );
    // 33 clubes exigem D_min = 2 -> não pode remover 1 divisão
    const clubs33 = Array.from({ length: 33 }, (_, i) => `c-${i + 1}`);
    const pyr33 = distributeClubsInitialPyramid(clubs33);
    assert.equal(removeDivisionFromPyramid(pyr33, 1), null);

    // Ressincronização: transbordo 32 -> 33 cria nova divisão automaticamente
    const clubs32 = Array.from({ length: 32 }, (_, i) => `c-${i + 1}`);
    const overflow33 = syncPyramidWithSelectedClubs([clubs32], clubs33);
    assert.equal(overflow33.length, 2);
    assert.equal(validateDivisionPyramid(overflow33, clubs33).valid, true);

    // Ressincronização: colapso quando N' < D * 2 (3 clubes em 2 divisões -> colapsa para 1)
    const collapsed = syncPyramidWithSelectedClubs(
      [
        ["c1", "c2"],
        ["c3", "c4"],
      ],
      ["c1", "c2", "c3"],
    );
    assert.deepEqual(collapsed, [["c1", "c2", "c3"]]);

    // Todos os 5 códigos de violação em validateDivisionPyramid
    assert.ok(
      validateDivisionPyramid([["c1"]], ["c1"]).violations.includes(
        "TOTAL_CLUBS_OUT_OF_RANGE",
      ),
    );
    assert.ok(
      validateDivisionPyramid([clubs33], clubs33).violations.includes(
        "DIVISIONS_COUNT_OUT_OF_RANGE",
      ),
    );
    assert.ok(
      validateDivisionPyramid([["c1"], ["c2", "c3"]], ["c1", "c2", "c3"])
        .violations.includes("DIVISION_SIZE_OUT_OF_RANGE"),
    );
    assert.ok(
      validateDivisionPyramid(
        [
          ["c1", "c2"],
          ["c2", "c3"],
        ],
        ["c1", "c2", "c3"],
      ).violations.includes("DUPLICATE_CLUB_IN_PYRAMID"),
    );
    assert.ok(
      validateDivisionPyramid([["c1", "c2"]], ["c1", "c2", "c3"]).violations.includes(
        "ORPHAN_OR_UNKNOWN_CLUB",
      ),
    );
  });

  it("PLT-TIM-01: valida fuso horário IANA e timestamp ISO-8601 UTC estrito com verificação de calendário", () => {
    assert.equal(isValidIanaTimezone("America/Sao_Paulo"), true);
    assert.equal(isValidIanaTimezone("UTC"), true);
    assert.equal(isValidIanaTimezone("Europe/Lisbon"), true);
    assert.equal(isValidIanaTimezone(" America/Sao_Paulo"), false);
    assert.equal(isValidIanaTimezone("Mars/Olympus"), false);
    assert.equal(isValidIanaTimezone(""), false);
    assert.equal(isValidIanaTimezone("A".repeat(65)), false);

    assert.equal(isStrictUtcIsoDateTime("2026-12-27T20:00Z"), true);
    assert.equal(isStrictUtcIsoDateTime("2026-12-27T20:00:00Z"), true);
    assert.equal(isStrictUtcIsoDateTime("2026-12-27T20:00:00.123Z"), true);
    assert.equal(isStrictUtcIsoDateTime("2026-12-27T20:00"), false);
    assert.equal(isStrictUtcIsoDateTime("2026-12-27T20:00:00-03:00"), false);
    assert.equal(isStrictUtcIsoDateTime("2026-02-30T10:00:00Z"), false);
    assert.equal(isStrictUtcIsoDateTime("2026-13-01T10:00:00Z"), false);
    assert.equal(isStrictUtcIsoDateTime("not-a-date"), false);
  });

  it("CMP-FMT-01 / CMP-CAL-02: calcula total de rodadas da Stage 1 em copas e retorna null em knockout direto", () => {
    assert.equal(
      calculateCupStage1TotalRounds({
        cupFormat: "knockout",
        initialStageSlots: 16,
      }),
      null,
    );
    assert.equal(
      calculateCupStage1TotalRounds({
        cupFormat: "groups_knockout",
        initialStageSlots: 16,
        groupsCount: 4,
        groupStageMatchFormat: "round_trip",
      }),
      6,
    );
    assert.equal(
      calculateCupStage1TotalRounds({
        cupFormat: "groups_knockout",
        initialStageSlots: 14,
        groupsCount: 4,
        groupStageMatchFormat: "single",
      }),
      3,
    );
    assert.equal(
      calculateCupStage1TotalRounds({
        cupFormat: "league_knockout",
        initialStageSlots: 8,
        groupStageMatchFormat: "single",
      }),
      7,
    );
    assert.equal(
      calculateCupStage1TotalRounds({
        cupFormat: "league_knockout",
        initialStageSlots: 3,
      }),
      null,
    );
  });

  it("CMP-PTS-01: valida pontuação 0..10 (win > draw >= loss, win >= 1) e critérios canônicos com draw último", () => {
    assert.deepEqual(validatePointsScoring(3, 1, 0), { valid: true });
    assert.deepEqual(validatePointsScoring(1, 0, 0), { valid: true });
    assert.deepEqual(validatePointsScoring(10, 5, 5), { valid: true });
    assert.deepEqual(validatePointsScoring(0, 0, 0), {
      valid: false,
      reason: "WIN_MUST_BE_POSITIVE",
    });
    assert.deepEqual(validatePointsScoring(3, 3, 0), {
      valid: false,
      reason: "INVALID_ORDER",
    });
    assert.deepEqual(validatePointsScoring(3, 1, 2), {
      valid: false,
      reason: "INVALID_ORDER",
    });
    assert.deepEqual(validatePointsScoring(-1, 0, 0), {
      valid: false,
      reason: "OUT_OF_RANGE",
    });
    assert.deepEqual(validatePointsScoring(11, 1, 0), {
      valid: false,
      reason: "OUT_OF_RANGE",
    });

    assert.equal(validateTiebreakers(["wins", "goal_diff", "goals_for", "draw"]).valid, true);
    assert.deepEqual(validateTiebreakers(["draw"]), {
      valid: false,
      reason: "TOO_FEW",
    });
    assert.deepEqual(validateTiebreakers(["wins", "goals_pro", "draw"]), {
      valid: false,
      reason: "INVALID_ID",
    });
    assert.deepEqual(validateTiebreakers(["wins", "wins", "draw"]), {
      valid: false,
      reason: "DUPLICATE_ID",
    });
    assert.deepEqual(validateTiebreakers(["draw", "wins"]), {
      valid: false,
      reason: "DRAW_MUST_BE_LAST",
    });
    assert.deepEqual(validateTiebreakers(["wins", "goal_diff"]), {
      valid: false,
      reason: "DRAW_MUST_BE_LAST",
    });
  });

  it("CMP-QLF-02: valida grafo DAG de competições bloqueando auto-referência e ciclos de tamanho 2 e 3", () => {
    assert.deepEqual(
      validateCompetitionsDag([
        { id: "liga-a", dependencies: [] },
        { id: "copa", dependencies: ["liga-a"] },
        { id: "supercopa", dependencies: ["liga-a", "copa"] },
      ]),
      { valid: true, cycle: null },
    );

    const selfCycle = validateCompetitionsDag([
      { id: "copa", dependencies: ["copa"] },
    ]);
    assert.equal(selfCycle.valid, false);
    assert.deepEqual(selfCycle.cycle, ["copa", "copa"]);

    const pairCycle = validateCompetitionsDag([
      { id: "copa-a", dependencies: ["copa-b"] },
      { id: "copa-b", dependencies: ["copa-a"] },
    ]);
    assert.equal(pairCycle.valid, false);
    assert.deepEqual(pairCycle.cycle, ["copa-a", "copa-b", "copa-a"]);

    const triCycle = validateCompetitionsDag([
      { id: "a", dependencies: ["b"] },
      { id: "b", dependencies: ["c"] },
      { id: "c", dependencies: ["a"] },
    ]);
    assert.equal(triCycle.valid, false);
    assert.deepEqual(triCycle.cycle, ["a", "b", "c", "a"]);
  });

  it("FIN-SAL-01 / SQD-OVR-01: valida faixas contínuas de OVR sobre 1..99 rejeitando buracos, sobreposição e limites fora da faixa", () => {
    assert.deepEqual(
      validateContinuousOverallTiers([
        { minOverall: 90, maxOverall: 99 },
        { minOverall: 75, maxOverall: 89 },
        { minOverall: 1, maxOverall: 74 },
      ]),
      { valid: true },
    );
    assert.deepEqual(validateContinuousOverallTiers([]), {
      valid: false,
      reason: "EMPTY",
    });
    assert.deepEqual(
      validateContinuousOverallTiers([
        { minOverall: 60, maxOverall: 99 },
      ]),
      { valid: false, reason: "GAP" },
    );
    assert.deepEqual(
      validateContinuousOverallTiers([
        { minOverall: 1, maxOverall: 80 },
        { minOverall: 80, maxOverall: 99 },
      ]),
      { valid: false, reason: "OVERLAP" },
    );
    assert.deepEqual(
      validateContinuousOverallTiers([
        { minOverall: 1, maxOverall: 79 },
        { minOverall: 81, maxOverall: 99 },
      ]),
      { valid: false, reason: "GAP" },
    );
    assert.deepEqual(
      validateContinuousOverallTiers([
        { minOverall: 0, maxOverall: 99 },
      ]),
      { valid: false, reason: "INVALID_BOUNDS" },
    );
    assert.deepEqual(
      validateContinuousOverallTiers([
        { minOverall: 90, maxOverall: 80 },
      ]),
      { valid: false, reason: "INVALID_BOUNDS" },
    );
  });

  it("FED-MEM-02 / FED-MEM-05 / A11-10: normalizeClubAssignmentPolicy coerça random_all em multi-divisão e isola hidePreDrawnRoster em self_pick + pre_deploy", () => {
    const multiWithRandomAll = normalizeClubAssignmentPolicy(
      {
        mode: "club_draw",
        drawMode: "random_all",
        allowPreferenceList: true,
        hidePreDrawnRoster: true,
        respectDivisionsOnDraw: false,
        allowWaitlistWhenFull: true,
        allowSpectatorOrAdminWithoutClub: false,
      },
      { leaguesCount: 2, hasPreDeployAutoRoster: true },
    );
    assert.equal(multiWithRandomAll.drawMode, "top_down_divisions");
    assert.equal(multiWithRandomAll.respectDivisionsOnDraw, false);
    assert.equal(multiWithRandomAll.hidePreDrawnRoster, false);
    assert.equal(multiWithRandomAll.allowPreferenceList, false);

    const singleDiv = normalizeClubAssignmentPolicy(
      {
        mode: "club_draw",
        drawMode: "division_pots",
        allowPreferenceList: false,
        hidePreDrawnRoster: true,
        respectDivisionsOnDraw: true,
        allowWaitlistWhenFull: true,
        allowSpectatorOrAdminWithoutClub: true,
      },
      { leaguesCount: 1, hasPreDeployAutoRoster: true },
    );
    assert.equal(singleDiv.drawMode, "random_all");
    assert.equal(singleDiv.respectDivisionsOnDraw, false);

    const selfPickPre = normalizeClubAssignmentPolicy(
      {
        mode: "self_pick",
        drawMode: "division_pots",
        allowPreferenceList: true,
        hidePreDrawnRoster: true,
        respectDivisionsOnDraw: true,
        allowWaitlistWhenFull: false,
        allowSpectatorOrAdminWithoutClub: false,
      },
      { leaguesCount: 2, hasPreDeployAutoRoster: true },
    );
    assert.equal(selfPickPre.drawMode, undefined);
    assert.equal(selfPickPre.hidePreDrawnRoster, true);
    assert.equal(selfPickPre.allowPreferenceList, false);
  });
});

describe("@repo/contracts — Motor Puro & Verificador Pós-Lock de club_draw (A13-10)", () => {
  const sampleClubs = [
    {
      id: "club-a2",
      name: "Barcelona",
      abbreviation: "BAR",
      divisionId: "div-a",
      divisionName: "Série A",
      divisionLevel: 1,
      managerId: null,
    },
    {
      id: "club-a1",
      name: "Arsenal",
      abbreviation: "ASN",
      divisionId: "div-a",
      divisionName: "Série A",
      divisionLevel: 1,
      managerId: null,
    },
    {
      id: "club-a-reserved",
      name: "Chelsea",
      abbreviation: "CHE",
      divisionId: "div-a",
      divisionName: "Série A",
      divisionLevel: 1,
      managerId: null,
      isReservedByInvite: true,
    },
    {
      id: "club-a-occupied",
      name: "Liverpool",
      abbreviation: "LIV",
      divisionId: "div-a",
      divisionName: "Série A",
      divisionLevel: 1,
      managerId: "mem-existing",
    },
    {
      id: "club-b1",
      name: "AC Milan",
      abbreviation: "MIL",
      divisionId: "div-b",
      divisionName: "Série B",
      divisionLevel: 2,
      managerId: null,
    },
    {
      id: "club-b2",
      name: "Juventus",
      abbreviation: "JUV",
      divisionId: "div-b",
      divisionName: "Série B",
      divisionLevel: 2,
      managerId: null,
    },
  ];

  const sampleParticipants = [
    {
      memberId: "mem-3",
      memberName: "Carlos",
      memberUsername: "carlos",
      checkedIn: true,
      potDivisionId: null,
    },
    {
      memberId: "mem-1",
      memberName: "Ana",
      memberUsername: "ana",
      checkedIn: true,
      potDivisionId: "div-a",
    },
    {
      memberId: "mem-2",
      memberName: "Bruno",
      memberUsername: "bruno",
      checkedIn: true,
      potDivisionId: "div-b",
    },
    {
      memberId: "mem-4",
      memberName: "Diego",
      memberUsername: "diego",
      checkedIn: false,
      potDivisionId: "div-a",
    },
  ];

  it("FED-MEM-05: sha256Hex puro coincide 100% com vetores NIST FIPS 180-4 e node:crypto em ASCII e UTF-8", () => {
    assert.deepEqual(CLUB_DRAW_SESSION_STATUSES, [
      "lobby",
      "locked",
      "cancelled",
    ]);
    assert.equal(DEFAULT_CLUB_DRAW_SEED, "CLUBS-2026-01");
    assert.equal(MAX_CLUB_DRAW_SEED_LENGTH, 40);
    assert.equal(MAX_CLUB_DRAW_EFFECTIVE_SEED_LENGTH, 64);
    assert.equal(MIN_CLUB_DRAW_SERVER_NONCE_LENGTH, 16);

    const vectors = [
      "",
      "abc",
      "abcdbcdecdefdefgefghfghighijhijkijkljklmklmnlmnomnopnopq",
      "Sorteio Oficial — Série A & B ⚽🏆",
      "a".repeat(130),
    ];

    for (const input of vectors) {
      const expected = createHash("sha256").update(input, "utf8").digest("hex");
      assert.equal(sha256Hex(input), expected);
    }
  });

  it("FED-MEM-05: deriveClubDrawEffectiveSeed valida limites de serverNonce/adminTag e gera SHA-256 determinístico de 64 chars", () => {
    const nonce = "a1b2c3d4e5f60718293a4b5c6d7e8f90";
    const seedWithTag = deriveClubDrawEffectiveSeed({
      serverNonce: nonce,
      adminTag: "Temporada 01",
    });
    const seedWithoutTag = deriveClubDrawEffectiveSeed({
      serverNonce: nonce,
      adminTag: null,
    });

    assert.equal(seedWithTag.length, 64);
    assert.match(seedWithTag, /^[0-9a-f]{64}$/);
    assert.notEqual(seedWithTag, seedWithoutTag);
    assert.equal(
      seedWithTag,
      createHash("sha256")
        .update(`club-draw-v2|12:Temporada 01|32:${nonce}`, "utf8")
        .digest("hex"),
    );

    // Prefixo de comprimento elimina ambiguidade caso adminTag contenha '|'
    const tagWithPipeA = deriveClubDrawEffectiveSeed({
      serverNonce: "1111222233334444",
      adminTag: "A|B",
    });
    const tagWithPipeB = deriveClubDrawEffectiveSeed({
      serverNonce: "B|1111222233334444",
      adminTag: "A",
    });
    assert.notEqual(tagWithPipeA, tagWithPipeB);

    assert.throws(
      () => deriveClubDrawEffectiveSeed({ serverNonce: "short-15-chars!" }),
      RangeError,
    );
    assert.throws(
      () =>
        deriveClubDrawEffectiveSeed({
          serverNonce: "a".repeat(129),
        }),
      RangeError,
    );
    assert.throws(
      () =>
        deriveClubDrawEffectiveSeed({
          serverNonce: nonce,
          adminTag: "x".repeat(41),
        }),
      RangeError,
    );
  });

  it("FED-MEM-05 (A13-08): deriveNextClubDrawSeed nunca excede 40 caracteres mesmo na borda -99 -> -100", () => {
    assert.equal(deriveNextClubDrawSeed("CLUBS-2026-01", 1), "CLUBS-2026-02");
    assert.equal(deriveNextClubDrawSeed("CLUBS-2026-99", 2), "CLUBS-2026-100");

    const seed40Ending99 = `${"A".repeat(37)}-99`;
    assert.equal(seed40Ending99.length, 40);
    const next = deriveNextClubDrawSeed(seed40Ending99, 7);
    assert.ok(next.length <= MAX_CLUB_DRAW_SEED_LENGTH);
    assert.match(next, /^CLB-[A-Z0-9]{4}-07$/);
  });

  it("FED-MEM-05 / FED-INV-01 (A13-03): suporta random_all e top_down_divisions agrupando por divisionId (sem fundir mesmo divisionLevel) e excluindo reservados", () => {
    const twoLeaguesSameLevel = [
      {
        id: "club-east-1",
        name: "East One",
        abbreviation: "EA1",
        divisionId: "conf-east",
        divisionName: "Conferência Leste",
        divisionLevel: 1,
        managerId: null,
      },
      {
        id: "club-west-1",
        name: "West One",
        abbreviation: "WE1",
        divisionId: "conf-west",
        divisionName: "Conferência Oeste",
        divisionLevel: 1,
        managerId: null,
      },
    ];

    const topDown = runDeterministicClubDraw({
      clubs: twoLeaguesSameLevel,
      participants: [
        {
          memberId: "m-1",
          memberName: "Ana",
          memberUsername: "ana",
          checkedIn: true,
        },
        {
          memberId: "m-2",
          memberName: "Bruno",
          memberUsername: "bruno",
          checkedIn: true,
        },
      ],
      seed: "SAME-LEVEL-01",
      drawMode: "top_down_divisions",
    });

    assert.equal(topDown.pairs.length, 2);
    assert.equal(topDown.pairs[0]?.divisionId, "conf-east");
    assert.equal(topDown.pairs[0]?.potLabel, "Pote 1 • Conferência Leste");
    assert.equal(topDown.pairs[1]?.divisionId, "conf-west");
    assert.equal(topDown.pairs[1]?.potLabel, "Pote 1 • Conferência Oeste");

    const randomAll = runDeterministicClubDraw({
      clubs: sampleClubs,
      participants: sampleParticipants,
      seed: "RAND-01",
      drawMode: "random_all",
    });
    assert.equal(randomAll.drawMode, "random_all");
    assert.equal(randomAll.respectDivisions, false);
    assert.equal(randomAll.pairs.length, 3);
    assert.equal(
      randomAll.pairs.every((pair) => pair.potLabel === "Pote Único"),
      true,
    );
    // Ocupado e reservado por club_locked nunca entram no sorteio
    assert.equal(
      randomAll.pairs.some(
        (pair) =>
          pair.clubId === "club-a-occupied" ||
          pair.clubId === "club-a-reserved",
      ),
      false,
    );
  });

  it("FED-MEM-05 / FED-INV-01 (A13-03): division_pots respeita potes parciais, aloca Sem pote top-down, valida excesso/divisão inexistente e trata sobra de técnicos", () => {
    const potCheckOk = validateClubDrawPots({
      clubs: sampleClubs,
      participants: sampleParticipants,
      drawMode: "division_pots",
    });
    assert.equal(potCheckOk.valid, true);
    assert.equal(potCheckOk.unassignedPotParticipantsCount, 1);

    const drawForward = runDeterministicClubDraw({
      clubs: sampleClubs,
      participants: sampleParticipants,
      seed: "POTS-2026-01",
      drawMode: "division_pots",
    });
    const drawReversed = runDeterministicClubDraw({
      clubs: [...sampleClubs].reverse(),
      participants: [...sampleParticipants].reverse(),
      seed: "POTS-2026-01",
      drawMode: "division_pots",
    });

    assert.deepEqual(drawForward, drawReversed);
    assert.equal(drawForward.pairs.length, 3);
    // mem-1 foi fixado no pote div-a, mem-2 no pote div-b, e mem-3 (Sem pote) herda a vaga remanescente da Série A top-down
    const pairAna = drawForward.pairs.find((p) => p.memberId === "mem-1");
    const pairBruno = drawForward.pairs.find((p) => p.memberId === "mem-2");
    const pairCarlos = drawForward.pairs.find((p) => p.memberId === "mem-3");
    assert.equal(pairAna?.divisionId, "div-a");
    assert.equal(pairAna?.potLabel, "Pote 1 • Série A");
    assert.equal(pairBruno?.divisionId, "div-b");
    assert.equal(pairBruno?.potLabel, "Pote 2 • Série B");
    assert.equal(pairCarlos?.divisionId, "div-a");
    assert.equal(pairCarlos?.potLabel, "Sem pote • Série A");
    assert.equal(drawForward.unassignedClubIds.length, 1);
    assert.deepEqual(drawForward.unassignedMemberIds, []);

    // Excesso de técnicos no pote da Série A (3 confirmados para apenas 2 vagas elegíveis) -> POT_OVERFLOW
    const overflowParticipants = [
      ...sampleParticipants,
      {
        memberId: "mem-5",
        memberName: "Edu",
        memberUsername: "edu",
        checkedIn: true,
        potDivisionId: "div-a",
      },
      {
        memberId: "mem-6",
        memberName: "Fabi",
        memberUsername: "fabi",
        checkedIn: true,
        potDivisionId: "div-a",
      },
    ];
    const overflowCheck = validateClubDrawPots({
      clubs: sampleClubs,
      participants: overflowParticipants,
      drawMode: "division_pots",
    });
    assert.equal(overflowCheck.valid, false);
    assert.equal(overflowCheck.violations[0]?.code, "POT_OVERFLOW");
    assert.equal(overflowCheck.violations[0]?.divisionId, "div-a");
    assert.throws(
      () =>
        runDeterministicClubDraw({
          clubs: sampleClubs,
          participants: overflowParticipants,
          seed: "POTS-OVERFLOW",
          drawMode: "division_pots",
        }),
      RangeError,
    );

    // Divisão inexistente no pote -> POT_DIVISION_NOT_FOUND
    const missingDivCheck = validateClubDrawPots({
      clubs: sampleClubs,
      participants: [
        {
          memberId: "mem-x",
          memberName: "X",
          memberUsername: "x",
          checkedIn: true,
          potDivisionId: "div-inexistente",
        },
      ],
      drawMode: "division_pots",
    });
    assert.equal(missingDivCheck.valid, false);
    assert.equal(missingDivCheck.violations[0]?.code, "POT_DIVISION_NOT_FOUND");

    // Divisão existente porém com 0 clubes vagos (todos ocupados/reservados) aparece em potSummaries e dispara POT_OVERFLOW
    const fullDivisionClubs = [
      ...sampleClubs,
      {
        id: "club-c-occupied",
        name: "Inter",
        abbreviation: "INT",
        divisionId: "div-c",
        divisionName: "Série C",
        divisionLevel: 3,
        managerId: "mem-other",
      },
    ];
    const fullDivCheck = validateClubDrawPots({
      clubs: fullDivisionClubs,
      participants: [
        {
          memberId: "mem-c",
          memberName: "Caio",
          memberUsername: "caio",
          checkedIn: true,
          potDivisionId: "div-c",
        },
      ],
      drawMode: "division_pots",
    });
    assert.equal(fullDivCheck.valid, false);
    assert.equal(fullDivCheck.violations[0]?.code, "POT_OVERFLOW");
    assert.equal(fullDivCheck.violations[0]?.divisionId, "div-c");
    const divCSummary = fullDivCheck.potSummaries.find(
      (s) => s.divisionId === "div-c",
    );
    assert.ok(divCSummary);
    assert.equal(divCSummary.vacantClubsCount, 0);
    assert.equal(divCSummary.assignedParticipantsCount, 1);

    // Excesso de participantes Sem pote (5 confirmados para 4 vagas elegíveis) -> 1 em unassignedMemberIds
    const surplusDraw = runDeterministicClubDraw({
      clubs: sampleClubs,
      participants: [
        ...sampleParticipants,
        {
          memberId: "mem-5",
          memberName: "Edu",
          memberUsername: "edu",
          checkedIn: true,
          potDivisionId: null,
        },
        {
          memberId: "mem-6",
          memberName: "Fabi",
          memberUsername: "fabi",
          checkedIn: true,
          potDivisionId: null,
        },
      ],
      seed: "POTS-SURPLUS",
      drawMode: "division_pots",
    });
    assert.equal(surplusDraw.pairs.length, 4);
    assert.equal(surplusDraw.unassignedClubIds.length, 0);
    assert.equal(surplusDraw.unassignedMemberIds.length, 1);
    assert.equal(surplusDraw.isCompleteForParticipants, false);
  });

  it("FED-MEM-05 (A13-10): verifyClubDrawFingerprint valida fingerprint e derivação SHA-256 pós-lock e rejeita adulterações", () => {
    const serverNonce = "9f8e7d6c5b4a39281726354453627180";
    const adminTag = "Rodada 1 Oficial";
    const effectiveSeed = deriveClubDrawEffectiveSeed({
      serverNonce,
      adminTag,
    });

    const result = runDeterministicClubDraw({
      clubs: sampleClubs,
      participants: sampleParticipants,
      seed: effectiveSeed,
      drawMode: "division_pots",
    });
    assert.match(result.fingerprint, CLUB_DRAW_FINGERPRINT_PATTERN);

    // Fingerprint de division_pots não colide com top_down_divisions nos mesmos pares
    const topDownFp = computeClubDrawFingerprint({
      seed: effectiveSeed,
      drawMode: "top_down_divisions",
      pairs: result.pairs,
    });
    assert.notEqual(result.fingerprint, topDownFp);

    // Verificação completa pós-lock com serverNonce + adminTag
    const okWithNonce = verifyClubDrawFingerprint({
      seed: effectiveSeed,
      fingerprint: result.fingerprint.toLowerCase(),
      drawMode: "division_pots",
      pairs: result.pairs,
      serverNonce,
      adminTag,
    });
    assert.equal(okWithNonce.valid, true);
    assert.equal(okWithNonce.seedVerified, true);
    assert.equal(okWithNonce.fingerprintMatches, true);
    assert.equal(okWithNonce.reason, "OK");

    // Verificação sem serverNonce (sessões v1)
    const okLegacy = verifyClubDrawFingerprint({
      seed: effectiveSeed,
      fingerprint: result.fingerprint,
      drawMode: "division_pots",
      pairs: result.pairs,
    });
    assert.equal(okLegacy.valid, true);
    assert.equal(okLegacy.seedVerified, null);

    // Adulteração de tag -> SEED_MISMATCH
    const badTag = verifyClubDrawFingerprint({
      seed: effectiveSeed,
      fingerprint: result.fingerprint,
      drawMode: "division_pots",
      pairs: result.pairs,
      serverNonce,
      adminTag: "Tag Adulterada",
    });
    assert.equal(badTag.valid, false);
    assert.equal(badTag.seedVerified, false);
    assert.equal(badTag.reason, "SEED_MISMATCH");

    // Adulteração de par -> FINGERPRINT_MISMATCH
    const tamperedPairs = result.pairs.map((pair, idx) =>
      idx === 0 ? { ...pair, clubId: "club-adulterado" } : pair,
    );
    const badPair = verifyClubDrawFingerprint({
      seed: effectiveSeed,
      fingerprint: result.fingerprint,
      drawMode: "division_pots",
      pairs: tamperedPairs,
      serverNonce,
      adminTag,
    });
    assert.equal(badPair.valid, false);
    assert.equal(badPair.fingerprintMatches, false);
    assert.equal(badPair.reason, "FINGERPRINT_MISMATCH");

    // Bordas: seed vazia, fingerprint vazio, pairs vazio, serverNonce inválido
    assert.equal(
      verifyClubDrawFingerprint({
        seed: "   ",
        fingerprint: result.fingerprint,
        pairs: result.pairs,
      }).reason,
      "EMPTY_SEED",
    );
    assert.equal(
      verifyClubDrawFingerprint({
        seed: effectiveSeed,
        fingerprint: "   ",
        pairs: result.pairs,
      }).reason,
      "EMPTY_FINGERPRINT",
    );
    assert.equal(
      verifyClubDrawFingerprint({
        seed: effectiveSeed,
        fingerprint: result.fingerprint,
        pairs: [],
      }).reason,
      "EMPTY_PAIRS",
    );
    assert.equal(
      verifyClubDrawFingerprint({
        seed: effectiveSeed,
        fingerprint: result.fingerprint,
        pairs: result.pairs,
        serverNonce: "too-short",
      }).reason,
      "INVALID_SERVER_NONCE",
    );
    assert.equal(
      verifyClubDrawFingerprint({
        seed: effectiveSeed,
        fingerprint: result.fingerprint,
        pairs: result.pairs,
        serverNonce,
        adminTag: "x".repeat(41),
      }).reason,
      "INVALID_ADMIN_TAG",
    );
  });
});

describe("@repo/contracts — Match Reporting Summary & Catálogo Público (MAT-RPT-01, A02-10)", () => {
  it("MAT-RPT-01 (Adendo A02/A18): extractMatchReportingPublicSummary extrai e normaliza defaults e travas de operationsConfig", () => {
    const defaults = extractMatchReportingPublicSummary(undefined);
    assert.deepEqual(defaults, {
      resultDetailLevel: "full_with_cards",
      requireScoreScreenshot: true,
      playerRatingsMode: "off",
      technicalStatsEnabled: false,
      registerMode: "any",
      approvalMode: "auto_timed",
      autoApprovalHours: 24,
      autoConfirmMatchingScore: true,
      expireAction: "notify_admin",
      postRoundGraceHours: 6,
    });

    const fullWithRatings = extractMatchReportingPublicSummary({
      resultDetailLevel: "full_with_cards",
      requireScoreScreenshot: false,
      playerRatingsMode: "required",
      technicalStatsEnabled: true,
      registerMode: "winner",
      approvalMode: "auto_timed",
      autoApprovalHours: 12,
      autoConfirmMatchingScore: true,
      expireAction: "auto_wo",
      postRoundGraceHours: 4,
    });
    assert.equal(fullWithRatings.playerRatingsMode, "required");
    assert.equal(fullWithRatings.technicalStatsEnabled, true);
    assert.equal(fullWithRatings.requireScoreScreenshot, false);
    assert.equal(fullWithRatings.autoConfirmMatchingScore, true);

    // Fora de full_with_cards, playerRatingsMode é sempre 'off'; sob manual/admin, autoConfirmMatchingScore/requireScoreScreenshot=false e auto_wo normaliza para notify_admin; horas fora dos limites caem no default
    const scoreOnlyManual = extractMatchReportingPublicSummary({
      resultDetailLevel: "score_only",
      playerRatingsMode: "required",
      requireScoreScreenshot: true,
      approvalMode: "manual",
      autoConfirmMatchingScore: true,
      registerMode: "admin",
      expireAction: "auto_wo",
      autoApprovalHours: 0,
      postRoundGraceHours: 99,
    });
    assert.equal(scoreOnlyManual.resultDetailLevel, "score_only");
    assert.equal(scoreOnlyManual.playerRatingsMode, "off");
    assert.equal(scoreOnlyManual.requireScoreScreenshot, false);
    assert.equal(scoreOnlyManual.autoConfirmMatchingScore, false);
    assert.equal(scoreOnlyManual.expireAction, "notify_admin");
    assert.equal(scoreOnlyManual.autoApprovalHours, 24);
    assert.equal(scoreOnlyManual.postRoundGraceHours, 6);
    // registerMode=admin também normaliza mark_not_played para notify_admin (MAT-WO-01)
    const adminMarkNotPlayed = extractMatchReportingPublicSummary({
      registerMode: "admin",
      expireAction: "mark_not_played",
      autoApprovalHours: 168,
      postRoundGraceHours: -0,
    });
    assert.equal(adminMarkNotPlayed.expireAction, "notify_admin");
    assert.equal(adminMarkNotPlayed.autoApprovalHours, 168);
    assert.equal(Object.is(adminMarkNotPlayed.postRoundGraceHours, 0), true);
  });

  it("A02-10: normalizeCatalogSearchText remove acentos e normaliza caixa/espaços; constantes de catálogo têm limites canônicos", () => {
    assert.equal(normalizeCatalogSearchText("  Federação Brasileira  "), "federacao brasileira");
    assert.equal(normalizeCatalogSearchText("Série Á / Taça"), "serie a / taca");
    assert.equal(DEFAULT_PUBLIC_FEDERATIONS_PAGE_SIZE, 6);
    assert.equal(MAX_PUBLIC_FEDERATIONS_PAGE_SIZE, 24);
    assert.deepEqual(FEDERATION_CATALOG_STATUS_FILTERS, [
      "all",
      "open",
      "request",
      "full",
      "closed",
    ]);
    assert.deepEqual(FEDERATION_CATALOG_SORT_OPTIONS, [
      "featured",
      "most_slots",
      "most_participants",
      "oldest",
      "name_asc",
    ]);
  });

  it("MAT-DIS-01 / MAT-WO-01 / MAT-AUT-01 / TRN-EVO-01 / MKT-TRF-01 / MKT-TRF-02 / MKT-LOA-01 / FIN-LED-03 / FIN-ESC-01 (A18-01, A19-01): extractSeasonOperationsPublicSummary projeta regras reais, defaults fail-closed e fronteiras", () => {
    const defaults = extractSeasonOperationsPublicSummary(null, null);
    assert.deepEqual(defaults, {
      matchReporting: {
        resultDetailLevel: "full_with_cards",
        requireScoreScreenshot: true,
        playerRatingsMode: "off",
        technicalStatsEnabled: false,
        registerMode: "any",
        approvalMode: "auto_timed",
        autoApprovalHours: 24,
        autoConfirmMatchingScore: true,
        expireAction: "notify_admin",
        postRoundGraceHours: 6,
      },
      conflictResolver: "admin",
      woDefaultWinnerGoals: 3,
      woFineEnabled: false,
      woFineAmount: 0,
      yellowCardSuspensionEnabled: true,
      yellowCardsThreshold: 3,
      redCardSuspensionEnabled: true,
      redCardSuspensionMatches: 1,
      cardCountScope: "per_competition",
      trainingEnabled: true,
      trainingAllowStats: true,
      trainingAllowSpecialSkills: true,
      trainingAllowPositions: true,
      trainingDurationMultiplier: "1",
      trainingClubSlotLimit: 6,
      maxAttributeCap: 99,
      windowRegime: "fixed_windows",
      directProposalsEnabled: true,
      allowPlayerSwaps: true,
      loansEnabled: true,
      auctionOpenerRole: "members_with_approval",
      auctionHiddenReserveEnabled: false,
      reserveBalanceOnBid: true,
      economyEnabled: true,
    });

    // MKT-LOA-01 / MKT-TRF-01: directProposalsEnabled=false força loansEnabled=false e allowPlayerSwaps=false mesmo se vierem true
    const proposalsDisabled = extractSeasonOperationsPublicSummary(
      {
        directProposalsEnabled: false,
        loansEnabled: true,
        allowPlayerSwaps: true,
        woFineEnabled: true,
        woFineAmount: 0, // FIN-LED-03 / MAT-WO-01: valor 0 desarma woFineEnabled
      },
      { economyEnabled: true },
    );
    assert.equal(proposalsDisabled.directProposalsEnabled, false);
    assert.equal(proposalsDisabled.loansEnabled, false);
    assert.equal(proposalsDisabled.allowPlayerSwaps, false);
    assert.equal(proposalsDisabled.woFineEnabled, false);
    assert.equal(proposalsDisabled.woFineAmount, 0);

    // Fallback legado A15-17 via economyModel ("Sem Economia") quando financesConfig.economyEnabled está ausente
    const legacyNoEconomy = extractSeasonOperationsPublicSummary(
      { woFineEnabled: true, woFineAmount: 500_000 },
      {},
      { economyModel: "Sem Economia (Apenas Esportivo)" },
    );
    assert.equal(legacyNoEconomy.economyEnabled, false);
    assert.equal(legacyNoEconomy.woFineEnabled, false);
    assert.equal(legacyNoEconomy.woFineAmount, 0);
    assert.equal(legacyNoEconomy.reserveBalanceOnBid, false);

    // Fronteiras exatas (min, max) válidas
    const exactMin = extractSeasonOperationsPublicSummary({
      woDefaultWinnerGoals: 1,
      woFineEnabled: true,
      woFineAmount: 1,
      yellowCardsThreshold: 2,
      redCardSuspensionMatches: 1,
      trainingClubSlotLimit: 1,
      maxAttributeCap: 85,
      autoApprovalHours: 1,
      postRoundGraceHours: 0,
      conflictResolver: "admin_or_commissioner",
      cardCountScope: "federation_wide",
      trainingDurationMultiplier: "0.5",
      windowRegime: "always_open",
      auctionOpenerRole: "members_without_approval",
    });
    assert.equal(exactMin.woDefaultWinnerGoals, 1);
    assert.equal(exactMin.woFineEnabled, true);
    assert.equal(exactMin.woFineAmount, 1);
    assert.equal(exactMin.yellowCardsThreshold, 2);
    assert.equal(exactMin.redCardSuspensionMatches, 1);
    assert.equal(exactMin.trainingClubSlotLimit, 1);
    assert.equal(exactMin.maxAttributeCap, 85);
    assert.equal(exactMin.matchReporting.autoApprovalHours, 1);
    assert.equal(exactMin.matchReporting.postRoundGraceHours, 0);
    assert.equal(exactMin.conflictResolver, "admin_or_commissioner");
    assert.equal(exactMin.cardCountScope, "federation_wide");
    assert.equal(exactMin.trainingDurationMultiplier, "0.5");
    assert.equal(exactMin.windowRegime, "always_open");
    assert.equal(exactMin.auctionOpenerRole, "members_without_approval");

    const exactMax = extractSeasonOperationsPublicSummary({
      woDefaultWinnerGoals: 10,
      woFineEnabled: true,
      woFineAmount: MAX_MONETARY_ENTRY_AMOUNT_NUMBER,
      yellowCardsThreshold: 10,
      redCardSuspensionMatches: 10,
      trainingClubSlotLimit: 6,
      maxAttributeCap: 99,
      autoApprovalHours: 168,
      postRoundGraceHours: 24,
    });
    assert.equal(exactMax.woDefaultWinnerGoals, 10);
    assert.equal(exactMax.woFineEnabled, true);
    assert.equal(exactMax.woFineAmount, MAX_MONETARY_ENTRY_AMOUNT_NUMBER);
    assert.equal(exactMax.yellowCardsThreshold, 10);
    assert.equal(exactMax.redCardSuspensionMatches, 10);
    assert.equal(exactMax.trainingClubSlotLimit, 6);
    assert.equal(exactMax.maxAttributeCap, 99);
    assert.equal(exactMax.matchReporting.autoApprovalHours, 168);
    assert.equal(exactMax.matchReporting.postRoundGraceHours, 24);

    // Fronteiras inválidas (min-1, max+1, float, NaN, enums legados/inválidos) caem nos defaults seguros
    const outOfBounds = extractSeasonOperationsPublicSummary({
      woDefaultWinnerGoals: 11,
      woFineEnabled: true,
      woFineAmount: MAX_MONETARY_ENTRY_AMOUNT_NUMBER + 1,
      yellowCardsThreshold: 1,
      redCardSuspensionMatches: 1.5,
      trainingClubSlotLimit: 0,
      maxAttributeCap: 100,
      autoApprovalHours: 169,
      postRoundGraceHours: -1,
      conflictResolver: "admin_or_moderator",
      cardCountScope: "legacy_scope",
      trainingDurationMultiplier: "3",
      windowRegime: "invalid_regime",
      auctionOpenerRole: "super_admin",
    });
    assert.equal(outOfBounds.woDefaultWinnerGoals, 3);
    assert.equal(outOfBounds.woFineEnabled, false);
    assert.equal(outOfBounds.woFineAmount, 0);
    assert.equal(outOfBounds.yellowCardsThreshold, 3);
    assert.equal(outOfBounds.redCardSuspensionMatches, 1);
    assert.equal(outOfBounds.trainingClubSlotLimit, 6);
    assert.equal(outOfBounds.maxAttributeCap, 99);
    assert.equal(outOfBounds.matchReporting.autoApprovalHours, 24);
    assert.equal(outOfBounds.matchReporting.postRoundGraceHours, 6);
    assert.equal(outOfBounds.conflictResolver, "admin");
    assert.equal(outOfBounds.cardCountScope, "per_competition");
    assert.equal(outOfBounds.trainingDurationMultiplier, "1");
    assert.equal(outOfBounds.windowRegime, "fixed_windows");
    assert.equal(outOfBounds.auctionOpenerRole, "members_with_approval");

    const restricted = extractSeasonOperationsPublicSummary(
      {
        resultDetailLevel: "score_only",
        conflictResolver: "admin",
        woDefaultWinnerGoals: 5,
        woFineEnabled: true,
        woFineAmount: 1_500_000,
        yellowCardSuspensionEnabled: true,
        redCardSuspensionEnabled: true,
        trainingEnabled: false,
        trainingAllowStats: true,
        trainingClubSlotLimit: 99,
        maxAttributeCap: 70,
        windowRegime: "closed",
        directProposalsEnabled: false,
        allowPlayerSwaps: true,
        loansEnabled: true,
        auctionOpenerRole: "admin_only",
        auctionHiddenReserveEnabled: true,
      },
      {
        economyEnabled: false,
        reserveBalanceOnBid: true,
      },
    );

    assert.equal(restricted.conflictResolver, "admin");
    assert.equal(restricted.woDefaultWinnerGoals, 5);
    assert.equal(restricted.economyEnabled, false);
    assert.equal(restricted.woFineEnabled, false);
    assert.equal(restricted.woFineAmount, 0);
    assert.equal(restricted.reserveBalanceOnBid, false);
    assert.equal(restricted.yellowCardSuspensionEnabled, false);
    assert.equal(restricted.redCardSuspensionEnabled, false);
    assert.equal(restricted.trainingEnabled, false);
    assert.equal(restricted.trainingAllowStats, false);
    assert.equal(restricted.trainingAllowSpecialSkills, false);
    assert.equal(restricted.trainingAllowPositions, false);
    assert.equal(restricted.trainingClubSlotLimit, 6);
    assert.equal(restricted.maxAttributeCap, 99);
    assert.equal(restricted.windowRegime, "closed");
    assert.equal(restricted.directProposalsEnabled, false);
    assert.equal(restricted.allowPlayerSwaps, false);
    assert.equal(restricted.loansEnabled, false);
    assert.equal(restricted.auctionOpenerRole, "admin_only");
    assert.equal(restricted.auctionHiddenReserveEnabled, true);
  });
});

describe("@repo/contracts — evaluateCupMissingOrigins & Total de Ciclos (CMP-QLF-02, CMP-CAL-02)", () => {
  it("CMP-CAL-02: calcula totalCycles para ligas e copas e identifica competições de ciclo único (totalCycles === 1)", () => {
    // Supercopa de 2 clubes em Final Única = 1 ciclo
    const supercupSingle = calculateCupTotalCycles({
      cupFormat: "knockout",
      totalSlots: 2,
      knockoutLegs: "two_legs",
      finalLegs: "single_leg",
    });
    assert.equal(supercupSingle, 1);
    assert.equal(isSingleCycleCompetition(supercupSingle), true);

    // Supercopa de 2 clubes em Final Ida e Volta = 2 ciclos
    const supercupTwoLegs = calculateCupTotalCycles({
      cupFormat: "knockout",
      totalSlots: 2,
      knockoutLegs: "single_leg",
      finalLegs: "two_legs",
    });
    assert.equal(supercupTwoLegs, 2);
    assert.equal(isSingleCycleCompetition(supercupTwoLegs), false);

    // Copa 4 clubes (semifinais ida/volta + final única) = 3 ciclos
    assert.equal(
      calculateCupTotalCycles({
        cupFormat: "knockout",
        totalSlots: 4,
        knockoutLegs: "two_legs",
        finalLegs: "single_leg",
      }),
      3,
    );

    // Copa groups_knockout 8 clubes (2 grupos turno único = 3 rodadas + 4 classificados semi única + final única = 2) = 5 ciclos
    assert.equal(
      calculateCupTotalCycles({
        cupFormat: "groups_knockout",
        totalSlots: 8,
        groupsCount: 2,
        advancePerGroup: 2,
        groupStageMatchFormat: "single",
        knockoutLegs: "single_leg",
        finalLegs: "single_leg",
      }),
      5,
    );

    // Liga 2 clubes turno único pontos corridos = 1 ciclo
    const miniLeagueSingle = calculateLeagueTotalCycles({
      clubsCount: 2,
      format: "single",
      leagueFormat: "points",
    });
    assert.equal(miniLeagueSingle, 1);
    assert.equal(isSingleCycleCompetition(miniLeagueSingle), true);

    // Liga 2 clubes turno e returno = 2 ciclos
    const miniLeagueRoundTrip = calculateLeagueTotalCycles({
      clubsCount: 2,
      format: "round_trip",
      leagueFormat: "points",
    });
    assert.equal(miniLeagueRoundTrip, 2);
    assert.equal(isSingleCycleCompetition(miniLeagueRoundTrip), false);

    // Liga 4 clubes turno único + Mata-Mata Final Top 4 (semi ida/volta + final única) = 3 + 2 + 1 = 6
    assert.equal(
      calculateLeagueTotalCycles({
        clubsCount: 4,
        format: "single",
        leagueFormat: "points_knockout",
        knockoutQualifiers: 4,
        knockoutLegs: "two_legs",
        knockoutFinalLegs: "single_leg",
      }),
      6,
    );

    // Entradas inválidas ou Stage 1 inválida não devem produzir falso ciclo único (1) nem NaN
    assert.equal(
      calculateLeagueTotalCycles({
        clubsCount: 1,
        format: "single",
        leagueFormat: "points_knockout",
        knockoutQualifiers: 2,
      }),
      0,
    );
    assert.equal(
      calculateLeagueTotalCycles({
        clubsCount: 4,
        format: "single",
        leagueFormat: "points_knockout",
        knockoutQualifiers: Number.NaN,
      }),
      6,
    );
    assert.equal(
      calculateCupTotalCycles({
        cupFormat: "groups_knockout",
        totalSlots: 4,
        groupsCount: 1, // inválido -> stage1Rounds = 0
        advancePerGroup: 2,
        byeSlots: 2,
        finalLegs: "single_leg",
      }),
      0,
    );
  });

  it("CMP-QLF-02 [regressão 7C-2]: não atravessa copa efetivamente pulada (SKIP) no fechamento transitivo after_competition e honra argumento cup mesmo fora/divergente de cups", () => {
    const leagues = [
      {
        id: "league-a",
        name: "Série A",
        divisionLevel: 1,
        scheduleConfig: { startTrigger: "manual" as const },
      },
    ];

    // Cenário DAG: cup-0 (SKIP) <- cup-1 (after_competition [league-a, cup-0], SKIP) <- cup-2 (after_competition [cup-1], MANUAL) <- cup-3 (after_competition [cup-2], league_positions(league-a))
    const cup0 = {
      id: "cup-0",
      name: "Copa 0",
      scheduleConfig: { startTrigger: "manual" as const },
      missingOriginContingency: "SKIP" as const,
      qualificationRules: [
        { sourceType: "league_positions" as const, sourceCompetitionId: "league-a" },
      ],
    };
    const cup1 = {
      id: "cup-1",
      name: "Copa 1",
      scheduleConfig: {
        startTrigger: "after_competition" as const,
        startReferenceCompetitionIds: ["league-a", "cup-0"],
      },
      missingOriginContingency: "SKIP" as const,
      qualificationRules: [
        { sourceType: "cup_champion" as const, sourceCompetitionId: "cup-0" },
      ],
    };
    const cup2 = {
      id: "cup-2",
      name: "Copa 2",
      scheduleConfig: {
        startTrigger: "after_competition" as const,
        startReferenceCompetitionIds: ["cup-1"],
      },
      missingOriginContingency: "MANUAL" as const,
      qualificationRules: [
        { sourceType: "all_federation" as const, sourceCompetitionId: null },
      ],
    };
    const cup3 = {
      id: "cup-3",
      name: "Copa 3",
      scheduleConfig: {
        startTrigger: "after_competition" as const,
        startReferenceCompetitionIds: ["cup-2"],
      },
      missingOriginContingency: null,
      qualificationRules: [
        { sourceType: "league_positions" as const, sourceCompetitionId: "league-a" },
      ],
    };

    const evalCup3 = evaluateCupMissingOrigins(cup3, leagues, [
      cup0,
      cup1,
      cup2,
      cup3,
    ]);
    assert.equal(evalCup3.hasPendingOrigins, true);
    assert.deepEqual(evalCup3.pendingOriginCompetitionIds, ["league-a"]);

    // Pureza: cup passada fora do array cups ou com schedule editado diferente do item em cups usa o próprio argumento cup
    const detachedCup = {
      id: "cup-detached",
      name: "Copa Isolada",
      scheduleConfig: {
        startTrigger: "after_competition" as const,
        startReferenceCompetitionIds: ["league-a"],
      },
      missingOriginContingency: null,
      qualificationRules: [
        { sourceType: "league_positions" as const, sourceCompetitionId: "league-a" },
      ],
    };
    assert.equal(
      evaluateCupMissingOrigins(detachedCup, leagues, []).hasPendingOrigins,
      false,
    );

    const editedCopy = {
      ...cup0,
      scheduleConfig: {
        startTrigger: "after_competition" as const,
        startReferenceCompetitionIds: ["league-a"],
      },
      missingOriginContingency: null,
    };
    assert.equal(
      evaluateCupMissingOrigins(editedCopy, leagues, [cup0]).hasPendingOrigins,
      false,
    );
  });

  it("CMP-QLF-02: evaluateCupMissingOrigins cobre league_positions, cup_champion, fechamento transitivo after_competition, gatilhos manual/date/after_round e cascata SKIP", () => {
    const leagues = [
      {
        id: "league-a",
        name: "Série A",
        divisionLevel: 1,
        scheduleConfig: { startTrigger: "manual" as const },
      },
      {
        id: "league-b",
        name: "Série B",
        divisionLevel: 2,
        scheduleConfig: {
          startTrigger: "after_competition" as const,
          startReferenceCompetitionIds: ["league-a"],
        },
      },
    ];

    // Copa com league_all / all_federation não tem origens pendentes mesmo em início manual
    const copaAll = {
      id: "cup-all",
      name: "Copa Nacional",
      scheduleConfig: { startTrigger: "manual" as const },
      missingOriginContingency: null,
      qualificationRules: [
        { sourceType: "all_federation" as const, sourceCompetitionId: null },
      ],
    };
    const evalAll = evaluateCupMissingOrigins(copaAll, leagues, [copaAll]);
    assert.equal(evalAll.hasPendingOrigins, false);
    assert.equal(evalAll.effectiveSkippedInSeason1, false);
    assert.deepEqual(evalAll.requiredResultOriginIds, []);

    // Supercopa aguardando apenas league-b (que já aguarda league-a transitivamente) + cup-all
    const supercopaTransitive = {
      id: "cup-super",
      name: "Supercopa",
      scheduleConfig: {
        startTrigger: "after_competition" as const,
        startReferenceCompetitionIds: ["league-b", "cup-all"],
      },
      missingOriginContingency: null,
      qualificationRules: [
        { sourceType: "league_positions" as const, sourceCompetitionId: "league-a" },
        { sourceType: "cup_champion" as const, sourceCompetitionId: "cup-all" },
      ],
    };
    const evalTransitive = evaluateCupMissingOrigins(
      supercopaTransitive,
      leagues,
      [copaAll, supercopaTransitive],
    );
    assert.equal(evalTransitive.hasPendingOrigins, false);
    assert.deepEqual(evalTransitive.requiredResultOriginIds, [
      "league-a",
      "cup-all",
    ]);

    // Gatilhos manual, date e after_round deixam league_positions pendente
    for (const scheduleConfig of [
      { startTrigger: "manual" as const },
      { startTrigger: "date" as const },
      {
        startTrigger: "after_round" as const,
        startReferenceCompetitionId: "league-a",
      },
    ]) {
      const pendingCup = {
        id: "cup-pending",
        name: "Copa Pendente",
        scheduleConfig,
        missingOriginContingency: null,
        qualificationRules: [
          {
            sourceType: "league_positions" as const,
            sourceCompetitionId: "league-a",
          },
        ],
      };
      const result = evaluateCupMissingOrigins(pendingCup, leagues, [pendingCup]);
      assert.equal(result.hasPendingOrigins, true);
      assert.deepEqual(result.pendingOriginCompetitionIds, ["league-a"]);
      assert.equal(result.effectiveSkippedInSeason1, false);
    }

    // Propagação de SKIP via cup_champion e via startTrigger (after_round / after_competition)
    const cupSkipped = {
      id: "cup-orig",
      name: "Copa Origem",
      startTrigger: "manual" as const,
      missingOriginContingency: "SKIP" as const,
      qualificationRules: [
        {
          sourceType: "league_positions" as const,
          sourceCompetitionId: "league-a",
        },
      ],
    };
    const cupDepByRule = {
      id: "cup-dep-rule",
      name: "Supercopa Dep",
      startTrigger: "after_competition" as const,
      startReferenceCompetitionIds: ["league-a", "cup-orig"],
      missingOriginContingency: "SKIP" as const,
      qualificationRules: [
        {
          sourceType: "league_positions" as const,
          sourceCompetitionId: "league-a",
        },
        {
          sourceType: "cup_champion" as const,
          sourceCompetitionId: "cup-orig",
        },
      ],
    };
    const cupDepByTrigger = {
      id: "cup-dep-trigger",
      name: "Copa Dep Trigger",
      startTrigger: "after_round" as const,
      startReferenceCompetitionId: "cup-orig",
      missingOriginContingency: "MANUAL" as const,
      qualificationRules: [
        {
          sourceType: "league_all" as const,
          sourceCompetitionId: "league-a",
        },
      ],
    };

    const allCups = [cupSkipped, cupDepByRule, cupDepByTrigger];
    const evalOrig = evaluateCupMissingOrigins(cupSkipped, leagues, allCups);
    assert.equal(evalOrig.hasPendingOrigins, true);
    assert.equal(evalOrig.effectiveSkippedInSeason1, true);

    const evalDepRule = evaluateCupMissingOrigins(
      cupDepByRule,
      leagues,
      allCups,
    );
    assert.equal(evalDepRule.hasPendingOrigins, true);
    assert.deepEqual(evalDepRule.inheritedSkipFromCupIds, ["cup-orig"]);
    assert.equal(evalDepRule.effectiveSkippedInSeason1, true);

    const evalDepTrigger = evaluateCupMissingOrigins(
      cupDepByTrigger,
      leagues,
      allCups,
    );
    assert.equal(evalDepTrigger.hasPendingOrigins, true);
    assert.deepEqual(evalDepTrigger.inheritedSkipFromCupIds, ["cup-orig"]);
    assert.equal(evalDepTrigger.effectiveSkippedInSeason1, false);

    // Proteção contra loop (ciclo A <-> B não estoura pilha)
    const cycleA = {
      id: "cycle-a",
      name: "Ciclo A",
      startTrigger: "manual" as const,
      missingOriginContingency: "SKIP" as const,
      qualificationRules: [
        { sourceType: "cup_champion" as const, sourceCompetitionId: "cycle-b" },
      ],
    };
    const cycleB = {
      id: "cycle-b",
      name: "Ciclo B",
      startTrigger: "manual" as const,
      missingOriginContingency: "SKIP" as const,
      qualificationRules: [
        { sourceType: "cup_champion" as const, sourceCompetitionId: "cycle-a" },
      ],
    };
    const evalCycle = evaluateCupMissingOrigins(cycleA, leagues, [
      cycleA,
      cycleB,
    ]);
    assert.equal(evalCycle.hasPendingOrigins, true);
  });
});

describe("@repo/contracts — Contratos Canônicos da Fase 5 (M10 — Standings, Matches, Provas & Disciplina)", () => {
  it("CMP-FMT-01 / CMP-QLF-01 / GAM-TRF-01 / A17-12: espelha exatamente os conjuntos canônicos de copas, participantes e troféus", () => {
    assert.deepEqual(KNOCKOUT_ROUND_TYPES, [
      "preliminary",
      "regular",
      "third_place",
      "final",
    ]);
    assert.deepEqual(KNOCKOUT_TIE_STATUSES, [
      "tbd",
      "scheduled",
      "in_progress",
      "finished",
    ]);
    assert.deepEqual(KNOCKOUT_TIE_SLOTS, ["home", "away"]);
    assert.deepEqual(KNOCKOUT_DECIDED_BY_VALUES, [
      "regular",
      "extra_time",
      "penalties",
      "away_goals",
      "walkover",
      "admin_decision",
      "bye",
    ]);
    assert.deepEqual(COMPETITION_PARTICIPANT_ORIGIN_TYPES, [
      "division_member",
      "qualification_rule",
      "manual_invite",
      "contingency_manual",
      "contingency_random",
      "duplicate_fallback",
    ]);
    assert.deepEqual(TROPHY_CATEGORIES, [
      "champion",
      "runner_up",
      "top_scorer",
      "top_assister",
      "best_goalkeeper",
      "mvp",
      "highest_avg_rating",
      "fair_play",
      "mission",
      "custom",
    ]);
  });

  it("MAT-PRZ-01 / MAT-RPT-01 / MAT-EVT-01 / MAT-DIS-01 / MAT-AUT-01 / A09-06 / A18-12: espelha exatamente rodadas, partidas, 7 telas PES 6, conflitos, disciplina e limites", () => {
    assert.deepEqual(COMPETITION_ROUND_STATUSES, [
      "pending",
      "open",
      "grace",
      "extended",
      "closed",
    ]);
    assert.deepEqual(MATCH_STATUSES, [
      "scheduled",
      "pending_approval",
      "confirmed",
      "conflict",
    ]);
    assert.deepEqual(MATCH_OUTCOME_KINDS, [
      "normal",
      "extra_time",
      "penalties",
      "wo_home",
      "wo_away",
      "wo_double",
      "not_played",
    ]);
    assert.deepEqual(MATCH_REGISTRATION_METHODS, [
      "ai_image",
      "ai_text",
      "manual",
    ]);
    assert.deepEqual(MATCH_SCHEDULE_STATUSES, [
      "unscheduled",
      "proposed",
      "agreed",
    ]);
    assert.deepEqual(MATCH_REPORT_ROLES, ["primary", "counter", "complement"]);
    assert.deepEqual(MATCH_WALKOVER_SIDES, ["home", "away"]);
    assert.deepEqual(MATCH_ATTACHMENT_STATUSES, ["pending", "linked"]);
    assert.deepEqual(MATCH_PROOF_SCREEN_TYPES, [
      "match_details",
      "assists",
      "individual_ratings_home",
      "individual_ratings_away",
      "match_stats",
      "own_goal_events",
      "motm_highlight",
    ]);
    assert.deepEqual(MATCH_CLASSIFICATION_SOURCES, ["ai", "manual"]);
    assert.deepEqual(MATCH_PROOF_MIME_TYPES, [
      "image/webp",
      "image/jpeg",
      "image/png",
    ]);
    assert.deepEqual(MATCH_EVENT_TYPES, [
      "goal",
      "assist",
      "yellow",
      "second_yellow",
      "red",
      "own_goal",
    ]);
    assert.deepEqual(MATCH_GOAL_STYLES, ["normal", "penalty", "free_kick"]);
    assert.deepEqual(MATCH_CONFLICT_SCOPES, ["layer1", "layer2"]);
    assert.deepEqual(MATCH_CONFLICT_STATUSES, [
      "open",
      "resolved",
      "dismissed",
    ]);
    assert.deepEqual(MATCH_CONFLICT_VERDICTS, [
      "accept_home",
      "accept_away",
      "custom_score",
      "wo_home",
      "wo_away",
      "wo_double",
      "homologate_without_complement",
    ]);
    assert.deepEqual(MATCH_CONFLICT_EVIDENCE_TARGET_SIDES, [
      "home",
      "away",
      "both",
    ]);
    assert.deepEqual(MATCH_CONFLICT_EVIDENCE_REQUEST_STATUSES, [
      "pending",
      "fulfilled",
      "cancelled",
    ]);
    assert.deepEqual(PLAYER_SUSPENSION_REASONS, [
      "yellow_accumulation",
      "second_yellow",
      "direct_red",
      "admin_discipline",
    ]);
    assert.deepEqual(PLAYER_SUSPENSION_STATUSES, [
      "active",
      "served",
      "reset",
      "revoked",
    ]);
    assert.deepEqual(PLAYER_SUSPENSION_RESET_RULES, [
      "season_rollover",
      "admin_override",
    ]);

    assert.equal(MIN_MATCH_SCORE, 0);
    assert.equal(MAX_MATCH_SCORE, 30);
    assert.equal(MIN_MATCH_PENALTIES_SCORE, 0);
    assert.equal(MAX_MATCH_PENALTIES_SCORE, 50);
    assert.equal(MIN_MATCH_EVENT_MINUTE, 1);
    assert.equal(MAX_MATCH_EVENT_MINUTE, 120);
    assert.equal(MIN_PLAYER_MATCH_RATING, 1.0);
    assert.equal(MAX_PLAYER_MATCH_RATING, 10.0);
    assert.equal(USUAL_MIN_PLAYER_MATCH_RATING, 5.0);
    assert.equal(USUAL_MAX_PLAYER_MATCH_RATING, 9.0);
    assert.equal(MATCH_PROOF_MAX_BYTES, 10 * 1024 * 1024);
    assert.equal(MATCH_PROOF_ORPHAN_TTL_HOURS, 24);
    assert.equal(MIN_CONFLICT_JUSTIFICATION_LENGTH, 3);
    assert.equal(MAX_CONFLICT_JUSTIFICATION_LENGTH, 1000);
    assert.equal(MIN_CONFLICT_EVIDENCE_MESSAGE_LENGTH, 3);
    assert.equal(MAX_CONFLICT_EVIDENCE_MESSAGE_LENGTH, 1000);
    assert.equal(MIN_PLAYER_SUSPENSION_MATCHES, 1);
    assert.equal(MAX_PLAYER_SUSPENSION_MATCHES, 20);
    assert.equal(SECOND_YELLOW_SUSPENSION_MATCHES, 1);
    assert.equal(FAIR_PLAY_YELLOW_POINTS, 1);
    assert.equal(FAIR_PLAY_SECOND_YELLOW_POINTS, 3);
    assert.equal(FAIR_PLAY_RED_POINTS, 4);
  });

  it("FIN-PRZ-01 / MAT-DIS-01 / MAT-WO-01 / CMP-ZON-01 (8B): expõe helpers puros de standings, zonas sem playoffs, Fair Play FIFA e corte de Nota Média", () => {
    assert.deepEqual(STANDING_RANKING_SLUGS, [
      "scorers",
      "assists",
      "goalkeepers",
      "mvp",
      "discipline",
    ]);
    assert.deepEqual(TABLE_SCOPE_FILTERS, ["overall", "home", "away"]);
    assert.deepEqual(MVP_RANKING_MODES, ["motm", "rating"]);
    assert.deepEqual(DISCIPLINE_RANKING_MODES, ["players", "clubs"]);
    assert.deepEqual(COMPETITION_ZONE_KINDS, [
      "promotion",
      "knockout",
      "cup_bye",
      "cup_initial",
      "cup_advance",
      "relegation",
    ]);
    assert.deepEqual(NON_PLAYED_MATCH_OUTCOME_KINDS, [
      "wo_home",
      "wo_away",
      "wo_double",
      "not_played",
    ]);

    assert.equal(COMPETITION_ZONE_PRECEDENCE.promotion, 1);
    assert.equal(COMPETITION_ZONE_PRECEDENCE.knockout, 1);
    assert.equal(COMPETITION_ZONE_PRECEDENCE.cup_bye, 2);
    assert.equal(COMPETITION_ZONE_PRECEDENCE.cup_initial, 3);
    assert.equal(COMPETITION_ZONE_PRECEDENCE.relegation, 5);

    assert.deepEqual(resolveAvailableStandingRankings("score_only", "required"), {
      availableSlugs: ["goalkeepers"],
      mvpModes: [],
      hasCards: false,
      hasRatings: false,
    });
    assert.deepEqual(
      resolveAvailableStandingRankings("score_and_scorers", "optional"),
      {
        availableSlugs: ["scorers", "goalkeepers"],
        mvpModes: [],
        hasCards: false,
        hasRatings: false,
      },
    );
    assert.deepEqual(resolveAvailableStandingRankings("full_with_cards", "off"), {
      availableSlugs: ["scorers", "assists", "goalkeepers", "mvp", "discipline"],
      mvpModes: ["motm"],
      hasCards: true,
      hasRatings: false,
    });
    assert.deepEqual(
      resolveAvailableStandingRankings("full_with_cards", "optional"),
      {
        availableSlugs: [
          "scorers",
          "assists",
          "goalkeepers",
          "mvp",
          "discipline",
        ],
        mvpModes: ["motm", "rating"],
        hasCards: true,
        hasRatings: true,
      },
    );

    assert.equal(calculateHighestAvgRatingMinMatches(0), 1);
    assert.equal(calculateHighestAvgRatingMinMatches(1), 1);
    assert.equal(calculateHighestAvgRatingMinMatches(7), 4);
    assert.equal(calculateHighestAvgRatingMinMatches(30), 15);

    assert.equal(
      calculateFairPlayPoints({
        yellowCards: 2,
        secondYellowCards: 1,
        redCards: 1,
      }),
      9,
    );
    assert.equal(
      calculateFairPlayPoints({
        yellowCards: 0,
        secondYellowCards: 0,
        redCards: 0,
      }),
      0,
    );

    assert.equal(isPlayedMatchOutcome("normal"), true);
    assert.equal(isPlayedMatchOutcome("extra_time"), true);
    assert.equal(isPlayedMatchOutcome("penalties"), true);
    assert.equal(isPlayedMatchOutcome("wo_home"), false);
    assert.equal(isPlayedMatchOutcome("wo_away"), false);
    assert.equal(isPlayedMatchOutcome("wo_double"), false);
    assert.equal(isPlayedMatchOutcome("not_played"), false);
  });

  it("MAT-RPT-01 / MAT-PRZ-01 / MAT-DIS-01 / MAT-WO-01 (A18-01): extractFullMatchPolicy normaliza política completa e bloqueia combinações inválidas", () => {
    const policy = extractFullMatchPolicy(
      {
        registerMode: "admin",
        approvalMode: "manual",
        autoConfirmMatchingScore: true,
        requireScoreScreenshot: true,
        expireAction: "auto_wo",
        expireExtendHours: 48,
        earlyWarningEnabled: true,
        earlyWarningHours: 6,
        woDefaultWinnerGoals: 4,
        woFineEnabled: true,
        woFineAmount: 500_000,
        woSeasonLimitEnabled: true,
        woSeasonLimitCount: 5,
        resultDetailLevel: "score_and_scorers",
        playerRatingsMode: "required",
        cardCountScope: "federation_wide",
        yellowCardSuspensionEnabled: true,
        yellowCardResetMode: "each_knockout_phase",
        yellowCardResetRounds: 12,
        redCardSuspensionEnabled: true,
      },
      { economyEnabled: true },
    );

    assert.equal(policy.requireScoreScreenshot, false);
    assert.equal(policy.autoConfirmMatchingScore, false);
    assert.equal(policy.expireAction, "notify_admin");
    assert.equal(policy.expireExtendHours, 48);
    assert.equal(policy.earlyWarningHours, 6);
    assert.equal(policy.woDefaultWinnerGoals, 4);
    assert.equal(policy.woFineEnabled, true);
    assert.equal(policy.woFineAmount, 500_000);
    assert.equal(policy.woSeasonLimitEnabled, true);
    assert.equal(policy.woSeasonLimitCount, 5);
    assert.equal(policy.playerRatingsMode, "off");
    assert.equal(policy.yellowCardSuspensionEnabled, false);
    assert.equal(policy.redCardSuspensionEnabled, false);
    assert.equal(policy.yellowCardResetMode, "never");
    assert.equal(policy.yellowCardResetRounds, 12);
    assert.equal(policy.conflictResolver, "admin");
  });
});
