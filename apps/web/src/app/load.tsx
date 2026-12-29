import {
  useEffect,
  useState,
  type DependencyList,
  type ReactElement,
  type ReactNode,
} from "react";
import { ButtonLink, Notice, PageHeader, TryAgain } from "../ui";
import { PagePlaceholder } from "./PagePlaceholder";
import {
  SLOW_LOAD_MS,
  explainError,
  failed,
  loaded,
  loading,
  pageRead,
  type LoadStatus,
} from "./load-state";
import { t } from "../i18n";
import { lostScene } from "../art/scenes";

/**
 * One way to load (pass 3, B1). A read is loading (a sketch of the page, never an empty `<main>`),
 * failed (why, in plain words, and Try again), or loaded. After SLOW_LOAD_MS the sketch offers it too,
 * and the page still shows if the answer comes. Not found is its own page (NotFoundPage), the same
 * everywhere. Buttons that act (save, delete, sign in) use action.tsx.
 *
 *   const lesson = useLoad(() => lessons.get(id), [lessons, id]);
 *   const screen = loadScreen(lesson, { back: { to: "/lessons", label: t("Back to your lessons") } });
 *   if (screen) return screen;
 *   if (!lesson.value) return <NotFoundPage detail={t("This lesson may have been deleted.")} … />;
 */

export { SLOW_LOAD_MS, explainError, pageRead, type LoadStatus };

export type Load<T> = LoadStatus<T> & {
  /** Read again (Try again), showing the sketch meanwhile. */
  retry: () => void;
  /** Replace the loaded value (the page changed it, or learned it is gone). */
  set: (value: T | ((current: T | undefined) => T)) => void;
};

/**
 * Reads `read()` whenever `deps` change (and on Try again). A slower answer for older deps is ignored.
 * `read` gets a signal that aborts when the page is left or the deps change, for the requests that take one.
 * `initial` is a value already here (a preloaded template), shown with no loading state.
 */
export function useLoad<T>(
  read: (signal: AbortSignal) => Promise<T>,
  deps: DependencyList,
  { initial }: { initial?: () => T | undefined } = {},
): Load<T> {
  const [state, setState] = useState<LoadStatus<T>>(() => {
    const ready = initial?.();
    return ready === undefined ? loading<T>() : loaded(ready);
  });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const leaving = new AbortController();
    const { signal } = leaving;
    const ready = initial?.();
    if (ready !== undefined) {
      setState(loaded(ready));
      return;
    }
    setState(loading<T>());
    const slow = window.setTimeout(
      () =>
        !signal.aborted &&
        setState((now) => (now.status === "loading" ? loading<T>(true) : now)),
      SLOW_LOAD_MS,
    );
    pageRead(() => read(signal)).then(
      (value) => !signal.aborted && setState(loaded(value)),
      (error: unknown) => !signal.aborted && setState(failed<T>(error)),
    );
    return () => {
      leaving.abort();
      window.clearTimeout(slow);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the caller's deps decide when to read again, like useEffect's own
  }, [...deps, attempt]);

  return {
    ...state,
    retry: () => setAttempt((n) => n + 1),
    set: (value) =>
      setState((now) =>
        loaded(
          typeof value === "function"
            ? (value as (current: T | undefined) => T)(now.value)
            : value,
        ),
      ),
  };
}

/** True once `waiting` has stayed true for SLOW_LOAD_MS (pages that keep their own loading state). */
export function useSlow(waiting: boolean, key?: unknown): boolean {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    setSlow(false);
    if (!waiting) return;
    const timer = window.setTimeout(() => setSlow(true), SLOW_LOAD_MS);
    return () => window.clearTimeout(timer);
  }, [waiting, key]);
  return slow;
}

interface Back {
  to: string;
  label: string;
}

/** The page while its read waits: the sketch, and after a while "taking long" with Try again. */
export function PageLoading({
  slow = false,
  onRetry,
}: {
  slow?: boolean;
  onRetry?: () => void;
}) {
  return (
    <PagePlaceholder>
      {slow && <SlowNotice onRetry={onRetry} />}
    </PagePlaceholder>
  );
}

function SlowNotice({ onRetry }: { onRetry?: () => void }) {
  return (
    <Notice
      tone="warn"
      role="alert"
      data-testid="load-slow"
      action={
        onRetry && <TryAgain data-testid="load-retry" onRetry={onRetry} />
      }
    >
      {t(
        "This is taking longer than it should. Check your connection, then press Try again.",
      )}
    </Notice>
  );
}

/** A page whose read failed: what happened, why, Try again, and a way back. */
export function PageLoadFailed({
  error,
  onRetry,
  back,
}: {
  error: unknown;
  onRetry: () => void;
  /** Where "back" leads (the library by default); null outside the router (services.tsx). */
  back?: Back | null;
}) {
  return (
    <main className="page narrow" role="alert" data-testid="page-load-failed">
      <PageHeader
        art={lostScene}
        title={t("This page didn't load")}
        lede={explainError(error)}
      />
      <div className="row">
        <TryAgain
          variant="primary"
          data-testid="load-retry"
          onRetry={onRetry}
        />
        {back !== null && (
          <ButtonLink variant="ghost" to={back?.to ?? "/"}>
            {back?.label ?? t("Back to the library")}
          </ButtonLink>
        )}
      </div>
    </main>
  );
}

/**
 * The page to show instead while a read is loading or has failed, or null once it is loaded (then the
 * page draws itself, its not-found case included).
 */
export function loadScreen(
  load: Pick<Load<unknown>, "status" | "slow" | "error" | "retry">,
  { back }: { back?: Back } = {},
): ReactElement | null {
  if (load.status === "loading")
    return <PageLoading slow={load.slow} onRetry={load.retry} />;
  if (load.status === "failed")
    return (
      <PageLoadFailed error={load.error} onRetry={load.retry} back={back} />
    );
  return null;
}

/** A part of a page (a list, a card) whose read failed: why, and Try again. The rest of the page stays. */
export function LoadFailed({
  error,
  onRetry,
  what,
}: {
  error: unknown;
  onRetry: () => void;
  /** What didn't load, as a sentence: "Your tools didn't load." */
  what: string;
}) {
  return (
    <Notice
      tone="bad"
      role="alert"
      data-testid="load-failed"
      action={<TryAgain data-testid="load-retry" onRetry={onRetry} />}
    >
      {what} {explainError(error)}
    </Notice>
  );
}

/**
 * The one Not-found page: "Not found", one sentence on what is missing and why it may be, and a way
 * back (the library unless the page names a closer place). The address stays out of search.
 */
export function NotFoundPage({
  detail,
  back,
  children,
}: {
  detail?: string;
  back?: Back;
  /** Anything more the page offers (a second way on). */
  children?: ReactNode;
}) {
  return (
    <main className="page narrow" data-testid="not-found">
      <PageHeader
        art={lostScene}
        title={t("Not found")}
        lede={detail ?? t("That page doesn't exist.")}
      />
      <div className="row">
        <ButtonLink to={back?.to ?? "/"}>
          {back?.label ?? t("Back to the library")}
        </ButtonLink>
        {children}
      </div>
    </main>
  );
}
