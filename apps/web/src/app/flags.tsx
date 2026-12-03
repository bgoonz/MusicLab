import { useEffect, useState } from "react";
import { afterStartup } from "../services/after-startup";
import { watchFlags, type Flags } from "../services/moderation";
import { useServices } from "./services";

let cache: Flags = {};

/** Read a feature flag set on the admin page; `fallback` until it loads or when it isn't set. */
export function useFlag(name: string, fallback = false): boolean {
  const { db } = useServices();
  const [flags, setFlags] = useState<Flags>(cache);
  // Listening opens a Firestore channel; it waits until the page is on screen (unfinished features
  // stay hidden until then, as they do while the flags load).
  useEffect(() => {
    if (!db) return;
    let stop: (() => void) | undefined;
    const cancel = afterStartup(() => { stop = watchFlags(db, (next) => { cache = next; setFlags(next); }); });
    return () => {
      cancel();
      stop?.();
    };
  }, [db]);
  return name in flags ? flags[name]! : fallback;
}
