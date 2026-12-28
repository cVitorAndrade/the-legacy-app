import assert from "node:assert/strict";
import { after, afterEach, before, describe, it, mock } from "node:test";
import { AxiosError, AxiosHeaders } from "axios";
import { OPT_PAYLOAD_LENGTH } from "@repo/contracts";
import { installTestDom } from "../../../../../../scripts/test-dom";
import { api } from "../../../../../../lib/api";

let installedDom: ReturnType<typeof installTestDom> | null = null;
let cleanup: typeof import("@testing-library/react").cleanup;
let fireEvent: typeof import("@testing-library/react").fireEvent;
let render: typeof import("@testing-library/react").render;
let waitFor: typeof import("@testing-library/react").waitFor;
let FederationOptUpload: typeof import("./federation-opt-upload").FederationOptUpload;
let validateOptFile: typeof import("./federation-opt-upload").validateOptFile;
let extractOptUploadErrorMessage: typeof import("./federation-opt-upload").extractOptUploadErrorMessage;

before(async () => {
  installedDom = installTestDom();
  const testingLibrary = await import("@testing-library/react");
  cleanup = testingLibrary.cleanup;
  fireEvent = testingLibrary.fireEvent;
  render = testingLibrary.render;
  waitFor = testingLibrary.waitFor;

  const mod = await import("./federation-opt-upload");
  FederationOptUpload = mod.FederationOptUpload;
  validateOptFile = mod.validateOptFile;
  extractOptUploadErrorMessage = mod.extractOptUploadErrorMessage;
});

afterEach(() => {
  cleanup();
});

after(async () => {
  await installedDom?.teardown();
});

