import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  buildWavyBorderRayPath,
  CARD_FRAME_HEIGHT,
  CARD_FRAME_PAD,
  CARD_FRAME_WIDTH,
  SHIELD_CSS_CLIP_POLYGON,
  WAVY_BORDER_RAY_PRIMARY,
  WAVY_BORDER_RAY_SECONDARY,
  WAVY_CARD_INNER_PATH,
  WAVY_CARD_OUTLINE_PATH,
  WAVY_RAY_COMBINED_MASK_URI,
} from "./wavy-border-geometry";

function extractNumbers(pathData: string): number[] {
  return (pathData.match(/-?\d+(?:\.\d+)?/g) ?? []).map(Number);
}

describe("wavy-border-geometry (wide shield + GPU masks)", () => {
  it("emits valid closed shield outline, inner hairline, and wavy ray SVG paths without NaN or Infinity", () => {
    for (const [label, path] of [
      ["WAVY_CARD_OUTLINE_PATH", WAVY_CARD_OUTLINE_PATH],
      ["WAVY_CARD_INNER_PATH", WAVY_CARD_INNER_PATH],
      ["WAVY_BORDER_RAY_PRIMARY", WAVY_BORDER_RAY_PRIMARY],
      ["WAVY_BORDER_RAY_SECONDARY", WAVY_BORDER_RAY_SECONDARY],
    ] as const) {
      assert.ok(path.startsWith("M "), `${label} starts with M`);
      assert.ok(path.endsWith(" Z"), `${label} ends with Z`);
      assert.equal(path.includes("NaN"), false, `${label} has no NaN`);
      assert.equal(path.includes("Infinity"), false, `${label} has no Infinity`);
    }
  });

  it("generates a valid CSS polygon clip-path strictly inside [0%, 100%]", () => {
    assert.ok(SHIELD_CSS_CLIP_POLYGON.startsWith("polygon("));
    assert.ok(SHIELD_CSS_CLIP_POLYGON.endsWith(")"));

    const percentages = extractNumbers(SHIELD_CSS_CLIP_POLYGON);
    assert.ok(percentages.length >= 40);
    assert.equal(percentages.length % 2, 0);

    for (const pct of percentages) {
      assert.ok(pct >= 0 && pct <= 100, `Percentage out of [0,100]: ${pct}`);
    }
  });

  it("keeps wavy ray paths strictly inside the padded shield viewBox and builds valid GPU SVG mask data URIs", () => {
    const minX = -CARD_FRAME_PAD;
    const maxX = CARD_FRAME_WIDTH + CARD_FRAME_PAD;
    const minY = -CARD_FRAME_PAD;
    const maxY = CARD_FRAME_HEIGHT + CARD_FRAME_PAD;

    for (const [label, path] of [
      ["WAVY_BORDER_RAY_PRIMARY", WAVY_BORDER_RAY_PRIMARY],
      ["WAVY_BORDER_RAY_SECONDARY", WAVY_BORDER_RAY_SECONDARY],
    ] as const) {
      const nums = extractNumbers(path);
      assert.ok(nums.length > 100);
      assert.equal(nums.length % 2, 0);

      for (let i = 0; i < nums.length; i += 2) {
        const x = nums[i]!;
        const y = nums[i + 1]!;
        assert.ok(
          x >= minX && x <= maxX,
          `${label} x=${x} out of [${minX}, ${maxX}]`,
        );
        assert.ok(
          y >= minY && y <= maxY,
          `${label} y=${y} out of [${minY}, ${maxY}]`,
        );
      }
    }

    assert.ok(WAVY_RAY_COMBINED_MASK_URI.startsWith('url("data:image/svg+xml,'));
    assert.ok(WAVY_RAY_COMBINED_MASK_URI.includes("stroke-opacity"));
  });

  it("generates distinct deterministic wavy ray paths for different wave parameters", () => {
    const a1 = buildWavyBorderRayPath({
      sampleCount: 96,
      amplitude: 3.1,
      primaryWaves: 14,
      secondaryWaves: 25,
      phaseOffset: 0.35,
    });
    const a2 = buildWavyBorderRayPath({
      sampleCount: 96,
      amplitude: 3.1,
      primaryWaves: 14,
      secondaryWaves: 25,
      phaseOffset: 0.35,
    });
    const b = buildWavyBorderRayPath({
      sampleCount: 96,
      amplitude: 2.5,
      primaryWaves: 19,
      secondaryWaves: 31,
      phaseOffset: 2.2,
    });

    assert.equal(a1, a2);
    assert.notEqual(a1, b);
  });
});
