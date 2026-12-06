import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  areOverallRulesDisjoint,
  checkInitialDraftSetupFeasibility,
  createDraftFeasibilityEvaluator,
  type FeasibilityClubDemand,
  type FeasibilityOverallRule,
  type FeasibilityPlayerInput,
} from "./draft-feasibility-solver";

describe("draft-feasibility-solver — viabilidade conjunta Posição × Faixa de OVR", () => {
  it("detecta corretamente regras disjuntas vs sobrepostas", () => {
    assert.equal(
      areOverallRulesDisjoint([
        { id: "r1", range: { min: 90, max: 99 }, quantity: 2 },
        { id: "r2", range: { min: 80, max: 89 }, quantity: 3 },
      ]),
      true,
    );

    assert.equal(
      areOverallRulesDisjoint([
        { id: "r1", range: { min: 90, max: 99 }, quantity: 1 },
        { id: "r2", range: { min: 85, max: 95 }, quantity: 2 },
      ]),
      false,
    );
  });

  it("bloqueia escolha que deixa o clube precisando de GK 70–79 quando não existe GK 70–79 na pool", () => {
    const rules: FeasibilityOverallRule[] = [
      { id: "common", range: { min: 70, max: 79 }, quantity: 1 },
    ];
    const pool: FeasibilityPlayerInput[] = [
      { id: "gk-85", category: "GK", overall: 85 },
      { id: "gk-82", category: "GK", overall: 82 },
      { id: "cf-90", category: "FWD", overall: 90 },
      { id: "cf-75", category: "FWD", overall: 75 },
    ];
    const clubs: FeasibilityClubDemand[] = [
      {
        clubId: "club-a",
        remainingPositions: { GK: 1, DEF: 0, MID: 0, FWD: 1 },
        remainingOverallRules: { common: 1 },
        remainingSlots: 2,
      },
    ];

    const evaluator = createDraftFeasibilityEvaluator({
      availablePool: pool,
      clubs,
      overallRules: rules,
    });

    assert.equal(evaluator.isCurrentStateFeasible(), true);

    // Escolher CF 90 deixa 1 GK + 1 cota 70–79, impossível pois não há GK 70–79!
    const badPick = evaluator.checkHypotheticalPick("club-a", pool[2]!);
    assert.equal(badPick.clubFeasible, false);
    assert.equal(badPick.roomFeasible, false);
    assert.equal(badPick.clubBlockingCategory, "GK");
    assert.equal(badPick.clubBlockingRule?.id, "common");

    // Escolher CF 75 satisfaz 70–79 e deixa 1 GK livre (85 ou 82): válido!
    const goodPick = evaluator.checkHypotheticalPick("club-a", pool[3]!);
    assert.equal(goodPick.clubFeasible, true);
    assert.equal(goodPick.roomFeasible, true);
  });

  it("detecta deadlock GLOBAL da sala mesmo quando cada clube isoladamente parece viável", () => {
    // 3 clubes:
    // - Club A (da vez): tem 1 GK + 1 DEF faltando e precisa de 1 atleta 80–84.
    // - Club B: só tem 1 GK faltando e precisa de 1 atleta 80–84.
    // - Club C: só tem 1 DEF faltando e não precisa de 80–84.
    // Pool tem: 1 GK(82), 1 GK(90), 1 DEF(82), 1 DEF(91).
    // Se Club A pegar o DEF(91), Club A passa localmente (há 1 GK 82 na pool),
    // mas deixa Club A E Club B disputando o ÚNICO GK(82) restante -> deadlock global!
    const rules: FeasibilityOverallRule[] = [
      { id: "mid-band", range: { min: 80, max: 84 }, quantity: 1 },
    ];
    const pool: FeasibilityPlayerInput[] = [
      { id: "gk-82", category: "GK", overall: 82 },
      { id: "gk-90", category: "GK", overall: 90 },
      { id: "def-82", category: "DEF", overall: 82 },
      { id: "def-91", category: "DEF", overall: 91 },
    ];
    const clubs: FeasibilityClubDemand[] = [
      {
        clubId: "A",
        remainingPositions: { GK: 1, DEF: 1, MID: 0, FWD: 0 },
        remainingOverallRules: { "mid-band": 1 },
        remainingSlots: 2,
      },
      {
        clubId: "B",
        remainingPositions: { GK: 1, DEF: 0, MID: 0, FWD: 0 },
        remainingOverallRules: { "mid-band": 1 },
        remainingSlots: 1,
      },
      {
        clubId: "C",
        remainingPositions: { GK: 0, DEF: 1, MID: 0, FWD: 0 },
        remainingOverallRules: { "mid-band": 0 },
        remainingSlots: 1,
      },
    ];

    const evaluator = createDraftFeasibilityEvaluator({
      availablePool: pool,
      clubs,
      overallRules: rules,
    });
    assert.equal(evaluator.isCurrentStateFeasible(), true);

    // Club A escolhendo DEF(91) -> viável para A sozinho, mas inviável globalmente!
    const trapsRoom = evaluator.checkHypotheticalPick("A", pool[3]!);
    assert.equal(trapsRoom.clubFeasible, true);
    assert.equal(trapsRoom.roomFeasible, false);
    assert.equal(trapsRoom.roomBlockingCategory, "GK");
    assert.equal(trapsRoom.roomBlockingRule?.id, "mid-band");

    // Club A escolhendo DEF(82) -> cumpre 80–84 em DEF e preserva o único GK(82) para B!
    const keepsRoomFeasible = evaluator.checkHypotheticalPick("A", pool[2]!);
    assert.equal(keepsRoomFeasible.clubFeasible, true);
    assert.equal(keepsRoomFeasible.roomFeasible, true);
  });

  it("suporta faixas de Overall sobrepostas (um atleta satisfazendo duas regras ao mesmo tempo)", () => {
    const rules: FeasibilityOverallRule[] = [
      { id: "elite", range: { min: 90, max: 99 }, quantity: 1 },
      { id: "star", range: { min: 85, max: 99 }, quantity: 2 },
    ];
    const pool: FeasibilityPlayerInput[] = [
      { id: "gk-92", category: "GK", overall: 92 },
      { id: "def-86", category: "DEF", overall: 86 },
      { id: "def-78", category: "DEF", overall: 78 },
    ];
    const clubs: FeasibilityClubDemand[] = [
      {
        clubId: "club-1",
        remainingPositions: { GK: 1, DEF: 1, MID: 0, FWD: 0 },
        remainingOverallRules: { elite: 1, star: 2 },
        remainingSlots: 2,
      },
    ];

    const evaluator = createDraftFeasibilityEvaluator({
      availablePool: pool,
      clubs,
      overallRules: rules,
    });
    assert.equal(evaluator.isDisjointRules, false);
    assert.equal(evaluator.isCurrentStateFeasible(), true);

    // Escolher DEF(78) impede cumprir star(2) pois só sobra 1 vaga de GK
    const bad = evaluator.checkHypotheticalPick("club-1", pool[2]!);
    assert.equal(bad.clubFeasible, false);

    // Escolher DEF(86) deixa 1 GK(92) que cumpre simultaneamente elite(1) e star(2)
    const good = evaluator.checkHypotheticalPick("club-1", pool[1]!);
    assert.equal(good.clubFeasible, true);
    assert.equal(good.roomFeasible, true);
  });

  it("detecta setup inicial marginalmente suficiente mas conjuntamente impossível", () => {
    // 2 clubes, cada um precisa de 1 GK + 1 DEF e 2 jogadores de 70–79.
    // Pool tem 2 GK (85, 86) e 4 DEF (74, 75, 76, 77).
    // Marginalmente: 2/2 GK OK, 4/2 DEF OK, 4/4 na faixa 70–79 OK!
    // Conjuntamente: IMPOSSÍVEL, pois não há GK na faixa 70–79!
    const rules: FeasibilityOverallRule[] = [
      { id: "common", range: { min: 70, max: 79 }, quantity: 2 },
    ];
    const pool: FeasibilityPlayerInput[] = [
      { id: "gk-1", category: "GK", overall: 85 },
      { id: "gk-2", category: "GK", overall: 86 },
      { id: "def-1", category: "DEF", overall: 74 },
      { id: "def-2", category: "DEF", overall: 75 },
      { id: "def-3", category: "DEF", overall: 76 },
      { id: "def-4", category: "DEF", overall: 77 },
    ];
    const clubs: FeasibilityClubDemand[] = [
      {
        clubId: "c1",
        remainingPositions: { GK: 1, DEF: 1, MID: 0, FWD: 0 },
        remainingOverallRules: { common: 2 },
        remainingSlots: 2,
      },
      {
        clubId: "c2",
        remainingPositions: { GK: 1, DEF: 1, MID: 0, FWD: 0 },
        remainingOverallRules: { common: 2 },
        remainingSlots: 2,
      },
    ];

    const check = checkInitialDraftSetupFeasibility({
      availablePool: pool,
      clubs,
      overallRules: rules,
    });
    assert.equal(check.feasible, false);
    assert.equal(check.blockingRule?.id, "common");
  });

  it("calcula reserva mínima real de leilão considerando os menores lances iniciais por posição e faixa", () => {
    const rules: FeasibilityOverallRule[] = [
      { id: "great", range: { min: 85, max: 89 }, quantity: 1 },
    ];
    const pool: FeasibilityPlayerInput[] = [
      { id: "cf-95", category: "FWD", overall: 95, openingBid: 14_000_000 },
      { id: "gk-80", category: "GK", overall: 80, openingBid: 3_500_000 },
      { id: "mid-86", category: "MID", overall: 86, openingBid: 6_500_000 },
      { id: "mid-72", category: "MID", overall: 72, openingBid: 1_000_000 },
    ];
    const clubs: FeasibilityClubDemand[] = [
      {
        clubId: "mil",
        remainingPositions: { GK: 1, DEF: 0, MID: 1, FWD: 1 },
        remainingOverallRules: { great: 1 },
        remainingSlots: 3,
      },
    ];

    const evaluator = createDraftFeasibilityEvaluator({
      availablePool: pool,
      clubs,
      overallRules: rules,
    });

    // Após comprar CF(95), restam 1 GK (mín 3.5M) + 1 MID da faixa 85–89 (mín 6.5M) = 10M de reserva real!
    const reserve = evaluator.computeClubMinReserveAfterPick(
      "mil",
      pool[0]!,
      1_000_000,
    );
    assert.equal(reserve, 10_000_000);

    // Com caixa de 25M, teto máximo de lance no CF(95) é 15M (não 23M!)
    const overBid = evaluator.checkAuctionBudgetAfterWin({
      clubId: "mil",
      player: pool[0]!,
      bidAmount: 16_000_000,
      budgetsByClubId: new Map([["mil", 25_000_000]]),
      minReservePerSlot: 1_000_000,
      useOvrReferenceOpeningBid: true,
    });
    assert.equal(overBid.clubAffordable, false);
    assert.equal(overBid.maxAllowedBid, 15_000_000);

    const safeBid = evaluator.checkAuctionBudgetAfterWin({
      clubId: "mil",
      player: pool[0]!,
      bidAmount: 15_000_000,
      budgetsByClubId: new Map([["mil", 25_000_000]]),
      minReservePerSlot: 1_000_000,
      useOvrReferenceOpeningBid: true,
    });
    assert.equal(safeBid.clubAffordable, true);
    assert.equal(safeBid.roomAffordable, true);
  });

  it("invalida o cache de orçamento global quando o saldo de um clube rival muda na mesma instância do evaluator", () => {
    const pool: FeasibilityPlayerInput[] = [
      { id: "gk-90", category: "GK", overall: 90, openingBid: 10_000_000 },
      { id: "gk-80", category: "GK", overall: 80, openingBid: 3_500_000 },
      { id: "cb-75", category: "DEF", overall: 75, openingBid: 2_000_000 },
    ];
    const clubs: FeasibilityClubDemand[] = [
      {
        clubId: "mil",
        remainingPositions: { GK: 1, DEF: 0, MID: 0, FWD: 0 },
        remainingOverallRules: {},
        remainingSlots: 1,
      },
      {
        clubId: "rma",
        remainingPositions: { GK: 1, DEF: 0, MID: 0, FWD: 0 },
        remainingOverallRules: {},
        remainingSlots: 1,
      },
    ];

    const evaluator = createDraftFeasibilityEvaluator({
      availablePool: pool,
      clubs,
      overallRules: [],
    });

    // Cenário 1: rma tem 12M -> mil arrematar GK(80) por 3.5M deixa GK(90) (10M) pagável por rma
    const withRichRival = evaluator.checkAuctionBudgetAfterWin({
      clubId: "mil",
      player: pool[1]!,
      bidAmount: 3_500_000,
      budgetsByClubId: new Map([
        ["mil", 15_000_000],
        ["rma", 12_000_000],
      ]),
      minReservePerSlot: 1_000_000,
      useOvrReferenceOpeningBid: true,
    });
    assert.equal(withRichRival.clubAffordable, true);
    assert.equal(withRichRival.roomAffordable, true);

    // Cenário 2 (MESMO evaluator, mesmo mil/player/bidAmount, mas rma agora só tem 5M!):
    // Antes do fix da chave budgetsSig, o cache devolvia roomAffordable=true indevidamente.
    const withTightRival = evaluator.checkAuctionBudgetAfterWin({
      clubId: "mil",
      player: pool[1]!,
      bidAmount: 3_500_000,
      budgetsByClubId: new Map([
        ["mil", 15_000_000],
        ["rma", 5_000_000],
      ]),
      minReservePerSlot: 1_000_000,
      useOvrReferenceOpeningBid: true,
    });
    assert.equal(withTightRival.clubAffordable, true);
    assert.equal(withTightRival.roomAffordable, false);
  });

  it("respeita minReservePerSlot inferior a 1M quando openingBidByOvrReference está desativado", () => {
    const pool: FeasibilityPlayerInput[] = [
      { id: "gk-80", category: "GK", overall: 80, openingBid: 500_000 },
      { id: "cb-75", category: "DEF", overall: 75, openingBid: 500_000 },
    ];
    const clubs: FeasibilityClubDemand[] = [
      {
        clubId: "mil",
        remainingPositions: { GK: 1, DEF: 1, MID: 0, FWD: 0 },
        remainingOverallRules: {},
        remainingSlots: 2,
      },
    ];

    const evaluator = createDraftFeasibilityEvaluator({
      availablePool: pool,
      clubs,
      overallRules: [],
    });

    const res = evaluator.checkAuctionBudgetAfterWin({
      clubId: "mil",
      player: pool[0]!,
      bidAmount: 1_000_000,
      budgetsByClubId: new Map([["mil", 1_500_000]]),
      minReservePerSlot: 500_000,
      useOvrReferenceOpeningBid: false,
    });
    assert.equal(res.clubAffordable, true);
    assert.equal(res.roomAffordable, true);
    assert.equal(res.minRequiredReserve, 500_000);
    assert.equal(res.maxAllowedBid, 1_000_000);
  });
});
