import type { Thought } from "@practice-lab/protocol";
import type { CreditLedger } from "../credits/ledger";
import {
  INTERRUPTED,
  RUN_RESULT_KEEP_MS,
  type FreeStore,
  type RunKind,
} from "./store";

/**
 * Builds that outlive their page (docs/plans/ai-and-money/builds-outlive-the-page.md). Cloudflare gives a request about
 * 30 seconds after its browser has gone, too little for a build of minutes. So a build is handed to a
 * Durable Object of its own, named after the account and the run id, and runs there through the very same
 * code: the Worker's app, its run engine, D1. Work under way keeps a Durable Object in memory for up to 15
 * minutes with nobody connected (compatibility date 2026-10-01 and later), and a run is stopped after 12.
 *
 * An open page still reads the build's events, passed on by the Worker. If the object is stopped half-way
 * (a crash, or a deploy that couldn't wait), its alarm starts it again, finds a run that isn't in memory,
 * and releases what it held. It never starts the build again: that would pay for it twice.
 */

/** What a free run holds: the account's slot and part of the month's budget. */
export interface HeldFree {
  paid: false;
  id: string;
  uid: string;
  kind: RunKind;
  period: string;
  reserveMicro: number;
}
/** What a paid run holds: credit. */
export interface HeldPaid {
  paid: true;
  id: string;
  uid: string;
}
/** What a build from the monthly pool holds: nothing to release. Unsettled, it goes on counting in full (build-pool/store.ts). */
export interface HeldPool {
  pool: true;
  uid: string;
}
export type HostedRun = (HeldFree | HeldPaid | HeldPool) & { runId: string };

/** What the run engine uses of the Durable Object it runs in. */
export interface RunHost {
  /** The run has its slot or its hold, and is about to start. */
  began(run: HostedRun): Promise<void>;
  /** How often the run looks in D1 for a cancel or a newer request. */
  checkMs: number;
  /** Called when the person cancels, so that look comes at once. */
  onCancel(look: () => void): void;
  /** What the model was just thinking (already filtered), for a page that comes back. */
  thought(thought: Thought): void;
}

/** What the Worker's request uses to hand a build over. */
export interface HandOver {
  on(uid: string): boolean;
  /** The build's answer, or null when it couldn't be handed over and nothing began. */
  build(uid: string, runId: string, request: Request): Promise<Response | null>;
  cancel(uid: string, runId: string): Promise<void>;
  /** The last things a running build's model was thinking; none when it can't say. */
  thinking(uid: string, runId: string): Promise<Thought[]>;
}

/** The parts of Cloudflare's Durable Object API used here (tests pass a small stand-in). */
export interface HostState {
  storage: {
    get<T>(key: string): Promise<T | undefined>;
    put(key: string, value: unknown): Promise<void>;
    deleteAll(): Promise<void>;
    setAlarm(at: number): Promise<void>;
  };
  waitUntil(promise: Promise<unknown>): void;
}
export interface HostNamespace {
  idFromName(name: string): unknown;
  get(id: unknown): { fetch: (request: Request) => Promise<Response> };
}

/** A cancel, from the Worker only: nothing outside can reach a Durable Object. */
const CANCEL_PATH = "/cancel";
/** What the model is thinking, asked for by the Worker for a page that came back. */
const THINKING_PATH = "/thinking";
/** How many of its last sentences are kept. */
const THOUGHTS_KEPT = 3;
/** How often the alarm checks that the run is still in memory. */
export const HOST_CHECK_MS = 30_000;
/** A run looks for a cancel this often: a Worker's reads of D1 are counted, and cancels are also told. */
const CANCEL_CHECK_MS = 5_000;

const INTERRUPTED_MESSAGE =
  "The build was interrupted on Practice Lab's side. Try again.";

/** One build, in its own Durable Object. index.ts gives it the Worker's app. */
export class BuildHost {
  /** The request is being accepted, and then how much of its work is still going, in this memory. */
  #starting = false;
  #working = 0;
  #began = false;
  /** In this memory only, never in storage, and gone when the build ends. */
  #thoughts: Thought[] = [];
  readonly #looks = new Set<() => void>();

  constructor(
    private readonly state: HostState,
    private readonly parts: {
      app: (request: Request, host: RunHost) => Promise<Response>;
      store: FreeStore;
      ledger: CreditLedger;
      now?: () => number;
    },
  ) {}

