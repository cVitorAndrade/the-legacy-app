import assert from "node:assert/strict";
import { after, afterEach, before, describe, it, mock } from "node:test";
import React, { StrictMode, startTransition } from "react";
import { installTestDom } from "../../../../../../scripts/test-dom";
import { api } from "../../../../../../lib/api";
import { useAuthStore } from "../../../../../../store/auth.store";
import type { FederationClub } from "./draft-setup-types";
import type { Player } from "./player-selection-table/columns";

mock.module("next/navigation", {
  namedExports: {
    useRouter: () => ({
      push: () => {},
      replace: () => {},
      refresh: () => {},
    }),
    usePathname: () => "/app/federations/new/setup",
  },
});

mock.module("next/image", {
  defaultExport: () => null,
});

mock.module("next/link", {
  defaultExport: ({
    children,
    href,
    ...rest
  }: {
    children?: React.ReactNode;
    href: string;
  }) => React.createElement("a", { href, ...rest }, children),
});

mock.module("./club-selection-table/column", {
  namedExports: {
    columns: [
      {
        id: "club",
        accessorFn: (row: FederationClub) => `${row.name} ${row.abbreviation}`,
        header: "Clube",
      },
    ],
  },
});

let installedDom: ReturnType<typeof installTestDom> | null = null;
let cleanup: typeof import("@testing-library/react").cleanup;
let fireEvent: typeof import("@testing-library/react").fireEvent;
let render: typeof import("@testing-library/react").render;
let waitFor: typeof import("@testing-library/react").waitFor;
let createRoot: typeof import("react-dom/client").createRoot;
let ClubSelectionTable: typeof import("./club-selection-table/club-selection-table").ClubSelectionTable;
let PlayerSelectionTable: typeof import("./player-selection-table/player-selection-table").PlayerSelectionTable;
let WizardOptCatalogProvider: typeof import("../../_shared/wizard-opt-catalog-provider").WizardOptCatalogProvider;
let FederationSetupStepPage: typeof import("../page").default;

const originalApiGet = api.get.bind(api);
const initialAuthState = useAuthStore.getState();

function buildClubs(count: number): FederationClub[] {
  return Array.from({ length: count }, (_, index) => ({
    id: String(index),
    optClubIndex: index,
    name: `Club ${String(index + 1).padStart(3, "0")}`,
    abbreviation: `C${String(index + 1).padStart(2, "0")}`,
  }));
}

function buildPlayers(count: number): Player[] {
  return Array.from({ length: count }, (_, index) => ({
    id: String(index + 1),
    name: `Player ${String(index + 1).padStart(4, "0")}`,
    position: index % 10 === 0 ? "GK" : index % 3 === 0 ? "CB" : "CF",
    overall: 60 + (index % 35),
    nationality: "Brazil",
    originalClub: `Club ${String((index % 20) + 1).padStart(3, "0")}`,
    originalClubName: `Club ${String((index % 20) + 1).padStart(3, "0")}`,
  }));
}

