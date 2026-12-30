import assert from "node:assert/strict";
import { after, afterEach, before, describe, it, mock } from "node:test";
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
import { PES6_FORMATION_PRESETS_RAW } from "./squad-engine";

let currentSearchParams = new URLSearchParams();
let replacedUrls: string[] = [];

mock.module("next/navigation", {
  namedExports: {
    usePathname: () => "/app/federations/fed-1/squad",
    useRouter: () => ({
      push: (url: string) => {
        replacedUrls.push(url);
      },
      replace: (url: string) => {
        replacedUrls.push(url);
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

let installedDom: ReturnType<typeof installTestDom> | null = null;
let cleanup: typeof import("@testing-library/react").cleanup;
let renderHook: typeof import("@testing-library/react").renderHook;
let act: typeof import("@testing-library/react").act;
let waitFor: typeof import("@testing-library/react").waitFor;
let useFederationSquad: typeof import("./use-federation-squad").useFederationSquad;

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

function makeSquadResponse(
  overrides: {
    version?: number;
    playerCount?: number;
    clubId?: string;
    seasonId?: string;
    canEdit?: boolean;
  } = {},
): GetClubSquadApiResponse {
  const count = overrides.playerCount ?? 14;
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
    "CM",
    "CF",
  ];
  const roster: SquadPlayerApi[] = Array.from({ length: count }, (_, idx) => {
    const pos = positions[idx % positions.length] ?? "CB";
    return {
      clubPlayerId: `cp-${idx + 1}`,
      id: `p-${idx + 1}`,
      optPlayerId: 100 + idx,
      optSlotIndex: idx,
      shirtNumber: idx + 1,
      name: `Atleta ${idx + 1}`,
      shirtName: `A${idx + 1}`,
      originalClubName: "FC Teste",
      nationality: "Brazil",
      nationalityCode: 45,
      age: 24,
      heightCm: 182,
      weightKg: 76,
      preferredFoot: "R",
      favouredSide: "S",
      injuryTolerance: "B",
      registeredPosition: pos,
      playablePositions: [pos],
      basePlayablePositions: [pos],
      attributes99: makeAttrs99(),
      baseAttributes99: makeAttrs99(),
      attributes8: {
        condition: 6,
        consistency: 6,
        weakFootFrequency: 5,
        weakFootAccuracy: 5,
      },
      baseAttributes8: {
        condition: 6,
        consistency: 6,
        weakFootFrequency: 5,
        weakFootAccuracy: 5,
      },
      specialSkills: ["drible"],
      baseSpecialSkills: ["drible"],
      growthType: 4,
      growthCurveId: "standard",
      growthCurveLabel: "Padrão",
      growthCurveShortLabel: "Padrão",
      retiringAtSeasonEnd: false,
      overall: 84 - idx,
      baseOverall: 84 - idx,
      marketValue: 5_000_000,
      acquiredPrice: 5_000_000,
      salary: 100_000,
      effectivePayrollSalary: 100_000,
      isSalaryPaidByOriginClub: false,
      isPreAllocated: false,
      isOnLoan: false,
      loanFromClubId: null,
      loanFromClubName: null,
      transferListing: "none",
      closingOverall: null,
      closingAge: null,
      isRetired: false,
    };
  });

  const clubId = overrides.clubId ?? "club-1";
  const seasonId = overrides.seasonId ?? "season-1";
  const version = overrides.version ?? 1;
  const starters = roster.slice(0, 11).map((p) => p.id);

  const gamePlan: SquadGamePlanApi | null =
    count >= 11
      ? {
          id: version === 0 ? `virtual:${seasonId}:${clubId}` : "sgp-1",
          clubId,
          seasonId,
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
          quickStrategies: [6, 7, 8, 10],
          cbOverlapStarterIndex: 1,
          strategyAuto: false,
          plans: {
            plan_a: makePlanFromPreset("plan_a", "4-4-2 A"),
            plan_b: makePlanFromPreset("plan_b", "4-3-3 A"),
            plan_c: makePlanFromPreset("plan_c", "5-3-2 A"),
          },
          version,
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
      id: seasonId,
      number: 1,
      name: "Temporada 1",
      status: "active",
      isReadOnly: false,
      isLiveDraftPending: false,
      salariesEnabled: true,
      loanSalaryPayer: "receiving_club",
      ovrReferenceValueEnabled: true,
      loansEnabled: true,
      windowRegime: "always_open",
      hasOpenEmergencyWindow: false,
      canListForSale: true,
      canListForLoan: true,
      trainingEnabled: true,
      trainingAllowPositions: true,
    },
    seasons: [
      { id: seasonId, number: 1, name: "Temporada 1", status: "active" },
    ],
    viewer: {
      role: "member",
      clubId,
      canEdit: overrides.canEdit ?? true,
    },
    club: {
      id: clubId,
      optClubIndex: 0,
      name: "Arsenal",
      abbreviation: "ARS",
      primaryColor: "#ef4444",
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
    clubs: [],
    isRosterMasked: false,
    roster,
    gamePlan,
    summary: {
      rosterCount: count,
      maxRosterSize: 32,
      totalPayrollPerRound: count * 100_000,
      totalMarketValue: count * 5_000_000,
      marketValueBasis: "acquired_cost",
      averageOverall: 78.5,
      averageAge: 24,
      startersAverageOverall: count >= 11 ? 79.0 : 0,
      listedForSaleCount: 0,
      listedForLoanCount: 0,
      onLoanCount: 0,
    },
    recentAuditLogs: [],
  };
}

function makeAxiosError(status: number, data: unknown): AxiosError {
  const err = new AxiosError("Request failed", "ERR_BAD_REQUEST");
  err.response = {
    status,
    statusText: "Error",
    headers: {},
    config: { headers: new AxiosHeaders() },
    data,
  };
  return err;
}

describe("useFederationSquad hook (Bloco 7A — D1, D5, A16-05, A16-09, A16-13)", () => {
  const originalGet = api.get.bind(api);
  const originalPut = api.put.bind(api);
  const originalPatch = api.patch.bind(api);

  before(async () => {
    installedDom = installTestDom("http://localhost:3000/app/federations/fed-1/squad");
    useAuthStore.setState({
      isHydrated: true,
      accessToken: "test-jwt-token",
    });
    const rtl = await import("@testing-library/react");
    cleanup = rtl.cleanup;
    renderHook = rtl.renderHook;
    act = rtl.act;
    waitFor = rtl.waitFor;
    const mod = await import("./use-federation-squad");
    useFederationSquad = mod.useFederationSquad;
  });

  afterEach(() => {
    cleanup();
    currentSearchParams = new URLSearchParams();
    replacedUrls = [];
    api.get = originalGet;
    api.put = originalPut;
    api.patch = originalPatch;
    useAuthStore.setState({
      isHydrated: true,
      accessToken: "test-jwt-token",
    });
  });

  after(async () => {
    await installedDom?.teardown();
  });

  it("D1 (A16-05): handleSwitchPlan alterna aba localmente sem chamar HTTP (mesmo com version=0) e handlePromotePlanToPrimary persiste corretamente", async () => {
    let getCalls = 0;
    let putCalls = 0;
    let patchCalls = 0;
    const virtualFixture = makeSquadResponse({ version: 0 });

    api.get = (async () => {
      getCalls += 1;
      return { data: virtualFixture };
    }) as unknown as typeof api.get;

    api.put = (async () => {
      putCalls += 1;
      return {
        data: {
          ...virtualFixture.gamePlan!,
          id: "sgp-real",
          version: 1,
          activePlanId: "plan_a",
          plans: {
            ...virtualFixture.gamePlan!.plans,
            plan_a: {
              ...virtualFixture.gamePlan!.plans.plan_b,
              planId: "plan_a",
            },
            plan_b: {
              ...virtualFixture.gamePlan!.plans.plan_a,
              planId: "plan_b",
            },
          },
          auditEntry: {
            id: "aud-1",
            action: "SQUAD_TACTICS_UPDATED",
            actorName: "Técnico",
            summary: "Tática atualizada (PLAN_A · 4-3-3 A).",
            timestampIso: "2026-12-30T04:01:00.000Z",
          },
        },
      };
    }) as unknown as typeof api.put;

    api.patch = (async () => {
      patchCalls += 1;
      return {
        data: {
          ...virtualFixture.gamePlan!,
          id: "sgp-real",
          version: 2,
          activePlanId: "plan_a",
          plans: {
            ...virtualFixture.gamePlan!.plans,
            plan_a: {
              ...virtualFixture.gamePlan!.plans.plan_c,
              planId: "plan_a",
            },
            plan_c: {
              ...virtualFixture.gamePlan!.plans.plan_b,
              planId: "plan_c",
            },
          },
          auditEntry: {
            id: "aud-2",
            action: "SQUAD_PRIMARY_PLAN_PROMOTED",
            actorName: "Técnico",
            summary: "Plano C (5-3-2 A) promovido para Plano A (Normal).",
            timestampIso: "2026-12-30T04:02:00.000Z",
          },
        },
      };
    }) as unknown as typeof api.patch;

    const { result } = renderHook(() =>
      useFederationSquad({ federationId: "fed-1" }),
    );
    await waitFor(() => assert.equal(result.current.isLoading, false));
    assert.equal(getCalls, 1);

    // Alternar para Plano B é estritamente local (zero chamadas HTTP!)
    act(() => {
      result.current.handleSwitchPlan("plan_b");
    });
    assert.equal(result.current.activePlan?.id, "plan_b");
    assert.equal(patchCalls, 0);
    assert.equal(putCalls, 0);

    // Promover Plano B com version=0 usa PUT .../tactics para materializar versão 1 + pré-pende auditEntry sem disparar novo GET!
    await act(async () => {
      await result.current.handlePromotePlanToPrimary("plan_b");
    });
    assert.equal(putCalls, 1);
    assert.equal(patchCalls, 0);
    assert.equal(getCalls, 1);
    assert.equal(result.current.squadState?.version, 1);
    assert.equal(result.current.squadState?.auditLog[0]?.id, "aud-1");

    // Promover Plano C agora com version=1 usa PATCH .../tactics/promote-primary!
    await act(async () => {
      await result.current.handlePromotePlanToPrimary("plan_c");
    });
    assert.equal(patchCalls, 1);
    assert.equal(getCalls, 1);
    assert.equal(result.current.squadState?.version, 2);
    assert.equal(result.current.squadState?.auditLog[0]?.id, "aud-2");
  });

  it("SQD-TAC-01 (A16-09): faz rollback automático em erro 409 e limpa filtros ao trocar de clube/temporada", async () => {
    const fixture = makeSquadResponse({ version: 2 });
    api.get = (async () => ({ data: fixture })) as unknown as typeof api.get;
    api.put = (async () => {
      throw makeAxiosError(409, { code: "SQUAD_TACTICS_VERSION_CONFLICT" });
    }) as unknown as typeof api.put;

    const { result } = renderHook(() =>
      useFederationSquad({ federationId: "fed-1" }),
    );
    await waitFor(() => assert.equal(result.current.isLoading, false));

    // Aplica filtros na barra lateral
    act(() => {
      result.current.setSearchQuery("Atleta 1");
      result.current.setPositionFilter("DEF");
      result.current.setLineupFilter("bench");
    });
    assert.equal(result.current.searchQuery, "Atleta 1");

    // Tenta mudar formação -> servidor retorna 409 -> rollback para 4-4-2 A + banner de conflito
    await act(async () => {
      await result.current.handleChangeFormation("3-5-2 A");
    });
    assert.equal(result.current.activePlan?.formationId, "4-4-2 A");
    assert.equal(result.current.feedback?.isVersionConflict, true);

    // Trocar clube limpa filtros locais (A16-16)
    act(() => {
      result.current.selectClub("club-2");
    });
    assert.equal(result.current.searchQuery, "");
    assert.equal(result.current.positionFilter, "ALL");
    assert.equal(result.current.lineupFilter, "all");
    assert.ok(replacedUrls.some((u) => u.includes("club=club-2")));
  });

  it("D5 (A16-13): hidrata rosterPlayers e kpiSummary quando o clube possui 1..10 atletas (gamePlan === null)", async () => {
    const partialFixture = makeSquadResponse({ playerCount: 6 });
    api.get = (async () => ({
      data: partialFixture,
    })) as unknown as typeof api.get;

    const { result } = renderHook(() =>
      useFederationSquad({ federationId: "fed-1" }),
    );
    await waitFor(() => assert.equal(result.current.isLoading, false));

    assert.equal(result.current.squadState, null);
    assert.equal(result.current.rosterPlayers.length, 6);
    assert.equal(result.current.kpiSummary?.totalPlayersCount, 6);

    act(() => {
      result.current.openPlayerInspector("p-1");
    });
    assert.equal(result.current.inspectedPlayer?.id, "p-1");
  });
});
