import { createElement, lazy, useState, type ComponentType, type ReactElement } from "react";

export interface LazyRoute {
  (): ReactElement;
  /** Fetch the page's code ahead of time (main.tsx does this for the address the visit lands on). */
  preload(): Promise<void>;
}

/**
 * A page whose code loads when it's first needed, so the first visit downloads only the pages it
 * shows. A page whose code is already here renders straight away, without a Suspense fallback: main.tsx
 * preloads the landing page's code before the first render, so the pre-rendered page on screen is
 * replaced by the same page rather than by an empty one.
 */
export function lazyRoute(load: () => Promise<ComponentType>): LazyRoute {
  let loaded: ComponentType | null = null;
  let pending: Promise<ComponentType> | null = null;
  const get = () =>
    (pending ??= load().then(
      (component) => (loaded = component),
      (error: unknown) => {
        pending = null;
        throw error;
      },
    ));
  const Lazy = lazy(() => get().then((component) => ({ default: component })));
  function Route() {
    // Decided once per mount, so a page never switches from the lazy wrapper to itself (a remount).
    const [ready] = useState(() => loaded);
    return ready ? createElement(ready) : createElement(Lazy);
  }
  Route.preload = () => get().then(() => {});
  return Route;
}
