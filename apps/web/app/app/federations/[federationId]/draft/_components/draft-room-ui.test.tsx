import assert from "node:assert/strict";
import { after, afterEach, before, describe, it, mock } from "node:test";
import { createContext, useContext, type ReactNode } from "react";
import {
  buildDraftTurnSchedule,
  computeClubDraftSummaries,
  computeDraftRoomKpis,
  type DraftOpeningAuctionLot,
  type DraftPickRecord,
  type DraftPlayer,
  type DraftRoomClub,
  type DraftRoomState,
  type DraftSimulationResult,
  type OpeningAuctionFinancialFeasibilityResult,
} from "@repo/draft-core";
import { installTestDom } from "../../../../../../scripts/test-dom";
import type { UpdateLobbyAuctionConfigPayload } from "../../../../../../types/draft";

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
        value={{ value: value ?? "", onValueChange: onValueChange ?? (() => {}) }}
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
    SelectContent: ({ children }: { children: ReactNode }) => (
      <div>{children}</div>
    ),
    SelectItem: ({
      value,
      children,
    }: {
      value: string;
      children: ReactNode;
    }) => {
      const ctx = useContext(SelectContext);
      return (
        <button type="button" onClick={() => ctx?.onValueChange(value)}>
          {children}
        </button>
      );
    },
  },
});

mock.module("@repo/ui/components/ui/dialog", {
  namedExports: {
    Dialog: ({ open, children }: { open?: boolean; children: ReactNode }) =>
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
  },
});

mock.module("@repo/ui/components/ui/scroll-area", {
  namedExports: {
    ScrollArea: ({ children }: { children: ReactNode }) => <div>{children}</div>,
    ScrollBar: () => null,
  },
});

mock.module("@repo/ui/components/ui/switch", {
  namedExports: {
    Switch: ({
      id,
      checked,
      onCheckedChange,
    }: {
      id?: string;
      checked?: boolean;
      onCheckedChange?: (next: boolean) => void;
    }) => (
      <input
        id={id}
        type="checkbox"
        role="switch"
        checked={Boolean(checked)}
        onChange={(e) => onCheckedChange?.(e.target.checked)}
      />
    ),
  },
});

let installedDom: ReturnType<typeof installTestDom> | null = null;
let cleanup: typeof import("@testing-library/react").cleanup;
let render: typeof import("@testing-library/react").render;
let fireEvent: typeof import("@testing-library/react").fireEvent;
let screen: typeof import("@testing-library/react").screen;
let waitFor: typeof import("@testing-library/react").waitFor;

let DraftTurnBanner: typeof import("./draft-turn-banner").DraftTurnBanner;
let DraftLobbyAuctionConfigDialog: typeof import("./draft-lobby-auction-config-dialog").DraftLobbyAuctionConfigDialog;
let DraftMyClubSidebar: typeof import("./draft-my-club-sidebar").DraftMyClubSidebar;
let DraftPickConfirmDialog: typeof import("./draft-pick-confirm-dialog").DraftPickConfirmDialog;
let DraftLiveAuctionStage: typeof import("./draft-live-auction-stage").DraftLiveAuctionStage;
let DraftBoardView: typeof import("./draft-board-view").DraftBoardView;
let DraftBalancedLivePanel: typeof import("./draft-balanced-live-panel").DraftBalancedLivePanel;
let DraftPoolPanel: typeof import("./draft-pool-panel").DraftPoolPanel;
let DraftRoomHeader: typeof import("./draft-room-header").DraftRoomHeader;
let DraftRostersView: typeof import("./draft-rosters-audit-views").DraftRostersView;
let DraftAuditView: typeof import("./draft-rosters-audit-views").DraftAuditView;
let formatDraftAuditTimestamp: typeof import("./draft-rosters-audit-views").formatDraftAuditTimestamp;

function makePool(extraCount = 0): DraftPlayer[] {
  const players: DraftPlayer[] = [];
  const specs = [
    { pos: "GK", count: 4, baseOvr: 84 },
    { pos: "CB", count: 10, baseOvr: 85 },
    { pos: "CM", count: 10, baseOvr: 86 },
    { pos: "CF", count: 6 + extraCount, baseOvr: 92 },
  ];
  let seq = 1;
  for (const spec of specs) {
    for (let i = 0; i < spec.count; i += 1) {
      players.push({
        id: `p-${seq}`,
        name: `Atleta ${spec.pos} ${seq}`,
        position: spec.pos,
        overall: Math.max(60, spec.baseOvr - (i % 15)),
        nationality: "Brazil",
        originalClub: "PES FC",
        growthType: seq === 1 ? 51 : 55,
      });
      seq += 1;
    }
  }
  return players;
}

