import assert from "node:assert/strict";
import { after, afterEach, before, describe, it } from "node:test";
import { installTestDom } from "../../../../../../scripts/test-dom";
import type { PositionCounts } from "./draft-setup-types";

let installedDom: ReturnType<typeof installTestDom> | null = null;
let cleanup: typeof import("@testing-library/react").cleanup;
let fireEvent: typeof import("@testing-library/react").fireEvent;
let render: typeof import("@testing-library/react").render;
let SquadStructure: typeof import("./squad-structure").SquadStructure;

before(async () => {
  installedDom = installTestDom(
    "https://thelegacy.local/app/federations/new/setup",
  );
  const testingLibrary = await import("@testing-library/react");
  cleanup = testingLibrary.cleanup;
  fireEvent = testingLibrary.fireEvent;
  render = testingLibrary.render;

  const mod = await import("./squad-structure");
  SquadStructure = mod.SquadStructure;
});

afterEach(() => {
  cleanup();
});

after(async () => {
  await installedDom?.teardown();
});

describe("SquadStructure (A04-13, A04-15, T01-09)", () => {
  it("A04-13 / T01-09: exibe exclusivamente as 12 posições canônicas do PES 6 (sem RB/LB/CDM/ST)", () => {
    const view = render(
      <SquadStructure
        positionCounts={{
          goalkeepers: 2,
          defenders: 6,
          midfielders: 8,
          forwards: 4,
        }}
        clubsCount={16}
        onIncrement={() => {}}
        onDecrement={() => {}}
        onSetPositionCount={() => {}}
        onApplyPreset={() => {}}
      />,
    );

    const text = view.container.textContent ?? "";
    assert.match(text, /SW, CB, SB, WB/);
    assert.match(text, /DM, CM, SM, AM/);
    assert.match(text, /WF, SS, CF/);
    assert.doesNotMatch(text, /\b(RB|LB|CDM|CAM|ST|RW|LW)\b/);
  });

  it("A04-15: permite apagar e digitar números multi-dígito via teclado sem clamp prematuro e reverte com Escape", () => {
    const updates: Array<[keyof PositionCounts, number]> = [];
    const view = render(
      <SquadStructure
        positionCounts={{
          goalkeepers: 2,
          defenders: 6,
          midfielders: 8,
          forwards: 4,
        }}
        clubsCount={16}
        onIncrement={() => {}}
        onDecrement={() => {}}
        onSetPositionCount={(pos, val) => {
          updates.push([pos, val]);
        }}
        onApplyPreset={() => {}}
      />,
    );

    const defendersInput = view.getByRole("spinbutton", {
      name: "defensores",
    }) as HTMLInputElement;
    assert.equal(defendersInput.value, "6");

    // Digitação dígito a dígito: limpa -> "1" -> "10" -> Enter (nenhum onChange intermediário)
    fireEvent.focus(defendersInput);
    fireEvent.change(defendersInput, { target: { value: "" } });
    assert.equal(defendersInput.value, "");
    assert.equal(updates.length, 0);

    fireEvent.change(defendersInput, { target: { value: "1" } });
    assert.equal(defendersInput.value, "1");
    assert.equal(updates.length, 0);

    fireEvent.change(defendersInput, { target: { value: "10" } });
    fireEvent.keyDown(defendersInput, { key: "Enter" });
    assert.deepEqual(updates, [["defenders", 10]]);

    // Escape cancela edição sem disparar callback
    fireEvent.focus(defendersInput);
    fireEvent.change(defendersInput, { target: { value: "99" } });
    fireEvent.keyDown(defendersInput, { key: "Escape" });
    assert.equal(updates.length, 1);
    assert.equal(defendersInput.value, "6");
  });
});
