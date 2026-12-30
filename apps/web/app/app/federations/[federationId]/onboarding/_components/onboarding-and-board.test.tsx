import assert from "node:assert/strict";
import { after, afterEach, before, describe, it, mock } from "node:test";
import { createContext, useContext, type ReactNode } from "react";
import { installTestDom } from "../../../../../../scripts/test-dom";
import { api } from "../../../../../../lib/api";
import type { FederationOnboardingApiResponse } from "../../../../../../lib/federations.api";
import { useAuthStore } from "../../../../../../store/auth.store";
import type {
  ClubAssignmentPolicy,
  OnboardingClub,
  OnboardingDivision,
  OnboardingUnassignedMember,
  WaitlistEntry,
} from "../../../_shared/club-assignment";
import type { UserFederationMembership } from "../../../_shared/user-memberships";

const selectedFederations: Array<{ federationId: string; navigateTo?: string }> = [];

mock.module("next/link", {
  defaultExport: function MockLink({
    href,
    children,
    className,
  }: {
    href: string;
    children: ReactNode;
    className?: string;
  }) {
    return (
      <a href={href} className={className}>
        {children}
      </a>
    );
  },
});

mock.module("../../../../../../components/active-federation-provider", {
  namedExports: {
    useActiveFederation: () => ({
      isHydrated: true,
      memberships: [],
      membershipsError: null,
      activeMembership: null,
      selectFederation: (
        federationId: string,
        options?: { navigateTo?: string },
      ) => {
        selectedFederations.push({
          federationId,
          navigateTo: options?.navigateTo,
        });
      },
      refreshMemberships: async () => {},
      openJoinInviteModal: () => {},
    }),
  },
});

interface MockSelectCtx {
  value: string;
  onValueChange: (val: string) => void;
  ariaLabel?: string;
}
const SelectContext = createContext<MockSelectCtx | null>(null);

mock.module("@repo/ui/components/ui/select", {
  namedExports: {
    Select: ({
      value,
      onValueChange,
      children,
    }: {
      value?: string;
      onValueChange?: (val: string) => void;
      children: ReactNode;
    }) => (
      <SelectContext.Provider
        value={{
          value: value ?? "",
          onValueChange: onValueChange ?? (() => {}),
        }}
      >
        <div>{children}</div>
      </SelectContext.Provider>
    ),
    SelectTrigger: ({
      "aria-label": ariaLabel,
      children,
    }: {
      "aria-label"?: string;
      children: ReactNode;
    }) => (
      <div data-select-label={ariaLabel} aria-label={ariaLabel}>
        {children}
      </div>
    ),
    SelectValue: ({ placeholder }: { placeholder?: string }) => {
      const ctx = useContext(SelectContext);
      return <span>{ctx?.value || placeholder}</span>;
    },
    SelectContent: ({ children }: { children: ReactNode }) => {
      const ctx = useContext(SelectContext);
      return (
        <select
          data-testid="mock-select"
          value={ctx?.value ?? ""}
          onChange={(e) => ctx?.onValueChange(e.target.value)}
        >
          {children}
        </select>
      );
    },
    SelectItem: ({
      value,
      disabled,
      children,
    }: {
      value: string;
      disabled?: boolean;
      children: ReactNode;
    }) => (
      <option value={value} disabled={disabled}>
        {children}
      </option>
    ),
  },
});

let installedDom: ReturnType<typeof installTestDom> | null = null;
let cleanup: typeof import("@testing-library/react").cleanup;
let render: typeof import("@testing-library/react").render;
let fireEvent: typeof import("@testing-library/react").fireEvent;
let screen: typeof import("@testing-library/react").screen;
let waitFor: typeof import("@testing-library/react").waitFor;

let AdminAssignmentBoard: typeof import("./admin-assignment-board").AdminAssignmentBoard;
let SelfPickClubGrid: typeof import("./self-pick-club-grid").SelfPickClubGrid;
let OnboardingStatusSidebar: typeof import("./onboarding-status-sidebar").OnboardingStatusSidebar;
let ClubOnboardingShell: typeof import("./club-onboarding-shell").ClubOnboardingShell;
let FederationHeroBanner: typeof import("../../../../_components/federation-hero-banner").FederationHeroBanner;
let MembershipClubCard: typeof import("../../../../my-federations/_components/membership-club-card").MembershipClubCard;

