import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { Player } from "./player-selection-table/columns";
import {
  validateDraftSetup,
  type DraftSetupValidationInput,
} from "./draft-setup-validation";

function buildBalancedPool(options?: {
  gkOveralls?: number[];
  defOveralls?: number[];
  midOveralls?: number[];
  fwdOveralls?: number[];
}): Player[] {
  const gkOveralls = options?.gkOveralls ?? [88, 86, 84, 82, 78, 76];
  const defOveralls = options?.defOveralls ?? [
    92, 91, 88, 87, 85, 84, 82, 81, 78, 77, 74, 72, 68, 65,
  ];
  const midOveralls = options?.midOveralls ?? [
    94, 93, 91, 90, 88, 87, 85, 84, 82, 81, 79, 78, 76, 75, 72, 70, 66, 62,
  ];
  const fwdOveralls = options?.fwdOveralls ?? [
    95, 92, 89, 86, 83, 80, 77, 74, 70, 64,
  ];

  const players: Player[] = [];
  gkOveralls.forEach((ovr, i) =>
    players.push({
      id: `gk-${i + 1}`,
      name: `GK ${i + 1}`,
      position: "GK",
      overall: ovr,
      nationality: "Brazil",
      originalClub: "PES United",
    }),
  );
  defOveralls.forEach((ovr, i) =>
    players.push({
      id: `def-${i + 1}`,
      name: `DEF ${i + 1}`,
      position: "CB",
      overall: ovr,
      nationality: "Brazil",
      originalClub: "PES United",
    }),
  );
  midOveralls.forEach((ovr, i) =>
    players.push({
      id: `mid-${i + 1}`,
      name: `MID ${i + 1}`,
      position: "CM",
      overall: ovr,
      nationality: "Brazil",
      originalClub: "PES United",
    }),
  );
  fwdOveralls.forEach((ovr, i) =>
    players.push({
      id: `fwd-${i + 1}`,
      name: `FWD ${i + 1}`,
      position: "CF",
      overall: ovr,
      nationality: "Brazil",
      originalClub: "PES United",
    }),
  );

  return players;
}

function makeBaseInput(
  players: Player[],
  overrides?: Partial<DraftSetupValidationInput>,
): DraftSetupValidationInput {
  return {
    optSnapshotId: "550e8400-e29b-41d4-a716-446655440000",
    optStatus: "completed",
    optFileName: "KONAMI-WIN32PES6OPT",
    positionCounts: {
      goalkeepers: 2,
      defenders: 6,
      midfielders: 8,
      forwards: 4,
    },
    selectedClubIds: ["rma", "bar"],
    selectedPlayerIds: players.map((p) => p.id),
    overallRules: [
      { id: "ovr-elite", range: { min: 90, max: 99 }, quantity: 2 },
      { id: "ovr-great", range: { min: 80, max: 89 }, quantity: 6 },
      { id: "ovr-good", range: { min: 75, max: 79 }, quantity: 4 },
      { id: "ovr-common", range: { min: 1, max: 74 }, quantity: 4 },
    ],
    preAllocatedPlayers: [],
    ...overrides,
  };
}

