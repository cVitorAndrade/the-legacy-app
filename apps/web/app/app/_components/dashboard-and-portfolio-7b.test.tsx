import assert from "node:assert/strict";
import { after, afterEach, before, describe, it, mock } from "node:test";
import type { ReactNode } from "react";
import { installTestDom } from "../../../scripts/test-dom";
import { api } from "../../../lib/api";
import type { FederationDashboardApiResponse } from "../../../lib/federations.api";
import type {
  DashboardClubFinanceState,
  DashboardDivisionSummary,
  FederationCatalogMetadata,
} from "../../../types/federation-dashboard";
import type { ClubBindingAuditEntry } from "../federations/_shared/club-assignment";
import type {
  UserFederationClubSummary,
  UserFederationMembership,
  UserPendingJoinRequest,
} from "../federations/_shared/user-memberships";
import type { FederationOnboardingScenario } from "../federations/[federationId]/onboarding/_components/onboarding-mock-data";

const routerReplacements: string[] = [];
let currentSearchParams = new URLSearchParams();
let mockActiveFederationState: {
  isHydrated: boolean;
  memberships: UserFederationMembership[];
  pendingJoinRequests: UserPendingJoinRequest[];
  membershipsError: string | null;
  membershipsErrorCode: string | null;
  activeMembership: UserFederationMembership | null;
  selectFederation: (id: string) => void;
  refreshMemberships: () => Promise<void>;
  openJoinInviteModal: () => void;
} = {
  isHydrated: true,
  memberships: [],
  pendingJoinRequests: [],
  membershipsError: null,
  membershipsErrorCode: null,
  activeMembership: null,
  selectFederation: () => {},
  refreshMemberships: async () => {},
  openJoinInviteModal: () => {},
};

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
    usePathname: () => "/app/my-federations",
    useSearchParams: () => currentSearchParams,
    useRouter: () => ({
      push: (href: string) => {
        routerReplacements.push(href);
      },
      replace: (href: string) => {
        routerReplacements.push(href);
      },
      refresh: () => {},
    }),
  },
});

mock.module("../../../components/active-federation-provider", {
  namedExports: {
    useActiveFederation: () => mockActiveFederationState,
  },
});

let installedDom: ReturnType<typeof installTestDom> | null = null;
let cleanup: typeof import("@testing-library/react").cleanup;
let fireEvent: typeof import("@testing-library/react").fireEvent;
let render: typeof import("@testing-library/react").render;
let screen: typeof import("@testing-library/react").screen;
let waitFor: typeof import("@testing-library/react").waitFor;
let ActiveFederationDashboard: typeof import("./active-federation-dashboard").ActiveFederationDashboard;
let FederationMatchdayCard: typeof import("./federation-matchday-card").FederationMatchdayCard;
let FederationStandingsCard: typeof import("./federation-standings-card").FederationStandingsCard;
let FederationSidebarPanels: typeof import("./federation-sidebar-panels").FederationSidebarPanels;
let MyFederationsWorkspace: typeof import("../my-federations/_components/my-federations-workspace").MyFederationsWorkspace;

function makeClub(
  overrides?: Partial<UserFederationClubSummary>,
): UserFederationClubSummary {
  return {
    id: "club-1",
    name: "AC Milan",
    abbreviation: "MIL",
    logoUrl: "",
    divisionId: "div-1",
    divisionName: "Série A Elite",
    divisionLevel: 1,
    budget: 80_000_000,
    availableBalance: 75_000_000,
    escrowReserved: 5_000_000,
    currencySymbol: "€",
    averageOvr: 84.1,
    squadCount: 22,
    highlightPlayers: [],
    standing: {
      position: 1,
      played: 5,
      points: 13,
      wins: 4,
      draws: 1,
      losses: 0,
    },
    isEconomyFrozen: false,
    managerId: "mem-1",
    managerName: "Alex",
    managerUsername: "alex",
    version: 1,
    ...overrides,
  };
}

