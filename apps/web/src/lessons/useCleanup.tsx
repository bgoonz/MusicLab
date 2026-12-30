import {
  ModelIdSchema,
  type GenerateUsage,
  type LessonDigest,
} from "@practice-lab/protocol";
import { useEffect, useRef, useState } from "react";
import { useAi } from "../app/ai/ai";
import { RequestError } from "../app/ai/RequestError";
import { useServices } from "../app/services";
import { ServerError } from "../services/credits/paid-limit";
import {
  RECONNECTING,
  friendlyError,
  withRecovery,
} from "../services/ai/run-recovery";
import { DEFAULT_MODEL } from "@practice-lab/generator";
import { AiProgress, PickedModel } from "../app/ai/AiProgress";
import {
  isAuto,
  modelFields,
  progressAfter,
  startProgress,
  type AiProgressState,
} from "../app/ai/ai-progress";

export interface CleanupState extends AiProgressState {
  busy: boolean;
  error?: string;
  /** A free request is already running, and this one can take its place. */
  replaceable?: boolean;
}

/** Runs the AI lesson cleanup with the current key and model, with progress and cancel. */
export function useLessonCleanup() {
  const ai = useAi();
  const { analytics } = useServices();
  const [state, setState] = useState<CleanupState>({ busy: false });
  const abort = useRef<AbortController | null>(null);
  const running = useRef<{
    runId: string;
    cancel?: (runId: string) => Promise<void>;
  } | null>(null);
  const last = useRef<string | null>(null);

  useEffect(() => () => abort.current?.abort(), []);

  async function run(
    transcript: string,
    replace = false,
  ): Promise<{ digest: LessonDigest; usage?: GenerateUsage } | null> {
    last.current = transcript;
    const generator = ai.assistGenerator();
    if (!generator) {
      ai.askForAi();
      return null;
    }
    if (!isAuto(ai.model) && !ModelIdSchema.safeParse(ai.model).success) {
      setState({
        busy: false,
        error: `"${ai.model}" isn't a valid OpenRouter model id. Change it in the Workshop's model box.`,
      });
      return null;
    }
    abort.current?.abort();
    const controller = new AbortController();
    abort.current = controller;
    setState({ busy: true, ...startProgress(Date.now()) });
    const runId = generator.runStatus ? crypto.randomUUID() : undefined;
    running.current = runId
      ? {
          runId,
          ...(generator.cancelRun ? { cancel: generator.cancelRun } : {}),
        }
      : null;
    try {
      const result = await withRecovery(
        (signal) =>
          generator.digestLesson(
            {
              transcript,
              ...modelFields(ai.model, DEFAULT_MODEL),
              effort: ai.effort,
              ...(ai.about ? { about: ai.about } : {}),
            },
            (event) => setState((s) => progressAfter(s, event, Date.now())),
            signal,
            {
              ...(replace ? { replace: true } : {}),
              ...(runId ? { runId } : {}),
            },
          ),
        {
          runId,
          ...(generator.runStatus
            ? { lookup: { status: generator.runStatus } }
            : {}),
          result: (event) => {
            const e = event as
              | { type?: string; digest?: LessonDigest; usage?: GenerateUsage }
              | undefined;
            return e?.type === "lesson" && e.digest
              ? { digest: e.digest, ...(e.usage ? { usage: e.usage } : {}) }
              : undefined;
          },
          signal: controller.signal,
          onReconnecting: () =>
            setState((s) => ({ ...s, message: RECONNECTING })),
        },
      );
      setState((s) => ({ busy: false, ...(s.pick ? { pick: s.pick } : {}) }));
      analytics.count("lesson_cleaned");
      return result;
    } catch (error) {
      setState({
        busy: false,
        error: controller.signal.aborted
          ? "Cancelled."
          : friendlyError((error as Error).message),
        replaceable:
          !controller.signal.aborted &&
          error instanceof ServerError &&
          error.replaceable,
      });
      return null;
    } finally {
      if (abort.current === controller) abort.current = null;
      if (running.current?.runId === runId) running.current = null;
      if (generator.kind === "free") ai.refreshFree();
    }
  }

  return {
    state,
    run,
    cancel: () => {
      abort.current?.abort();
      const run = running.current;
      if (run?.cancel) void run.cancel(run.runId);
    },
    /** Stop the free run that's already going and clean up this transcript instead. */
    replaceRunning: () => {
      if (last.current) void run(last.current, true);
    },
    hasKey: ai.assistSource !== "none",
    ready: ai.ready,
    openKeySettings: ai.openKeySettings,
  };
}

export function CleanupStatus({
  state,
  onReplace,
}: {
  state: CleanupState;
  onReplace?: () => void;
}) {
  if (state.busy) {
    return (
      <span role="status" className="ai-progress-block">
        <AiProgress progress={state} testId="cleanup-status" />
        {state.pick && <PickedModel pick={state.pick} />}
      </span>
    );
  }
  if (state.error)
    return (
      <span role="alert" data-testid="cleanup-status">
        <RequestError
          message={state.error}
          replaceable={state.replaceable}
          onReplace={onReplace}
        />
      </span>
    );
  if (state.pick) return <PickedModel pick={state.pick} />;
  return null;
}
