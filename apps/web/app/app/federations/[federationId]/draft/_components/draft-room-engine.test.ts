import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { createDefaultClubAssignmentPolicy } from "../../../_shared/club-assignment";
import type { DraftPlayer } from "../../../new/draft/_components/draft-types";
import type { FederationOnboardingScenario } from "../../onboarding/_components/onboarding-mock-data";
import {
  buildDraftRoomInitialState,
  changeLobbyDraftMode,
  computeClubDraftSummaries,
  computeDraftRoomKpis,
  finalizeDraftRoom,
  formatDraftRuleViolation,
  nominateAuctionPlayer,
  pauseDraftRoom,
  placeOpeningAuctionBid,
  rerollBalancedDraftRoom,
  resolveTurnTimeout,
  resumeDraftRoom,
  settleOpeningAuctionLot,
  startDraftRoom,
  submitDraftPick,
  toggleShortlistPlayer,
  validateDraftPick,
  validateOpeningAuctionBid,
} from "./draft-room-engine";
import {
  buildCompletedDraftSummary,
  parsePersistedDraftRoomPayload,
} from "./draft-room-store";

const FIXED_NOW_MS = 1_760_000_000_000;

function createSyntheticPool(): DraftPlayer[] {
  const players: DraftPlayer[] = [];
  const positions: ReadonlyArray<{ pos: string; count: number; baseOvr: number }> = [
    { pos: "GK", count: 8, baseOvr: 92 },
    { pos: "CB", count: 16, baseOvr: 94 },
    { pos: "CMF", count: 16, baseOvr: 93 },
    { pos: "CF", count: 12, baseOvr: 96 },
  ];

  let id = 1;
  for (const spec of positions) {
    for (let i = 0; i < spec.count; i += 1) {
      const ovr = Math.max(70, spec.baseOvr - i * 2);
      players.push({
        id: `p-${id}`,
        name: `Atleta ${spec.pos} ${i + 1}`,
        position: spec.pos,
        overall: ovr,
        nationality: "Brazil",
        originalClub: "PES United",
      });
      id += 1;
    }
  }
  return players;
}

function createSampleScenario(
  overrides?: Partial<FederationOnboardingScenario>,
): FederationOnboardingScenario {
  return {
    federationId: "fed-test-draft",
    federationName: "Liga Teste Draft",
    slug: "liga-teste-draft",
    seasonLabel: "Temporada 01",
    patchLabel: "PES 6 Vanilla",
    organizerName: "Organizador Teste",
    admissionStatus: "open",
    isMidSeason: false,
    isPreDrawnRoster: false,
    isLiveDraftPending: true,
    currencySymbol: "€",
    policy: createDefaultClubAssignmentPolicy({ mode: "club_draw" }),
    divisions: [
      {
        id: "div-1",
        name: "Série A",
        acronym: "SA",
        divisionLevel: 1,
        color: "#9cff93",
        clubsCount: 3,
      },
    ],
    clubs: [
      {
        id: "mil",
        name: "AC Milan",
        abbreviation: "MIL",
        logoUrl: "",
        divisionId: "div-1",
        divisionName: "Série A",
        divisionLevel: 1,
        budget: 50_000_000,
        currencySymbol: "€",
        averageOvr: 84,
        squadCount: 0,
        highlightPlayers: [],
        standing: null,
        isEconomyFrozen: false,
        managerId: "current-user",
        managerName: "Você (Técnico)",
        managerUsername: "voce",
        version: 1,
      },
      {
        id: "rma",
        name: "Real Madrid",
        abbreviation: "RMA",
        logoUrl: "",
        divisionId: "div-1",
        divisionName: "Série A",
        divisionLevel: 1,
        budget: 50_000_000,
        currencySymbol: "€",
        averageOvr: 84,
        squadCount: 0,
        highlightPlayers: [],
        standing: null,
        isEconomyFrozen: false,
        managerId: "mgr-1",
        managerName: "Lucas",
        managerUsername: "lucas",
        version: 1,
      },
      {
        id: "bar",
        name: "Barcelona",
        abbreviation: "BAR",
        logoUrl: "",
        divisionId: "div-1",
        divisionName: "Série A",
        divisionLevel: 1,
        budget: 50_000_000,
        currencySymbol: "€",
        averageOvr: 84,
        squadCount: 0,
        highlightPlayers: [],
        standing: null,
        isEconomyFrozen: false,
        managerId: "mgr-2",
        managerName: "Mateus",
        managerUsername: "mateus",
        version: 1,
      },
    ],
    drawSeed: "TEST-DRAFT-2026",
    drawParticipants: [],
    preferenceRequests: [],
    waitlist: [],
    auditLog: [],
    currentUser: {
      id: "current-user",
      name: "Você (Técnico)",
      username: "voce",
      isNewcomer: false,
    },
    initialMemberClubId: "mil",
    initialBindingOrigin: "club_draw",
    initialUserRole: "owner",
    initialEnteredWithoutClub: false,
    ...overrides,
  };
}