describe("draft-setup-validation — regras do Passo 01 (A04-03..A04-09, T01-06/08/09)", () => {
  it("DRF-VAL-01: preenche contrato completo RuleViolation (code, messageKey, params, path) em 100% dos itens do checklist", () => {
    const players = buildBalancedPool();
    const summary = validateDraftSetup(makeBaseInput(players), players);

    assert.equal(summary.isValid, true);
    assert.ok(summary.checklist.length > 0);
    for (const item of summary.checklist) {
      assert.ok(item.code.length > 0, `item ${item.id} sem code`);
      assert.ok(item.messageKey.length > 0, `item ${item.id} sem messageKey`);
      assert.equal(typeof item.params, "object");
      assert.ok(item.path.length > 0, `item ${item.id} sem path`);
    }
  });

  it("DRF-QUO-01 / A04-06: exige >= 1 atleta por setor e tamanho total entre 11 e 32 (limites exatos 10/11/32/33)", () => {
    const players = buildBalancedPool({
      gkOveralls: Array.from({ length: 10 }, () => 82),
      defOveralls: Array.from({ length: 30 }, () => 82),
      midOveralls: Array.from({ length: 30 }, () => 82),
      fwdOveralls: Array.from({ length: 20 }, () => 82),
    });

    // Setor zerado (midfielders = 0) bloqueia mesmo com soma >= 11
    const zeroSector = validateDraftSetup(
      makeBaseInput(players, {
        positionCounts: {
          goalkeepers: 2,
          defenders: 9,
          midfielders: 0,
          forwards: 1,
        },
        overallRules: [],
      }),
      players,
    );
    assert.equal(zeroSector.isValid, false);
    assert.ok(
      zeroSector.checklist.some(
        (item) =>
          item.code === "DRAFT_SETUP_SECTOR_MIN" && item.severity === "error",
      ),
    );

    // Total = 10 (< 11) bloqueia
    const size10 = validateDraftSetup(
      makeBaseInput(players, {
        positionCounts: {
          goalkeepers: 1,
          defenders: 3,
          midfielders: 4,
          forwards: 2,
        },
        overallRules: [],
      }),
      players,
    );
    assert.equal(size10.isValid, false);
    assert.ok(
      size10.checklist.some((item) => item.code === "DRAFT_SETUP_SQUAD_SIZE"),
    );

    // Total = 11 (limite inferior válido) aprova
    const size11 = validateDraftSetup(
      makeBaseInput(players, {
        positionCounts: {
          goalkeepers: 1,
          defenders: 4,
          midfielders: 4,
          forwards: 2,
        },
        overallRules: [],
      }),
      players,
    );
    assert.equal(size11.isValid, true);

    // Total = 32 (limite superior válido) aprova
    const size32 = validateDraftSetup(
      makeBaseInput(players, {
        positionCounts: {
          goalkeepers: 3,
          defenders: 10,
          midfielders: 12,
          forwards: 7,
        },
        overallRules: [],
      }),
      players,
    );
    assert.equal(size32.isValid, true);

    // Total = 33 (> 32) bloqueia
    const size33 = validateDraftSetup(
      makeBaseInput(players, {
        positionCounts: {
          goalkeepers: 3,
          defenders: 11,
          midfielders: 12,
          forwards: 7,
        },
        overallRules: [],
      }),
      players,
    );
    assert.equal(size33.isValid, false);
    assert.ok(
      size33.checklist.some((item) => item.code === "DRAFT_SETUP_SQUAD_SIZE"),
    );
  });

  it("A04-06: bloqueia quando optSnapshotId é null ou catálogo está vazio", () => {
    const players = buildBalancedPool();
    const noSnapshot = validateDraftSetup(
      makeBaseInput(players, { optSnapshotId: null, optStatus: "idle" }),
      players,
    );
    assert.equal(noSnapshot.isValid, false);
    assert.ok(
      noSnapshot.checklist.some(
        (item) =>
          item.code === "DRAFT_SETUP_OPT_REQUIRED" && item.severity === "error",
      ),
    );
  });

  it("A04-09: usa estado neutro awaiting_clubs quando clubsCount < 2 (sem falsos positivos 100% / OK)", () => {
    const players = buildBalancedPool();
    for (const clubIds of [[], ["rma"]]) {
      const summary = validateDraftSetup(
        makeBaseInput(players, { selectedClubIds: clubIds }),
        players,
      );
      assert.equal(summary.isValid, false);
      assert.ok(
        summary.checklist.some((item) => item.code === "DRAFT_SETUP_CLUBS_MIN"),
      );
      assert.ok(
        summary.positionRows.every(
          (row) => row.status === "awaiting_clubs" && row.coveragePct === 0,
        ),
      );
      assert.ok(
        summary.overallRows.every(
          (row) => row.isAwaitingClubs === true && row.coveragePct === 0,
        ),
      );
      assert.equal(
        summary.checklist.some(
          (item) => item.id === "pos-all-ok" || item.id === "ovr-all-ok",
        ),
        false,
      );
    }
  });

  it("SQD-OVR-01 / DRF-OVR-01 / A04-03 / A04-07 / T01-08: aceita faixas 1..59 e bloqueia sobreposição, faixa invertida e rule.id duplicado", () => {
    const lowOvrPlayers = buildBalancedPool({
      gkOveralls: [45, 42, 38, 35, 30, 28],
      defOveralls: [55, 52, 50, 48, 45, 42, 40, 38, 35, 32, 30, 25, 22, 20],
      midOveralls: [58, 56, 54, 52, 50, 48, 46, 44, 42, 40, 38, 36, 34, 32, 30, 28, 26, 24],
      fwdOveralls: [59, 57, 53, 49, 45, 41, 37, 33, 29, 21],
    });

    const lowValid = validateDraftSetup(
      makeBaseInput(lowOvrPlayers, {
        overallRules: [
          { id: "amador-top", range: { min: 40, max: 59 }, quantity: 6 },
          { id: "amador-base", range: { min: 1, max: 39 }, quantity: 6 },
        ],
      }),
      lowOvrPlayers,
    );
    assert.equal(lowValid.isValid, true);
    assert.deepEqual(lowValid.catalogOvrBounds, { min: 20, max: 59 });

    // Sobreposição -> erro bloqueante
    const overlap = validateDraftSetup(
      makeBaseInput(lowOvrPlayers, {
        overallRules: [
          { id: "r1", range: { min: 30, max: 59 }, quantity: 4 },
          { id: "r2", range: { min: 45, max: 55 }, quantity: 2 },
        ],
      }),
      lowOvrPlayers,
    );
    assert.equal(overlap.isValid, false);
    assert.ok(
      overlap.checklist.some(
        (item) =>
          item.code === "DRAFT_OVERALL_RULE_OVERLAP" &&
          item.severity === "error",
      ),
    );

    // Faixa invertida / quantidade <= 0 -> erro bloqueante
    const inverted = validateDraftSetup(
      makeBaseInput(lowOvrPlayers, {
        overallRules: [{ id: "bad", range: { min: 55, max: 40 }, quantity: 0 }],
      }),
      lowOvrPlayers,
    );
    assert.equal(inverted.isValid, false);
    assert.ok(
      inverted.checklist.some(
        (item) =>
          item.code === "DRAFT_OVERALL_RULE_INVALID" &&
          item.severity === "error",
      ),
    );

    // IDs duplicados -> erro bloqueante (T01-08)
    const duplicateId = validateDraftSetup(
      makeBaseInput(lowOvrPlayers, {
        overallRules: [
          { id: "dup", range: { min: 1, max: 35 }, quantity: 2 },
          { id: "dup", range: { min: 36, max: 59 }, quantity: 2 },
        ],
      }),
      lowOvrPlayers,
    );
    assert.equal(duplicateId.isValid, false);
    assert.ok(
      duplicateId.checklist.some(
        (item) =>
          item.code === "DRAFT_OVERALL_RULE_DUPLICATE_ID" &&
          item.severity === "error",
      ),
    );

    // Regra fora do range real do .opt expõe incompatibleOverallRuleIds e o range real na descrição (A04-10)
    const incompatible = validateDraftSetup(
      makeBaseInput(lowOvrPlayers, {
        overallRules: [{ id: "elite", range: { min: 90, max: 99 }, quantity: 2 }],
      }),
      lowOvrPlayers,
    );
    assert.equal(incompatible.isValid, false);
    assert.deepEqual(incompatible.incompatibleOverallRuleIds, ["elite"]);
    const shortageItem = incompatible.checklist.find(
      (item) => item.id === "ovr-shortage-elite",
    );
    assert.match(shortageItem?.description ?? "", /OVR 20–59/);
  });

  it("A04-04 / T01-06: pré-alocações em clube inativo, fora da base ou duplicadas são erro bloqueante e usam atributos reais do catálogo", () => {
    const players = buildBalancedPool();
    const summary = validateDraftSetup(
      makeBaseInput(players, {
        selectedPlayerIds: players
          .filter((p) => p.id !== "fwd-1")
          .map((p) => p.id),
        preAllocatedPlayers: [
          {
            id: "a1",
            playerId: "mid-1",
            name: "MID 1",
            positions: ["CM"],
            allocatedClubId: "clube-inativo",
            allocatedAt: "Clube Inativo",
            overall: 94,
          },
          {
            id: "a2",
            playerId: "fwd-1", // fora da base selecionada
            name: "FWD 1",
            positions: ["CF"],
            allocatedClubId: "rma",
            allocatedAt: "Real Madrid",
            overall: 95,
          },
          {
            id: "a3",
            playerId: "def-1",
            name: "DEF 1",
            positions: ["CB"],
            allocatedClubId: "rma",
            allocatedAt: "Real Madrid",
            overall: 92,
          },
          {
            id: "a4",
            playerId: "def-1", // playerId duplicado
            name: "DEF 1",
            positions: ["CB"],
            allocatedClubId: "bar",
            allocatedAt: "Barcelona",
            overall: 92,
          },
        ],
      }),
      players,
    );

    assert.equal(summary.isValid, false);
    assert.ok(
      summary.checklist.some(
        (item) =>
          item.code === "DRAFT_PREALLOC_INACTIVE_CLUB" &&
          item.severity === "error",
      ),
    );
    assert.ok(
      summary.checklist.some(
        (item) =>
          item.code === "DRAFT_PREALLOC_OUTSIDE_POOL" &&
          item.severity === "error",
      ),
    );
    assert.ok(
      summary.checklist.some(
        (item) =>
          item.code === "DRAFT_PREALLOC_DUPLICATE_PLAYER" &&
          item.severity === "error",
      ),
    );
  });

  it("DRF-OVR-01 / A04-08: permite pré-alocação acima da cota mínima quando há vagas livres de OVR e excedente global, bloqueando quando esgota vagas livres ou excedente global", () => {
    const players = buildBalancedPool({
      // 8 jogadores >= 90 para 2 clubes com cota mínima 2 (4 comprometidos + 4 excedentes globais)
      gkOveralls: [88, 86, 84, 82, 78, 76],
      defOveralls: [92, 91, 88, 87, 85, 84, 82, 81, 78, 77, 74, 72, 68, 65],
      midOveralls: [94, 93, 91, 90, 88, 87, 85, 84, 82, 81, 79, 78, 76, 75, 72, 70, 66, 62],
      fwdOveralls: [95, 92, 89, 86, 83, 80, 77, 74, 70, 64],
    });

    // 3 atletas 90+ no mesmo clube (cota mínima = 2, vagas livres = 4, excedente global = 4) -> VÁLIDO!
    const validWithExcess = validateDraftSetup(
      makeBaseInput(players, {
        preAllocatedPlayers: [
          {
            id: "a1",
            playerId: "def-1",
            name: "DEF 1",
            positions: ["CB"],
            allocatedClubId: "rma",
            allocatedAt: "Real Madrid",
            overall: 92,
          },
          {
            id: "a2",
            playerId: "mid-1",
            name: "MID 1",
            positions: ["CM"],
            allocatedClubId: "rma",
            allocatedAt: "Real Madrid",
            overall: 94,
          },
          {
            id: "a3",
            playerId: "fwd-1",
            name: "FWD 1",
            positions: ["CF"],
            allocatedClubId: "rma",
            allocatedAt: "Real Madrid",
            overall: 95,
          },
        ],
      }),
      players,
    );
    assert.equal(validWithExcess.isValid, true);
    assert.equal(
      validWithExcess.checklist.some(
        (item) => item.code === "DRAFT_PREALLOC_QUOTA_EXCEEDED",
      ),
      false,
    );

    // Excedendo vagas livres (regras somando 20/20 -> 0 vagas livres; 3º 90+ no mesmo clube bloqueia!)
    const noFreeSlots = validateDraftSetup(
      makeBaseInput(players, {
        overallRules: [
          { id: "ovr-elite", range: { min: 90, max: 99 }, quantity: 2 },
          { id: "ovr-great", range: { min: 80, max: 89 }, quantity: 6 },
          { id: "ovr-good", range: { min: 75, max: 79 }, quantity: 6 },
          { id: "ovr-common", range: { min: 1, max: 74 }, quantity: 6 },
        ],
        preAllocatedPlayers: [
          {
            id: "a1",
            playerId: "def-1",
            name: "DEF 1",
            positions: ["CB"],
            allocatedClubId: "rma",
            allocatedAt: "Real Madrid",
            overall: 92,
          },
          {
            id: "a2",
            playerId: "mid-1",
            name: "MID 1",
            positions: ["CM"],
            allocatedClubId: "rma",
            allocatedAt: "Real Madrid",
            overall: 94,
          },
          {
            id: "a3",
            playerId: "fwd-1",
            name: "FWD 1",
            positions: ["CF"],
            allocatedClubId: "rma",
            allocatedAt: "Real Madrid",
            overall: 95,
          },
        ],
      }),
      players,
    );
    assert.equal(noFreeSlots.isValid, false);
    assert.ok(
      noFreeSlots.checklist.some(
        (item) => item.code === "DRAFT_PREALLOC_QUOTA_EXCEEDED",
      ),
    );

    // Sem excedente global na pool (exatamente 4 atletas 90+ para 2 clubes × mín. 2; rma pegando 3 quebra globalSurplus)
    const tightElitePlayers = buildBalancedPool({
      gkOveralls: [88, 86, 84, 82, 78, 76],
      defOveralls: [92, 88, 87, 86, 85, 84, 82, 81, 78, 77, 74, 72, 68, 65],
      midOveralls: [94, 93, 88, 87, 86, 85, 84, 83, 82, 81, 79, 78, 76, 75, 72, 70, 66, 62],
      fwdOveralls: [95, 89, 88, 86, 83, 80, 77, 74, 70, 64],
    });
    const noGlobalSurplus = validateDraftSetup(
      makeBaseInput(tightElitePlayers, {
        preAllocatedPlayers: [
          {
            id: "a1",
            playerId: "def-1",
            name: "DEF 1",
            positions: ["CB"],
            allocatedClubId: "rma",
            allocatedAt: "Real Madrid",
            overall: 92,
          },
          {
            id: "a2",
            playerId: "mid-1",
            name: "MID 1",
            positions: ["CM"],
            allocatedClubId: "rma",
            allocatedAt: "Real Madrid",
            overall: 94,
          },
          {
            id: "a3",
            playerId: "fwd-1",
            name: "FWD 1",
            positions: ["CF"],
            allocatedClubId: "rma",
            allocatedAt: "Real Madrid",
            overall: 95,
          },
        ],
      }),
      tightElitePlayers,
    );
    assert.equal(noGlobalSurplus.isValid, false);
    assert.ok(
      noGlobalSurplus.checklist.some(
        (item) => item.code === "DRAFT_PREALLOC_QUOTA_EXCEEDED",
      ),
    );
  });

  it("DRF-VIA-02: bloqueia setup quando totais isolados passam mas Posição × OVR não possui solução conjunta", () => {
    const players: Player[] = [
      { id: "gk-1", name: "GK 1", position: "GK", overall: 85, nationality: "BR", originalClub: "C" },
      { id: "gk-2", name: "GK 2", position: "GK", overall: 86, nationality: "BR", originalClub: "C" },
      { id: "gk-3", name: "GK 3", position: "GK", overall: 87, nationality: "BR", originalClub: "C" },
      { id: "gk-4", name: "GK 4", position: "GK", overall: 88, nationality: "BR", originalClub: "C" },
      ...Array.from({ length: 16 }, (_, i) => ({
        id: `cb-${i + 1}`,
        name: `CB ${i + 1}`,
        position: "CB",
        overall: 70 + (i % 10),
        nationality: "BR",
        originalClub: "C",
      })),
      { id: "cm-1", name: "CM 1", position: "CM", overall: 75, nationality: "BR", originalClub: "C" },
      { id: "cm-2", name: "CM 2", position: "CM", overall: 76, nationality: "BR", originalClub: "C" },
      { id: "cf-1", name: "CF 1", position: "CF", overall: 77, nationality: "BR", originalClub: "C" },
      { id: "cf-2", name: "CF 2", position: "CF", overall: 78, nationality: "BR", originalClub: "C" },
    ];

    // 2 clubes × (2 GK, 7 DEF, 1 MID, 1 FWD) = 11/clube; exige 10 na faixa 70..79, mas todos os GKs são 85..88
    const summary = validateDraftSetup(
      makeBaseInput(players, {
        positionCounts: {
          goalkeepers: 2,
          defenders: 7,
          midfielders: 1,
          forwards: 1,
        },
        overallRules: [{ id: "common", range: { min: 70, max: 79 }, quantity: 10 }],
      }),
      players,
    );

    assert.equal(summary.isValid, false);
    const jointError = summary.checklist.find(
      (item) =>
        item.id === "ovr-pos-joint-infeasible" && item.severity === "error",
    );
    assert.ok(jointError);
    assert.equal(jointError.code, "DRAFT_POSITION_OVERALL_JOINT_INFEASIBLE");
    assert.equal(
      jointError.messageKey,
      "draft.setup.position_overall_joint_infeasible",
    );
    assert.equal(jointError.params.clubsCount, 2);
    assert.equal(
      summary.checklist.some(
        (item) => item.id === "pos-all-ok" || item.id === "ovr-all-ok",
      ),
      false,
    );
  });

  it("DRF-VAL-01 / A04-08: reporta DRAFT_SETUP_INVALID_POSITIONS em vez de contar posição desconhecida como FWD", () => {
    const players = [
      ...buildBalancedPool(),
      {
        id: "bad-1",
        name: "Bugado",
        position: "SWB",
        overall: 88,
        nationality: "BR",
        originalClub: "C",
      },
    ];

    const summary = validateDraftSetup(makeBaseInput(players), players);

    assert.equal(summary.isValid, false);
    const invalidPosError = summary.checklist.find(
      (item) => item.id === "pool-invalid-positions",
    );
    assert.ok(invalidPosError);
    assert.equal(invalidPosError.code, "DRAFT_SETUP_INVALID_POSITIONS");
    assert.equal(invalidPosError.params.count, 1);
  });
});
