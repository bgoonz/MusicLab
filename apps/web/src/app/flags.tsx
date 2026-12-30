import { useEffect, useState } from "react";
import { afterStartup } from "../services/after-startup";
import type { Flags } from "../services/moderation";
import { useServices } from "./services";

let cache: Flags = {};
let loaded = false;
const arrivals = new Set<() => void>();

/**
 * Whether the flags have come on this page. Until then a flag that is on looks off. No flags at all is what
 * `watchFlags` gives offline and after an error too, so that isn't an answer.
 */
export const flagsLoaded = () => loaded;
export function onFlagsLoaded(listener: () => void): () => void {
  arrivals.add(listener);
  return () => arrivals.delete(listener);
}

/** A flag as last loaded on this page (outside React); `fallback` until flags have loaded. */
export function cachedFlag(name: string, fallback = false): boolean {
  return name in cache ? cache[name]! : fallback;
}

/** Read a feature flag set on the admin page; `fallback` until it loads or when it isn't set. */
export function useFlag(name: string, fallback = false): boolean {
  const { loadDb } = useServices();
  const [flags, setFlags] = useState<Flags>(cache);
  // Listening opens a Firestore channel; it waits until the page is on screen (unfinished features
  // stay hidden until then, as they do while the flags load).
  useEffect(() => {
    if (!loadDb) return;
    let active = true;
    let stop: (() => void) | undefined;
    const cancel = afterStartup(() => {
      void Promise.all([loadDb(), import("../services/moderation")])
        .then(([db, { watchFlags }]) => {
          if (active)
            stop = watchFlags(db, (next) => {
              cache = next;
              setFlags(next);
              const known = Object.keys(next).length > 0;
              if (known === loaded) return;
              loaded = known;
              for (const listener of arrivals) listener();
            });
        })
        .catch(() => {});
    });
    return () => {
      active = false;
      cancel();
      stop?.();
    };
  }, [loadDb]);
  return name in flags ? flags[name]! : fallback;
}
