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
  resolveDraftRoomActiveTab,
  resolveTurnTimeout,
  resumeDraftRoom,
  settleOpeningAuctionLot,
  simulateOpponentAction,
  startDraftRoom,
  submitDraftPick,
  toggleShortlistPlayer,
  validateDraftPick,
  validateOpeningAuctionBid,
  type DraftRoomState,
} from "./draft-room-engine";
import {
  buildCompletedDraftSummary,
  parsePersistedDraftRoomPayload,
} from "./draft-room-store";

const FIXED_NOW_MS = 1_760_000_000_000;

function createSyntheticPool(): DraftPlayer[] {
  const players: DraftPlayer[] = [];
  const positions: ReadonlyArray<{
    pos: string;
    count: number;
    baseOvr: number;
  }> = [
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
        positionCounts: {
          goalkeepers: 1,
          defenders: 1,
          midfielders: 1,
          forwards: 1,
        },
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
    assert.equal(
      switched.state.config.configVersion,
      initial.config.configVersion + 1,
    );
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
        positionCounts: {
          goalkeepers: 1,
          defenders: 1,
          midfielders: 1,
          forwards: 1,
        },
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

    assert.equal(
      afterClub0.schedule[afterClub0.currentSlotIndex]?.requiredCategory,
      "GK",
    );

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
        positionCounts: {
          goalkeepers: 1,
          defenders: 1,
          midfielders: 1,
          forwards: 1,
        },
        overallRules: [
          { id: "elite", range: { min: 90, max: 99 }, quantity: 2 },
        ],
      },
    });

    const started = startDraftRoom(
      lobby,
      OWNER_ACTOR,
      FIXED_NOW_MS + 1000,
    ).state;
    const firstClubId = started.schedule[0]!.clubId;
    const otherClubId = started.clubs.find((c) => c.id !== firstClubId)!.id;

    const paused = pauseDraftRoom(
      started,
      OWNER_ACTOR,
      FIXED_NOW_MS + 2000,
    ).state;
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
        positionCounts: {
          goalkeepers: 1,
          defenders: 1,
          midfielders: 1,
          forwards: 1,
        },
        overallRules: [
          { id: "elite-req", range: { min: 90, max: 99 }, quantity: 3 },
        ],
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
  it("prioriza a shortlist no auto_pick_best_fit, aplica auto-pick de segurança mesmo em skip_turn e mantém determinismo em auto_pick_random_fit", () => {
    const pool = createSyntheticPool();
    const lobby = buildDraftRoomInitialState({
      scenario: createSampleScenario(),
      pool,
      userClubId: "mil",
      nowMs: FIXED_NOW_MS,
      draftConfigOverride: {
        draftMode: "snake",
        timeoutPolicy: "auto_pick_best_fit",
        positionCounts: {
          goalkeepers: 1,
          defenders: 1,
          midfielders: 1,
          forwards: 1,
        },
        overallRules: [],
      },
    });

    const live = startDraftRoom(lobby, OWNER_ACTOR, FIXED_NOW_MS + 1000).state;
    const firstClubId = live.schedule[0]!.clubId;
    const midCandidate = pool.find(
      (p) => p.position === "CMF" && p.overall === 83,
    )!;

    const withShortlist = toggleShortlistPlayer(
      live,
      firstClubId,
      midCandidate.id,
    );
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
        positionCounts: {
          goalkeepers: 1,
          defenders: 1,
          midfielders: 1,
          forwards: 1,
        },
        overallRules: [],
      },
    });
    const randLiveA = startDraftRoom(
      randLobbyA,
      OWNER_ACTOR,
      FIXED_NOW_MS + 1000,
    ).state;
    const randPickA = resolveTurnTimeout(
      randLiveA,
      OWNER_ACTOR,
      FIXED_NOW_MS + 50_000,
    );
    const randPickB = resolveTurnTimeout(
      randLiveA,
      OWNER_ACTOR,
      FIXED_NOW_MS + 50_000,
    );
    assert.equal(
      randPickA.state.picks[0]?.playerId,
      randPickB.state.picks[0]?.playerId,
    );
    assert.equal(randPickA.state.picks[0]?.source, "auto_pick_random");

    // Mesmo sob política skip_turn, timeout aplica auto-pick válido para evitar elenco incompleto
    const skipLobby = buildDraftRoomInitialState({
      scenario: createSampleScenario(),
      pool,
      userClubId: "mil",
      nowMs: FIXED_NOW_MS,
      draftConfigOverride: {
        draftMode: "snake",
        timeoutPolicy: "skip_turn",
        positionCounts: {
          goalkeepers: 1,
          defenders: 1,
          midfielders: 1,
          forwards: 1,
        },
        overallRules: [],
      },
    });
    const skipLive = startDraftRoom(
      skipLobby,
      OWNER_ACTOR,
      FIXED_NOW_MS + 1000,
    ).state;
    const afterTimeout = resolveTurnTimeout(
      skipLive,
      OWNER_ACTOR,
      FIXED_NOW_MS + 100_000,
    );
    assert.equal(afterTimeout.ok, true);
    assert.equal(afterTimeout.state.schedule[0]?.status, "picked");
    assert.equal(afterTimeout.state.picks.length, 1);
    assert.equal(afterTimeout.state.currentSlotIndex, 1);

    const finalizedFromSkip = finalizeDraftRoom(
      afterTimeout.state,
      OWNER_ACTOR,
      FIXED_NOW_MS + 120_000,
    );
    assert.equal(finalizedFromSkip.state.status, "completed");
    assert.equal(finalizedFromSkip.state.picks.length, 12); // Todos os 12 turnos preenchidos sem vaga vazia
    assert.ok(
      finalizedFromSkip.state.auditLog.some(
        (e) => e.action === "room_completed",
      ),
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
        positionCounts: {
          goalkeepers: 1,
          defenders: 1,
          midfielders: 1,
          forwards: 1,
        },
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
    assert.ok(
      floatBid.errors.some((e) => e.code === "DRAFT_AUCTION_INVALID_AMOUNT"),
    );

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
        positionCounts: {
          goalkeepers: 1,
          defenders: 1,
          midfielders: 0,
          forwards: 0,
        },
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
    state = settleOpeningAuctionLot(
      state,
      OWNER_ACTOR,
      FIXED_NOW_MS + 4000,
    ).state;

    // Slot 1 (B nomeia DEF0) e B vence! (B agora está 2/2 COMPLETO!)
    state = nominateAuctionPlayer(state, {
      clubId: clubB,
      playerId: defs[0]!.id,
      actor: OWNER_ACTOR,
      nowMs: FIXED_NOW_MS + 5000,
    }).state;
    state = settleOpeningAuctionLot(
      state,
      OWNER_ACTOR,
      FIXED_NOW_MS + 6000,
    ).state;

    // Slot 2 (A nomeia GK1) e A vence! (A: 1/2)
    // Slot 3 original seria de B (que já está cheio e será pulado).
    // O motor DEVE gerar turno substituto para A completar seu elenco (2/2)!
    state = nominateAuctionPlayer(state, {
      clubId: clubA,
      playerId: gks[1]!.id,
      actor: OWNER_ACTOR,
      nowMs: FIXED_NOW_MS + 7000,
    }).state;
    state = settleOpeningAuctionLot(
      state,
      OWNER_ACTOR,
      FIXED_NOW_MS + 8000,
    ).state;

    assert.equal(state.status, "live");
    assert.equal(state.schedule[state.currentSlotIndex]?.clubId, clubA);

    // Slot extra gerado para A (nomeia DEF1 e vence -> ambos 2/2 -> completed!)
    state = nominateAuctionPlayer(state, {
      clubId: clubA,
      playerId: defs[1]!.id,
      actor: OWNER_ACTOR,
      nowMs: FIXED_NOW_MS + 9000,
    }).state;
    state = settleOpeningAuctionLot(
      state,
      OWNER_ACTOR,
      FIXED_NOW_MS + 10_000,
    ).state;

    assert.equal(state.status, "completed");
    const summaries = computeClubDraftSummaries(state);
    assert.equal(
      summaries.every((s) => s.totalPlayers === 2),
      true,
    );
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
        positionCounts: {
          goalkeepers: 1,
          defenders: 1,
          midfielders: 1,
          forwards: 1,
        },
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
      parsePersistedDraftRoomPayload(
        finalized.state.federationId,
        validEnvelope,
      ),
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
      parsePersistedDraftRoomPayload(
        finalized.state.federationId,
        tamperedEnvelope,
      ),
      null,
    );

    const completedSummary = buildCompletedDraftSummary(finalized.state);
    assert.ok(completedSummary);
    assert.equal(completedSummary.clubs.length, 3);
    assert.ok(completedSummary.completedAtMs > 0);
  });
});

