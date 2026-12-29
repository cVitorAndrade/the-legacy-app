import assert from "node:assert/strict";
import { after, afterEach, before, describe, it, mock } from "node:test";
import { useState, type ReactNode } from "react";
import { installTestDom } from "../../../../../../scripts/test-dom";
import {
  EMPTY_OPT_CATALOG,
  type OptionFileCatalogResponse,
} from "../../../../../../lib/option-file.api";
import type { WizardOptCatalogState } from "../../_shared/wizard-opt-catalog-provider";
import {
  createInitialFinancesConfig,
  type WizardClubContext,
  type WizardCupContext,
  type WizardDivisionContext,
} from "./finances-types";
import { validateFinancesConfig } from "./finances-validation";

let mockOptCatalogState: WizardOptCatalogState | null = null;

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
      push: () => {},
      replace: () => {},
      refresh: () => {},
    }),
  },
});

mock.module("../../_shared/use-active-opt-catalog", {
  namedExports: {
    useActiveOptCatalog: (
      initialCatalog?: OptionFileCatalogResponse,
    ): WizardOptCatalogState => {
      if (mockOptCatalogState) {
        return mockOptCatalogState;
      }
      const cat = initialCatalog ?? EMPTY_OPT_CATALOG;
      return {
        catalog: cat,
        defaultCatalog: cat,
        setCatalog: () => {},
        resetToDefault: async () => cat,
        retry: () => {},
        isLoadingSnapshot: false,
        isSnapshotSettled: true,
        snapshotLoadError: null,
        snapshotErrorCode: null,
        snapshotFallbackNotice: null,
      };
    },
  },
});

let installedDom: ReturnType<typeof installTestDom> | null = null;
let cleanup: typeof import("@testing-library/react").cleanup;
let render: typeof import("@testing-library/react").render;
let fireEvent: typeof import("@testing-library/react").fireEvent;
let screen: typeof import("@testing-library/react").screen;
let waitFor: typeof import("@testing-library/react").waitFor;

let OvrBoundInput: typeof import("./ovr-bound-input").OvrBoundInput;
let resolveOvrTierBadge: typeof import("./ovr-bound-input").resolveOvrTierBadge;
let BudgetSection: typeof import("./budget-section").BudgetSection;
let SalariesSection: typeof import("./salaries-section").SalariesSection;
let MatchBonusesSection: typeof import("./match-bonuses-section").MatchBonusesSection;
let SeasonPrizesSection: typeof import("./season-prizes-section").SeasonPrizesSection;
let ControlSection: typeof import("./control-section").ControlSection;
let ExtraEconomySection: typeof import("./extra-economy-section").ExtraEconomySection;
let IndividualPrizeOverridesBlock: typeof import("./individual-prize-overrides-block").IndividualPrizeOverridesBlock;
let FinancesWizard: typeof import("./finances-wizard").FinancesWizard;
let scrollToFinanceSection: typeof import("./use-finances-wizard").scrollToFinanceSection;

const DIVISIONS: WizardDivisionContext[] = [
  {
    id: "div-a",
    name: "Série A",
    acronym: "SRA",
    divisionLevel: 1,
    clubsCount: 2,
    clubIds: ["rma", "bar"],
    color: "#9cff93",
    roundsCount: 2,
    matchesPerClub: 2,
  },
  {
    id: "div-b",
    name: "Série B",
    acronym: "SRB",
    divisionLevel: 2,
    clubsCount: 2,
    clubIds: ["juv", "che"],
    color: "#00e3fd",
    roundsCount: 2,
    matchesPerClub: 2,
  },
];

const CLUBS: WizardClubContext[] = [
  {
    id: "rma",
    name: "Real Madrid",
    abbreviation: "RMA",
    divisionId: "div-a",
    divisionName: "Série A",
    divisionLevel: 1,
    divisionColor: "#9cff93",
  },
  {
    id: "bar",
    name: "Barcelona",
    abbreviation: "BAR",
    divisionId: "div-a",
    divisionName: "Série A",
    divisionLevel: 1,
    divisionColor: "#9cff93",
  },
  {
    id: "juv",
    name: "Juventus",
    abbreviation: "JUV",
    divisionId: "div-b",
    divisionName: "Série B",
    divisionLevel: 2,
    divisionColor: "#00e3fd",
  },
  {
    id: "che",
    name: "Chelsea",
    abbreviation: "CHE",
    divisionId: "div-b",
    divisionName: "Série B",
    divisionLevel: 2,
    divisionColor: "#00e3fd",
  },
];

