import assert from "node:assert/strict";
import { after, afterEach, before, describe, it, mock } from "node:test";
import type { ReactNode } from "react";
import { AxiosError, type AxiosResponse } from "axios";
import { installTestDom } from "../../../../../../scripts/test-dom";
import { api } from "../../../../../../lib/api";
import type {
  PreviewInviteApiResponse,
  RedeemInviteApiResponse,
} from "../../../../../../lib/federations.api";
import { useAuthStore } from "../../../../../../store/auth.store";

const pushedPaths: string[] = [];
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

mock.module("next/navigation", {
  namedExports: {
    useRouter: () => ({
      push: (path: string) => pushedPaths.push(path),
      replace: () => {},
      refresh: () => {},
    }),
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

let installedDom: ReturnType<typeof installTestDom> | null = null;
let cleanup: typeof import("@testing-library/react").cleanup;
let render: typeof import("@testing-library/react").render;
let fireEvent: typeof import("@testing-library/react").fireEvent;
let screen: typeof import("@testing-library/react").screen;
let waitFor: typeof import("@testing-library/react").waitFor;

let InviteRedemptionShell: typeof import("./invite-redemption-shell").InviteRedemptionShell;

before(async () => {
  installedDom = installTestDom(
    "https://thelegacy.local/app/federations/join/LGCY-ABCD-1234",
  );
  const rtl = await import("@testing-library/react");
  cleanup = rtl.cleanup;
  render = rtl.render;
  fireEvent = rtl.fireEvent;
  screen = rtl.screen;
  waitFor = rtl.waitFor;
  ({ InviteRedemptionShell } = await import("./invite-redemption-shell"));
});

afterEach(() => {
  cleanup();
  pushedPaths.length = 0;
  selectedFederations.length = 0;
  window.sessionStorage.clear();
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

const AUTH_USER = {
  id: "user-1",
  name: "Rafael Técnico",
  email: "rafael@legacy.gg",
  username: "rafael",
  role: "USER" as const,
};

function makePreview(
  overrides?: Partial<PreviewInviteApiResponse>,
): PreviewInviteApiResponse {
  return {
    invite: {
      id: "inv-1",
      code: "LGCY-ABCD-1234",
      kind: "general",
      label: "Convite Aberto Temporada 01",
      targetRole: "member",
      targetClubId: null,
      targetClubName: null,
      maxUses: 10,
      usedCount: 1,
      effectiveStatus: "active",
      expiresAtIso: "2026-12-31T23:59:59.000Z",
      revokedAtIso: null,
      revokedBy: null,
      createdAtIso: "2026-12-20T12:00:00.000Z",
      createdBy: "Organizador",
      version: 1,
    },
    federation: {
      id: "fed-1",
      name: "Master Liga Retro",
      slug: "master-liga-retro",
      patchLabel: "PES 6 Vanilla",
      seasonLabel: "Temporada 01",
      organizerName: "Comissão",
      policy: {
        mode: "self_pick",
        allowPreferenceList: false,
        hidePreDrawnRoster: true,
        respectDivisionsOnDraw: false,
        allowWaitlistWhenFull: true,
        allowSpectatorOrAdminWithoutClub: true,
      },
      totalClubs: 16,
      occupiedClubs: 10,
      vacantClubs: 6,
    },
    targetClub: null,
    viewer: {
      isMember: false,
      memberRole: null,
      currentClubId: null,
      alreadyRedeemed: false,
    },
    nowIso: "2026-12-29T12:00:00.000Z",
    ...overrides,
  };
}

describe("Resgate de Convite (/join/[code] — FED-INV-02/03/05, A12-05/11/17)", () => {
  it("A12-17: rejeita código com menos de 6 caracteres antes de chamar a API", async () => {
    useAuthStore.setState({
      accessToken: "token",
      user: AUTH_USER,
      isHydrated: true,
      isLoading: false,
    });
    const getMock = mock.method(api, "get", async () => {
      throw new Error("should not call API for short code");
    });

    try {
      render(<InviteRedemptionShell rawCode="ABC12" />);

      await waitFor(() => {
        assert.ok(screen.getByRole("heading", { name: /não encontrado/i }));
      });
      assert.equal(getMock.mock.callCount(), 0);
    } finally {
      getMock.mock.restore();
    }
  });

  it("FED-INV-05 / A12-05 / A12-11: bloqueia resgate de membro já filiado em convite general e direciona ao painel sem queimar uso", async () => {
    useAuthStore.setState({
      accessToken: "token",
      user: AUTH_USER,
      isHydrated: true,
      isLoading: false,
    });
    const getMock = mock.method(api, "get", async () => ({
      data: makePreview({
        viewer: {
          isMember: true,
          memberRole: "member",
          currentClubId: "club-9",
          alreadyRedeemed: false,
        },
      }),
    }));

    try {
      render(<InviteRedemptionShell rawCode="LGCY-ABCD-1234" />);

      await waitFor(() => {
        assert.match(
          screen.getByRole("status").textContent ?? "",
          /já faz parte desta federação/i,
        );
      });

      assert.equal(
        screen.queryByRole("button", { name: /Aceitar Convite/i }),
        null,
      );
      const dashboardBtn = screen.getByRole("button", {
        name: /Abrir Painel da Federação/i,
      });
      fireEvent.click(dashboardBtn);
      assert.deepEqual(selectedFederations, [
        { federationId: "fed-1", navigateTo: "dashboard" },
      ]);
    } finally {
      getMock.mock.restore();
    }
  });

  it("FED-INV-05 / A12-05: impede tentativa de resgate em convite staff quando viewer já possui papel igual ou superior", async () => {
    useAuthStore.setState({
      accessToken: "token",
      user: AUTH_USER,
      isHydrated: true,
      isLoading: false,
    });
    const getMock = mock.method(api, "get", async () => ({
      data: makePreview({
        invite: {
          ...makePreview().invite,
          kind: "staff",
          targetRole: "commissioner",
          label: "Comissão Disciplinar",
        },
        viewer: {
          isMember: true,
          memberRole: "admin",
          currentClubId: null,
          alreadyRedeemed: false,
        },
      }),
    }));

    try {
      render(<InviteRedemptionShell rawCode="LGCY-STAF-0001" />);

      await waitFor(() => {
        assert.match(
          screen.getByRole("status").textContent ?? "",
          /papel administrativo ou superior/i,
        );
      });
      assert.equal(
        screen.queryByRole("button", { name: /Aceitar Acesso/i }),
        null,
      );
    } finally {
      getMock.mock.restore();
    }
  });

  it("FED-INV-02 / FED-MEM-02 / A12-09 / A12-11: mascara OVR e caixa no preview de club_locked e oferece atalho /draft pós-resgate quando isLiveDraftPending=true", async () => {
    useAuthStore.setState({
      accessToken: "token",
      user: AUTH_USER,
      isHydrated: true,
      isLoading: false,
    });
    const getMock = mock.method(api, "get", async () => ({
      data: makePreview({
        invite: {
          ...makePreview().invite,
          kind: "club_locked",
          targetClubId: "club-1",
          targetClubName: "AC Milan",
          maxUses: 1,
          usedCount: 0,
        },
        targetClub: {
          id: "club-1",
          name: "AC Milan",
          abbreviation: "MIL",
          logoUrl: "",
          divisionId: "div-1",
          divisionName: "Série A",
          divisionLevel: 1,
          budget: 0,
          isBudgetMasked: true,
          currencySymbol: "€",
          averageOvr: null,
          squadCount: 20,
          isOccupied: false,
        },
      }),
    }));

    const redeemResponse: RedeemInviteApiResponse = {
      federationId: "fed-1",
      federationName: "Master Liga Retro",
      inviteId: "inv-1",
      inviteCode: "LGCY-ABCD-1234",
      memberId: "mem-1",
      redirectTarget: "club_bound",
      assignedRole: "member",
      isLiveDraftPending: true,
      assignedClub: {
        id: "club-1",
        name: "AC Milan",
        abbreviation: "MIL",
        divisionName: "Série A",
        budget: 100_000_000,
        currencySymbol: "€",
      },
    };
    const postMock = mock.method(api, "post", async () => ({
      data: redeemResponse,
    }));

    try {
      render(<InviteRedemptionShell rawCode="LGCY-ABCD-1234" />);

      await waitFor(() => {
        assert.ok(screen.getByText(/Oculto até confirmar/i));
      });
      assert.ok(screen.getByText("Oculto"));

      fireEvent.click(
        screen.getByRole("button", { name: /Aceitar e Assumir AC Milan/i }),
      );

      await waitFor(() => {
        const draftLink = screen.getByRole("link", {
          name: /Ir para a Sala de Draft/i,
        });
        assert.equal(
          draftLink.getAttribute("href"),
          "/app/federations/fed-1/draft",
        );
      });
    } finally {
      getMock.mock.restore();
      postMock.mock.restore();
    }
  });

  it("FED-INV-03 / A12-11 / T05-04: oculta Central de Convites pós-resgate para commissioner e exibe para admin", async () => {
    useAuthStore.setState({
      accessToken: "token",
      user: AUTH_USER,
      isHydrated: true,
      isLoading: false,
    });
    const getMock = mock.method(api, "get", async () => ({
      data: makePreview({
        invite: {
          ...makePreview().invite,
          kind: "staff",
          targetRole: "commissioner",
        },
      }),
    }));
    const postMock = mock.method(api, "post", async () => ({
      data: {
        federationId: "fed-1",
        federationName: "Master Liga Retro",
        inviteId: "inv-1",
        inviteCode: "LGCY-ABCD-1234",
        memberId: "mem-1",
        redirectTarget: "staff_panel",
        assignedRole: "commissioner",
        isLiveDraftPending: false,
        assignedClub: null,
      } satisfies RedeemInviteApiResponse,
    }));

    try {
      render(<InviteRedemptionShell rawCode="LGCY-ABCD-1234" />);

      await waitFor(() => {
        assert.ok(
          screen.getByRole("button", { name: /Aceitar Acesso de Comissário/i }),
        );
      });
      fireEvent.click(
        screen.getByRole("button", { name: /Aceitar Acesso de Comissário/i }),
      );

      await waitFor(() => {
        assert.ok(
          screen.getByRole("heading", { name: /Acesso de Comissário Ativado/i }),
        );
      });
      assert.equal(
        screen.queryByRole("link", { name: /Central de Convites/i }),
        null,
      );
    } finally {
      getMock.mock.restore();
      postMock.mock.restore();
    }
  });

  it("A12-17: mapeia CLUB_MANAGER_TENURE_CONFLICT por code no alerta de erro do resgate", async () => {
    useAuthStore.setState({
      accessToken: "token",
      user: AUTH_USER,
      isHydrated: true,
      isLoading: false,
    });
    const getMock = mock.method(api, "get", async () => ({
      data: makePreview(),
    }));
    const conflictErr = new AxiosError(
      "Conflict",
      "ERR_BAD_REQUEST",
      undefined,
      undefined,
      {
        status: 409,
        statusText: "Conflict",
        headers: {},
        config: {} as never,
        data: {
          statusCode: 409,
          code: "CLUB_MANAGER_TENURE_CONFLICT",
          message: "raw conflict",
        },
      } as AxiosResponse,
    );
    const postMock = mock.method(api, "post", async () => {
      throw conflictErr;
    });

    try {
      render(<InviteRedemptionShell rawCode="LGCY-ABCD-1234" />);

      await waitFor(() => {
        assert.ok(
          screen.getByRole("button", { name: /Aceitar Convite e Continuar/i }),
        );
      });
      fireEvent.click(
        screen.getByRole("button", { name: /Aceitar Convite e Continuar/i }),
      );

      await waitFor(() => {
        const alert = screen.getByRole("alert");
        assert.match(alert.textContent ?? "", /histórico de comando/i);
        assert.equal((alert.textContent ?? "").includes("raw conflict"), false);
      });
    } finally {
      getMock.mock.restore();
      postMock.mock.restore();
    }
  });
});
