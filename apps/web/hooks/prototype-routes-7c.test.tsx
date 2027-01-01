import assert from "node:assert/strict";
import {
  after,
  afterEach,
  before,
  beforeEach,
  describe,
  it,
  mock,
} from "node:test";
import { useSyncExternalStore, type ReactNode } from "react";
import { extractSeasonOperationsPublicSummary } from "@repo/contracts";
import { installTestDom } from "../scripts/test-dom";
import { api } from "../lib/api";
import type { FederationDashboardApiResponse } from "../lib/federations.api";
import { useAuthStore } from "../store/auth.store";

const NOT_FOUND_ERROR_MESSAGE = "NEXT_NOT_FOUND_SENTINEL";
const routerReplacements: string[] = [];
const selectedFederations: Array<{
  federationId: string;
  options?: { navigateTo?: string };
}> = [];
let currentPathname = "/app/federations/11111111-1111-4111-8111-111111111111/matches";
let currentSearchParams = new URLSearchParams();
const urlListeners = new Set<() => void>();

function setMockSearchParams(query: string) {
  currentSearchParams = new URLSearchParams(query);
  for (const listener of urlListeners) {
    listener();
  }
}

function applyMockNavigation(href: string) {
  routerReplacements.push(href);
  const queryIndex = href.indexOf("?");
  setMockSearchParams(queryIndex >= 0 ? href.slice(queryIndex + 1) : "");
}

function subscribeUrl(listener: () => void) {
  urlListeners.add(listener);
  return () => {
    urlListeners.delete(listener);
  };
}

mock.module("next/link", {
  defaultExport: function MockLink({
    href,
    children,
    className,
    title,
  }: {
    href: string;
    children: ReactNode;
    className?: string;
    title?: string;
  }) {
    return (
      <a href={href} className={className} title={title}>
        {children}
      </a>
    );
  },
});

mock.module("next/navigation", {
  namedExports: {
    notFound: () => {
      throw new Error(NOT_FOUND_ERROR_MESSAGE);
    },
    usePathname: () => currentPathname,
    useSearchParams: () =>
      useSyncExternalStore(
        subscribeUrl,
        () => currentSearchParams,
        () => currentSearchParams,
      ),
    useRouter: () => ({
      push: (href: string) => {
        applyMockNavigation(href);
      },
      replace: (href: string) => {
        applyMockNavigation(href);
      },
      refresh: () => {},
    }),
  },
});

mock.module("../components/active-federation-provider", {
  namedExports: {
    useActiveFederation: () => ({
      isHydrated: true,
      memberships: [],
      pendingJoinRequests: [],
      membershipsError: null,
      membershipsErrorCode: null,
      activeMembership: null,
      selectFederation: (
        federationId: string,
        options?: { navigateTo?: string },
      ) => {
        selectedFederations.push({ federationId, options });
      },
      refreshMemberships: async () => {},
      openJoinInviteModal: () => {},
    }),
  },
});

let installedDom: ReturnType<typeof installTestDom> | null = null;
let cleanup: typeof import("@testing-library/react").cleanup;
let fireEvent: typeof import("@testing-library/react").fireEvent;
let render: typeof import("@testing-library/react").render;
let screen: typeof import("@testing-library/react").screen;
let waitFor: typeof import("@testing-library/react").waitFor;
let StandingsPageShell: typeof import("../app/app/federations/[federationId]/standings/_components/standings-page-shell").StandingsPageShell;
let IndividualRankingShell: typeof import("../app/app/federations/[federationId]/standings/[ranking]/_components/individual-ranking-shell").IndividualRankingShell;
let MatchesPageShell: typeof import("../app/app/federations/[federationId]/matches/_components/matches-page-shell").MatchesPageShell;
let TrainingPageShell: typeof import("../app/app/federations/[federationId]/training/_components/training-page-shell").TrainingPageShell;
let MarketPageShell: typeof import("../app/app/federations/[federationId]/market/_components/market-page-shell").MarketPageShell;

const REAL_FEDERATION_UUID = "11111111-1111-4111-8111-111111111111";

