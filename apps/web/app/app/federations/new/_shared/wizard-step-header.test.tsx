import assert from "node:assert/strict";
import { after, afterEach, before, describe, it, mock } from "node:test";
import type { ReactNode } from "react";
import { installTestDom } from "../../../../../scripts/test-dom";
import { publishWizardStepStatus } from "./wizard-storage-schemas";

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

let installedDom: ReturnType<typeof installTestDom> | null = null;
let cleanup: typeof import("@testing-library/react").cleanup;
let render: typeof import("@testing-library/react").render;
let waitFor: typeof import("@testing-library/react").waitFor;
let act: typeof import("@testing-library/react").act;
let WizardStepHeader: typeof import("./wizard-step-header").WizardStepHeader;

before(async () => {
  installedDom = installTestDom(
    "https://thelegacy.local/app/federations/new/setup",
  );
  const testingLibrary = await import("@testing-library/react");
  cleanup = testingLibrary.cleanup;
  render = testingLibrary.render;
  waitFor = testingLibrary.waitFor;
  act = testingLibrary.act;

  const mod = await import("./wizard-step-header");
  WizardStepHeader = mod.WizardStepHeader;
});

afterEach(() => {
  cleanup();
  window.sessionStorage.clear();
});

after(async () => {
  await installedDom?.teardown();
});

describe("WizardStepHeader (T04-07, A04-01)", () => {
  it("T04-07: mantém navegação livre entre etapas e exibe badge reativo de pendência ao receber status inválido", async () => {
    const view = render(
      <WizardStepHeader
        currentStep={1}
        badgeLabel="Preparação"
        title="Setup de Base &"
        highlight="Regras"
        description="Descrição de teste"
      />,
    );

    const links = view.getAllByRole("link");
    assert.equal(links.length, 5);

    act(() => {
      publishWizardStepStatus(1, {
        isValid: false,
        blockingErrorsCount: 3,
        warningsCount: 0,
      });
    });

    await waitFor(() => {
      assert.ok(view.getByText(/3 pend\./i));
    });

    act(() => {
      publishWizardStepStatus(1, {
        isValid: true,
        blockingErrorsCount: 0,
        warningsCount: 0,
      });
    });

    await waitFor(() => {
      assert.equal(view.queryByText(/3 pend\./i), null);
    });
  });
});
