import { apiFetch } from "@practice-lab/protocol";
import { fromRestFields, restBase, type CommunityRest } from "./firestore-rest";

/**
 * The few public documents every page follows (the site's banners, the feature flags, the hidden templates) and
 * the anonymous counters, by Firestore's REST API. The Firestore client is 142 KB, and these were all that a
 * visitor who isn't signed in needed it for on most pages. Signed in, the client is there anyway and the pages
 * listen through it, as they always did.
 *
 * Kept current as the update banner is: read again on coming back to the tab, and every few minutes while it
 * is on screen. All the documents wanted go in one request.
 */

/** A document's fields, or null when it doesn't exist. Not called when it couldn't be read: keep what you had. */
type Listener = (data: Record<string, unknown> | null) => void;

const EVERY_MS = 5 * 60_000;
/** Coming back to the tab reads again, unless it was read this recently. */
const FRESH_MS = 30_000;

export class PublicDocs {
  #listeners = new Map<string, Set<Listener>>();
  #last = new Map<string, Record<string, unknown> | null>();
  #timer: number | null = null;
  #asked = -Infinity;
  #queued = false;

  constructor(private readonly rest: CommunityRest) {}

  /** Follow `collection/document`: `listener` gets it soon, then again after each read. Returns a stop. */
  watch(path: string, listener: Listener): () => void {
    let set = this.#listeners.get(path);
    if (!set) this.#listeners.set(path, (set = new Set()));
    set.add(listener);
    if (this.#last.has(path)) listener(this.#last.get(path)!);
    else this.#readSoon();
    if (this.#timer === null) {
      this.#timer = window.setInterval(() => {
        if (document.visibilityState === "visible") void this.read();
      }, EVERY_MS);
      document.addEventListener("visibilitychange", this.#onVisible);
    }
    return () => {
      set.delete(listener);
      if (!set.size) this.#listeners.delete(path);
      if (this.#listeners.size || this.#timer === null) return;
      window.clearInterval(this.#timer);
      this.#timer = null;
      document.removeEventListener("visibilitychange", this.#onVisible);
    };
  }

  #onVisible = () => {
    if (
      document.visibilityState === "visible" &&
      performance.now() - this.#asked > FRESH_MS
    )
      void this.read();
  };

  /** The page's parts start following together: one request for them all. */
  #readSoon() {
    if (this.#queued) return;
    this.#queued = true;
    window.setTimeout(() => {
      this.#queued = false;
      void this.read();
    }, 0);
  }

  async read(): Promise<void> {
    const paths = [...this.#listeners.keys()];
    if (!paths.length) return;
    this.#asked = performance.now();
    try {
      const found = await readDocs(this.rest, paths);
      for (const [path, data] of found) {
        this.#last.set(path, data);
        for (const listener of this.#listeners.get(path) ?? []) listener(data);
      }
    } catch {
      // Offline or blocked: everyone keeps what they had until the next read.
    }
  }
}

/** These documents as they are now: each one's fields, or null where there is none. */
export async function readDocs(
  rest: CommunityRest,
  paths: readonly string[],
): Promise<Map<string, Record<string, unknown> | null>> {
  const base = restBase(rest);
  const prefix = `${base.replace(/^https?:\/\/[^/]+\/v1\//, "")}/`;
  // Nobody waits for it, but the next read is minutes away.
  const answer = await apiFetch(
    "quiet",
    `${base}:batchGet`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ documents: paths.map((path) => prefix + path) }),
    },
    { fetch: rest.fetch, timeoutMs: 15_000 },
  );
  if (!answer.ok) throw new Error(`Firestore answered ${answer.status}.`);
  const rows = (await answer.json()) as {
    found?: { name: string; fields?: Record<string, unknown> };
    missing?: string;
  }[];
  return new Map(
    rows.flatMap(({ found, missing }) => {
      const name = found?.name ?? missing;
      if (!name?.startsWith(prefix)) return [];
      return [
        [
          name.slice(prefix.length),
          found ? fromRestFields(found.fields) : null,
        ],
      ] as const;
    }),
  );
}

/** Add to a document's counters, making it if it isn't there: setDoc with increments and merge, as the client writes it. */
export async function addToCounters(
  rest: CommunityRest,
  path: string,
  changes: ReadonlyMap<string, number>,
): Promise<void> {
  const base = restBase(rest);
  // Never sent twice: it would count twice.
  const answer = await apiFetch(
    "never",
    `${base}:commit`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        writes: [
          {
            update: {
              name: `${base.replace(/^https?:\/\/[^/]+\/v1\//, "")}/${path}`,
              fields: {},
            },
            updateMask: { fieldPaths: [] },
            updateTransforms: [...changes].map(([fieldPath, by]) => ({
              fieldPath,
              increment: { integerValue: String(by) },
            })),
          },
        ],
      }),
      // Counts are written as the page closes too.
      keepalive: true,
    },
    { fetch: rest.fetch },
  );
  if (!answer.ok) throw new Error(`Firestore answered ${answer.status}.`);
}