/**
 * Pool realista espelhando o perfil crítico do PES 6:
 * - ZERO goleiros na faixa 70–79 (todos os GKs têm OVR >= 80)
 * - Poucos atacantes na faixa 70–79 (apenas 7 em toda a pool)
 */
function createRealisticPes6Pool(): DraftPlayer[] {
  const players: DraftPlayer[] = [];
  let seq = 1;
  const pushMany = (position: string, overalls: readonly number[]) => {
    for (const overall of overalls) {
      players.push({
        id: `rp-${seq}`,
        name: `Atleta ${position} ${seq}`,
        position,
        overall,
        nationality: "Brazil",
        originalClub: "PES Classic",
      });
      seq += 1;
    }
  };

  // 20 GKs: 7 em 90–99, 6 em 85–89, 7 em 80–84, ZERO em 70–79!
  pushMany(
    "GK",
    [
      96, 94, 92, 91, 90, 90, 90, 89, 88, 86, 86, 85, 85, 84, 84, 84, 83, 82,
      81, 80,
    ],
  );
  // 56 DEFs: 12 em 90–99, 14 em 85–89, 15 em 80–84, 15 em 70–79
  pushMany(
    "CB",
    [
      95, 94, 94, 94, 92, 92, 91, 91, 90, 90, 90, 90, 89, 89, 88, 88, 87, 87,
      86, 86, 86, 86, 85, 85, 85, 85, 84, 84, 84, 84, 83, 83, 83, 82, 82, 82,
      81, 81, 81, 80, 80, 79, 79, 78, 78, 77, 77, 76, 76, 75, 75, 74, 74, 73,
      72, 71,
    ],
  );
  // 64 MIDs: 19 em 90–99, 19 em 85–89, 7 em 80–84, 19 em 70–79
  pushMany(
    "CMF",
    [
      95, 94, 93, 93, 92, 91, 91, 91, 90, 90, 90, 90, 90, 90, 90, 90, 90, 90,
      90, 89, 89, 88, 88, 88, 87, 87, 87, 86, 86, 86, 86, 85, 85, 85, 85, 85,
      85, 85, 84, 84, 83, 82, 82, 81, 80, 79, 79, 78, 78, 77, 77, 76, 76, 76,
      75, 75, 75, 74, 74, 73, 73, 72, 72, 71,
    ],
  );
  // 55 FWDs: 18 em 90–99, 20 em 85–89, 10 em 80–84, apenas 7 em 70–79!
  pushMany(
    "CF",
    [
      98, 97, 96, 96, 95, 94, 94, 94, 93, 92, 92, 92, 91, 91, 90, 90, 90, 90,
      89, 89, 88, 88, 88, 87, 87, 87, 87, 86, 86, 86, 86, 85, 85, 85, 85, 85,
      85, 85, 84, 84, 83, 83, 82, 82, 81, 81, 80, 80, 79, 78, 77, 76, 75, 74,
      71,
    ],
  );

  return players;
}

