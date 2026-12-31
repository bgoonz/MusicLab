import { useEffect, useState } from "react";
import { afterStartup } from "../services/after-startup";
import type { Flags } from "../services/community/moderation";
import { useServices, type Services } from "./services";

/**
 * The flags as last read on this device. They are read after the page has started, too late for a tool or a
 * shared link opened directly, so a page starts from these until the real answer, which replaces them all.
 */
const LAST_KEY = "practice-lab:last-flags";

function lastRead(): Flags | null {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(LAST_KEY) ?? "null");
    return saved && typeof saved === "object" && !Array.isArray(saved)
      ? Object.fromEntries(
          Object.entries(saved).filter(
            (flag): flag is [string, boolean] => typeof flag[1] === "boolean",
          ),
        )
      : null;
  } catch {
    return null;
  }
}

const last = lastRead();
let cache: Flags = last ?? {};
let known = last !== null;

/** Whether the flags have been read, now or before on this device. Until then none is known to be off. */
export const flagsKnown = () => known;

/** A flag as last loaded (outside React); `fallback` until flags have loaded once on this device. */
export function cachedFlag(name: string, fallback = false): boolean {
  return name in cache ? cache[name]! : fallback;
}

/** Follow the flags: by a plain request for someone not signed in, else through the database. Returns a stop. */
export function followFlags(
  {
    loadDb,
    publicDocs,
  }: {
    loadDb: NonNullable<Services["loadDb"]>;
    publicDocs: Pick<NonNullable<Services["publicDocs"]>, "watch"> | null;
  },
  onChange: (flags: Flags) => void,
): () => void {
  const follow = (next: Flags) => {
    cache = next;
    known = true;
    try {
      localStorage.setItem(LAST_KEY, JSON.stringify(next));
    } catch {
      // Storage full or blocked: the next page waits for the flags, as a first visit does. An older answer
      // left there would switch a feature on that has been switched off since.
      try {
        localStorage.removeItem(LAST_KEY);
      } catch {
        // Nothing can be kept here at all.
      }
    }
    onChange(next);
  };
  if (publicDocs)
    return publicDocs.watch("flags/public", (data) =>
      follow((data?.flags as Flags | undefined) ?? {}),
    );
  let active = true;
  let stop: (() => void) | undefined;
  void Promise.all([loadDb(), import("../services/community/moderation")])
    .then(([db, { watchFlags }]) => {
      if (active) stop = watchFlags(db, follow);
    })
    .catch(() => {});
  return () => {
    active = false;
    stop?.();
  };
}

/** Read a feature flag set on the admin page: as last read here until it loads; `fallback` when it isn't set. */
export function useFlag(name: string, fallback = false): boolean {
  const { loadDb, publicDocs } = useServices();
  const [flags, setFlags] = useState<Flags>(cache);
  // Listening may open a Firestore channel; it waits until the page is on screen (until then a feature is
  // shown or hidden as it was when the flags were last read here).
  useEffect(() => {
    if (!loadDb) return;
    let stop: (() => void) | undefined;
    const cancel = afterStartup(() => {
      stop = followFlags({ loadDb, publicDocs }, setFlags);
    });
    return () => {
      cancel();
      stop?.();
    };
  }, [loadDb, publicDocs]);
  return name in flags ? flags[name]! : fallback;
}
