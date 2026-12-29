import assert from "node:assert/strict";
import { after, afterEach, before, describe, it, mock } from "node:test";
import type { ReactNode } from "react";
import { installTestDom } from "../../../../../../scripts/test-dom";
import {
  writeStep2CompetitionsStorage,
  writeStep3FinancesStorage,
} from "../../_shared/wizard-storage-schemas";
import {
  INITIAL_CUPS,
  INITIAL_LEAGUES,
} from "../../competitions/_components/types";
import {
  createEmptyActiveIndividualPrizes,
  createInitialOperationsConfig,
  type OperationCompetitionContext,
  type OperationFinancesContext,
} from "./operations-types";
import { validateOperationsConfig } from "./operations-validation";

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

let installedDom: ReturnType<typeof installTestDom> | null = null;
let act: typeof import("@testing-library/react").act;
let cleanup: typeof import("@testing-library/react").cleanup;
let render: typeof import("@testing-library/react").render;
let fireEvent: typeof import("@testing-library/react").fireEvent;
let screen: typeof import("@testing-library/react").screen;
let waitFor: typeof import("@testing-library/react").waitFor;

let MatchRegistrationSection: typeof import("./match-registration-section").MatchRegistrationSection;
let DeadlinesWoSection: typeof import("./deadlines-wo-section").DeadlinesWoSection;
let DisciplineSection: typeof import("./discipline-section").DisciplineSection;
let TrainingSection: typeof import("./training-section").TrainingSection;
let ProposalsListingSection: typeof import("./proposals-listing-section").ProposalsListingSection;
let TransferWindowsSection: typeof import("./transfer-windows-section").TransferWindowsSection;
let LoansSection: typeof import("./loans-section").LoansSection;
let OperationsSummarySidebar: typeof import("./operations-summary-sidebar").OperationsSummarySidebar;
let OperationsContextBar: typeof import("./operations-context-bar").OperationsContextBar;
let OperationsWizard: typeof import("./operations-wizard").OperationsWizard;
let scrollToOperationSection: typeof import("./use-operations-wizard").scrollToOperationSection;

const SAMPLE_COMPETITIONS: OperationCompetitionContext[] = [
  {
    id: "league-serie-a",
    name: "Série A Elite",
    kind: "league",
    color: "#9cff93",
    hasKnockout: false,
    startTrigger: "manual",
    startDateTime: "",
    startReferenceCompetitionId: "none",
    startReferenceCompetitionIds: [],
    startAfterRound: 1,
    roundDateModel: "recurrent",
    roundDurationDays: 7,
    roundOpeningWeekdays: ["mon", "thu"],
    autoOpenNextRound: false,
    roundsCount: 38,
    hasYellowCardTiebreaker: true,
    hasRedCardTiebreaker: true,
  },
  {
    id: "cup-ko",
    name: "Supercopa Direta",
    kind: "cup",
    color: "#00e3fd",
    hasKnockout: true,
    startTrigger: "manual",
    startDateTime: "",
    startReferenceCompetitionId: "none",
    startReferenceCompetitionIds: [],
    startAfterRound: 1,
    roundDateModel: "fixed",
    roundDurationDays: 3,
    roundOpeningWeekdays: ["wed"],
    autoOpenNextRound: false,
    roundsCount: null,
    hasYellowCardTiebreaker: false,
    hasRedCardTiebreaker: false,
  },
];

const SAMPLE_FINANCES: OperationFinancesContext = {
  currencySymbol: "€",
  ovrReferenceValueEnabled: false,
  activeIndividualPrizes: createEmptyActiveIndividualPrizes(),
};