const OWNER_ACTOR = { name: "Você (Técnico)", role: "owner" as const };

describe("draft-room-engine — imutabilidade e ordem Snake / Posicional", () => {
  it("mantém snapshot imutável após iniciar a sala e gera ordem snake invertida nas rodadas pares", () => {
    const pool = createSyntheticPool();
    const initial = buildDraftRoomInitialState({
      scenario: createSampleScenario(),
      pool,
      userClubId: "mil",
      nowMs: FIXED_NOW_MS,
      draftConfigOverride: {
        draftMode: "snake",
        seed: "SEED-SNAKE-01",
        positionCounts: { goalkeepers: 1, defenders: 1, midfielders: 1, forwards: 1 },
        overallRules: [],
      },
    });

    const initialSnapshotJson = JSON.stringify(initial);
    assert.equal(initial.status, "lobby");
    assert.equal(initial.schedule.length, 12);

    const r1 = initial.schedule.slice(0, 3).map((s) => s.clubId);
    const r2 = initial.schedule.slice(3, 6).map((s) => s.clubId);
    assert.deepEqual(r2, [...r1].reverse());

    const switched = changeLobbyDraftMode(
      initial,
      "position_snake",
      OWNER_ACTOR,
      FIXED_NOW_MS + 1000,
    );
    assert.equal(switched.ok, true);
    assert.equal(switched.state.config.configVersion, initial.config.configVersion + 1);
    assert.equal(switched.state.schedule[0]?.requiredCategory, "GK");
    assert.equal(switched.state.schedule[3]?.requiredCategory, "DEF");
    // Imutabilidade: o estado original não foi mutado
    assert.equal(JSON.stringify(initial), initialSnapshotJson);

    const started = startDraftRoom(
      switched.state,
      OWNER_ACTOR,
      FIXED_NOW_MS + 2000,
    );
    assert.equal(started.ok, true);
    assert.equal(started.state.status, "live");

    const blockedChange = changeLobbyDraftMode(
      started.state,
      "snake",
      OWNER_ACTOR,
      FIXED_NOW_MS + 3000,
    );
    assert.equal(blockedChange.ok, false);
    assert.equal(blockedChange.code, "DRAFT_SNAPSHOT_LOCKED");
    assert.equal(blockedChange.state.config.draftMode, "position_snake");
  });

  it("usa o próximo slot do próprio clube no dryRun de position_snake durante transição de rodada", () => {
    const pool = createSyntheticPool();
    const lobby = buildDraftRoomInitialState({
      scenario: createSampleScenario(),
      pool,
      userClubId: "mil",
      nowMs: FIXED_NOW_MS,
      draftConfigOverride: {
        draftMode: "position_snake",
        positionCounts: { goalkeepers: 1, defenders: 1, midfielders: 1, forwards: 1 },
        overallRules: [],
      },
    });

    const live = startDraftRoom(lobby, OWNER_ACTOR, FIXED_NOW_MS + 1000).state;
    const club0 = live.schedule[0]!.clubId;
    const gk1 = pool.find((p) => p.position === "GK")!;
    const def1 = pool.find((p) => p.position === "CB")!;

    // Clube 0 já pega seu único GK na rodada 1; turno agora vai para Clube 1 (ainda na rodada GK)
    const afterClub0 = submitDraftPick(live, {
      clubId: club0,
      playerId: gk1.id,
      actor: OWNER_ACTOR,
      nowMs: FIXED_NOW_MS + 2000,
    }).state;

    assert.equal(afterClub0.schedule[afterClub0.currentSlotIndex]?.requiredCategory, "GK");

    // DryRun do Clube 0 para um DEF deve ser válido pois o próximo slot DELE é rodada DEF
    const dryRunDef = validateDraftPick(afterClub0, {
      clubId: club0,
      playerId: def1.id,
      nowMs: FIXED_NOW_MS + 3000,
      ignoreTurnCheck: true,
      ignoreRoomStatus: true,
    });
    assert.equal(dryRunDef.valid, true);
  });
});