function makeDashboardPayload(
  overrides: Partial<FederationDashboardApiResponse> = {},
): FederationDashboardApiResponse {
  const defaultOps = extractSeasonOperationsPublicSummary(
    {
      resultDetailLevel: "score_and_scorers",
      registerMode: "winner",
      approvalMode: "manual",
      requireScoreScreenshot: true,
      conflictResolver: "admin",
      woDefaultWinnerGoals: 3,
      woFineEnabled: true,
      woFineAmount: 500_000,
      trainingEnabled: true,
      trainingAllowStats: true,
      trainingAllowSpecialSkills: true,
      trainingAllowPositions: true,
      trainingClubSlotLimit: 4,
      maxAttributeCap: 92,
      windowRegime: "fixed_windows",
      directProposalsEnabled: true,
      allowPlayerSwaps: false,
      loansEnabled: false,
      auctionOpenerRole: "admin_only",
      auctionHiddenReserveEnabled: true,
    },
    {
      economyEnabled: true,
      reserveBalanceOnBid: true,
    },
  );

  return {
    federation: {
      id: REAL_FEDERATION_UUID,
      name: "Liga Real Comunidade",
      slug: "liga-real-comunidade",
      description: "Federação criada via Deploy real",
      timezone: "America/Sao_Paulo",
      established: "2026",
      status: "open",
      verified: true,
      formatLabel: "Série A + Copa",
      connectionType: "PES6J",
      economyModel: "Ledger + Salários",
      scheduleCadence: "Semanal",
      organizerName: "Organizador Real",
      policy: {
        mode: "self_pick",
        allowPreferenceList: true,
        hidePreDrawnRoster: true,
        respectDivisionsOnDraw: false,
        allowWaitlistWhenFull: true,
        allowSpectatorOrAdminWithoutClub: true,
      },
    },
    season: {
      id: "season-uuid-1",
      number: 1,
      name: "Temporada 01",
      status: "active",
      patchLabel: "PES 6 Vanilla",
      currencySymbol: "€",
      isPreDrawnRoster: true,
      isLiveDraftPending: false,
      marketStatus: "open",
      operationsSummary: defaultOps,
    },
    membership: {
      memberId: "mem-uuid-1",
      role: "member",
      status: "bound",
      clubId: "club-uuid-1",
      bindingOrigin: "self_pick",
      waitlistPosition: null,
      adminPendingActionsCount: 0,
    },
    viewerClubFinance: {
      clubId: "club-uuid-1",
      accountingBalance: 42_000_000,
      availableBalance: 38_500_000,
      escrowReserved: 3_500_000,
      estimatedRoundPayroll: 1_200_000,
      salariesEnabled: true,
      isEconomyFrozen: false,
      currencySymbol: "€",
    },
    divisions: [
      {
        id: "div-uuid-a",
        name: "Série A Elite",
        acronym: "SER-A",
        divisionLevel: 1,
        color: "#9cff93",
        clubsCount: 2,
        format: "points",
        matchFormat: "round_trip",
        totalRounds: 2,
        promotionSlots: 0,
        relegationSlots: 0,
        knockoutQualifiers: null,
        stages: [],
      },
    ],
    cups: [
      {
        id: "cup-uuid-1",
        name: "Copa do Brasil Legacy",
        acronym: "CBL",
        category: "main",
        format: "knockout",
        clubsCount: 8,
      },
    ],
    clubs: [
      {
        id: "club-uuid-1",
        name: "AC Milan",
        abbreviation: "MIL",
        logoUrl: "",
        divisionId: "div-uuid-a",
        divisionName: "Série A Elite",
        divisionLevel: 1,
        budget: 42_000_000,
        availableBalance: 38_500_000,
        escrowReserved: 3_500_000,
        currencySymbol: "€",
        averageOvr: 84.2,
        squadCount: 22,
        highlightPlayers: [],
        standing: null,
        isEconomyFrozen: false,
        managerId: "mem-uuid-1",
        managerName: "Técnico Real",
        managerUsername: "tecreal",
        version: 1,
      },
      {
        id: "club-uuid-2",
        name: "Inter Milan",
        abbreviation: "INT",
        logoUrl: "",
        divisionId: "div-uuid-a",
        divisionName: "Série A Elite",
        divisionLevel: 1,
        budget: 0,
        isBudgetMasked: true,
        availableBalance: null,
        escrowReserved: null,
        currencySymbol: "€",
        averageOvr: null,
        squadCount: 22,
        highlightPlayers: [],
        standing: null,
        isEconomyFrozen: true,
        managerId: null,
        managerName: null,
        managerUsername: null,
        version: 1,
      },
    ],
    occupancy: {
      totalClubs: 2,
      occupiedClubs: 1,
      vacantClubs: 1,
      occupancyPercent: 50,
    },
    recentAuditLogs: [],
    ...overrides,
  };
}