before(async () => {
  installedDom = installTestDom(
    "https://thelegacy.local/app/federations/new/market",
  );
  const rtl = await import("@testing-library/react");
  act = rtl.act;
  cleanup = rtl.cleanup;
  render = rtl.render;
  fireEvent = rtl.fireEvent;
  screen = rtl.screen;
  waitFor = rtl.waitFor;

  MatchRegistrationSection = (await import("./match-registration-section"))
    .MatchRegistrationSection;
  DeadlinesWoSection = (await import("./deadlines-wo-section"))
    .DeadlinesWoSection;
  DisciplineSection = (await import("./discipline-section")).DisciplineSection;
  TrainingSection = (await import("./training-section")).TrainingSection;
  ProposalsListingSection = (await import("./proposals-listing-section"))
    .ProposalsListingSection;
  TransferWindowsSection = (await import("./transfer-windows-section"))
    .TransferWindowsSection;
  LoansSection = (await import("./loans-section")).LoansSection;
  OperationsSummarySidebar = (await import("./operations-summary-sidebar"))
    .OperationsSummarySidebar;
  OperationsContextBar = (await import("./operations-context-bar"))
    .OperationsContextBar;
  OperationsWizard = (await import("./operations-wizard")).OperationsWizard;
  scrollToOperationSection = (await import("./use-operations-wizard"))
    .scrollToOperationSection;
});

afterEach(() => {
  cleanup();
  window.sessionStorage.clear();
});

after(async () => {
  await installedDom?.teardown();
});