function makeMembership(
  overrides?: Partial<UserFederationMembership>,
): UserFederationMembership {
  return {
    memberId: "mem-1",
    federationId: "fed-1",
    federationName: "Master Liga Brasil",
    federationSlug: "master-liga-brasil",
    timezone: "America/Sao_Paulo",
    formatLabel: "Master Liga",
    seasonLabel: "Temporada 14",
    seasonStatus: "active",
    patchLabel: "MLB Patch",
    organizerName: "Comissão MLB",
    policyMode: "self_pick",
    status: "bound",
    role: "member",
    club: makeClub(),
    bindingOrigin: "self_pick",
    waitlistPosition: null,
    hasPendingClubPreference: false,
    pendingPreferencesCount: 0,
    adminPendingActionsCount: 0,
    marketStatus: "open",
    nextMatch: null,
    isLiveDraftPending: false,
    ...overrides,
  };
}

function makeScenario(): FederationOnboardingScenario {
  return {
    federationId: "fed-1",
    federationName: "Master Liga Brasil",
    slug: "master-liga-brasil",
    formatLabel: "Master Liga",
    seasonLabel: "Temporada 14",
    patchLabel: "MLB Patch",
    organizerName: "Comissão MLB",
    admissionStatus: "open",
    isMidSeason: true,
    isPreDrawnRoster: false,
    isLiveDraftPending: false,
    currencySymbol: "€",
    policy: {
      mode: "self_pick",
      allowPreferenceList: false,
      hidePreDrawnRoster: false,
      respectDivisionsOnDraw: false,
      allowWaitlistWhenFull: true,
      allowSpectatorOrAdminWithoutClub: true,
    },
    divisions: [],
    clubs: [],
    drawSeed: "",
    drawParticipants: [],
    preferenceRequests: [],
    waitlist: [],
    auditLog: [],
    currentUser: { id: "mem-1", name: "Alex", username: "alex" },
    initialMemberClubId: "club-1",
    initialBindingOrigin: "self_pick",
    initialUserRole: "member",
    initialEnteredWithoutClub: false,
  };
}

before(async () => {
  installedDom = installTestDom("https://thelegacy.local/app");
  const testingLibrary = await import("@testing-library/react");
  cleanup = testingLibrary.cleanup;
  fireEvent = testingLibrary.fireEvent;
  render = testingLibrary.render;
  screen = testingLibrary.screen;
  waitFor = testingLibrary.waitFor;

  ActiveFederationDashboard = (await import("./active-federation-dashboard"))
    .ActiveFederationDashboard;
  FederationMatchdayCard = (await import("./federation-matchday-card"))
    .FederationMatchdayCard;
  FederationStandingsCard = (await import("./federation-standings-card"))
    .FederationStandingsCard;
  FederationSidebarPanels = (await import("./federation-sidebar-panels"))
    .FederationSidebarPanels;
  MyFederationsWorkspace = (
    await import("../my-federations/_components/my-federations-workspace")
  ).MyFederationsWorkspace;
});

afterEach(() => {
  cleanup();
  routerReplacements.length = 0;
  currentSearchParams = new URLSearchParams();
  mockActiveFederationState = {
    isHydrated: true,
    memberships: [],
    pendingJoinRequests: [],
    membershipsError: null,
    membershipsErrorCode: null,
    activeMembership: null,
    selectFederation: () => {},
    refreshMemberships: async () => {},
    openJoinInviteModal: () => {},
  };
});

after(async () => {
  await installedDom?.teardown();
});