function createEightClubScenario(): FederationOnboardingScenario {
  const base = createSampleScenario();
  const ids = ["mil", "rma", "bar", "mun", "liv", "che", "juv", "int"];
  const names = [
    "AC Milan",
    "Real Madrid",
    "Barcelona",
    "Manchester United",
    "Liverpool",
    "Chelsea",
    "Juventus",
    "Inter Milan",
  ];
  return {
    ...base,
    divisions: [{ ...base.divisions[0]!, clubsCount: 8 }],
    clubs: ids.map((id, idx) => ({
      ...base.clubs[0]!,
      id,
      name: names[idx]!,
      abbreviation: id.toUpperCase(),
      budget: 96_000_000 + idx * 7_000_000,
      managerId: idx === 0 ? "current-user" : `mgr-${idx}`,
      managerName: idx === 0 ? "Você (Técnico)" : `Técnico ${idx}`,
      managerUsername: `mgr_${idx}`,
    })),
  };
}

describe("draft-room-engine — viabilidade conjunta Posição × OVR × Orçamento (zero vagas sobrando)", () => {
  it("fecha 100% dos elencos sem pular turnos em Snake, Snake Posicional e Leilão de Abertura com 0 GK 70–79", () => {
    const pool = createRealisticPes6Pool();
    const scenario = createEightClubScenario();

    for (const mode of [
      "snake",
      "position_snake",
      "opening_auction",
    ] as const) {
      const lobby = buildDraftRoomInitialState({
        scenario,
        pool,
        userClubId: "mil",
        nowMs: FIXED_NOW_MS,
        draftConfigOverride: {
          draftMode: mode,
          seed: `FEASIBLE-${mode.toUpperCase()}`,
        },
      });
      const live = startDraftRoom(
        lobby,
        OWNER_ACTOR,
        FIXED_NOW_MS + 1000,
      ).state;
      const finalized = finalizeDraftRoom(
        live,
        OWNER_ACTOR,
        FIXED_NOW_MS + 2000,
      ).state;
      const summaries = computeClubDraftSummaries(finalized);
      const kpis = computeDraftRoomKpis(finalized, summaries);

      assert.equal(finalized.status, "completed", `${mode} deve concluir`);
      assert.equal(kpis.skippedSlots, 0, `${mode} não pode pular nenhum turno`);
      assert.equal(
        kpis.clubsCompliantCount,
        8,
        `${mode} deve fechar 8/8 clubes em conformidade total`,
      );
      for (const summary of summaries) {
        assert.equal(summary.totalPlayers, summary.targetPlayers);
        assert.equal(summary.allRulesSatisfied, true);
        assert.equal(summary.positionRemaining.GK, 0);
        assert.equal(summary.positionRemaining.DEF, 0);
        assert.equal(summary.positionRemaining.MID, 0);
        assert.equal(summary.positionRemaining.FWD, 0);
      }
    }
  });

  it("mantém 100% de conformidade em Snake Posicional mesmo após recarga fria (JSON) a cada turno", () => {
    const pool = createRealisticPes6Pool();
    const scenario = createEightClubScenario();
    const sixClubScenario = {
      ...scenario,
      divisions: [{ ...scenario.divisions[0]!, clubsCount: 6 }],
      clubs: scenario.clubs.slice(0, 6),
    };

    const lobby = buildDraftRoomInitialState({
      scenario: sixClubScenario,
      pool,
      userClubId: "mil",
      nowMs: FIXED_NOW_MS,
      draftConfigOverride: {
        draftMode: "position_snake",
        positionCounts: {
          goalkeepers: 2,
          defenders: 6,
          midfielders: 8,
          forwards: 4,
        },
        overallRules: [
          { id: "ovr-elite", range: { min: 90, max: 99 }, quantity: 2 },
          { id: "ovr-great", range: { min: 85, max: 89 }, quantity: 4 },
          { id: "ovr-good", range: { min: 80, max: 84 }, quantity: 4 },
          { id: "ovr-common", range: { min: 70, max: 79 }, quantity: 6 },
        ],
      },
    });

    let state = startDraftRoom(lobby, OWNER_ACTOR, FIXED_NOW_MS + 1000).state;
    let step = 0;
    while (state.status === "live" && step < 150) {
      step += 1;
      // Simula recarga de página (perde caches em memória / WeakMap)
      state = JSON.parse(JSON.stringify(state)) as DraftRoomState;
      const res = resolveTurnTimeout(
        state,
        OWNER_ACTOR,
        FIXED_NOW_MS + 2000 + step * 1000,
        { forceAutoPick: true },
      );
      assert.equal(res.ok, true);
      state = res.state;
    }

    const summaries = computeClubDraftSummaries(state);
    const kpis = computeDraftRoomKpis(state, summaries);
    assert.equal(state.status, "completed");
    assert.equal(kpis.skippedSlots, 0);
    assert.equal(kpis.clubsCompliantCount, 6);
  });

  it("completa 8/8 elencos no Leilão de Abertura competitivo (lances rivais + reserva real por OVR)", () => {
    const pool = createRealisticPes6Pool();
    const scenario = createEightClubScenario();

    const lobby = buildDraftRoomInitialState({
      scenario,
      pool,
      userClubId: null, // Todos os 8 clubes disputam lances competitivos
      nowMs: FIXED_NOW_MS,
      draftConfigOverride: {
        draftMode: "opening_auction",
        seed: "COMPETITIVE-AUCTION-2026",
        openingBidByOvrReference: true,
      },
    });

    let state = startDraftRoom(lobby, OWNER_ACTOR, FIXED_NOW_MS + 1000).state;
    let steps = 0;
    while (state.status === "live" && steps < 1200) {
      steps += 1;
      const res = simulateOpponentAction(
        state,
        FIXED_NOW_MS + 2000 + steps * 500,
      );
      assert.equal(res.ok, true);
      state = res.state;
    }

    const summaries = computeClubDraftSummaries(state);
    const kpis = computeDraftRoomKpis(state, summaries);
    assert.equal(state.status, "completed");
    assert.equal(kpis.clubsCompliantCount, 8);
    for (const summary of summaries) {
      assert.equal(summary.totalPlayers, summary.targetPlayers);
      assert.equal(summary.allRulesSatisfied, true);
      assert.ok(summary.club.remainingBudget >= 0);
    }
  });

  it("bloqueia escolha manual que criaria impasse local (Posição × OVR) e impasse global da sala com mensagens traduzidas", () => {
    const pool: DraftPlayer[] = [
      {
        id: "gk-82",
        name: "Goleiro 82",
        position: "GK",
        overall: 82,
        nationality: "Brazil",
        originalClub: "C1",
      },
      {
        id: "gk-90",
        name: "Goleiro 90",
        position: "GK",
        overall: 90,
        nationality: "Brazil",
        originalClub: "C1",
      },
      {
        id: "cb-82",
        name: "Zagueiro 82",
        position: "CB",
        overall: 82,
        nationality: "Brazil",
        originalClub: "C1",
      },
      {
        id: "cb-91",
        name: "Zagueiro 91",
        position: "CB",
        overall: 91,
        nationality: "Brazil",
        originalClub: "C1",
      },
      {
        id: "cb-75",
        name: "Zagueiro 75",
        position: "CB",
        overall: 75,
        nationality: "Brazil",
        originalClub: "C1",
      },
    ];

    // Cenário 1: impasse LOCAL — 1 clube (2 vagas: 1 GK + 1 DEF, exige 1× 70–79), sem GK 70–79 na pool
    const singleClubScenario = createSampleScenario({
      clubs: createSampleScenario().clubs.slice(0, 1),
    });
    const localLobby = buildDraftRoomInitialState({
      scenario: singleClubScenario,
      pool,
      userClubId: "mil",
      nowMs: FIXED_NOW_MS,
      draftConfigOverride: {
        draftMode: "snake",
        positionCounts: {
          goalkeepers: 1,
          defenders: 1,
          midfielders: 0,
          forwards: 0,
        },
        overallRules: [
          { id: "common", range: { min: 70, max: 79 }, quantity: 1 },
        ],
      },
    });
    const localLive = startDraftRoom(
      localLobby,
      OWNER_ACTOR,
      FIXED_NOW_MS + 1000,
    ).state;

    // Tentar pegar CB(91) deixaria apenas vaga de GK para cumprir 70–79 -> bloqueado!
    const blockedLocal = validateDraftPick(localLive, {
      clubId: "mil",
      playerId: "cb-91",
      nowMs: FIXED_NOW_MS + 2000,
    });
    assert.equal(blockedLocal.valid, false);
    const localErr = blockedLocal.errors.find(
      (e) => e.code === "DRAFT_OVERALL_BAND_FEASIBILITY",
    );
    assert.ok(localErr);
    const localMsg = formatDraftRuleViolation(localErr);
    assert.ok(localMsg.detail.includes("70–79"));

    // Pegar CB(75) é válido!
    const allowedLocal = validateDraftPick(localLive, {
      clubId: "mil",
      playerId: "cb-75",
      nowMs: FIXED_NOW_MS + 2000,
    });
    assert.equal(allowedLocal.valid, true);

    // Cenário 2: impasse GLOBAL — 2 clubes (mil e rma), cada um precisa de 1 GK + 1 DEF e 1× 80–84.
    // Pool para 2 clubes: 1 GK(82), 1 GK(90), 1 CB(82), 1 CB(91).
    // Se o primeiro clube pega CB(91), ele localmente poderia pegar GK(82), mas o outro clube
    // ficaria sem 80–84 ou disputando o único GK(82) após CB(82) — espera: se ambos precisam de
    // 1× 80–84 e só existem 2 atletas 80–84 (GK-82 e CB-82), pegar CB(91) deixa o 1º clube precisando
    // de GK(82), o que funciona se o 2º pegar CB(82) + GK(90). Agora adicione um 3º clube com 1 DEF livre
    // e faça o 2º clube já ter 1 DEF(95) pré-alocado (só restando 1 GK para ele)!
    const threeClubPool: DraftPlayer[] = [
      {
        id: "gk-82",
        name: "Goleiro 82",
        position: "GK",
        overall: 82,
        nationality: "Brazil",
        originalClub: "C1",
      },
      {
        id: "gk-90",
        name: "Goleiro 90",
        position: "GK",
        overall: 90,
        nationality: "Brazil",
        originalClub: "C1",
      },
      {
        id: "gk-91",
        name: "Goleiro 91",
        position: "GK",
        overall: 91,
        nationality: "Brazil",
        originalClub: "C1",
      },
      {
        id: "cb-82",
        name: "Zagueiro 82",
        position: "CB",
        overall: 82,
        nationality: "Brazil",
        originalClub: "C1",
      },
      {
        id: "cb-91",
        name: "Zagueiro 91",
        position: "CB",
        overall: 91,
        nationality: "Brazil",
        originalClub: "C1",
      },
      {
        id: "cb-95",
        name: "Zagueiro 95",
        position: "CB",
        overall: 95,
        nationality: "Brazil",
        originalClub: "C1",
      },
    ];
    const globalLobby = buildDraftRoomInitialState({
      scenario: createSampleScenario(),
      pool: threeClubPool,
      userClubId: "mil",
      nowMs: FIXED_NOW_MS,
      draftConfigOverride: {
        draftMode: "snake",
        clubOrderMode: "manual",
        positionCounts: {
          goalkeepers: 1,
          defenders: 1,
          midfielders: 0,
          forwards: 0,
        },
        overallRules: [
          { id: "band80", range: { min: 80, max: 84 }, quantity: 1 },
        ],
      },
      preAllocationsOverride: [
        // rma já tem 1 CB(95): só falta 1 GK e AINDA precisa de 1× 80–84 -> OBRIGADO a pegar GK(82)!
        {
          id: "pre-rma",
          playerId: "cb-95",
          name: "Zagueiro 95",
          positions: ["CB"],
          allocatedClubId: "rma",
          allocatedAt: "Real Madrid",
          overall: 95,
        },
        // bar já tem 1 GK(91) + precisa de 1 CB(82)? Não, pré-aloca bar com GK(91) e sem necessidade se só 2 clubes
      ],
    });
    // Com 2 clubes apenas (mil e rma), rma já tem CB(95) (só falta GK -> precisa do único GK-82!).
    // Portanto mil NÃO pode pegar CB(91), pois deixaria mil precisando de GK(82) também!
    const twoClubGlobalLobby = buildDraftRoomInitialState({
      scenario: createSampleScenario({
        clubs: createSampleScenario().clubs.slice(0, 2),
      }),
      pool: threeClubPool.slice(0, 6),
      userClubId: "mil",
      nowMs: FIXED_NOW_MS,
      draftConfigOverride: {
        draftMode: "snake",
        clubOrderMode: "manual",
        positionCounts: {
          goalkeepers: 1,
          defenders: 1,
          midfielders: 0,
          forwards: 0,
        },
        overallRules: [
          { id: "band80", range: { min: 80, max: 84 }, quantity: 1 },
        ],
      },
      preAllocationsOverride: [
        {
          id: "pre-rma",
          playerId: "cb-95",
          name: "Zagueiro 95",
          positions: ["CB"],
          allocatedClubId: "rma",
          allocatedAt: "Real Madrid",
          overall: 95,
        },
      ],
    });
    assert.ok(globalLobby.clubs.length === 3);
    const twoClubLive = startDraftRoom(
      twoClubGlobalLobby,
      OWNER_ACTOR,
      FIXED_NOW_MS + 1000,
    ).state;

    // No turno de mil: pegar CB(91) parece OK só para mil (há GK-82), mas trava a sala com rma!
    const blockedGlobal = validateDraftPick(twoClubLive, {
      clubId: "mil",
      playerId: "cb-91",
      nowMs: FIXED_NOW_MS + 2000,
    });
    assert.equal(blockedGlobal.valid, false);
    const globalErr = blockedGlobal.errors.find(
      (e) => e.code === "DRAFT_ROOM_GLOBAL_FEASIBILITY",
    );
    assert.ok(globalErr);
    const globalMsg = formatDraftRuleViolation(globalErr);
    assert.ok(globalMsg.title.length > 0 && globalMsg.detail.includes("80–84"));

    // Pegar CB(82) mantém a sala 100% factível (mil pega GK-90 depois, rma pega GK-82)!
    const okGlobal = validateDraftPick(twoClubLive, {
      clubId: "mil",
      playerId: "cb-82",
      nowMs: FIXED_NOW_MS + 2000,
    });
    assert.equal(okGlobal.valid, true);
  });

  it("rejeita operações de leilão fora do modo opening_auction, zera teto de clube cheio e evita '0 cota(s)' na formatação", () => {
    const pool = createSyntheticPool();
    const snakeLobby = buildDraftRoomInitialState({
      scenario: createSampleScenario(),
      pool,
      userClubId: "mil",
      nowMs: FIXED_NOW_MS,
      draftConfigOverride: {
        draftMode: "snake",
        positionCounts: {
          goalkeepers: 1,
          defenders: 1,
          midfielders: 0,
          forwards: 0,
        },
        overallRules: [],
      },
    });
    const snakeLive = startDraftRoom(
      snakeLobby,
      OWNER_ACTOR,
      FIXED_NOW_MS + 1000,
    ).state;

    const badNom = nominateAuctionPlayer(snakeLive, {
      clubId: snakeLive.schedule[0]!.clubId,
      playerId: pool[0]!.id,
      actor: OWNER_ACTOR,
      nowMs: FIXED_NOW_MS + 2000,
    });
    assert.equal(badNom.ok, false);
    assert.equal(badNom.code, "DRAFT_AUCTION_UNSUPPORTED_MODE");

    const badBid = validateOpeningAuctionBid(snakeLive, {
      clubId: snakeLive.schedule[0]!.clubId,
      amount: 5_000_000,
      nowMs: FIXED_NOW_MS + 2000,
    });
    assert.equal(badBid.valid, false);
    assert.ok(
      badBid.errors.some((e) => e.code === "DRAFT_AUCTION_UNSUPPORTED_MODE"),
    );

    const badSettle = settleOpeningAuctionLot(
      snakeLive,
      OWNER_ACTOR,
      FIXED_NOW_MS + 2000,
    );
    assert.equal(badSettle.ok, false);
    assert.equal(badSettle.code, "DRAFT_AUCTION_UNSUPPORTED_MODE");

    // Formatação sem blockingRuleMin/blockingRuleMax não pode exibir "0 cota(s)"
    const catOnlyLocal = formatDraftRuleViolation({
      code: "DRAFT_OVERALL_BAND_FEASIBILITY",
      severity: "error",
      messageKey: "draft.room.overall_band_feasibility",
      params: { blockingCategory: "GK", unmetSlots: 0 },
    });
    assert.equal(catOnlyLocal.detail.includes("0 cota"), false);
    assert.ok(catOnlyLocal.detail.includes("Goleiros"));

    const catOnlyGlobal = formatDraftRuleViolation({
      code: "DRAFT_ROOM_GLOBAL_FEASIBILITY",
      severity: "error",
      messageKey: "draft.room.global_feasibility",
      params: { blockingCategory: "FWD" },
    });
    assert.equal(catOnlyGlobal.detail.includes("0 cota"), false);
    assert.ok(catOnlyGlobal.detail.includes("Atacantes"));

    // Clube completo no Leilão de Abertura deve expor maxAllowedBid = 0
    const auctionLobby = buildDraftRoomInitialState({
      scenario: createSampleScenario({
        clubs: createSampleScenario().clubs.slice(0, 2),
      }),
      pool,
      userClubId: "mil",
      nowMs: FIXED_NOW_MS,
      draftConfigOverride: {
        draftMode: "opening_auction",
        positionCounts: {
          goalkeepers: 1,
          defenders: 0,
          midfielders: 0,
          forwards: 0,
        },
        overallRules: [],
      },
    });
    const auctionLive = startDraftRoom(
      auctionLobby,
      OWNER_ACTOR,
      FIXED_NOW_MS + 1000,
    ).state;
    const finalizedAuction = finalizeDraftRoom(
      auctionLive,
      OWNER_ACTOR,
      FIXED_NOW_MS + 2000,
    ).state;
    const completedSummaries = computeClubDraftSummaries(finalizedAuction);
    assert.equal(completedSummaries.length, 2);
    for (const summary of completedSummaries) {
      assert.equal(summary.totalPlayers, summary.targetPlayers);
      assert.equal(summary.maxAllowedBid, 0);
    }
  });
});