describe("Passo 01 — Regressão React 19 (autoResetPageIndex e transitions)", () => {
  before(async () => {
    installedDom = installTestDom(
      "http://localhost:3000/app/federations/new/setup",
    );
    const rtl = await import("@testing-library/react");
    cleanup = rtl.cleanup;
    fireEvent = rtl.fireEvent;
    render = rtl.render;
    waitFor = rtl.waitFor;

    const reactDomClient = await import("react-dom/client");
    createRoot = reactDomClient.createRoot;

    const clubTableMod = await import(
      "./club-selection-table/club-selection-table"
    );
    ClubSelectionTable = clubTableMod.ClubSelectionTable;

    const playerTableMod = await import(
      "./player-selection-table/player-selection-table"
    );
    PlayerSelectionTable = playerTableMod.PlayerSelectionTable;

    const providerMod = await import("../../_shared/wizard-opt-catalog-provider");
    WizardOptCatalogProvider = providerMod.WizardOptCatalogProvider;

    const pageMod = await import("../page");
    FederationSetupStepPage = pageMod.default;
  });

  afterEach(() => {
    cleanup();
    api.get = originalApiGet;
    useAuthStore.setState(initialAuthState, true);
    window.sessionStorage.clear();
  });

  after(async () => {
    await installedDom?.teardown();
  });

  it("não emite console.error nem warning de componente não montado ao navegar via startTransition + StrictMode", async () => {
    const originalActEnv = (
      globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
    ).IS_REACT_ACT_ENVIRONMENT;
    const originalConsoleError = console.error;
    const unexpectedErrors: string[] = [];

    (
      globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
    ).IS_REACT_ACT_ENVIRONMENT = false;
    console.error = (...args: unknown[]) => {
      unexpectedErrors.push(args.map(String).join(" "));
    };

    const clubs = buildClubs(60);
    const players = buildPlayers(400);
    let apiGetCalls = 0;

    api.get = (async () => {
      apiGetCalls += 1;
      return {
        data: {
          snapshot: {
            id: "550e8400-e29b-41d4-a716-446655440001",
            name: "PES 6 Original (Vanilla)",
            fileName: "KONAMI-WIN32PES6OPT",
            platform: "pc_raw",
            sha256: "a".repeat(64),
            projectionVersion: 2,
            isOfficialTemplate: true,
            isDefaultTemplate: true,
            clubsCount: clubs.length,
            playersCount: players.length,
            warnings: [],
            createdAt: "2026-12-29T00:00:00.000Z",
          },
          clubs,
          players,
        },
      };
    }) as typeof api.get;

    useAuthStore.setState({
      isHydrated: true,
      accessToken: "fake.jwt.token",
      isLoading: false,
    });

    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);

    try {
      root.render(
        React.createElement(
          StrictMode,
          null,
          React.createElement("div", null, "prev"),
        ),
      );
      await waitFor(() => {
        assert.equal(container.textContent, "prev");
      });

      startTransition(() => {
        root.render(
          React.createElement(
            StrictMode,
            null,
            React.createElement(
              WizardOptCatalogProvider,
              null,
              React.createElement(FederationSetupStepPage),
            ),
          ),
        );
      });

      await waitFor(
        () => {
          assert.ok(apiGetCalls >= 1);
          assert.ok(container.textContent?.includes("Club 001"));
          assert.ok(container.textContent?.includes("Player 0001"));
        },
        { timeout: 3000 },
      );

      assert.deepEqual(unexpectedErrors, []);
    } finally {
      root.unmount();
      container.remove();
      console.error = originalConsoleError;
      (
        globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
      ).IS_REACT_ACT_ENVIRONMENT = originalActEnv;
    }
  });

  it("tabela de clubes faz clamp seguro do pageIndex quando dados encolhem sem emitir erros no console", async () => {
    const originalConsoleError = console.error;
    const errors: string[] = [];
    console.error = (...args: unknown[]) => {
      errors.push(args.map(String).join(" "));
    };

    try {
      const clubs = buildClubs(25);
      const clubRender = render(
        React.createElement(ClubSelectionTable, {
          clubs,
          selectedClubIds: [],
          onSelectedClubIdsChange: () => {},
        }),
      );

      const nextBtn = clubRender.getByRole("button", {
        name: "Próxima página",
      });
      fireEvent.click(nextBtn);
      fireEvent.click(nextBtn);
      assert.ok(clubRender.getByText("Página 3 de 3"));

      clubRender.rerender(
        React.createElement(ClubSelectionTable, {
          clubs: clubs.slice(0, 3),
          selectedClubIds: [],
          onSelectedClubIdsChange: () => {},
        }),
      );

      await waitFor(() => {
        assert.ok(clubRender.getByText("Página 1 de 1"));
      });
      assert.deepEqual(errors, []);
    } finally {
      console.error = originalConsoleError;
    }
  });

  it("tabela de jogadores reseta página ao filtrar e faz clamp quando a pool encolhe sem erros no console", async () => {
    const originalConsoleError = console.error;
    const errors: string[] = [];
    console.error = (...args: unknown[]) => {
      errors.push(args.map(String).join(" "));
    };

    try {
      const players = buildPlayers(25);
      const playerRender = render(
        React.createElement(PlayerSelectionTable, {
          players,
          selectedPlayerIds: [],
          positionCategoryFilter: "ALL",
          overallRangeFilter: null,
          filterResetNonce: 0,
          onSelectedPlayerIdsChange: () => {},
          onPositionCategoryFilterChange: () => {},
          onOverallRangeFilterChange: () => {},
        }),
      );

      const playerNextBtn = playerRender.getByRole("button", {
        name: "Próxima página",
      });
      fireEvent.click(playerNextBtn);
      fireEvent.click(playerNextBtn);
      assert.ok(playerRender.getByText("Página 3 de 3"));

      // Filtrar por nome na página 3 reseta sincronamente para página 1
      const nameInput = playerRender.getByRole("textbox", { name: "Jogador" });
      fireEvent.change(nameInput, { target: { value: "Player 0001" } });
      await waitFor(() => {
        assert.ok(playerRender.getByText("Página 1 de 1"));
      });

      // Limpa filtro, volta à página 3 e encolhe a lista de props
      fireEvent.change(nameInput, { target: { value: "" } });
      await waitFor(() => {
        assert.ok(playerRender.getByText("Página 1 de 3"));
      });
      fireEvent.click(playerNextBtn);
      fireEvent.click(playerNextBtn);
      assert.ok(playerRender.getByText("Página 3 de 3"));

      playerRender.rerender(
        React.createElement(PlayerSelectionTable, {
          players: players.slice(0, 4),
          selectedPlayerIds: [],
          positionCategoryFilter: "ALL",
          overallRangeFilter: null,
          filterResetNonce: 0,
          onSelectedPlayerIdsChange: () => {},
          onPositionCategoryFilterChange: () => {},
          onOverallRangeFilterChange: () => {},
        }),
      );

      await waitFor(() => {
        assert.ok(playerRender.getByText("Página 1 de 1"));
      });
      assert.deepEqual(errors, []);
    } finally {
      console.error = originalConsoleError;
    }
  });
});
