import assert from "node:assert/strict";
import { after, afterEach, before, describe, it } from "node:test";
import { installTestDom } from "../../../../../../../scripts/test-dom";
import type {
  FederationClub,
  PreAllocatedPlayer,
} from "../draft-setup-types";
import type { Player } from "../player-selection-table/columns";

let installedDom: ReturnType<typeof installTestDom> | null = null;
let cleanup: typeof import("@testing-library/react").cleanup;
let fireEvent: typeof import("@testing-library/react").fireEvent;
let render: typeof import("@testing-library/react").render;
let PreAllocatedPlayers: typeof import("./index").PreAllocatedPlayers;

const ALL_CLUBS: FederationClub[] = [
  { id: "c1", name: "Real Madrid", abbreviation: "RMA" },
  { id: "c2", name: "Barcelona", abbreviation: "BAR" },
];

const ALL_PLAYERS: Player[] = [
  {
    id: "p1",
    name: "Ronaldo",
    position: "CF",
    overall: 94,
    nationality: "Brazil",
    originalClub: "Real Madrid",
  },
];

const ORPHAN_ALLOCATION: PreAllocatedPlayer = {
  id: "alloc-1",
  playerId: "p1",
  name: "Ronaldo",
  positions: ["CF"],
  allocatedClubId: "c1",
  allocatedAt: "Real Madrid",
  overall: 94,
};

before(async () => {
  installedDom = installTestDom(
    "https://thelegacy.local/app/federations/new/setup",
  );
  const testingLibrary = await import("@testing-library/react");
  cleanup = testingLibrary.cleanup;
  fireEvent = testingLibrary.fireEvent;
  render = testingLibrary.render;

  const mod = await import("./index");
  PreAllocatedPlayers = mod.PreAllocatedPlayers;
});

afterEach(() => {
  cleanup();
});

after(async () => {
  await installedDom?.teardown();
});

describe("PreAllocatedPlayers quick-fixes (A04-04)", () => {
  it("A04-04: exibe badges bloqueantes e aciona quick-fixes com aria-label contextual (cards e agrupado)", () => {
    const reactivatedClubs: string[] = [];
    const reincludedPlayers: string[] = [];
    const removedAllocations: string[] = [];

    const view = render(
      <PreAllocatedPlayers
        allocations={[ORPHAN_ALLOCATION]}
        allCatalogClubs={ALL_CLUBS}
        allCatalogPlayers={ALL_PLAYERS}
        selectedClubs={[ALL_CLUBS[1]!]}
        selectedPlayers={[]}
        positionCounts={{
          goalkeepers: 2,
          defenders: 6,
          midfielders: 8,
          forwards: 4,
        }}
        overallRules={[]}
        onAddAllocations={() => {}}
        onUpdateAllocation={() => {}}
        onRemoveAllocation={(id) => removedAllocations.push(id)}
        onReactivateClub={(clubId) => reactivatedClubs.push(clubId)}
        onReincludePlayerInPool={(playerId) => reincludedPlayers.push(playerId)}
      />,
    );

    // Visão Cards: badges bloqueantes e quick-fixes acessíveis
    assert.ok(view.getByText("Clube inativo"));
    assert.ok(view.getByText("Fora da base"));

    fireEvent.click(
      view.getByRole("button", { name: "Reativar clube Real Madrid" }),
    );
    fireEvent.click(
      view.getByRole("button", {
        name: "Re-incluir Ronaldo na base de jogadores",
      }),
    );
    fireEvent.click(
      view.getByRole("button", {
        name: "Remover vínculo de Ronaldo com Real Madrid",
      }),
    );

    assert.deepEqual(reactivatedClubs, ["c1"]);
    assert.deepEqual(reincludedPlayers, ["p1"]);
    assert.deepEqual(removedAllocations, ["alloc-1"]);

    // Visão Por Clube: também expõe quick-fixes acessíveis
    fireEvent.click(view.getByRole("button", { name: /Por Clube/i }));
    fireEvent.click(
      view.getByRole("button", { name: "Reativar clube Real Madrid" }),
    );
    fireEvent.click(
      view.getByRole("button", {
        name: "Re-incluir Ronaldo na base de jogadores",
      }),
    );

    assert.deepEqual(reactivatedClubs, ["c1", "c1"]);
    assert.deepEqual(reincludedPlayers, ["p1", "p1"]);
  });
});