before(async () => {
  installedDom = installTestDom(
    "https://thelegacy.local/app/federations/fed-1/onboarding",
  );
  const rtl = await import("@testing-library/react");
  cleanup = rtl.cleanup;
  render = rtl.render;
  fireEvent = rtl.fireEvent;
  screen = rtl.screen;
  waitFor = rtl.waitFor;
  ({ AdminAssignmentBoard } = await import("./admin-assignment-board"));
  ({ SelfPickClubGrid } = await import("./self-pick-club-grid"));
  ({ OnboardingStatusSidebar } = await import("./onboarding-status-sidebar"));
  ({ ClubOnboardingShell } = await import("./club-onboarding-shell"));
  ({ FederationHeroBanner } = await import(
    "../../../../_components/federation-hero-banner"
  ));
  ({ MembershipClubCard } = await import(
    "../../../../my-federations/_components/membership-club-card"
  ));
});

afterEach(() => {
  cleanup();
  selectedFederations.length = 0;
  useAuthStore.setState({
    accessToken: null,
    user: null,
    isHydrated: true,
    isLoading: false,
  });
});

after(async () => {
  await installedDom?.teardown();
});

const DEFAULT_POLICY: ClubAssignmentPolicy = {
  mode: "self_pick",
  allowPreferenceList: true,
  hidePreDrawnRoster: true,
  respectDivisionsOnDraw: false,
  allowWaitlistWhenFull: true,
  allowSpectatorOrAdminWithoutClub: true,
};

const DIV_A: OnboardingDivision = {
  id: "div-a",
  name: "Série A",
  acronym: "SRA",
  divisionLevel: 1,
  color: "#9cff93",
  clubsCount: 4,
};

function makeClub(overrides?: Partial<OnboardingClub>): OnboardingClub {
  return {
    id: "club-1",
    name: "AC Milan",
    abbreviation: "MIL",
    logoUrl: "",
    divisionId: "div-a",
    divisionName: "Série A",
    divisionLevel: 1,
    budget: 120_000_000,
    isBudgetMasked: false,
    currencySymbol: "€",
    averageOvr: 84.5,
    squadCount: 20,
    highlightPlayers: [],
    standing: null,
    isEconomyFrozen: true,
    isOccupied: false,
    isReservedByInvite: false,
    managerId: null,
    managerName: null,
    managerUsername: null,
    version: 1,
    ...overrides,
  };
}