function makeAxiosError(status: number, code: string) {
  return {
    isAxiosError: true,
    response: {
      status,
      data: { code, message: "Internal raw error" },
    },
  };
}

before(async () => {
  installedDom = installTestDom();
  ({ cleanup, fireEvent, render, screen, waitFor } = await import(
    "@testing-library/react"
  ));
  ({ StandingsPageShell } = await import(
    "../app/app/federations/[federationId]/standings/_components/standings-page-shell"
  ));
  ({ IndividualRankingShell } = await import(
    "../app/app/federations/[federationId]/standings/[ranking]/_components/individual-ranking-shell"
  ));
  ({ MatchesPageShell } = await import(
    "../app/app/federations/[federationId]/matches/_components/matches-page-shell"
  ));
  ({ TrainingPageShell } = await import(
    "../app/app/federations/[federationId]/training/_components/training-page-shell"
  ));
  ({ MarketPageShell } = await import(
    "../app/app/federations/[federationId]/market/_components/market-page-shell"
  ));
});

beforeEach(() => {
  useAuthStore.setState({
    user: {
      id: "user-1",
      name: "Técnico Real",
      username: "tecreal",
      email: "tec@example.com",
      role: "USER",
    },
    isHydrated: true,
  });
});

afterEach(() => {
  cleanup();
  mock.restoreAll();
  routerReplacements.length = 0;
  selectedFederations.length = 0;
  currentSearchParams = new URLSearchParams();
});

after(async () => {
  await installedDom?.teardown();
});