describe("draft-room-engine — navegação de abas antes e após encerramento", () => {
  it("usa Quadro de Picks como default sem ?tab apenas quando concluído e Mesa ao Vivo nos demais estados", () => {
    const cases: ReadonlyArray<{
      roomStatus: DraftRoomState["status"] | null;
      liveQueryTab: string | null | undefined;
      expected: "live" | "board" | "rosters" | "audit";
    }> = [
      { roomStatus: null, liveQueryTab: null, expected: "live" },
      { roomStatus: "lobby", liveQueryTab: null, expected: "live" },
      { roomStatus: "live", liveQueryTab: null, expected: "live" },
      { roomStatus: "paused", liveQueryTab: undefined, expected: "live" },
      { roomStatus: "completed", liveQueryTab: null, expected: "board" },
      { roomStatus: "completed", liveQueryTab: "invalida", expected: "board" },
      { roomStatus: "live", liveQueryTab: "invalida", expected: "live" },
      { roomStatus: "live", liveQueryTab: "audit", expected: "audit" },
    ];

    for (const testCase of cases) {
      assert.equal(
        resolveDraftRoomActiveTab({
          federationId: "fed-1",
          liveQueryTab: testCase.liveQueryTab,
          pendingTab: null,
          roomStatus: testCase.roomStatus,
        }),
        testCase.expected,
      );
    }
  });

  it("permite transitar livremente para qualquer uma das 4 abas quando o draft está concluído", () => {
    const allTabs = ["live", "board", "rosters", "audit"] as const;

    for (const targetTab of allTabs) {
      // Transição imediata (antes do searchParams atualizar após router.replace)
      assert.equal(
        resolveDraftRoomActiveTab({
          federationId: "fed-1",
          liveQueryTab: null,
          pendingTab: {
            federationId: "fed-1",
            tab: targetTab,
            previousQueryTab: null,
          },
          roomStatus: "completed",
        }),
        targetTab,
      );

      // Estado confirmado na URL (?tab=<targetTab>)
      assert.equal(
        resolveDraftRoomActiveTab({
          federationId: "fed-1",
          liveQueryTab: targetTab,
          pendingTab: null,
          roomStatus: "completed",
        }),
        targetTab,
      );
    }
  });

  it("isola pendingTab por federationId e prioriza liveQueryTab quando a URL já mudou", () => {
    // pendingTab de outra federação não vaza para fed-2
    assert.equal(
      resolveDraftRoomActiveTab({
        federationId: "fed-2",
        liveQueryTab: null,
        pendingTab: {
          federationId: "fed-1",
          tab: "audit",
          previousQueryTab: null,
        },
        roomStatus: "completed",
      }),
      "board",
    );

    // Quando a URL já mudou para ?tab=audit, um pendingTab antigo com previousQueryTab diferente é ignorado
    assert.equal(
      resolveDraftRoomActiveTab({
        federationId: "fed-1",
        liveQueryTab: "audit",
        pendingTab: {
          federationId: "fed-1",
          tab: "rosters",
          previousQueryTab: null,
        },
        roomStatus: "completed",
      }),
      "audit",
    );

    // Transição via pendingTab partindo de uma query inválida na URL
    assert.equal(
      resolveDraftRoomActiveTab({
        federationId: "fed-1",
        liveQueryTab: "invalida",
        pendingTab: {
          federationId: "fed-1",
          tab: "rosters",
          previousQueryTab: "invalida",
        },
        roomStatus: "completed",
      }),
      "rosters",
    );
  });
});
