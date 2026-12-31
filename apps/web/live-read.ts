import { withRetry } from "@practice-lab/protocol";

/** Waits between tries: long enough for a hiccup to pass, short beside a build. */
const WAITS_MS = [2_000, 5_000, 10_000];

/** A live read that ran out of tries. */
export class UnreadError extends Error {}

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
    throw new UnreadError(
      `Couldn't read ${what} from the live site, so the build stopped. Build again.`,
    );
  return value;
}

/** Whether the Community page's HTML lists its tools, or says there are none: the list was read. */
export const communityRead = (html: string) =>
  /href="\/community\/[\w-]+"/.test(html) ||
  html.includes("Nobody has published a tool yet.");

/** Whether a Community tool's page was still waiting for its tool, or couldn't read it. */
export const communityToolUnread = (html: string) =>
  html.includes('data-testid="community-tool-loading"');

/** Whether it says the tool was unpublished since the list was read. */
export const communityToolGone = (html: string) =>
  html.includes("This tool isn't published any more.");
