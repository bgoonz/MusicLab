import { withRetry } from "@practice-lab/protocol";

/** Waits between tries: long enough for a hiccup to pass, short beside a build. */
const WAITS_MS = [2_000, 5_000, 10_000];

/**
 * A read from the live site that the build can't do without (prerender-snapshots.ts): tried again a few
 * times, then the build stops. Carrying on without it would publish the site without what it says.
 */
export async function liveRead<T>(
  what: string,
  read: () => Promise<T>,
  failed: (value: T) => boolean,
  sleep?: (ms: number) => Promise<void>,
): Promise<T> {
  const value = await withRetry(
    { waitsMs: WAITS_MS, limitMs: Infinity, jitter: 0, evenOffline: true },
    read,
    { again: failed, ...(sleep ? { sleep } : {}) },
  );
  if (failed(value))
    throw new Error(
      `Couldn't read ${what} from the live site, so the build stopped. Build again.`,
    );
  return value;
}

/** Whether the Community page's HTML lists its tools, or says there are none: the list was read. */
export const communityRead = (html: string) =>
  /href="\/community\/[\w-]+"/.test(html) ||
  html.includes("Nobody has published a tool yet.");
