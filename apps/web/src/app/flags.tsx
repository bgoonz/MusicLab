import { useEffect, useState } from "react";
import { afterStartup } from "../services/after-startup";
import type { Flags } from "../services/moderation";
import { useServices } from "./services";

let cache: Flags = {};

/** A flag as last loaded on this page (outside React); `fallback` until flags have loaded. */
export function cachedFlag(name: string, fallback = false): boolean {
  return name in cache ? cache[name]! : fallback;
}

/** Read a feature flag set on the admin page; `fallback` until it loads or when it isn't set. */
export function useFlag(name: string, fallback = false): boolean {
  const { loadDb, publicDocs } = useServices();
  const [flags, setFlags] = useState<Flags>(cache);
  // Listening may open a Firestore channel; it waits until the page is on screen (unfinished features
  // stay hidden until then, as they do while the flags load).
  useEffect(() => {
    if (!loadDb) return;
    let active = true;
    let stop: (() => void) | undefined;
    const follow = (next: Flags) => {
      cache = next;
      setFlags(next);
    };
    const cancel = afterStartup(() => {
      if (publicDocs) {
        stop = publicDocs.watch("flags/public", (data) =>
          follow((data?.flags as Flags | undefined) ?? {}),
        );
        return;
      }
      void Promise.all([loadDb(), import("../services/moderation")])
        .then(([db, { watchFlags }]) => {
          if (active) stop = watchFlags(db, follow);
        })
        .catch(() => {});
    });
    return () => {
      active = false;
      cancel();
      stop?.();
    };
  }, [loadDb, publicDocs]);
  return name in flags ? flags[name]! : fallback;
}
