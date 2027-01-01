import type { GenerateOptions, ToolGenerator } from "./builds/generation";
import { ServerError } from "../credits/paid-limit";
import { ConnectionLost, isNetworkError } from "./builds/run-recovery";

/** The Worker's codes for "free AI can't pay for this". Busy isn't one: the free request before it is still going. */
const FREE_CANT_PAY = new Set(["used_up", "budget", "failing"]);

/**
 * Free AI first, then the musician's own key: the order for someone who chose "free" and has a key. Only the Worker
 * knows whether free AI can pay for this very request (whether it made the tool being fixed, or whether another tab
 * used the last build). `ownKey` tells it to say so instead of using credits, and nothing has been used up by then.
 */
export function freeThenKey(
  free: ToolGenerator,
  key: ToolGenerator,
  /** Free AI said no: what the app shows of the allowance is out of date. */
  onRefused: () => void = () => {},
  /** Signed out, only the month's shared pool is free: once it can't pay, the Worker says to sign in. */
  visitor = false,
): ToolGenerator {
  async function run<R extends object, T>(
    request: R,
    signal: AbortSignal,
    first: (request: R & { ownKey: true }) => Promise<T>,
    then: (request: R) => Promise<T>,
    options?: GenerateOptions,
  ): Promise<T> {
    try {
      return await first({ ...request, ownKey: true });
    } catch (error) {
      const refused =
        error instanceof ServerError &&
        (FREE_CANT_PAY.has(error.code ?? "") ||
          (visitor &&
            (error.code === "signed_out" || error.code === "app_check")));
      if (!refused || signal.aborted) throw error;
    }
    onRefused();
    options?.onOwnKey?.();
    try {
      return await then(request);
    } catch (error) {
      // Not to be looked up at the Worker, which never had this one.
      throw !signal.aborted && isNetworkError(error)
        ? new Error(new ConnectionLost().message)
        : error;
    }
  }
  return {
    ...free,
    generate: (request, onEvent, signal, options) =>
      run(
        request,
        signal,
        (asked) => free.generate(asked, onEvent, signal, options),
        (asked) => key.generate(asked, onEvent, signal, options),
        options,
      ),
    digestLesson: (request, onEvent, signal, options) =>
      run(
        request,
        signal,
        (asked) => free.digestLesson(asked, onEvent, signal, options),
        (asked) => key.digestLesson(asked, onEvent, signal),
        options,
      ),
    plan: (request, onEvent, signal, options) =>
      run(
        request,
        signal,
        (asked) => free.plan(asked, onEvent, signal, options),
        (asked) => key.plan(asked, onEvent, signal),
        options,
      ),
  };
}
