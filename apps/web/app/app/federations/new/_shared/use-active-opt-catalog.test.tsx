import assert from "node:assert/strict";
import { after, afterEach, before, describe, it, mock } from "node:test";
import { AxiosError, AxiosHeaders } from "axios";
import { installTestDom } from "../../../../../scripts/test-dom";
import { api } from "../../../../../lib/api";
import { useAuthStore } from "../../../../../store/auth.store";
import { WIZARD_STORAGE_KEYS } from "./wizard-steps";

let installedDom: ReturnType<typeof installTestDom> | null = null;
let cleanup: typeof import("@testing-library/react").cleanup;
let fireEvent: typeof import("@testing-library/react").fireEvent;
let render: typeof import("@testing-library/react").render;
let waitFor: typeof import("@testing-library/react").waitFor;
let WizardOptCatalogProvider: typeof import("./wizard-opt-catalog-provider").WizardOptCatalogProvider;
let useActiveOptCatalog: typeof import("./use-active-opt-catalog").useActiveOptCatalog;

before(async () => {
  installedDom = installTestDom();
  const testingLibrary = await import("@testing-library/react");
  cleanup = testingLibrary.cleanup;
  fireEvent = testingLibrary.fireEvent;
  render = testingLibrary.render;
  waitFor = testingLibrary.waitFor;

  const providerMod = await import("./wizard-opt-catalog-provider");
  WizardOptCatalogProvider = providerMod.WizardOptCatalogProvider;
  const hookMod = await import("./use-active-opt-catalog");
  useActiveOptCatalog = hookMod.useActiveOptCatalog;
});

afterEach(() => {
  cleanup();
  window.sessionStorage.clear();
  useAuthStore.setState({
    accessToken: null,
    user: null,
    isLoading: false,
    isHydrated: false,
  });
});

after(async () => {
  await installedDom?.teardown();
});

function makeWireCatalog(id: string, name: string, isDefaultTemplate = true) {
  return {
    snapshot: {
      id,
      name,
      fileName: "KONAMI-WIN32PES6OPT",
      platform: "pc_raw" as const,
      sha256: "a".repeat(64),
      projectionVersion: 2,
      isOfficialTemplate: true,
      isDefaultTemplate,
      clubsCount: 1,
      playersCount: 1,
      warnings: [],
      createdAt: "2026-12-27T00:00:00.000Z",
    },
    clubs: [
      {
        id: "0",
        optClubIndex: 0,
        name: "Arsenal",
        abbreviation: "ASN",
        primaryColorHex: "#ff0000",
        secondaryColorHex: "#ffffff",
      },
    ],
    players: [
      {
        id: "1500",
        optPlayerId: 1500,
        name: "Henry",
        nationality: "France",
        originalClubName: "Arsenal",
        originalClubIndex: 0,
        overall: 93,
        position: "CF",
        playablePositions: ["CF"],
        age: 29,
        growthType: 55,
        attributes8: {
          condition: 7,
          consistency: 8,
          weakFootFrequency: 6,
          weakFootAccuracy: 7,
        },
      },
    ],
  };
}

function CatalogProbe({ label }: { label: string }) {
  const {
    catalog,
    isLoadingSnapshot,
    isSnapshotSettled,
    snapshotLoadError,
    snapshotErrorCode,
    snapshotFallbackNotice,
    resetToDefault,
    retry,
  } = useActiveOptCatalog();

  return (
    <div>
      <span data-testid={`label-${label}`}>{label}</span>
      <span data-testid={`snap-${label}`}>
        {catalog.snapshot?.id ?? "none"}
      </span>
      <span data-testid={`loading-${label}`}>{String(isLoadingSnapshot)}</span>
      <span data-testid={`settled-${label}`}>{String(isSnapshotSettled)}</span>
      <span data-testid={`err-${label}`}>{snapshotLoadError ?? ""}</span>
      <span data-testid={`code-${label}`}>{snapshotErrorCode ?? ""}</span>
      <span data-testid={`notice-${label}`}>
        {snapshotFallbackNotice ?? ""}
      </span>
      <button type="button" onClick={retry}>
        Tentar novamente {label}
      </button>
      <button
        type="button"
        onClick={() => {
          void resetToDefault();
        }}
      >
        Restaurar padrão {label}
      </button>
    </div>
  );
}

