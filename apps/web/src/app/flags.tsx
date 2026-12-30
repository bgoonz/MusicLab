import { useEffect, useState } from "react";
import { afterStartup } from "../services/after-startup";
import type { Flags } from "../services/community/moderation";
import { useServices, type Services } from "./services";

let cache: Flags = {};
let loaded = false;
const arrivals = new Set<() => void>();

/**
 * Whether the flags have come on this page. Until then a flag that is on looks off. A read that failed isn't an
 * answer: signed out, nothing is said then; signed in, `watchFlags` gives no flags at all, offline too.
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

function arrived(next: Flags) {
  cache = next;
  const known = Object.keys(next).length > 0;
  if (known === loaded) return;
  loaded = known;
  for (const listener of arrivals) listener();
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
    arrived(next);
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

/** Read a feature flag set on the admin page; `fallback` until it loads or when it isn't set. */
export function useFlag(name: string, fallback = false): boolean {
  const { loadDb, publicDocs } = useServices();
  const [flags, setFlags] = useState<Flags>(cache);
  // Listening may open a Firestore channel; it waits until the page is on screen (unfinished features
  // stay hidden until then, as they do while the flags load).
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
