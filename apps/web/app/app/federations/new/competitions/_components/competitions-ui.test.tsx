import assert from "node:assert/strict";
import { after, afterEach, before, describe, it, mock } from "node:test";
import type { ReactNode } from "react";
import { installTestDom } from "../../../../../../scripts/test-dom";
import type {
  OptCatalogClubDto,
  OptionFileCatalogResponse,
} from "../../../../../../lib/option-file.api";
import { writeStep2CompetitionsStorage } from "../../_shared/wizard-storage-schemas";
import {
  buildCompetitionReferences,
  evaluateCupMissingOrigins,
} from "./competition-validation";
import {
  INITIAL_TIEBREAKERS,
  createDefaultCup,
  createDefaultLeague,
  createInitialCompetitionsForClubs,
} from "./types";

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
let cleanup: typeof import("@testing-library/react").cleanup;
let render: typeof import("@testing-library/react").render;
let fireEvent: typeof import("@testing-library/react").fireEvent;
let screen: typeof import("@testing-library/react").screen;
let waitFor: typeof import("@testing-library/react").waitFor;

let PointsScoringFields: typeof import("./shared/points-scoring-fields").PointsScoringFields;
let TiebreakersSortableSection: typeof import("./tabs/tiebreakers-sortable-section").TiebreakersSortableSection;
let LeagueZonesTab: typeof import("./tabs/league-zones-tab").LeagueZonesTab;
let CompetitionScheduleTab: typeof import("./tabs/competition-schedule-tab").CompetitionScheduleTab;
let DivisionsDistributionSection: typeof import("./divisions-distribution-section").DivisionsDistributionSection;
let CupQualificationTab: typeof import("./tabs/cup-qualification-tab").CupQualificationTab;
let CupAccordionItem: typeof import("./cup-accordion-item").CupAccordionItem;
let CompetitionsWizard: typeof import("./competitions-wizard").CompetitionsWizard;
let CompetitionsSummarySidebar: typeof import("./competitions-summary-sidebar").CompetitionsSummarySidebar;
let validateCompetitions: typeof import("./competition-validation").validateCompetitions;
let getCompetitionErrorCount: typeof import("./competition-validation").getCompetitionErrorCount;
let getCompetitionTabErrorCounts: typeof import("./competition-validation").getCompetitionTabErrorCounts;
let Accordion: typeof import("@repo/ui/components/ui/accordion").Accordion;