const CUPS: WizardCupContext[] = [
  {
    id: "cup-1",
    name: "Copa Nacional",
    acronym: "CPN",
    category: "main",
    color: "#00e3fd",
    totalSlots: 4,
    cupFormat: "knockout",
  },
];

before(async () => {
  installedDom = installTestDom(
    "https://thelegacy.local/app/federations/new/finances",
  );
  const rtl = await import("@testing-library/react");
  cleanup = rtl.cleanup;
  render = rtl.render;
  fireEvent = rtl.fireEvent;
  screen = rtl.screen;
  waitFor = rtl.waitFor;

  const ovrMod = await import("./ovr-bound-input");
  OvrBoundInput = ovrMod.OvrBoundInput;
  resolveOvrTierBadge = ovrMod.resolveOvrTierBadge;
  BudgetSection = (await import("./budget-section")).BudgetSection;
  SalariesSection = (await import("./salaries-section")).SalariesSection;
  MatchBonusesSection = (await import("./match-bonuses-section"))
    .MatchBonusesSection;
  SeasonPrizesSection = (await import("./season-prizes-section"))
    .SeasonPrizesSection;
  ControlSection = (await import("./control-section")).ControlSection;
  ExtraEconomySection = (await import("./extra-economy-section"))
    .ExtraEconomySection;
  IndividualPrizeOverridesBlock = (
    await import("./individual-prize-overrides-block")
  ).IndividualPrizeOverridesBlock;
  FinancesWizard = (await import("./finances-wizard")).FinancesWizard;
  scrollToFinanceSection = (await import("./use-finances-wizard"))
    .scrollToFinanceSection;
});

afterEach(() => {
  cleanup();
  window.sessionStorage.clear();
  mockOptCatalogState = null;
});

after(async () => {
  await installedDom?.teardown();
});

