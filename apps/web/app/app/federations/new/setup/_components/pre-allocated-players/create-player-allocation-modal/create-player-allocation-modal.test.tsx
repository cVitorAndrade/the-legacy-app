import assert from "node:assert/strict";
import { after, afterEach, before, describe, it } from "node:test";
import { installTestDom } from "../../../../../../../../scripts/test-dom";
import type {
  FederationClub,
  OverallDistributionRule,
  PositionCounts,
  PreAllocatedPlayer,
} from "../../draft-setup-types";
import type { Player } from "../../player-selection-table/columns";

let installedDom: ReturnType<typeof installTestDom> | null = null;
let cleanup: typeof import("@testing-library/react").cleanup;
let fireEvent: typeof import("@testing-library/react").fireEvent;
let render: typeof import("@testing-library/react").render;
let CreatePlayerAllocationModal: typeof import("./index").CreatePlayerAllocationModal;

const CLUBS: FederationClub[] = [
  { id: "rma", name: "Real Madrid", abbreviation: "RMA" },
  { id: "bar", name: "Barcelona", abbreviation: "BAR" },
];

const POSITION_COUNTS: PositionCounts = {
  goalkeepers: 2,
  defenders: 6,
  midfielders: 8,
  forwards: 4,
};

function buildModalPool(eliteCount: number): Player[] {
  const players: Player[] = [];
  for (let i = 0; i < eliteCount; i += 1) {
    players.push({
      id: `elite-${i + 1}`,
      name: `Craque Elite ${i + 1}`,
      position: i % 2 === 0 ? "CM" : "CF",
      overall: 95 - (i % 5),
      nationality: "Brazil",
      originalClub: "Real Madrid",
    });
  }
  for (let i = 0; i < 6; i += 1) {
    players.push({
      id: `gk-${i + 1}`,
      name: `Goleiro ${i + 1}`,
      position: "GK",
      overall: 82 + (i % 4),
      nationality: "Italy",
      originalClub: "Juventus",
    });
  }
  for (let i = 0; i < 16; i += 1) {
    players.push({
      id: `def-${i + 1}`,
      name: `Zagueiro ${i + 1}`,
      position: "CB",
      overall: i < 8 ? 84 : 76,
      nationality: "Spain",
      originalClub: "Barcelona",
    });
  }
  for (let i = 0; i < 18; i += 1) {
    players.push({
      id: `mid-${i + 1}`,
      name: `Meia ${i + 1}`,
      position: "CM",
      overall: i < 8 ? 83 : i < 13 ? 77 : 70,
      nationality: "France",
      originalClub: "Lyon",
    });
  }
  for (let i = 0; i < 10; i += 1) {
    players.push({
      id: `fwd-${i + 1}`,
      name: `Atacante ${i + 1}`,
      position: "CF",
      overall: i < 4 ? 82 : 68,
      nationality: "Argentina",
      originalClub: "River",
    });
  }
  return players;
}

before(async () => {
  installedDom = installTestDom(
    "https://thelegacy.local/app/federations/new/setup",
  );
  const testingLibrary = await import("@testing-library/react");
  cleanup = testingLibrary.cleanup;
  fireEvent = testingLibrary.fireEvent;
  render = testingLibrary.render;

  const mod = await import("./index");
  CreatePlayerAllocationModal = mod.CreatePlayerAllocationModal;
});

afterEach(() => {
  cleanup();
});

after(async () => {
  await installedDom?.teardown();
});