describe("draft-room-engine — validação de regras devolvendo TODAS as violações e isolamento de clube", () => {
  it("devolve múltiplas violações simultâneas sem parar na primeira e rejeita clube cross-tenant", () => {
    const pool = createSyntheticPool();
    const lobby = buildDraftRoomInitialState({
      scenario: createSampleScenario(),
      pool,
      userClubId: "mil",
      nowMs: FIXED_NOW_MS,
      draftConfigOverride: {
        draftMode: "position_snake",
        positionCounts: { goalkeepers: 1, defenders: 1, midfielders: 1, forwards: 1 },
        overallRules: [{ id: "elite", range: { min: 90, max: 99 }, quantity: 2 }],
      },
    });

    const started = startDraftRoom(lobby, OWNER_ACTOR, FIXED_NOW_MS + 1000).state;
    const firstClubId = started.schedule[0]!.clubId;
    const otherClubId = started.clubs.find((c) => c.id !== firstClubId)!.id;

    const paused = pauseDraftRoom(started, OWNER_ACTOR, FIXED_NOW_MS + 2000).state;
    const forwardPlayer = pool.find((p) => p.position === "CF")!;

    const validation = validateDraftPick(paused, {
      clubId: otherClubId,
      playerId: forwardPlayer.id,
      nowMs: FIXED_NOW_MS + 3000,
    });

    assert.equal(validation.valid, false);
    const codes = validation.errors.map((e) => e.code);
    assert.ok(codes.includes("DRAFT_ROOM_NOT_LIVE"));
    assert.ok(codes.includes("DRAFT_NOT_CLUB_TURN"));
    assert.ok(codes.includes("DRAFT_POSITION_ROUND_MISMATCH"));

    for (const v of validation.violations) {
      const rendered = formatDraftRuleViolation(v);
      assert.ok(rendered.title.length > 0);
      assert.ok(rendered.detail.length > 0);
    }

    // Clube inexistente / de outra federação sempre falha com DRAFT_CLUB_NOT_IN_ROOM
    const intruder = validateDraftPick(started, {
      clubId: "foreign-club-99",
      playerId: forwardPlayer.id,
      nowMs: FIXED_NOW_MS + 3500,
      ignoreTurnCheck: true,
    });
    assert.equal(intruder.valid, false);
    assert.ok(intruder.errors.some((e) => e.code === "DRAFT_CLUB_NOT_IN_ROOM"));

    const resumed = resumeDraftRoom(paused, OWNER_ACTOR, FIXED_NOW_MS + 5000);
    assert.equal(resumed.ok, true);
    assert.equal(resumed.state.status, "live");
    assert.ok((resumed.state.turnEndsAtMs ?? 0) > FIXED_NOW_MS + 5000);
  });

  it("detecta cota posicional cheia e inviabilidade matemática de faixas de Overall", () => {
    const pool = createSyntheticPool();
    const lobby = buildDraftRoomInitialState({
      scenario: createSampleScenario(),
      pool,
      userClubId: "mil",
      nowMs: FIXED_NOW_MS,
      draftConfigOverride: {
        draftMode: "snake",
        positionCounts: { goalkeepers: 1, defenders: 1, midfielders: 1, forwards: 1 },
        overallRules: [{ id: "elite-req", range: { min: 90, max: 99 }, quantity: 3 }],
      },
    });

    const live = startDraftRoom(lobby, OWNER_ACTOR, FIXED_NOW_MS + 1000).state;
    const activeClubId = live.schedule[0]!.clubId;

    const lowGk = pool.find((p) => p.position === "GK" && p.overall < 90)!;
    const afterPick1 = submitDraftPick(live, {
      clubId: activeClubId,
      playerId: lowGk.id,
      actor: OWNER_ACTOR,
      nowMs: FIXED_NOW_MS + 2000,
    });
    assert.equal(afterPick1.ok, true);

    const secondLowGk = pool.find(
      (p) => p.position === "GK" && p.id !== lowGk.id && p.overall < 90,
    )!;
    const checkBoth = validateDraftPick(afterPick1.state, {
      clubId: activeClubId,
      playerId: secondLowGk.id,
      nowMs: FIXED_NOW_MS + 3000,
      ignoreTurnCheck: true,
    });

    assert.equal(checkBoth.valid, false);
    const codes = checkBoth.errors.map((e) => e.code);
    assert.ok(codes.includes("DRAFT_POSITION_QUOTA_FULL"));
    assert.ok(codes.includes("DRAFT_OVERALL_BAND_FEASIBILITY"));
  });
});

