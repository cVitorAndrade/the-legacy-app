import assert from "node:assert/strict";
import { after, afterEach, before, describe, it, mock } from "node:test";
import { installTestDom } from "../../../../../../scripts/test-dom";
import type { OptionFileCatalogResponse } from "../../../../../../lib/option-file.api";
import { WIZARD_STORAGE_KEYS } from "../../_shared/wizard-steps";
import {
  readStep2CompetitionsStorage,
  readWizardStepStatuses,
  writeStep1SetupStorage,
} from "../../_shared/wizard-storage-schemas";
import { validateCompetitions } from "./competition-validation";
import {
  MAX_CUPS,
  createInitialCompetitionsForClubs,
} from "./types";

const pushedRoutes: string[] = [];

mock.module("next/navigation", {
  namedExports: {
    useRouter: () => ({
      push: (href: string) => pushedRoutes.push(href),
      replace: () => {},
      refresh: () => {},
    }),
  },
});

let installedDom: ReturnType<typeof installTestDom> | null = null;
let cleanup: typeof import("@testing-library/react").cleanup;
let render: typeof import("@testing-library/react").render;
let act: typeof import("@testing-library/react").act;
let waitFor: typeof import("@testing-library/react").waitFor;
let competitionsWizardReducer: typeof import("./use-competitions-wizard").competitionsWizardReducer;
let INITIAL_COMPETITIONS_WIZARD_STATE: typeof import("./use-competitions-wizard").INITIAL_COMPETITIONS_WIZARD_STATE;
let useCompetitionsWizard: typeof import("./use-competitions-wizard").useCompetitionsWizard;

function makeClubs(count: number): string[] {
  return Array.from({ length: count }, (_, idx) => `club-${idx + 1}`);
}

function buildSampleCatalog(clubsCount: number): OptionFileCatalogResponse {
  return {
    snapshot: {
      id: "550e8400-e29b-41d4-a716-446655440099",
      name: "Default PES 6",
      fileName: "KONAMI-WIN32PES6OPT",
      platform: "pc_raw",
      sha256: "a".repeat(64),
      isOfficialTemplate: true,
      isDefaultTemplate: true,
      clubsCount,
      playersCount: 0,
      warnings: [],
      createdAt: "2026-12-27T00:00:00.000Z",
    },
    clubs: Array.from({ length: clubsCount }, (_, idx) => ({
      id: `club-${idx + 1}`,
      optClubIndex: idx,
      name: `Clube ${idx + 1}`,
      abbreviation: `C${String(idx + 1).padStart(2, "0")}`,
      primaryColorHex: "#ffffff",
      secondaryColorHex: "#000000",
    })),
    players: [],
  };
}

before(async () => {
  installedDom = installTestDom(
    "https://thelegacy.local/app/federations/new/competitions",
  );
  const rtl = await import("@testing-library/react");
  cleanup = rtl.cleanup;
  render = rtl.render;
  act = rtl.act;
  waitFor = rtl.waitFor;

  const mod = await import("./use-competitions-wizard");
  competitionsWizardReducer = mod.competitionsWizardReducer;
  INITIAL_COMPETITIONS_WIZARD_STATE = mod.INITIAL_COMPETITIONS_WIZARD_STATE;
  useCompetitionsWizard = mod.useCompetitionsWizard;
});

afterEach(() => {
  cleanup();
  window.sessionStorage.clear();
  pushedRoutes.length = 0;
});

after(async () => {
  await installedDom?.teardown();
});

