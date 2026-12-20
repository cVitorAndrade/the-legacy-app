import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { ManagerOptions, SocketOptions } from "socket.io-client";
import type { EnsureAccessTokenResult } from "./api";
import {
  classifyDraftSocketError,
  computeClockOffsetFromPing,
  computeReconnectBackoffMs,
  createDraftRoomSocket,
  extractDraftSocketErrorCode,
  resolveDraftSocketEndpoint,
  type DraftSocketConnectionStatus,
  type DraftSocketLike,
} from "./draft-socket";

interface FakeSocketController {
  socket: DraftSocketLike;
  authFn?: (cb: (data: Record<string, unknown>) => void) => void;
  setConnected: (connected: boolean) => void;
  setActive: (active: boolean) => void;
  trigger: (event: string, ...args: unknown[]) => void;
  triggerManager: (event: string, ...args: unknown[]) => void;
  emitted: Array<{
    event: string;
    payload: unknown;
    ack?: (...args: unknown[]) => void;
    timeoutMs: number;
  }>;
  connectCalls: number;
  disconnectCalls: number;
}

function createFakeSocketController(
  opts?: Partial<ManagerOptions & SocketOptions>,
): FakeSocketController {
  const listeners = new Map<string, Array<(...args: unknown[]) => void>>();
  const managerListeners = new Map<
    string,
    Array<(...args: unknown[]) => void>
  >();
  let connected = false;
  let active = true;

  const controller: FakeSocketController = {
    authFn:
      typeof opts?.auth === "function"
        ? (opts.auth as (cb: (data: Record<string, unknown>) => void) => void)
        : undefined,
    emitted: [],
    connectCalls: 0,
    disconnectCalls: 0,
    setConnected: (v) => {
      connected = v;
    },
    setActive: (v) => {
      active = v;
    },
    trigger: (event, ...args) => {
      for (const fn of listeners.get(event) ?? []) {
        fn(...args);
      }
    },
    triggerManager: (event, ...args) => {
      for (const fn of managerListeners.get(event) ?? []) {
        fn(...args);
      }
    },
    socket: {
      get connected() {
        return connected;
      },
      get active() {
        return active;
      },
      connect: () => {
        controller.connectCalls += 1;
        active = true;
      },
      disconnect: () => {
        controller.disconnectCalls += 1;
        const wasConnected = connected;
        connected = false;
        active = false;
        if (wasConnected) {
          controller.trigger("disconnect", "io client disconnect");
        }
      },
      on: (event, listener) => {
        const list = listeners.get(event) ?? [];
        list.push(listener);
        listeners.set(event, list);
      },
      removeAllListeners: () => {
        listeners.clear();
      },
      timeout: (timeoutMs) => ({
        emit: (event, ...args) => {
          const maybeAck =
            typeof args[args.length - 1] === "function"
              ? (args[args.length - 1] as (...cbArgs: unknown[]) => void)
              : undefined;
          controller.emitted.push({
            event,
            payload: args[0],
            ack: maybeAck,
            timeoutMs,
          });
        },
      }),
      io: {
        on: (event, listener) => {
          const list = managerListeners.get(event) ?? [];
          list.push(listener);
          managerListeners.set(event, list);
        },
        off: (event, listener) => {
          const list = managerListeners.get(event) ?? [];
          managerListeners.set(
            event,
            list.filter((fn) => fn !== listener),
          );
        },
      },
    },
  };

  return controller;
}

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

