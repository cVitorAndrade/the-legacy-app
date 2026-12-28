import assert from "node:assert/strict";
import { after, afterEach, before, describe, it } from "node:test";
import { installTestDom } from "../../../../../../../scripts/test-dom";
import type { OverallDistributionRule } from "../draft-setup-types";
import type { Player } from "../player-selection-table/columns";

let installedDom: ReturnType<typeof installTestDom> | null = null;
let cleanup: typeof import("@testing-library/react").cleanup;
let fireEvent: typeof import("@testing-library/react").fireEvent;
let render: typeof import("@testing-library/react").render;
let waitFor: typeof import("@testing-library/react").waitFor;
let CreateOverallDistributionRuleModal: typeof import("./create-overall-distribution-rule-modal").CreateOverallDistributionRuleModal;

const SAMPLE_PLAYERS: Player[] = [
  { id: "p1", name: "Atleta 35", position: "CB", overall: 35, nationality: "BR", originalClub: "C" },
  { id: "p2", name: "Atleta 50", position: "CM", overall: 50, nationality: "BR", originalClub: "C" },
  { id: "p3", name: "Atleta 85", position: "CF", overall: 85, nationality: "BR", originalClub: "C" },
];

before(async () => {
  installedDom = installTestDom(
    "https://thelegacy.local/app/federations/new/setup",
  );
  const testingLibrary = await import("@testing-library/react");
  cleanup = testingLibrary.cleanup;
  fireEvent = testingLibrary.fireEvent;
  render = testingLibrary.render;
  waitFor = testingLibrary.waitFor;

  const mod = await import("./create-overall-distribution-rule-modal");
  CreateOverallDistributionRuleModal = mod.CreateOverallDistributionRuleModal;
});

afterEach(() => {
  cleanup();
});

after(async () => {
  await installedDom?.teardown();
});

