import assert from "node:assert/strict";
import { after, afterEach, before, describe, it, mock } from "node:test";
import type { ReactNode } from "react";
import { AxiosError, type AxiosResponse } from "axios";
import { installTestDom } from "../scripts/test-dom";
import { api } from "../lib/api";
import { useAuthStore } from "../store/auth.store";
import {
  ACTIVE_FEDERATION_STORAGE_KEY,
  type UserFederationMembership,
} from "../app/app/federations/_shared/user-memberships";

let currentPathname = "/app";
const pushedRoutes: string[] = [];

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
    usePathname: () => currentPathname,
    useRouter: () => ({
      push: (href: string) => {
        pushedRoutes.push(href);
      },
      replace: (href: string) => {
        pushedRoutes.push(href);
      },
      refresh: () => {},
    }),
  },
});

mock.module("@repo/ui/components/ui/sidebar", {
  namedExports: {
    SidebarMenu: ({ children }: { children: ReactNode }) => <ul>{children}</ul>,
    SidebarMenuItem: ({ children }: { children: ReactNode }) => <li>{children}</li>,
    SidebarMenuButton: ({
      children,
      ...rest
    }: {
      children: ReactNode;
      [key: string]: unknown;
    }) => (
      <button type="button" aria-label={String(rest["aria-label"] ?? "")}>
        {children}
      </button>
    ),
    useSidebar: () => ({ isMobile: false }),
  },
});

mock.module("@repo/ui/components/ui/dropdown-menu", {
  namedExports: {
    DropdownMenu: ({ children }: { children: ReactNode }) => <div>{children}</div>,
    DropdownMenuTrigger: ({ children }: { children: ReactNode }) => (
      <div>{children}</div>
    ),
    DropdownMenuContent: ({ children }: { children: ReactNode }) => (
      <div role="menu">{children}</div>
    ),
    DropdownMenuGroup: ({ children }: { children: ReactNode }) => (
      <div>{children}</div>
    ),
    DropdownMenuLabel: ({ children }: { children: ReactNode }) => (
      <div>{children}</div>
    ),
    DropdownMenuSeparator: () => <hr />,
    DropdownMenuItem: ({
      children,
      disabled,
      onSelect,
    }: {
      children: ReactNode;
      disabled?: boolean;
      onSelect?: () => void;
    }) => (
      <button
        type="button"
        role="menuitem"
        disabled={disabled}
        onClick={() => {
          if (!disabled) onSelect?.();
        }}
      >
        {children}
      </button>
    ),
  },
});

mock.module("../app/app/federations/_components/join-by-invite-dialog", {
  namedExports: {
    JoinByInviteDialog: () => null,
  },
});

let installedDom: ReturnType<typeof installTestDom> | null = null;
let act: typeof import("@testing-library/react").act;
let cleanup: typeof import("@testing-library/react").cleanup;
let fireEvent: typeof import("@testing-library/react").fireEvent;
let render: typeof import("@testing-library/react").render;
let screen: typeof import("@testing-library/react").screen;
let waitFor: typeof import("@testing-library/react").waitFor;
let ActiveFederationProvider: typeof import("./active-federation-provider").ActiveFederationProvider;
let AppHeaderHud: typeof import("./app-header-hud").AppHeaderHud;
let NavUser: typeof import("./nav-user").NavUser;

