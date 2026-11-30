import { ModelIdSchema, type GenerateUsage, type LessonDigest } from "@practice-lab/protocol";
import { useEffect, useRef, useState } from "react";
import { useAi } from "../app/ai";
import { useServices } from "../app/services";

export interface CleanupState {
  busy: boolean;
  message?: string;
  chars?: number;
  error?: string;
}

/** Runs the AI lesson cleanup with the current key and model, with progress and cancel. */
export function useLessonCleanup() {
  const ai = useAi();
  const { analytics } = useServices();
  const [state, setState] = useState<CleanupState>({ busy: false });
  const abort = useRef<AbortController | null>(null);

  useEffect(() => () => abort.current?.abort(), []);

  async function run(transcript: string): Promise<{ digest: LessonDigest; usage?: GenerateUsage } | null> {
    const generator = ai.assistGenerator();
    if (!generator) {
      ai.openKeySettings();
      return null;
    }
    if (!ModelIdSchema.safeParse(ai.model).success) {
      setState({ busy: false, error: `"${ai.model}" isn't a valid OpenRouter model id. Change it in the Workshop's model box.` });
      return null;
    }
    abort.current?.abort();
    const controller = new AbortController();
    abort.current = controller;
    setState({ busy: true, message: "Starting…" });
    try {
      const result = await generator.digestLesson({ transcript, model: ai.model, effort: "medium", ...(ai.about ? { about: ai.about } : {}) }, (event) => {
        if (event.type === "status") setState((s) => ({ ...s, message: event.message }));
        if (event.type === "progress") setState((s) => ({ ...s, chars: event.chars }));
      }, controller.signal);
      setState({ busy: false });
      analytics.count("lesson_cleaned");
      return result;
    } catch (error) {
      setState({ busy: false, error: controller.signal.aborted ? "Cancelled." : (error as Error).message });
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
    hasKey: ai.assistSource !== "none",
    /** Why cleanup can't run (no key, free requests used up…), or null. */
    needs: ai.assistMessage,
    /** Free requests left, when cleanup uses them. */
    free: ai.assistSource === "free" && ai.free ? ai.free.assists : null,
    ready: ai.ready,
    openKeySettings: ai.openKeySettings,
  };
}

export function CleanupStatus({ state }: { state: CleanupState }) {
  if (state.busy) {
    return (
      <span className="busy" role="status" data-testid="cleanup-status">
        <span className="spinner" aria-hidden="true" />
        {state.message ?? "Working…"}
        {state.chars ? ` · ${(state.chars / 1000).toFixed(1)}k characters written` : ""}
      </span>
    );
  }
  if (state.error) return <span className="error" role="alert" data-testid="cleanup-status">{state.error}</span>;
  return null;
}
