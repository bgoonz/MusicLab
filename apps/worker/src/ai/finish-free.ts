import {
  GenerationError,
  type BuildDraft,
  type ChatModel,
} from "@practice-lab/generator";
import type { FreeTier } from "@practice-lab/protocol";
import { classifyRefusal, upstreamReason } from "./refusals";

/**
 * A paid build whose credits run out part-way is finished by our free budget (Bryan, 31 December 2026: "if they run
 * out of credits partway through, we spend our free budget on finishing their tool"). The person pays for the part
 * their credits did; the rest costs them nothing and counts as one of their free builds, in the same books and under
 * the same limits as any other (docs/plans/ai-and-money/finish-from-free-budget.md).
 */

/** Said while it finishes. The app has the same words, to translate them (apps/web ai-progress.ts). */
export const FINISHING_FREE =
  "Your credits don't cover the rest, so our free budget is finishing your tool…";

/** Free money with room for one more build: the account's own free budget, or the month's shared pool. */
export interface FreePurse {
  tier: FreeTier;
  chat: ChatModel;
  /** Once, however it ended. `cut`: a call may still be running, so it counts all that was set aside. */
  settle(
    outcome: {
      ok: boolean;
      title?: string;
      model?: string;
      outputHash?: string;
      error?: unknown;
    },
    cut: boolean,
  ): Promise<void>;
}
/** Sets the money aside, or null when a limit says no. */
export type TakePurse = () => Promise<FreePurse | null>;

/** The purse that finished (or is finishing) a build, settled with the run. */
export interface Finishing {
  purse: FreePurse | null;
  working: boolean;
  /** There was no draft to carry on from: it was built again from the start, so the credits' part isn't charged. */
  afresh: boolean;
}

const OUT_OF_TIME = "No time left to finish it.";

/**
 * Finish the build from the first purse with room. Throws `short`, the credits' own stop, when none could: today's
 * rule goes on from there, with the draft kept. A purse whose own service failed passes the build to the next one;
 * a tool that still didn't come out right doesn't, so one build is never paid for by both in full.
 */
export async function finishFree<R>(options: {
  short: Error & { draft?: BuildDraft };
  purses: TakePurse[];
  signal: AbortSignal;
  /** What the run has left before it is stopped. */
  timeLeftMs: number;
  finishing: Finishing;
  onStart: () => Promise<unknown>;
  build: (
    purse: FreePurse,
    signal: AbortSignal,
    draft: BuildDraft | undefined,
  ) => Promise<R>;
}): Promise<R> {
  const { short, purses, signal, finishing } = options;
  const endsAt = Date.now() + options.timeLeftMs;
  for (const take of purses) {
    if (signal.aborted) throw short;
    const purse = await take().catch((error: unknown) => {
      console.error("free purse not read", (error as Error).message);
      return null;
    });
    if (!purse) continue;
    // Stopped while it was being taken: nothing was spent, and nobody else would give it back.
    if (signal.aborted) {
      await purse.settle({ ok: false, error: short }, false).catch(() => {});
      throw short;
    }
    finishing.purse = purse;
    finishing.working = true;
    finishing.afresh = !short.draft;
    await options.onStart();
    // Its own end comes a little before the run's, so the draft is still kept when time is what ran out.
    const late = new AbortController();
    let timer: ReturnType<typeof setTimeout> | undefined;
    const overdue = new Promise<never>((_resolve, reject) => {
      timer = setTimeout(
        () => {
          late.abort();
          reject(new Error(OUT_OF_TIME));
        },
        Math.max(0, endsAt - Date.now()),
      );
    });
    try {
      const result = await Promise.race([
        options.build(
          purse,
          AbortSignal.any([signal, late.signal]),
          short.draft,
        ),
        overdue,
      ]);
      finishing.working = false;
      return result;
    } catch (error) {
      // Cancelled, replaced or stopped with the run: settled with it.
      if (signal.aborted) throw error;
      finishing.purse = null;
      finishing.working = false;
      finishing.afresh = false;
      console.error(
        JSON.stringify({
          event: "finish_failed",
          reason: upstreamReason(error),
        }),
      );
      await purse
        .settle({ ok: false, error }, late.signal.aborted)
        .catch((e: unknown) =>
          console.error("finish not settled", (e as Error).message),
        );
      if (classifyRefusal(error) === "content_refused") throw error;
      if (error instanceof GenerationError || late.signal.aborted) throw short;
    } finally {
      clearTimeout(timer);
    }
  }
  throw short;
}
