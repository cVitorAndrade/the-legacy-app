import assert from "node:assert/strict";
import { after, afterEach, before, describe, it } from "node:test";
import { installTestDom } from "../../../../../../scripts/test-dom";
import type { DraftSetupValidationSummary } from "./draft-setup-validation";

let installedDom: ReturnType<typeof installTestDom> | null = null;
let cleanup: typeof import("@testing-library/react").cleanup;
let fireEvent: typeof import("@testing-library/react").fireEvent;
let render: typeof import("@testing-library/react").render;
let RealTimeValidation: typeof import("./real-time-validation").RealTimeValidation;

function makeValidationSummary(
  overrides: Partial<DraftSetupValidationSummary> = {},
): DraftSetupValidationSummary {
  return {
    clubsCount: 0,
    totalPlayersPerClub: 20,
    requiredTotalForDraft: 0,
    totalSelectedPlayers: 0,
    missingPlayers: 0,
    surplusPlayers: 0,
    positionRows: [
      {
        category: "GK",
        field: "goalkeepers",
        label: "Goleiros",
        singularLabel: "Goleiro",
        shortLabel: "GK",
        positionsHint: "GK",
        perClub: 2,
        required: 0,
        available: 0,
        missing: 0,
        surplus: 0,
        coveragePct: 0,
        status: "awaiting_clubs",
      },
    ],
    overallRows: [],
    orphanedPreAllocations: [],
    unpooledPreAllocations: [],
    duplicatePreAllocationPlayerIds: [],
    totalOverallSlotsPerClub: 0,
    freeOverallSlotsPerClub: 20,
    overallSlotsOverflow: 0,
    catalogOvrBounds: null,
    incompatibleOverallRuleIds: [],
    blockingErrorsCount: 1,
    warningsCount: 0,
    isValid: false,
    checklist: [
      {
        id: "opt-missing",
        code: "OPT_SNAPSHOT_REQUIRED",
        messageKey: "draft.setup.opt_snapshot_required",
        params: {},
        path: "optSnapshotId",
        severity: "error",
        title: "Option File Obrigatório",
        description: "Carregue um Option File.",
        targetSection: "step1-opt-upload",
        actionLabel: "Ir para Option File",
      },
    ],
    ...overrides,
  };
}

before(async () => {
  installedDom = installTestDom(
    "https://thelegacy.local/app/federations/new/setup",
  );
  const testingLibrary = await import("@testing-library/react");
  cleanup = testingLibrary.cleanup;
  fireEvent = testingLibrary.fireEvent;
  render = testingLibrary.render;

  const mod = await import("./real-time-validation");
  RealTimeValidation = mod.RealTimeValidation;
});

afterEach(() => {
  cleanup();
});

after(async () => {
  await installedDom?.teardown();
});

describe("RealTimeValidation (A04-09, A04-12)", () => {
  it("A04-09: exibe skeleton neutro durante isLoadingSnapshot sem flash de erro bloqueante", () => {
    const view = render(
      <RealTimeValidation
        validation={makeValidationSummary()}
        isLoadingSnapshot={true}
        activePositionFilter="ALL"
        activeOverallRangeFilter={null}
        onFilterByPosition={() => {}}
        onFilterByOverallRange={() => {}}
        onContinue={() => {}}
      />,
    );

    assert.ok(view.getByRole("status"));
    assert.equal(view.queryByText("Option File Obrigatório"), null);
    const cta = view.getByRole("button", {
      name: /Carregando Option File/i,
    }) as HTMLButtonElement;
    assert.equal(cta.disabled, true);
  });

  it("A04-09: nunca renderiza 'Corrija 0 Pendências' quando snapshotLoadError está ativo", () => {
    const view = render(
      <RealTimeValidation
        validation={makeValidationSummary({
          clubsCount: 4,
          requiredTotalForDraft: 80,
          totalSelectedPlayers: 100,
          blockingErrorsCount: 0,
          isValid: true,
          checklist: [],
        })}
        snapshotLoadError="Servidor temporariamente indisponível"
        activePositionFilter="ALL"
        activeOverallRangeFilter={null}
        onFilterByPosition={() => {}}
        onFilterByOverallRange={() => {}}
        onContinue={() => {}}
      />,
    );

    assert.equal(view.queryByText(/Corrija 0 Pend/i), null);
    const cta = view.getByRole("button", {
      name: /Option File Indisponível/i,
    }) as HTMLButtonElement;
    assert.equal(cta.disabled, true);
  });

  it("A04-12: repassa filtro combinado (setor + faixa OVR) na ação secundária do checklist 2D", () => {
    const combinedCalls: Array<[string | undefined, [number, number] | null | undefined]> = [];

    const view = render(
      <RealTimeValidation
        validation={makeValidationSummary({
          clubsCount: 4,
          requiredTotalForDraft: 80,
          totalSelectedPlayers: 100,
          blockingErrorsCount: 1,
          isValid: false,
          checklist: [
            {
              id: "feasibility-2d",
              code: "DRAFT_SETUP_2D_INFEASIBLE",
              messageKey: "draft.setup.feasibility_2d_infeasible",
              params: {},
              path: "selectedPlayerIds",
              severity: "error",
              title: "Combinação 2D inviável",
              description: "Faltam goleiros na faixa 90-99.",
              targetSection: "step1-overall-rules",
              actionLabel: "Revisar Faixas",
              secondarySection: "step1-player-selector",
              secondaryActionLabel: "Filtrar Base 2D",
              targetPositionFilter: "GK",
              targetOverallRange: [90, 99],
            },
          ],
        })}
        activePositionFilter="ALL"
        activeOverallRangeFilter={null}
        onFilterByPosition={() => {}}
        onFilterByOverallRange={() => {}}
        onFilterByCombined={(cat, range) => {
          combinedCalls.push([cat, range]);
        }}
        onContinue={() => {}}
      />,
    );

    fireEvent.click(view.getByRole("button", { name: "Filtrar Base 2D" }));
    assert.deepEqual(combinedCalls, [["GK", [90, 99]]]);
  });
});
