import assert from "node:assert/strict";
import { after, afterEach, before, describe, it } from "node:test";
import { installTestDom } from "../../../../../../scripts/test-dom";
import { simulateBalancedDraft } from "./draft-engine";
import {
  createInitialDraftConfig,
  type DraftSetupContext,
} from "./draft-types";

let installedDom: ReturnType<typeof installTestDom> | null = null;
let cleanup: typeof import("@testing-library/react").cleanup;
let render: typeof import("@testing-library/react").render;
let fireEvent: typeof import("@testing-library/react").fireEvent;
let screen: typeof import("@testing-library/react").screen;
let DraftSimulatorSection: typeof import("./draft-simulator-section").DraftSimulatorSection;

before(async () => {
  installedDom = installTestDom(
    "https://thelegacy.local/app/federations/new/draft",
  );
  const rtl = await import("@testing-library/react");
  cleanup = rtl.cleanup;
  render = rtl.render;
  fireEvent = rtl.fireEvent;
  screen = rtl.screen;
  ({ DraftSimulatorSection } = await import("./draft-simulator-section"));
});

afterEach(() => {
  cleanup();
});

after(async () => {
  await installedDom?.teardown();
});

function buildLargeSurplusFixture() {
  // 2 clubes × 11 vagas = 22 alocados + 1.500 excedentes na Pool Excedente
  const players = Array.from({ length: 1_522 }, (_, i) => ({
    id: `ply-${i + 1}`,
    name: `Atleta Pool ${i + 1}`,
    nationality: "Brasil",
    originalClub: "Clube Base",
    overall: 70 + (i % 20),
    position:
      i % 4 === 0 ? "GK" : i % 4 === 1 ? "CB" : i % 4 === 2 ? "CMF" : "CF",
  }));

  const club1 = {
    id: "c1",
    name: "Clube A",
    abbreviation: "CLA",
    logoUrl: "",
    divisionId: "div-1",
  };
  const club2 = {
    id: "c2",
    name: "Clube B",
    abbreviation: "CLB",
    logoUrl: "",
    divisionId: "div-1",
  };

  const setup: DraftSetupContext = {
    optFileName: "pes6.opt",
    positionCounts: { goalkeepers: 1, defenders: 4, midfielders: 4, forwards: 2 },
    selectedClubs: [club1, club2],
    selectedPlayers: players,
    overallRules: [],
    preAllocatedPlayers: [],
    divisions: [
      {
        id: "div-1",
        name: "Série A",
        acronym: "SRA",
        divisionLevel: 1,
        clubsCount: 2,
        clubIds: ["c1", "c2"],
        color: "#9cff93",
      },
    ],
    marketWindowRegime: "fixed_windows",
    currencySymbol: "€",
  };

  const config = createInitialDraftConfig(["c1", "c2"]);
  config.draftMode = "balanced_auto";
  config.executionTiming = "pre_deploy";
  config.seed = "INITIAL-SEED";

  const simulation = simulateBalancedDraft(setup, config);

  return { setup, config, simulation };
}

describe("DraftSimulatorSection (A11-14, T01-10)", () => {
  it("A11-14: virtualiza Pool Excedente de 1.500 atletas renderizando janela constante no DOM e suporta filtro de busca", () => {
    const { setup, config, simulation } = buildLargeSurplusFixture();
    assert.equal(simulation.surplusPlayers.length, 1_500);

    const lastSurplusName = simulation.surplusPlayers[1_499]!.name;

    render(
      <DraftSimulatorSection
        config={config}
        setup={setup}
        simulation={simulation}
        isDrawLocked={false}
        autoUnlockedNote={null}
        history={[]}
        onRunDraw={() => {}}
        onRerollDraw={() => {}}
        onToggleLock={() => {}}
        onDismissAutoUnlockNote={() => {}}
      />,
    );

    // Abre aba Pool Excedente
    const surplusTab = screen.getByRole("tab", { name: /Pool Excedente/i });
    fireEvent.mouseDown(surplusTab);
    fireEvent.click(surplusTab);

    const region = screen.getByRole("region", {
      name: /Pool excedente de atletas para mercado/i,
    });
    // Janela virtualizada renderiza apenas viewport (~7) + 2*overscan (16) <= 30 linhas, nunca 1.500
    const renderedRows = region.querySelectorAll(
      "div.flex.items-center.justify-between",
    );
    assert.ok(
      renderedRows.length > 0 && renderedRows.length < 40,
      `esperava janela virtualizada (<40 linhas), recebeu ${renderedRows.length}`,
    );
    assert.ok(screen.getByText("1500 atletas"));

    // Filtro por nome reduz instantaneamente para o atleta específico
    const searchInput = screen.getByRole("searchbox", {
      name: /Buscar na pool excedente/i,
    });
    fireEvent.change(searchInput, { target: { value: lastSurplusName } });
    assert.ok(screen.getByText(lastSurplusName));
    assert.ok(screen.getByText("1 atletas"));
  });

  it("T01-10: edição da seed notifica onPendingSeedChange e aplica automaticamente no blur sem exigir clique extra", () => {
    const { setup, config, simulation } = buildLargeSurplusFixture();
    const executedSeeds: Array<string | undefined> = [];
    const pendingSeeds: Array<string | null> = [];

    render(
      <DraftSimulatorSection
        config={config}
        setup={setup}
        simulation={simulation}
        isDrawLocked={false}
        autoUnlockedNote={null}
        history={[]}
        onRunDraw={(seed) => executedSeeds.push(seed)}
        onRerollDraw={() => {}}
        onToggleLock={() => {}}
        onDismissAutoUnlockNote={() => {}}
        onPendingSeedChange={(seed) => pendingSeeds.push(seed)}
      />,
    );

    const seedInput = screen.getByLabelText(/Seed Determinística/i);
    fireEvent.change(seedInput, { target: { value: "NOVA-SEED-42" } });
    assert.equal(pendingSeeds.at(-1), "NOVA-SEED-42");

    fireEvent.blur(seedInput);
    assert.equal(executedSeeds.at(-1), "NOVA-SEED-42");
  });
});