describe("Dashboard 7B — Matchday, Standings & Sidebar Panels (A02-01, A02-06, A02-12, T05-04)", () => {
  it("FED-INV-03 / T05-04 / A02-06: FederationMatchdayCard exibe estado honesto sem partidas fictícias e oculta Convites para commissioner", () => {
    const commissioner = makeMembership({
      role: "commissioner",
      status: "staff",
      club: null,
    });
    const { rerender } = render(
      <FederationMatchdayCard
        federationId="fed-1"
        membership={commissioner}
        club={null}
        isLiveDraftPending={false}
      />,
    );
    assert.equal(screen.queryByRole("link", { name: /Convites/i }), null);
    assert.ok(screen.getByRole("link", { name: /Central de Jogos/i }));

    // Admin vê Convites
    rerender(
      <FederationMatchdayCard
        federationId="fed-1"
        membership={{ ...commissioner, role: "admin" }}
        club={null}
        isLiveDraftPending={false}
      />,
    );
    assert.ok(screen.getByRole("link", { name: /Convites/i }));

    // Com clube vinculado e sem jogos reais, exibe estado vazio honesto (sem adversários fabricados)
    const bound = makeMembership();
    rerender(
      <FederationMatchdayCard
        federationId="fed-1"
        membership={bound}
        club={bound.club}
        isLiveDraftPending={false}
      />,
    );
    assert.ok(
      screen.getByText(/Calendário de Partidas Ainda Não Gerado/i),
    );
  });

  it("CMP-FMT-01 / CMP-ZON-01 / A02-12: FederationStandingsCard exibe legenda apenas para zonas reais configuradas", () => {
    const divisionWithZones: DashboardDivisionSummary = {
      id: "div-1",
      name: "Série A Elite",
      acronym: "SAE",
      divisionLevel: 1,
      color: "#9cff93",
      clubsCount: 4,
      format: "points_knockout",
      matchFormat: "round_trip",
      totalRounds: 6,
      promotionSlots: 0,
      relegationSlots: 1,
      knockoutQualifiers: 2,
      stages: [],
    };
    const divisionWithoutZones: DashboardDivisionSummary = {
      ...divisionWithZones,
      id: "div-2",
      format: "points",
      promotionSlots: 0,
      relegationSlots: 0,
      knockoutQualifiers: null,
    };

    const { rerender } = render(
      <FederationStandingsCard
        federationId="fed-1"
        seasonLabel="Temporada 14"
        divisions={[divisionWithZones]}
        selectedDivisionId="div-1"
        onSelectDivision={() => {}}
        standings={[makeClub()]}
        userClubId="club-1"
        isLiveDraftPending={false}
      />,
    );
    assert.ok(screen.getByText(/Mata-Mata Final \(Top 2\)/i));
    assert.ok(screen.getByText(/Rebaixamento \(1\)/i));

    rerender(
      <FederationStandingsCard
        federationId="fed-1"
        seasonLabel="Temporada 14"
        divisions={[divisionWithoutZones]}
        selectedDivisionId="div-2"
        onSelectDivision={() => {}}
        standings={[makeClub({ divisionId: "div-2" })]}
        userClubId="club-1"
        isLiveDraftPending={false}
      />,
    );
    assert.equal(screen.queryByText(/Mata-Mata Final/i), null);
    assert.equal(screen.queryByText(/Rebaixamento/i), null);
  });

  it("FIN-LED-05 / A02-01 / A02-19: FederationSidebarPanels exibe finanças reais (incl. saldo negativo), copas, fallbacks 'Não informado' e expansão do auditLog", () => {
    const finance: DashboardClubFinanceState = {
      clubId: "club-1",
      currencySymbol: "€",
      accountingBalance: -1_500_000,
      availableBalance: -2_000_000,
      escrowReserved: 500_000,
      salariesEnabled: true,
      estimatedRoundPayroll: 420_000,
      isEconomyFrozen: false,
    };
    const metadata: FederationCatalogMetadata = {
      description: null,
      established: "2026",
      verified: false,
      connectionType: null,
      economyModel: null,
      scheduleCadence: null,
      competitions: [],
      rules: [],
    };
    const auditLog: ClubBindingAuditEntry[] = Array.from(
      { length: 7 },
      (_, idx) => ({
        id: `aud-${idx + 1}`,
        timestampIso: `2026-12-0${idx + 1}T15:00:00.000Z`,
        actorName: `Ator ${idx + 1}`,
        action: "admin_assigned",
        summary: `Evento oficial número ${idx + 1}`,
      }),
    );

    render(
      <FederationSidebarPanels
        membership={makeMembership()}
        club={makeClub()}
        scenario={makeScenario()}
        divisions={[
          {
            id: "div-1",
            name: "Série A",
            acronym: "SRA",
            divisionLevel: 1,
            color: "#9cff93",
            clubsCount: 16,
            format: "points",
            matchFormat: "round_trip",
            totalRounds: 30,
            promotionSlots: 0,
            relegationSlots: 2,
            knockoutQualifiers: null,
            stages: [],
          },
        ]}
        cups={[
          {
            id: "cup-1",
            name: "Copa Nacional",
            acronym: "CPN",
            category: "main",
            format: "knockout",
            clubsCount: 16,
          },
        ]}
        liveClubs={[makeClub()]}
        auditLog={auditLog}
        metadata={metadata}
        finance={finance}
        federationTimezone="America/Sao_Paulo"
      />,
    );

    // Saldo negativo real e folha salarial real
    assert.ok(screen.getByText(/-€ 1,5M/));
    assert.ok(screen.getByText(/-€ 2M/));
    assert.ok(screen.getByText(/€ 420K/i));

    // Copa listada na estrutura
    assert.ok(screen.getByText("Copa Nacional"));

    // Fallbacks honestos "Não informado" (Conexão e Cadência)
    assert.equal(screen.getAllByText("Não informado").length, 2);

    // Audit log inicialmente mostra 5 e expande para 7 ao clicar
    assert.equal(screen.queryByText("Evento oficial número 7"), null);
    fireEvent.click(screen.getByRole("button", { name: /Ver todos \(7\)/i }));
    assert.ok(screen.getByText("Evento oficial número 7"));
  });

  it("estados-de-interface / A02-08 [regressão]: ActiveFederationDashboard exibe skeleton (nunca estado vazio) enquanto o fetch da federação ativa está pendente, trata erro e recupera no retry", async () => {
    const activeMembership = makeMembership();
    mockActiveFederationState = {
      ...mockActiveFederationState,
      isHydrated: true,
      memberships: [activeMembership],
      activeMembership,
    };

    let attempt = 0;
    let rejectFirst: (err: Error) => void = () => {};
    const dashboardPayload: FederationDashboardApiResponse = {
      federation: {
        id: "fed-1",
        name: "Master Liga Brasil",
        slug: "master-liga-brasil",
        description: "Descrição oficial.",
        timezone: "America/Sao_Paulo",
        established: "2026",
        status: "open",
        verified: true,
        formatLabel: "Master Liga",
        connectionType: "PES6J",
        economyModel: "Ledger",
        scheduleCadence: "Semanal",
        organizerName: "Comissão MLB",
        policy: {
          mode: "self_pick",
          allowPreferenceList: false,
          hidePreDrawnRoster: false,
          respectDivisionsOnDraw: false,
          allowWaitlistWhenFull: true,
          allowSpectatorOrAdminWithoutClub: true,
        },
      },
      season: {
        id: "season-1",
        number: 1,
        name: "Temporada 14",
        status: "active",
        patchLabel: "MLB Patch",
        currencySymbol: "€",
        isPreDrawnRoster: false,
        isLiveDraftPending: false,
        marketStatus: "open",
      },
      membership: {
        memberId: "mem-1",
        role: "member",
        status: "bound",
        clubId: "club-1",
        bindingOrigin: "self_pick",
        waitlistPosition: null,
        adminPendingActionsCount: 0,
      },
      viewerClubFinance: {
        clubId: "club-1",
        accountingBalance: 80_000_000,
        availableBalance: 75_000_000,
        escrowReserved: 5_000_000,
        estimatedRoundPayroll: 1_200_000,
        salariesEnabled: true,
        isEconomyFrozen: false,
        currencySymbol: "€",
      },
      divisions: [
        {
          id: "div-1",
          name: "Série A Elite",
          acronym: "SAE",
          divisionLevel: 1,
          color: "#9cff93",
          clubsCount: 16,
          format: "points",
          matchFormat: "round_trip",
          totalRounds: 30,
          promotionSlots: 0,
          relegationSlots: 2,
          knockoutQualifiers: null,
          stages: [],
        },
      ],
      cups: [],
      clubs: [makeClub()],
      occupancy: {
        totalClubs: 16,
        occupiedClubs: 10,
        vacantClubs: 6,
        occupancyPercent: 63,
      },
      recentAuditLogs: [],
    };

    const getMock = mock.method(api, "get", () => {
      attempt += 1;
      if (attempt === 1) {
        return new Promise((_, reject) => {
          rejectFirst = reject;
        });
      }
      return Promise.resolve({ data: dashboardPayload });
    });

    try {
      render(<ActiveFederationDashboard />);

      // No primeiro frame com activeMembership e fetch pendente, exibe skeleton e NUNCA estado vazio
      assert.ok(screen.getByRole("status"));
      assert.equal(
        screen.queryByText(/Comece Sua Carreira de PES 6/i),
        null,
      );

      // Erro na 1ª tentativa mostra role="alert" com botão de retry
      rejectFirst(new Error("network"));
      await waitFor(() => {
        assert.ok(screen.getByRole("alert"));
      });

      // Retry recupera e renderiza o painel da federação
      fireEvent.click(
        screen.getByRole("button", { name: /Tentar Novamente/i }),
      );
      await waitFor(() => {
        assert.ok(
          screen.getByRole("heading", { name: /Tabela & Clubes da Divisão/i }),
        );
      });
    } finally {
      getMock.mock.restore();
    }
  });
});

