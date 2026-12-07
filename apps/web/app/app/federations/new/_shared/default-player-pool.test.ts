import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  selectDefaultCatalogClubIds,
  selectDefaultCatalogPlayerIds,
} from "./default-player-pool";
import { resolveDraftPositionCategory } from "../draft/_components/draft-types";
import { getPositionCategory, getPlayerPositionStyle } from "../../../../../lib/utils";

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
      assert.equal(resolveDraftPositionCategory(pos), category, `draft-types ${pos}`);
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

  it("selects a balanced initial player slice from a large real OPT catalog", () => {
    const positions = ["GK", "CB", "SB", "DM", "CM", "SM", "AM", "WF", "SS", "CF"];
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
});
