import assert from "node:assert/strict";
import { after, afterEach, before, beforeEach, describe, it, mock } from "node:test";
import { authBase } from "../lib/auth.api";
import { installTestDom } from "../scripts/test-dom";
import { useAuthStore } from "../store/auth.store";

let currentRedirectParam: string | null = null;
const pushCalls: string[] = [];
const replaceCalls: string[] = [];
let refreshCalls = 0;

mock.module("next/navigation", {
  namedExports: {
    useSearchParams: () => ({
      get: (key: string) => (key === "redirect" ? currentRedirectParam : null),
    }),
    useRouter: () => ({
      push: (href: string) => pushCalls.push(href),
      replace: (href: string) => replaceCalls.push(href),
      refresh: () => {
        refreshCalls += 1;
      },
    }),
  },
});

describe("useLogout & useAuthActions (A01-03, A01-16)", () => {
  let dom: ReturnType<typeof installTestDom>;
  let originalPost: typeof authBase.post;
  let useLogout: typeof import("./use-auth-actions").useLogout;
  let render: typeof import("@testing-library/react").render;
  let fireEvent: typeof import("@testing-library/react").fireEvent;
  let cleanup: typeof import("@testing-library/react").cleanup;
  let waitFor: typeof import("@testing-library/react").waitFor;

  before(async () => {
    dom = installTestDom("https://thelegacy.local/app");
    originalPost = authBase.post;
    const rtl = await import("@testing-library/react");
    render = rtl.render;
    fireEvent = rtl.fireEvent;
    cleanup = rtl.cleanup;
    waitFor = rtl.waitFor;
    ({ useLogout } = await import("./use-auth-actions"));
  });

  after(async () => {
    (authBase as { post: unknown }).post = originalPost;
    await dom.teardown();
  });

  beforeEach(() => {
    currentRedirectParam = null;
    pushCalls.length = 0;
    replaceCalls.length = 0;
    refreshCalls = 0;
    useAuthStore.getState().setAuth("header.payload.sig", {
      id: "u-1",
      email: "castolo@the-legacy.gg",
      name: "Castolo",
      username: "castolo",
      role: "USER",
    });
  });

  afterEach(() => {
    cleanup();
    (authBase as { post: unknown }).post = originalPost;
  });

  it("A01-16: useLogout limpa authStore e incrementa authEpoch imediatamente antes da conclusão da requisição HTTP e tolera falha de rede", async () => {
    const epochBefore = useAuthStore.getState().authEpoch;
    let rejectLogout!: (err: Error) => void;
    let storeClearedBeforeResponse = false;
    let epochIncrementedBeforeResponse = false;

    (authBase as { post: unknown }).post = () => {
      storeClearedBeforeResponse = useAuthStore.getState().accessToken === null;
      epochIncrementedBeforeResponse =
        useAuthStore.getState().authEpoch === epochBefore + 1;
      return new Promise((_resolve, reject) => {
        rejectLogout = reject;
      });
    };

    function LogoutHarness() {
      const { logout } = useLogout();
      return (
        <button type="button" onClick={() => void logout()}>
          Sair
        </button>
      );
    }

    const view = render(<LogoutHarness />);
    fireEvent.click(view.getByRole("button", { name: "Sair" }));

    assert.equal(storeClearedBeforeResponse, true);
    assert.equal(epochIncrementedBeforeResponse, true);

    rejectLogout(new Error("Network offline"));

    await waitFor(() => {
      assert.deepEqual(replaceCalls, ["/login"]);
    });
    assert.equal(refreshCalls, 1);
    assert.equal(useAuthStore.getState().accessToken, null);
  });
});