describe("draft-socket helpers (AUC-RT-01)", () => {
  it("resolveDraftSocketEndpoint extrai origin limpo e preserva path prefix quando NEXT_PUBLIC_API_URL inclui subcaminho", () => {
    const simple = resolveDraftSocketEndpoint("http://localhost:3333");
    assert.deepEqual(simple, { namespaceUrl: "http://localhost:3333/draft" });

    const withPrefix = resolveDraftSocketEndpoint(
      "https://api.thelegacy.gg/api/v1/",
    );
    assert.deepEqual(withPrefix, {
      namespaceUrl: "https://api.thelegacy.gg/draft",
      path: "/api/v1/socket.io",
    });

    const empty = resolveDraftSocketEndpoint("");
    assert.deepEqual(empty, { namespaceUrl: "http://localhost:3333/draft" });
  });

  it("computeClockOffsetFromPing compensa metade do RTT sem aceitar RTT negativo", () => {
    const offset = computeClockOffsetFromPing({
      sentAtMs: 1_000,
      receivedAtMs: 1_100,
      serverNowMs: 2_000,
    });
    assert.equal(offset, 950);

    const clampedRtt = computeClockOffsetFromPing({
      sentAtMs: 2_000,
      receivedAtMs: 1_900,
      serverNowMs: 1_900,
    });
    assert.equal(clampedRtt, 0);
  });

  it("extrai e classifica códigos de erro do servidor de forma determinística", () => {
    assert.equal(
      extractDraftSocketErrorCode({ data: { code: "UNAUTHENTICATED" } }),
      "UNAUTHENTICATED",
    );
    assert.equal(
      extractDraftSocketErrorCode(new Error("RATE_LIMITED")),
      "RATE_LIMITED",
    );
    assert.equal(extractDraftSocketErrorCode("FEDERATION_NOT_FOUND"), "FEDERATION_NOT_FOUND");
    assert.equal(extractDraftSocketErrorCode(new Error("xhr poll error")), null);

    assert.equal(classifyDraftSocketError("FEDERATION_NOT_FOUND"), "fatal");
    assert.equal(classifyDraftSocketError("SEASON_NOT_FOUND"), "fatal");
    assert.equal(classifyDraftSocketError("UNAUTHENTICATED"), "auth");
    assert.equal(classifyDraftSocketError("RATE_LIMITED"), "rate_limited");
    assert.equal(classifyDraftSocketError("HANDSHAKE_FAILED"), "transient");
    assert.equal(classifyDraftSocketError(null), "transient");
  });

  it("computeReconnectBackoffMs cresce exponencialmente com teto e jitter determinístico", () => {
    assert.equal(
      computeReconnectBackoffMs({
        attempt: 0,
        baseDelayMs: 1_000,
        maxDelayMs: 15_000,
        randomValue: 0.5, // multiplicador 1.0
      }),
      1_000,
    );
    assert.equal(
      computeReconnectBackoffMs({
        attempt: 2,
        baseDelayMs: 1_000,
        maxDelayMs: 15_000,
        randomValue: 0.5,
      }),
      4_000,
    );
    assert.equal(
      computeReconnectBackoffMs({
        attempt: 10,
        baseDelayMs: 1_000,
        maxDelayMs: 15_000,
        randomValue: 0, // jitter mínimo 0.75x
      }),
      11_250,
    );
  });
});

