import {
  ModelIdSchema,
  type GenerateUsage,
  type LessonDigest,
} from "@practice-lab/protocol";
import { useEffect, useRef, useState } from "react";
import { useAi } from "../app/ai";
import { RequestError } from "../app/RequestError";
import { useServices } from "../app/services";
import { ServerError } from "../services/paid-limit";

export interface CleanupState {
  busy: boolean;
  message?: string;
  chars?: number;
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
    if (!ModelIdSchema.safeParse(ai.model).success) {
      setState({
        busy: false,
        error: `"${ai.model}" isn't a valid OpenRouter model id. Change it in the Workshop's model box.`,
      });
      return null;
    }
    abort.current?.abort();
    const controller = new AbortController();
    abort.current = controller;
    setState({ busy: true, message: "Starting…" });
    try {
      const result = await generator.digestLesson(
        {
          transcript,
          model: ai.model,
          effort: ai.effort,
          ...(ai.about ? { about: ai.about } : {}),
        },
        (event) => {
          if (event.type === "status")
            setState((s) => ({ ...s, message: event.message }));
          if (event.type === "progress")
            setState((s) => ({ ...s, chars: event.chars }));
        },
        controller.signal,
        replace ? { replace: true } : undefined,
      );
      setState({ busy: false });
      analytics.count("lesson_cleaned");
      return result;
    } catch (error) {
      setState({
        busy: false,
        error: controller.signal.aborted
          ? "Cancelled."
          : (error as Error).message,
        replaceable:
          !controller.signal.aborted &&
          error instanceof ServerError &&
          error.replaceable,
      });
      return null;
    } finally {
      if (abort.current === controller) abort.current = null;
      if (generator.kind === "free") ai.refreshFree();
    }
  }

  return {
    state,
    run,
    cancel: () => abort.current?.abort(),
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
      <span className="busy" role="status" data-testid="cleanup-status">
        <span className="spinner" aria-hidden="true" />
        {state.message ?? "Working…"}
        {state.chars
          ? ` · ${(state.chars / 1000).toFixed(1)}k characters written`
          : ""}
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
  return null;
}
