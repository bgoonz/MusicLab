import type { TakePurse } from "../ai/finish-free";
import { upstreamReason } from "../ai/refusals";
import type { AppContext } from "../app-context";
import { poolStop } from "./anthropic";
import { poolMeter } from "./meter";
import { poolPeriod, type PoolWho } from "./store";

/**
 * The month's shared pool finishing a build whose credits ran out (ai/finish-free.ts). It is one of the pool's builds
 * like any other: the same cap, day, person and network limits, taken in the same one statement.
 */
export function poolPurse(ctx: AppContext, who: PoolWho): TakePurse {
  const { deps, config, now, newId } = ctx;
  const { limits, tier, renewsDay } = config.pool;
  const { store, chat: model } = deps.pool!;
  return async () => {
    const id = newId();
    const period = poolPeriod(renewsDay, now()).period;
    const run = { id, now: now().getTime(), period };
    if (!(await store.take(run, who, limits))) return null;
    const { chat, spentUsd } = poolMeter(model, limits.reserveUsd);
    return {
      tier,
      chat,
      settle: async ({ ok, model, outputHash, error }, cut) => {
        const at = now().getTime();
        await store.settle(
          id,
          {
            ok,
            costUsd: cut ? limits.reserveUsd : spentUsd(),
            ...(model ? { model } : {}),
            ...(outputHash ? { outputHash } : {}),
            ...(ok ? {} : { error: upstreamReason(error) }),
          },
          at,
        );
        const refused = ok ? null : poolStop(error);
        if (refused) await store.stop(refused, at);
      },
    };
  };
}
