export interface FormTooltipController {
  getSnapshot: () => string | null;
  subscribe: (listener: () => void) => () => void;
  enter: (id: string) => void;
  enterImmediate: (id: string) => void;
  leave: (id: string) => void;
  toggle: (id: string) => void;
  closeAll: () => void;
  dispose: () => void;
}

export interface FormTooltipControllerOptions {
  openDelayMs?: number;
  closeGraceMs?: number;
  skipDelayWindowMs?: number;
  now?: () => number;
  schedule?: (fn: () => void, ms: number) => ReturnType<typeof setTimeout>;
  cancel?: (handle: ReturnType<typeof setTimeout>) => void;
}

/**
 * Controlador determinístico de tooltip compartilhado por tabela/grid.
 * Garante troca imediata (0ms) ao mover o cursor entre badges vizinhos,
 * sem sofrer com safe-polygon ou corrida entre pointerleave/pointerenter.
 */
export function createFormTooltipController(
  options: FormTooltipControllerOptions = {},
): FormTooltipController {
  const openDelayMs = options.openDelayMs ?? 120;
  const closeGraceMs = options.closeGraceMs ?? 70;
  const skipDelayWindowMs = options.skipDelayWindowMs ?? 300;
  const now = options.now ?? (() => Date.now());
  const schedule = options.schedule ?? ((fn, ms) => setTimeout(fn, ms));
  const cancel = options.cancel ?? ((handle) => clearTimeout(handle));

  let activeId: string | null = null;
  let lastClosedAt = Number.NEGATIVE_INFINITY;
  let openTimer: ReturnType<typeof setTimeout> | null = null;
  let closeTimer: ReturnType<typeof setTimeout> | null = null;
  const listeners = new Set<() => void>();

  const notify = () => {
    for (const listener of listeners) {
      listener();
    }
  };

  const clearOpenTimer = () => {
    if (openTimer !== null) {
      cancel(openTimer);
      openTimer = null;
    }
  };

  const clearCloseTimer = () => {
    if (closeTimer !== null) {
      cancel(closeTimer);
      closeTimer = null;
    }
  };

  const setActive = (nextId: string | null) => {
    if (activeId === nextId) return;
    if (activeId !== null && nextId === null) {
      lastClosedAt = now();
    }
    activeId = nextId;
    notify();
  };

  const enterImmediate = (id: string) => {
    clearOpenTimer();
    clearCloseTimer();
    setActive(id);
  };

  const enter = (id: string) => {
    clearCloseTimer();
    clearOpenTimer();

    // Se já existe um tooltip aberto ou acabou de fechar na janela de skipDelay, troca instantaneamente
    const withinSkipWindow =
      activeId !== null || now() - lastClosedAt <= skipDelayWindowMs;
    if (withinSkipWindow || openDelayMs <= 0) {
      setActive(id);
      return;
    }

    openTimer = schedule(() => {
      openTimer = null;
      setActive(id);
    }, openDelayMs);
  };

  const leave = (id: string) => {
    clearOpenTimer();
    // Ignora leave atrasado de um item que já não é o ativo
    if (activeId !== id) return;

    clearCloseTimer();
    if (closeGraceMs <= 0) {
      setActive(null);
      return;
    }

    closeTimer = schedule(() => {
      closeTimer = null;
      if (activeId === id) {
        setActive(null);
      }
    }, closeGraceMs);
  };

  const toggle = (id: string) => {
    clearOpenTimer();
    clearCloseTimer();
    setActive(activeId === id ? null : id);
  };

  const closeAll = () => {
    clearOpenTimer();
    clearCloseTimer();
    setActive(null);
  };

  const dispose = () => {
    clearOpenTimer();
    clearCloseTimer();
    listeners.clear();
  };

  return {
    getSnapshot: () => activeId,
    subscribe: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    enter,
    enterImmediate,
    leave,
    toggle,
    closeAll,
    dispose,
  };
}
