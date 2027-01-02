import assert from "node:assert/strict";
import { after, afterEach, before, describe, it, mock } from "node:test";
import React from "react";
import { installTestDom } from "../../../../../../scripts/test-dom";
import {
  buildDeployManifest,
  createDefaultReviewSnapshot,
  createInitialReviewIdentity,
  type FederationDeployManifest,
  type ReviewIdentityConfig,
} from "./review-types";
import { validateReviewAudit } from "./review-validation";

mock.module("next/navigation", {
  namedExports: {
    useRouter: () => ({
      push: () => {},
      replace: () => {},
      refresh: () => {},
    }),
  },
});

mock.module("next/link", {
  defaultExport: ({
    children,
    href,
    ...rest
  }: {
    children?: React.ReactNode;
    href: string;
  }) => React.createElement("a", { href, ...rest }, children),
});

let installedDom: ReturnType<typeof installTestDom> | null = null;
let cleanup: typeof import("@testing-library/react").cleanup;
let fireEvent: typeof import("@testing-library/react").fireEvent;
let render: typeof import("@testing-library/react").render;
let ReviewSummarySidebar: typeof import("./review-summary-sidebar").ReviewSummarySidebar;
let ReviewDossierAccordion: typeof import("./review-dossier-accordion").ReviewDossierAccordion;
let DeployConfirmDialog: typeof import("./deploy-confirm-dialog").DeployConfirmDialog;

const LONG_SHA256_FINGERPRINT =
  "a1b2c3d4e5f60718293a4b5c6d7e8f90a1b2c3d4e5f60718293a4b5c6d7e8f90";

function buildFixture() {
  const snapshot = createDefaultReviewSnapshot([], []);
  const identity: ReviewIdentityConfig = {
    ...createInitialReviewIdentity(),
    federationName: "Master Liga Super Sul-Americana 2026 Edição Especial",
    slug: "master-liga-super-sul-americana-2026-edicao-especial",
    seasonName: "Temporada Inaugural 2026 — Divisão Única",
    confirmRulesReviewed: true,
    confirmLedgerImmutability: true,
  };
  const audit = validateReviewAudit({
    snapshot,
    identity,
    allPlayers: [],
    simulation: null,
  });
  const baseManifest = buildDeployManifest({
    snapshot,
    identity,
    simulation: null,
  });
  const manifest: FederationDeployManifest = {
    ...baseManifest,
    fingerprint: LONG_SHA256_FINGERPRINT,
  };
  return { snapshot, identity, audit, manifest };
}

