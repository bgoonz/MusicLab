import {
  GenerationError,
  failureMessage,
  type AutoOptions,
  type ChatModel,
} from "@practice-lab/generator";
import type { FreeTier, GenerateEvent, RunCost } from "@practice-lab/protocol";
import type { Context } from "hono";
import { stream } from "hono/streaming";
import type { AppContext, Env } from "../app-context";
import {
  CONTENT_REFUSED,
  classifyRefusal,
  upstreamReason,
} from "../ai/refusals";
import {
  RUN_DEADLINE_MS,
  STALLED_PAGE_MS,
  type WorkResult,
} from "../ai/run-engine";
import { deviceOf, networkOf, stemsHash } from "../song-studio/stems";
import { poolStop } from "./anthropic";
import { poolMeter } from "./meter";
import { poolPeriod, type PoolWho } from "./store";

/**
 * A build paid by the monthly pool (docs/plans/ai-and-money/monthly-build-pool.md). It comes before everything else and stands
 * apart from the run engine: when the pool can't pay, or Anthropic can't answer, the same request goes on to today's
 * rules as if the pool weren't there.
 */

/** Whose kept result a signed-out build is (run_results). Its run id, a random UUID, is what opens it. */
export const VISITOR = "visitor";
/** The shortest run id nobody can guess: a UUID without its dashes. */
const SECRET_RUN_ID = 32;
const CANCEL_CHECK_MS = 1_000;

type Work = (
  tier: FreeTier,
  chat: ChatModel,
  signal: AbortSignal,
  send: (event: GenerateEvent) => Promise<unknown>,
  auto: AutoOptions,
) => Promise<WorkResult<GenerateEvent>>;

/** Who is asking, as keyed hashes; null for a signed-out request without a browser id. */
export async function poolWho(
  c: Context<Env>,
  ctx: AppContext,
  device: unknown,
): Promise<PoolWho | null> {
  const secret = ctx.deps.pool!.hashKey;
  const uid = c.get("uid");
  const browser = deviceOf(device);
  if (!uid && !browser) return null;
  return {
    person: await stemsHash(
      secret,
      "device",
      uid ? `account:${uid}` : browser!,
    ),
    network: await stemsHash(
      secret,
      "network",
      networkOf(c.req.header("cf-connecting-ip") ?? ""),
    ),
    signedIn: Boolean(uid),
  };
}

/** Anonymous money: only from the real app, whether or not App Check is on for purchases. */
export async function poolChecked(
  c: Context<Env>,
  ctx: AppContext,
): Promise<boolean> {
  const token = c.req.header("x-firebase-appcheck");
  return Boolean(token && (await ctx.deps.verifyAppCheck?.(token)));
}

