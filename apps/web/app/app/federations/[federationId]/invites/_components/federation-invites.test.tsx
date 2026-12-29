import assert from "node:assert/strict";
import { after, afterEach, before, describe, it, mock } from "node:test";
import { createContext, useContext, type ReactNode } from "react";
import { AxiosError, type AxiosResponse } from "axios";
import { installTestDom } from "../../../../../../scripts/test-dom";
import { api } from "../../../../../../lib/api";
import type { ListFederationInvitesApiResponse } from "../../../../../../lib/federations.api";
import { useAuthStore } from "../../../../../../store/auth.store";
import type { OnboardingClub } from "../../../_shared/club-assignment";
import type { FederationInvite } from "../../../_shared/federation-invites";

const selectFederationCalls: Array<{
  federationId: string;
  navigateTo?: string;
}> = [];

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
        selectFederationCalls.push({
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
  disabled?: boolean;
}
const SelectContext = createContext<MockSelectCtx | null>(null);

mock.module("@repo/ui/components/ui/select", {
  namedExports: {
    Select: ({
      value,
      onValueChange,
      disabled,
      children,
    }: {
      value?: string;
      onValueChange?: (val: string) => void;
      disabled?: boolean;
      children: ReactNode;
    }) => (
      <SelectContext.Provider
        value={{
          value: value ?? "",
          onValueChange: onValueChange ?? (() => {}),
          disabled,
        }}
      >
        <div>{children}</div>
      </SelectContext.Provider>
    ),
    SelectTrigger: ({
      id,
      "aria-label": ariaLabel,
      children,
    }: {
      id?: string;
      "aria-label"?: string;
      children: ReactNode;
    }) => (
      <div id={id} data-testid="mock-select-trigger" aria-label={ariaLabel}>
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
          aria-label="mock-select-options"
          value={ctx?.value ?? ""}
          disabled={ctx?.disabled}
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

let FederationInvitesManager: typeof import("./federation-invites-manager").FederationInvitesManager;
let FederationInvitesShell: typeof import("./federation-invites-shell").FederationInvitesShell;
let CreateInviteModal: typeof import("./create-invite-modal").CreateInviteModal;

before(async () => {
  installedDom = installTestDom("https://thelegacy.local/app/federations/fed-1/invites");
  const rtl = await import("@testing-library/react");
  cleanup = rtl.cleanup;
  render = rtl.render;
  fireEvent = rtl.fireEvent;
  screen = rtl.screen;
  waitFor = rtl.waitFor;
  ({ FederationInvitesManager } = await import("./federation-invites-manager"));
  ({ FederationInvitesShell } = await import("./federation-invites-shell"));
  ({ CreateInviteModal } = await import("./create-invite-modal"));
});

afterEach(() => {
  cleanup();
  selectFederationCalls.length = 0;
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
  name: "Carlos Admin",
  email: "carlos@legacy.gg",
  username: "carlos",
  role: "USER" as const,
};

function makeClub(overrides?: Partial<OnboardingClub>): OnboardingClub {
  return {
    id: "club-1",
    name: "AC Milan",
    abbreviation: "MIL",
    logoUrl: "",
    divisionId: "div-1",
    divisionName: "Série A",
    divisionLevel: 1,
    budget: 100_000_000,
    currencySymbol: "€",
    averageOvr: 84.0,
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

function makeInvite(
  overrides?: Partial<FederationInvite & { effectiveStatus: "active" | "revoked" | "expired" | "exhausted" | "club_occupied" }>,
) {
  return {
    id: "inv-1",
    federationId: "fed-1",
    code: "LGCY-ABCD-1234",
    kind: "general" as const,
    label: "Lote Discord Temporada 01",
    targetRole: "member" as const,
    targetClubId: null,
    targetClubName: null,
    targetClubAbbreviation: null,
    targetDivisionName: null,
    maxUses: 10,
    usedCount: 2,
    expiresAtIso: "2026-12-31T23:59:59.000Z",
    revokedAtIso: null,
    revokedBy: null,
    createdAtIso: "2026-12-20T12:00:00.000Z",
    createdBy: "Carlos Admin",
    redemptions: [],
    version: 1,
    effectiveStatus: "active" as const,
    ...overrides,
  };
}

function makeInvitesResponse(
  overrides?: Partial<ListFederationInvitesApiResponse>,
): ListFederationInvitesApiResponse {
  return {
    actorRole: "owner",
    canManageInvites: true,
    federation: {
      id: "fed-1",
      name: "Master Liga Brasil",
      slug: "master-liga-brasil",
      patchLabel: "PES 6 Vanilla",
      seasonLabel: "Temporada 01",
      timezone: "America/Manaus",
      policy: {
        mode: "self_pick",
        allowPreferenceList: false,
        hidePreDrawnRoster: true,
        respectDivisionsOnDraw: false,
        allowWaitlistWhenFull: true,
        allowSpectatorOrAdminWithoutClub: true,
      },
    },
    clubs: [makeClub()],
    invites: [
      makeInvite(),
      makeInvite({
        id: "inv-revoked",
        code: "LGCY-REVK-9999",
        label: "Convite Antigo Revogado",
        revokedAtIso: "2026-12-21T15:00:00.000Z",
        revokedBy: "Carlos Admin",
        effectiveStatus: "revoked",
      }),
    ],
    auditLog: [
      {
        id: "aud-1",
        action: "invite_created",
        actorName: "Carlos Admin",
        inviteCode: "LGCY-ABCD-1234",
        summary: "Convite emitido.",
        timestampIso: "2026-12-20T16:30:00.000Z",
      },
    ],
    nowIso: "2026-12-29T12:00:00.000Z",
    ...overrides,
  };
}

describe("Central de Convites (/invites — FED-INV-03/04, A12-01/10/13)", () => {
  it("FED-INV-03 / FED-INV-04 / A12-01 / A12-10 / PLT-TIM-01: usa canManageInvites da API (sem depender do store), esconde Rotacionar em revogados e formata horário em Federation.timezone", async () => {
    useAuthStore.setState({
      accessToken: "token",
      user: AUTH_USER,
      isHydrated: true,
      isLoading: false,
    });

    const getMock = mock.method(api, "get", async () => ({
      data: makeInvitesResponse(),
    }));

    try {
      render(<FederationInvitesShell federationId="fed-1" />);

      await waitFor(() => {
        assert.ok(
          screen.getByRole("button", { name: /Novo Convite/i }),
        );
      });

      // A12-13: breadcrumb clicável de membro derivado do headerInfo sem depender de memberships[]
      const fedBreadcrumbButton = screen.getByRole("button", {
        name: "Master Liga Brasil",
      });
      fireEvent.click(fedBreadcrumbButton);
      assert.deepEqual(selectFederationCalls, [
        { federationId: "fed-1", navigateTo: "dashboard" },
      ]);

      // A12-10: apenas 1 botão Rotacionar (para o ativo); convite revogado não exibe Rotacionar nem Revogar
      const rotateButtons = screen.getAllByRole("button", {
        name: /Rotacionar/i,
      });
      assert.equal(rotateButtons.length, 1);

      // PLT-TIM-01: 16:30 UTC em America/Manaus (UTC-4) => 20/12 12:30
      assert.ok(screen.getByText("20/12 12:30"));
    } finally {
      getMock.mock.restore();
    }
  });

  it("FED-INV-03 / A12-01: oculta Novo Convite e Criar Convite no empty state quando API retorna canManageInvites=false", async () => {
    useAuthStore.setState({
      accessToken: "token",
      user: AUTH_USER,
      isHydrated: true,
      isLoading: false,
    });

    const getMock = mock.method(api, "get", async () => ({
      data: makeInvitesResponse({
        actorRole: "commissioner",
        canManageInvites: false,
        invites: [],
      }),
    }));

    try {
      render(<FederationInvitesManager federationId="fed-1" />);

      await waitFor(() => {
        assert.ok(
          screen.getByRole("heading", { name: /Nenhum convite encontrado/i }),
        );
      });

      assert.equal(
        screen.queryByRole("button", { name: /Novo Convite/i }),
        null,
      );
      assert.equal(
        screen.queryByRole("button", { name: /Criar Convite/i }),
        null,
      );
    } finally {
      getMock.mock.restore();
    }
  });

  it("FED-INV-03 / A12-01: exibe estado de erro amigável com retry quando API retorna 403 INSUFFICIENT_FEDERATION_ROLE", async () => {
    useAuthStore.setState({
      accessToken: "token",
      user: AUTH_USER,
      isHydrated: true,
      isLoading: false,
    });

    const forbidden = new AxiosError(
      "Forbidden",
      "ERR_BAD_REQUEST",
      undefined,
      undefined,
      {
        status: 403,
        statusText: "Forbidden",
        headers: {},
        config: {} as never,
        data: {
          statusCode: 403,
          code: "INSUFFICIENT_FEDERATION_ROLE",
          message: "raw",
        },
      } as AxiosResponse,
    );

    const getMock = mock.method(api, "get", async () => {
      throw forbidden;
    });

    try {
      render(<FederationInvitesManager federationId="fed-1" />);

      await waitFor(() => {
        assert.ok(screen.getByRole("alert"));
      });
      assert.match(
        screen.getByRole("alert").textContent ?? "",
        /permissão administrativa/i,
      );
      assert.ok(screen.getByRole("button", { name: /Tentar Novamente/i }));
    } finally {
      getMock.mock.restore();
    }
  });

  it("A12-13: CreateInviteModal preserva digitação quando vacantClubs atualiza com modal aberto e atualiza rótulo auto-preenchido ao trocar clube", () => {
    const clubA = makeClub({ id: "club-a", name: "AC Milan" });
    const clubB = makeClub({ id: "club-b", name: "Real Madrid", abbreviation: "RMA" });
    const clubC = makeClub({ id: "club-c", name: "Inter Milan", abbreviation: "INT" });

    const { rerender } = render(
      <CreateInviteModal
        open={true}
        onOpenChange={() => {}}
        federationName="Master Liga Brasil"
        vacantClubs={[clubA, clubB]}
        clubsWithActiveInviteIds={new Set()}
        onCreateInvite={() => ({ ok: true, invite: makeInvite() })}
      />,
    );

    // Seleciona modo Clube Direto -> auto-preenche rótulo com AC Milan
    fireEvent.click(screen.getByRole("button", { name: /Clube Direto/i }));
    const labelInput = screen.getByLabelText(
      /Rótulo Interno/i,
    ) as HTMLInputElement;
    assert.equal(labelInput.value, "Reposição Direta — AC Milan");

    // Troca o clube no <Select> -> rótulo auto-preenchido acompanha Real Madrid
    const clubSelect = screen.getByLabelText("mock-select-options");
    fireEvent.change(clubSelect, { target: { value: "club-b" } });
    assert.equal(labelInput.value, "Reposição Direta — Real Madrid");

    // Admin edita manualmente o rótulo
    fireEvent.change(labelInput, { target: { value: "Convite VIP do João" } });
    assert.equal(labelInput.value, "Convite VIP do João");

    // vacantClubs muda em background enquanto o modal permanece aberto -> NÃO apaga o texto digitado
    rerender(
      <CreateInviteModal
        open={true}
        onOpenChange={() => {}}
        federationName="Master Liga Brasil"
        vacantClubs={[clubC, clubB]}
        clubsWithActiveInviteIds={new Set()}
        onCreateInvite={() => ({ ok: true, invite: makeInvite() })}
      />,
    );
    assert.equal(labelInput.value, "Convite VIP do João");
  });
});