describe("competitionsWizardReducer (CMP-DIV-01, CMP-ZON-01, CMP-QLF-01, A05/A06/A07)", () => {
  it("CMP-DIV-01 (A05 #5): rebalanceamento em Fila Contínua (20/20/20 -> 24/20/16 e 20/20/2 -> 16/24/2)", () => {
    const clubs60 = makeClubs(60);
    let state = competitionsWizardReducer(INITIAL_COMPETITIONS_WIZARD_STATE, {
      type: "SYNC_WITH_STEP1_CLUBS",
      selectedClubIds: clubs60,
    });

    assert.deepEqual(
      state.leagues.map((l) => l.clubsCount),
      [20, 20, 20],
    );

    // Série A 20 -> 24 absorve de Série C -> 24/20/16
    state = competitionsWizardReducer(state, {
      type: "UPDATE_LEAGUE",
      leagueId: state.leagues[0]!.id,
      patch: { clubsCount: 24 },
    });
    assert.deepEqual(
      state.leagues.map((l) => l.clubsCount),
      [24, 20, 16],
    );
    assert.deepEqual(
      state.leagues.flatMap((l) => l.clubIds),
      clubs60,
    );

    // Série A 24 -> 16 devolve para Série C -> 16/20/24
    state = competitionsWizardReducer(state, {
      type: "UPDATE_LEAGUE",
      leagueId: state.leagues[0]!.id,
      patch: { clubsCount: 16 },
    });
    assert.deepEqual(
      state.leagues.map((l) => l.clubsCount),
      [16, 20, 24],
    );

    // Cenário 20/20/2 -> Série B 20 -> 24 deve absorver de Série A -> 16/24/2
    const clubs42 = makeClubs(42);
    let state42 = competitionsWizardReducer(INITIAL_COMPETITIONS_WIZARD_STATE, {
      type: "SYNC_WITH_STEP1_CLUBS",
      selectedClubIds: clubs42,
    });
    state42 = competitionsWizardReducer(state42, {
      type: "UPDATE_LEAGUE",
      leagueId: state42.leagues[2]!.id,
      patch: { clubsCount: 2 },
    });
    state42 = competitionsWizardReducer(state42, {
      type: "UPDATE_LEAGUE",
      leagueId: state42.leagues[0]!.id,
      patch: { clubsCount: 20 },
    });
    assert.deepEqual(
      state42.leagues.map((l) => l.clubsCount),
      [20, 20, 2],
    );

    state42 = competitionsWizardReducer(state42, {
      type: "UPDATE_LEAGUE",
      leagueId: state42.leagues[1]!.id,
      patch: { clubsCount: 24 },
    });
    assert.deepEqual(
      state42.leagues.map((l) => l.clubsCount),
      [16, 24, 2],
    );
    assert.deepEqual(
      state42.leagues.flatMap((l) => l.clubIds),
      clubs42,
    );
  });

  it("CMP-DIV-01 (A05-03/09): mover clube pontualmente, sortear preservando tamanhos e reordenar divisões (↑/↓)", () => {
    const clubs24 = makeClubs(24);
    let state = competitionsWizardReducer(INITIAL_COMPETITIONS_WIZARD_STATE, {
      type: "SYNC_WITH_STEP1_CLUBS",
      selectedClubIds: clubs24,
    });
    const serieAId = state.leagues[0]!.id;
    const serieBId = state.leagues[1]!.id;
    const movedClubId = state.leagues[0]!.clubIds[0]!;

    // Mover 1 clube de Série A para Série B
    state = competitionsWizardReducer(state, {
      type: "MOVE_CLUB_BETWEEN_DIVISIONS",
      clubId: movedClubId,
      sourceLeagueId: serieAId,
      targetLeagueId: serieBId,
    });
    assert.deepEqual(
      state.leagues.map((l) => l.clubsCount),
      [11, 13],
    );
    assert.ok(state.leagues[1]!.clubIds.includes(movedClubId));
    assert.ok(!state.leagues[0]!.clubIds.includes(movedClubId));

    // Sortear clubes preservando exatamente [11, 13]
    let seed = 0.25;
    state = competitionsWizardReducer(state, {
      type: "SHUFFLE_DIVISION_CLUBS",
      random: () => {
        seed = (seed + 0.37) % 1;
        return seed;
      },
    });
    assert.deepEqual(
      state.leagues.map((l) => l.clubsCount),
      [11, 13],
    );
    assert.equal(new Set(state.leagues.flatMap((l) => l.clubIds)).size, 24);

    // Reordenar Série B para cima -> vira 1ª Divisão mantendo seus 13 clubes, zerando acesso no topo e queda na base
    const bClubsBefore = [...state.leagues[1]!.clubIds];
    state = competitionsWizardReducer(state, {
      type: "REORDER_LEAGUE",
      leagueId: serieBId,
      direction: "up",
    });
    assert.equal(state.leagues[0]!.id, serieBId);
    assert.equal(state.leagues[0]!.divisionLevel, 1);
    assert.deepEqual(state.leagues[0]!.clubIds, bClubsBefore);
    assert.equal(state.leagues[0]!.promotionSlots, 0);
    assert.equal(state.leagues[0]!.promotionDestinationId, "none");
    assert.equal(state.leagues[1]!.relegationSlots, 0);
    assert.equal(state.leagues[1]!.relegationDestinationId, "none");

    const validation = validateCompetitions(state.leagues, state.cups, {
      step1ClubIds: clubs24,
    });
    assert.equal(validation.isValid, true);
  });

  it("CMP-DIV-01 / CMP-ZON-01 (A05-04): ADD_LEAGUE e REMOVE_LEAGUE interligam divisões adjacentes sem zone-overflow nem nomes duplicados", () => {
    const clubs24 = makeClubs(24);
    let state = competitionsWizardReducer(INITIAL_COMPETITIONS_WIZARD_STATE, {
      type: "SYNC_WITH_STEP1_CLUBS",
      selectedClubIds: clubs24,
    });

    // Adiciona 3ª divisão
    state = competitionsWizardReducer(state, { type: "ADD_LEAGUE" });
    assert.equal(state.leagues.length, 3);
    assert.equal(
      state.leagues.reduce((s, l) => s + l.clubsCount, 0),
      24,
    );
    assert.equal(
      validateCompetitions(state.leagues, state.cups, { step1ClubIds: clubs24 })
        .isValid,
      true,
    );

    // Remove divisão intermediária (2ª) -> 1ª e 3ª devem ser religadas automaticamente
    const middleId = state.leagues[1]!.id;
    const bottomId = state.leagues[2]!.id;
    state = competitionsWizardReducer(state, {
      type: "REMOVE_LEAGUE",
      leagueId: middleId,
    });
    assert.equal(state.leagues.length, 2);
    assert.equal(state.leagues[0]!.relegationDestinationId, bottomId);
    assert.equal(state.leagues[1]!.promotionDestinationId, state.leagues[0]!.id);
    assert.equal(state.leagues[1]!.relegationSlots, 0);

    // Adiciona nova divisão -> não colide com nome/sigla da divisão restante
    state = competitionsWizardReducer(state, { type: "ADD_LEAGUE" });
    const names = state.leagues.map((l) => l.name.toLowerCase());
    const acronyms = state.leagues.map((l) => l.acronym.toLowerCase());
    assert.equal(new Set(names).size, names.length);
    assert.equal(new Set(acronyms).size, acronyms.length);
    assert.equal(
      validateCompetitions(state.leagues, state.cups, { step1ClubIds: clubs24 })
        .isValid,
      true,
    );

    // Remove última divisão até ficar com 1 -> rebaixamento zerado
    state = competitionsWizardReducer(state, {
      type: "REMOVE_LEAGUE",
      leagueId: state.leagues[2]!.id,
    });
    state = competitionsWizardReducer(state, {
      type: "REMOVE_LEAGUE",
      leagueId: state.leagues[1]!.id,
    });
    assert.equal(state.leagues.length, 1);
    assert.equal(state.leagues[0]!.relegationSlots, 0);
    assert.equal(state.leagues[0]!.relegationDestinationId, "none");
  });

  it("CMP-DIV-01 (A05 #5): ressincronização automática ao adicionar/remover clubes no Passo 01 após customização", () => {
    const clubs8 = makeClubs(8);
    let state = competitionsWizardReducer(INITIAL_COMPETITIONS_WIZARD_STATE, {
      type: "SYNC_WITH_STEP1_CLUBS",
      selectedClubIds: clubs8,
    });
    // Cria 2ª divisão (customiza) -> [4, 4]
    state = competitionsWizardReducer(state, { type: "ADD_LEAGUE" });
    assert.equal(state.leagues.length, 2);
    assert.equal(state.hasManualDivisionsCustomization, true);

    // Reduz para 3 clubes no Passo 01 (N' = 3 < 2 * 2) -> colapsa automaticamente para 1 divisão de 3 clubes
    state = competitionsWizardReducer(state, {
      type: "SYNC_WITH_STEP1_CLUBS",
      selectedClubIds: makeClubs(3),
    });
    assert.equal(state.leagues.length, 1);
    assert.deepEqual(state.leagues[0]!.clubIds, makeClubs(3));
    assert.equal(state.cups[0]!.totalSlots, 3);

    // Expande para 35 clubes (ultrapassa 32 numa divisão) -> cria 2ª divisão automaticamente
    state = competitionsWizardReducer(state, {
      type: "SYNC_WITH_STEP1_CLUBS",
      selectedClubIds: makeClubs(35),
    });
    assert.equal(state.leagues.length, 2);
    assert.equal(
      state.leagues.reduce((sum, l) => sum + l.clubsCount, 0),
      35,
    );
    assert.equal(
      validateCompetitions(state.leagues, state.cups, {
        step1ClubIds: makeClubs(35),
      }).isValid,
      true,
    );
  });

  it("CMP-FMT-01 / CMP-QLF-01 (A06-04/07/10): ADD_CUP suporta até MAX_CUPS=10 sem colisão, Supercopa 2 vagas e reseta positionFrom ao trocar sourceType", () => {
    const clubs16 = makeClubs(16);
    let state = competitionsWizardReducer(INITIAL_COMPETITIONS_WIZARD_STATE, {
      type: "SYNC_WITH_STEP1_CLUBS",
      selectedClubIds: clubs16,
    });

    // Adiciona 9 copas adicionais (total 10 = MAX_CUPS)
    for (let i = 0; i < 12; i += 1) {
      state = competitionsWizardReducer(state, { type: "ADD_CUP" });
    }
    assert.equal(state.cups.length, MAX_CUPS);

    const cupNames = state.cups.map((c) => c.name.toLowerCase());
    const cupAcronyms = state.cups.map((c) => c.acronym.toLowerCase());
    assert.equal(new Set(cupNames).size, MAX_CUPS);
    assert.equal(new Set(cupAcronyms).size, MAX_CUPS);

    // A 2ª copa criada é a Supercopa de 2 clubes aguardando Liga + Copa Nacional
    const supercup = state.cups[1]!;
    assert.equal(supercup.name, "Supercopa");
    assert.equal(supercup.totalSlots, 2);
    assert.equal(supercup.startTrigger, "after_competition");
    assert.equal(supercup.startReferenceCompetitionIds.length, 2);

    // Todas as 10 copas são válidas imediatamente
    const validation = validateCompetitions(state.leagues, state.cups, {
      step1ClubIds: clubs16,
    });
    assert.equal(validation.isValid, true);

    // Trocar sourceType de league_positions (positionFrom: 5) para manual_invite reseta positionFrom = 1 (`A06-07`)
    const thirdCup = state.cups[2]!;
    const ruleId = thirdCup.qualificationRules[0]!.id;
    state = competitionsWizardReducer(state, {
      type: "UPDATE_CUP_RULE",
      cupId: thirdCup.id,
      ruleId,
      patch: { positionFrom: 5 },
    });
    state = competitionsWizardReducer(state, {
      type: "CHANGE_CUP_RULE_SOURCE_TYPE",
      cupId: thirdCup.id,
      ruleId,
      sourceType: "manual_invite",
    });
    const updatedRule = state.cups
      .find((c) => c.id === thirdCup.id)!
      .qualificationRules.find((r) => r.id === ruleId)!;
    assert.equal(updatedRule.positionFrom, 1);

    // Mudar cupFormat para knockout converte knockout_bye para initial (`A06-04`)
    state = competitionsWizardReducer(state, {
      type: "UPDATE_CUP",
      cupId: thirdCup.id,
      patch: { cupFormat: "groups_knockout" },
    });
    state = competitionsWizardReducer(state, {
      type: "UPDATE_CUP_RULE",
      cupId: thirdCup.id,
      ruleId,
      patch: { entryStage: "knockout_bye" },
    });
    state = competitionsWizardReducer(state, {
      type: "UPDATE_CUP",
      cupId: thirdCup.id,
      patch: { cupFormat: "knockout" },
    });
    assert.equal(
      state.cups.find((c) => c.id === thirdCup.id)!.qualificationRules[0]!
        .entryStage,
      "initial",
    );
  });
});