describe("Onboarding, AdminAssignmentBoard, SelfPickClubGrid & RBAC UI (A12-06..13, T05-04)", () => {
  it("FED-MEM-04 / FED-MEM-06 / A12-06: AdminAssignmentBoard permite atribuição direta a membros sem clube e escolher clube explícito na Fila FIFO", () => {
    const clubs = [
      makeClub({ id: "club-a", name: "Arsenal", abbreviation: "ARS" }),
      makeClub({ id: "club-b", name: "Chelsea", abbreviation: "CHE" }),
    ];
    const unassigned: OnboardingUnassignedMember[] = [
      {
        memberId: "mem-owner",
        userId: "u-owner",
        memberName: "João Fundador",
        memberUsername: "joao",
        role: "owner",
        status: "staff",
        waitlistPosition: null,
        joinedAtIso: "2026-12-20T10:00:00.000Z",
      },
    ];
    const waitlist: WaitlistEntry[] = [
      {
        memberId: "mem-wait-1",
        memberName: "Lucas Fila",
        memberUsername: "lucas",
        joinedAtIso: "2026-12-21T10:00:00.000Z",
        position: 1,
      },
    ];
    const assignedCalls: Array<{ clubId: string; memberId: string }> = [];

    render(
      <AdminAssignmentBoard
        clubs={clubs}
        unassignedMembers={unassigned}
        requests={[]}
        waitlist={waitlist}
        onAssignClub={({ clubId, targetMember }) => {
          assignedCalls.push({ clubId, memberId: targetMember.id });
        }}
        onRejectRequest={() => {}}
      />,
    );

    const selects = screen.getAllByTestId("mock-select");
    assert.equal(selects.length, 2);

    // Atribuição direta escolhendo o 2º clube (Chelsea) para o owner sem clube
    fireEvent.change(selects[0]!, { target: { value: "club-b" } });
    fireEvent.click(screen.getByRole("button", { name: /Atribuir Clube/i }));

    // Promoção da Fila FIFO escolhendo Chelsea (não mais hardcoded para clubs[0] = Arsenal!)
    fireEvent.change(selects[1]!, { target: { value: "club-b" } });
    fireEvent.click(screen.getByRole("button", { name: /^Promover$/i }));

    assert.deepEqual(assignedCalls, [
      { clubId: "club-b", memberId: "mem-owner" },
      { clubId: "club-b", memberId: "mem-wait-1" },
    ]);
  });

  it("FED-INV-01: AdminAssignmentBoard exige confirmação explícita antes de atribuir clube reservado por convite direto (auto-revogação)", () => {
    const reservedClub = makeClub({
      id: "club-res",
      name: "Inter de Milão",
      abbreviation: "INT",
      isReservedByInvite: true,
    });
    const unassigned: OnboardingUnassignedMember[] = [
      {
        memberId: "mem-1",
        userId: "u-1",
        memberName: "Carla Técnica",
        memberUsername: "carla",
        role: "member",
        status: "unassigned",
        waitlistPosition: null,
        joinedAtIso: "2026-12-20T10:00:00.000Z",
      },
    ];
    const assignedCalls: string[] = [];

    render(
      <AdminAssignmentBoard
        clubs={[reservedClub]}
        unassignedMembers={unassigned}
        requests={[]}
        waitlist={[]}
        onAssignClub={({ clubId }) => assignedCalls.push(clubId)}
        onRejectRequest={() => {}}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: /Atribuir Clube/i }));
    // Ainda não deve ter disparado sem confirmar a revogação do convite
    assert.equal(assignedCalls.length, 0);
    assert.ok(screen.getByText(/Clube Reservado por Convite/i));

    fireEvent.click(
      screen.getByRole("button", { name: /Confirmar e Revogar Convite/i }),
    );
    assert.deepEqual(assignedCalls, ["club-res"]);
  });

  it("FED-MEM-09 / A12-07 / PLT-TIM-01: OnboardingStatusSidebar mantém card visível para staff mesmo com allowSpectatorOrAdminWithoutClub=false e redireciona para /app", () => {
    render(
      <OnboardingStatusSidebar
        federationId="fed-1"
        timezone="America/Manaus"
        policy={{
          ...DEFAULT_POLICY,
          allowSpectatorOrAdminWithoutClub: false,
        }}
        isPreDrawnRoster={false}
        stats={{
          totalClubs: 16,
          occupiedClubs: 10,
          vacantClubs: 6,
          eligibleClubsCount: 6,
          waitlistCount: 0,
          pendingRequestsCount: 0,
          checkedInDrawCount: 0,
        }}
        currentMemberRole="owner"
        currentMemberClubId={null}
        enteredWithoutClub={true}
        currentUserWaitlistEntry={null}
        auditLog={[
          {
            id: "a1",
            action: "admin_assigned",
            actorName: "Admin",
            summary: "Teste",
            timestampIso: "2026-12-20T16:45:00.000Z",
          },
        ]}
        onJoinWaitlist={() => {}}
        onLeaveWaitlist={() => {}}
        onEnterWithoutClub={() => {}}
      />,
    );

    assert.ok(screen.getByText(/Gestão \/ Staff Sem Clube/i));
    assert.ok(screen.getByText("12:45"));
    assert.equal(
      screen.queryByRole("link", { name: /Mercado/i }),
      null,
    );

    fireEvent.click(
      screen.getByRole("button", { name: /Abrir Painel da Federação/i }),
    );
    assert.deepEqual(selectedFederations, [
      { federationId: "fed-1", navigateTo: "dashboard" },
    ]);
  });

  it("FED-INV-01 / FED-MEM-02 / FED-MEM-06 / A12-08/09/10/13: SelfPickClubGrid exibe Reservado por convite, bloqueia FIFO, mascara caixa, trata isMidSeason e reseta onlyAvailable ao virar Organizador", () => {
    const clubs = [
      makeClub({
        id: "club-vacant",
        name: "Milan",
        abbreviation: "MIL",
        isBudgetMasked: true,
      }),
      makeClub({
        id: "club-reserved",
        name: "Real Madrid",
        abbreviation: "RMA",
        isReservedByInvite: true,
      }),
      makeClub({
        id: "club-occupied",
        name: "Barcelona",
        abbreviation: "BAR",
        isOccupied: true,
        managerId: "mgr-1",
        managerName: "Pedro",
        managerUsername: "pedro",
        averageOvr: 86.2,
      }),
    ];

    const { rerender } = render(
      <SelfPickClubGrid
        clubs={clubs}
        divisions={[DIV_A]}
        policy={DEFAULT_POLICY}
        isPreDrawnRoster={true}
        isMidSeason={true}
        isAdminViewer={false}
        currentMemberClubId={null}
        waitlistCount={2}
        currentUserWaitlistPosition={2}
        onSelectClubToClaim={() => {}}
      />,
    );

    // Somente vagos ativo inicialmente (Barcelona ocupado oculto)
    assert.equal(screen.queryByText("Barcelona"), null);
    assert.ok(screen.getAllByText(/Reservado por convite/i).length >= 1);
    assert.ok(screen.getByText(/Prioridade da Fila FIFO ativa/i));
    assert.equal(screen.getAllByText("Em andamento").length, 2);
    assert.ok(screen.getAllByText("Oculto").length >= 1);

    // Ao alternar para isAdminViewer = true, onlyAvailable reseta automaticamente para false revelando Barcelona e botão Desvincular
    rerender(
      <SelfPickClubGrid
        clubs={clubs}
        divisions={[DIV_A]}
        policy={DEFAULT_POLICY}
        isPreDrawnRoster={true}
        isMidSeason={true}
        isAdminViewer={true}
        currentMemberClubId={null}
        waitlistCount={2}
        currentUserWaitlistPosition={null}
        onSelectClubToClaim={() => {}}
        onUnassignClub={() => {}}
      />,
    );

    assert.ok(screen.getByText("Barcelona"));
    assert.ok(screen.getByText("86.2"));
    assert.ok(screen.getByRole("button", { name: /Desvincular Técnico/i }));
  });

  it("FED-MEM-01 / A12-08: Etapa 01 em federação pública lotada sem fila nem espectador desabilita entrada evitando beco sem saída", async () => {
    useAuthStore.setState({
      accessToken: "token",
      user: {
        id: "u1",
        name: "Visitante",
        email: "v@legacy.gg",
        username: "visitante",
        role: "USER",
      },
      isHydrated: true,
      isLoading: false,
    });

    const fullOnboarding: FederationOnboardingApiResponse = {
      accessState: "not_joined",
      federation: {
        id: "fed-full",
        name: "Liga Fechada Lotada",
        slug: "liga-fechada-lotada",
        formatLabel: "Master Liga",
        patchLabel: "PES 6",
        organizerName: "Admin",
        visibility: "public",
        status: "open",
        currencySymbol: "€",
        timezone: "America/Sao_Paulo",
        policy: {
          ...DEFAULT_POLICY,
          allowWaitlistWhenFull: false,
          allowSpectatorOrAdminWithoutClub: false,
        },
      },
      season: {
        id: "s1",
        name: "Temporada 01",
        status: "active",
        isMidSeason: true,
        isPreDrawnRoster: false,
        isLiveDraftPending: false,
        hasActiveDraftSession: false,
      },
      membership: null,
      pendingJoinRequest: null,
      divisions: [DIV_A],
      clubs: [
        makeClub({
          id: "c1",
          isOccupied: true,
          managerId: "m1",
          managerName: "Carlos",
          managerUsername: "carlos",
        }),
      ],
      unassignedMembers: [],
      preferenceRequests: [],
      clubChangeRequests: [],
      joinRequests: [],
      drawSession: null,
      drawRounds: [],
      waitlist: [],
      auditLog: [],
      nowIso: "2026-12-29T12:00:00.000Z",
    };

    const getMock = mock.method(api, "get", async () => ({
      data: fullOnboarding,
    }));

    try {
      render(<ClubOnboardingShell federationId="fed-full" />);

      await waitFor(() => {
        assert.ok(
          screen.getByRole("heading", { name: /Federação Lotada no Momento/i }),
        );
      });
      const joinButton = screen.getByRole("button", {
        name: /Federação Lotada/i,
      }) as HTMLButtonElement;
      assert.equal(joinButton.disabled, true);
    } finally {
      getMock.mock.restore();
    }
  });

  it("FED-INV-03 / T05-04: FederationHeroBanner e MembershipClubCard ocultam links de Convites para commissioner (inclusive staff sem clube)", () => {
    const commissionerMembership: UserFederationMembership = {
      federationId: "fed-1",
      federationName: "Liga Comissão",
      federationSlug: "liga-comissao",
      formatLabel: "Master Liga",
      seasonLabel: "Temporada 01",
      patchLabel: "PES 6 Vanilla",
      organizerName: "Owner",
      policyMode: "self_pick",
      status: "staff",
      role: "commissioner",
      club: null,
      bindingOrigin: null,
      waitlistPosition: null,
      pendingPreferencesCount: 0,
      marketStatus: "open",
      nextMatch: null,
      isLiveDraftPending: false,
    };

    const { rerender } = render(
      <>
        <FederationHeroBanner
          membership={commissionerMembership}
          club={null}
          seasonStatus="active"
          adminPendingActionsCount={0}
          scenario={{
            federationId: "fed-1",
            federationName: "Liga Comissão",
            slug: "liga-comissao",
            seasonLabel: "Temporada 01",
            patchLabel: "PES 6 Vanilla",
            organizerName: "Owner",
            admissionStatus: "open",
            isMidSeason: false,
            isPreDrawnRoster: false,
            isLiveDraftPending: false,
            currencySymbol: "€",
            policy: DEFAULT_POLICY,
            divisions: [DIV_A],
            clubs: [],
            drawSeed: "",
            drawParticipants: [],
            preferenceRequests: [],
            waitlist: [],
            auditLog: [],
            currentUser: { id: "m1", name: "Juiz", username: "juiz" },
            initialMemberClubId: null,
            initialUserRole: "commissioner",
            initialEnteredWithoutClub: true,
          }}
          metadata={{
            description: null,
            established: "2026",
            verified: false,
            connectionType: null,
            economyModel: null,
            scheduleCadence: null,
            competitions: [],
            rules: [],
          }}
          occupancy={{
            totalClubs: 16,
            occupiedClubs: 10,
            vacantClubs: 6,
            occupancyPercent: 63,
          }}
          finance={null}
          winRate={null}
        />
        <MembershipClubCard
          membership={commissionerMembership}
          isActiveContext={true}
          onFocusInDashboard={() => {}}
          onActivateContextOnly={() => {}}
        />
      </>,
    );

    // Commissioner não vê nenhum link apontando para /invites
    assert.equal(screen.queryByRole("link", { name: /Convites/i }), null);
    assert.ok(screen.getByRole("link", { name: /Lobby de Vínculos/i }));

    // Quando o papel é admin, os links de Convites aparecem normalmente
    const adminMembership: UserFederationMembership = {
      ...commissionerMembership,
      role: "admin",
    };
    rerender(
      <MembershipClubCard
        membership={adminMembership}
        isActiveContext={true}
        onFocusInDashboard={() => {}}
        onActivateContextOnly={() => {}}
      />,
    );
    assert.ok(screen.getByRole("link", { name: /Convites/i }));
  });
});