describe("createDraftRoomSocket máquina de estados e reconexão (AUC-RT-01)", () => {
  it("aguarda draft:connected antes de marcar connected e enviar draft:ping, e reconcilia status em draft:state_changed", async () => {
    let fake!: FakeSocketController;
    const statuses: DraftSocketConnectionStatus[] = [];
    const offsets: number[] = [];
    const connectedEvents: unknown[] = [];

    const handle = createDraftRoomSocket({
      federationId: "fed-1",
      getAccessToken: () => "jwt-1",
      handlers: {
        onStatusChange: (s) => statuses.push(s),
        onClockOffset: (o) => offsets.push(o),
        onConnected: (ev) => connectedEvents.push(ev),
        onStateChanged: () => undefined,
      },
      runtimeDeps: {
        createSocket: (_url, opts) => {
          fake = createFakeSocketController(opts);
          return fake.socket;
        },
        nowMs: () => 10_000,
        pingIntervalMs: 60_000,
        pingTimeoutMs: 1_000,
      },
    });

    try {
      assert.deepEqual(statuses, ["connecting"]);

      // Socket conecta em nível de transporte: NÃO dispara draft:ping prematuro antes de draft:connected
      fake.setConnected(true);
      fake.trigger("connect");
      assert.equal(fake.emitted.length, 0);
      assert.deepEqual(statuses, ["connecting"]);

      // Servidor conclui join e emite draft:connected com cursor
      fake.trigger("draft:connected", {
        federationId: "fed-1",
        seasonId: "season-1",
        sessionId: "sess-1",
        currentSequence: 5,
        room: "draft:fed-1:season-1",
        serverNowMs: 10_200,
      });
      assert.deepEqual(statuses, ["connecting", "connected"]);
      assert.equal(connectedEvents.length, 1);
      assert.equal(fake.emitted.length, 1);
      assert.equal(fake.emitted[0]?.event, "draft:ping");

      // Se por alguma oscilação o status voltar para reconnecting enquanto o socket ainda recebe eventos, reconcilia
      fake.triggerManager("reconnect_attempt");
      assert.equal(statuses[statuses.length - 1], "reconnecting");
      fake.trigger("draft:state_changed", {
        federationId: "fed-1",
        seasonId: "season-1",
        sessionId: "sess-1",
        sequence: 6,
        action: "pick_made",
        status: "live",
        serverNowMs: 10_250,
      });
      assert.equal(statuses[statuses.length - 1], "connected");

      // syncEvents envia draft:sync e resolve payload
      const syncPromise = handle.syncEvents(5);
      const syncEmit = fake.emitted.find((e) => e.event === "draft:sync");
      assert.ok(syncEmit);
      syncEmit.ack?.(null, {
        ok: true,
        sessionId: "sess-1",
        currentSequence: 6,
        serverNowMs: 10_300,
        events: [],
      });
      const syncRes = await syncPromise;
      assert.equal(syncRes?.currentSequence, 6);
    } finally {
      handle.disconnect();
    }
  });

  it("reconecta automaticamente com backoff após io server disconnect e após HANDSHAKE_FAILED (socket.active === false)", async () => {
    let fake!: FakeSocketController;
    const statuses: DraftSocketConnectionStatus[] = [];

    const handle = createDraftRoomSocket({
      federationId: "fed-1",
      getAccessToken: () => "jwt-1",
      handlers: {
        onStatusChange: (s) => statuses.push(s),
        onClockOffset: () => undefined,
        onConnected: () => undefined,
        onStateChanged: () => undefined,
      },
      runtimeDeps: {
        createSocket: (_url, opts) => {
          fake = createFakeSocketController(opts);
          return fake.socket;
        },
        random: () => 0,
        pingIntervalMs: 60_000,
      },
    });

    try {
      // Simula queda pelo servidor (ex.: restart da API)
      fake.setConnected(false);
      fake.setActive(false);
      fake.trigger("disconnect", "io server disconnect");
      assert.equal(statuses[statuses.length - 1], "reconnecting");

      // Aguarda backoff mínimo (1000ms * 0.75 = 750ms) + margem
      await wait(850);
      assert.equal(fake.connectCalls, 1);

      // Simula falha transitória no middleware (Socket.IO marca active = false)
      fake.setActive(false);
      fake.trigger("connect_error", { data: { code: "HANDSHAKE_FAILED" } });
      assert.equal(statuses[statuses.length - 1], "reconnecting");
    } finally {
      handle.disconnect();
    }
  });

  it("renova JWT via ensureAccessToken em connect_error UNAUTHENTICATED e interrompe em erro fatal FEDERATION_NOT_FOUND", async () => {
    let fake!: FakeSocketController;
    const statuses: DraftSocketConnectionStatus[] = [];
    const fatalCodes: string[] = [];
    let refreshCalls = 0;

    const handle = createDraftRoomSocket({
      federationId: "fed-1",
      getAccessToken: () => "jwt-old",
      ensureAccessToken: async ({ forceRefresh } = {}): Promise<EnsureAccessTokenResult> => {
        if (forceRefresh) {
          refreshCalls += 1;
          return { ok: true, token: "jwt-new", refreshed: true };
        }
        return { ok: true, token: "jwt-old", refreshed: false };
      },
      handlers: {
        onStatusChange: (s) => statuses.push(s),
        onClockOffset: () => undefined,
        onConnected: () => undefined,
        onStateChanged: () => undefined,
        onFatalError: (code) => fatalCodes.push(code),
      },
      runtimeDeps: {
        createSocket: (_url, opts) => {
          fake = createFakeSocketController(opts);
          return fake.socket;
        },
        random: () => 0,
        pingIntervalMs: 60_000,
      },
    });

    try {
      fake.trigger("connect_error", { data: { code: "UNAUTHENTICATED" } });
      await wait(550);
      assert.equal(refreshCalls, 1);
      assert.equal(fake.connectCalls, 1);

      // Erro terminal de tenant para reconexão e notifica onFatalError
      fake.trigger("connect_error", { data: { code: "FEDERATION_NOT_FOUND" } });
      assert.deepEqual(fatalCodes, ["FEDERATION_NOT_FOUND"]);
      assert.equal(statuses[statuses.length - 1], "disconnected");

      // reconnect() manual reabilita tentativa
      handle.reconnect();
      assert.equal(statuses[statuses.length - 1], "connecting");
      assert.equal(fake.connectCalls, 2);
    } finally {
      handle.disconnect();
    }
  });

  it("reage instantaneamente a offline/online e força reconexão em socket zumbi (ping timeout)", async () => {
    let fake!: FakeSocketController;
    let online = true;
    const statuses: DraftSocketConnectionStatus[] = [];
    const windowHandlers = new Map<string, () => void>();
    let recoveredCount = 0;

    const handle = createDraftRoomSocket({
      federationId: "fed-1",
      getAccessToken: () => "jwt-1",
      handlers: {
        onStatusChange: (s) => statuses.push(s),
        onClockOffset: () => undefined,
        onConnected: () => undefined,
        onStateChanged: () => undefined,
        onNetworkRecovered: () => {
          recoveredCount += 1;
        },
      },
      runtimeDeps: {
        createSocket: (_url, opts) => {
          fake = createFakeSocketController(opts);
          return fake.socket;
        },
        isNavigatorOnline: () => online,
        addWindowListener: (type, listener) => {
          windowHandlers.set(type, listener);
          return () => windowHandlers.delete(type);
        },
        pingIntervalMs: 60_000,
        pingTimeoutMs: 500,
      },
    });

    try {
      fake.setConnected(true);
      fake.trigger("draft:connected", {
        federationId: "fed-1",
        seasonId: "season-1",
        room: "draft:fed-1:season-1",
        serverNowMs: Date.now(),
      });
      assert.equal(statuses[statuses.length - 1], "connected");

      // Navegador fica offline -> pausa socket e muda imediatamente para "offline"
      online = false;
      windowHandlers.get("offline")?.();
      assert.equal(statuses[statuses.length - 1], "offline");
      assert.equal(fake.socket.connected, false);

      // Navegador volta online -> sai imediatamente de "offline" para "reconnecting", reconecta e notifica
      online = true;
      windowHandlers.get("online")?.();
      assert.equal(recoveredCount, 1);
      assert.equal(statuses[statuses.length - 1], "reconnecting");
      assert.ok(fake.connectCalls >= 1);

      // Conecta novamente e simula conexão half-open (ping timeout no retorno de aba / heartbeat)
      fake.setConnected(true);
      fake.trigger("draft:connected", {
        federationId: "fed-1",
        seasonId: "season-1",
        room: "draft:fed-1:season-1",
        serverNowMs: Date.now(),
      });
      assert.equal(statuses[statuses.length - 1], "connected");

      // Online com socket aparentemente conectado: sai de "offline" ou dispara probe de ping
      const prevEmits = fake.emitted.length;
      const prevConnects = fake.connectCalls;
      windowHandlers.get("online")?.();
      assert.equal(fake.emitted.length, prevEmits + 1);

      // Timeout no probe de ping detecta zumbi e força ciclo limpo de reconexão
      const probeEmit = fake.emitted[fake.emitted.length - 1];
      probeEmit?.ack?.(new Error("operation has timed out"));
      await wait(30);
      assert.equal(statuses[statuses.length - 1], "reconnecting");
      assert.ok(fake.connectCalls > prevConnects);
    } finally {
      handle.disconnect();
    }
  });

  it("timeout de handshakeAck sem draft:connected força reconexão (nunca marca falso connected) e auth(cb) respeita unauthenticated/dispose", async () => {
    let fake!: FakeSocketController;
    const statuses: DraftSocketConnectionStatus[] = [];

    const handle = createDraftRoomSocket({
      federationId: "fed-1",
      getAccessToken: () => "jwt-1",
      handlers: {
        onStatusChange: (s) => statuses.push(s),
        onClockOffset: () => undefined,
        onConnected: () => undefined,
        onStateChanged: () => undefined,
      },
      runtimeDeps: {
        createSocket: (_url, opts) => {
          fake = createFakeSocketController(opts);
          return fake.socket;
        },
        pingIntervalMs: 60_000,
        handshakeAckTimeoutMs: 40,
      },
    });

    try {
      // Transporte conectou, mas servidor nunca enviou `draft:connected`
      fake.setConnected(true);
      fake.trigger("connect");
      await wait(80);
      // Nunca promoveu para "connected"; forçou ciclo limpo de reconexão
      assert.equal(statuses.includes("connected"), false);
      assert.equal(statuses[statuses.length - 1], "reconnecting");
      assert.ok(fake.connectCalls >= 1);
    } finally {
      handle.disconnect();
    }

    // Cenário 2: auth(cb) recebendo `unauthenticated` para terminalmente sem enviar token vazio
    let fake2!: FakeSocketController;
    const statuses2: DraftSocketConnectionStatus[] = [];
    let cbCalled = false;

    const handle2 = createDraftRoomSocket({
      federationId: "fed-1",
      getAccessToken: () => null,
      ensureAccessToken: async () => ({
        ok: false,
        reason: "unauthenticated",
      }),
      handlers: {
        onStatusChange: (s) => statuses2.push(s),
        onClockOffset: () => undefined,
        onConnected: () => undefined,
        onStateChanged: () => undefined,
      },
      runtimeDeps: {
        createSocket: (_url, opts) => {
          fake2 = createFakeSocketController(opts);
          return fake2.socket;
        },
        pingIntervalMs: 60_000,
      },
    });

    try {
      fake2.authFn?.(() => {
        cbCalled = true;
      });
      await wait(20);
      assert.equal(cbCalled, false);
      assert.equal(statuses2[statuses2.length - 1], "disconnected");
    } finally {
      handle2.disconnect();
    }
  });
});
