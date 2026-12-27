import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  selectDefaultCatalogClubIds,
  selectDefaultCatalogPlayerIds,
} from "./default-player-pool";
import { resolveDraftPositionCategory } from "../draft/_components/draft-types";
import {
  getPositionCategory,
  getPlayerPositionStyle,
} from "../../../../../lib/utils";

describe("PES 6 native position resolution & default OPT catalog selection", () => {
  it("resolves all 12 canonical PES 6 binary positions to valid categories", () => {
    const expected: Record<string, string> = {
      GK: "GK",
      SW: "DEF",
      CB: "DEF",
      SB: "DEF",
      WB: "DEF",
      DM: "MID",
      CM: "MID",
      SM: "MID",
      AM: "MID",
      WF: "FWD",
      SS: "FWD",
      CF: "FWD",
    };

    for (const [pos, category] of Object.entries(expected)) {
      assert.equal(
        resolveDraftPositionCategory(pos),
        category,
        `draft-types ${pos}`,
      );
      assert.equal(getPositionCategory(pos), category, `utils ${pos}`);
      assert.notEqual(
        getPlayerPositionStyle(pos).bg,
        "bg-muted",
        `style for ${pos} should not fall back to muted`,
      );
    }
  });

  it("selects first 6 clubs (or fewer when catalog is smaller)", () => {
    assert.deepEqual(selectDefaultCatalogClubIds([]), []);
    const clubs = Array.from({ length: 10 }, (_, idx) => ({ id: String(idx) }));
    assert.deepEqual(selectDefaultCatalogClubIds(clubs), [
      "0",
      "1",
      "2",
      "3",
      "4",
      "5",
    ]);
  });

  it("SQD-OVR-01: selects a balanced initial player slice from a large real OPT catalog", () => {
    const positions = [
      "GK",
      "CB",
      "SB",
      "DM",
      "CM",
      "SM",
      "AM",
      "WF",
      "SS",
      "CF",
    ];
    const largePool = Array.from({ length: 1200 }, (_, idx) => {
      const ovr =
        idx < 120
          ? 90 + (idx % 6)
          : idx < 360
            ? 85 + (idx % 5)
            : idx < 720
              ? 80 + (idx % 5)
              : 70 + (idx % 10);
      return {
        id: String(idx + 1),
        position: positions[idx % positions.length]!,
        overall: ovr,
      };
    });

    const selected = selectDefaultCatalogPlayerIds(largePool);
    assert.equal(selected.length, 200);
    assert.equal(new Set(selected).size, 200);
  });

  it("SQD-OVR-01 / A03-11: faz fallback na faixa 1..99 por categoria quando todos os atletas do .opt têm OVR < 70", () => {
    const positions = ["GK", "CB", "SB", "CM", "DM", "AM", "CF", "SS"];
    const lowOvrPool = Array.from({ length: 500 }, (_, idx) => ({
      id: String(idx + 1),
      position: positions[idx % positions.length]!,
      overall: 35 + (idx % 30), // faixa 35..64 (zero jogadores >= 70)
    }));

    const selected = selectDefaultCatalogPlayerIds(lowOvrPool);
    assert.equal(selected.length, 200);

    const byId = new Map(lowOvrPool.map((player) => [player.id, player]));
    const counts = { GK: 0, DEF: 0, MID: 0, FWD: 0 };
    for (const id of selected) {
      const player = byId.get(id)!;
      const cat = resolveDraftPositionCategory(player.position)!;
      counts[cat] += 1;
    }

    assert.equal(counts.GK, 24);
    assert.equal(counts.DEF, 60);
    assert.equal(counts.MID, 76);
    assert.equal(counts.FWD, 40);
  });

  it("A03-11: não exclui IDs legados 166..175 em catálogos pequenos", () => {
    const smallPool = [
      { id: "166", position: "GK", overall: 65 },
      { id: "170", position: "CF", overall: 45 },
    ];
    assert.deepEqual(selectDefaultCatalogPlayerIds(smallPool), ["166", "170"]);
  });
});
