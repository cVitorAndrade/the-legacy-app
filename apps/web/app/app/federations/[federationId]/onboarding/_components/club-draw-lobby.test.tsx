import assert from "node:assert/strict";
import { after, afterEach, before, describe, it, mock } from "node:test";
import { createContext, useContext, type ReactNode } from "react";
import {
  deriveClubDrawEffectiveSeed,
  runDeterministicClubDraw,
} from "@repo/contracts";
import { installTestDom } from "../../../../../../scripts/test-dom";
import { api } from "../../../../../../lib/api";
import type { FederationOnboardingApiResponse } from "../../../../../../lib/federations.api";
import { useAuthStore } from "../../../../../../store/auth.store";
import type {
  ClubAssignmentPolicy,
  ClubDrawParticipant,
  LockedClubDrawRound,
  OnboardingClub,
  OnboardingDivision,
} from "../../../_shared/club-assignment";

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
      selectFederation: () => {},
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
      "aria-label": ariaLabel,
      children,
    }: {
      "aria-label"?: string;
      children: ReactNode;
    }) => <div aria-label={ariaLabel}>{children}</div>,
    SelectValue: ({ placeholder }: { placeholder?: string }) => {
      const ctx = useContext(SelectContext);
      return <span>{ctx?.value || placeholder}</span>;
    },
    SelectContent: ({ children }: { children: ReactNode }) => {
      const ctx = useContext(SelectContext);
      return (
        <select
          data-testid="pot-select"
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

let ClubDrawLobby: typeof import("./club-draw-lobby").ClubDrawLobby;
let ClubDrawOfficialResultsCard: typeof import("./club-draw-official-results-card").ClubDrawOfficialResultsCard;
let ClubBoundSuccessView: typeof import("./club-bound-success-view").ClubBoundSuccessView;
let ClubOnboardingShell: typeof import("./club-onboarding-shell").ClubOnboardingShell;

before(async () => {
  installedDom = installTestDom(
    "https://thelegacy.local/app/federations/fed-draw/onboarding",
  );
  const rtl = await import("@testing-library/react");
  cleanup = rtl.cleanup;
  render = rtl.render;
  fireEvent = rtl.fireEvent;
  screen = rtl.screen;
  waitFor = rtl.waitFor;
  ({ ClubDrawLobby } = await import("./club-draw-lobby"));
  ({ ClubDrawOfficialResultsCard } = await import(
    "./club-draw-official-results-card"
  ));
  ({ ClubBoundSuccessView } = await import("./club-bound-success-view"));
  ({ ClubOnboardingShell } = await import("./club-onboarding-shell"));
});

afterEach(() => {
  cleanup();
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

const DRAW_POLICY: ClubAssignmentPolicy = {
  mode: "club_draw",
  drawMode: "division_pots",
  allowPreferenceList: false,
  hidePreDrawnRoster: false,
  respectDivisionsOnDraw: true,
  allowWaitlistWhenFull: true,
  allowSpectatorOrAdminWithoutClub: true,
};

const DIVISIONS: OnboardingDivision[] = [
  {
    id: "div-a",
    name: "Série A",
    acronym: "SRA",
    divisionLevel: 1,
    color: "#9cff93",
    clubsCount: 2,
  },
  {
    id: "div-b",
    name: "Série B",
    acronym: "SRB",
    divisionLevel: 2,
    color: "#00e3fd",
    clubsCount: 2,
  },
];

function makeClub(overrides: Partial<OnboardingClub> & { id: string; name: string; abbreviation: string }): OnboardingClub {
  return {
    logoUrl: "",
    divisionId: "div-a",
    divisionName: "Série A",
    divisionLevel: 1,
    budget: 100_000_000,
    currencySymbol: "€",
    averageOvr: 83.0,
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

function makeLockedRound(): LockedClubDrawRound {
  const serverNonce = "0123456789abcdef0123456789abcdef";
  const adminTag = "RODADA-01";
  const seed = deriveClubDrawEffectiveSeed({ serverNonce, adminTag });
  const clubs = [
    makeClub({ id: "c1", name: "AC Milan", abbreviation: "MIL" }),
    makeClub({
      id: "c2",
      name: "Juventus",
      abbreviation: "JUV",
      divisionId: "div-b",
      divisionName: "Série B",
      divisionLevel: 2,
    }),
  ];
  const participants: ClubDrawParticipant[] = [
    {
      memberId: "m1",
      memberName: "Ana Técnica",
      memberUsername: "ana",
      role: "member",
      memberStatus: "unassigned",
      checkedIn: true,
      checkedInAtIso: "2026-12-28T10:00:00.000Z",
      potDivisionId: "div-a",
    },
    {
      memberId: "m2",
      memberName: "Bruno Técnico",
      memberUsername: "bruno",
      role: "admin",
      memberStatus: "staff",
      checkedIn: true,
      checkedInAtIso: "2026-12-28T10:01:00.000Z",
      potDivisionId: null,
    },
  ];

  const computed = runDeterministicClubDraw({
    clubs,
    participants,
    seed,
    drawMode: "division_pots",
  });

  return {
    id: "round-1",
    roundNumber: 1,
    drawMode: "division_pots",
    seed: computed.seed,
    serverNonce,
    adminTag,
    fingerprint: computed.fingerprint,
    respectDivisions: true,
    pairs: computed.pairs,
    unassignedClubIds: computed.unassignedClubIds,
    unassignedMemberIds: computed.unassignedMemberIds,
    executedAtIso: "2026-12-28T18:00:00.000Z",
  };
}

describe("ClubDrawLobby Cego Multi-Rodada & Resultado Oficial (FED-MEM-05, A13-01..15)", () => {
  it("FED-MEM-05 / A13-01 / A13-02 / A13-03 / A13-13: nunca exibe seed/dry-run/pares em lobby, permite editar potes, bloqueia POT_OVERFLOW e expõe ARIA progressbar", () => {
    const clubs = [
      makeClub({ id: "c1", name: "AC Milan", abbreviation: "MIL" }),
      makeClub({
        id: "c-reserved",
        name: "Real Madrid",
        abbreviation: "RMA",
        isReservedByInvite: true,
      }),
      makeClub({
        id: "c2",
        name: "Juventus",
        abbreviation: "JUV",
        divisionId: "div-b",
        divisionName: "Série B",
        divisionLevel: 2,
      }),
    ];

    // 2 técnicos no pote da Série A mas só 1 clube elegível (Real Madrid está reservado por convite!) -> POT_OVERFLOW
    const overflowParticipants: ClubDrawParticipant[] = [
      {
        memberId: "m1",
        memberName: "Ana Técnica",
        memberUsername: "ana",
        role: "admin",
        memberStatus: "staff",
        checkedIn: true,
        checkedInAtIso: "2026-12-28T10:00:00.000Z",
        potDivisionId: "div-a",
      },
      {
        memberId: "m2",
        memberName: "Bruno Técnico",
        memberUsername: "bruno",
        role: "commissioner",
        memberStatus: "spectator",
        checkedIn: true,
        checkedInAtIso: "2026-12-28T10:01:00.000Z",
        potDivisionId: "div-a",
      },
    ];

    const modeUpdates: string[] = [];
    const potUpdates: Array<{ memberId: string; potDivisionId: string | null }> = [];
    const checkinUpdates: Array<{ memberId: string; checkedIn: boolean }> = [];
    let refreshClicks = 0;

    render(
      <ClubDrawLobby
        clubs={clubs}
        divisions={DIVISIONS}
        policy={DRAW_POLICY}
        roundNumber={1}
        drawMode="division_pots"
        participants={overflowParticipants}
        lockedRounds={[]}
        currentMemberId="m1"
        isDrawLocked={false}
        isAdminViewer={true}
        onToggleCheckIn={() => {}}
        onRefreshLobby={() => {
          refreshClicks += 1;
        }}
        onOpenNewRound={() => {}}
        onUpdateDrawMode={(mode) => modeUpdates.push(mode)}
        onAdminSetCheckin={(memberId, checkedIn) =>
          checkinUpdates.push({ memberId, checkedIn })
        }
        onAdminSetPot={(memberId, potDivisionId) =>
          potUpdates.push({ memberId, potDivisionId })
        }
        onLockDraw={() => {}}
      />,
    );

    // Zero dry-run / zero tabela de pares / zero seed pré-lock
    assert.ok(screen.getByText(/Sorteio 100% Cego/i));
    assert.equal(screen.queryByRole("table"), null);
    assert.equal(screen.queryByText(/Dry Run/i), null);
    assert.equal(screen.queryByText(/Nova Seed/i), null);

    // Clubes reservados por convite exibidos fora do pote
    assert.ok(screen.getByText(/Fora do Pote — Reservados por Convite Direto/i));
    assert.ok(screen.getByText("Real Madrid"));

    // Badges de papel/status nos participantes
    assert.ok(screen.getByText("Administrador"));
    assert.ok(screen.getByText("Comissário"));
    assert.ok(screen.getByText("Espectador (Leitura)"));

    // ARIA progressbar presente
    const progress = screen.getByRole("progressbar");
    assert.equal(progress.getAttribute("aria-valuenow"), "2");
    assert.equal(progress.getAttribute("aria-valuemax"), "2");

    // POT_OVERFLOW bloqueia o travamento com role="alert"
    const alert = screen.getByRole("alert");
    assert.match(alert.textContent ?? "", /Potes inválidos/i);
    const lockBtn = screen.getByRole("button", {
      name: /Executar e Travar Sorteio Oficial/i,
    }) as HTMLButtonElement;
    assert.equal(lockBtn.disabled, true);

    // Admin pode atualizar lobby, alternar modo, mover para "Sem pote" e remover check-in
    fireEvent.click(screen.getByRole("button", { name: /Atualizar Lobby/i }));
    assert.equal(refreshClicks, 1);

    fireEvent.click(screen.getByRole("button", { name: /Série A → Base/i }));
    assert.deepEqual(modeUpdates, ["top_down_divisions"]);

    const potSelects = screen.getAllByTestId("pot-select");
    fireEvent.change(potSelects[1]!, { target: { value: "__no_pot__" } });
    assert.deepEqual(potUpdates, [{ memberId: "m2", potDivisionId: null }]);

    const removeBtnAna = screen.getByRole("button", {
      name: /Remover check-in de Ana Técnica/i,
    });
    fireEvent.click(removeBtnAna);
    assert.deepEqual(checkinUpdates, [{ memberId: "m1", checkedIn: false }]);
  });

  it("FED-MEM-05 / A13-02 / A13-04 / A13-13: modal de lock cego exibe excesso FIFO, envia adminTag opcional e pós-lock libera Nova Rodada", () => {
    const clubs = [makeClub({ id: "c1", name: "AC Milan", abbreviation: "MIL" })];
    const participants: ClubDrawParticipant[] = [
      {
        memberId: "m1",
        memberName: "Ana",
        memberUsername: "ana",
        checkedIn: true,
        checkedInAtIso: "2026-12-28T10:00:00.000Z",
        potDivisionId: null,
      },
      {
        memberId: "m2",
        memberName: "Bruno",
        memberUsername: "bruno",
        checkedIn: true,
        checkedInAtIso: "2026-12-28T10:01:00.000Z",
        potDivisionId: null,
      },
    ];

    const lockedTags: Array<string | undefined> = [];
    let openedNewRounds = 0;

    const { rerender } = render(
      <ClubDrawLobby
        clubs={clubs}
        divisions={[DIVISIONS[0]!]}
        policy={{ ...DRAW_POLICY, drawMode: "random_all" }}
        roundNumber={1}
        drawMode="random_all"
        participants={participants}
        lockedRounds={[]}
        currentMemberId="m1"
        isDrawLocked={false}
        isAdminViewer={true}
        onToggleCheckIn={() => {}}
        onRefreshLobby={() => {}}
        onOpenNewRound={() => {
          openedNewRounds += 1;
        }}
        onUpdateDrawMode={() => {}}
        onAdminSetCheckin={() => {}}
        onAdminSetPot={() => {}}
        onLockDraw={(tag) => lockedTags.push(tag)}
      />,
    );

    // Excesso de 1 técnico alertado no lobby
    assert.ok(screen.getByText(/\+1 excedente\(s\)/i));

    fireEvent.click(
      screen.getByRole("button", { name: /Executar e Travar Sorteio Oficial/i }),
    );
    assert.ok(screen.getByText(/Excesso de técnicos:/i));

    const tagInput = screen.getByLabelText(/Tag Pública Opcional da Rodada/i);
    fireEvent.change(tagInput, { target: { value: "SORTEIO-OFICIAL-T1" } });
    fireEvent.click(
      screen.getByRole("button", { name: /Confirmar e Travar Sorteio/i }),
    );
    assert.deepEqual(lockedTags, ["SORTEIO-OFICIAL-T1"]);

    // Pós-lock com 1 clube ainda vago -> botão "Abrir Nova Rodada de Sorteio (#2)" disponível
    const lockedRound = makeLockedRound();
    rerender(
      <ClubDrawLobby
        clubs={clubs}
        divisions={[DIVISIONS[0]!]}
        policy={{ ...DRAW_POLICY, drawMode: "random_all" }}
        roundNumber={1}
        drawMode="random_all"
        participants={participants}
        lockedRounds={[lockedRound]}
        currentMemberId="m1"
        isDrawLocked={true}
        isAdminViewer={true}
        onToggleCheckIn={() => {}}
        onRefreshLobby={() => {}}
        onOpenNewRound={() => {
          openedNewRounds += 1;
        }}
        onUpdateDrawMode={() => {}}
        onAdminSetCheckin={() => {}}
        onAdminSetPot={() => {}}
        onLockDraw={() => {}}
      />,
    );

    fireEvent.click(
      screen.getByRole("button", { name: /Abrir Nova Rodada de Sorteio/i }),
    );
    assert.equal(openedNewRounds, 1);
  });

  it("FED-MEM-05 / A13-07 / A13-10 / A13-13: ClubBoundSuccessView oculta /market em draft pendente, exibe Resultado Oficial expansível verificado (SHA-256 + Hash) e alerta erro de clipboard", async () => {
    const lockedRound = makeLockedRound();
    const boundClub = makeClub({
      id: "c1",
      name: "AC Milan",
      abbreviation: "MIL",
      isOccupied: true,
      managerId: "m1",
      managerName: "Ana Técnica",
      managerUsername: "ana",
    });

    // Simula clipboard indisponível/falhando
    const originalClipboard = navigator.clipboard;
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: {
        writeText: async () => {
          throw new Error("clipboard denied");
        },
      },
    });

    try {
      render(
        <ClubBoundSuccessView
          federationId="fed-draw"
          federationName="Liga Sorteio"
          seasonLabel="Temporada 01"
          timezone="America/Sao_Paulo"
          club={boundClub}
          vacantClubs={[]}
          bindingOrigin="club_draw"
          wasBlindPick={false}
          isLiveDraftPending={true}
          isClubDrawMode={true}
          drawSeed={lockedRound.seed}
          drawRounds={[lockedRound]}
          currentMemberId="m1"
          pendingChangeRequest={null}
          onSubmitChangeRequest={async () => ({ ok: true })}
          onCancelChangeRequest={async () => {}}
        />,
      );

      // A13-07: /market oculto enquanto isLiveDraftPending === true
      assert.equal(
        screen.queryByRole("link", { name: /Mercado & Leilões/i }),
        null,
      );
      assert.ok(screen.getByRole("link", { name: /Abrir Sala de Draft/i }));

      // Expande card permanente de Resultado Oficial
      const toggleBtn = screen.getByRole("button", {
        name: /Resultado Oficial do Sorteio/i,
      });
      fireEvent.click(toggleBtn);

      assert.ok(screen.getByText(/Verificado \(SHA-256 \+ Hash\)/i));
      assert.ok(screen.getByText(lockedRound.seed));
      assert.ok(screen.getByText(/Ana Técnica/i));

      // A13-13: falha de clipboard exibe feedback explícito em role="alert"
      fireEvent.click(screen.getByRole("button", { name: /Copiar Seed/i }));
      await waitFor(() => {
        const alert = screen.getByRole("alert");
        assert.match(alert.textContent ?? "", /Não foi possível copiar/i);
      });
    } finally {
      Object.defineProperty(navigator, "clipboard", {
        configurable: true,
        value: originalClipboard,
      });
    }
  });

  it("FED-MEM-05 / FED-MEM-10 / A13-06: ClubOnboardingShell na visão Organizador em club_draw renderiza tabela viva com Desvincular Técnico e atribuição direta", async () => {
    useAuthStore.setState({
      accessToken: "token",
      user: {
        id: "u-owner",
        name: "Owner",
        email: "owner@legacy.gg",
        username: "owner",
        role: "USER",
      },
      isHydrated: true,
      isLoading: false,
    });

    const lockedRound = makeLockedRound();
    const apiResponse: FederationOnboardingApiResponse = {
      accessState: "member",
      federation: {
        id: "fed-draw",
        name: "Liga Sorteio",
        slug: "liga-sorteio",
        formatLabel: "Master Liga",
        patchLabel: "PES 6",
        organizerName: "Owner",
        visibility: "public",
        status: "open",
        currencySymbol: "€",
        timezone: "America/Sao_Paulo",
        policy: DRAW_POLICY,
      },
      season: {
        id: "s1",
        name: "Temporada 01",
        status: "draft",
        isMidSeason: false,
        isPreDrawnRoster: false,
        isLiveDraftPending: true,
        hasActiveDraftSession: false,
      },
      membership: {
        memberId: "m-owner",
        role: "owner",
        status: "staff",
        clubId: null,
        bindingOrigin: null,
        waitlistPosition: null,
      },
      pendingJoinRequest: null,
      divisions: DIVISIONS,
      clubs: [
        makeClub({
          id: "c1",
          name: "AC Milan",
          abbreviation: "MIL",
          isOccupied: true,
          managerId: "m1",
          managerName: "Ana Técnica",
          managerUsername: "ana",
        }),
        makeClub({
          id: "c2",
          name: "Juventus",
          abbreviation: "JUV",
          divisionId: "div-b",
          divisionName: "Série B",
          divisionLevel: 2,
        }),
      ],
      unassignedMembers: [
        {
          memberId: "m-owner",
          userId: "u-owner",
          memberName: "Owner",
          memberUsername: "owner",
          role: "owner",
          status: "staff",
          waitlistPosition: null,
          joinedAtIso: "2026-12-20T10:00:00.000Z",
        },
      ],
      preferenceRequests: [],
      clubChangeRequests: [],
      joinRequests: [],
      drawSession: {
        id: lockedRound.id,
        roundNumber: lockedRound.roundNumber,
        drawMode: lockedRound.drawMode,
        seed: lockedRound.seed,
        serverNonce: lockedRound.serverNonce,
        adminTag: lockedRound.adminTag,
        fingerprint: lockedRound.fingerprint,
        respectDivisions: true,
        status: "locked",
        pairs: lockedRound.pairs,
        unassignedClubIds: ["c2"],
        unassignedMemberIds: [],
        executedAtIso: lockedRound.executedAtIso,
        participants: [],
        potValidation: null,
      },
      drawRounds: [lockedRound],
      waitlist: [],
      auditLog: [],
      nowIso: "2026-12-29T12:00:00.000Z",
    };

    const getMock = mock.method(api, "get", async () => ({
      data: apiResponse,
    }));

    try {
      render(<ClubOnboardingShell federationId="fed-draw" />);

      // Owner sem clube vê banner de staff (A12-07)
      await waitFor(() => {
        assert.ok(screen.getByText(/Acesso de Organizador Ativo/i));
      });

      // Alterna para visão Organizador -> vê botão Nova Rodada + Tabela Viva com Desvincular Técnico (A13-06)
      fireEvent.click(screen.getByRole("button", { name: /Organizador/i }));

      await waitFor(() => {
        assert.ok(
          screen.getByRole("heading", {
            name: /Clubes & Vínculos Atuais da Temporada/i,
          }),
        );
      });
      assert.ok(screen.getByRole("button", { name: /Desvincular Técnico/i }));
      const newRoundBtn = screen.getByRole("button", {
        name: /Abrir Nova Rodada de Sorteio/i,
      });
      assert.ok(newRoundBtn);

      const postCalls: Array<{ url: string; body: unknown }> = [];
      const postMock = mock.method(
        api,
        "post",
        async (url: string, body?: unknown) => {
          postCalls.push({ url, body });
          return {
            data: {
              sessionId: "round-2",
              roundNumber: 2,
              drawMode: "division_pots",
              respectDivisions: true,
              status: "lobby",
            },
          };
        },
      );
      try {
        fireEvent.click(newRoundBtn);
        await waitFor(() => {
          assert.equal(postCalls.length, 1);
        });
        assert.equal(postCalls[0]?.url, "/federations/fed-draw/club-draw/rounds");
      } finally {
        postMock.mock.restore();
      }
    } finally {
      getMock.mock.restore();
    }
  });

  it("FED-MEM-05 / A13-07: ClubBoundSuccessView em sorteio multi-rodada (array ascendente) exibe o hash e rodada exatos do técnico sorteado na Rodada #2", () => {
    const round1 = makeLockedRound();
    const round2Club = makeClub({
      id: "c-r2",
      name: "Inter de Milão",
      abbreviation: "INT",
    });
    const round2Nonce = "fedcba9876543210fedcba9876543210";
    const round2Seed = deriveClubDrawEffectiveSeed({
      serverNonce: round2Nonce,
      adminTag: "RODADA-02",
    });
    const round2Computed = runDeterministicClubDraw({
      clubs: [round2Club],
      participants: [
        {
          memberId: "m-round2",
          memberName: "Carlos Rodada 2",
          memberUsername: "carlos",
          checkedIn: true,
          potDivisionId: null,
        },
      ],
      seed: round2Seed,
      drawMode: "random_all",
    });
    const round2: LockedClubDrawRound = {
      id: "round-2",
      roundNumber: 2,
      drawMode: "random_all",
      seed: round2Computed.seed,
      serverNonce: round2Nonce,
      adminTag: "RODADA-02",
      fingerprint: round2Computed.fingerprint,
      respectDivisions: false,
      pairs: round2Computed.pairs,
      unassignedClubIds: [],
      unassignedMemberIds: [],
      executedAtIso: "2026-12-29T12:00:00.000Z",
    };

    render(
      <ClubBoundSuccessView
        federationId="fed-draw"
        federationName="Liga Sorteio"
        seasonLabel="Temporada 01"
        club={round2Club}
        vacantClubs={[]}
        bindingOrigin="club_draw"
        wasBlindPick={false}
        isLiveDraftPending={false}
        isClubDrawMode={true}
        drawSeed={round2.seed}
        drawRounds={[round1, round2]}
        currentMemberId="m-round2"
        pendingChangeRequest={null}
        onSubmitChangeRequest={async () => ({ ok: true })}
        onCancelChangeRequest={async () => {}}
      />,
    );

    // Deve exibir o badge da Rodada #2 e o fingerprint da Rodada #2 (nunca round1!)
    assert.ok(screen.getByText(/Hash Oficial do Sorteio • Rodada #2/i));
    assert.ok(screen.getAllByText(round2.fingerprint).length >= 1);
  });

  it("A13-13: progressbar com excedentes mantém aria-valuenow <= aria-valuemax e informa aria-valuetext", () => {
    const clubs = [makeClub({ id: "c1", name: "AC Milan", abbreviation: "MIL" })];
    const participants: ClubDrawParticipant[] = [
      {
        memberId: "m1",
        memberName: "Ana",
        memberUsername: "ana",
        checkedIn: true,
        checkedInAtIso: "2026-12-28T10:00:00.000Z",
        potDivisionId: null,
      },
      {
        memberId: "m2",
        memberName: "Bruno",
        memberUsername: "bruno",
        checkedIn: true,
        checkedInAtIso: "2026-12-28T10:01:00.000Z",
        potDivisionId: null,
      },
    ];

    render(
      <ClubDrawLobby
        clubs={clubs}
        divisions={[DIVISIONS[0]!]}
        policy={DRAW_POLICY}
        roundNumber={1}
        drawMode="random_all"
        participants={participants}
        lockedRounds={[]}
        currentMemberId="m1"
        isDrawLocked={false}
        isAdminViewer={true}
        onToggleCheckIn={() => {}}
        onRefreshLobby={() => {}}
        onOpenNewRound={() => {}}
        onUpdateDrawMode={() => {}}
        onAdminSetCheckin={() => {}}
        onAdminSetPot={() => {}}
        onLockDraw={() => {}}
      />,
    );

    const progress = screen.getByRole("progressbar");
    assert.equal(progress.getAttribute("aria-valuenow"), "1");
    assert.equal(progress.getAttribute("aria-valuemax"), "1");
    assert.match(
      progress.getAttribute("aria-valuetext") ?? "",
      /2 confirmados para 1 vagas elegíveis/i,
    );
  });

  it("A13-10: ClubDrawOfficialResultsCard detecta divergência se o fingerprint estiver adulterado", () => {
    const tampered = {
      ...makeLockedRound(),
      fingerprint: "FFFF-FFFF-FFFF",
    };

    render(
      <ClubDrawOfficialResultsCard
        rounds={[tampered]}
        currentMemberId="m1"
        defaultExpanded={true}
      />,
    );

    assert.ok(screen.getByText(/Divergência de Integridade/i));
  });
});
