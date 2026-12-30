import assert from "node:assert/strict";
import { after, afterEach, before, describe, it, mock } from "node:test";
import type { ReactNode } from "react";
import { installTestDom } from "../../../../scripts/test-dom";
import type {
  Federation,
  PublicFederationsCatalogApiResponse,
} from "../../../../types/federation-catalog";
import type {
  UserFederationMembership,
  UserPendingJoinRequest,
} from "../_shared/user-memberships";
import { DEFAULT_FEDERATION_FILTERS } from "./federation-catalog-utils";

const routerPushCalls: string[] = [];
let routerRefreshCalls = 0;

let mockActiveFederationState: {
  isHydrated: boolean;
  memberships: UserFederationMembership[];
  pendingJoinRequests: UserPendingJoinRequest[];
  selectFederation: (id: string) => void;
  openJoinInviteModal: () => void;
} = {
  isHydrated: true,
  memberships: [],
  pendingJoinRequests: [],
  selectFederation: () => {},
  openJoinInviteModal: () => {},
};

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
    usePathname: () => "/app/federations",
    useRouter: () => ({
      push: (href: string) => {
        routerPushCalls.push(href);
      },
      replace: (href: string) => {
        routerPushCalls.push(href);
      },
      refresh: () => {
        routerRefreshCalls += 1;
      },
    }),
  },
});

mock.module("../../../../components/active-federation-provider", {
  namedExports: {
    useActiveFederation: () => mockActiveFederationState,
  },
});

mock.module("@repo/ui/components/ui/dialog", {
  namedExports: {
    Dialog: ({ open, children }: { open: boolean; children: ReactNode }) =>
      open ? <div role="dialog">{children}</div> : null,
    DialogContent: ({ children }: { children: ReactNode }) => (
      <div>{children}</div>
    ),
    DialogHeader: ({ children }: { children: ReactNode }) => (
      <div>{children}</div>
    ),
    DialogTitle: ({ children }: { children: ReactNode }) => <h2>{children}</h2>,
    DialogDescription: ({ children }: { children: ReactNode }) => (
      <p>{children}</p>
    ),
    DialogFooter: ({ children }: { children: ReactNode }) => (
      <div>{children}</div>
    ),
    DialogClose: ({ children }: { children: ReactNode }) => <>{children}</>,
  },
});

let installedDom: ReturnType<typeof installTestDom> | null = null;
let cleanup: typeof import("@testing-library/react").cleanup;
let fireEvent: typeof import("@testing-library/react").fireEvent;
let render: typeof import("@testing-library/react").render;
let screen: typeof import("@testing-library/react").screen;
let waitFor: typeof import("@testing-library/react").waitFor;
let FederationCard: typeof import("./federation-card").FederationCard;
let FederationDetailsModal: typeof import("./federation-details-modal").FederationDetailsModal;
let FederationsCatalog: typeof import("./federations-catalog").FederationsCatalog;
let JoinByInviteDialog: typeof import("./join-by-invite-dialog").JoinByInviteDialog;

function makeFederation(overrides?: Partial<Federation>): Federation {
  return {
    id: "fed-1",
    name: "Master Liga Brasil",
    description: "Liga tradicional com leilão e súmula completa.",
    established: "2018",
    participants: { current: 10, max: 16 },
    status: "open",
    verified: true,
    format: "Master Liga",
    patch: "MLB Patch",
    seasonStatus: "draft",
    isLiveDraftPending: true,
    matchReporting: {
      resultDetailLevel: "full_with_cards",
      playerRatingsMode: "required",
      technicalStatsEnabled: true,
      requireScoreScreenshot: true,
      registerMode: "any",
      approvalMode: "auto_timed",
      autoApprovalHours: 24,
      autoConfirmMatchingScore: true,
      postRoundGraceHours: 48,
      expireAction: "auto_wo",
    },
    details: {
      organizer: "Comissão MLB",
      connectionType: "PES6J Server",
      economyModel: "Ledger + Salários",
      scheduleCadence: "Semanal",
      competitions: [
        { id: "c-1", name: "Série A Elite", type: "league", clubsCount: 16 },
      ],
    },
    ...overrides,
  };
}

before(async () => {
  installedDom = installTestDom("https://thelegacy.local/app/federations");
  const testingLibrary = await import("@testing-library/react");
  cleanup = testingLibrary.cleanup;
  fireEvent = testingLibrary.fireEvent;
  render = testingLibrary.render;
  screen = testingLibrary.screen;
  waitFor = testingLibrary.waitFor;

  FederationCard = (await import("./federation-card")).FederationCard;
  FederationDetailsModal = (await import("./federation-details-modal"))
    .FederationDetailsModal;
  FederationsCatalog = (await import("./federations-catalog"))
    .FederationsCatalog;
  JoinByInviteDialog = (await import("./join-by-invite-dialog"))
    .JoinByInviteDialog;
});

afterEach(() => {
  cleanup();
  routerPushCalls.length = 0;
  routerRefreshCalls = 0;
  mockActiveFederationState = {
    isHydrated: true,
    memberships: [],
    pendingJoinRequests: [],
    selectFederation: () => {},
    openJoinInviteModal: () => {},
  };
});

after(async () => {
  await installedDom?.teardown();
});