describe("WizardOptCatalogProvider & useActiveOptCatalog (A03-09, A03-12)", () => {
  it("A03-12: carrega GET /option-file/catalog uma única vez compartilhado entre múltiplos consumidores", async () => {
    useAuthStore.setState({
      accessToken: "valid-jwt",
      isHydrated: true,
      isLoading: false,
    });

    const getMock = mock.method(api, "get", async (url: string) => {
      assert.equal(url, "/option-file/catalog");
      return { data: makeWireCatalog("snap-default-1", "PES 6 Vanilla", true) };
    });

    try {
      const view = render(
        <WizardOptCatalogProvider>
          <CatalogProbe label="step1" />
          <CatalogProbe label="step3" />
        </WizardOptCatalogProvider>,
      );

      await waitFor(() => {
        assert.equal(
          view.getByTestId("snap-step1").textContent,
          "snap-default-1",
        );
        assert.equal(
          view.getByTestId("snap-step3").textContent,
          "snap-default-1",
        );
      });

      assert.equal(getMock.mock.callCount(), 1);
    } finally {
      getMock.mock.restore();
    }
  });

  it("A03-09: limpa optSnapshotId órfão em 404, recua ao catálogo padrão sem erro bloqueante e emite aviso", async () => {
    useAuthStore.setState({
      accessToken: "valid-jwt",
      isHydrated: true,
      isLoading: false,
    });
    window.sessionStorage.setItem(
      WIZARD_STORAGE_KEYS.step1Setup,
      JSON.stringify({
        optSnapshotId: "11111111-1111-4111-8111-111111111111",
        optStatus: "completed",
        optFileName: "old.opt",
      }),
    );

    const getMock = mock.method(api, "get", async (url: string) => {
      if (url.startsWith("/option-file/snapshots/")) {
        throw new AxiosError(
          "Not Found",
          "ERR_BAD_REQUEST",
          undefined,
          undefined,
          {
            status: 404,
            statusText: "Not Found",
            headers: new AxiosHeaders(),
            config: { headers: new AxiosHeaders() },
            data: { code: "OPTION_FILE_SNAPSHOT_NOT_FOUND" },
          },
        );
      }
      return { data: makeWireCatalog("snap-fallback", "PES 6 Vanilla", true) };
    });

    try {
      const view = render(
        <WizardOptCatalogProvider>
          <CatalogProbe label="orphan" />
        </WizardOptCatalogProvider>,
      );

      await waitFor(() => {
        assert.equal(
          view.getByTestId("snap-orphan").textContent,
          "snap-fallback",
        );
      });

      // Fallback bem-sucedido não bloqueia o passo de Deploy com snapshotLoadError
      assert.equal(view.getByTestId("err-orphan").textContent, "");
      assert.equal(view.getByTestId("code-orphan").textContent, "");
      assert.match(
        view.getByTestId("notice-orphan").textContent ?? "",
        /Option File salvo anteriormente não está mais disponível/i,
      );
      const persisted = JSON.parse(
        window.sessionStorage.getItem(WIZARD_STORAGE_KEYS.step1Setup) ?? "{}",
      ) as Record<string, unknown>;
      assert.equal(persisted.optSnapshotId, null);
      assert.equal(persisted.optStatus, "idle");
    } finally {
      getMock.mock.restore();
    }
  });

  it("A03-09: propaga erro bloqueante quando o fallback padrão falha após 404 do snapshot salvo", async () => {
    useAuthStore.setState({
      accessToken: "valid-jwt",
      isHydrated: true,
      isLoading: false,
    });
    window.sessionStorage.setItem(
      WIZARD_STORAGE_KEYS.step1Setup,
      JSON.stringify({
        optSnapshotId: "11111111-1111-4111-8111-111111111111",
        optStatus: "completed",
        optFileName: "old.opt",
      }),
    );

    const getMock = mock.method(api, "get", async (url: string) => {
      if (url.startsWith("/option-file/snapshots/")) {
        throw new AxiosError(
          "Not Found",
          "ERR_BAD_REQUEST",
          undefined,
          undefined,
          {
            status: 404,
            statusText: "Not Found",
            headers: new AxiosHeaders(),
            config: { headers: new AxiosHeaders() },
            data: { code: "OPTION_FILE_SNAPSHOT_NOT_FOUND" },
          },
        );
      }
      throw new AxiosError(
        "Service Unavailable",
        "ERR_BAD_RESPONSE",
        undefined,
        undefined,
        {
          status: 503,
          statusText: "Service Unavailable",
          headers: new AxiosHeaders(),
          config: { headers: new AxiosHeaders() },
          data: { code: "SERVICE_UNAVAILABLE" },
        },
      );
    });

    try {
      const view = render(
        <WizardOptCatalogProvider>
          <CatalogProbe label="fallback-err" />
        </WizardOptCatalogProvider>,
      );

      await waitFor(() => {
        assert.equal(
          view.getByTestId("settled-fallback-err").textContent,
          "true",
        );
        assert.equal(
          view.getByTestId("code-fallback-err").textContent,
          "SERVICE_UNAVAILABLE",
        );
      });

      assert.match(
        view.getByTestId("err-fallback-err").textContent ?? "",
        /Não foi possível carregar o catálogo/i,
      );
      assert.equal(view.getByTestId("notice-fallback-err").textContent, "");
    } finally {
      getMock.mock.restore();
    }
  });

  it("A03-09: descarta optSnapshotId não-UUID corrompido do sessionStorage antes de consultar a API", async () => {
    useAuthStore.setState({
      accessToken: "valid-jwt",
      isHydrated: true,
      isLoading: false,
    });
    window.sessionStorage.setItem(
      WIZARD_STORAGE_KEYS.step1Setup,
      JSON.stringify({
        optSnapshotId: "nao-e-uuid",
        optStatus: "completed",
        optFileName: "corrupt.opt",
      }),
    );

    const requestedUrls: string[] = [];
    const getMock = mock.method(api, "get", async (url: string) => {
      requestedUrls.push(url);
      return { data: makeWireCatalog("snap-clean-default", "PES 6 Vanilla", true) };
    });

    try {
      const view = render(
        <WizardOptCatalogProvider>
          <CatalogProbe label="corrupt-id" />
        </WizardOptCatalogProvider>,
      );

      await waitFor(() => {
        assert.equal(
          view.getByTestId("snap-corrupt-id").textContent,
          "snap-clean-default",
        );
      });

      assert.deepEqual(requestedUrls, ["/option-file/catalog"]);
      const persisted = JSON.parse(
        window.sessionStorage.getItem(WIZARD_STORAGE_KEYS.step1Setup) ?? "{}",
      ) as Record<string, unknown>;
      assert.equal(persisted.optSnapshotId, null);
    } finally {
      getMock.mock.restore();
    }
  });

  it("A03-12: resetToDefault busca o catálogo padrão sob demanda após recarregamento direto em OPT customizado", async () => {
    useAuthStore.setState({
      accessToken: "valid-jwt",
      isHydrated: true,
      isLoading: false,
    });
    const customId = "22222222-2222-4222-8222-222222222222";
    window.sessionStorage.setItem(
      WIZARD_STORAGE_KEYS.step1Setup,
      JSON.stringify({
        optSnapshotId: customId,
        optStatus: "completed",
        optFileName: "custom.opt",
      }),
    );

    const requestedUrls: string[] = [];
    const getMock = mock.method(api, "get", async (url: string) => {
      requestedUrls.push(url);
      if (url === `/option-file/snapshots/${customId}`) {
        return { data: makeWireCatalog(customId, "Meu Patch", false) };
      }
      return { data: makeWireCatalog("snap-default-ondemand", "PES 6 Vanilla", true) };
    });

    try {
      const view = render(
        <WizardOptCatalogProvider>
          <CatalogProbe label="reset" />
        </WizardOptCatalogProvider>,
      );

      await waitFor(() => {
        assert.equal(view.getByTestId("snap-reset").textContent, customId);
      });

      fireEvent.click(
        view.getByRole("button", { name: "Restaurar padrão reset" }),
      );

      await waitFor(() => {
        assert.equal(
          view.getByTestId("snap-reset").textContent,
          "snap-default-ondemand",
        );
      });

      assert.deepEqual(requestedUrls, [
        `/option-file/snapshots/${customId}`,
        "/option-file/catalog",
      ]);
    } finally {
      getMock.mock.restore();
    }
  });

  it("A04-02: resetToDefault retorna null em caso de falha HTTP 500 e preserva o catálogo customizado carregado", async () => {
    useAuthStore.setState({
      accessToken: "valid-jwt",
      isHydrated: true,
      isLoading: false,
    });
    const customId = "33333333-3333-4333-8333-333333333333";
    window.sessionStorage.setItem(
      WIZARD_STORAGE_KEYS.step1Setup,
      JSON.stringify({
        optSnapshotId: customId,
        optStatus: "completed",
        optFileName: "custom-keep.opt",
      }),
    );

    let lastResetResult: unknown = "unset";
    function ResetProbe() {
      const { catalog, snapshotLoadError, resetToDefault } =
        useActiveOptCatalog();
      return (
        <div>
          <span data-testid="snap-fail-reset">
            {catalog.snapshot?.id ?? "none"}
          </span>
          <span data-testid="err-fail-reset">{snapshotLoadError ?? ""}</span>
          <button
            type="button"
            onClick={() => {
              void resetToDefault().then((result) => {
                lastResetResult = result;
              });
            }}
          >
            Executar reset
          </button>
        </div>
      );
    }

    const getMock = mock.method(api, "get", async (url: string) => {
      if (url === `/option-file/snapshots/${customId}`) {
        return { data: makeWireCatalog(customId, "Meu Patch", false) };
      }
      throw new AxiosError(
        "Server Error",
        "ERR_BAD_RESPONSE",
        undefined,
        undefined,
        {
          status: 500,
          statusText: "Internal Server Error",
          headers: new AxiosHeaders(),
          config: { headers: new AxiosHeaders() },
          data: { code: "INTERNAL_SERVER_ERROR" },
        },
      );
    });

    try {
      const view = render(
        <WizardOptCatalogProvider>
          <ResetProbe />
        </WizardOptCatalogProvider>,
      );

      await waitFor(() => {
        assert.equal(
          view.getByTestId("snap-fail-reset").textContent,
          customId,
        );
      });

      fireEvent.click(view.getByRole("button", { name: "Executar reset" }));

      await waitFor(() => {
        assert.equal(lastResetResult, null);
        assert.match(
          view.getByTestId("err-fail-reset").textContent ?? "",
          /Não foi possível carregar o catálogo/i,
        );
      });

      assert.equal(view.getByTestId("snap-fail-reset").textContent, customId);
    } finally {
      getMock.mock.restore();
    }
  });

  it("A03-09: expõe retry() para recuperar de erro transitório 500/rede", async () => {
    useAuthStore.setState({
      accessToken: "valid-jwt",
      isHydrated: true,
      isLoading: false,
    });

    let attempts = 0;
    const getMock = mock.method(api, "get", async () => {
      attempts += 1;
      if (attempts === 1) {
        throw new AxiosError(
          "Internal Server Error",
          "ERR_BAD_RESPONSE",
          undefined,
          undefined,
          {
            status: 500,
            statusText: "Internal Server Error",
            headers: new AxiosHeaders(),
            config: { headers: new AxiosHeaders() },
            data: { code: "INTERNAL_SERVER_ERROR" },
          },
        );
      }
      return { data: makeWireCatalog("snap-recovered", "Recovered", true) };
    });

    try {
      const view = render(
        <WizardOptCatalogProvider>
          <CatalogProbe label="retry" />
        </WizardOptCatalogProvider>,
      );

      await waitFor(() => {
        assert.equal(view.getByTestId("settled-retry").textContent, "true");
        assert.equal(
          view.getByTestId("code-retry").textContent,
          "INTERNAL_SERVER_ERROR",
        );
      });

      fireEvent.click(
        view.getByRole("button", { name: "Tentar novamente retry" }),
      );

      await waitFor(() => {
        assert.equal(
          view.getByTestId("snap-retry").textContent,
          "snap-recovered",
        );
        assert.equal(view.getByTestId("err-retry").textContent, "");
      });
    } finally {
      getMock.mock.restore();
    }
  });
});