function makeRoomState(
  overrides: {
    mode?: DraftRoomState["config"]["draftMode"];
    status?: DraftRoomState["status"];
    surplusPolicy?: DraftRoomState["config"]["surplusPolicy"];
    activeAuction?: DraftOpeningAuctionLot | null;
    picks?: DraftPickRecord[];
    balancedSimulation?: DraftSimulationResult | null;
    extraPoolCount?: number;
    club1Escrow?: number;
    club1Available?: number;
    club2Masked?: boolean;
  } = {},
): DraftRoomState {
  const mode = overrides.mode ?? "opening_auction";
  const status = overrides.status ?? "live";
  const pool = makePool(overrides.extraPoolCount ?? 0);
  const clubs: DraftRoomClub[] = [
    {
      id: "club-1",
      name: "Arsenal",
      abbreviation: "ARS",
      logoUrl: "",
      divisionId: "div-1",
      divisionName: "Série A",
      divisionLevel: 1,
      orderIndex: 0,
      managerId: "m-1",
      managerName: "Tec 1",
      initialBudget: 50_000_000,
      remainingBudget:
        (overrides.club1Available ?? 45_000_000) +
        (overrides.club1Escrow ?? 5_000_000),
      availableBalance: overrides.club1Available ?? 45_000_000,
      escrowReserved: overrides.club1Escrow ?? 5_000_000,
      isUserClub: true,
    },
    {
      id: "club-2",
      name: "Chelsea",
      abbreviation: "CHE",
      logoUrl: "",
      divisionId: "div-1",
      divisionName: "Série A",
      divisionLevel: 1,
      orderIndex: 1,
      managerId: null,
      managerName: null,
      initialBudget: 50_000_000,
      remainingBudget: 50_000_000,
      availableBalance: 50_000_000,
      escrowReserved: 0,
      isRosterMasked: overrides.club2Masked ?? false,
      isUserClub: false,
    },
  ];
  const positionCounts = {
    goalkeepers: 1,
    defenders: 4,
    midfielders: 4,
    forwards: 2,
  };
  const schedule = buildDraftTurnSchedule({
    clubs,
    draftMode: mode,
    positionCounts,
    preAllocations: [],
  });
  if (status === "live" && schedule[0]) {
    schedule[0] = { ...schedule[0], status: "active" };
  }

  return {
    federationId: "fed-1",
    federationName: "Liga PES 6",
    seasonLabel: "Temporada 1",
    patchLabel: "PES 6 Vanilla",
    status,
    config: {
      configVersion: 1,
      engineVersion: "1.0.0",
      federationId: "fed-1",
      draftMode: mode,
      seed: "SEED-UI-01",
      clubOrderMode: "manual",
      divisionPriority: "lower_first",
      positionCounts,
      overallRules: [],
      balanceOvrEnabled: true,
      maxOvrSpreadTenths: 15,
      pickTimerSeconds: 60,
      timeoutPolicy: "auto_pick_best_fit",
      surplusPolicy: overrides.surplusPolicy ?? "admin_pool",
      allowPostDeployReroll: true,
      maxPostDeployRerolls: 2,
      currencySymbol: "€",
      openingBidByOvrReference: false,
      openingBidMode: "fixed",
      fixedOpeningBid: 1_000_000,
      openingBidOvrPercent: 50,
      ovrReferenceValueEnabled: false,
      ovrReferenceValueTiers: [],
      salariesEnabled: true,
      ovrSalaryTiers: [
        { id: "s-1", minOverall: 1, maxOverall: 79, salaryPerRound: 100_000 },
        { id: "s-2", minOverall: 80, maxOverall: 99, salaryPerRound: 500_000 },
      ],
      salaryCapEnabled: true,
      salaryCapAmount: 6_000_000,
      salaryCapExceedAction: "block_signings",
      minBidIncrement: 500_000,
      minReservePerRemainingSlot: 1_000_000,
      auctionLotTimerSeconds: 45,
      auctionAntiSnipingWindowSec: 10,
      auctionAntiSnipingExtensionSec: 15,
      snapshotFingerprint: "fp-ui-12345678",
    },
    clubs,
    pool,
    preAllocations: [],
    schedule,
    currentSlotIndex: 0,
    turnStartedAtMs: 1_765_000_000_000,
    turnEndsAtMs: 1_765_000_060_000,
    pausedRemainingMs: null,
    picks: overrides.picks ?? [],
    activeAuction: overrides.activeAuction ?? null,
    balancedSimulation: overrides.balancedSimulation ?? null,
    rerollsUsed: 0,
    shortlistsByClubId: {},
    auditLog: [
      {
        id: "ev-1",
        sequence: 1,
        action: "room_started",
        actorName: "Owner",
        actorRole: "owner",
        summary: "Sala iniciada oficialmente",
        configVersion: 1,
        // 2026-12-15T15:30:45.000Z -> 12:30:45 em America/Sao_Paulo, 15:30:45 em Europe/Lisbon
        timestampMs: Date.UTC(2026, 11, 15, 15, 30, 45),
        ruleWarningsCount: 0,
      },
    ],
    sequence: 1,
    version: 1,
  };
}

