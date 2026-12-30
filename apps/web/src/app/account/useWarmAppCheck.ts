import { useEffect } from "react";
import { warmAppCheck } from "../../services/sign-in/app-check";

/**
 * Start App Check in the background while `when` holds, on a page or panel whose button sends a
 * request the Worker checks (free or paid AI, checkout, publishing, page help). The request itself
 * still waits for the token (appCheckHeaders); this only makes it ready sooner.
 */
export function useWarmAppCheck(when: boolean) {
  useEffect(() => {
    if (when) warmAppCheck();
  }, [when]);
}