describe("Passo 06 (Review) — Regressão de overflow da Sidebar e layout do DeployConfirmDialog", () => {
  before(async () => {
    installedDom = installTestDom(
      "http://localhost:3000/app/federations/new/review",
    );
    const rtl = await import("@testing-library/react");
    cleanup = rtl.cleanup;
    fireEvent = rtl.fireEvent;
    render = rtl.render;

    const sidebarMod = await import("./review-summary-sidebar");
    ReviewSummarySidebar = sidebarMod.ReviewSummarySidebar;

    const dossierMod = await import("./review-dossier-accordion");
    ReviewDossierAccordion = dossierMod.ReviewDossierAccordion;

    const dialogMod = await import("./deploy-confirm-dialog");
    DeployConfirmDialog = dialogMod.DeployConfirmDialog;
  });

  afterEach(() => {
    cleanup();
  });

  after(async () => {
    await installedDom?.teardown();
  });

  it("ReviewSummarySidebar trunca hash SHA-256 de 64 chars, desconta altura do header e expõe CTA de conflito de slug", () => {
    const { identity, audit, manifest } = buildFixture();
    let jumpedTarget: { sectionId: string; selector?: string } | null = null;

    const view = render(
      React.createElement(ReviewSummarySidebar, {
        identity,
        audit,
        manifest,
        currencySymbol: "€",
        isDeploying: false,
        submitError: "Slug já utilizado por outra federação.",
        submitErrorCode: "FEDERATION_SLUG_ALREADY_EXISTS",
        onJumpToSection: (sectionId, selector) => {
          jumpedTarget = { sectionId, selector };
        },
        onDeployClick: () => {},
      }),
    );

    const aside = view.getByLabelText(
      "Painel de prontidão e deploy da federação",
    );
    assert.ok(aside.classList.contains("xl:top-16"));
    assert.ok(aside.classList.contains("xl:h-[calc(100dvh-5rem)]"));
    assert.ok(!aside.classList.contains("xl:h-screen"));

    const scrollRegion = view.getByRole("region", {
      name: "Resumo da publicação e alertas de auditoria",
    });
    assert.ok(scrollRegion.classList.contains("min-h-0"));
    assert.ok(scrollRegion.classList.contains("overflow-x-hidden"));

    const fingerprintValue = view.getByText(LONG_SHA256_FINGERPRINT);
    assert.equal(fingerprintValue.getAttribute("title"), LONG_SHA256_FINGERPRINT);
    assert.ok(fingerprintValue.classList.contains("truncate"));
    assert.ok(fingerprintValue.classList.contains("min-w-0"));

    const slugFixButton = view.getByRole("button", {
      name: "Alterar slug na Identidade",
    });
    fireEvent.click(slugFixButton);
    assert.deepEqual(jumpedTarget, {
      sectionId: "step6-identity",
      selector: '[data-field="federation-slug"]',
    });
  });

  it("DeployConfirmDialog usa flex-col sem grid conflitante, trunca SHA-256 e desabilita controles (incluindo Fechar) durante isDeploying", () => {
    const { manifest } = buildFixture();
    let confirmed = false;

    const view = render(
      React.createElement(DeployConfirmDialog, {
        open: true,
        isDeploying: false,
        manifest,
        totalInjectedBudget: 400_000_000,
        warningCount: 1,
        onOpenChange: () => {},
        onConfirm: () => {
          confirmed = true;
        },
      }),
    );

    const dialog = view.getByRole("dialog");
    assert.ok(dialog.classList.contains("flex"));
    assert.ok(dialog.classList.contains("flex-col"));
    assert.ok(!dialog.classList.contains("grid"));
    assert.ok(dialog.classList.contains("gap-0"));
    assert.ok(dialog.classList.contains("max-h-[90dvh]"));
    assert.ok(dialog.classList.contains("w-[calc(100%-2rem)]"));
    assert.ok(!dialog.classList.contains("slide-in-from-bottom-20"));
    assert.ok(!dialog.classList.contains("!zoom-in-100"));

    const fingerprintEl = view.getByText(LONG_SHA256_FINGERPRINT);
    assert.equal(fingerprintEl.getAttribute("title"), LONG_SHA256_FINGERPRINT);
    assert.ok(fingerprintEl.classList.contains("min-w-0"));
    assert.ok(fingerprintEl.classList.contains("truncate"));

    const closeBtn = view.getByRole("button", { name: "Fechar" });
    assert.equal((closeBtn as HTMLButtonElement).disabled, false);

    const confirmBtn = view.getByRole("button", {
      name: "Confirmar e Publicar",
    });
    fireEvent.click(confirmBtn);
    assert.equal(confirmed, true);

    // Durante provisionamento, botão de fechar (X), Cancelar e Confirmar ficam desabilitados
    view.rerender(
      React.createElement(DeployConfirmDialog, {
        open: true,
        isDeploying: true,
        manifest,
        totalInjectedBudget: 400_000_000,
        warningCount: 0,
        onOpenChange: () => {},
        onConfirm: () => {},
      }),
    );

    assert.equal(
      (view.getByRole("button", { name: "Fechar" }) as HTMLButtonElement)
        .disabled,
      true,
    );
    assert.equal(
      (view.getByRole("button", { name: "Cancelar" }) as HTMLButtonElement)
        .disabled,
      true,
    );
    assert.equal(
      (
        view.getByRole("button", {
          name: "Provisionando...",
        }) as HTMLButtonElement
      ).disabled,
      true,
    );
  });

  it("CMP-QLF-02 (7C-2): ReviewDossierAccordion exibe linha dedicada em pt-BR para pendente (null), escolhida (SKIP/MANUAL/RANDOM) e omite sem origens pendentes", () => {
    const { snapshot, identity } = buildFixture();
    const leagueId = snapshot.step2.leagues[0]!.id;
    const baseCup = {
      ...snapshot.step2.cups[0]!,
      name: "Supercopa T1",
      totalSlots: 2,
      cupFormat: "knockout" as const,
      finalLegs: "single_leg" as const,
      startTrigger: "manual" as const,
      startReferenceCompetitionIds: [] as string[],
      qualificationRules: [
        {
          id: "q-sup",
          sourceType: "league_positions" as const,
          sourceCompetitionId: leagueId,
          positionFrom: 1,
          slotsCount: 1,
          entryStage: "initial" as const,
        },
        {
          id: "q-man",
          sourceType: "manual_invite" as const,
          sourceCompetitionId: "manual",
          positionFrom: 1,
          slotsCount: 1,
          entryStage: "initial" as const,
        },
      ],
    };

    // 1. Pendente (null)
    snapshot.step2.cups[0] = { ...baseCup, missingOriginContingency: null };
    let audit = validateReviewAudit({
      snapshot,
      identity,
      allPlayers: [],
      simulation: null,
    });
    const view = render(
      React.createElement(ReviewDossierAccordion, {
        snapshot,
        audit,
        simulation: null,
        catalogClubs: [],
      }),
    );
    assert.ok(view.getByText(/Final Única/i));
    assert.ok(
      view.getByText(
        /Contingência T1: Pendente de definição obrigatória no Passo 02/i,
      ),
    );

    // 2. Escolhida (SKIP) — rótulo limpo em pt-BR sem código cru de enum inglês
    const skipSnapshot = {
      ...snapshot,
      step2: {
        ...snapshot.step2,
        cups: [{ ...baseCup, missingOriginContingency: "SKIP" as const }],
      },
    };
    audit = validateReviewAudit({
      snapshot: skipSnapshot,
      identity,
      allPlayers: [],
      simulation: null,
    });
    view.rerender(
      React.createElement(ReviewDossierAccordion, {
        snapshot: skipSnapshot,
        audit,
        simulation: null,
        catalogClubs: [],
      }),
    );
    assert.ok(view.getByText(/Contingência T1: Pular Edição/i));
    assert.equal(view.queryByText(/\(SKIP\)/), null);

    // 3. Sem origens pendentes (after_competition) — linha de contingência omitida
    const resolvedSnapshot = {
      ...snapshot,
      step2: {
        ...snapshot.step2,
        cups: [
          {
            ...baseCup,
            startTrigger: "after_competition" as const,
            startReferenceCompetitionIds: [leagueId],
            missingOriginContingency: null,
          },
        ],
      },
    };
    audit = validateReviewAudit({
      snapshot: resolvedSnapshot,
      identity,
      allPlayers: [],
      simulation: null,
    });
    view.rerender(
      React.createElement(ReviewDossierAccordion, {
        snapshot: resolvedSnapshot,
        audit,
        simulation: null,
        catalogClubs: [],
      }),
    );
    assert.equal(view.queryByText(/Contingência T1:/i), null);
  });
});