describe("useCompetitionsWizard hook (T05-06, T04-07, A05-05, A07-03/12)", () => {
  it("T05-06 / A05-05: hidrata rascunho legado, sincroniza com Passo 01, executa auto-save contínuo e publica status no header", async () => {
    const clubs = makeClubs(16);
    writeStep1SetupStorage({
      optSnapshotId: "550e8400-e29b-41d4-a716-446655440099",
      optStatus: "completed",
      optFileName: "test.opt",
      positionCounts: { goalkeepers: 2, defenders: 6, midfielders: 8, forwards: 4 },
      selectedClubIds: clubs,
      selectedPlayerIds: ["p1"],
      overallRules: [],
      preAllocatedPlayers: [],
    });

    // Grava rascunho legado do Passo 02 (goals_pro, roundOpeningWeekday pt-BR, playoffQualifiers, promotionPlayoffSlots)
    const { leagues: baseLeagues } = createInitialCompetitionsForClubs(clubs);
    const { roundOpeningWeekdays: _omitWeekdays, ...legacyLeagueBase } =
      baseLeagues[0]!;
    void _omitWeekdays;
    window.sessionStorage.setItem(
      WIZARD_STORAGE_KEYS.step2Competitions,
      JSON.stringify({
        leagues: [
          {
            ...legacyLeagueBase,
            playoffQualifiers: 4,
            playoffLegs: "two_legs",
            playoffFinalLegs: "single_leg",
            promotionPlayoffSlots: 2,
            relegationPlayoffSlots: 2,
            calendarMode: "manual",
            roundOpeningWeekday: "Terça-feira",
            tiebreakers: [
              { id: "wins", title: "Vitórias", description: "" },
              { id: "goals_pro", title: "Gols Pró", description: "" },
              { id: "draw", title: "Sorteio", description: "" },
            ],
          },
        ],
        cups: [],
      }),
    );

    const catalog = buildSampleCatalog(16);
    let latestHook: ReturnType<typeof useCompetitionsWizard> | null = null;

    function Harness() {
      latestHook = useCompetitionsWizard(catalog);
      return null;
    }

    render(<Harness />);

    await waitFor(() => {
      assert.ok(latestHook);
      assert.equal(latestHook.leagues.length, 1);
      assert.deepEqual(latestHook.leagues[0]!.roundOpeningWeekdays, ["tue"]);
    });

    // Verifica migração goals_pro -> goals_for e status publicado no header
    assert.ok(
      latestHook!.leagues[0]!.tiebreakers.some((t) => t.id === "goals_for"),
    );
    assert.equal(readWizardStepStatuses()["2"]?.isValid, true);

    // Altera timezone e verifica auto-save imediato sem clicar em "Avançar"
    await act(async () => {
      latestHook!.setTimezone("Europe/Lisbon");
    });

    await waitFor(() => {
      const saved = readStep2CompetitionsStorage();
      assert.equal(saved?.timezone, "Europe/Lisbon");
    });

    // Avança para Finanças
    await act(async () => {
      latestHook!.continueToNextStep();
    });

    assert.deepEqual(pushedRoutes, ["/app/federations/new/finances"]);
  });

  it("CMP-DIV-01 / CMP-QLF-01 / CMP-FMT-01: preserva tamanhos de multi-divisão legada sem clubIds, limpa dependentes em REMOVE_CUP e respeita teto de 20 regras", () => {
    const clubs20 = makeClubs(20);
    const { leagues } = createInitialCompetitionsForClubs(clubs20);
    // Simula rascunho legado de 2 divisões [10, 10] sem `clubIds`
    const legacyDiv1 = {
      ...leagues[0]!,
      id: "legacy-a",
      name: "Série A",
      acronym: "SRA",
      divisionLevel: 1,
      clubsCount: 10,
      clubIds: [],
      relegationSlots: 2,
      relegationDestinationId: "legacy-b",
    };
    const legacyDiv2 = {
      ...leagues[0]!,
      id: "legacy-b",
      name: "Série B",
      acronym: "SRB",
      divisionLevel: 2,
      clubsCount: 10,
      clubIds: [],
      promotionSlots: 2,
      promotionDestinationId: "legacy-a",
    };

    let state = competitionsWizardReducer(INITIAL_COMPETITIONS_WIZARD_STATE, {
      type: "HYDRATE_DRAFT",
      timezone: "America/Sao_Paulo",
      leagues: [legacyDiv1, legacyDiv2],
      cups: [],
      hasManualDivisionsCustomization: true,
      hasManualInitialCupCustomization: true,
    });
    state = competitionsWizardReducer(state, {
      type: "SYNC_WITH_STEP1_CLUBS",
      selectedClubIds: clubs20,
    });
    assert.deepEqual(
      state.leagues.map((l) => l.clubsCount),
      [10, 10],
    );
    assert.deepEqual(
      state.leagues.map((l) => l.clubIds.length),
      [10, 10],
    );

    // points_knockout com 2 classificados e final única desliga knockoutAwayGoalsRule
    state = competitionsWizardReducer(state, {
      type: "UPDATE_LEAGUE",
      leagueId: "legacy-a",
      patch: {
        leagueFormat: "points_knockout",
        knockoutQualifiers: 2,
        knockoutLegs: "two_legs",
        knockoutFinalLegs: "single_leg",
        knockoutAwayGoalsRule: true,
      },
    });
    assert.equal(state.leagues[0]!.knockoutAwayGoalsRule, false);

    // Adiciona 2 copas onde a 2ª depende da 1ª e testa REMOVE_CUP + limite de 20 regras
    state = competitionsWizardReducer(state, { type: "ADD_CUP" });
    state = competitionsWizardReducer(state, { type: "ADD_CUP" });
    const cup1 = state.cups[0]!;
    const cup2 = state.cups[1]!;

    // Preenche até 20 regras e tenta adicionar a 21ª (deve ser bloqueada)
    state = competitionsWizardReducer(state, {
      type: "UPDATE_CUP",
      cupId: cup1.id,
      patch: {
        qualificationRules: Array.from({ length: 20 }, (_, i) => ({
          id: `q-cap-${i + 1}`,
          sourceType: "manual_invite" as const,
          sourceCompetitionId: "manual",
          positionFrom: 1,
          slotsCount: 1,
          entryStage: "initial" as const,
        })),
      },
    });
    state = competitionsWizardReducer(state, {
      type: "ADD_CUP_RULE",
      cupId: cup1.id,
    });
    assert.equal(
      state.cups.find((c) => c.id === cup1.id)!.qualificationRules.length,
      20,
    );

    // Faz cup2 depender de cup1 no calendário e na classificação, depois remove cup1
    state = competitionsWizardReducer(state, {
      type: "UPDATE_CUP",
      cupId: cup2.id,
      patch: {
        startTrigger: "after_competition",
        startReferenceCompetitionIds: [cup1.id, "legacy-a"],
        qualificationRules: [
          {
            id: "q-dep-1",
            sourceType: "cup_champion",
            sourceCompetitionId: cup1.id,
            positionFrom: 1,
            slotsCount: 1,
            entryStage: "initial",
          },
        ],
      },
    });
    state = competitionsWizardReducer(state, {
      type: "REMOVE_CUP",
      cupId: cup1.id,
    });
    const remainingCup2 = state.cups.find((c) => c.id === cup2.id)!;
    assert.deepEqual(remainingCup2.startReferenceCompetitionIds, ["legacy-a"]);
    assert.equal(
      remainingCup2.qualificationRules[0]!.sourceCompetitionId,
      "none",
    );
  });

  it("T05-06 (regressão): não sobrescreve rascunho persistido no sessionStorage durante montagem/desmontagem antes da sincronização do catálogo", () => {
    const clubs = makeClubs(16);
    const { leagues } = createInitialCompetitionsForClubs(clubs);
    const customPayload = JSON.stringify({
      schemaVersion: 1,
      timezone: "Europe/Madrid",
      hasManualDivisionsCustomization: true,
      hasManualInitialCupCustomization: true,
      leagues: [{ ...leagues[0]!, name: "Liga Preservada" }],
      cups: [],
    });
    window.sessionStorage.setItem(
      WIZARD_STORAGE_KEYS.step2Competitions,
      customPayload,
    );

    // Sem initialCatalog (simula carregamento pendente do catálogo OPT), desmontagem rápida não pode clobber o storage
    function PendingCatalogHarness() {
      useCompetitionsWizard();
      return null;
    }

    const view = render(<PendingCatalogHarness />);
    view.unmount();

    const rawAfter = window.sessionStorage.getItem(
      WIZARD_STORAGE_KEYS.step2Competitions,
    );
    assert.equal(rawAfter, customPayload);
  });

  it("CMP-QLF-02 / CMP-CAL-02 (7C-2): ADD_CUP cria Supercopa em fixed (missingOriginContingency=null) e reducer migra automaticamente recurrent->fixed ao reduzir para 1 ciclo", () => {
    const clubs8 = makeClubs(8);
    let state = competitionsWizardReducer(INITIAL_COMPETITIONS_WIZARD_STATE, {
      type: "SYNC_WITH_STEP1_CLUBS",
      selectedClubIds: clubs8,
    });

    // Adiciona Supercopa (2 clubes, Final Única = 1 ciclo)
    state = competitionsWizardReducer(state, { type: "ADD_CUP" });
    const supercup = state.cups.find((c) => c.name === "Supercopa")!;
    assert.ok(supercup);
    assert.equal(supercup.missingOriginContingency, null);
    assert.equal(supercup.roundDateModel, "fixed");
    assert.equal(supercup.autoOpenNextRound, false);

    // Reduz a Copa Nacional (8 clubes, recurrent + autoOpenNextRound=true) para 2 clubes em Final Única -> migra p/ fixed e trava autoOpenNextRound=false
    const mainCupId = state.cups[0]!.id;
    state = competitionsWizardReducer(state, {
      type: "UPDATE_CUP",
      cupId: mainCupId,
      patch: {
        roundDateModel: "recurrent",
        autoOpenNextRound: true,
      },
    });
    assert.equal(state.cups[0]!.roundDateModel, "recurrent");
    assert.equal(state.cups[0]!.autoOpenNextRound, true);

    state = competitionsWizardReducer(state, {
      type: "UPDATE_CUP",
      cupId: mainCupId,
      patch: {
        totalSlots: 2,
        finalLegs: "single_leg",
      },
    });
    assert.equal(state.cups[0]!.roundDateModel, "fixed");
    assert.equal(state.cups[0]!.autoOpenNextRound, false);

    // Reduz uma liga de 2 clubes de round_trip (recurrent, autoOpen=true) para single (1 ciclo) -> migra p/ fixed + false
    let state2 = competitionsWizardReducer(INITIAL_COMPETITIONS_WIZARD_STATE, {
      type: "SYNC_WITH_STEP1_CLUBS",
      selectedClubIds: makeClubs(2),
    });
    const leagueId = state2.leagues[0]!.id;
    state2 = competitionsWizardReducer(state2, {
      type: "UPDATE_LEAGUE",
      leagueId,
      patch: {
        format: "round_trip",
        roundDateModel: "recurrent",
        autoOpenNextRound: true,
      },
    });
    assert.equal(state2.leagues[0]!.roundDateModel, "recurrent");
    assert.equal(state2.leagues[0]!.autoOpenNextRound, true);

    state2 = competitionsWizardReducer(state2, {
      type: "UPDATE_LEAGUE",
      leagueId,
      patch: { format: "single" },
    });
    assert.equal(state2.leagues[0]!.roundDateModel, "fixed");
    assert.equal(state2.leagues[0]!.autoOpenNextRound, false);

    // Regressão 7C-2: ADD_CUP em federação de 2+ divisões (24 clubes -> [12, 12]) gera copas válidas
    // já aguardando encerramento quando distribui regras league_positions entre divisões
    const clubs24 = makeClubs(24);
    let state24 = competitionsWizardReducer(INITIAL_COMPETITIONS_WIZARD_STATE, {
      type: "SYNC_WITH_STEP1_CLUBS",
      selectedClubIds: clubs24,
    });
    assert.deepEqual(
      state24.leagues.map((l) => l.clubsCount),
      [12, 12],
    );
    // Adiciona Supercopa (2ª copa) e Copa da Liga (3ª copa: 16 vagas = 12 da Série A + 4 da Série B)
    state24 = competitionsWizardReducer(state24, { type: "ADD_CUP" });
    state24 = competitionsWizardReducer(state24, { type: "ADD_CUP" });
    const copaDaLiga = state24.cups.find((c) => c.name === "Copa da Liga")!;
    assert.ok(copaDaLiga);
    assert.equal(copaDaLiga.startTrigger, "after_competition");
    assert.deepEqual(copaDaLiga.startReferenceCompetitionIds, [
      state24.leagues[1]!.id,
    ]);
    assert.equal(
      validateCompetitions(state24.leagues, state24.cups, {
        step1ClubIds: clubs24,
      }).isValid,
      true,
    );
  });
});