before(async () => {
  installedDom = installTestDom("https://thelegacy.local/app/federations/fed-1/draft");
  const rtl = await import("@testing-library/react");
  cleanup = rtl.cleanup;
  render = rtl.render;
  fireEvent = rtl.fireEvent;
  screen = rtl.screen;
  waitFor = rtl.waitFor;

  DraftTurnBanner = (await import("./draft-turn-banner")).DraftTurnBanner;
  DraftLobbyAuctionConfigDialog = (
    await import("./draft-lobby-auction-config-dialog")
  ).DraftLobbyAuctionConfigDialog;
  DraftMyClubSidebar = (await import("./draft-my-club-sidebar"))
    .DraftMyClubSidebar;
  DraftPickConfirmDialog = (await import("./draft-pick-confirm-dialog"))
    .DraftPickConfirmDialog;
  DraftLiveAuctionStage = (await import("./draft-live-auction-stage"))
    .DraftLiveAuctionStage;
  DraftBoardView = (await import("./draft-board-view")).DraftBoardView;
  DraftBalancedLivePanel = (await import("./draft-balanced-live-panel"))
    .DraftBalancedLivePanel;
  DraftPoolPanel = (await import("./draft-pool-panel")).DraftPoolPanel;
  DraftRoomHeader = (await import("./draft-room-header")).DraftRoomHeader;
  const rostersAudit = await import("./draft-rosters-audit-views");
  DraftRostersView = rostersAudit.DraftRostersView;
  DraftAuditView = rostersAudit.DraftAuditView;
  formatDraftAuditTimestamp = rostersAudit.formatDraftAuditTimestamp;
});

afterEach(() => {
  cleanup();
});

after(async () => {
  if (installedDom) {
    await installedDom.teardown();
  }
});

