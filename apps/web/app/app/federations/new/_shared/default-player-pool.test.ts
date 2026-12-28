import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { resolveDraftPositionCategory } from "@repo/draft-core";
import {
  DEFAULT_INITIAL_CLUBS_COUNT,
  TARGET_LARGE_POOL_SIZE,
  TARGET_TOTAL_BY_CATEGORY,
  selectDefaultCatalogClubIds,
  selectDefaultCatalogPlayerIds,
} from "./default-player-pool";
import {
  getPositionCategory,
  getPlayerPositionStyle,
} from "../../../../../lib/utils";

describe("PES 6 native position resolution & default OPT catalog selection (A04-03, A04-05, SQD-OVR-01)", () => {
  it("T01-09: resolve todas as 12 posições canônicas PES 6 sem fallback SWB", () => {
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
        `draft-core ${pos}`,
      );
      assert.equal(getPositionCategory(pos), category, `utils ${pos}`);
      assert.notEqual(
        getPlayerPositionStyle(pos).bg,
        "bg-muted",
        `style for ${pos} should not fall back to muted`,
      );
    }

    assert.equal(resolveDraftPositionCategory("SWB"), null);
  });

  it("A04-05: seleciona por padrão 16 clubes iniciais (ou todos quando o catálogo tiver menos de 16)", () => {
    assert.equal(DEFAULT_INITIAL_CLUBS_COUNT, 16);
    assert.deepEqual(selectDefaultCatalogClubIds([]), []);

    const smallClubs = Array.from({ length: 10 }, (_, idx) => ({
      id: String(idx),
    }));
    assert.equal(selectDefaultCatalogClubIds(smallClubs).length, 10);

    const fullClubs = Array.from({ length: 40 }, (_, idx) => ({
      id: String(idx),
    }));
    const selected = selectDefaultCatalogClubIds(fullClubs);
    assert.equal(selected.length, 16);
    assert.equal(selected[0], "0");
    assert.equal(selected[15], "15");
  });

  it("SQD-OVR-01 / A04-05: seleciona fatia inicial de 360 atletas cobrindo 16 clubes × 20 + folga de mercado", () => {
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
    const largePool = Array.from({ length: 1600 }, (_, idx) => {
      const ovr =
        idx < 200
          ? 90 + (idx % 6)
          : idx < 600
            ? 80 + (idx % 10)
            : idx < 1000
              ? 75 + (idx % 5)
              : 50 + (idx % 25);
      return {
        id: String(idx + 1),
        position: positions[idx % positions.length]!,
        overall: ovr,
      };
    });

    const selected = selectDefaultCatalogPlayerIds(largePool);
    assert.equal(selected.length, TARGET_LARGE_POOL_SIZE);
    assert.equal(selected.length, 360);
    assert.equal(new Set(selected).size, 360);
  });

  it("SQD-OVR-01 / A03-11: faz fallback na faixa 1..99 por categoria quando todos os atletas do .opt têm OVR < 70", () => {
    const positions = ["GK", "CB", "SB", "CM", "DM", "AM", "CF", "SS"];
    const lowOvrPool = Array.from({ length: 800 }, (_, idx) => ({
      id: String(idx + 1),
      position: positions[idx % positions.length]!,
      overall: 35 + (idx % 30), // faixa 35..64 (zero jogadores >= 70)
    }));

    const selected = selectDefaultCatalogPlayerIds(lowOvrPool);
    assert.equal(selected.length, TARGET_LARGE_POOL_SIZE);

    const byId = new Map(lowOvrPool.map((player) => [player.id, player]));
    const counts = { GK: 0, DEF: 0, MID: 0, FWD: 0 };
    for (const id of selected) {
      const player = byId.get(id)!;
      const cat = resolveDraftPositionCategory(player.position)!;
      counts[cat] += 1;
    }

    assert.equal(counts.GK, TARGET_TOTAL_BY_CATEGORY.GK);
    assert.equal(counts.DEF, TARGET_TOTAL_BY_CATEGORY.DEF);
    assert.equal(counts.MID, TARGET_TOTAL_BY_CATEGORY.MID);
    assert.equal(counts.FWD, TARGET_TOTAL_BY_CATEGORY.FWD);
  });

  it("A03-11 / A04-03: não exclui IDs legados 166..175 em catálogos compactos", () => {
    const smallPool = [
      { id: "166", position: "GK", overall: 65 },
      { id: "170", position: "CF", overall: 45 },
    ];
    assert.deepEqual(selectDefaultCatalogPlayerIds(smallPool), ["166", "170"]);
  });
});