describe("CreatePlayerAllocationModal (DRF-OVR-01, DRF-VIA-01/02, A04-08, A04-11)", () => {
  it("DRF-OVR-01 / A04-08: permite exceder cota mínima (3/2 (+1 livre)) com vagas livres e excedente global, exibindo Vagas livres de OVR: X/Y", () => {
    const players = buildModalPool(8); // 8 elites para 2 clubes × mín. 2 -> 4 sobras globais
    const overallRules: OverallDistributionRule[] = [
      { id: "elite", range: { min: 90, max: 99 }, quantity: 2 },
      { id: "great", range: { min: 80, max: 89 }, quantity: 6 },
      { id: "good", range: { min: 75, max: 79 }, quantity: 4 },
      { id: "common", range: { min: 1, max: 74 }, quantity: 4 },
    ]; // soma 16/20 -> 4 vagas livres

    const existingAllocations: PreAllocatedPlayer[] = [
      {
        id: "a1",
        playerId: "elite-1",
        name: "Craque Elite 1",
        positions: ["CM"],
        allocatedClubId: "rma",
        allocatedAt: "Real Madrid",
        overall: 95,
      },
      {
        id: "a2",
        playerId: "elite-2",
        name: "Craque Elite 2",
        positions: ["CF"],
        allocatedClubId: "rma",
        allocatedAt: "Real Madrid",
        overall: 94,
      },
    ];

    const view = render(
      <CreatePlayerAllocationModal
        open={true}
        initialClubId="rma"
        selectedClubs={CLUBS}
        selectedPlayers={players}
        existingAllocations={existingAllocations}
        positionCounts={POSITION_COUNTS}
        overallRules={overallRules}
      />,
    );

    assert.ok(view.getByText(/Vagas livres de OVR: 4\/4/i));
    assert.ok(view.getByText(/COTA OK/i));

    // Seleciona o 3º atleta 90+ (consumindo 1 vaga livre legítima)
    const thirdEliteBtn = view.getByRole("button", {
      name: /Craque Elite 3/i,
    });
    fireEvent.click(thirdEliteBtn);

    assert.ok(view.getByText(/Vagas livres de OVR: 3\/4/i));
    assert.ok(view.getByText(/\(\+1 livre\)/i));
  });

  it("DRF-OVR-01 / A04-08: bloqueia quando vagas livres de OVR estão esgotadas exibindo mensagem exata", () => {
    const players = buildModalPool(8);
    // Soma das regras = 20/20 -> 0 vagas livres!
    const overallRules: OverallDistributionRule[] = [
      { id: "elite", range: { min: 90, max: 99 }, quantity: 2 },
      { id: "great", range: { min: 80, max: 89 }, quantity: 6 },
      { id: "good", range: { min: 75, max: 79 }, quantity: 6 },
      { id: "common", range: { min: 1, max: 74 }, quantity: 6 },
    ];
    const existingAllocations: PreAllocatedPlayer[] = [
      {
        id: "a1",
        playerId: "elite-1",
        name: "Craque Elite 1",
        positions: ["CM"],
        allocatedClubId: "rma",
        allocatedAt: "Real Madrid",
        overall: 95,
      },
      {
        id: "a2",
        playerId: "elite-2",
        name: "Craque Elite 2",
        positions: ["CF"],
        allocatedClubId: "rma",
        allocatedAt: "Real Madrid",
        overall: 94,
      },
    ];

    const view = render(
      <CreatePlayerAllocationModal
        open={true}
        initialClubId="rma"
        selectedClubs={CLUBS}
        selectedPlayers={players}
        existingAllocations={existingAllocations}
        positionCounts={POSITION_COUNTS}
        overallRules={overallRules}
      />,
    );

    fireEvent.click(view.getByRole("button", { name: /Craque Elite 3/i }));
    const alert = view.getByRole("alert");
    assert.match(
      alert.textContent ?? "",
      /Vagas livres esgotadas — selecione atletas das faixas de OVR ainda pendentes/i,
    );
  });

  it("DRF-OVR-01 / A04-08: bloqueia excedente quando não há sobra global na pool para a faixa", () => {
    // Exatamente 4 elites para 2 clubes × mín. 2 -> 0 sobra global!
    const players = buildModalPool(4);
    const overallRules: OverallDistributionRule[] = [
      { id: "elite", range: { min: 90, max: 99 }, quantity: 2 },
      { id: "great", range: { min: 80, max: 89 }, quantity: 6 },
      { id: "good", range: { min: 75, max: 79 }, quantity: 4 },
      { id: "common", range: { min: 1, max: 74 }, quantity: 4 },
    ];
    const existingAllocations: PreAllocatedPlayer[] = [
      {
        id: "a1",
        playerId: "elite-1",
        name: "Craque Elite 1",
        positions: ["CM"],
        allocatedClubId: "rma",
        allocatedAt: "Real Madrid",
        overall: 95,
      },
      {
        id: "a2",
        playerId: "elite-2",
        name: "Craque Elite 2",
        positions: ["CF"],
        allocatedClubId: "rma",
        allocatedAt: "Real Madrid",
        overall: 94,
      },
    ];

    const view = render(
      <CreatePlayerAllocationModal
        open={true}
        initialClubId="rma"
        selectedClubs={CLUBS}
        selectedPlayers={players}
        existingAllocations={existingAllocations}
        positionCounts={POSITION_COUNTS}
        overallRules={overallRules}
      />,
    );

    fireEvent.click(view.getByRole("button", { name: /Craque Elite 3/i }));
    const alert = view.getByRole("alert");
    assert.match(
      alert.textContent ?? "",
      /Sem excedente na pool para OVR 90–99 — os demais clubes precisam dos atletas restantes/i,
    );
  });

  it("A04-08: no modo edição bloqueia Salvar Alterações quando o estado resultante viola cota de posição", () => {
    const players = buildModalPool(6);
    // Clube já tem 2 GK além do item em edição (limite GK = 2 -> salvar manteria 3/2 GK!)
    const editingAllocation: PreAllocatedPlayer = {
      id: "edit-gk",
      playerId: "gk-3",
      name: "Goleiro 3",
      positions: ["GK"],
      allocatedClubId: "rma",
      allocatedAt: "Real Madrid",
      overall: 84,
    };
    const existingAllocations: PreAllocatedPlayer[] = [
      {
        id: "gk-a",
        playerId: "gk-1",
        name: "Goleiro 1",
        positions: ["GK"],
        allocatedClubId: "rma",
        allocatedAt: "Real Madrid",
        overall: 82,
      },
      {
        id: "gk-b",
        playerId: "gk-2",
        name: "Goleiro 2",
        positions: ["GK"],
        allocatedClubId: "rma",
        allocatedAt: "Real Madrid",
        overall: 83,
      },
      editingAllocation,
    ];

    const view = render(
      <CreatePlayerAllocationModal
        open={true}
        editingAllocation={editingAllocation}
        selectedClubs={CLUBS}
        selectedPlayers={players}
        existingAllocations={existingAllocations}
        positionCounts={POSITION_COUNTS}
        overallRules={[]}
      />,
    );

    const saveBtn = view.getByRole("button", {
      name: /Salvar Alterações/i,
    }) as HTMLButtonElement;
    assert.equal(saveBtn.disabled, true);
    assert.match(view.getByRole("alert").textContent ?? "", /Goleiros \(GK\)/i);
  });

  it("A04-11: virtualiza lista de 2.000 atletas no PlayerPoolSelector montando apenas a janela visível no DOM", () => {
    const hugePool: Player[] = Array.from({ length: 2000 }, (_, i) => ({
      id: `huge-${i + 1}`,
      name: `Atleta Pool ${String(i + 1).padStart(4, "0")}`,
      position: "CM",
      overall: 60 + (i % 35),
      nationality: "Brazil",
      originalClub: "PES United",
    }));

    const view = render(
      <CreatePlayerAllocationModal
        open={true}
        initialClubId="rma"
        selectedClubs={CLUBS}
        selectedPlayers={hugePool}
        existingAllocations={[]}
        positionCounts={POSITION_COUNTS}
        overallRules={[]}
      />,
    );

    const renderedPlayerButtons = view.queryAllByRole("button", {
      name: /Atleta Pool \d{4}/i,
    });
    assert.ok(renderedPlayerButtons.length > 0);
    assert.ok(
      renderedPlayerButtons.length < 40,
      `Esperava < 40 botões virtualizados no DOM, recebeu ${renderedPlayerButtons.length}`,
    );
  });
});