describe("Catálogo 7B — Card, Modal (MAT-RPT-01), Erro Server-Side & JoinByInviteDialog (A02-02, A02-07, A02-08, A02-18, A02-19)", () => {
  it("MAT-RPT-01 / A02-02 / A02-19: FederationCard exibe badges de Súmula/Prints, Pré-Temporada/Draft e bloqueia CTA quando max === 0", () => {
    const fed = makeFederation();
    const { rerender } = render(
      <FederationCard
        federation={fed}
        primaryHref="/app/federations/fed-1/onboarding"
      />,
    );

    assert.ok(screen.getByText("Pré-Temporada / Draft"));
    assert.ok(screen.getByText("Súmula Completa"));
    assert.ok(screen.getByText("Prints Obrigatórios"));
    assert.ok(screen.getByText("Notas PES 6"));
    assert.ok(screen.getByRole("link", { name: /Entrar na Federação/i }));

    // Quando max === 0, CTA fica desabilitado com mensagem clara
    rerender(
      <FederationCard
        federation={makeFederation({ participants: { current: 0, max: 0 } })}
        primaryHref="/app/federations/fed-1/onboarding"
      />,
    );
    const disabledBtn = screen.getByRole("button", {
      name: /Capacidade Indisponível/i,
    }) as HTMLButtonElement;
    assert.equal(disabledBtn.disabled, true);
  });

  it("MAT-RPT-01 / Adendo A02/A18: FederationDetailsModal exibe seção 'Regras de Súmula & Prints' e adapta orientação para pedido pendente", () => {
    const fed = makeFederation({ status: "request" });
    render(
      <FederationDetailsModal
        federation={fed}
        open={true}
        onOpenChange={() => {}}
        hasPendingJoinRequest={true}
        primaryHref="/app/federations/fed-1/onboarding"
        primaryLabelOverride="Ver Solicitação"
      />,
    );

    assert.ok(screen.getByText(/Regras de Súmula & Prints/i));
    assert.ok(screen.getByText(/Súmula Completa \(Recomendado\)/i));
    assert.ok(
      screen.getByText(/Obrigatório \(Notas 1.0–10.0 & Participação\)/i),
    );
    assert.ok(
      screen.getByText(/Prints obrigatórios nas súmulas e solicitações/i),
    );
    assert.ok(
      screen.getByText(/Avaliação Individual Mandante\/Visitante \(L1\/R1\)/i),
    );
    // Orientação adaptada para quem já tem pedido pendente
    assert.ok(screen.getByText(/Pedido de entrada enviado/i));
    assert.ok(
      screen.getByText(/Sua solicitação já está registrada junto à comissão/i),
    );
  });

  it("A02-07 / A02-08 / A02-18: FederationsCatalog exibe erro explícito com retry (router.refresh) e badge pessoal 'Pedido Enviado'", () => {
    // 1. Estado de erro server-side
    const { rerender } = render(
      <FederationsCatalog
        initialCatalog={null}
        initialError="Não foi possível carregar o catálogo de federações no servidor."
        initialFilters={DEFAULT_FEDERATION_FILTERS}
        initialPage={1}
        initialPageSize={6}
      />,
    );
    assert.ok(screen.getByRole("alert"));
    fireEvent.click(screen.getByRole("button", { name: /Tentar Novamente/i }));
    assert.equal(routerRefreshCalls, 1);

    // 2. Estado de sucesso com pedido pendente do usuário
    mockActiveFederationState = {
      ...mockActiveFederationState,
      pendingJoinRequests: [
        {
          requestId: "jr-1",
          federationId: "fed-1",
          federationName: "Master Liga Brasil",
          federationSlug: "master-liga-brasil",
          patchLabel: "MLB Patch",
          organizerName: "Comissão MLB",
          message: null,
          createdAtIso: "2026-12-20T12:00:00.000Z",
        },
      ],
    };
    const catalog: PublicFederationsCatalogApiResponse = {
      federations: [makeFederation({ status: "request" })],
      pagination: {
        page: 1,
        limit: 6,
        totalItems: 1,
        totalPages: 1,
        startItem: 1,
        endItem: 1,
        hasPreviousPage: false,
        hasNextPage: false,
      },
      totalCatalogCount: 1,
      filterOptions: { formats: ["Master Liga"], patches: ["MLB Patch"] },
    };

    rerender(
      <FederationsCatalog
        initialCatalog={catalog}
        initialError={null}
        initialFilters={DEFAULT_FEDERATION_FILTERS}
        initialPage={1}
        initialPageSize={6}
      />,
    );
    assert.ok(screen.getByText("Pedido Enviado"));
    assert.ok(screen.getByRole("link", { name: /Ver Solicitação/i }));
  });

  it("A02-19: JoinByInviteDialog valida código via RHF+Zod e navega para /app/federations/join/<CODE>", async () => {
    let closed = false;
    render(
      <JoinByInviteDialog
        open={true}
        onOpenChange={(next) => {
          if (!next) closed = true;
        }}
      />,
    );

    const input = screen.getByLabelText(/Código ou Link de Convite/i);
    const submitBtn = screen.getByRole("button", {
      name: /Validar Convite/i,
    });

    // Código curto falha na validação Zod com role="alert"
    fireEvent.change(input, { target: { value: "abc" } });
    fireEvent.click(submitBtn);

    await waitFor(() => {
      assert.ok(screen.getByRole("alert"));
    });
    assert.equal(routerPushCalls.length, 0);

    // Link completo válido normaliza e navega
    fireEvent.change(input, {
      target: {
        value: "https://thelegacy.gg/app/federations/join/lgcy-mlb1-g202",
      },
    });
    fireEvent.click(submitBtn);

    await waitFor(() => {
      assert.deepEqual(routerPushCalls, [
        "/app/federations/join/LGCY-MLB1-G202",
      ]);
    });
    assert.equal(closed, true);
  });
});