function buildCatalogForUi(clubsCount: number): OptionFileCatalogResponse {
  return {
    snapshot: {
      id: "550e8400-e29b-41d4-a716-446655440077",
      name: "PES 6 Base",
      fileName: "KONAMI-WIN32PES6OPT",
      platform: "pc_raw",
      sha256: "b".repeat(64),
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
  fireEvent = rtl.fireEvent;
  screen = rtl.screen;
  waitFor = rtl.waitFor;

  PointsScoringFields = (await import("./shared/points-scoring-fields"))
    .PointsScoringFields;
  TiebreakersSortableSection = (
    await import("./tabs/tiebreakers-sortable-section")
  ).TiebreakersSortableSection;
  LeagueZonesTab = (await import("./tabs/league-zones-tab")).LeagueZonesTab;
  CompetitionScheduleTab = (await import("./tabs/competition-schedule-tab"))
    .CompetitionScheduleTab;
  DivisionsDistributionSection = (
    await import("./divisions-distribution-section")
  ).DivisionsDistributionSection;
  CupQualificationTab = (await import("./tabs/cup-qualification-tab"))
    .CupQualificationTab;
  CupAccordionItem = (await import("./cup-accordion-item")).CupAccordionItem;
  CompetitionsWizard = (await import("./competitions-wizard"))
    .CompetitionsWizard;
  CompetitionsSummarySidebar = (await import("./competitions-summary-sidebar"))
    .CompetitionsSummarySidebar;
  const validationMod = await import("./competition-validation");
  validateCompetitions = validationMod.validateCompetitions;
  getCompetitionErrorCount = validationMod.getCompetitionErrorCount;
  getCompetitionTabErrorCounts = validationMod.getCompetitionTabErrorCounts;
  Accordion = (await import("@repo/ui/components/ui/accordion")).Accordion;
});

afterEach(() => {
  cleanup();
  window.sessionStorage.clear();
});

after(async () => {
  await installedDom?.teardown();
});

describe("Componentes UI do Passo 02 (A05, A06, A07, T04-08)", () => {
  it("CMP-PTS-01 (A05-08): PointsScoringFields exibe role='alert' quando Vitória <= Empate ou Vitória < 1", () => {
    render(
      <PointsScoringFields
        idPrefix="l1"
        pointsWin={1}
        pointsDraw={3}
        pointsLoss={0}
        onChange={() => {}}
      />,
    );

    const alert = screen.getByRole("alert");
    assert.match(alert.textContent ?? "", /Vitória > Empate ≥ Derrota/);
  });

  it("CMP-PTS-01 (T04-08): TiebreakersSortableSection permite desativar cartões, trava o último esportivo e mantém Sorteio fixo por último", () => {
    let lastUpdated = INITIAL_TIEBREAKERS.map((item) => ({ ...item }));
    const { rerender } = render(
      <TiebreakersSortableSection
        tiebreakers={lastUpdated}
        onChange={(next) => {
          lastUpdated = next;
        }}
      />,
    );

    // Verifica badge de último recurso fixo em Sorteio
    assert.ok(screen.getByText(/Último recurso fixo/i));
    assert.ok(screen.getByLabelText(/Critério fixo final: Sorteio/i));

    // Desativa Cartões Amarelos
    const yellowSwitch = screen.getByRole("switch", {
      name: /Desativar critério Menor nº de Cartões Amarelos/i,
    });
    fireEvent.click(yellowSwitch);
    assert.equal(
      lastUpdated.find((t) => t.id === "yellow_cards")?.enabled,
      false,
    );
    assert.equal(lastUpdated[lastUpdated.length - 1]?.id, "draw");

    // Quando sobra apenas 1 critério esportivo ativo, o switch fica disabled
    const onlyWinsActive = INITIAL_TIEBREAKERS.map((item) => ({
      ...item,
      enabled: item.id === "wins" || item.id === "draw",
    }));
    rerender(
      <TiebreakersSortableSection
        tiebreakers={onlyWinsActive}
        onChange={() => {}}
      />,
    );
    const winsSwitch = screen.getByRole("switch", {
      name: /Maior nº de Vitórias.*permanecer ativo/i,
    });
    assert.equal(winsSwitch.hasAttribute("disabled"), true);
  });

  it("CMP-ZON-01 (A05-01/07): LeagueZonesTab omite integralmente playoffs e exibe 'Divisão de Elite' + 'Base da Pirâmide' em liga única", () => {
    const singleLeague = createDefaultLeague(1, {
      id: "l-only",
      name: "Liga Única",
      acronym: "LGU",
      clubIds: ["c1", "c2", "c3", "c4"],
    });

    render(
      <LeagueZonesTab
        league={singleLeague}
        allLeagues={[singleLeague]}
        allCups={[]}
        onUpdate={() => {}}
        onSelectCompetition={() => {}}
      />,
    );

    assert.ok(screen.getByText(/Divisão de Elite/i));
    assert.ok(screen.getByText(/Base da Pirâmide/i));
    assert.equal(screen.queryByText(/Playoff de Acesso/i), null);
    assert.equal(screen.queryByText(/Playoff de Permanência/i), null);
  });

  it("CMP-DIV-01 (A05-03): DivisionsDistributionSection oculta-se em 1 divisão e permite filtrar e sortear em 2+ divisões", () => {
    const clubs24 = Array.from({ length: 24 }, (_, idx) => `club-${idx + 1}`);
    const { leagues } = createInitialCompetitionsForClubs(clubs24);
    const catalogClubs: OptCatalogClubDto[] = clubs24.map((id, idx) => ({
      id,
      optClubIndex: idx,
      name: idx === 0 ? "Real Madrid" : `Clube ${idx + 1}`,
      abbreviation: idx === 0 ? "RMA" : `C${idx + 1}`,
      primaryColorHex: "#ffffff",
      secondaryColorHex: "#000000",
    }));

    let shuffled = false;
    render(
      <DivisionsDistributionSection
        leagues={leagues}
        catalogClubs={catalogClubs}
        onMoveClub={() => {}}
        onShuffleClubs={() => {
          shuffled = true;
        }}
      />,
    );

    assert.ok(screen.getByText(/Distribuição de Clubes por Divisão/i));
    const shuffleBtn = screen.getByRole("button", {
      name: /Sortear clubes entre divisões/i,
    });
    fireEvent.click(shuffleBtn);
    assert.equal(shuffled, true);

    const searchInput = screen.getByRole("searchbox", {
      name: /Filtrar clube na distribuição por divisão/i,
    });
    fireEvent.change(searchInput, { target: { value: "Real Madrid" } });
    assert.ok(screen.getByText("Real Madrid"));
  });

  it("CMP-QLF-02 (A06-01): CupQualificationTab exibe bloco condicional SKIP/MANUAL/RANDOM quando origem não encerrou na T1", () => {
    const clubs = Array.from({ length: 8 }, (_, idx) => `club-${idx + 1}`);
    const league = createDefaultLeague(1, {
      id: "l1",
      name: "Série A",
      clubIds: clubs,
    });
    const cup = createDefaultCup({
      id: "c1",
      name: "Copa Nacional",
      acronym: "CPN",
      totalSlots: 4,
      startTrigger: "after_round",
      startReferenceCompetitionId: "l1",
      startAfterRound: 2,
      qualificationRules: [
        {
          id: "q1",
          sourceType: "league_positions",
          sourceCompetitionId: "l1",
          positionFrom: 1,
          slotsCount: 4,
          entryStage: "initial",
        },
      ],
    });

    let updatedContingency: string | null | undefined;
    render(
      <CupQualificationTab
        cup={cup}
        allLeagues={[league]}
        allCups={[cup]}
        totalFederationClubs={8}
        onUpdateCup={(patch) => {
          updatedContingency = patch.missingOriginContingency;
        }}
        onAddRule={() => {}}
        onUpdateRule={() => {}}
        onChangeRuleSourceType={() => {}}
        onRemoveRule={() => {}}
      />,
    );

    assert.ok(screen.getByText(/Edição Sem Resultado Prévio/i));
    const skipCard = screen.getByRole("radio", {
      name: /Pular Edição/i,
    });
    fireEvent.click(skipCard);
    assert.equal(updatedContingency, "SKIP");
  });

  it("CMP-CAL-02 / PLT-TIM-01 (A07-03/04/14): CompetitionScheduleTab exibe fuso, multi-dia recorrente, oculta autoOpen em manual/none e usa singular '1 dia'", () => {
    const clubs = Array.from({ length: 8 }, (_, idx) => `club-${idx + 1}`);
    const league = createDefaultLeague(1, {
      id: "l1",
      name: "Série A",
      clubIds: clubs,
    });
    const cup = createDefaultCup({
      id: "c1",
      name: "Copa Nacional",
      acronym: "CPN",
      totalSlots: 8,
      startTrigger: "after_competition",
      startReferenceCompetitionIds: [],
      qualificationRules: [
        {
          id: "q1",
          sourceType: "league_all",
          sourceCompetitionId: "l1",
          positionFrom: 1,
          slotsCount: 8,
          entryStage: "initial",
        },
      ],
    });
    cup.roundDateModel = "fixed";
    cup.roundDurationDays = 1;

    const refs = buildCompetitionReferences([league], [cup]).filter(
      (r) => r.id !== cup.id,
    );

    let lastPatch: Record<string, unknown> = {};
    const { rerender } = render(
      <CompetitionScheduleTab
        competitionId={cup.id}
        settings={cup}
        timezone="America/Sao_Paulo"
        estimatedCycles={5}
        otherCompetitions={refs}
        cupQualificationOriginIds={["l1"]}
        accent="secondary"
        unitLabel="fase"
        onUpdate={(patch) => {
          lastPatch = patch;
        }}
      />,
    );

    // Exibe fuso e atalho "Aguardar todas as origens"
    assert.ok(screen.getByText("America/Sao_Paulo"));
    const waitOriginsBtn = screen.getByRole("button", {
      name: /Aguardar todas as origens de classificação/i,
    });
    fireEvent.click(waitOriginsBtn);
    assert.deepEqual(lastPatch.startReferenceCompetitionIds, ["l1"]);

    // Pluralização singular "dia" (não "1 dias") e toggle autoOpen visível em fixed
    assert.ok(screen.getByText("dia"));
    assert.ok(screen.getByText(/Liberar Próxima Fase Antecipadamente/i));

    // Em "manual", toggle autoOpenNextRound fica oculto
    rerender(
      <CompetitionScheduleTab
        competitionId={cup.id}
        settings={{ ...cup, roundDateModel: "manual", autoOpenNextRound: false }}
        timezone="America/Sao_Paulo"
        estimatedCycles={5}
        otherCompetitions={refs}
        accent="secondary"
        unitLabel="fase"
        onUpdate={() => {}}
      />,
    );
    assert.equal(
      screen.queryByText(/Liberar Próxima Fase Antecipadamente/i),
      null,
    );
  });

  it("Estados de interface (A05/A06): CompetitionsWizard e CompetitionsSummarySidebar cobrem pronto, vazio de copas, carregando e erro de catálogo", async () => {
    const catalog16 = buildCatalogForUi(16);
    const { leagues, cups } = createInitialCompetitionsForClubs(
      catalog16.clubs.map((c) => c.id),
    );
    const validSummary = validateCompetitions(leagues, cups, {
      step1ClubIds: catalog16.clubs.map((c) => c.id),
    });

    // 1. Estado carregando e erro de catálogo travam CTA na sidebar
    const { rerender, unmount } = render(
      <CompetitionsSummarySidebar
        leagues={leagues}
        cups={cups}
        totalFederationClubs={16}
        validation={validSummary}
        isLoadingSnapshot
        snapshotLoadError={null}
        submitError={null}
        onSelectCompetition={() => {}}
        onContinue={() => {}}
      />,
    );
    const loadingBtn = screen.getByRole("button", {
      name: /Carregando Catálogo/i,
    });
    assert.equal(loadingBtn.hasAttribute("disabled"), true);

    rerender(
      <CompetitionsSummarySidebar
        leagues={leagues}
        cups={cups}
        totalFederationClubs={16}
        validation={validSummary}
        isLoadingSnapshot={false}
        snapshotLoadError="Falha ao carregar catálogo"
        submitError={null}
        onSelectCompetition={() => {}}
        onContinue={() => {}}
      />,
    );
    const errorBtn = screen.getByRole("button", {
      name: /Catálogo Indisponível/i,
    });
    assert.equal(errorBtn.hasAttribute("disabled"), true);
    unmount();

    // 2. CompetitionsWizard completo: estado pronto + criação de divisão + estado vazio de copas
    render(<CompetitionsWizard initialCatalog={catalog16} />);
    await waitFor(() => {
      const proceedBtn = screen.getByRole("button", {
        name: /Avançar para Finanças/i,
      });
      assert.equal(proceedBtn.hasAttribute("disabled"), false);
    });
    assert.ok(
      screen.getByRole("combobox", { name: /Fuso Horário da Federação/i }),
    );

    // Adiciona 2ª divisão -> seção "Distribuição de Clubes por Divisão" aparece
    const addLeagueBtn = screen.getByRole("button", {
      name: /Adicionar 2ª Divisão/i,
    });
    fireEvent.click(addLeagueBtn);
    await waitFor(() => {
      assert.ok(screen.getByText(/Distribuição de Clubes por Divisão/i));
    });
    cleanup();

    // 3. Estado vazio de copas com rascunho sem copas
    writeStep2CompetitionsStorage({
      timezone: "America/Sao_Paulo",
      hasManualDivisionsCustomization: true,
      hasManualInitialCupCustomization: true,
      leagues,
      cups: [],
    });
    render(<CompetitionsWizard initialCatalog={catalog16} />);
    await waitFor(() => {
      assert.ok(screen.getByText(/Nenhuma Copa Criada/i));
    });
  });

  it("CMP-QLF-02 (7C-2): promove card de contingência ao topo da aba Classificação, exibe '(Campeão)' no 1º colocado, expõe alerta + 1-clique + seletor na aba Calendário e badge permanente na Sidebar", () => {
    const clubs = Array.from({ length: 8 }, (_, idx) => `club-${idx + 1}`);
    const league = createDefaultLeague(1, {
      id: "l1",
      name: "Série A",
      acronym: "SRA",
      clubIds: clubs,
    });
    const cupPending = createDefaultCup({
      id: "c-sup",
      name: "Supercopa",
      acronym: "SUP",
      category: "supercup",
      totalSlots: 2,
      startTrigger: "date",
      qualificationRules: [
        {
          id: "q1",
          sourceType: "league_positions",
          sourceCompetitionId: "l1",
          positionFrom: 1,
          slotsCount: 1,
          entryStage: "initial",
        },
        {
          id: "q2",
          sourceType: "manual_invite",
          sourceCompetitionId: "manual",
          positionFrom: 1,
          slotsCount: 1,
          entryStage: "initial",
        },
      ],
    });
    cupPending.startDateTime = "2027-02-10T20:00:00.000Z";

    // 1. CupQualificationTab: card de contingência no TOPO (antes de "Distribuição de Vagas") + copy "(Campeão)" no 1º colocado
    let adjustedSchedulePatch: Record<string, unknown> = {};
    const { container, unmount: unmountQual } = render(
      <CupQualificationTab
        cup={cupPending}
        allLeagues={[league]}
        allCups={[cupPending]}
        totalFederationClubs={8}
        onUpdateCup={(patch) => {
          adjustedSchedulePatch = patch;
        }}
        onAddRule={() => {}}
        onUpdateRule={() => {}}
        onChangeRuleSourceType={() => {}}
        onRemoveRule={() => {}}
      />,
    );

    const html = container.innerHTML;
    const contingencyPos = html.indexOf("Edição Sem Resultado Prévio");
    const distributionPos = html.indexOf("Distribuição de Vagas");
    assert.ok(contingencyPos >= 0 && distributionPos >= 0);
    assert.ok(
      contingencyPos < distributionPos,
      "Card de contingência deve aparecer no topo da aba, antes de Distribuição de Vagas",
    );
    assert.ok(screen.getByText(/Ação Obrigatória na T1/i));
    assert.ok(
      screen.getByText(/Classifica o 1º colocado \(Campeão\) da tabela final/i),
    );
    // Acessibilidade teclado (Roving tabindex WAI-ARIA): quando missingOriginContingency === null,
    // o primeiro radio da contingência T1 deve ser focável via Tab (tabIndex === 0)
    const contingencyRadios = screen.getAllByRole("radio");
    assert.equal(contingencyRadios[0]?.getAttribute("tabindex"), "0");
    assert.equal(contingencyRadios[1]?.getAttribute("tabindex"), "-1");
    assert.equal(contingencyRadios[2]?.getAttribute("tabindex"), "-1");

    fireEvent.click(
      screen.getByRole("button", {
        name: /Ajustar para Após Encerramento de todas as origens/i,
      }),
    );
    assert.equal(adjustedSchedulePatch.startTrigger, "after_competition");
    assert.deepEqual(adjustedSchedulePatch.startReferenceCompetitionIds, [
      "l1",
    ]);
    unmountQual();

    // 2. CompetitionScheduleTab: alerta inline + botão 1-clique + seletor SKIP/MANUAL/RANDOM + travas de jogo único (CMP-CAL-02)
    const missingEval = evaluateCupMissingOrigins(
      cupPending,
      [league],
      [cupPending],
    );
    const refs = buildCompetitionReferences([league], [cupPending]).filter(
      (r) => r.id !== cupPending.id,
    );
    let scheduleUpdate: Record<string, unknown> = {};
    let chosenContingency: string | null = null;
    const { unmount: unmountSched } = render(
      <CompetitionScheduleTab
        competitionId={cupPending.id}
        settings={cupPending}
        timezone="America/Sao_Paulo"
        estimatedCycles={1}
        otherCompetitions={refs}
        cupQualificationOriginIds={["l1"]}
        missingOriginsEval={missingEval}
        missingOriginContingency={cupPending.missingOriginContingency}
        onUpdateMissingOriginContingency={(c) => {
          chosenContingency = c;
        }}
        accent="secondary"
        unitLabel="fase"
        onUpdate={(patch) => {
          scheduleUpdate = patch;
        }}
      />,
    );

    // Alerta + seletor rápido na aba Calendário
    assert.ok(screen.getByText(/Edição Sem Resultado Prévio/i));
    fireEvent.click(screen.getByRole("radio", { name: /Sorteio Automático/i }));
    assert.equal(chosenContingency, "RANDOM");
    fireEvent.click(
      screen.getByRole("button", {
        name: /Ajustar para Após Encerramento de todas as origens/i,
      }),
    );
    assert.equal(scheduleUpdate.startTrigger, "after_competition");
    assert.deepEqual(scheduleUpdate.startReferenceCompetitionIds, ["l1"]);

    // Jogo único (estimatedCycles === 1): Recorrente Semanal desabilitado com lockedHint, label "Prazo da final única", autoOpen oculto
    const recurrentRadio = screen.getByRole("radio", {
      name: /Recorrente Semanal/i,
    });
    assert.equal(recurrentRadio.getAttribute("aria-disabled"), "true");
    assert.ok(
      screen.getByText(
        /Disponível para competições com 2 ou mais fases — para final única use Duração Fixa, Manual ou Sem Datas/i,
      ),
    );
    assert.ok(
      screen.getAllByText(/Prazo da final única \(1 a 30 dias\)/i).length >= 2,
    );
    assert.ok(
      screen.getByRole("button", {
        name: /Aumentar Prazo da final única em dias/i,
      }),
    );
    assert.equal(
      screen.queryByText(/Liberar Próxima Fase Antecipadamente/i),
      null,
    );
    unmountSched();

    // 3. CupAccordionItem: badge de pendência no cabeçalho e em ambas as abas Classificação & Calendário; após escolha exibe badge permanente "T1: Pular Edição"
    const blockedValidation = validateCompetitions([league], [cupPending], {
      step1ClubIds: clubs,
      now: new Date("2027-01-01T00:00:00.000Z"),
    });
    const cupWithSkip = {
      ...cupPending,
      missingOriginContingency: "SKIP" as const,
    };
    const warningValidation = validateCompetitions([league], [cupWithSkip], {
      step1ClubIds: clubs,
      now: new Date("2027-01-01T00:00:00.000Z"),
    });

    const { rerender: rerenderAccordion, unmount: unmountAccordion } = render(
      <Accordion type="multiple" value={[cupPending.id]}>
        <CupAccordionItem
          cup={cupPending}
          allLeagues={[league]}
          allCups={[cupPending]}
          otherCompetitions={refs}
          timezone="America/Sao_Paulo"
          totalFederationClubs={8}
          competitionErrorCount={getCompetitionErrorCount(
            blockedValidation,
            cupPending.id,
          )}
          tabErrorCounts={getCompetitionTabErrorCounts(
            blockedValidation,
            cupPending.id,
          )}
          activeTab="qualification"
          onTabChange={() => {}}
          onUpdate={() => {}}
          onRemove={() => {}}
          onAddRule={() => {}}
          onUpdateRule={() => {}}
          onChangeRuleSourceType={() => {}}
          onRemoveRule={() => {}}
        />
      </Accordion>,
    );

    assert.ok(screen.getByText(/Contingência T1 pendente/i));
    assert.ok(screen.getByText(/1 Pendência/i));
    assert.ok(
      screen.getByLabelText(/1 erro\(s\) na aba Classificação & Vagas/i),
    );
    assert.ok(screen.getByLabelText(/1 erro\(s\) na aba Calendário/i));

    rerenderAccordion(
      <Accordion type="multiple" value={[cupWithSkip.id]}>
        <CupAccordionItem
          cup={cupWithSkip}
          allLeagues={[league]}
          allCups={[cupWithSkip]}
          otherCompetitions={refs}
          timezone="America/Sao_Paulo"
          totalFederationClubs={8}
          competitionErrorCount={getCompetitionErrorCount(
            warningValidation,
            cupWithSkip.id,
          )}
          tabErrorCounts={getCompetitionTabErrorCounts(
            warningValidation,
            cupWithSkip.id,
          )}
          activeTab="qualification"
          onTabChange={() => {}}
          onUpdate={() => {}}
          onRemove={() => {}}
          onAddRule={() => {}}
          onUpdateRule={() => {}}
          onChangeRuleSourceType={() => {}}
          onRemoveRule={() => {}}
        />
      </Accordion>,
    );
    assert.ok(screen.getAllByText(/T1: Pular Edição/i).length >= 1);
    assert.ok(screen.getByText(/Configurada/i));
    unmountAccordion();

    // 4. CompetitionsSummarySidebar: erro bloqueante clicável passando focusSelector + badge permanente após escolha
    let selectedArgs: unknown[] = [];
    const { rerender } = render(
      <CompetitionsSummarySidebar
        leagues={[league]}
        cups={[cupPending]}
        totalFederationClubs={8}
        validation={blockedValidation}
        submitError={null}
        onSelectCompetition={(id, tab, selector) => {
          selectedArgs = [id, tab, selector];
        }}
        onContinue={() => {}}
      />,
    );

    assert.ok(screen.getByText(/Contingência T1 pendente/i));
    fireEvent.click(
      screen.getByRole("button", {
        name: /Ir para Supercopa \(Classificação\)/i,
      }),
    );
    assert.deepEqual(selectedArgs, [
      "c-sup",
      "qualification",
      "c-sup-missing-origin-contingency",
    ]);

    rerender(
      <CompetitionsSummarySidebar
        leagues={[league]}
        cups={[cupWithSkip]}
        totalFederationClubs={8}
        validation={warningValidation}
        submitError={null}
        onSelectCompetition={() => {}}
        onContinue={() => {}}
      />,
    );
    assert.ok(screen.getByText(/T1: Pular Edição/i));
    assert.ok(screen.getByText(/Contingência T1 — Pular Edição/i));
  });
});
