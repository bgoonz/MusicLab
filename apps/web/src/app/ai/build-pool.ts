import { useCallback, useEffect, useState } from "react";
import type { FreeOffer } from "@practice-lab/protocol";
import { t } from "../../i18n";
import { FREE_API } from "../../services/ai/builds/generation";
import type { PoolStatus } from "../../services/ai/builds/build-pool";
import type { AuthService } from "../../services/sign-in/auth";

const CLOSED: PoolStatus = { open: false, fixes: false };

/** What a visitor hears when Google's check turned their browser away, in place of the offer of a free build. */
export const uncheckedBrowser = () =>
  t(
    "Your browser couldn't be checked, so it can't get a free build without an account. Reload the page, try another browser, or sign in for free builds of your own.",
  );

/**
 * The monthly pool of free builds anyone can use (docs/plans/ai-and-money/monthly-build-pool.md), for this person. Asked only once
 * something that builds needs to know (`need`), and only when the offer has a pool; null until then.
 */
export function useBuildPool(options: {
  auth: Pick<AuthService, "idToken">;
  userId: string;
  /** What every account gets; undefined until it has been asked for and answered. */
  offer: FreeOffer | null | undefined;
  needOffer: () => void;
  /** Changes when it should be asked again (a build finished). */
  checks: number;
}): { pool: PoolStatus | null; needPool: () => void } {
  const { auth, userId, offer, needOffer, checks } = options;
  const [wanted, setWanted] = useState(false);
  const [pool, setPool] = useState<{ of: string; status: PoolStatus } | null>(
    null,
  );
  const needPool = useCallback(() => {
    setWanted(true);
    needOffer();
  }, [needOffer]);
  const offered = offer === undefined ? undefined : Boolean(offer?.pool);

  useEffect(() => {
    if (!wanted || offered === undefined) return;
    if (!offered) return setPool({ of: userId, status: CLOSED });
    let live = true;
    void auth
      .idToken()
      .then(async (token) =>
        (await import("../../services/ai/builds/build-pool")).fetchPool(token),
      )
      .catch(() => CLOSED)
      .then((status) => live && setPool({ of: userId, status }));
    return () => {
      live = false;
    };
  }, [auth, wanted, offered, userId, checks]);

  if (!FREE_API) return { pool: CLOSED, needPool };
  // An answer about somebody else (they just signed in) isn't this person's.
  return { pool: pool?.of === userId ? pool.status : null, needPool };
}
