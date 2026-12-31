import type { ReactElement } from "react";

/**
 * Runs one hook or component without a browser, for tests of what it does over time (vitest runs in Node
 * here, with no DOM). Use it as the module's React:
 *
 * vi.mock("react", async (original) => ({
 *   ...(await original<typeof import("react")>()),
 *   ...(await import("../testing/mini-react")).hooks,
 * }));
 *
 * Only the mounted hook or component runs. The elements it returns stay elements: `find` looks one up, and
 * the test calls its props (`onClick`, `onChange`).
 */

type Cleanup = void | (() => void);
interface EffectSlot {
  deps?: readonly unknown[];
  cleanup?: Cleanup;
}

let slots: unknown[] = [];
let at = 0;
let dirty = false;
let effects: (() => void)[] = [];

const same = (a?: readonly unknown[], b?: readonly unknown[]) =>
  Boolean(
    a && b && a.length === b.length && a.every((x, i) => Object.is(x, b[i])),
  );

function slot<T>(create: () => T): T {
  const i = at++;
  if (!(i in slots)) slots[i] = create();
  return slots[i] as T;
}

type SetState<T> = (next: T | ((now: T) => T)) => void;

function useState<T>(initial?: T | (() => T)): [T, SetState<T>] {
  const kept = slot(() => {
    const state = {
      value: (typeof initial === "function"
        ? (initial as () => T)()
        : initial) as T,
      set: ((next) => {
        const value =
          typeof next === "function"
            ? (next as (now: T) => T)(state.value)
            : next;
        if (Object.is(value, state.value)) return;
        state.value = value;
        dirty = true;
      }) as SetState<T>,
    };
    return state;
  });
  return [kept.value, kept.set];
}

function memo<T>(make: () => T, deps?: readonly unknown[]): T {
  const kept = slot<{ value?: T; deps?: readonly unknown[] }>(() => ({}));
  if (!same(kept.deps, deps)) {
    kept.value = make();
    kept.deps = deps;
  }
  return kept.value as T;
}

function useEffect(effect: () => Cleanup, deps?: readonly unknown[]) {
  const kept = slot<EffectSlot>(() => ({}));
  if (same(kept.deps, deps)) return;
  kept.deps = deps;
  effects.push(() => {
    if (typeof kept.cleanup === "function") kept.cleanup();
    kept.cleanup = effect();
  });
}

export const hooks = {
  useState,
  useMemo: memo,
  useEffect,
  useLayoutEffect: useEffect,
  useRef: <T>(current: T) => slot(() => ({ current })),
  useCallback: <T>(callback: T, deps?: readonly unknown[]) =>
    memo(() => callback, deps),
  useId: () => slot(() => `id-${at}`),
  /** Drawn again by the test (`render`) after the store changes. */
  useSyncExternalStore: <T>(_subscribe: unknown, snapshot: () => T) =>
    snapshot(),
  useContext: <T>(context: unknown) =>
    (context as { _currentValue: T })._currentValue,
};

/** Mounts `run` (one at a time). `settle` waits for promises, then renders until nothing changes. */
export function mount<T>(run: () => T) {
  slots = [];
  effects = [];
  let result: T;
  const render = () => {
    for (let i = 0; i < 25; i++) {
      dirty = false;
      at = 0;
      result = run();
      const ready = effects;
      effects = [];
      for (const effect of ready) effect();
      if (!dirty) return;
    }
    throw new Error("It never stops rendering.");
  };
  render();
  return {
    /** What the last render returned. */
    get result() {
      return result;
    },
    render,
    /** Closes it: every effect cleans up. */
    unmount() {
      for (const kept of slots as (EffectSlot | null)[])
        if (typeof kept?.cleanup === "function") kept.cleanup();
    },
    async settle() {
      do {
        if (dirty) render();
        await new Promise((resolve) => setTimeout(resolve, 0));
      } while (dirty);
    },
  };
}

type AnyElement = ReactElement<Record<string, unknown>>;

/** The first element under `root` that matches, looking through every prop that holds elements. */
export function find(
  root: unknown,
  matches: (element: AnyElement) => boolean,
): AnyElement | null {
  if (Array.isArray(root)) {
    for (const child of root) {
      const found = find(child, matches);
      if (found) return found;
    }
    return null;
  }
  if (!root || typeof root !== "object" || !("props" in root)) return null;
  const element = root as AnyElement;
  if (matches(element)) return element;
  for (const value of Object.values(element.props)) {
    const found = find(value, matches);
    if (found) return found;
  }
  return null;
}
