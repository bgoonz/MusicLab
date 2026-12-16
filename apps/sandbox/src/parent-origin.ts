/**
 * Saying "ready" to the app before it has spoken (S-7 of professionalization pass 3). The page knows only
 * which app origins may embed it; posting to each in turn made the browser log a failed message for every
 * one that isn't the parent (three on every tool page). The parent's origin is in
 * `location.ancestorOrigins` (Chromium and WebKit): when it is an allowed one, post only there. Otherwise
 * (Firefox has no ancestorOrigins), or when the browser can't post to it (Safari can't parse the iOS app's
 * capacitor://localhost), each allowed origin is tried as before; only the real parent receives it.
 */

/** The embedding page's origin, when the browser says and it is allowed; else null. */
export function parentOrigin(
  allowed: ReadonlySet<string>,
  ancestors: ArrayLike<string> | undefined = globalThis.location
    ?.ancestorOrigins,
): string | null {
  const first = ancestors?.[0];
  return first && allowed.has(first) ? first : null;
}

/** What a message is posted to: the parent window (tests pass a stand-in). */
export interface PostTarget {
  postMessage(message: unknown, targetOrigin: string): void;
}

/** Post to the parent at `origin`; false when the browser refused (an origin it can't parse). */
export function postTo(
  message: unknown,
  origin: string,
  target: PostTarget = window.parent,
): boolean {
  try {
    target.postMessage(message, origin);
    return true;
  } catch {
    // Not a host this browser can be embedded by.
    return false;
  }
}

/** Post to the parent before it has spoken: to its own origin when known, else to each allowed one. */
export function postToParent(
  message: unknown,
  allowed: ReadonlySet<string>,
  target: PostTarget = window.parent,
  ancestors?: ArrayLike<string>,
) {
  const origin = parentOrigin(
    allowed,
    ancestors ?? globalThis.location?.ancestorOrigins,
  );
  if (origin && postTo(message, origin, target)) return;
  for (const each of allowed)
    if (each !== origin) postTo(message, each, target);
}