describe("Sala de Draft UI — Bloco 6C (DRF-*, AUC-*, FIN-*, FED-MEM-08, PLT-TIM-01)", () => {
  it("DRF-FIN-01 / FED-MEM-08 (A14-02, A14-11, A14-17): DraftTurnBanner bloqueia início quando opening_auction inviável, exibe déficits, club_draw pendente e atalho /onboarding", () => {
    const roomState = makeRoomState({ mode: "opening_auction", status: "lobby" });
    const summaries = computeClubDraftSummaries(roomState);
    const kpis = computeDraftRoomKpis(roomState, summaries);
    const feasibility: OpeningAuctionFinancialFeasibilityResult = {
      feasible: false,
      roomFeasible: false,
      blockingReason: "INSUFFICIENT_CLUB_BUDGET",
      effectiveFloorPerSlot: 2_000_000,
      clubDeficits: [
        {
          clubId: "club-1",
          initialBudget: 10_000_000,
          minRequiredBudget: 22_000_000,
          deficit: 12_000_000,
          remainingSlots: 11,
        },
      ],
      minRequiredBudgetByClubId: {
        "club-1": 22_000_000,
        "club-2": 22_000_000,
      },
    };
    let openConfigCalls = 0;

    render(
      <DraftTurnBanner
        federationId="fed-1"
        roomState={roomState}
        kpis={kpis}
        isUsersTurn={false}
        isOperatingVacantClub={false}
        canControlRoom={true}
        clubDrawPending={true}
        openingAuctionFeasibility={feasibility}
        vacantClubs={[{ id: "club-2", name: "Chelsea", abbreviation: "CHE" }]}
        allowVacantClubsDraft={false}
        onToggleAllowVacantClubs={() => {}}
        serverOffsetMs={0}
        pendingAction={null}
        onChangeLobbyMode={() => {}}
        onOpenLobbyAuctionConfig={() => {
          openConfigCalls += 1;
        }}
        onStartDraft={() => {}}
        onPauseDraft={() => {}}
        onResumeDraft={() => {}}
        onTimerExpired={() => {}}
        onForceTimeoutAutoPick={() => {}}
      />,
    );

    const startBtn = screen.getByRole("button", {
      name: /Iniciar Draft Agora/i,
    }) as HTMLButtonElement;
    assert.equal(startBtn.disabled, true);
    assert.ok(screen.getByText(/Leilão de Abertura Inviável/i));
    assert.ok(screen.getByText(/Sorteio de Clubes \(club_draw\) Ainda Não Travado/i));

    const onboardingLinks = screen.getAllByRole("link", {
      name: /Onboarding/i,
    });
    assert.ok(onboardingLinks.length >= 2);
    assert.equal(
      onboardingLinks[0]?.getAttribute("href"),
      "/app/federations/fed-1/onboarding",
    );

    fireEvent.click(
      screen.getByRole("button", { name: /Ajustar Leilão \/ Orçamentos/i }),
    );
    assert.equal(openConfigCalls, 1);
  });

  it("DRF-FIN-01 / FIN-VAL-01 (A14-02): DraftLobbyAuctionConfigDialog permite cobrir déficits mínimos e salva payload inteiro sem float", () => {
    const roomState = makeRoomState({
      mode: "opening_auction",
      status: "lobby",
      club1Available: 10_000_000,
      club1Escrow: 0,
    });
    const feasibility: OpeningAuctionFinancialFeasibilityResult = {
      feasible: false,
      roomFeasible: false,
      blockingReason: "INSUFFICIENT_CLUB_BUDGET",
      effectiveFloorPerSlot: 2_000_000,
      clubDeficits: [
        {
          clubId: "club-1",
          initialBudget: 10_000_000,
          minRequiredBudget: 22_000_000,
          deficit: 12_000_000,
          remainingSlots: 11,
        },
      ],
      minRequiredBudgetByClubId: {
        "club-1": 22_000_000,
        "club-2": 22_000_000,
      },
    };
    let savedPayload: UpdateLobbyAuctionConfigPayload | null = null;

    render(
      <DraftLobbyAuctionConfigDialog
        open={true}
        onOpenChange={() => {}}
        roomState={roomState}
        feasibility={feasibility}
        pendingAction={null}
        onSave={(payload) => {
          savedPayload = payload;
        }}
      />,
    );

    // Atalho "Cobrir Déficits Mínimos" ajusta Arsenal para 22M
    fireEvent.click(
      screen.getByRole("button", { name: /Cobrir Déficits Mínimos/i }),
    );
    fireEvent.click(
      screen.getByRole("button", { name: /Salvar Ajustes no Lobby/i }),
    );

    assert.ok(savedPayload !== null);
    assert.deepEqual(
      (savedPayload as UpdateLobbyAuctionConfigPayload).clubBudgetAdjustments,
      [{ clubId: "club-1", targetBudget: 22_000_000 }],
    );
    assert.equal(
      (savedPayload as UpdateLobbyAuctionConfigPayload).openingBidMode,
      "fixed",
    );
    assert.equal(
      (savedPayload as UpdateLobbyAuctionConfigPayload).fixedOpeningBid,
      1_000_000,
    );
  });

  it("FIN-AUT-01 / FIN-ESC-01 / FIN-CAP-01 (A14-02, A14-08, A14-15): DraftMyClubSidebar distingue Saldo Livre vs Em Escrow e exibe Folha Projetada e Teto Salarial", () => {
    const pick: DraftPickRecord = {
      id: "pick-1",
      federationId: "fed-1",
      sequence: 1,
      overallPickNumber: 1,
      roundNumber: 1,
      clubId: "club-1",
      playerId: "p-1",
      playerName: "Atleta GK 1",
      playerPosition: "GK",
      category: "GK",
      overall: 84,
      nationality: "Brazil",
      originalClub: "PES FC",
      source: "auction_win",
      pricePaid: 5_000_000,
      pickedByName: "Tec 1",
      pickedAtMs: 1_765_000_000_000,
      configVersion: 1,
    };
    const roomState = makeRoomState({
      mode: "opening_auction",
      status: "live",
      picks: [pick],
      club1Available: 42_000_000,
      club1Escrow: 3_000_000,
    });
    const summaries = computeClubDraftSummaries(roomState);

    render(
      <DraftMyClubSidebar
        federationId="fed-1"
        roomState={roomState}
        userClubSummary={summaries[0]!}
        shortlistPlayers={[]}
        onToggleShortlist={() => {}}
        onMoveShortlist={() => {}}
      />,
    );

    assert.ok(screen.getByText(/Saldo Livre/i));
    assert.ok(screen.getByText(/Em Escrow/i));
    assert.ok(screen.getByText(/€ 42M/));
    assert.ok(screen.getByText(/€ 3M/));
    assert.ok(screen.getByText(/Folha Projetada \/ Rodada/i));
    assert.ok(screen.getByText(/€ 500K/));
    assert.ok(screen.getByText(/Bloqueia excedente/i));
  });

  it("DRF-FIN-01 / FED-MEM-08 (A14-15, T03-09): DraftPickConfirmDialog identifica clube vago e permite openingBidOverride validado", () => {
    const roomState = makeRoomState({
      mode: "opening_auction",
      status: "live",
      club1Available: 50_000_000,
      club1Escrow: 0,
    });
    // Slot 0 pertence ao clube 2 (vago) para validar aviso explícito
    roomState.schedule[0] = {
      ...roomState.schedule[0]!,
      clubId: "club-2",
      status: "active",
    };
    const summaries = computeClubDraftSummaries(roomState);
    const vacantClub = roomState.clubs[1]!;
    const vacantSummary = summaries.find((s) => s.club.id === "club-2")!;
    const player = roomState.pool[0]!;
    let confirmedOverride: number | undefined;

    render(
      <DraftPickConfirmDialog
        roomState={roomState}
        player={player}
        operatingClub={vacantClub}
        operatingClubSummary={vacantSummary}
        isOperatingVacantClub={true}
        validation={null}
        pendingAction={null}
        onClose={() => {}}
        onConfirm={(override) => {
          confirmedOverride = override;
        }}
      />,
    );

    assert.ok(screen.getByText(/Operando Clube Vago: Chelsea \(CHE\)/i));

    const input = screen.getByLabelText(
      /Lance de Abertura \(opcional\)/i,
    ) as HTMLInputElement;
    // Altera para 3.500.000 (acima do piso fixo 1M e abaixo do teto seguro 40M)
    fireEvent.change(input, { target: { value: "3500000" } });
    fireEvent.click(screen.getByRole("button", { name: /Nomear por/i }));
    assert.equal(confirmedOverride, 3_500_000);
  });

  it("AUC-BID-01 / AUC-AUT-01 (A14-15): DraftLiveAuctionStage desabilita presets acima de maxAllowedBid e desabilita Dar Lance ao zerar o relógio (00:00)", async () => {
    const expiredLot: DraftOpeningAuctionLot = {
      id: "lot-exp",
      slotIndex: 0,
      overallPickNumber: 1,
      roundNumber: 1,
      nominatedByClubId: "club-2",
      playerId: "p-25",
      playerName: "Atleta CF 25",
      playerPosition: "CF",
      category: "FWD",
      overall: 92,
      nationality: "Brazil",
      originalClub: "PES FC",
      openingBid: 10_000_000,
      currentBid: 10_000_000,
      leadingClubId: "club-2",
      minIncrement: 2_000_000,
      // Expirado no passado
      endsAtMs: Date.now() - 5_000,
      bids: [
        {
          id: "bid-1",
          clubId: "club-2",
          clubName: "Chelsea",
          clubAbbreviation: "CHE",
          bidderName: "Owner",
          amount: 10_000_000,
          createdAtMs: Date.now() - 50_000,
          isInitialNomination: true,
        },
      ],
    };
    const roomState = makeRoomState({
      mode: "opening_auction",
      status: "live",
      activeAuction: expiredLot,
      // maxAllowedBid = 22M - 10 * 1M = 12M -> +2x (14M) e +4x (18M) excedem maxAllowedBid
      club1Available: 22_000_000,
      club1Escrow: 0,
    });
    const summaries = computeClubDraftSummaries(roomState);

    render(
      <DraftLiveAuctionStage
        roomState={roomState}
        userClubSummary={summaries[0]!}
        canControlRoom={true}
        serverOffsetMs={0}
        pendingAction={null}
        validateUserBidDryRun={() => ({
          valid: true,
          errors: [],
          warnings: [],
          violations: [],
          configVersion: 1,
          evaluatedAtMs: Date.now(),
        })}
        onPlaceBid={() => {}}
        onSettleLot={() => {}}
      />,
    );

    assert.ok(screen.getByText(/Saldo Livre:/i));
    assert.ok(screen.getByText(/Em Escrow:/i));

    // Ao detectar expiração no DraftTurnCountdown, o botão de lance muda para Aguardando Liquidação e fica desabilitado
    await waitFor(() => {
      const submitBtn = screen.getByRole("button", {
        name: /Aguardando Liquidação/i,
      }) as HTMLButtonElement;
      assert.equal(submitBtn.disabled, true);
    });

    // Presets acima de maxAllowedBid (12M) também ficam desabilitados mesmo em lote vivo
    cleanup();
    const liveLot: DraftOpeningAuctionLot = {
      ...expiredLot,
      id: "lot-live",
      endsAtMs: Date.now() + 60_000,
    };
    const liveRoom = makeRoomState({
      mode: "opening_auction",
      status: "live",
      activeAuction: liveLot,
      club1Available: 22_000_000,
      club1Escrow: 0,
    });
    const liveSummaries = computeClubDraftSummaries(liveRoom);

    render(
      <DraftLiveAuctionStage
        roomState={liveRoom}
        userClubSummary={liveSummaries[0]!}
        canControlRoom={false}
        serverOffsetMs={0}
        pendingAction={null}
        validateUserBidDryRun={() => ({
          valid: true,
          errors: [],
          warnings: [],
          violations: [],
          configVersion: 1,
          evaluatedAtMs: Date.now(),
        })}
        onPlaceBid={() => {}}
        onSettleLot={() => {}}
      />,
    );

    const plus1 = screen.getByRole("button", {
      name: /\+€ 2M \(€ 12M\)/i,
    }) as HTMLButtonElement;
    const plus2 = screen.getByRole("button", {
      name: /\+€ 4M \(€ 14M\)/i,
    }) as HTMLButtonElement;
    const plus4 = screen.getByRole("button", {
      name: /\+€ 8M \(€ 18M\)/i,
    }) as HTMLButtonElement;

    assert.equal(plus1.disabled, false);
    assert.equal(plus2.disabled, true);
    assert.equal(plus4.disabled, true);
  });

  it("A14-15: DraftBoardView exibe badge 'Arrematado por [SIGLA]' quando o vencedor difere do clube nomeador", () => {
    const pick: DraftPickRecord = {
      id: "pick-win",
      federationId: "fed-1",
      sequence: 1,
      overallPickNumber: 1,
      roundNumber: 1,
      // Clube 2 (CHE) arrematou o lote nomeado pelo Clube 1 (ARS)
      clubId: "club-2",
      playerId: "p-25",
      playerName: "Atleta CF 25",
      playerPosition: "CF",
      category: "FWD",
      overall: 92,
      nationality: "Brazil",
      originalClub: "PES FC",
      source: "auction_win",
      pricePaid: 8_000_000,
      pickedByName: "Relógio Oficial",
      pickedAtMs: 1_765_000_000_000,
      configVersion: 1,
    };
    const roomState = makeRoomState({
      mode: "opening_auction",
      status: "live",
      picks: [pick],
    });
    roomState.schedule[0] = {
      ...roomState.schedule[0]!,
      clubId: "club-1",
      status: "picked",
      pickId: "pick-win",
    };

    render(<DraftBoardView roomState={roomState} />);
    assert.ok(screen.getByText(/Arrematado por CHE/i));
  });

  it("DRF-CFG-01 / SQD-OVR-01 (A14-05, T01-07): DraftBalancedLivePanel usa 'Top 11' (toFixed(1)), exibe serverNonce e envia seedTag opcional", () => {
    const roomState = makeRoomState({
      mode: "balanced_auto",
      status: "live",
      surplusPolicy: "admin_pool",
    });
    const sim: DraftSimulationResult = {
      engineVersion: "1.0.0",
      configVersion: 1,
      isDryRun: true,
      snapshotFingerprint: "fp-bal",
      seed: "SHA256-SEED-99",
      orderedClubIds: ["club-1"],
      clubResults: [
        {
          club: {
            id: "club-1",
            name: "Arsenal",
            abbreviation: "ARS",
            logoUrl: "",
          },
          orderIndex: 0,
          divisionLabel: "Série A",
          players: [
            {
              player: roomState.pool[0]!,
              category: "GK",
              source: "drawn",
              matchedRuleId: null,
            },
          ],
          preAllocatedCount: 0,
          drawnCount: 1,
          averageOvr: 84.56,
          startingElevenAvgOvr: 86.24,
          minOvr: 84,
          maxOvr: 84,
          positionCounts: { GK: 1, DEF: 0, MID: 0, FWD: 0 },
          positionShortages: { GK: 0, DEF: 0, MID: 0, FWD: 0 },
          overallRuleCompliance: [],
          allRulesSatisfied: true,
        },
      ],
      surplusPlayers: [],
      metrics: {
        overallAverageOvr: 84.56,
        highestClubAvgOvr: 84.56,
        lowestClubAvgOvr: 84.56,
        ovrSpread: 0,
        totalAssignedPlayers: 1,
        totalPreAllocatedUsed: 0,
        totalDrawnPlayers: 1,
        surplusCount: 10,
        duplicatePlayersCount: 0,
        swapsPerformed: 0,
        clubsMeetingAllRules: 1,
        totalClubs: 1,
      },
      ruleAudits: [],
      isFullyCompliant: true,
      hasHardRuleFailures: false,
    };
    roomState.balancedSimulation = sim;
    let submittedTag: string | undefined;

    render(
      <DraftBalancedLivePanel
        roomState={roomState}
        serverNonce="csprng-nonce-abc123456"
        canControlRoom={true}
        pendingAction={null}
        onReroll={(tag) => {
          submittedTag = tag;
        }}
        onFinalize={() => {}}
      />,
    );

    assert.ok(screen.getByText(/Top 11: 86,2/i));
    assert.equal(screen.queryByText(/XI Inicial/i), null);
    assert.ok(screen.getByText(/Nonce: csprng-non/i));
    assert.ok(screen.getByText(/Pool do Admin/i));

    const tagInput = screen.getByLabelText(
      /Tag opcional de auditoria combinada ao serverNonce/i,
    );
    fireEvent.change(tagInput, { target: { value: "mesa-2" } });
    fireEvent.click(screen.getByRole("button", { name: /Re-sortear/i }));
    assert.equal(submittedTag, "mesa-2");
  });

  it("A14-17 / A14-18 / T03-09: DraftPoolPanel exibe growthType, salário/rodada e reseta visibleLimit ao trocar filtro", () => {
    // 80 jogadores -> primeira página exibe 60, botão "Mostrar mais atletas (20 restantes)"
    const roomState = makeRoomState({
      mode: "opening_auction",
      status: "live",
      extraPoolCount: 50,
    });
    const enriched = roomState.pool.map((player) => ({
      player,
      category:
        player.position === "GK"
          ? ("GK" as const)
          : player.position === "CB"
            ? ("DEF" as const)
            : player.position === "CM"
              ? ("MID" as const)
              : ("FWD" as const),
      isShortlisted: false,
      dryRun: null,
    }));

    const { rerender } = render(
      <DraftPoolPanel
        roomState={roomState}
        filteredPool={enriched}
        sectorAvailableCounts={{ ALL: 80, GK: 4, DEF: 10, MID: 10, FWD: 56 }}
        eligiblePoolCount={80}
        searchQuery=""
        onSearchChange={() => {}}
        sectorFilter="ALL"
        onSectorChange={() => {}}
        onlyEligible={false}
        onOnlyEligibleChange={() => {}}
        sortKey="overall_desc"
        onSortChange={() => {}}
        isUsersTurn={true}
        hasOperatingClub={true}
        canManageShortlist={true}
        pendingAction={null}
        onToggleShortlist={() => {}}
        onSelectCandidate={() => {}}
      />,
    );

    // Exibe curva growthType (byte 51 -> Precoce+) e salário por rodada
    assert.ok(screen.getByText("Precoce+"));
    assert.ok(screen.getAllByText(/Sal\. € 500K\/rod/).length > 0);
    assert.ok(screen.getByRole("button", { name: /20 restantes/i }));

    // Expande paginação -> desaparece botão "Mostrar mais"
    fireEvent.click(screen.getByRole("button", { name: /20 restantes/i }));
    assert.equal(screen.queryByRole("button", { name: /restantes/i }), null);

    // Ao mudar o filtro (sortKey), visibleLimit deve resetar para 60 (volta a mostrar "20 restantes")
    rerender(
      <DraftPoolPanel
        roomState={roomState}
        filteredPool={enriched}
        sectorAvailableCounts={{ ALL: 80, GK: 4, DEF: 10, MID: 10, FWD: 56 }}
        eligiblePoolCount={80}
        searchQuery=""
        onSearchChange={() => {}}
        sectorFilter="ALL"
        onSectorChange={() => {}}
        onlyEligible={false}
        onOnlyEligibleChange={() => {}}
        sortKey="name_asc"
        onSortChange={() => {}}
        isUsersTurn={true}
        hasOperatingClub={true}
        canManageShortlist={true}
        pendingAction={null}
        onToggleShortlist={() => {}}
        onSelectCandidate={() => {}}
      />,
    );
    assert.ok(screen.getByRole("button", { name: /20 restantes/i }));
  });

  it("A14-17 / PLT-TIM-01 / FED-MEM-02: DraftRoomHeader oculta Timeout em balanced_auto, DraftRostersView exibe Livre/Escrow e sigilo, e DraftAuditView exibe parâmetros de leilão e fuso Federation.timezone", () => {
    const balancedRoom = makeRoomState({
      mode: "balanced_auto",
      status: "live",
      surplusPolicy: "admin_pool",
    });
    const balancedSummaries = computeClubDraftSummaries(balancedRoom);
    const balancedKpis = computeDraftRoomKpis(balancedRoom, balancedSummaries);

    render(
      <DraftRoomHeader
        roomState={balancedRoom}
        kpis={balancedKpis}
        activeTab="live"
        onSelectTab={() => {}}
        connectionState="connected"
        isMemberOfFederation={true}
      />,
    );

    assert.equal(screen.queryByText(/Timeout:/i), null);
    assert.ok(screen.getByText(/excedente → Pool do Admin/i));
    cleanup();

    // RostersView com Livre/Escrow + clube mascarado
    const auctionRoom = makeRoomState({
      mode: "opening_auction",
      status: "live",
      club1Available: 44_000_000,
      club1Escrow: 6_000_000,
      club2Masked: true,
    });
    const auctionSummaries = computeClubDraftSummaries(auctionRoom);
    render(
      <DraftRostersView
        roomState={auctionRoom}
        clubSummaries={auctionSummaries}
      />,
    );
    assert.ok(screen.getAllByText(/Livre:/i).length >= 1);
    assert.ok(screen.getAllByText(/Em Escrow:/i).length >= 1);
    assert.ok(
      screen.getByText(/Elenco pré-sorteado protegido até a definição do técnico/i),
    );
    cleanup();

    // AuditView com parâmetros do leilão e fuso Europe/Lisbon
    render(
      <DraftAuditView
        roomState={auctionRoom}
        federationTimezone="Europe/Lisbon"
        serverNonce="nonce-audit-999"
      />,
    );
    assert.ok(screen.getByText(/Precificação Lance Inicial/i));
    assert.ok(screen.getByText(/Piso fixo € 1M/i));
    assert.ok(screen.getByText(/Incremento Mínimo/i));
    assert.ok(screen.getByText(/Timer do Lote \/ Anti-Sniping/i));
    assert.ok(screen.getByText(/45s • janela 10s \(\+15s\)/i));
    assert.ok(screen.getByText(/nonce-audit-999/i));
    assert.ok(screen.getByText(/15\/12\/26 15:30:45/));

    // Comparativo explícito de fuso em formatDraftAuditTimestamp (PLT-TIM-01)
    const utcTs = Date.UTC(2026, 11, 15, 15, 30, 45);
    assert.equal(
      formatDraftAuditTimestamp(utcTs, "America/Sao_Paulo"),
      "15/12/26 12:30:45",
    );
    assert.equal(
      formatDraftAuditTimestamp(utcTs, "Europe/Lisbon"),
      "15/12/26 15:30:45",
    );
    cleanup();

    // FIN-AUT-01 [regressão 6C]: DraftRostersView oculta bloco Livre/Escrow em opening_auction concluído
    const completedAuction = makeRoomState({
      mode: "opening_auction",
      status: "completed",
    });
    render(
      <DraftRostersView
        roomState={completedAuction}
        clubSummaries={computeClubDraftSummaries(completedAuction)}
      />,
    );
    assert.equal(screen.queryByText(/Em Escrow:/i), null);
    cleanup();

    // DraftAuditView traduz salaryCapExceedAction (points_deduction / fine) em pt-BR sem enum cru
    const pointsCapRoom = makeRoomState({
      mode: "opening_auction",
      status: "live",
    });
    pointsCapRoom.config.salaryCapExceedAction = "points_deduction";
    render(<DraftAuditView roomState={pointsCapRoom} />);
    assert.ok(screen.getByText(/Dedução de pontos/i));
    assert.equal(screen.queryByText(/points_deduction/i), null);
  });

  it("FIN-VAL-01 / FIN-LED-03 / estados-de-interface [regressão 6C]: valida erros de formulário em DraftLobbyAuctionConfigDialog, DraftPickConfirmDialog e lotes expirados consecutivos", async () => {
    const lobbyRoom = makeRoomState({
      mode: "opening_auction",
      status: "lobby",
    });
    render(
      <DraftLobbyAuctionConfigDialog
        open={true}
        onOpenChange={() => {}}
        roomState={lobbyRoom}
        feasibility={null}
        pendingAction={null}
        onSave={(_payload, onSettled) => {
          onSettled?.(false, ["Erro simulado do servidor no Lobby"]);
        }}
      />,
    );

    // 1. Piso fixo = 0 exibe role="alert" e desabilita salvar
    const floorInput = screen.getByLabelText(
      /Piso Fixo Inicial/i,
    ) as HTMLInputElement;
    fireEvent.change(floorInput, { target: { value: "0" } });
    const alert = screen.getByRole("alert");
    assert.match(alert.textContent ?? "", /maior ou igual a 1/i);
    assert.equal(
      (
        screen.getByRole("button", {
          name: /Salvar Ajustes no Lobby/i,
        }) as HTMLButtonElement
      ).disabled,
      true,
    );

    // 2. Restaura piso válido e testa tabela OVR com lacuna (minOverall = 50 -> erro de cobertura 1-99)
    fireEvent.change(floorInput, { target: { value: "1000000" } });
    fireEvent.click(
      screen.getByRole("switch", {
        name: /Tabela de Valor de Referência por OVR/i,
      }),
    );
    const minOvrInput = screen.getByLabelText(/OVR mínimo da faixa 1/i);
    fireEvent.change(minOvrInput, { target: { value: "50" } });
    assert.match(screen.getByRole("alert").textContent ?? "", /começar exatamente em 1/i);

    // Restaura faixa válida 1-99 e valida propagação de erro retornado pelo servidor via onSettled
    fireEvent.change(minOvrInput, { target: { value: "1" } });
    fireEvent.click(
      screen.getByRole("button", { name: /Salvar Ajustes no Lobby/i }),
    );
    assert.match(
      screen.getByRole("alert").textContent ?? "",
      /Erro simulado do servidor no Lobby/i,
    );
    cleanup();

    // 3. DraftPickConfirmDialog com openingBidOverride abaixo do piso exibe erro ligado por aria-describedby
    const liveRoom = makeRoomState({ mode: "opening_auction", status: "live" });
    const summaries = computeClubDraftSummaries(liveRoom);
    render(
      <DraftPickConfirmDialog
        roomState={liveRoom}
        player={liveRoom.pool[0]!}
        operatingClub={liveRoom.clubs[0]!}
        operatingClubSummary={summaries[0]!}
        validation={null}
        pendingAction={null}
        onClose={() => {}}
        onConfirm={() => {}}
      />,
    );
    const nomInput = screen.getByLabelText(
      /Lance de Abertura \(opcional\)/i,
    ) as HTMLInputElement;
    fireEvent.change(nomInput, { target: { value: "500000" } });
    assert.equal(nomInput.getAttribute("aria-describedby"), "draft-nomination-errors");
    assert.ok(screen.getByRole("alert"));
    assert.equal(
      (screen.getByRole("button", { name: /Nomear por/i }) as HTMLButtonElement)
        .disabled,
      true,
    );
    cleanup();

    // 4. DraftLiveAuctionStage com 2 lotes expirados consecutivos (endsAtMs diferentes) mantém botão bloqueado em ambos
    const lotA: DraftOpeningAuctionLot = {
      id: "lot-a",
      slotIndex: 0,
      overallPickNumber: 1,
      roundNumber: 1,
      nominatedByClubId: "club-2",
      playerId: "p-25",
      playerName: "Atleta CF 25",
      playerPosition: "CF",
      category: "FWD",
      overall: 92,
      nationality: "Brazil",
      originalClub: "PES FC",
      openingBid: 1_000_000,
      currentBid: 1_000_000,
      leadingClubId: "club-2",
      minIncrement: 500_000,
      endsAtMs: Date.now() - 8_000,
      bids: [],
    };
    const roomA = makeRoomState({
      mode: "opening_auction",
      status: "live",
      activeAuction: lotA,
    });
    const sumA = computeClubDraftSummaries(roomA);
    const { rerender } = render(
      <DraftLiveAuctionStage
        roomState={roomA}
        userClubSummary={sumA[0]!}
        canControlRoom={false}
        serverOffsetMs={0}
        pendingAction={null}
        validateUserBidDryRun={() => ({
          valid: true,
          errors: [],
          warnings: [],
          violations: [],
          configVersion: 1,
          evaluatedAtMs: Date.now(),
        })}
        onPlaceBid={() => {}}
        onSettleLot={() => {}}
      />,
    );
    await waitFor(() => {
      assert.equal(
        (
          screen.getByRole("button", {
            name: /Aguardando Liquidação/i,
          }) as HTMLButtonElement
        ).disabled,
        true,
      );
    });

    // Segundo lote consecutivo já chegando expirado com novo endsAtMs
    const lotB: DraftOpeningAuctionLot = {
      ...lotA,
      id: "lot-b",
      endsAtMs: Date.now() - 3_000,
    };
    const roomB = makeRoomState({
      mode: "opening_auction",
      status: "live",
      activeAuction: lotB,
    });
    rerender(
      <DraftLiveAuctionStage
        roomState={roomB}
        userClubSummary={computeClubDraftSummaries(roomB)[0]!}
        canControlRoom={false}
        serverOffsetMs={0}
        pendingAction={null}
        validateUserBidDryRun={() => ({
          valid: true,
          errors: [],
          warnings: [],
          violations: [],
          configVersion: 1,
          evaluatedAtMs: Date.now(),
        })}
        onPlaceBid={() => {}}
        onSettleLot={() => {}}
      />,
    );
    await waitFor(() => {
      assert.equal(
        (
          screen.getByRole("button", {
            name: /Aguardando Liquidação/i,
          }) as HTMLButtonElement
        ).disabled,
        true,
      );
    });
  });
});
