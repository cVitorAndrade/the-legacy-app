import { Window } from "happy-dom";

interface InstalledTestDom {
  window: Window;
  setUrl: (url: string) => void;
  teardown: () => Promise<void>;
}

const GLOBAL_KEYS = [
  "window",
  "document",
  "navigator",
  "location",
  "HTMLElement",
  "HTMLInputElement",
  "HTMLButtonElement",
  "HTMLFormElement",
  "SVGElement",
  "Element",
  "Node",
  "NodeFilter",
  "DocumentFragment",
  "DOMException",
  "Text",
  "Event",
  "CustomEvent",
  "MouseEvent",
  "KeyboardEvent",
  "FocusEvent",
  "MutationObserver",
  "getComputedStyle",
  "requestAnimationFrame",
  "cancelAnimationFrame",
] as const;

export function installTestDom(
  initialUrl = "https://thelegacy.local/login",
): InstalledTestDom {
  const domWindow = new Window({ url: initialUrl });
  const target = globalThis as unknown as Record<string, unknown>;
  const previousDescriptors = new Map<
    string,
    PropertyDescriptor | undefined
  >();

  for (const key of GLOBAL_KEYS) {
    previousDescriptors.set(
      key,
      Object.getOwnPropertyDescriptor(globalThis, key),
    );
    const value =
      key === "window"
        ? domWindow
        : (domWindow as unknown as Record<string, unknown>)[key];
    Object.defineProperty(globalThis, key, {
      configurable: true,
      writable: true,
      value,
    });
  }

  previousDescriptors.set(
    "ResizeObserver",
    Object.getOwnPropertyDescriptor(globalThis, "ResizeObserver"),
  );
  if (typeof target.ResizeObserver === "undefined") {
    class MockResizeObserver {
      observe() {}
      unobserve() {}
      disconnect() {}
    }
    Object.defineProperty(globalThis, "ResizeObserver", {
      configurable: true,
      writable: true,
      value: MockResizeObserver,
    });
  }

  target.IS_REACT_ACT_ENVIRONMENT = true;

  return {
    window: domWindow,
    setUrl: (url: string) => {
      domWindow.happyDOM.setURL(url);
    },
    teardown: async () => {
      await domWindow.happyDOM.close();
      for (const [key, descriptor] of previousDescriptors.entries()) {
        if (descriptor) {
          Object.defineProperty(globalThis, key, descriptor);
        } else {
          delete target[key];
        }
      }
    },
  };
}