  #now() {
    return this.parts.now?.() ?? Date.now();
  }

  async fetch(request: Request): Promise<Response> {
    if (new URL(request.url).pathname === CANCEL_PATH) {
      for (const look of this.#looks) look();
      this.#looks.clear();
      return new Response(null, { status: 204 });
    }
    if (new URL(request.url).pathname === THINKING_PATH)
      return Response.json(this.#thoughts);
    // One run id is one build, however often its request arrives.
    const known = this.#busy() || (await this.state.storage.get("run"));
    if (known || this.#busy())
      return Response.json(
        {
          error: "This build was already sent. Wait for it to finish.",
          code: "already_started",
        },
        { status: 409 },
      );
    this.#starting = true;
    try {
      return await this.parts.app(request, {
        checkMs: CANCEL_CHECK_MS,
        onCancel: (look) => {
          this.#looks.clear();
          this.#looks.add(look);
        },
        thought: (thought) => {
          this.#thoughts = [...this.#thoughts, thought].slice(-THOUGHTS_KEPT);
        },
        began: async (run) => {
          this.#began = true;
          await this.state.storage.put("run", run);
          await this.state.storage.setAlarm(this.#now() + HOST_CHECK_MS);
        },
      });
    } finally {
      // Refused (busy, no credits): nothing runs, and the same request may be sent again. Failed after it
      // took its hold: the alarm releases that.
      this.#starting = false;
    }
  }

  #busy() {
    return this.#starting || this.#working > 0;
  }

  /** The app's waitUntil: keeps the object, and its memory, until all the run's work has ended. */
  keep(work: Promise<unknown>) {
    this.#working++;
    this.state.waitUntil(
      work
        .catch(() => {})
        .then(async () => {
          this.#working--;
          if (!this.#busy()) this.#thoughts = [];
          if (this.#began && !this.#busy()) await this.#ended();
        }),
    );
  }

  /** The run is over: its id stays used for a day, then nothing is left here. */
  async #ended() {
    await this.state.storage.put("run", "ended");
    await this.state.storage.setAlarm(this.#now() + RUN_RESULT_KEEP_MS);
  }

  async alarm() {
    const run = await this.state.storage.get<HostedRun | "ended">("run");
    if (!run || run === "ended") return this.state.storage.deleteAll();
    if (this.#busy()) {
      await this.state.storage.setAlarm(this.#now() + HOST_CHECK_MS);
      return;
    }
    // Another life of this object began the run and is gone. If this fails, Cloudflare repeats the alarm.
    await this.#release(run);
    await this.#ended();
  }

  /**
   * Let go of what a stopped run held. Closed the way the 15-minute clean-up closes one, so that should the
   * old object still be finishing somewhere, its real outcome replaces this, and is charged once.
   */
  async #release(run: HostedRun) {
    const { store, ledger } = this.parts;
    const now = this.#now();
    console.error(
      JSON.stringify({
        event: "build_interrupted",
        payer: "pool" in run ? "pool" : run.paid ? "credits" : "free",
      }),
    );
    if ("pool" in run) {
      // Nothing to let go of: only the person hears.
    } else if (run.paid)
      await ledger.settle({
        id: run.id,
        costMicro: 0,
        ok: false,
        outcome: "expired",
        reason: INTERRUPTED,
        now,
      });
    else
      await store.finish(
        {
          ...run,
          costMicro: run.reserveMicro,
          ok: false,
          error: "Interrupted",
          now,
        },
        true,
      );
    await store.interruptRunResult(
      run.uid,
      run.runId,
      INTERRUPTED_MESSAGE,
      now,
    );
  }
}

/** Hands builds to their Durable Objects. `who`: BACKGROUND_BUILDS ("everyone", "staff", anything else is off). */
export function handOverTo(
  namespace: HostNamespace,
  who: string,
  staff: readonly string[],
  store: Pick<FreeStore, "runResult">,
): HandOver {
  const host = (uid: string, runId: string) =>
    namespace.get(namespace.idFromName(`${uid}:${runId}`));
  return {
    // Never for somebody without an account.
    on: (uid) =>
      uid !== "" &&
      (who === "everyone" || (who === "staff" && staff.includes(uid))),
    build: async (uid, runId, request) => {
      try {
        return await host(uid, runId).fetch(request);
      } catch (error) {
        console.error("build not handed over", error);
        // A day's free Durable Object use may be up. If it did begin, starting it here too would pay twice.
        const row = await store.runResult(uid, runId);
        const early = row?.status === "running" && row.cancel === 1;
        if (!row || early) return null;
        throw error;
      }
    },
    cancel: async (uid, runId) => {
      await host(uid, runId)
        .fetch(new Request(`https://build-host${CANCEL_PATH}`))
        .catch(() => {});
    },
    thinking: async (uid, runId) => {
      try {
        const answer = await host(uid, runId).fetch(
          new Request(`https://build-host${THINKING_PATH}`),
        );
        return answer.ok ? ((await answer.json()) as Thought[]) : [];
      } catch {
        return [];
      }
    },
  };
}