describe("draft-room-engine — timeout, shortlist e determinismo", () => {
  it("prioriza a shortlist no auto_pick_best_fit, pula em skip_turn e mantém determinismo em auto_pick_random_fit", () => {
    const pool = createSyntheticPool();
    const lobby = buildDraftRoomInitialState({
      scenario: createSampleScenario(),
      pool,
      userClubId: "mil",
      nowMs: FIXED_NOW_MS,
      draftConfigOverride: {
        draftMode: "snake",
        timeoutPolicy: "auto_pick_best_fit",
        positionCounts: { goalkeepers: 1, defenders: 1, midfielders: 1, forwards: 1 },
        overallRules: [],
      },
    });

    const live = startDraftRoom(lobby, OWNER_ACTOR, FIXED_NOW_MS + 1000).state;
    const firstClubId = live.schedule[0]!.clubId;
    const midCandidate = pool.find((p) => p.position === "CMF" && p.overall === 83)!;

    const withShortlist = toggleShortlistPlayer(live, firstClubId, midCandidate.id);
    const timedOut = resolveTurnTimeout(
      withShortlist,
      OWNER_ACTOR,
      FIXED_NOW_MS + 100_000,
    );

    assert.equal(timedOut.ok, true);
    const chosen = timedOut.state.picks[timedOut.state.picks.length - 1];
    assert.equal(chosen?.playerId, midCandidate.id);
    assert.equal(chosen?.source, "auto_pick_shortlist");

    // Determinismo de auto_pick_random_fit com mesma seed
    const randLobbyA = buildDraftRoomInitialState({
      scenario: createSampleScenario(),
      pool,
      userClubId: "mil",
      nowMs: FIXED_NOW_MS,
      draftConfigOverride: {
        draftMode: "snake",
        seed: "FIXED-RAND-SEED",
        timeoutPolicy: "auto_pick_random_fit",
        positionCounts: { goalkeepers: 1, defenders: 1, midfielders: 1, forwards: 1 },
        overallRules: [],
      },
    });
    const randLiveA = startDraftRoom(randLobbyA, OWNER_ACTOR, FIXED_NOW_MS + 1000).state;
    const randPickA = resolveTurnTimeout(randLiveA, OWNER_ACTOR, FIXED_NOW_MS + 50_000);
    const randPickB = resolveTurnTimeout(randLiveA, OWNER_ACTOR, FIXED_NOW_MS + 50_000);
    assert.equal(randPickA.state.picks[0]?.playerId, randPickB.state.picks[0]?.playerId);
    assert.equal(randPickA.state.picks[0]?.source, "auto_pick_random");

    // skip_turn e finalizeDraftRoom preenchendo elencos mesmo sob skip_turn
    const skipLobby = buildDraftRoomInitialState({
      scenario: createSampleScenario(),
      pool,
      userClubId: "mil",
      nowMs: FIXED_NOW_MS,
      draftConfigOverride: {
        draftMode: "snake",
        timeoutPolicy: "skip_turn",
        positionCounts: { goalkeepers: 1, defenders: 1, midfielders: 1, forwards: 1 },
        overallRules: [],
      },
    });
    const skipLive = startDraftRoom(skipLobby, OWNER_ACTOR, FIXED_NOW_MS + 1000).state;
    const afterSkip = resolveTurnTimeout(
      skipLive,
      OWNER_ACTOR,
      FIXED_NOW_MS + 100_000,
    );
    assert.equal(afterSkip.ok, true);
    assert.equal(afterSkip.state.schedule[0]?.status, "skipped");
    assert.equal(afterSkip.state.currentSlotIndex, 1);

    const finalizedFromSkip = finalizeDraftRoom(
      afterSkip.state,
      OWNER_ACTOR,
      FIXED_NOW_MS + 120_000,
    );
    assert.equal(finalizedFromSkip.state.status, "completed");
    assert.equal(finalizedFromSkip.state.picks.length, 11); // 11 restantes todos escolhidos (não pulados)
    assert.ok(
      finalizedFromSkip.state.auditLog.some((e) => e.action === "room_completed"),
    );
  });
});