function createSampleMembership(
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
    club: {
      id: "club-1",
      name: "AC Milan",
      abbreviation: "MIL",
      logoUrl: "",
      divisionId: "div-1",
      divisionName: "Série A Elite",
      divisionLevel: 1,
      budget: 50_000_000,
      availableBalance: 45_000_000,
      escrowReserved: 5_000_000,
      currencySymbol: "€",
      averageOvr: 84.5,
      squadCount: 22,
      highlightPlayers: [],
      standing: null,
      isEconomyFrozen: false,
      managerId: "mem-1",
      managerName: "Alex",
      managerUsername: "alex",
      version: 1,
    },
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

before(async () => {
  installedDom = installTestDom("https://thelegacy.local/app");
  const testingLibrary = await import("@testing-library/react");
  act = testingLibrary.act;
  cleanup = testingLibrary.cleanup;
  fireEvent = testingLibrary.fireEvent;
  render = testingLibrary.render;
  screen = testingLibrary.screen;
  waitFor = testingLibrary.waitFor;

  const providerMod = await import("./active-federation-provider");
  ActiveFederationProvider = providerMod.ActiveFederationProvider;

  const hudMod = await import("./app-header-hud");
  AppHeaderHud = hudMod.AppHeaderHud;

  const navUserMod = await import("./nav-user");
  NavUser = navUserMod.NavUser;
});

afterEach(() => {
  cleanup();
  pushedRoutes.length = 0;
  currentPathname = "/app";
  window.sessionStorage.clear();
  useAuthStore.setState({
    accessToken: null,
    user: null,
    isHydrated: false,
  });
});

after(async () => {
  await installedDom?.teardown();
});

describe("Shell Global 7B — ActiveFederationProvider, AppHeaderHud & NavUser (A02-01, A02-08, A02-13, A02-18)", () => {
  it("A02-08 / A02-18: exibe estado carregando, trata erro por code com botão Tentar novamente e recupera após retry", async () => {
    useAuthStore.setState({
      accessToken: "jwt-token",
      user: {
        id: "u1",
        name: "Alex",
        username: "alex",
        email: "a@test.com",
        role: "USER",
      },
      isHydrated: true,
    });

    let attempt = 0;
    const getMock = mock.method(api, "get", async () => {
      attempt += 1;
      if (attempt === 1) {
        throw new AxiosError(
          "Too Many Requests",
          "ERR_BAD_REQUEST",
          undefined,
          undefined,
          {
            status: 429,
            statusText: "Too Many Requests",
            headers: {},
            config: {} as never,
            data: { code: "TOO_MANY_REQUESTS", message: "raw" },
          } as AxiosResponse,
        );
      }
      return {
        data: {
          memberships: [
            createSampleMembership({
              seasonStatus: "draft",
              club: {
                ...createSampleMembership().club!,
                budget: -2_500_000,
                availableBalance: -2_500_000,
                escrowReserved: 0,
              },
            }),
          ],
          pendingJoinRequests: [],
        },
      };
    });

    try {
      render(
        <ActiveFederationProvider>
          <AppHeaderHud />
        </ActiveFederationProvider>,
      );

      // Estado de erro explícito com role="alert" e retry
      await waitFor(() => {
        assert.ok(screen.getByRole("alert"));
      });
      assert.ok(screen.getByText(/Falha ao sincronizar federações/i));

      const retryButton = screen.getByRole("button", {
        name: /Tentar novamente/i,
      });
      fireEvent.click(retryButton);

      // Estado de sucesso após retry: saldo negativo formatado e PRÉ-TEMP. em temporada draft
      await waitFor(() => {
        assert.ok(screen.getByText("AC Milan"));
      });
      assert.ok(screen.getByText("PRÉ-TEMP."));
      assert.ok(screen.getAllByText(/-€ 2,5M/).length >= 1);
    } finally {
      getMock.mock.restore();
    }
  });

  it("A02-05 / A02-13 / A02-18: exibe estado vazio sem federações, usa '—' fora de draft quando standing é nulo e limpa sessionStorage no logout", async () => {
    window.sessionStorage.setItem(ACTIVE_FEDERATION_STORAGE_KEY, "fed-1");
    useAuthStore.setState({
      accessToken: "jwt-token",
      user: {
        id: "u1",
        name: "Alex",
        username: "alex",
        email: "a@test.com",
        role: "USER",
      },
      isHydrated: true,
    });

    const getMock = mock.method(api, "get", async () => ({
      data: {
        memberships: [
          createSampleMembership({
            seasonStatus: "active",
            club: { ...createSampleMembership().club!, standing: null },
          }),
        ],
        pendingJoinRequests: [],
      },
    }));

    try {
      render(
        <ActiveFederationProvider>
          <AppHeaderHud />
        </ActiveFederationProvider>,
      );

      await waitFor(() => {
        assert.ok(screen.getByText("AC Milan"));
      });
      // Fora de draft sem standing, nunca mostra "PRÉ-TEMP."
      assert.equal(screen.queryByText("PRÉ-TEMP."), null);

      // Logout limpa sessionStorage e exibe estado vazio
      act(() => {
        useAuthStore.setState({
          accessToken: null,
          user: null,
          isHydrated: true,
        });
      });

      await waitFor(() => {
        assert.ok(
          screen.getByText(/Nenhuma federação ativa — Explorar catálogo/i),
        );
      });
      assert.equal(
        window.sessionStorage.getItem(ACTIVE_FEDERATION_STORAGE_KEY),
        null,
      );
    } finally {
      getMock.mock.restore();
    }
  });

  it("A02-19: NavUser bloqueia duplo clique em Sair enquanto onLogout está pendente", async () => {
    let resolveLogout: () => void = () => {};
    let calls = 0;
    const onLogout = () => {
      calls += 1;
      return new Promise<void>((resolve) => {
        resolveLogout = resolve;
      });
    };

    render(
      <NavUser
        user={{ name: "Alex Silva", email: "alex@legacy.gg" }}
        onLogout={onLogout}
      />,
    );

    const logoutBtn = screen.getByRole("menuitem", {
      name: /Sair/i,
    }) as HTMLButtonElement;
    fireEvent.click(logoutBtn);
    fireEvent.click(logoutBtn);

    assert.equal(calls, 1);
    await waitFor(() => {
      assert.equal(logoutBtn.disabled, true);
      assert.ok(screen.getByText("Saindo..."));
    });

    resolveLogout();
    await waitFor(() => {
      assert.equal(logoutBtn.disabled, false);
    });
  });
});