describe("FederationOptUpload (A03-08, A03-09, A03-16, A03-18)", () => {
  it("A03-09: validateOptFile aceita KONAMI-WIN32WEXUOPT, KONAMI-WIN32PES6OPT, .psu/.xps e rejeita .max ou vazio", () => {
    const we2007 = new File(
      [new Uint8Array(1024)],
      "KONAMI-WIN32WEXUOPT",
    );
    assert.equal(validateOptFile(we2007).isValid, true);

    const pes6 = new File(
      [new Uint8Array(1024)],
      "KONAMI-WIN32PES6OPT",
    );
    assert.equal(validateOptFile(pes6).isValid, true);

    const renamedPc = new File(
      [new Uint8Array(OPT_PAYLOAD_LENGTH)],
      "MEU_OPTION_FILE_SEM_EXT",
    );
    assert.equal(validateOptFile(renamedPc).isValid, true);

    const maxFile = new File([new Uint8Array(1024)], "patch.max");
    assert.equal(validateOptFile(maxFile).isValid, false);

    const emptyFile = new File([], "KONAMI-WIN32PES6OPT");
    assert.equal(validateOptFile(emptyFile).isValid, false);
  });

  it("A03-08: mapeia erros do servidor por code em pt-BR sem vazar mensagem em inglês do Multer", () => {
    const multer413 = new AxiosError(
      "Payload Too Large",
      "ERR_BAD_REQUEST",
      undefined,
      undefined,
      {
        status: 413,
        statusText: "Payload Too Large",
        headers: new AxiosHeaders(),
        config: { headers: new AxiosHeaders() },
        data: { code: "OPT_FILE_TOO_LARGE", message: "File too large" },
      },
    );
    const msg413 = extractOptUploadErrorMessage(multer413);
    assert.match(msg413, /5 MB/i);
    assert.doesNotMatch(msg413, /File too large/i);

    const checksumErr = new AxiosError(
      "Unprocessable",
      "ERR_BAD_REQUEST",
      undefined,
      undefined,
      {
        status: 422,
        statusText: "Unprocessable Entity",
        headers: new AxiosHeaders(),
        config: { headers: new AxiosHeaders() },
        data: { code: "OPT_CHECKSUM_MISMATCH", message: "raw backend msg" },
      },
    );
    assert.match(extractOptUploadErrorMessage(checksumErr), /Checksum inválido/i);

    const invalidSnapshotErr = new AxiosError(
      "Unprocessable",
      "ERR_BAD_REQUEST",
      undefined,
      undefined,
      {
        status: 422,
        statusText: "Unprocessable Entity",
        headers: new AxiosHeaders(),
        config: { headers: new AxiosHeaders() },
        data: { code: "OPT_SNAPSHOT_INVALID" },
      },
    );
    assert.match(
      extractOptUploadErrorMessage(invalidSnapshotErr),
      /metadados inválidos/i,
    );

    const timeoutErr = new AxiosError("timeout", "ECONNABORTED");
    assert.match(
      extractOptUploadErrorMessage(timeoutErr),
      /Tempo limite excedido/i,
    );
  });

  it("A03-09: cobre estados carregando, vazio, erro com retry, aviso fallback e snapshot.warnings no sucesso", () => {
    const loadingView = render(<FederationOptUpload isLoadingCatalog />);
    assert.ok(
      loadingView.getByText(/Carregando catálogo oficial do Option File/i),
    );
    cleanup();

    const emptyView = render(
      <FederationOptUpload catalogClubsCount={0} catalogPlayersCount={0} />,
    );
    assert.ok(emptyView.getByText(/OPT Necessário/i));
    assert.ok(
      emptyView.getByText(/Nenhum catálogo padrão configurado no servidor/i),
    );
    cleanup();

    const noticeView = render(
      <FederationOptUpload
        catalogClubsCount={140}
        catalogPlayersCount={4500}
        catalogFallbackNotice="O Option File salvo anteriormente não está mais disponível. O catálogo padrão foi restaurado."
      />,
    );
    assert.match(
      noticeView.getByRole("status").textContent ?? "",
      /catálogo padrão foi restaurado/i,
    );
    cleanup();

    let retried = 0;
    const errorView = render(
      <FederationOptUpload
        catalogLoadError="API indisponível no momento."
        onRetryCatalog={() => {
          retried += 1;
        }}
      />,
    );
    assert.match(
      errorView.getByRole("alert").textContent ?? "",
      /API indisponível no momento\./,
    );
    fireEvent.click(errorView.getByRole("button", { name: /Tentar Novamente/i }));
    assert.equal(retried, 1);
    cleanup();

    const warningsView = render(
      <FederationOptUpload
        persistedStatus="completed"
        persistedFileName="patch-comunidade.opt"
        catalogClubsCount={140}
        catalogPlayersCount={4500}
        snapshotWarnings={[
          {
            code: "INVALID_GK_OUTFIELD_MIX",
            message: "Goleiro 12 sanitizado para apenas GK.",
          },
        ]}
      />,
    );
    assert.ok(warningsView.getByText(/1 aviso/i));
    assert.ok(warningsView.getByText(/INVALID_GK_OUTFIELD_MIX/));
  });

  it("A03-18: clicar no botão X após erro local de seleção NÃO aciona onResetToDefault e preserva OPT customizado anterior", () => {
    let resetCalled = 0;
    const statuses: Array<[string, string | null]> = [];

    const view = render(
      <FederationOptUpload
        persistedStatus="completed"
        persistedFileName="meu-patch-custom.opt"
        catalogClubsCount={140}
        catalogPlayersCount={4200}
        hasDefaultTemplate
        onResetToDefault={() => {
          resetCalled += 1;
        }}
        onStatusChange={(status, name) => {
          statuses.push([status, name]);
        }}
      />,
    );

    const fileInput = view.getByLabelText(/Selecionar Option File/i);
    const badFile = new File([new Uint8Array(64)], "invalido.txt");
    fireEvent.change(fileInput, { target: { files: [badFile] } });

    assert.ok(view.getByRole("alert"));
    assert.equal(statuses.length, 0);

    // Clicar no X apenas descarta a seleção inválida e volta ao OPT anterior
    fireEvent.click(
      view.getByRole("button", { name: /Remover arquivo selecionado/i }),
    );

    assert.equal(resetCalled, 0);
    assert.ok(view.getByText("meu-patch-custom.opt"));
    assert.deepEqual(statuses[statuses.length - 1], [
      "completed",
      "meu-patch-custom.opt",
    ]);
  });

  it("A03-18: erro do servidor ao tentar substituir OPT já sincronizado NÃO corrompe optStatus/optFileName no pai", async () => {
    const statuses: Array<[string, string | null]> = [];
    const postMock = mock.method(api, "post", async () => {
      throw new AxiosError(
        "Unprocessable",
        "ERR_BAD_REQUEST",
        undefined,
        undefined,
        {
          status: 422,
          statusText: "Unprocessable Entity",
          headers: new AxiosHeaders(),
          config: { headers: new AxiosHeaders() },
          data: { code: "OPT_CHECKSUM_MISMATCH" },
        },
      );
    });

    try {
      const view = render(
        <FederationOptUpload
          persistedStatus="completed"
          persistedFileName="meu-patch-estavel.opt"
          catalogClubsCount={140}
          catalogPlayersCount={4200}
          onStatusChange={(status, name) => {
            statuses.push([status, name]);
          }}
        />,
      );

      const fileInput = view.getByLabelText(/Selecionar Option File/i);
      const nextFile = new File([new Uint8Array(1024)], "patch-corrompido.opt");
      fireEvent.change(fileInput, { target: { files: [nextFile] } });

      fireEvent.click(view.getByRole("button", { name: /Importar Dados/i }));

      await waitFor(() => {
        assert.match(
          view.getByRole("alert").textContent ?? "",
          /Checksum inválido/i,
        );
      });

      // Pai jamais recebeu "uploading" nem "error" durante substituição falha
      assert.equal(statuses.length, 0);

      fireEvent.click(
        view.getByRole("button", { name: /Remover arquivo selecionado/i }),
      );
      assert.ok(view.getByText("meu-patch-estavel.opt"));
      assert.deepEqual(statuses[statuses.length - 1], [
        "completed",
        "meu-patch-estavel.opt",
      ]);
    } finally {
      postMock.mock.restore();
    }
  });

  it("A03-09: cancelar upload em andamento via X aborta a requisição HTTP pelo AbortSignal", async () => {
    let capturedSignal: AbortSignal | undefined;
    const postMock = mock.method(
      api,
      "post",
      async (
        _url: string,
        _body: unknown,
        config?: { signal?: AbortSignal },
      ) => {
        capturedSignal = config?.signal;
        return new Promise((_resolve, reject) => {
          config?.signal?.addEventListener("abort", () => {
            reject(new AxiosError("canceled", "ERR_CANCELED"));
          });
        });
      },
    );

    try {
      const view = render(<FederationOptUpload />);
      const fileInput = view.getByLabelText(/Selecionar Option File/i);
      const validFile = new File(
        [new Uint8Array(1024)],
        "KONAMI-WIN32PES6OPT",
      );
      fireEvent.change(fileInput, { target: { files: [validFile] } });

      fireEvent.click(view.getByRole("button", { name: /Importar Dados/i }));

      await waitFor(() => {
        assert.ok(capturedSignal);
      });

      fireEvent.click(
        view.getByRole("button", { name: /Cancelar importação/i }),
      );

      assert.equal(capturedSignal?.aborted, true);
    } finally {
      postMock.mock.restore();
    }
  });

  it("A03-09: fluxo completo de upload de KONAMI-WIN32WEXUOPT com resposta de sucesso", async () => {
    const postMock = mock.method(api, "post", async () => ({
      data: {
        snapshot: {
          id: "snap-we2007",
          name: "WE 2007",
          fileName: "KONAMI-WIN32WEXUOPT",
          platform: "pc_raw",
          sha256: "b".repeat(64),
          projectionVersion: 2,
          isOfficialTemplate: false,
          isDefaultTemplate: false,
          clubsCount: 140,
          playersCount: 4100,
          warnings: [],
          createdAt: "2026-12-27T00:00:00.000Z",
        },
        clubs: [],
        players: [],
        cacheHit: false,
      },
    }));

    let loadedSnapshotId: string | null = null;
    try {
      const view = render(
        <FederationOptUpload
          onCatalogLoaded={(catalog) => {
            loadedSnapshotId = catalog.snapshot?.id ?? null;
          }}
        />,
      );

      const fileInput = view.getByLabelText(/Selecionar Option File/i);
      const validFile = new File(
        [new Uint8Array(1024)],
        "KONAMI-WIN32WEXUOPT",
      );
      fireEvent.change(fileInput, { target: { files: [validFile] } });

      fireEvent.click(
        view.getByRole("button", { name: /Importar Dados/i }),
      );

      await waitFor(() => {
        assert.equal(loadedSnapshotId, "snap-we2007");
      });
    } finally {
      postMock.mock.restore();
    }
  });

  it("A04-10: pede confirmação explícita antes de importar novo OPT ou voltar ao padrão quando há customizações", async () => {
    let resetCalls = 0;
    const view = render(
      <FederationOptUpload
        persistedStatus="completed"
        persistedFileName="patch-custom.opt"
        catalogClubsCount={16}
        catalogPlayersCount={360}
        hasDefaultTemplate={true}
        hasUserCustomizations={true}
        onResetToDefault={() => {
          resetCalls += 1;
        }}
      />,
    );

    fireEvent.click(view.getByRole("button", { name: /Usar Padrão/i }));

    // Ainda não executou reset antes de confirmar no diálogo
    assert.equal(resetCalls, 0);
    assert.ok(view.getByText(/Voltar ao catálogo padrão\?/i));

    // Cancelar preserva estado
    fireEvent.click(view.getByRole("button", { name: /Cancelar/i }));
    assert.equal(resetCalls, 0);

    // Confirmar executa reset
    fireEvent.click(view.getByRole("button", { name: /Usar Padrão/i }));
    fireEvent.click(
      view.getByRole("button", { name: /Confirmar e usar padrão/i }),
    );
    assert.equal(resetCalls, 1);
  });
});