describe("Finances Step 03 UI components (A08-02..16)", () => {
  it("SQD-OVR-01 / A08-02 / A08-16: OvrBoundInput aceita 1 dígito (1..9) e OVR < 60 sem clamar em 60; cancela em Escape e não faz double-commit em Enter; resolveOvrTierBadge classifica faixas amplas", () => {
    const changes: number[] = [];
    function ControlledHarness() {
      const [val, setVal] = useState(60);
      return (
        <OvrBoundInput
          id="test-ovr"
          ariaLabel="OVR mínimo"
          value={val}
          invalid={false}
          onChange={(v) => {
            changes.push(v);
            setVal(v);
          }}
        />
      );
    }

    render(<ControlledHarness />);

    const input = screen.getByLabelText("OVR mínimo") as HTMLInputElement;

    // 1. Digitar "0" + Escape NÃO deve gravar valor clampado (1) nem disparar onChange
    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: "0" } });
    fireEvent.keyDown(input, { key: "Escape" });
    assert.deepEqual(changes, []);
    assert.equal(input.value, "60");

    // 2. Digitar "5" + Escape deve restaurar o valor original (60)
    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: "5" } });
    fireEvent.keyDown(input, { key: "Escape" });
    assert.equal(changes[changes.length - 1], 60);
    assert.equal(input.value, "60");

    // 3. Digitar "0" + Enter clampa para 1 em chamada única (sem double-commit no blur)
    const countBeforeClamp = changes.length;
    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: "0" } });
    fireEvent.keyDown(input, { key: "Enter" });
    assert.equal(changes.length, countBeforeClamp + 1);
    assert.equal(changes[changes.length - 1], 1);
    assert.equal(input.value, "1");

    // 4. Digitar "9" + Enter mantém 9 sem disparo duplicado no Enter/blur
    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: "9" } });
    const countBeforeEnter = changes.length;
    fireEvent.keyDown(input, { key: "Enter" });
    assert.equal(changes.length, countBeforeEnter);
    assert.equal(input.value, "9");

    assert.equal(resolveOvrTierBadge(1, 99).label, "Completa");
    assert.equal(resolveOvrTierBadge(1, 85).label, "Mista");
    assert.equal(resolveOvrTierBadge(90, 99).label, "Elite");
  });

  it("A08-14 / A08-10: BudgetSection filtra by_club, desabilita Aplicar a todos em 0 e alerta seasonInjection = 0", () => {
    const base = createInitialFinancesConfig(DIVISIONS, CLUBS, CUPS);
    const config = {
      ...base,
      budgetMode: "by_club" as const,
      seasonInjection: 0,
    };
    const validation = validateFinancesConfig({
      config,
      divisions: DIVISIONS,
      clubs: CLUBS,
      cups: CUPS,
      loansEnabled: false,
    });

    render(
      <BudgetSection
        config={config}
        divisions={DIVISIONS}
        clubs={CLUBS}
        validation={validation}
        onUpdateConfig={() => {}}
        onSelectCurrencyPreset={() => {}}
        onCurrencySymbolChange={() => {}}
        onDivisionBudgetChange={() => {}}
        onClubBudgetChange={() => {}}
        onApplyBudgetToAllClubs={() => {}}
      />,
    );

    // Alerta de aporte zerado
    assert.ok(
      screen.getByText(/Informe um valor maior que zero ou deixe em branco \(sem aporte\)/i),
    );

    // Busca em by_club filtra clubes
    const searchInput = screen.getByLabelText("Buscar clube por nome ou sigla");
    fireEvent.change(searchInput, { target: { value: "Chel" } });
    assert.ok(screen.getByText("Chelsea"));
    assert.equal(screen.queryByText("Real Madrid"), null);

    // Busca sem resultados exibe botão "Limpar filtros" e restaura lista
    fireEvent.change(searchInput, { target: { value: "InexistenteXYZ" } });
    assert.ok(screen.getByText(/Nenhum clube encontrado/i));
    fireEvent.click(screen.getByRole("button", { name: /Limpar filtros/i }));
    assert.ok(screen.getByText("Real Madrid"));

    // Zerar campo de preenchimento rápido desabilita "Aplicar a todos"
    const bulkInput = screen.getByLabelText("Valor para preenchimento rápido");
    fireEvent.change(bulkInput, { target: { value: "0" } });
    const applyBtn = screen.getByRole("button", { name: /Aplicar a todos/i });
    assert.equal((applyBtn as HTMLButtonElement).disabled, true);
  });

  it("A08-05 / A08-09 / A08-13: remove opções fantasmas (season_upfront, Normal, Dinâmico, playoffs) e exibe MAT-WO-01, FED-MEM-07 e FIN-AUT-01", () => {
    const config = createInitialFinancesConfig(DIVISIONS, CLUBS, CUPS);
    const validation = validateFinancesConfig({
      config,
      divisions: DIVISIONS,
      clubs: CLUBS,
      cups: CUPS,
      loansEnabled: false,
    });

    const { container } = render(
      <>
        <SalariesSection
          config={config}
          loansEnabled={false}
          validation={validation}
          onUpdateConfig={() => {}}
          onAddOvrTier={() => {}}
          onUpdateOvrTier={() => {}}
          onRemoveOvrTier={() => {}}
          onResetOvrTiers={() => {}}
        />
        <MatchBonusesSection
          config={config}
          divisions={DIVISIONS}
          cups={CUPS}
          validation={validation}
          onUpdateConfig={() => {}}
          onSetCompetitionMode={() => {}}
          onUpdateCompetitionValues={() => {}}
          onCopyGlobalToCompetition={() => {}}
        />
        <ControlSection config={config} onUpdateConfig={() => {}} />
        <ExtraEconomySection
          config={{ ...config, ovrReferenceValueEnabled: true }}
          validation={validation}
          onUpdateConfig={() => {}}
          onAddOvrReferenceTier={() => {}}
          onUpdateOvrReferenceTier={() => {}}
          onRemoveOvrReferenceTier={() => {}}
          onResetOvrReferenceTiers={() => {}}
        />
      </>,
    );

    const text = container.textContent ?? "";
    assert.equal(/playoffs/i.test(text), false);
    assert.equal(/Parcela única/i.test(text), false);
    assert.equal(/Valor de Mercado Dinâmico/i.test(text), false);
    assert.match(text, /mata-mata final/i);
    assert.match(text, /W\.O\. unilateral/i);
    assert.match(text, /Teto Salarial da Federação/i);
    assert.match(text, /Economia Sempre Congelada/i);
    assert.match(text, /comissários visualizam apenas o próprio clube/i);
    assert.match(text, /0 de 5 ativos|1 de 5 ativos/i);
    assert.ok(screen.getAllByRole("button", { name: /Restaurar padrão/i }).length >= 2);
  });

  it("FIN-PRZ-01 / A08-08: SeasonPrizesSection exibe 6 prêmios individuais + overrides por competição e quick-fix de overflow", () => {
    const base = createInitialFinancesConfig(DIVISIONS, CLUBS, CUPS);
    const config = {
      ...base,
      positionPrizesByDivision: {
        ...base.positionPrizesByDivision,
        "div-a": [{ id: "p1", positionFrom: 1, positionTo: 8, amount: 5_000_000 }],
      },
    };
    const validation = validateFinancesConfig({
      config,
      divisions: DIVISIONS,
      clubs: CLUBS,
      cups: CUPS,
      loansEnabled: false,
    });

    let clampedDivId: string | null = null;
    render(
      <SeasonPrizesSection
        config={config}
        divisions={DIVISIONS}
        cups={CUPS}
        validation={validation}
        onUpdateConfig={() => {}}
        onAddPositionPrizeRow={() => {}}
        onUpdatePositionPrizeRow={() => {}}
        onRemovePositionPrizeRow={() => {}}
        onResetDivisionPositionPrizes={() => {}}
        onClampDivisionPositionPrizes={(id) => {
          clampedDivId = id;
        }}
        onUpdateCupPrize={() => {}}
        onResetCupPrize={() => {}}
        onSetIndividualPrizeMode={() => {}}
        onUpdateIndividualPrizeValues={() => {}}
        onCopyGlobalToIndividualPrize={() => {}}
      />,
    );

    assert.ok(screen.getByText("Líder de Assistências"));
    assert.ok(screen.getByText("Mais MOTMs (Craque do Jogo)"));
    assert.ok(screen.getByText("Maior Nota Média (PES 6)"));
    assert.ok(screen.getByText("Prêmios Individuais por Competição"));

    const quickFixBtn = screen.getByRole("button", {
      name: /Ajustar faixas para 2 clubes/i,
    });
    fireEvent.click(quickFixBtn);
    assert.equal(clampedDivId, "div-a");
  });

  it("A08-16: scrollToFinanceSection prioriza primeiro campo [aria-invalid=true] antes de botões genéricos", () => {
    render(
      <section id="step3-ovr-table">
        <button type="button">Restaurar padrão</button>
        <input aria-label="Campo inválido" aria-invalid="true" />
      </section>,
    );

    scrollToFinanceSection("step3-ovr-table");
    const invalidInput = screen.getByLabelText("Campo inválido");
    assert.equal(document.activeElement, invalidInput);
  });

  it("FIN-PRZ-01: IndividualPrizeOverridesBlock exibe aviso inline quando Personalizar está sem prêmios ativos", () => {
    const base = createInitialFinancesConfig(DIVISIONS, CLUBS, CUPS);
    const config = {
      ...base,
      individualPrizeOverridesByCompetition: {
        "div-a": {
          mode: "custom" as const,
          topScorerPrizeEnabled: false,
          topScorerPrizeAmount: 3_000_000,
          bestGoalkeeperPrizeEnabled: false,
          bestGoalkeeperPrizeAmount: 2_500_000,
          fairPlayPrizeEnabled: false,
          fairPlayPrizeAmount: 2_000_000,
          topAssisterPrizeEnabled: false,
          topAssisterPrizeAmount: 2_500_000,
          mostMotmsPrizeEnabled: false,
          mostMotmsPrizeAmount: 2_000_000,
          highestAvgRatingPrizeEnabled: false,
          highestAvgRatingPrizeAmount: 2_000_000,
        },
      },
    };

    render(
      <IndividualPrizeOverridesBlock
        config={config}
        divisions={DIVISIONS}
        cups={CUPS}
        onSetMode={() => {}}
        onUpdateValues={() => {}}
        onCopyFromGlobal={() => {}}
      />,
    );

    // Expande o accordion da Série A
    fireEvent.click(screen.getByRole("button", { name: /Série A/i }));
    assert.ok(
      screen.getByText(/Nenhum prêmio individual ativo nesta personalização/i),
    );
  });

  it("A08-06 / estados-de-interface: FinancesWizard renderiza estados carregando, erro OPT (com retry e controles travados) e sucesso", async () => {
    let retryCount = 0;

    // 1. Carregando catálogo OPT
    mockOptCatalogState = {
      catalog: EMPTY_OPT_CATALOG,
      defaultCatalog: EMPTY_OPT_CATALOG,
      setCatalog: () => {},
      resetToDefault: async () => EMPTY_OPT_CATALOG,
      retry: () => {
        retryCount += 1;
      },
      isLoadingSnapshot: true,
      isSnapshotSettled: false,
      snapshotLoadError: null,
      snapshotErrorCode: null,
      snapshotFallbackNotice: null,
    };

    const { rerender } = render(<FinancesWizard />);
    const loansSwitchLoading = screen.getByRole("switch", {
      name: /Empréstimos \(altera Passo 04\)/i,
    });
    assert.equal((loansSwitchLoading as HTMLButtonElement).disabled, true);
    assert.ok(
      screen.getByRole("button", { name: /Aguardando Catálogo OPT/i }),
    );
    assert.equal(screen.queryByText(/Auto-save ativo/i), null);
    assert.equal(screen.queryByText(/Economia equilibrada/i), null);

    // 2. Erro no catálogo OPT com retentativa
    mockOptCatalogState = {
      ...mockOptCatalogState,
      isLoadingSnapshot: false,
      isSnapshotSettled: true,
      snapshotLoadError: "Erro 503 no servidor",
    };
    rerender(<FinancesWizard />);
    assert.ok(
      screen.getByRole("button", { name: /Catálogo OPT Indisponível/i }),
    );
    assert.equal(screen.queryByText(/Economia & Premiações Validadas/i), null);
    const retryBtn = screen.getByRole("button", {
      name: /Tentar novamente/i,
    });
    fireEvent.click(retryBtn);
    assert.equal(retryCount, 1);

    // 3. Sucesso com catálogo pronto (4 clubes)
    const readyCatalog: OptionFileCatalogResponse = {
      snapshot: {
        id: "550e8400-e29b-41d4-a716-446655440099",
        name: "PES 6 Default",
        fileName: "KONAMI-WIN32PES6OPT",
        platform: "pc_raw",
        sha256: "d".repeat(64),
        isOfficialTemplate: true,
        isDefaultTemplate: true,
        clubsCount: 4,
        playersCount: 4,
        warnings: [],
        createdAt: "2026-12-28T00:00:00.000Z",
      },
      clubs: CLUBS.map((club, idx) => ({
        id: club.id,
        optClubIndex: idx,
        name: club.name,
        abbreviation: club.abbreviation,
        primaryColorHex: "#ffffff",
        secondaryColorHex: "#000000",
      })),
      players: [
        {
          id: "p-1",
          optPlayerId: 1,
          name: "Goleiro 1",
          position: "GK",
          playablePositions: ["GK"],
          overall: 80,
          age: 25,
          nationality: "Brazil",
          originalClubName: "Real Madrid",
          originalClub: "Real Madrid",
          originalClubIndex: 0,
          attributes8: {
            condition: 6,
            consistency: 6,
            weakFootFrequency: 5,
            weakFootAccuracy: 5,
          },
        },
      ],
    };

    mockOptCatalogState = {
      ...mockOptCatalogState,
      catalog: readyCatalog,
      defaultCatalog: readyCatalog,
      snapshotLoadError: null,
    };
    rerender(<FinancesWizard />);

    await waitFor(() => {
      const proceedBtn = screen.getByRole("button", {
        name: /Avançar para Operação/i,
      }) as HTMLButtonElement;
      assert.equal(proceedBtn.disabled, false);
      assert.ok(screen.getByText(/Passo 03 validado • Auto-save ativo/i));
    });
  });
});