/** The pool's build, streaming; null when the pool doesn't take it. `today` runs the request without the pool. */
export async function poolBuild(
  c: Context<Env>,
  ctx: AppContext,
  request: {
    who: PoolWho;
    /** The pool build whose tool this fixes. */
    fixOf?: string;
    runId?: string | undefined;
    /** How the app saves the result (JSON), for a build that outlives its page (ai/build-host.ts). */
    keep?: string;
    work: Work;
    today: () => Promise<Response>;
  },
): Promise<Response | null> {
  const { deps, config, store, now, newId } = ctx;
  const pool = deps.pool!;
  const { limits, tier, renewsDay } = config.pool;
  const { host } = deps;
  if (!(await poolChecked(c, ctx))) return null;
  const id = newId();
  const taken = await pool.store
    .take(
      {
        id,
        now: now().getTime(),
        period: poolPeriod(renewsDay, now()).period,
        ...(request.fixOf ? { fixOf: request.fixOf } : {}),
      },
      request.who,
      limits,
    )
    .catch((error: unknown) => {
      console.error("pool_unavailable", (error as Error).message);
      return false;
    });
  if (!taken) return null;

  const uid = c.get("uid") || VISITOR;
  // Kept so the app can collect the tool when its stream breaks.
  let runId =
    uid !== VISITOR || (request.runId?.length ?? 0) >= SECRET_RUN_ID
      ? request.runId
      : undefined;
  // Not recorded: the build goes on, only without anyone to say so if it's cut off.
  if (host && runId)
    await host
      .began({ pool: true, uid, runId })
      .catch((error: unknown) => console.error("host not told", error));
  c.header("X-Free-Model", tier.model);
  c.header("Content-Type", "application/x-ndjson; charset=utf-8");
  c.header("Cache-Control", "no-store");
  return stream(c, (out) => {
    const done = go(out);
    deps.waitUntil?.(done.catch(() => {}));
    return done;
  });

  async function go(out: Parameters<Parameters<typeof stream>[1]>[0]) {
    const stop = new AbortController();
    let gone = false;
    let cancelled = false;
    let timedOut = false;
    out.onAbort(() => {
      gone = true;
      if (!runId) stop.abort();
    });
    if (runId)
      await store
        .startRunResult(uid, runId, false, now().getTime(), request.keep)
        .catch(() => {
          runId = undefined;
        });
    const write = async (data: string | Uint8Array) => {
      if (gone) return;
      const written = out.write(data).catch(() => {
        gone = true;
      });
      if (!host) return void (await written);
      // A page that went to sleep reads nothing: a build that outlives it doesn't wait for it.
      let stalled: ReturnType<typeof setTimeout> | undefined;
      await Promise.race([
        written,
        new Promise<void>((resolve) => {
          stalled = setTimeout(() => {
            gone = true;
            resolve();
          }, STALLED_PAGE_MS);
        }),
      ]).finally(() => clearTimeout(stalled));
    };
    const send = (event: GenerateEvent & { code?: string }) =>
      write(`${JSON.stringify(event)}\n`);
    if (host && runId) void send({ type: "hosted" });
    const lookForCancel = () => {
      if (!runId) return;
      void store
        .runResult(uid, runId)
        .then((row) => {
          if (!row?.cancel) return;
          cancelled = true;
          stop.abort();
        })
        .catch(() => {});
    };
    const watch = setInterval(lookForCancel, host?.checkMs ?? CANCEL_CHECK_MS);
    host?.onCancel(lookForCancel);
    let deadline: ReturnType<typeof setTimeout> | undefined;
    const overdue = new Promise<never>((_resolve, reject) => {
      deadline = setTimeout(() => {
        timedOut = true;
        stop.abort();
        reject(new Error("The request took too long and was stopped."));
      }, deps.runDeadlineMs ?? RUN_DEADLINE_MS);
    });
    const { chat, spentUsd } = poolMeter(pool.chat, limits.reserveUsd);
    let made: WorkResult<GenerateEvent> | undefined;
    let error: unknown;
    try {
      made = await Promise.race([
        request.work(tier, chat, stop.signal, send, false),
        overdue,
      ]);
    } catch (thrown) {
      error = thrown;
    } finally {
      clearTimeout(deadline);
      clearInterval(watch);
    }

    const refused = made ? null : poolStop(error);
    const at = now().getTime();
    const settled = pool.store
      .settle(
        id,
        {
          ok: Boolean(made),
          // A stopped run may still be writing at Anthropic, whatever was counted: it counts in full.
          costUsd: timedOut ? limits.reserveUsd : spentUsd(),
          ...(made?.model ? { model: made.model } : {}),
          ...(made?.outputHash ? { outputHash: made.outputHash } : {}),
          ...(made ? {} : { error: upstreamReason(error) }),
        },
        at,
      )
      .then(() => (refused ? pool.store.stop(refused, at) : undefined))
      // Not written: the run goes on counting all it set aside.
      .catch((e: unknown) =>
        console.error("pool_settle_failed", (e as Error).message),
      );
    await settled;

    if (made) {
      const cost: RunCost = {
        paid: false,
        kind: request.fixOf ? "repair" : "build",
      };
      const final = { ...made.final!, cost } as GenerateEvent;
      await send(final);
      return finish({ ok: true, result: JSON.stringify(final) });
    }
    if (cancelled || (stop.signal.aborted && !timedOut))
      return finish({ ok: false, error: "Cancelled", errorCode: "cancelled" });
    const flagged = !refused && classifyRefusal(error) === "content_refused";
    console.error(
      JSON.stringify({
        event: "pool_failed",
        stop: refused,
        reason: upstreamReason(error),
      }),
    );
    // About the request itself, as it would be without the pool: say so. Anything else is the pool's own trouble.
    if (flagged || timedOut || error instanceof GenerationError) {
      const message = flagged
        ? CONTENT_REFUSED
        : failureMessage(error, "Generation failed");
      const errorCode = flagged
        ? "content_refused"
        : timedOut
          ? "timed_out"
          : undefined;
      await send({
        type: "error",
        message,
        ...(flagged ? { code: "content_refused" } : {}),
      });
      return finish({
        ok: false,
        error: message,
        ...(errorCode ? { errorCode } : {}),
      });
    }
    await handOver();

    /** The same request again, by today's rules, down the same stream. */
    async function handOver() {
      const answer = await request.today();
      if (!answer.headers.get("content-type")?.includes("ndjson")) {
        const refusal = (await answer.json().catch(() => ({}))) as {
          error?: string;
          code?: string;
        };
        const message = refusal.error ?? "Generation failed";
        await send({
          type: "error",
          message,
          ...(refusal.code ? { code: refusal.code } : {}),
        });
        return finish({
          ok: false,
          error: message,
          ...(refusal.code ? { errorCode: refusal.code } : {}),
        });
      }
      // That run keeps its own result from here, under the same id.
      const reader = answer.body!.getReader();
      out.onAbort(() => void reader.cancel().catch(() => {}));
      if (gone) return reader.cancel();
      for (;;) {
        const { done, value } = await reader.read();
        if (done) return;
        await write(value);
        if (gone) return reader.cancel();
      }
    }

    async function finish(
      outcome: Parameters<typeof store.finishRunResult>[2],
    ) {
      if (runId)
        await store
          .finishRunResult(uid, runId, outcome, now().getTime())
          .catch(() => {});
    }
  }
}