describe("Minhas Federações 7B — MyFederationsWorkspace (A02-07, A02-08, A02-14, A02-18)", () => {
  it("A02-08 / A02-18: cobre estados loading, erro com retry, vazio e sucesso com pedidos pendentes, badge admin e saldo negativo", () => {
    // 1. Loading
    mockActiveFederationState = {
      ...mockActiveFederationState,
      isHydrated: false,
    };
    const { rerender } = render(<MyFederationsWorkspace />);
    const statusEl = screen.getByRole("status");
    assert.equal(statusEl.getAttribute("aria-busy"), "true");

    // 2. Error com retry
    let retried = 0;
    mockActiveFederationState = {
      ...mockActiveFederationState,
      isHydrated: true,
      membershipsError: "Erro de rede ao sincronizar.",
      refreshMemberships: async () => {
        retried += 1;
      },
    };
    rerender(<MyFederationsWorkspace />);
    assert.ok(screen.getByRole("alert"));
    fireEvent.click(screen.getByRole("button", { name: /Tentar Novamente/i }));
    assert.equal(retried, 1);

    // 3. Empty
    mockActiveFederationState = {
      ...mockActiveFederationState,
      membershipsError: null,
      memberships: [],
      pendingJoinRequests: [],
    };
    rerender(<MyFederationsWorkspace />);
    assert.ok(
      screen.getByText(/Você Ainda Não Participa de Nenhuma Federação/i),
    );

    // 4. Success: pedido pendente + clube em draft com saldo negativo + staff sem clube (h2)
    const draftOwner = makeMembership({
      federationId: "fed-draft",
      federationName: "Liga Draft Ao Vivo",
      role: "owner",
      adminPendingActionsCount: 3,
      isLiveDraftPending: true,
      club: makeClub({
        id: "club-draft",
        name: "Juventus",
        abbreviation: "JUV",
        budget: -1_000_000,
      }),
    });
    const unassignedMember = makeMembership({
      federationId: "fed-unassigned",
      federationName: "Liga Sem Clube",
      role: "member",
      status: "unassigned",
      club: null,
    });
    mockActiveFederationState = {
      ...mockActiveFederationState,
      memberships: [draftOwner, unassignedMember],
      pendingJoinRequests: [
        {
          requestId: "jr-1",
          federationId: "fed-req",
          federationName: "Liga Restrita",
          federationSlug: "liga-restrita",
          patchLabel: "PES 6 Vanilla",
          organizerName: "Comissão",
          message: "Quero participar",
          createdAtIso: "2026-12-20T12:00:00.000Z",
        },
      ],
      activeMembership: draftOwner,
    };
    rerender(<MyFederationsWorkspace />);

    assert.ok(screen.getByText(/Pedidos de Entrada Enviados \(1\)/i));
    assert.ok(screen.getByText("Liga Restrita"));
    assert.ok(screen.getByText(/3 pend\./i));
    assert.ok(screen.getByRole("link", { name: /Sala de Draft/i }));
    assert.ok(screen.getByRole("heading", { level: 2, name: "Liga Sem Clube" }));
    assert.ok(screen.getAllByText(/-€ 1M/).length >= 1);
  });
});
