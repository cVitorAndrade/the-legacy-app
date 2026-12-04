import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { createFormTooltipController } from "./recent-form-tooltip-controller";

function createFakeClock() {
  let currentTime = 1_000;
  let nextHandle = 1;
  const tasks = new Map<number, { fn: () => void; runAt: number }>();

  return {
    now: () => currentTime,
    schedule: (fn: () => void, ms: number) => {
      const id = nextHandle++;
      tasks.set(id, { fn, runAt: currentTime + ms });
      return id as unknown as ReturnType<typeof setTimeout>;
    },
    cancel: (handle: ReturnType<typeof setTimeout>) => {
      tasks.delete(handle as unknown as number);
    },
    advance: (ms: number) => {
      currentTime += ms;
      for (const [id, task] of Array.from(tasks.entries())) {
        if (task.runAt <= currentTime) {
          tasks.delete(id);
          task.fn();
        }
      }
    },
    pendingCount: () => tasks.size,
  };
}

describe("createFormTooltipController", () => {
  it("delays first open, switches immediately to neighboring badges, and ignores stale leaves", () => {
    const clock = createFakeClock();
    const controller = createFormTooltipController({
      openDelayMs: 120,
      closeGraceMs: 70,
      skipDelayWindowMs: 300,
      now: clock.now,
      schedule: clock.schedule,
      cancel: clock.cancel,
    });

    // Primeiro hover aguarda o delay
    controller.enter("m1");
    assert.equal(controller.getSnapshot(), null);
    clock.advance(119);
    assert.equal(controller.getSnapshot(), null);
    clock.advance(1);
    assert.equal(controller.getSnapshot(), "m1");

    // Passou o mouse de m1 para m2 (m2 entra antes ou depois do leave de m1): troca imediata!
    controller.enter("m2");
    assert.equal(controller.getSnapshot(), "m2");

    // Leave atrasado de m1 NÃO pode fechar m2
    controller.leave("m1");
    clock.advance(100);
    assert.equal(controller.getSnapshot(), "m2");

    // Leave de m2 seguido de enter em m3 dentro do grace period troca direto para m3 sem piscar
    controller.leave("m2");
    clock.advance(30);
    assert.equal(controller.getSnapshot(), "m2");
    controller.enter("m3");
    assert.equal(controller.getSnapshot(), "m3");
    clock.advance(100);
    assert.equal(controller.getSnapshot(), "m3");

    // Leave de m3 fecha após closeGraceMs
    controller.leave("m3");
    clock.advance(70);
    assert.equal(controller.getSnapshot(), null);

    // Novo enter dentro da janela skipDelayWindowMs abre instantaneamente
    clock.advance(100);
    controller.enter("m4");
    assert.equal(controller.getSnapshot(), "m4");

    // Escape / closeAll fecha imediatamente e limpa timers
    controller.closeAll();
    assert.equal(controller.getSnapshot(), null);
    assert.equal(clock.pendingCount(), 0);

    controller.dispose();
  });
});
