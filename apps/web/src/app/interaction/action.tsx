import { useCallback, useEffect, useRef, useState } from "react";
import { Notice } from "../../ui";
import { useServices } from "../services";
import { explainSignInError } from "../account/sign-in-error";
import { explainActionError } from "../load-state";
import { t } from "../../i18n";

/**
 * One way to act (pass 3, B1): a button that does something is busy while it works (pressing it again
 * does nothing) and a failure is said beside it, with why, never swallowed.
 *
 *   const restore = useAction();
 *   <Button disabled={restore.busy} onClick={() => void restore.run(() => tools.restore(id), t("Couldn't restore it."))}>
 *   <ActionError error={restore.error} />
 */
export interface Action {
  busy: boolean;
  /** What went wrong, ready to show; "" when nothing did. */
  error: string;
  /**
   * Runs `act` unless one is already running. Resolves true when it worked; false when it failed (the
   * error is then set from `failure`, a sentence such as "Couldn't restore it.", plus why) or didn't run.
   */
  run: (act: () => Promise<unknown>, failure: string) => Promise<boolean>;
  clear: () => void;
}

export function useAction(): Action {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const running = useRef(false);
  const run = useCallback(
    async (act: () => Promise<unknown>, failure: string) => {
      if (running.current) return false;
      running.current = true;
      setBusy(true);
      setError("");
      try {
        await act();
        return true;
      } catch (e) {
        setError(explainActionError(failure, e));
        return false;
      } finally {
        running.current = false;
        setBusy(false);
      }
    },
    [],
  );
  const clear = useCallback(() => setError(""), []);
  return { busy, error, run, clear };
}

/** A failed action's message, announced when it appears. Nothing when there is none. */
export function ActionError({
  error,
  className,
}: {
  error: string;
  className?: string;
}) {
  if (!error) return null;
  return (
    <Notice
      tone="bad"
      role="alert"
      className={className}
      data-testid="action-error"
    >
      {error}
    </Notice>
  );
}

/**
 * Sign in from any button: the error (blocked window, no connection) is kept to show beside it, and a
 * window the person closed themselves says nothing. `signIn` resolves true once signed in.
 */
export function useSignIn() {
  const { auth } = useServices();
  const [error, setError] = useState("");
  const signIn = useCallback(async () => {
    setError("");
    try {
      await auth.signIn();
      return true;
    } catch (e) {
      setError(explainSignInError(e) ?? "");
      return false;
    }
  }, [auth]);
  return { signIn, error };
}

/** Sign out, with its failure shown (pass 3, E-7). */
export function useSignOut() {
  const { auth } = useServices();
  const action = useAction();
  return {
    ...action,
    signOut: () =>
      action.run(() => auth.signOut(), t("Couldn't sign out.")),
  };
}

/**
 * Back from a page this one sent the person to (Stripe Checkout): the browser can restore this page
 * as it was left, with its button still busy. `reset` runs then, so Buy works again (pass 3, W-7).
 */
export function useResetOnReturn(reset: () => void) {
  const latest = useRef(reset);
  latest.current = reset;
  useEffect(() => {
    const onShow = (event: PageTransitionEvent) => {
      if (event.persisted) latest.current();
    };
    window.addEventListener("pageshow", onShow);
    return () => window.removeEventListener("pageshow", onShow);
  }, []);
}