describe("Passo 04 UI (A07, A09, A10 — acessibilidade, regras e estados)", () => {
  it("MAT-RPT-01 / MAT-AUT-01 (A09-01/03/04/05): remove auto_immediate, exibe comissário (nunca moderador), libera auto-confirmação em 'winner' + auto_timed e oculta sob 'manual'", () => {
    const base = createInitialOperationsConfig({
      id: "league-serie-a",
      roundsCount: 38,
    });

    const winnerAuto = {
      ...base,
      registerMode: "winner" as const,
      approvalMode: "auto_timed" as const,
    };
    const validationAuto = validateOperationsConfig({
      config: winnerAuto,
      competitions: SAMPLE_COMPETITIONS,
      finances: SAMPLE_FINANCES,
    });

    const { rerender } = render(
      <MatchRegistrationSection
        config={winnerAuto}
        validation={validationAuto}
        autoExpireAdjustedNote={null}
        onUpdateConfig={() => {}}
        onApplyQuickFix={() => {}}
        onDismissAutoExpireNote={() => {}}
      />,
    );

    assert.equal(screen.queryByText(/Automática imediata/i), null);
    assert.equal(screen.queryByText(/moderador/i), null);
    assert.ok(screen.getByText(/Admins e comissários/i));
    assert.ok(screen.getByText(/IA Auxiliar Nativa/i));
    assert.ok(
      screen.getByRole("switch", {
        name: /Homologar na hora quando ambos os lados concordarem/i,
      }),
    );
    assert.ok(
      screen.getByRole("switch", {
        name: /Estatísticas Técnicas da Partida/i,
      }),
    );

    // Em aprovação manual, o toggle de auto-confirmação desaparece
    const manualConfig = {
      ...base,
      registerMode: "any" as const,
      approvalMode: "manual" as const,
      autoConfirmMatchingScore: false,
    };
    rerender(
      <MatchRegistrationSection
        config={manualConfig}
        validation={validateOperationsConfig({
          config: manualConfig,
          competitions: SAMPLE_COMPETITIONS,
          finances: SAMPLE_FINANCES,
        })}
        autoExpireAdjustedNote={null}
        onUpdateConfig={() => {}}
        onApplyQuickFix={() => {}}
        onDismissAutoExpireNote={() => {}}
      />,
    );

    assert.equal(
      screen.queryByRole("switch", {
        name: /Homologar na hora quando ambos os lados concordarem/i,
      }),
      null,
    );
  });

  it("MAT-WO-01 / A07-08 / A07-09: bloqueia auto_wo e mark_not_played em registerMode='admin' e pausa expiração quando 100% das competições são 'none'", () => {
    const base = createInitialOperationsConfig({
      id: "league-serie-a",
      roundsCount: 38,
    });

    const adminConfig = {
      ...base,
      registerMode: "admin" as const,
      autoConfirmMatchingScore: false,
    };
    const { rerender } = render(
      <DeadlinesWoSection
        config={adminConfig}
        competitions={SAMPLE_COMPETITIONS}
        finances={SAMPLE_FINANCES}
        validation={validateOperationsConfig({
          config: adminConfig,
          competitions: SAMPLE_COMPETITIONS,
          finances: SAMPLE_FINANCES,
        })}
        autoExpireAdjustedNote={null}
        onUpdateConfig={() => {}}
        onDismissAutoExpireNote={() => {}}
      />,
    );

    const autoWoRadio = screen.getByRole("radio", {
      name: /W\.O\. duplo automático/i,
    });
    const notPlayedRadio = screen.getByRole("radio", {
      name: /Não realizada/i,
    });
    assert.equal(autoWoRadio.getAttribute("aria-disabled"), "true");
    assert.equal(notPlayedRadio.getAttribute("aria-disabled"), "true");

    // Todas as competições "none" -> pausa controles de expiração e mantém W.O. manual
    const allNoneComps: OperationCompetitionContext[] = [
      { ...SAMPLE_COMPETITIONS[0]!, roundDateModel: "none" },
    ];
    rerender(
      <DeadlinesWoSection
        config={base}
        competitions={allNoneComps}
        finances={SAMPLE_FINANCES}
        validation={validateOperationsConfig({
          config: base,
          competitions: allNoneComps,
          finances: SAMPLE_FINANCES,
        })}
        autoExpireAdjustedNote={null}
        onUpdateConfig={() => {}}
        onDismissAutoExpireNote={() => {}}
      />,
    );

    assert.ok(screen.getByText(/Expiração Automática e Aviso Prévio Inativos/i));
    assert.equal(screen.queryByRole("radio", { name: /W\.O\. duplo automático/i }), null);
    assert.ok(screen.getByText(/Placar Padrão de W\.O\./i));
  });

  it("MAT-DIS-01 (A09-06/07/14): oculta cardCountScope sem suspensões, exibe banner inline de conflito e bloqueia each_knockout_phase sob federation_wide", () => {
    const base = createInitialOperationsConfig({
      id: "league-serie-a",
      roundsCount: 38,
    });

    // Sem suspensões -> oculta seletor Contagem de Cartões
    const noSusp = {
      ...base,
      yellowCardSuspensionEnabled: false,
      redCardSuspensionEnabled: false,
    };
    const { rerender } = render(
      <DisciplineSection
        config={noSusp}
        validation={validateOperationsConfig({
          config: noSusp,
          competitions: SAMPLE_COMPETITIONS,
          finances: SAMPLE_FINANCES,
        })}
        autoPromotedDetailNote={null}
        canUndoAutoPromotedDetail={false}
        onUpdateConfig={() => {}}
        onToggleYellowSuspension={() => {}}
        onToggleRedSuspension={() => {}}
        onApplyQuickFix={() => {}}
        onUndoAutoPromotedDetail={() => {}}
        onDismissAutoDetailNote={() => {}}
      />,
    );
    assert.equal(screen.queryByRole("radio", { name: /Única na federação/i }), null);

    // Conflito com Seção 1 + federation_wide -> mostra alert inline na Seção 3 e trava each_knockout_phase
    const conflictConfig = {
      ...base,
      resultDetailLevel: "score_only" as const,
      playerRatingsMode: "off" as const,
      cardCountScope: "federation_wide" as const,
      yellowCardSuspensionEnabled: true,
    };
    rerender(
      <DisciplineSection
        config={conflictConfig}
        validation={validateOperationsConfig({
          config: conflictConfig,
          competitions: SAMPLE_COMPETITIONS,
          finances: SAMPLE_FINANCES,
        })}
        autoPromotedDetailNote={null}
        canUndoAutoPromotedDetail={false}
        onUpdateConfig={() => {}}
        onToggleYellowSuspension={() => {}}
        onToggleRedSuspension={() => {}}
        onApplyQuickFix={() => {}}
        onUndoAutoPromotedDetail={() => {}}
        onDismissAutoDetailNote={() => {}}
      />,
    );

    assert.ok(screen.getByRole("alert"));
    assert.ok(screen.getByText(/Súmula Atual Não Coleta Cartões/i));
    const koResetRadio = screen.getByRole("radio", {
      name: /A cada fase de mata-mata/i,
    });
    assert.equal(koResetRadio.getAttribute("aria-disabled"), "true");

    // WCAG 2.1.1: quando a opção selecionada (each_knockout_phase) está desabilitada sob federation_wide,
    // "Nunca" recebe tabIndex="0" evitando armadilha de teclado
    const staleKnockoutReset = {
      ...base,
      cardCountScope: "federation_wide" as const,
      yellowCardSuspensionEnabled: true,
      yellowCardResetMode: "each_knockout_phase" as const,
    };
    rerender(
      <DisciplineSection
        config={staleKnockoutReset}
        validation={validateOperationsConfig({
          config: staleKnockoutReset,
          competitions: SAMPLE_COMPETITIONS,
          finances: SAMPLE_FINANCES,
        })}
        autoPromotedDetailNote={null}
        canUndoAutoPromotedDetail={false}
        onUpdateConfig={() => {}}
        onToggleYellowSuspension={() => {}}
        onToggleRedSuspension={() => {}}
        onApplyQuickFix={() => {}}
        onUndoAutoPromotedDetail={() => {}}
        onDismissAutoDetailNote={() => {}}
      />,
    );
    const neverResetRadio = screen.getByRole("radio", { name: /^Nunca/i });
    assert.equal(neverResetRadio.getAttribute("tabindex"), "0");
  });

  it("TRN-EVO-01 / FIN-VAL-01 / MKT-TRF-02 / MKT-LOA-01 (A10): renderiza 3 categorias de treino + 1..6 estações + cap 85..99, trava % OVR sem tabela e trava empréstimos sem propostas diretas", () => {
    const base = createInitialOperationsConfig({
      id: "league-serie-a",
      roundsCount: 38,
    });
    const validation = validateOperationsConfig({
      config: base,
      competitions: SAMPLE_COMPETITIONS,
      finances: SAMPLE_FINANCES,
    });

    render(
      <div>
        <TrainingSection config={base} onUpdateConfig={() => {}} />
        <ProposalsListingSection
          config={base}
          finances={SAMPLE_FINANCES}
          validation={validation}
          onUpdateConfig={() => {}}
          onApplyQuickFix={() => {}}
        />
        <TransferWindowsSection
          config={{ ...base, transferWindows: [] }}
          timezone="America/Sao_Paulo"
          competitions={SAMPLE_COMPETITIONS}
          validation={validateOperationsConfig({
            config: { ...base, transferWindows: [] },
            competitions: SAMPLE_COMPETITIONS,
            finances: SAMPLE_FINANCES,
          })}
          onUpdateConfig={() => {}}
          onAddWindow={() => {}}
          onUpdateWindow={() => {}}
          onRemoveWindow={() => {}}
        />
        <LoansSection
          config={{ ...base, directProposalsEnabled: false, loansEnabled: false }}
          validation={validateOperationsConfig({
            config: { ...base, directProposalsEnabled: false, loansEnabled: false },
            competitions: SAMPLE_COMPETITIONS,
            finances: SAMPLE_FINANCES,
          })}
          onUpdateConfig={() => {}}
          onApplyQuickFix={() => {}}
        />
      </div>,
    );

    // Treinos: sem calendar_week, com Novas Posições, estações 1..6 e maxAttributeCap 85..99
    assert.equal(screen.queryByText(/Semana de calendário/i), null);
    assert.ok(
      screen.getByRole("switch", { name: /Novas Posições Jogáveis/i }),
    );
    assert.ok(
      screen.getByRole("spinbutton", {
        name: /Estações Simultâneas por Clube \(1–6\)/i,
      }),
    );
    assert.ok(
      screen.getByRole("spinbutton", {
        name: /Teto Máximo de Evolução \(85–99\)/i,
      }),
    );

    // Propostas: sem "moderador", % OVR desabilitado quando tabela OVR está desligada no Passo 03
    assert.equal(screen.queryByText(/moderador/i), null);
    const ovrPriceRadio = screen.getByRole("radio", {
      name: /% do valor de referência \(OVR\)/i,
    });
    assert.equal(ovrPriceRadio.getAttribute("aria-disabled"), "true");

    // Janelas: sem "A Janela Vale Para" nem toggle "Janela de Emergência"; 0 janelas é status (não alert erro)
    assert.equal(screen.queryByText(/A Janela Vale Para/i), null);
    assert.equal(
      screen.queryByRole("switch", { name: /Janela de Emergência/i }),
      null,
    );
    assert.ok(screen.getByText(/Janela de Emergência Nativa/i));

    // Empréstimos: switch desabilitado quando Propostas Diretas = false
    const loansSwitch = screen.getByRole("switch", {
      name: /^Empréstimos entre Clubes/i,
    }) as HTMLButtonElement;
    assert.equal(loansSwitch.id, "step4-loans-enabled-toggle");
    assert.equal(loansSwitch.disabled, true);
  });

  it("A07-09 / A07-10 / A09-14 / A10-14: OperationsContextBar distingue manual vs sem datas, Sidebar exibe 'Apenas registro (sem suspensões)' e scrollToOperationSection foca alvos granulares", async () => {
    const base = createInitialOperationsConfig({
      id: "league-serie-a",
      roundsCount: 38,
    });
    const manualOnly: OperationCompetitionContext[] = [
      { ...SAMPLE_COMPETITIONS[0]!, roundDateModel: "manual" },
    ];
    const noSuspConfig = {
      ...base,
      yellowCardSuspensionEnabled: false,
      redCardSuspensionEnabled: false,
      woFineEnabled: true,
      woFineAmount: 1_500_000,
    };
    const noSuspValidation = validateOperationsConfig({
      config: noSuspConfig,
      competitions: manualOnly,
      finances: SAMPLE_FINANCES,
    });

    render(
      <div>
        <OperationsContextBar
          timezone="America/Sao_Paulo"
          competitions={manualOnly}
          finances={SAMPLE_FINANCES}
          validation={noSuspValidation}
        />
        <OperationsSummarySidebar
          config={noSuspConfig}
          finances={SAMPLE_FINANCES}
          validation={noSuspValidation}
          draftSaved={false}
          submitError="Corrija as pendências antes de avançar."
          onJumpToSection={() => {}}
          onApplyQuickFix={() => {}}
          onSave={() => {}}
        />
      </div>,
    );

    assert.ok(screen.getByText(/Calendário manual \(por rodada\)/i));
    assert.ok(screen.getByText("America/Sao_Paulo"));
    assert.ok(screen.getByText(/Apenas registro \(sem suspensões\)/i));
    assert.ok(screen.getByText(/Tol\. \+6h/i));
    assert.ok(screen.getByText(/Cap 99/i));
    // Erro de envio na sidebar anunciado com role="alert" (estados-de-interface)
    assert.equal(
      screen.getByRole("alert").textContent,
      "Corrija as pendências antes de avançar.",
    );

    cleanup();

    // WCAG 2.1.1 em MatchRegistrationSection (Maior Nota Média trava playerRatingsMode != required)
    const financesWithAvgRating: OperationFinancesContext = {
      ...SAMPLE_FINANCES,
      activeIndividualPrizes: {
        ...createEmptyActiveIndividualPrizes(),
        highestAvgRating: [
          { competitionId: "league-serie-a", competitionName: "Série A Elite" },
        ],
      },
    };
    const staleOptionalRatings = {
      ...base,
      resultDetailLevel: "full_with_cards" as const,
      playerRatingsMode: "optional" as const,
    };
    render(
      <MatchRegistrationSection
        config={staleOptionalRatings}
        validation={validateOperationsConfig({
          config: staleOptionalRatings,
          competitions: SAMPLE_COMPETITIONS,
          finances: financesWithAvgRating,
        })}
        autoExpireAdjustedNote={null}
        onUpdateConfig={() => {}}
        onApplyQuickFix={() => {}}
        onDismissAutoExpireNote={() => {}}
      />,
    );
    const requiredRatingsRadio = screen.getByRole("radio", {
      name: /^Obrigatório/i,
    });
    assert.equal(requiredRatingsRadio.getAttribute("tabindex"), "0");

    cleanup();

    // TransferWindowsSection expõe aria-invalid="true" no NumberStepper e scrollToOperationSection prioriza [aria-invalid="true"]
    const invalidRoundWindowConfig = {
      ...base,
      windowRegime: "fixed_windows" as const,
      transferWindows: [
        {
          id: "w-bad-round",
          name: "Janela Rodada Inválida",
          openType: "competition_round" as const,
          openDateTime: "",
          openCompetitionId: "league-serie-a",
          openRound: 20,
          closeType: "competition_round" as const,
          closeDateTime: "",
          closeCompetitionId: "league-serie-a",
          closeRound: 10,
        },
      ],
    };
    render(
      <TransferWindowsSection
        config={invalidRoundWindowConfig}
        timezone="America/Sao_Paulo"
        competitions={SAMPLE_COMPETITIONS}
        validation={validateOperationsConfig({
          config: invalidRoundWindowConfig,
          competitions: SAMPLE_COMPETITIONS,
          finances: SAMPLE_FINANCES,
        })}
        onUpdateConfig={() => {}}
        onAddWindow={() => {}}
        onUpdateWindow={() => {}}
        onRemoveWindow={() => {}}
      />,
    );
    const closeRoundInput = screen.getByRole("spinbutton", {
      name: /Rodada de fechamento — Janela Rodada Inválida/i,
    });
    assert.equal(closeRoundInput.getAttribute("aria-invalid"), "true");
    act(() => {
      scrollToOperationSection("step4-transfer-windows");
    });
    assert.equal(document.activeElement?.getAttribute("aria-invalid"), "true");

    cleanup();

    // Renderiza OperationsWizard completo e valida foco granular em alvos dedicados (A07-14, A09-14)
    writeStep2CompetitionsStorage({
      timezone: "America/Sao_Paulo",
      leagues: INITIAL_LEAGUES,
      cups: INITIAL_CUPS,
    });
    writeStep3FinancesStorage({ currencySymbol: "€" });

    render(<OperationsWizard />);

    await waitFor(() => {
      assert.ok(document.getElementById("step4-auto-approval-hours-block"));
    });

    act(() => {
      scrollToOperationSection("step4-auto-approval-hours-block");
    });
    assert.equal(document.activeElement?.id, "step4-auto-approval-hours");

    act(() => {
      scrollToOperationSection("step4-wo-score");
    });
    assert.equal(document.activeElement?.id, "step4-wo-default-goals");

    act(() => {
      scrollToOperationSection("step4-yellow-threshold-block");
    });
    assert.equal(document.activeElement?.id, "step4-yellow-threshold");

    act(() => {
      scrollToOperationSection("step4-red-matches-block");
    });
    assert.equal(document.activeElement?.id, "step4-red-suspension-matches");

    // Trocar registro para "Só o admin" dispara auto-ajuste sem erros
    const adminRadio = screen.getByRole("radio", { name: /Só o admin/i });
    fireEvent.click(adminRadio);
    await waitFor(() => {
      assert.ok(
        screen.getByText(/Homologação Direta por Dono e Administradores/i),
      );
    });
  });
});
