import assert from "node:assert/strict";
import { after, afterEach, before, describe, it } from "node:test";
import { MAX_MONETARY_ENTRY_AMOUNT_NUMBER } from "@repo/contracts";
import { installTestDom } from "../scripts/test-dom";

let installedDom: ReturnType<typeof installTestDom> | null = null;
let cleanup: typeof import("@testing-library/react").cleanup;
let fireEvent: typeof import("@testing-library/react").fireEvent;
let render: typeof import("@testing-library/react").render;
let MonetaryInput: typeof import("@repo/ui/components/ui/monetary-input").MonetaryInput;
let parseMonetaryIntegerInput: typeof import("@repo/ui/components/ui/monetary-input").parseMonetaryIntegerInput;
let DynamicSlider: typeof import("@repo/ui/components/ui/dynamic-slider").DynamicSlider;

before(async () => {
  installedDom = installTestDom();
  const testingLibrary = await import("@testing-library/react");
  cleanup = testingLibrary.cleanup;
  fireEvent = testingLibrary.fireEvent;
  render = testingLibrary.render;

  const monetaryMod = await import("@repo/ui/components/ui/monetary-input");
  MonetaryInput = monetaryMod.MonetaryInput;
  parseMonetaryIntegerInput = monetaryMod.parseMonetaryIntegerInput;

  const sliderMod = await import("@repo/ui/components/ui/dynamic-slider");
  DynamicSlider = sliderMod.DynamicSlider;
});

afterEach(() => {
  cleanup();
});

after(async () => {
  await installedDom?.teardown();
});

describe("@repo/ui — MonetaryInput (FIN-LED-03, FIN-MOE-01)", () => {
  it("FIN-LED-03: parseia estritamente inteiros sem dividir por 100 e aplica clamping em BigInt até 1T", () => {
    assert.equal(parseMonetaryIntegerInput(""), null);
    assert.equal(parseMonetaryIntegerInput("abc"), null);
    assert.equal(parseMonetaryIntegerInput("1500"), 1500);
    assert.equal(parseMonetaryIntegerInput("1.500.000"), 1_500_000);
    assert.equal(
      parseMonetaryIntegerInput(String(MAX_MONETARY_ENTRY_AMOUNT_NUMBER)),
      MAX_MONETARY_ENTRY_AMOUNT_NUMBER,
    );
    assert.equal(
      parseMonetaryIntegerInput(String(MAX_MONETARY_ENTRY_AMOUNT_NUMBER + 1)),
      MAX_MONETARY_ENTRY_AMOUNT_NUMBER,
    );
    // Entrada maior que Number.MAX_SAFE_INTEGER (25 dígitos) clampa com segurança via BigInt
    assert.equal(
      parseMonetaryIntegerInput("9999999999999999999999999"),
      MAX_MONETARY_ENTRY_AMOUNT_NUMBER,
    );
    assert.equal(
      parseMonetaryIntegerInput("99999999999999", 1_000_000),
      1_000_000,
    );
  });

  it("FIN-LED-03 / FIN-MOE-01: exibe currencySymbol dinâmico com aria-hidden e emite valores inteiros no onChange", () => {
    const emitted: number[] = [];
    const view = render(
      <MonetaryInput
        aria-label="Orçamento inicial"
        aria-describedby="budget-help"
        currencySymbol="R$"
        prefixSign="+"
        suffix="/rodada"
        value={50_000_000}
        onChange={(next) => emitted.push(next)}
      />,
    );

    const symbolEl = view.getByText("R$");
    assert.equal(symbolEl.getAttribute("aria-hidden"), "true");
    const suffixEl = view.getByText("/rodada");
    assert.equal(suffixEl.getAttribute("aria-hidden"), "true");

    const input = view.getByRole("textbox", {
      name: "Orçamento inicial",
    }) as HTMLInputElement;
    assert.equal(input.value, "50.000.000");
    assert.equal(input.inputMode, "numeric");
    assert.equal(input.getAttribute("aria-describedby"), "budget-help");

    fireEvent.change(input, { target: { value: "12.500.000" } });
    fireEvent.change(input, { target: { value: "" } });
    assert.deepEqual(emitted, [12_500_000, 0]);
  });

  it("FIN-MOE-01: usa símbolo fallback '€', respeita invalid=true e NÃO trata aria-invalid='false' como erro", () => {
    const validView = render(
      <MonetaryInput
        aria-label="Lance válido"
        aria-invalid="false"
        currencySymbol="   "
        value={1000}
      />,
    );

    assert.ok(validView.getByText("€"));
    const validInput = validView.getByRole("textbox", { name: "Lance válido" });
    assert.equal(validInput.getAttribute("aria-invalid"), "false");

    cleanup();

    const invalidView = render(
      <MonetaryInput
        aria-label="Lance inválido"
        currencySymbol="€"
        invalid
        value={1000}
      />,
    );
    const invalidInput = invalidView.getByRole("textbox", {
      name: "Lance inválido",
    });
    assert.equal(invalidInput.getAttribute("aria-invalid"), "true");
  });
});

describe("@repo/ui — DynamicSlider (A04-15)", () => {
  const noop = () => undefined;

  it("A04-15: expõe aria-label acessível padrão em 2 thumbs (Valor mínimo / Valor máximo)", () => {
    const view = render(
      <DynamicSlider min={1} max={99} value={[60, 89]} onValueChange={noop} />,
    );

    const sliders = view.getAllByRole("slider");
    assert.equal(sliders.length, 2);
    assert.equal(sliders[0]?.getAttribute("aria-label"), "Valor mínimo");
    assert.equal(sliders[1]?.getAttribute("aria-label"), "Valor máximo");
  });

  it("A04-15: suporta thumbLabels customizados e fallback acessível quando thumbLabels contém espaços vazios", () => {
    const view = render(
      <DynamicSlider
        min={1}
        max={99}
        value={[70, 99]}
        onValueChange={noop}
        thumbLabels={["Overall mínimo", "   "]}
      />,
    );

    const sliders = view.getAllByRole("slider");
    assert.equal(sliders[0]?.getAttribute("aria-label"), "Overall mínimo");
    assert.equal(sliders[1]?.getAttribute("aria-label"), "Valor máximo");
  });

  it("A04-15: gera aria-label padrão coerente para 1 thumb ('Valor') e 3 thumbs ('Valor N')", () => {
    const singleView = render(
      <DynamicSlider min={1} max={99} value={[50]} onValueChange={noop} />,
    );
    const singleSliders = singleView.getAllByRole("slider");
    assert.equal(singleSliders.length, 1);
    assert.equal(singleSliders[0]?.getAttribute("aria-label"), "Valor");

    cleanup();

    const tripleView = render(
      <DynamicSlider
        min={1}
        max={99}
        value={[20, 50, 80]}
        onValueChange={noop}
      />,
    );
    const tripleSliders = tripleView.getAllByRole("slider");
    assert.equal(tripleSliders.length, 3);
    assert.equal(tripleSliders[0]?.getAttribute("aria-label"), "Valor 1");
    assert.equal(tripleSliders[1]?.getAttribute("aria-label"), "Valor 2");
    assert.equal(tripleSliders[2]?.getAttribute("aria-label"), "Valor 3");
  });
});