describe("Bloco 7C — Ponte Real das Rotas /standings, /matches, /training e /market (A11-07, A17-01, A18-01, A19-01, PLT-TEN-02)", () => {
  it("A11-07 / A17-01 / estados-de-interface: /standings carrega UUID real via /dashboard, trata erro com retry, respeita FED-MEM-02 e mantém URL como fonte única da competição", async () => {
    currentPathname = `/app/federations/${REAL_FEDERATION_UUID}/standings`;
    let attempts = 0;
    mock.method(api, "get", async () => {
      attempts += 1;
      if (attempts === 1) {
        throw makeAxiosError(503, "SERVICE_UNAVAILABLE");
      }
      return { data: makeDashboardPayload() };
    });

    render(<StandingsPageShell federationId={REAL_FEDERATION_UUID} />);

    // Estado 1: loading skeleton
    assert.ok(screen.getByLabelText("Carregando classificação da federação"));

    // Estado 2: erro acessível com retry
    const alert = await screen.findByRole("alert");
    assert.match(alert.textContent ?? "", /Não Foi Possível Carregar/i);
    assert.equal(screen.queryByText(/Federação Não Encontrada/i), null);

    fireEvent.click(screen.getByRole("button", { name: /Tentar Novamente/i }));

    // Estado 3: sucesso conectado ao dashboard real
    await waitFor(() => {
      assert.ok(screen.getByText("Liga Real Comunidade"));
    });
    assert.ok(screen.getByText("AC Milan"));
    assert.ok(screen.getByText("Inter Milan"));
    assert.equal(screen.queryByText(/Playoff/i), null);
    assert.equal(screen.queryByText(/Federação Não Encontrada/i), null);

    // Alterna para a Copa real provisionada sem inventar chaves
    fireEvent.click(screen.getByRole("button", { name: /Copa do Brasil Legacy/i }));
    await waitFor(() => {
      assert.ok(screen.getByText(/Copa do Brasil Legacy em Pré-Temporada/i));
    });

    // Mudança externa na URL (ex.: voltar do navegador) volta imediatamente para Série A Elite
    const { act } = await import("@testing-library/react");
    act(() => {
      setMockSearchParams("competition=div-uuid-a");
    });
    await waitFor(() => {
      assert.ok(screen.getByText("AC Milan"));
    });
  });

  it("A17-01 / MAT-RPT-01 / estados-de-interface: /standings/[ranking] respeita resultDetailLevel + playerRatingsMode (inclusive full_with_cards + off) e renderiza estado vazio sem role=alert", async () => {
    currentPathname = `/app/federations/${REAL_FEDERATION_UUID}/standings/assists`;
    mock.method(api, "get", async () => ({ data: makeDashboardPayload() }));

    render(
      <IndividualRankingShell
        federationId={REAL_FEDERATION_UUID}
        ranking="assists"
      />,
    );

    await waitFor(() => {
      assert.ok(
        screen.getByText(/Assistências Não Coletado Neste Modo de Súmula/i),
      );
    });
    assert.ok(screen.getByText(/Placar \+ Marcadores/i));

    // Regressão MAT-RPT-01: full_with_cards + playerRatingsMode='off' mantém ratings inativo
    cleanup();
    mock.restoreAll();
    const fullWithRatingsOff = makeDashboardPayload();
    fullWithRatingsOff.season!.operationsSummary =
      extractSeasonOperationsPublicSummary(
        {
          resultDetailLevel: "full_with_cards",
          playerRatingsMode: "off",
        },
        { economyEnabled: true },
      );
    mock.method(api, "get", async () => ({ data: fullWithRatingsOff }));

    render(
      <IndividualRankingShell
        federationId={REAL_FEDERATION_UUID}
        ranking="ratings"
      />,
    );
    await waitFor(() => {
      assert.ok(
        screen.getByText(/Craque \(MVP\) Não Coletado Neste Modo de Súmula/i),
      );
    });

    // Regressão estados-de-interface: sem competições renderiza estado vazio com <h1> (nunca role="alert")
    cleanup();
    mock.restoreAll();
    mock.method(api, "get", async () => ({
      data: makeDashboardPayload({ divisions: [], cups: [] }),
    }));

    render(
      <IndividualRankingShell
        federationId={REAL_FEDERATION_UUID}
        ranking="scorers"
      />,
    );
    await waitFor(() => {
      assert.ok(
        screen.getByRole("heading", {
          level: 1,
          name: /Nenhuma Competição Disponível para Rankings/i,
        }),
      );
    });
    assert.equal(screen.queryByRole("alert"), null);
  });

  it("A11-07 / A18-01 / A18-11: /matches carrega regras reais sem partidas fictícias e sincroniza filtro ?competition= com a URL", async () => {
    currentPathname = `/app/federations/${REAL_FEDERATION_UUID}/matches`;
    currentSearchParams = new URLSearchParams("competition=div-uuid-a");
    mock.method(api, "get", async () => ({ data: makeDashboardPayload() }));

    render(<MatchesPageShell federationId={REAL_FEDERATION_UUID} />);

    await waitFor(() => {
      assert.ok(screen.getByText(/Nenhuma Partida Gerada Ainda Nesta Temporada/i));
    });
    assert.ok(screen.getByText(/Print Obrigatório/i));
    assert.ok(screen.getByText(/Sempre manual/i));
    assert.ok(screen.getByText(/Multa: € 500K/i));

    // Regressão A18-11: voltar para "Todas" limpa ?competition= e atualiza aria-pressed
    const allButton = screen.getByRole("button", { name: /Todas \(2\)/i });
    fireEvent.click(allButton);
    await waitFor(() => {
      assert.equal(allButton.getAttribute("aria-pressed"), "true");
    });
    assert.ok(
      routerReplacements.some(
        (href) => href === `/app/federations/${REAL_FEDERATION_UUID}/matches`,
      ),
    );

    // Mudança externa na URL volta a selecionar a copa imediatamente
    const { act } = await import("@testing-library/react");
    act(() => {
      setMockSearchParams("competition=cup-uuid-1");
    });
    await waitFor(() => {
      const cupButton = screen.getByRole("button", {
        name: /Copa do Brasil Legacy/i,
      });
      assert.equal(cupButton.getAttribute("aria-pressed"), "true");
    });
  });

  it("estados-de-interface: federação entre temporadas (season: null) exibe aviso explícito em /matches, /training e /market sem inventar regras", async () => {
    mock.method(api, "get", async () => ({
      data: makeDashboardPayload({
        season: null,
        divisions: [],
        cups: [],
        viewerClubFinance: null,
      }),
    }));

    render(<MatchesPageShell federationId={REAL_FEDERATION_UUID} />);
    await waitFor(() => {
      assert.ok(screen.getByText(/Nenhuma Temporada Ativa Nesta Federação/i));
    });
    assert.equal(screen.queryByText(/Print Obrigatório/i), null);

    cleanup();
    render(<TrainingPageShell federationId={REAL_FEDERATION_UUID} />);
    await waitFor(() => {
      assert.ok(screen.getByText(/Nenhuma Temporada Ativa Nesta Federação/i));
    });

    cleanup();
    render(<MarketPageShell federationId={REAL_FEDERATION_UUID} />);
    await waitFor(() => {
      assert.ok(screen.getByText(/Nenhuma Temporada Ativa Nesta Federação/i));
    });
  });

  it("A11-07 / A19-01 / A19-04: /training respeita trainingEnabled real (não cai na armadilha PES 6 Vanilla) e exibe limites reais sem botão Simular +1 Rodada", async () => {
    currentPathname = `/app/federations/${REAL_FEDERATION_UUID}/training`;
    mock.method(api, "get", async () => ({ data: makeDashboardPayload() }));

    render(<TrainingPageShell federationId={REAL_FEDERATION_UUID} />);

    await waitFor(() => {
      assert.ok(screen.getByText(/CT de AC Milan Sincronizado ao Regulamento/i));
    });
    assert.ok(screen.getByText(/Até 4 atletas/i));
    assert.ok(screen.getByText(/Cap 92/i));
    assert.equal(screen.queryByText(/Simular \+1/i), null);
    assert.equal(screen.queryByText(/Treinos Desativados Nesta Temporada/i), null);
  });

  it("A11-07 / A19-01 / A19-05 / FIN-LED-05: /market exibe saldo real do ledger (nunca € 85M nem 12 leilões falsos) e modo observador quando sem clube", async () => {
    currentPathname = `/app/federations/${REAL_FEDERATION_UUID}/market`;
    mock.method(api, "get", async () => ({ data: makeDashboardPayload() }));

    render(<MarketPageShell federationId={REAL_FEDERATION_UUID} />);

    await waitFor(() => {
      assert.ok(screen.getByText(/Nenhum Leilão ou Negociação Aberta no Momento/i));
    });
    assert.ok(screen.getByText("€ 38,5M"));
    assert.ok(screen.getByText("€ 3,5M"));
    assert.ok(screen.getByText(/Janelas fixas/i));
    assert.equal(screen.queryByText(/€ 85M/i), null);
    assert.equal(screen.queryByText(/Master Liga Oficial/i), null);
    assert.equal(screen.queryByText(/Adriano/i), null);

    // Sem clube vinculado (observador/staff): não herda clube de terceiros
    cleanup();
    mock.restoreAll();
    mock.method(api, "get", async () => ({
      data: makeDashboardPayload({
        membership: {
          memberId: "mem-spec",
          role: "member",
          status: "spectator",
          clubId: null,
          bindingOrigin: null,
          waitlistPosition: null,
          adminPendingActionsCount: 0,
        },
        viewerClubFinance: null,
      }),
    }));

    render(<MarketPageShell federationId={REAL_FEDERATION_UUID} />);
    await waitFor(() => {
      assert.ok(screen.getByText("Sem clube vinculado"));
    });
    assert.ok(screen.getByText("Modo observador — lances desabilitados"));
  });

  it("PLT-TEN-02 (A17-01, A18-01, A19-01): 404 FEDERATION_NOT_FOUND dispara notFound() em /market sem mascarar com dados fictícios", async () => {
    currentPathname = "/app/federations/99999999-9999-4999-8999-999999999999/market";
    mock.method(api, "get", async () => {
      throw makeAxiosError(404, "FEDERATION_NOT_FOUND");
    });

    const originalConsoleError = console.error;
    console.error = () => {};
    const caught: { error: Error | null } = { error: null };
    try {
      const { Component } = await import("react");
      class CatchBoundary extends Component<
        { children: ReactNode },
        { failed: boolean }
      > {
        state = { failed: false };
        static getDerivedStateFromError(error: Error) {
          caught.error = error;
          return { failed: true };
        }
        render() {
          return this.state.failed ? <div>NOT_FOUND_CAUGHT</div> : this.props.children;
        }
      }

      render(
        <CatchBoundary>
          <MarketPageShell federationId="99999999-9999-4999-8999-999999999999" />
        </CatchBoundary>,
      );

      await waitFor(() => {
        assert.ok(screen.getByText("NOT_FOUND_CAUGHT"));
      });
    } finally {
      console.error = originalConsoleError;
    }

    assert.equal(caught.error?.message, NOT_FOUND_ERROR_MESSAGE);
  });
});
