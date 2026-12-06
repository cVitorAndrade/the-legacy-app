import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { Player } from "./player-selection-table/columns";
import { validateDraftSetup } from "./draft-setup-validation";

describe("draft-setup-validation — viabilidade conjunta Posição × Faixas de OVR no Passo 01", () => {
  it("bloqueia setup quando totais isolados passam mas Posição × OVR não possui solução conjunta", () => {
    const players: Player[] = [
      { id: "gk-1", name: "GK 1", position: "GK", overall: 85, nationality: "BR", originalClub: "C" },
      { id: "gk-2", name: "GK 2", position: "GK", overall: 86, nationality: "BR", originalClub: "C" },
      { id: "gk-3", name: "GK 3", position: "GK", overall: 87, nationality: "BR", originalClub: "C" },
      { id: "gk-4", name: "GK 4", position: "GK", overall: 88, nationality: "BR", originalClub: "C" },
      ...Array.from({ length: 22 }, (_, i) => ({
        id: `cb-${i + 1}`,
        name: `CB ${i + 1}`,
        position: "CB",
        overall: 70 + (i % 10),
        nationality: "BR",
        originalClub: "C",
      })),
    ];

    const summary = validateDraftSetup(
      {
        optStatus: "completed",
        optFileName: "KONAMI-WIN32PES6OPT",
        positionCounts: { goalkeepers: 2, defenders: 9, midfielders: 0, forwards: 0 },
        selectedClubIds: ["rma", "bar"],
        selectedPlayerIds: players.map((p) => p.id),
        overallRules: [{ id: "common", range: { min: 70, max: 79 }, quantity: 10 }],
        preAllocatedPlayers: [],
      },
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
    assert.equal(jointError.params?.clubsCount, 2);
    // Não deve exibir badges contraditórios de sucesso quando o cruzamento falha
    assert.equal(
      summary.checklist.some(
        (item) => item.id === "pos-all-ok" || item.id === "ovr-all-ok",
      ),
      false,
    );
  });

  it("reporta DRAFT_SETUP_INVALID_POSITIONS em vez de contar posição desconhecida como FWD", () => {
    const players: Player[] = [
      { id: "gk-1", name: "GK 1", position: "GK", overall: 85, nationality: "BR", originalClub: "C" },
      { id: "gk-2", name: "GK 2", position: "GK", overall: 84, nationality: "BR", originalClub: "C" },
      { id: "bad-1", name: "Bugado", position: "UNKNOWN_POS", overall: 88, nationality: "BR", originalClub: "C" },
      ...Array.from({ length: 20 }, (_, i) => ({
        id: `cb-${i + 1}`,
        name: `CB ${i + 1}`,
        position: "CB",
        overall: 78,
        nationality: "BR",
        originalClub: "C",
      })),
    ];

    const summary = validateDraftSetup(
      {
        optStatus: "completed",
        optFileName: "KONAMI-WIN32PES6OPT",
        positionCounts: { goalkeepers: 1, defenders: 10, midfielders: 0, forwards: 0 },
        selectedClubIds: ["rma", "bar"],
        selectedPlayerIds: players.map((p) => p.id),
        overallRules: [],
        preAllocatedPlayers: [],
      },
      players,
    );

    assert.equal(summary.isValid, false);
    const fwdRow = summary.positionRows.find((r) => r.category === "FWD");
    assert.equal(fwdRow?.available, 0);
    const invalidPosError = summary.checklist.find(
      (item) => item.id === "pool-invalid-positions",
    );
    assert.ok(invalidPosError);
    assert.equal(invalidPosError.code, "DRAFT_SETUP_INVALID_POSITIONS");
    assert.equal(invalidPosError.params?.count, 1);
  });

  it("aprova setup quando existe combinação válida conjunta Posição × OVR", () => {
    const players: Player[] = [
      { id: "gk-1", name: "GK 1", position: "GK", overall: 85, nationality: "BR", originalClub: "C" },
      { id: "gk-2", name: "GK 2", position: "GK", overall: 86, nationality: "BR", originalClub: "C" },
      { id: "gk-3", name: "GK 3", position: "GK", overall: 87, nationality: "BR", originalClub: "C" },
      { id: "gk-4", name: "GK 4", position: "GK", overall: 88, nationality: "BR", originalClub: "C" },
      ...Array.from({ length: 22 }, (_, i) => ({
        id: `cb-${i + 1}`,
        name: `CB ${i + 1}`,
        position: "CB",
        overall: 70 + (i % 10),
        nationality: "BR",
        originalClub: "C",
      })),
    ];

    const summary = validateDraftSetup(
      {
        optStatus: "completed",
        optFileName: "KONAMI-WIN32PES6OPT",
        positionCounts: { goalkeepers: 2, defenders: 9, midfielders: 0, forwards: 0 },
        selectedClubIds: ["rma", "bar"],
        selectedPlayerIds: players.map((p) => p.id),
        overallRules: [{ id: "common", range: { min: 70, max: 79 }, quantity: 9 }],
        preAllocatedPlayers: [],
      },
      players,
    );

    assert.equal(summary.isValid, true);
    assert.equal(
      summary.checklist.some((item) => item.id === "ovr-pos-joint-infeasible"),
      false,
    );
  });
});