describe("CreateOverallDistributionRuleModal (SQD-OVR-01, DRF-OVR-01, A04-03, A04-07, A04-08)", () => {
  it("SQD-OVR-01 / A04-03: permite criar regra na faixa 1..59 via inputs numéricos e exibe presets desde OVR 1", async () => {
    let created: { range: { min: number; max: number }; quantity: number } | null =
      null;

    const view = render(
      <CreateOverallDistributionRuleModal
        open={true}
        clubsCount={4}
        totalPlayersPerClub={20}
        allocatedSlots={0}
        existingRules={[]}
        selectedPlayers={SAMPLE_PLAYERS}
        onCreateRule={(range, quantity) => {
          created = { range, quantity };
        }}
      />,
    );

    assert.ok(view.getByRole("button", { name: /Comum \(1-74\)/i }));

    const minInput = view.getByRole("spinbutton", {
      name: "Overall mínimo",
    }) as HTMLInputElement;
    const maxInput = view.getByRole("spinbutton", {
      name: "Overall máximo",
    }) as HTMLInputElement;

    fireEvent.change(minInput, { target: { value: "15" } });
    fireEvent.change(maxInput, { target: { value: "55" } });

    const submitButton = view.getByRole("button", { name: /Criar Regra/i });
    assert.equal((submitButton as HTMLButtonElement).disabled, false);
    fireEvent.click(submitButton);

    await waitFor(() => {
      assert.deepEqual(created, { range: { min: 15, max: 55 }, quantity: 1 });
    });
  });

  it("DRF-OVR-01 / A04-07: bloqueia criação quando a faixa se sobrepõe a uma regra existente", () => {
    const existingRules: OverallDistributionRule[] = [
      { id: "r1", range: { min: 80, max: 89 }, quantity: 4 },
    ];
    let createdCalls = 0;

    const view = render(
      <CreateOverallDistributionRuleModal
        open={true}
        clubsCount={4}
        totalPlayersPerClub={20}
        allocatedSlots={4}
        existingRules={existingRules}
        selectedPlayers={SAMPLE_PLAYERS}
        onCreateRule={() => {
          createdCalls += 1;
        }}
      />,
    );

    // Default inicial [80, 89] cruza com existingRules[0]
    const alert = view.getByRole("alert");
    assert.match(alert.textContent ?? "", /Faixa sobreposta/i);

    const submitButton = view.getByRole("button", {
      name: /Criar Regra/i,
    }) as HTMLButtonElement;
    assert.equal(submitButton.disabled, true);
    fireEvent.click(submitButton);
    assert.equal(createdCalls, 0);

    // Ajustar para faixa disjunta 1..74 desbloqueia submit
    fireEvent.click(view.getByRole("button", { name: /Comum \(1-74\)/i }));
    assert.equal(submitButton.disabled, false);
  });

  it("A04-03 / A04-08: preserva faixa < 60 ao abrir em edição (sem clamp em 60) e exibe copy de cota mínima", () => {
    const editingRule: OverallDistributionRule = {
      id: "low-rule",
      range: { min: 12, max: 48 },
      quantity: 3,
    };

    const view = render(
      <CreateOverallDistributionRuleModal
        open={true}
        editingRule={editingRule}
        clubsCount={4}
        totalPlayersPerClub={20}
        allocatedSlots={3}
        existingRules={[editingRule]}
        selectedPlayers={SAMPLE_PLAYERS}
      />,
    );

    const minInput = view.getByRole("spinbutton", {
      name: "Overall mínimo",
    }) as HTMLInputElement;
    const maxInput = view.getByRole("spinbutton", {
      name: "Overall máximo",
    }) as HTMLInputElement;
    assert.equal(minInput.value, "12");
    assert.equal(maxInput.value, "48");
    assert.ok(view.getByText(/Mín\. atletas\/time/i));
    assert.ok(view.getByText(/livres \(qualquer OVR\)/i));
  });

  it("A04-03 / A04-15: permite apagar e digitar faixa dígito a dígito sem corromper o limite oposto e suporta Escape/aria-describedby", async () => {
    let created: { range: { min: number; max: number }; quantity: number } | null =
      null;

    const view = render(
      <CreateOverallDistributionRuleModal
        open={true}
        clubsCount={4}
        totalPlayersPerClub={20}
        allocatedSlots={0}
        existingRules={[{ id: "r1", range: { min: 80, max: 89 }, quantity: 2 }]}
        selectedPlayers={SAMPLE_PLAYERS}
        onCreateRule={(range, quantity) => {
          created = { range, quantity };
        }}
      />,
    );

    const minInput = view.getByRole("spinbutton", {
      name: "Overall mínimo",
    }) as HTMLInputElement;
    const maxInput = view.getByRole("spinbutton", {
      name: "Overall máximo",
    }) as HTMLInputElement;

    // Sobreposição inicial deve expor aria-invalid e aria-describedby apontando para o alerta
    const overlapAlert = view.getByRole("alert");
    assert.equal(minInput.getAttribute("aria-invalid"), "true");
    assert.equal(minInput.getAttribute("aria-describedby"), overlapAlert.id);

    // Edição dígito a dígito em Overall mínimo: limpa -> "2" -> "20" -> blur
    fireEvent.focus(minInput);
    fireEvent.change(minInput, { target: { value: "" } });
    assert.equal(minInput.value, "");
    assert.equal(maxInput.value, "89");

    fireEvent.change(minInput, { target: { value: "2" } });
    assert.equal(minInput.value, "2");
    assert.equal(maxInput.value, "89");

    fireEvent.change(minInput, { target: { value: "20" } });
    fireEvent.blur(minInput);
    assert.equal(minInput.value, "20");

    // Edição dígito a dígito em Overall máximo: limpa -> "5" (NÃO deve derrubar min para 5!) -> "55" -> Enter
    fireEvent.focus(maxInput);
    fireEvent.change(maxInput, { target: { value: "" } });
    assert.equal(minInput.value, "20");

    fireEvent.change(maxInput, { target: { value: "5" } });
    assert.equal(minInput.value, "20");

    fireEvent.change(maxInput, { target: { value: "55" } });
    fireEvent.keyDown(maxInput, { key: "Enter" });
    assert.equal(minInput.value, "20");
    assert.equal(maxInput.value, "55");

    // Escape cancela edição em andamento sem alterar o valor salvo
    fireEvent.focus(maxInput);
    fireEvent.change(maxInput, { target: { value: "99" } });
    fireEvent.keyDown(maxInput, { key: "Escape" });
    assert.equal(maxInput.value, "55");

    fireEvent.click(view.getByRole("button", { name: /Criar Regra/i }));
    await waitFor(() => {
      assert.deepEqual(created, { range: { min: 20, max: 55 }, quantity: 1 });
    });
  });
});
