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
  waitForRun,
  withRecovery,
} from "../services/ai/builds/run-recovery";
import { heldRuns, holdRun } from "../services/ai/builds/build-history";
import { afterCancel, noteCancel } from "../services/ai/after-cancel";
import type { ToolGenerator } from "../services/ai/builds/generation";
import {
  forgetRequest,
  openRequest,
  rememberRequest,
  textFingerprint,
} from "../services/ai/open-request";
import { DEFAULT_MODEL } from "@practice-lab/generator";
import { AiProgress, PickedModel } from "../app/ai/AiProgress";
import {
  cantSend,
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

type Cleaned = { digest: LessonDigest; usage?: GenerateUsage };

/** The notes in a finished run's last event. */
const notesOf = (event: unknown): Cleaned | undefined => {
  const e = event as ({ type?: string } & Partial<Cleaned>) | undefined;
  return e?.type === "lesson" && e.digest
    ? { digest: e.digest, ...(e.usage ? { usage: e.usage } : {}) }
    : undefined;
};

/** Runs the AI lesson cleanup with the current key and model, with progress and cancel. */
export function useLessonCleanup() {
  const ai = useAi();
  const { analytics, user } = useServices();
  const [state, setState] = useState<CleanupState>({ busy: false });
  const abort = useRef<AbortController | null>(null);
  const running = useRef<{
    runId: string;
    cancel?: ToolGenerator["cancelRun"];
  } | null>(null);

  /** Stops it at the Worker too: cut off here only, it would finish there and use up a request. */
  const cancel = () => {
    abort.current?.abort();
    const run = running.current;
    if (!run?.cancel) return;
    noteCancel();
    void run.cancel(run.runId);
  };
  // Leaving the page: nobody would get the notes.
  useEffect(() => () => cancel(), []);

  /** `replace` stops the free run that's already going and cleans up this transcript instead. */
  async function run(
    transcript: string,
    replace = false,
  ): Promise<Cleaned | null> {
    const generator = ai.assistGenerator();
    if (!generator) {
      ai.askForAi();
      return null;
    }
    if (!isAuto(ai.model) && !ModelIdSchema.safeParse(ai.model).success) {
      setState({
        busy: false,
        error: `"${ai.model}" isn't a valid OpenRouter model id. Change it in Options.`,
      });
      return null;
    }
    const offline = cantSend();
    if (offline) {
      setState({ busy: false, error: offline });
      return null;
    }
    abort.current?.abort();
    const controller = new AbortController();
    abort.current = controller;
    setState({ busy: true, ...startProgress(Date.now()) });
    const runId = generator.runStatus ? crypto.randomUUID() : undefined;
    let release = () => {};
    const waitOn = (id: string, from: ToolGenerator) => {
      release();
      release = holdRun(id);
      running.current = { runId: id, cancel: from.cancelRun };
    };
    try {
      const about = await textFingerprint(transcript);
      // Asked for these very notes before the page was reloaded: the Worker went on, so they are collected.
      const earlier = replace
        ? undefined
        : await notesAskedBefore(about, controller.signal, waitOn);
      if (earlier) {
        setState({ busy: false });
        analytics.count("lesson_cleaned");
        return earlier;
      }
      if (runId) {
        waitOn(runId, generator);
        rememberRequest(user.id, {
          runId,
          kind: "lesson",
          about,
          at: Date.now(),
        });
      }
      const result = await withRecovery(
        (signal) =>
          afterCancel(signal, () =>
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
                onOwnKey: () => {
                  if (runId) forgetRequest(user.id, runId);
                },
              },
            ),
          ),
        {
          runId,
          ...(generator.runStatus
            ? { lookup: { status: generator.runStatus } }
            : {}),
          result: notesOf,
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
      if (abort.current === controller) {
        abort.current = null;
        running.current = null;
      }
      if (runId) forgetRequest(user.id, runId);
      release();
      if (generator.kind === "free") ai.refreshFree();
    }
  }

  /** The notes a request from before a reload made of this text, waited for if it is still running. */
  async function notesAskedBefore(
    about: string,
    signal: AbortSignal,
    waitOn: (runId: string, from: ToolGenerator) => void,
  ): Promise<Cleaned | undefined> {
    const from = ai.runLookup();
    const open = openRequest(user.id, "lesson", about);
    if (!open || !from?.runStatus) return undefined;
    if ((await heldRuns()).has(open.runId)) return undefined;
    waitOn(open.runId, from);
    setState((s) => ({ ...s, message: RECONNECTING }));
    try {
      return await waitForRun({
        runId: open.runId,
        lookup: { status: from.runStatus },
        result: notesOf,
        signal,
      });
    } catch (error) {
      // It came to nothing (or never arrived): they are asked for now.
      if (signal.aborted) throw error;
      return undefined;
    } finally {
      forgetRequest(user.id, open.runId);
    }
  }

  return {
    state,
    run,
    cancel,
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
