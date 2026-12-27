import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { getPlayerPositionStyle, getPositionCategory } from "./utils";

describe("apps/web/lib/utils — Posições e aliases PES 6 (SQD-PLY-01, T01-09)", () => {
  it("SQD-PLY-01: resolve aliases oficiais PES 6 e pt-BR com normalização de caixa e espaços", () => {
    const cases: Array<[string, "GK" | "DEF" | "MID" | "FWD"]> = [
      ["GK", "GK"],
      ["gol", "GK"],
      ["CBT", "DEF"],
      [" cbt ", "DEF"],
      ["CWP", "DEF"],
      ["ASW", "DEF"],
      ["ZAG", "DEF"],
      ["LAT", "DEF"],
      ["LB", "DEF"],
      ["RB", "DEF"],
      ["LWB", "DEF"],
      ["RWB", "DEF"],
      ["LM", "MID"],
      [" lm ", "MID"],
      ["RM", "MID"],
      ["SMF", "MID"],
      ["DMF", "MID"],
      ["VOL", "MID"],
      ["CMF", "MID"],
      ["MC", "MID"],
      ["AMF", "MID"],
      ["MEI", "MID"],
      ["LW", "FWD"],
      ["RW", "FWD"],
      ["WG", "FWD"],
      ["PE", "FWD"],
      ["PD", "FWD"],
      ["SA", "FWD"],
      ["CA", "FWD"],
      ["ST", "FWD"],
    ];

    for (const [alias, expected] of cases) {
      assert.equal(getPositionCategory(alias), expected);
    }

    assert.equal(getPlayerPositionStyle(" lm ").text, "text-pos-midfielder");
    assert.equal(getPlayerPositionStyle("cbt").text, "text-pos-defender");
    assert.equal(getPlayerPositionStyle("ST").text, "text-pos-forward");
    assert.equal(getPlayerPositionStyle("GOL").text, "text-pos-goalkeeper");
  });

  it("SQD-PLY-01: rejeita sigla inexistente SWB e string vazia retornando estilo neutro (muted)", () => {
    const mutedStyle = {
      bg: "bg-muted",
      text: "text-muted-foreground",
      border: "",
    };
    assert.deepEqual(getPlayerPositionStyle("SWB"), mutedStyle);
    assert.deepEqual(getPlayerPositionStyle(""), mutedStyle);
    assert.deepEqual(getPlayerPositionStyle("   "), mutedStyle);
  });
});