describe("draft-room-engine — Leilão de Abertura e Sorteio Balanceado Pós-Deploy", () => {
  it("rejeita lances após expiração, valores não inteiros/NaN, clubes inexistentes e liquidação pausada", () => {
    const pool = createSyntheticPool();
    const lobby = buildDraftRoomInitialState({
      scenario: createSampleScenario(),
      pool,
      userClubId: "mil",
      nowMs: FIXED_NOW_MS,
      draftConfigOverride: {
        draftMode: "opening_auction",
        positionCounts: { goalkeepers: 1, defenders: 1, midfielders: 1, forwards: 1 },
        overallRules: [],
        minBidIncrement: 1_000_000,
        minReservePerRemainingSlot: 2_000_000,
        auctionLotTimerSeconds: 30,
        auctionAntiSnipingWindowSec: 10,
        auctionAntiSnipingExtensionSec: 15,
      },
    });

    const live = startDraftRoom(lobby, OWNER_ACTOR, FIXED_NOW_MS + 1000).state;
    const nominatorClubId = live.schedule[0]!.clubId;
    const rivalClubId = live.clubs.find((c) => c.id !== nominatorClubId)!.id;
    const starCf = pool.find((p) => p.position === "CF" && p.overall >= 95)!;

    // openingBidOverride NaN ou float é rejeitado sem corromper o estado
    const badNomination = nominateAuctionPlayer(live, {
      clubId: nominatorClubId,
      playerId: starCf.id,
      openingBidOverride: Number.NaN,
      actor: OWNER_ACTOR,
      nowMs: FIXED_NOW_MS + 1500,
    });
    assert.equal(badNomination.ok, false);
    assert.equal(badNomination.code, "DRAFT_AUCTION_INVALID_AMOUNT");

    const nominated = nominateAuctionPlayer(live, {
      clubId: nominatorClubId,
      playerId: starCf.id,
      actor: OWNER_ACTOR,
      nowMs: FIXED_NOW_MS + 2000,
    });
    assert.equal(nominated.ok, true);
    const openingEndsAt = nominated.state.activeAuction!.endsAtMs;

    // Lance fracionário é rejeitado com DRAFT_AUCTION_INVALID_AMOUNT
    const floatBid = validateOpeningAuctionBid(nominated.state, {
      clubId: rivalClubId,
      amount: nominated.state.activeAuction!.currentBid + 1_000_000.5,
      nowMs: FIXED_NOW_MS + 5000,
    });
    assert.equal(floatBid.valid, false);
    assert.ok(floatBid.errors.some((e) => e.code === "DRAFT_AUCTION_INVALID_AMOUNT"));

    // Clube inexistente em lance é rejeitado com DRAFT_CLUB_NOT_IN_ROOM (sem TypeError)
    const unknownClubBid = placeOpeningAuctionBid(nominated.state, {
      clubId: "club-other-tenant",
      amount: nominated.state.activeAuction!.currentBid + 1_000_000,
      actor: { name: "Intruso", role: "member" },
      nowMs: FIXED_NOW_MS + 5000,
    });
    assert.equal(unknownClubBid.ok, false);
    assert.equal(unknownClubBid.code, "DRAFT_CLUB_NOT_IN_ROOM");

    // Lance após lot.endsAtMs é rejeitado com DRAFT_AUCTION_LOT_EXPIRED e não ressuscita lote
    const expiredBid = placeOpeningAuctionBid(nominated.state, {
      clubId: rivalClubId,
      amount: nominated.state.activeAuction!.currentBid + 1_000_000,
      actor: { name: "Atrasado", role: "member" },
      nowMs: openingEndsAt + 100,
    });
    assert.equal(expiredBid.ok, false);
    assert.equal(expiredBid.code, "DRAFT_AUCTION_LOT_EXPIRED");
    assert.equal(expiredBid.state.activeAuction?.endsAtMs, openingEndsAt);

    // Lance acima do teto seguro (50M - 3×2M = 44M) falha
    const overBudgetCheck = validateOpeningAuctionBid(nominated.state, {
      clubId: rivalClubId,
      amount: 46_000_000,
      nowMs: FIXED_NOW_MS + 5000,
    });
    assert.equal(overBudgetCheck.valid, false);
    assert.ok(
      overBudgetCheck.errors.some(
        (e) => e.code === "DRAFT_AUCTION_INSUFFICIENT_BUDGET",
      ),
    );

    // Liquidação com sala pausada é bloqueada
    const pausedAuction = pauseDraftRoom(
      nominated.state,
      OWNER_ACTOR,
      FIXED_NOW_MS + 6000,
    ).state;
    const blockedSettle = settleOpeningAuctionLot(
      pausedAuction,
      OWNER_ACTOR,
      FIXED_NOW_MS + 7000,
    );
    assert.equal(blockedSettle.ok, false);
    assert.equal(blockedSettle.code, "DRAFT_ROOM_NOT_LIVE");

    // Lance válido dentro do anti-sniping estende o prazo e liquida atomicamente
    const bidAtMs = openingEndsAt - 5000;
    const bidAmount = nominated.state.activeAuction!.currentBid + 1_000_000;
    const placed = placeOpeningAuctionBid(nominated.state, {
      clubId: rivalClubId,
      amount: bidAmount,
      actor: { name: "Rival", role: "member" },
      nowMs: bidAtMs,
    });
    assert.equal(placed.ok, true);
    assert.ok((placed.state.activeAuction?.endsAtMs ?? 0) > openingEndsAt);

    const settled = settleOpeningAuctionLot(
      placed.state,
      OWNER_ACTOR,
      bidAtMs + 20_000,
    );
    assert.equal(settled.ok, true);
    const winnerAfter = settled.state.clubs.find((c) => c.id === rivalClubId)!;
    assert.equal(winnerAfter.remainingBudget, 50_000_000 - bidAmount);
  });

  it("completa todos os elencos no Leilão de Abertura mesmo quando um clube fecha elenco antes dos seus últimos turnos", () => {
    const pool = createSyntheticPool();
    const twoClubScenario = createSampleScenario({
      clubs: createSampleScenario().clubs.slice(0, 2),
    });
    const lobby = buildDraftRoomInitialState({
      scenario: twoClubScenario,
      pool,
      userClubId: "mil",
      nowMs: FIXED_NOW_MS,
      draftConfigOverride: {
        draftMode: "opening_auction",
        positionCounts: { goalkeepers: 1, defenders: 1, midfielders: 0, forwards: 0 },
        overallRules: [],
        openingBidByOvrReference: false,
        minBidIncrement: 500_000,
        minReservePerRemainingSlot: 1_000_000,
      },
    });

    // 2 clubes (A e B), 2 vagas cada (1 GK, 1 DEF)
    let state = startDraftRoom(lobby, OWNER_ACTOR, FIXED_NOW_MS + 1000).state;
    const clubA = state.schedule[0]!.clubId;
    const clubB = state.schedule[1]!.clubId;
    const gks = pool.filter((p) => p.position === "GK");
    const defs = pool.filter((p) => p.position === "CB");

    // Slot 0 (A nomeia GK0), mas B vence! (B: 1/2)
    state = nominateAuctionPlayer(state, {
      clubId: clubA,
      playerId: gks[0]!.id,
      actor: OWNER_ACTOR,
      nowMs: FIXED_NOW_MS + 2000,
    }).state;
    state = placeOpeningAuctionBid(state, {
      clubId: clubB,
      amount: 1_500_000,
      actor: OWNER_ACTOR,
      nowMs: FIXED_NOW_MS + 3000,
    }).state;
    state = settleOpeningAuctionLot(state, OWNER_ACTOR, FIXED_NOW_MS + 4000).state;

    // Slot 1 (B nomeia DEF0) e B vence! (B agora está 2/2 COMPLETO!)
    state = nominateAuctionPlayer(state, {
      clubId: clubB,
      playerId: defs[0]!.id,
      actor: OWNER_ACTOR,
      nowMs: FIXED_NOW_MS + 5000,
    }).state;
    state = settleOpeningAuctionLot(state, OWNER_ACTOR, FIXED_NOW_MS + 6000).state;

    // Slot 2 (A nomeia GK1) e A vence! (A: 1/2)
    // Slot 3 original seria de B (que já está cheio e será pulado).
    // O motor DEVE gerar turno substituto para A completar seu elenco (2/2)!
    state = nominateAuctionPlayer(state, {
      clubId: clubA,
      playerId: gks[1]!.id,
      actor: OWNER_ACTOR,
      nowMs: FIXED_NOW_MS + 7000,
    }).state;
    state = settleOpeningAuctionLot(state, OWNER_ACTOR, FIXED_NOW_MS + 8000).state;

    assert.equal(state.status, "live");
    assert.equal(state.schedule[state.currentSlotIndex]?.clubId, clubA);

    // Slot extra gerado para A (nomeia DEF1 e vence -> ambos 2/2 -> completed!)
    state = nominateAuctionPlayer(state, {
      clubId: clubA,
      playerId: defs[1]!.id,
      actor: OWNER_ACTOR,
      nowMs: FIXED_NOW_MS + 9000,
    }).state;
    state = settleOpeningAuctionLot(state, OWNER_ACTOR, FIXED_NOW_MS + 10_000).state;

    assert.equal(state.status, "completed");
    const summaries = computeClubDraftSummaries(state);
    assert.equal(summaries.every((s) => s.totalPlayers === 2), true);
  });

  it("incrementa configVersion no re-sorteio, respeita limite e valida isolamento multi-tenant na persistência", () => {
    const pool = createSyntheticPool();
    const lobby = buildDraftRoomInitialState({
      scenario: createSampleScenario(),
      pool,
      userClubId: "mil",
      nowMs: FIXED_NOW_MS,
      draftConfigOverride: {
        draftMode: "balanced_auto",
        allowPostDeployReroll: true,
        maxPostDeployRerolls: 1,
        positionCounts: { goalkeepers: 1, defenders: 1, midfielders: 1, forwards: 1 },
        overallRules: [],
      },
    });

    const live = startDraftRoom(lobby, OWNER_ACTOR, FIXED_NOW_MS + 1000).state;
    const versionBefore = live.config.configVersion;

    const reroll1 = rerollBalancedDraftRoom(
      live,
      OWNER_ACTOR,
      FIXED_NOW_MS + 2000,
    );
    assert.equal(reroll1.ok, true);
    assert.equal(reroll1.state.rerollsUsed, 1);
    assert.equal(reroll1.state.config.configVersion, versionBefore + 1);

    const reroll2 = rerollBalancedDraftRoom(
      reroll1.state,
      OWNER_ACTOR,
      FIXED_NOW_MS + 3000,
    );
    assert.equal(reroll2.ok, false);
    assert.equal(reroll2.code, "DRAFT_REROLL_LIMIT_REACHED");

    const finalized = finalizeDraftRoom(
      reroll1.state,
      OWNER_ACTOR,
      FIXED_NOW_MS + 4000,
    );
    assert.equal(finalized.ok, true);
    assert.equal(finalized.state.status, "completed");

    const summaries = computeClubDraftSummaries(finalized.state);
    const kpis = computeDraftRoomKpis(finalized.state, summaries);
    assert.equal(kpis.progressPercent, 100);
    assert.equal(kpis.clubsCompliantCount, 3);

    // Validação multi-tenant do envelope persistido
    const validEnvelope = JSON.stringify({
      federationId: finalized.state.federationId,
      status: finalized.state.status,
      sequence: finalized.state.sequence,
      version: finalized.state.version,
      state: finalized.state,
    });
    assert.ok(
      parsePersistedDraftRoomPayload(finalized.state.federationId, validEnvelope),
    );
    assert.equal(
      parsePersistedDraftRoomPayload("other-federation-id", validEnvelope),
      null,
    );

    // Pick contaminado de outro tenant dentro do payload é rejeitado
    const tamperedState = {
      ...finalized.state,
      picks: finalized.state.picks.map((pick, idx) =>
        idx === 0 ? { ...pick, federationId: "evil-tenant" } : pick,
      ),
    };
    const tamperedEnvelope = JSON.stringify({
      federationId: finalized.state.federationId,
      status: finalized.state.status,
      sequence: finalized.state.sequence,
      version: finalized.state.version,
      state: tamperedState,
    });
    assert.equal(
      parsePersistedDraftRoomPayload(finalized.state.federationId, tamperedEnvelope),
      null,
    );

    const completedSummary = buildCompletedDraftSummary(finalized.state);
    assert.ok(completedSummary);
    assert.equal(completedSummary.clubs.length, 3);
    assert.ok(completedSummary.completedAtMs > 0);
  });
});
