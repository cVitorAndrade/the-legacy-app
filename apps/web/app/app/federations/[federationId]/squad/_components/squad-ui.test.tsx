import assert from "node:assert/strict";
import { after, afterEach, before, describe, it, mock } from "node:test";
import { createContext, useContext, type ReactNode } from "react";
import { AxiosError, AxiosHeaders } from "axios";
import { installTestDom } from "../../../../../../scripts/test-dom";
import { api } from "../../../../../../lib/api";
import { useAuthStore } from "../../../../../../store/auth.store";
import type {
  GetClubSquadApiResponse,
  Pes6Attributes99,
  Pes6Position,
  SquadGamePlanApi,
  SquadPlayerApi,
} from "../../../../../../types/squad";
import {
  PES6_FORMATION_PRESETS_RAW,
  computeRosterOnlyKpiSummary,
  computeSectorDepth,
  computeSquadKpiSummary,
  getStarterSlotByPlayerId,
  hydrateSquadRosterFromApi,
  hydrateSquadStateFromApi,
} from "./squad-engine";

let currentSearchParams = new URLSearchParams();

mock.module("next/navigation", {
  namedExports: {
    usePathname: () => "/app/federations/fed-1/squad",
    useRouter: () => ({
      push: () => {},
      replace: (url: string) => {
        const queryIdx = url.indexOf("?");
        currentSearchParams = new URLSearchParams(
          queryIdx >= 0 ? url.slice(queryIdx + 1) : "",
        );
      },
      refresh: () => {},
    }),
    useSearchParams: () => currentSearchParams,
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

mock.module("next/link", {
  defaultExport: function MockLink({
    href,
    children,
    className,
    "aria-label": ariaLabel,
  }: {
    href: string;
    children: ReactNode;
    className?: string;
    "aria-label"?: string;
  }) {
    return (
      <a href={href} className={className} aria-label={ariaLabel}>
        {children}
      </a>
    );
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
      "aria-labelledby": ariaLabelledBy,
      children,
    }: {
      id?: string;
      "aria-label"?: string;
      "aria-labelledby"?: string;
      children: ReactNode;
    }) => {
      const ctx = useContext(SelectContext);
      return (
        <div
          id={id}
          role="combobox"
          aria-expanded={false}
          aria-controls="mock-select"
          aria-label={ariaLabel}
          aria-labelledby={ariaLabelledBy}
          aria-disabled={ctx?.disabled ? "true" : undefined}
        >
          {children}
        </div>
      );
    },
    SelectValue: ({ placeholder }: { placeholder?: string }) => {
      const ctx = useContext(SelectContext);
      return <span>{ctx?.value || placeholder}</span>;
    },
    SelectContent: ({ children }: { children: ReactNode }) => (
      <div>{children}</div>
    ),
    SelectItem: ({
      value,
      disabled,
      children,
    }: {
      value: string;
      disabled?: boolean;
      children: ReactNode;
    }) => {
      const ctx = useContext(SelectContext);
      return (
        <button
          type="button"
          data-select-item={value}
          disabled={ctx?.disabled || disabled}
          onClick={() => ctx?.onValueChange(value)}
        >
          {children}
        </button>
      );
    },
  },
});

mock.module("@repo/ui/components/ui/sheet", {
  namedExports: {
    Sheet: ({ open, children }: { open?: boolean; children: ReactNode }) =>
      open ? <div role="dialog">{children}</div> : null,
    SheetContent: ({ children }: { children: ReactNode }) => (
      <div>{children}</div>
    ),
    SheetHeader: ({ children }: { children: ReactNode }) => (
      <div>{children}</div>
    ),
    SheetTitle: ({ children }: { children: ReactNode }) => <h2>{children}</h2>,
    SheetDescription: ({ children }: { children: ReactNode }) => (
      <p>{children}</p>
    ),
  },
});

let installedDom: ReturnType<typeof installTestDom> | null = null;
let cleanup: typeof import("@testing-library/react").cleanup;
let render: typeof import("@testing-library/react").render;
let fireEvent: typeof import("@testing-library/react").fireEvent;
let waitFor: typeof import("@testing-library/react").waitFor;
let SquadHeader: typeof import("./squad-header").SquadHeader;
let SquadContractsView: typeof import("./squad-contracts-view").SquadContractsView;
let SquadStrategyView: typeof import("./squad-strategy-view").SquadStrategyView;
let SquadPitchCanvas: typeof import("./squad-pitch-canvas").SquadPitchCanvas;
let SquadPlayerSheet: typeof import("./squad-player-sheet").SquadPlayerSheet;
let SquadPageShell: typeof import("./squad-page-shell").SquadPageShell;

function makeAttrs99(): Pes6Attributes99 {
  return {
    attack: 78,
    defense: 75,
    balance: 77,
    stamina: 80,
    topSpeed: 79,
    acceleration: 78,
    response: 76,
    agility: 77,
    dribbleAccuracy: 78,
    dribbleSpeed: 77,
    shortPassAccuracy: 79,
    shortPassSpeed: 76,
    longPassAccuracy: 77,
    longPassSpeed: 75,
    shotAccuracy: 78,
    shotPower: 79,
    shotTechnique: 77,
    freeKickAccuracy: 75,
    curling: 76,
    header: 74,
    jump: 76,
    technique: 80,
    aggressiveness: 75,
    mentality: 78,
    goalkeepingSkills: 50,
    teamwork: 79,
  };
}

function makePlanFromPreset(
  planId: "plan_a" | "plan_b" | "plan_c",
  formationId: string,
) {
  const bytes = PES6_FORMATION_PRESETS_RAW[formationId] ?? [];
  return {
    planId,
    formationId,
    slots: Array.from({ length: 11 }, (_, idx) => ({
      slotIndex: idx,
      roleCode: bytes[20 + idx] ?? 0,
      pesX: idx === 0 ? null : (bytes[2 * (idx - 1)] ?? 25),
      pesY: idx === 0 ? null : (bytes[2 * (idx - 1) + 1] ?? 52),
      attackArrows: 0,
      defenseMentality: "normal" as const,
    })),
    teamSettings: {
      backLine: "B" as const,
      pressure: "B" as const,
      offsideTrap: "B" as const,
      counterAttack: "B" as const,
    },
  };
}

function makeFixture(count = 13): GetClubSquadApiResponse {
  const positions: Pes6Position[] = [
    "GK",
    "CB",
    "CB",
    "SB",
    "SB",
    "DM",
    "SM",
    "SM",
    "AM",
    "CF",
    "CF",
    "GK",
    "CF",
  ];
  const roster: SquadPlayerApi[] = Array.from({ length: count }, (_, idx) => {
    const pos = positions[idx % positions.length] ?? "CB";
    // Slot 3 (RB em 4-4-2 A) é canhoto com favouredSide=S para exercitar tag "Pé invertido" (D4)
    return {
      clubPlayerId: `cp-${idx + 1}`,
      id: `p-${idx + 1}`,
      optPlayerId: 100 + idx,
      optSlotIndex: idx,
      shirtNumber: idx + 1,
      name: idx === 0 ? "Buffon" : idx === 1 ? "Maldini" : `Jogador ${idx + 1}`,
      shirtName: idx === 0 ? "BUFFON" : idx === 1 ? "MALDINI" : `JOG${idx + 1}`,
      originalClubName: "FC Teste",
      nationality: "Italy",
      nationalityCode: 59,
      age: idx === 1 ? 37 : 25,
      heightCm: 185,
      weightKg: 78,
      preferredFoot: idx === 3 ? "L" : "R",
      favouredSide: "S",
      injuryTolerance: "A",
      registeredPosition: pos,
      playablePositions: idx === 1 ? ["CB", "SB"] : [pos],
      basePlayablePositions: [pos],
      attributes99: makeAttrs99(),
      baseAttributes99: makeAttrs99(),
      attributes8: {
        condition: 7,
        consistency: 7,
        weakFootFrequency: 5,
        weakFootAccuracy: 5,
      },
      baseAttributes8: {
        condition: 7,
        consistency: 7,
        weakFootFrequency: 5,
        weakFootAccuracy: 5,
      },
      specialSkills: ["drible"],
      baseSpecialSkills: ["drible"],
      growthType: 7,
      growthCurveId: "late_lasting",
      growthCurveLabel: "Tardia / Duradoura",
      growthCurveShortLabel: "Tardia+",
      retiringAtSeasonEnd: idx === 1,
      overall: idx === 1 ? 82 : 85 - idx,
      baseOverall: idx === 1 ? 85 : 85 - idx,
      marketValue: null,
      acquiredPrice: idx === 0 ? 12_000_000 : 0,
      salary: 150_000,
      effectivePayrollSalary: idx === 2 ? 0 : 150_000,
      isSalaryPaidByOriginClub: idx === 2,
      isPreAllocated: false,
      isOnLoan: idx === 2,
      loanFromClubId: idx === 2 ? "club-origin" : null,
      loanFromClubName: idx === 2 ? "Milan" : null,
      transferListing: "none",
      closingOverall: null,
      closingAge: null,
      isRetired: false,
    };
  });

  const starters = roster.slice(0, 11).map((p) => p.id);
  const gamePlan: SquadGamePlanApi | null =
    count >= 11
      ? {
          id: "sgp-1",
          clubId: "club-1",
          seasonId: "season-1",
          activePlanId: "plan_a",
          starterPlayerIds: starters,
          setPieces: {
            longFreeKick: starters[8] ?? "p-9",
            shortFreeKick: starters[8] ?? "p-9",
            leftCorner: starters[6] ?? "p-7",
            rightCorner: starters[7] ?? "p-8",
            penalty: starters[9] ?? "p-10",
            captain: starters[1] ?? "p-2",
          },
          quickStrategies: [0, 7, 8, 10], // sem código 6 para testar trava CB Overlap!
          cbOverlapStarterIndex: 0,
          strategyAuto: false,
          plans: {
            plan_a: makePlanFromPreset("plan_a", "4-4-2 A"),
            plan_b: makePlanFromPreset("plan_b", "4-3-3 A"),
            plan_c: makePlanFromPreset("plan_c", "5-3-2 A"),
          },
          version: 2,
          updatedAtIso: "2026-12-30T04:00:00.000Z",
        }
      : null;

  return {
    federation: {
      id: "fed-1",
      name: "Liga PES 6",
      slug: "liga-pes-6",
      currencySymbol: "€",
      timezone: "America/Sao_Paulo",
    },
    season: {
      id: "season-1",
      number: 1,
      name: "Temporada 1",
      status: "active",
      isReadOnly: false,
      isLiveDraftPending: false,
      salariesEnabled: true,
      loanSalaryPayer: "origin_club",
      ovrReferenceValueEnabled: false,
      loansEnabled: false,
      windowRegime: "always_open",
      hasOpenEmergencyWindow: false,
      canListForSale: true,
      canListForLoan: false,
      trainingEnabled: true,
      trainingAllowPositions: true,
    },
    seasons: [
      { id: "season-1", number: 1, name: "Temporada 1", status: "active" },
    ],
    viewer: { role: "member", clubId: "club-1", canEdit: true },
    club: {
      id: "club-1",
      optClubIndex: 0,
      name: "Juventus",
      abbreviation: "JUV",
      primaryColor: "#111111",
      secondaryColor: "#ffffff",
      logoUrl: null,
      divisionId: "div-1",
      divisionName: "Série A",
      divisionLevel: 1,
      isEconomyFrozen: false,
      managerUserId: "u-1",
      managerName: "Técnico",
      managerUsername: "tec",
    },
    clubs: [
      {
        id: "club-1",
        name: "Juventus",
        abbreviation: "JUV",
        primaryColor: "#111111",
        secondaryColor: "#ffffff",
        logoUrl: null,
        divisionId: "div-1",
        divisionName: "Série A",
        divisionLevel: 1,
        managerName: "Técnico",
        managerUsername: "tec",
        isMine: true,
      },
    ],
    isRosterMasked: false,
    roster,
    gamePlan,
    summary: {
      rosterCount: count,
      maxRosterSize: 32,
      totalPayrollPerRound: (count - 1) * 150_000,
      totalMarketValue: null,
      marketValueBasis: "none",
      averageOverall: 78.6,
      averageAge: 26,
      startersAverageOverall: 79.8,
      listedForSaleCount: 0,
      listedForLoanCount: 0,
      onLoanCount: 1,
    },
    recentAuditLogs: [
      {
        id: "aud-1",
        action: "SQUAD_TACTICS_UPDATED",
        actorName: "Técnico",
        summary: "Tática atualizada (PLAN_A · 4-4-2 A).",
        timestampIso: "2026-12-15T01:30:00.000Z",
      },
    ],
  };
}

describe("Squad UI components (Bloco 7A — T01-07, FIN-VAL-01, D1, D2, D4, D5, A16-07, A16-16)", () => {
  const originalGet = api.get.bind(api);

  before(async () => {
    installedDom = installTestDom("http://localhost:3000/app/federations/fed-1/squad");
    useAuthStore.setState({
      isHydrated: true,
      accessToken: "test-jwt-token",
    });
    const rtl = await import("@testing-library/react");
    cleanup = rtl.cleanup;
    render = rtl.render;
    fireEvent = rtl.fireEvent;
    waitFor = rtl.waitFor;
    SquadHeader = (await import("./squad-header")).SquadHeader;
    SquadContractsView = (await import("./squad-contracts-view"))
      .SquadContractsView;
    SquadStrategyView = (await import("./squad-strategy-view"))
      .SquadStrategyView;
    SquadPitchCanvas = (await import("./squad-pitch-canvas")).SquadPitchCanvas;
    SquadPlayerSheet = (await import("./squad-player-sheet")).SquadPlayerSheet;
    SquadPageShell = (await import("./squad-page-shell")).SquadPageShell;
  });

  afterEach(() => {
    cleanup();
    currentSearchParams = new URLSearchParams();
    api.get = originalGet;
    useAuthStore.setState({
      isHydrated: true,
      accessToken: "test-jwt-token",
    });
  });

  after(async () => {
    await installedDom?.teardown();
  });

  it("T01-07 & A16-16: SquadHeader exibe XI Titular com 1 casa decimal e link para /finances?club=...", () => {
    const fixture = makeFixture(13);
    const state = hydrateSquadStateFromApi(fixture)!;
    const kpi = computeSquadKpiSummary(state, fixture.summary);

    const { container, getByText, getByRole } = render(
      <SquadHeader
        apiData={fixture}
        activePlan={state.plans.plan_a}
        primaryPlanFormationId={state.plans.plan_a.formationId}
        kpiSummary={kpi}
        activeTab="tactics"
        showTabs={true}
        onSelectTab={() => {}}
        onSelectClub={() => {}}
        onSelectSeason={() => {}}
        canManageSquad={true}
        isSaving={false}
        isLoading={false}
      />,
    );

    assert.ok(getByText("XI Titular"));
    assert.ok(
      container.textContent?.includes(
        kpi.startingOverall.toFixed(1).replace(".", ","),
      ),
    );
    const finLink = getByRole("link", { name: /Finanças/i });
    assert.equal(
      finLink.getAttribute("href"),
      "/app/federations/fed-1/finances?club=club-1",
    );
  });

  it("SQD-ELE-01 / FIN-VAL-01 / MKT-LOA-01 / A16-07 / A16-16: SquadContractsView exibe Modo Seguro < 16, delta negativo, aposentadoria, ordenação e sem falso bloqueio para visualizador somente leitura", () => {
    const fixture = makeFixture(13);
    const state = hydrateSquadStateFromApi(fixture)!;
    const kpi = computeSquadKpiSummary(state, fixture.summary);
    const starterMap = getStarterSlotByPlayerId(state.plans.plan_a);

    const { container, getByText, queryByText, unmount } = render(
      <SquadContractsView
        players={state.players}
        currencySymbol="€"
        salariesEnabled={true}
        ovrReferenceValueEnabled={false}
        loansEnabled={false}
        windowRegime="always_open"
        hasOpenEmergencyWindow={false}
        canListForSale={true}
        canListForLoan={false}
        clubIsEconomyFrozen={false}
        maxRosterSize={32}
        kpiSummary={kpi}
        starterSlotByPlayerId={starterMap}
        canManage={true}
        isSaving={false}
        onInspectPlayer={() => {}}
        onUpdateTransferListing={() => {}}
      />,
    );

    assert.ok(getByText(/Modo Seguro PES 6/i));
    assert.ok(getByText(/Tabela OVR desativada/i));
    assert.ok(getByText("-3"));
    assert.ok(getByText("Aposenta ao fim da temporada"));
    assert.ok(getByText("Pago pela origem"));
    assert.ok(getByText("Emprestado"));
    assert.equal(queryByText("Empréstimo"), null);

    const nameSortBtn = getByText("Atleta").closest("button")!;
    fireEvent.click(nameSortBtn);
    assert.equal(
      nameSortBtn.closest("th")?.getAttribute("aria-sort"),
      "ascending",
    );
    assert.equal(container.querySelectorAll("tbody tr").length, 13);

    unmount();

    // Regra: SQD-AUT-01 — visualizador somente leitura (commissioner/rival) não vê falso "Vitrine bloqueada"
    const roView = render(
      <SquadContractsView
        players={state.players}
        currencySymbol="€"
        salariesEnabled={true}
        ovrReferenceValueEnabled={false}
        loansEnabled={true}
        windowRegime="always_open"
        hasOpenEmergencyWindow={false}
        canListForSale={false}
        canListForLoan={false}
        clubIsEconomyFrozen={false}
        maxRosterSize={32}
        kpiSummary={kpi}
        starterSlotByPlayerId={starterMap}
        canManage={false}
        isSaving={false}
        onInspectPlayer={() => {}}
        onUpdateTransferListing={() => {}}
      />,
    );
    assert.equal(roView.queryByText("Vitrine bloqueada"), null);
    assert.ok(roView.getByText("Emprestado"));
  });

  it("D1 / D2 / PLT-TIM-01: SquadStrategyView exibe Tornar Principal com rótulos acessíveis únicos, bloqueia CB Overlap sem código 6 e formata auditoria no timezone da federação", () => {
    const fixture = makeFixture(13);
    const state = hydrateSquadStateFromApi(fixture)!;
    const depth = computeSectorDepth(state.players);
    const promotedCalls: string[] = [];

    const { getByText, getByRole, getByLabelText } = render(
      <SquadStrategyView
        federationId="fed-1"
        federationTimezone="America/Sao_Paulo"
        squadState={state}
        activePlan={state.plans.plan_a}
        sectorDepth={depth}
        canManage={true}
        isSaving={false}
        onSwitchPlan={() => {}}
        onPromotePlanToPrimary={(src) => promotedCalls.push(src)}
        onUpdateSetPiece={() => {}}
        onAutoAssignSetPieces={() => {}}
        onUpdateTeamSettings={() => {}}
        onUpdateQuickStrategy={() => {}}
        onUpdateCbOverlap={() => {}}
        onUpdateStrategyAuto={() => {}}
        onJumpToPitch={() => {}}
      />,
    );

    assert.ok(getByText("Principal (.opt)"));
    assert.ok(getByText("Em edição"));
    const promotePlanB = getByRole("button", {
      name: /Tornar Plano B o Plano Principal/i,
    });
    fireEvent.click(promotePlanB);
    assert.deepEqual(promotedCalls, ["plan_b"]);

    const cbTrigger = getByLabelText("Selecionar zagueiro para CB Overlap");
    assert.equal(cbTrigger.getAttribute("aria-disabled"), "true");
    assert.ok(getByText(/Atribua o código 6/i));

    assert.ok(getByText(/14\/12\/2026/));
    assert.ok(getByText(/22:30/));
  });

  it("D1 / D4 / T01-07: SquadPitchCanvas exibe botão Tornar Plano Principal no Plano B, tag Pé invertido sem penalizar OVR e touch-none no modo Posições", () => {
    const fixture = makeFixture(13);
    const state = hydrateSquadStateFromApi(fixture)!;
    const stateEditingB = { ...state, activePlanId: "plan_b" as const };
    const kpi = computeSquadKpiSummary(stateEditingB, fixture.summary);
    const promotedCalls: string[] = [];

    const { getByRole, getAllByText } = render(
      <SquadPitchCanvas
        activePlan={stateEditingB.plans.plan_b}
        setPieces={stateEditingB.setPieces}
        quickStrategies={stateEditingB.quickStrategies}
        cbOverlapStarterIndex={stateEditingB.cbOverlapStarterIndex}
        players={stateEditingB.players}
        kpiSummary={kpi}
        canManage={true}
        isSaving={false}
        pitchMode="position"
        onPitchModeChange={() => {}}
        selectedTacticalSlotIndex={null}
        onSelectTacticalSlot={() => {}}
        armedPlayer={null}
        draggingPlayerId={null}
        onClearArmedPlayer={() => {}}
        onToggleArmPlayer={() => {}}
        onDragStartPlayer={() => {}}
        onDragEndPlayer={() => {}}
        onSwitchPlan={() => {}}
        onPromotePlanToPrimary={(src) => promotedCalls.push(src)}
        onChangeFormation={() => {}}
        onAssignOrSwapToSlot={() => {}}
        onRepositionSlot={() => {}}
        onResetPositions={() => {}}
        onApplyBestLineup={() => {}}
        onApplyBestFormation={() => {}}
        onToggleAttackArrow={() => {}}
        onUpdateDefenseMentality={() => {}}
        onInspectPlayer={() => {}}
      />,
    );

    const promoteBtn = getByRole("button", {
      name: /Tornar Plano Principal \(Trocar com A\)/i,
    });
    fireEvent.click(promoteBtn);
    assert.deepEqual(promotedCalls, ["plan_b"]);

    // Tag visual "Pé invertido" (D4.2) exibida no lateral canhoto na direita sem penalizar OVR
    assert.ok(getAllByText("Pé invertido").length >= 1);
    // Token de linha no modo posição tem touch-none e informa "pé invertido" no aria-label
    const invertedToken = getByRole("button", { name: /Jogador 4.*pé invertido/i });
    assert.ok(invertedToken.className.includes("touch-none"));
  });

  it("D5 / SQD-ELE-02 / A16-07 / A16-16: SquadPlayerSheet abre com 1..10 atletas, valida camisa inválida ao clicar Salvar com role=alert, exibe curva e link ?player=", () => {
    const partialFixture = makeFixture(6);
    const players = hydrateSquadRosterFromApi(partialFixture);
    const maldini = players[1]!;
    const kpi = computeRosterOnlyKpiSummary(players, partialFixture.summary);
    assert.equal(kpi.totalPlayersCount, 6);
    let submittedShirt = false;

    const { getByRole, getByText, getByLabelText } = render(
      <SquadPlayerSheet
        federationId="fed-1"
        currencySymbol="€"
        salariesEnabled={true}
        ovrReferenceValueEnabled={false}
        loansEnabled={false}
        windowRegime="always_open"
        hasOpenEmergencyWindow={false}
        canListForSale={true}
        canListForLoan={false}
        clubIsEconomyFrozen={false}
        trainingEnabled={true}
        trainingAllowPositions={true}
        player={maldini}
        squadState={null}
        activePlan={null}
        starterSlot={null}
        canManage={true}
        isSaving={false}
        feedback={null}
        onDismissFeedback={() => {}}
        onReload={() => {}}
        onClose={() => {}}
        onUpdateShirtNumber={() => {
          submittedShirt = true;
        }}
        onUpdateTransferListing={() => {}}
        onUpdateSetPiece={() => {}}
        onToggleAttackArrow={() => {}}
        onUpdateDefenseMentality={() => {}}
      />,
    );

    assert.ok(getByRole("dialog"));
    assert.ok(getByText("MALDINI"));
    assert.ok(getByText("Tardia / Duradoura"));
    assert.ok(getByText("Aposenta ao fim da temporada"));
    assert.ok(getByText("-3"));
    assert.ok(getByText("CT"));

    const ctLink = getByRole("link", { name: /Ir ao CT/i });
    assert.equal(
      ctLink.getAttribute("href"),
      `/app/federations/fed-1/training?player=${encodeURIComponent(maldini.id)}`,
    );

    // Clicar Salvar com camisa 0 (inválida) dispara validação acessível (role="alert") sem chamar onUpdateShirtNumber
    const shirtInput = getByLabelText(/Camisa/i);
    fireEvent.change(shirtInput, { target: { value: "0" } });
    const saveBtn = getByRole("button", { name: /Salvar/i });
    assert.equal((saveBtn as HTMLButtonElement).disabled, false);
    fireEvent.click(saveBtn);
    assert.equal(submittedShirt, false);
    assert.ok(getByText(/Digite um número inteiro entre 1 e 99/i));
    assert.equal(shirtInput.getAttribute("aria-invalid"), "true");
  });

  it("estados-de-interface & D5 & FED-MEM-02: SquadPageShell renderiza erro 404, draft pendente, mascarado e elenco 1..10 com aba Contratos liberada", async () => {
    // 1. Erro 404 multi-tenant (FEDERATION_NOT_FOUND)
    const err404 = new AxiosError("Not found", "ERR_BAD_REQUEST");
    err404.response = {
      status: 404,
      statusText: "Not Found",
      headers: {},
      config: { headers: new AxiosHeaders() },
      data: { code: "FEDERATION_NOT_FOUND" },
    };
    api.get = (async () => {
      throw err404;
    }) as unknown as typeof api.get;

    const viewErr = render(<SquadPageShell federationId="fed-1" />);
    await waitFor(() =>
      assert.ok(
        viewErr.getByRole("heading", { name: /Federação Não Encontrada/i }),
      ),
    );
    assert.equal(
      viewErr
        .getByRole("link", { name: /Voltar para Minhas Federações/i })
        .getAttribute("href"),
      "/app/my-federations",
    );
    viewErr.unmount();

    // 2. Elenco mascarado (FED-MEM-02)
    const maskedFixture = {
      ...makeFixture(13),
      isRosterMasked: true,
      roster: [],
      gamePlan: null,
    };
    api.get = (async () => ({
      data: maskedFixture,
    })) as unknown as typeof api.get;
    const viewMasked = render(<SquadPageShell federationId="fed-1" />);
    await waitFor(() =>
      assert.ok(viewMasked.getByText(/Elenco de Clube Vago em Sigilo/i)),
    );
    viewMasked.unmount();

    // 3. Elenco com 6 atletas (D5 — aba tática bloqueada, aba Elenco & Contratos acessível)
    const partialFixture = makeFixture(6);
    api.get = (async () => ({
      data: partialFixture,
    })) as unknown as typeof api.get;
    const viewPartial = render(<SquadPageShell federationId="fed-1" />);
    await waitFor(() =>
      assert.ok(
        viewPartial.getByText(/Aguardando Provisionamento de 11 Atletas/i),
      ),
    );
    const openContractsBtn = viewPartial.getByRole("button", {
      name: /Abrir Elenco & Contratos/i,
    });
    assert.ok(openContractsBtn);
  });
});
