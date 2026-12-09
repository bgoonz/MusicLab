import {
  ModelIdSchema,
  PromptImagesSchema,
  type GenerateRequest,
  type GenerateUsage,
  type Tool,
} from "@practice-lab/protocol";
import { useRef, useState } from "react";
import { useAi } from "../app/ai";
import { useServices } from "../app/services";
import { ServerError } from "../services/paid-limit";
import type { VersionKind } from "../services/tools";
import { finishBuild, startBuild } from "../services/build-history";
import { failureReason, reportFunnel } from "../services/funnel";
import type { GenerationState } from "./AiBar";
import { DEFAULT_MODEL } from "@practice-lab/generator";
import {
  isAuto,
  modelFields,
  progressAfter,
  startProgress,
} from "../app/ai-progress";

/** Automatic repair attempts after a generated tool fails on load. */
const MAX_REPAIRS = 2;

type Editable = { base: Tool; basedOn?: string };

interface GenerationDeps {
  /** Save the result as a version; returns the tool as saved. */
  /** `review`: an AI change to a saved tool, which waits for the musician's Keep or Undo. */
  save: (
    tool: Tool,
    label: string,
    kind: VersionKind,
    extra: { usage?: GenerateUsage; basedOn?: string; review?: boolean },
  ) => Promise<Tool>;
  /** Show and run a tool. */
  show: (tool: Tool) => void;
  /** Hear the errors of the run just started, once it has had a moment. */
  watch: (onSettled: (errors: string[]) => void) => void;
  /** Link a newly built tool to the lesson it's for; true when it was. */
  linkCreated: (toolId: string) => Promise<boolean>;
}

/**
 * AI building and changing tools. Each result is saved and run; if a built tool reports errors as it
 * starts, they go back to the model for a fix, up to MAX_REPAIRS times.
 */
export function useGeneration(deps: GenerationDeps) {
  const ai = useAi();
  const { analytics, user } = useServices();
  const [state, setState] = useState<GenerationState>({ busy: false });
  const abort = useRef<AbortController | null>(null);
  const last = useRef<{
    request: GenerateRequest;
    label: string;
    attempt: number;
    basedOn?: string;
    review: boolean;
  } | null>(null);

  async function generate(
    request: GenerateRequest,
    label: string,
    attempt: number,
    basedOn?: string,
    review = false,
    replace = false,
  ) {
    last.current = { request, label, attempt, basedOn, review };
    const generator = ai.toolGenerator();
    if (!generator) {
      ai.askForAi();
      return;
    }
    if (!isAuto(ai.model) && !ModelIdSchema.safeParse(ai.model).success) {
      setState({
        busy: false,
        error: `"${ai.model}" isn't a valid OpenRouter model id (like anthropic/claude-opus-5.5).`,
      });
      return;
    }
    if (
      request.images?.length &&
      !PromptImagesSchema.safeParse(request.images).success
    ) {
      setState({
        busy: false,
        error:
          "One of the pictures can't be sent. Remove it and try a smaller JPEG or PNG.",
      });
      return;
    }
    abort.current?.abort();
    const controller = new AbortController();
    abort.current = controller;
    setState({ busy: true, ...startProgress(Date.now()) });
    // Auto's choice for this request, kept on the result so the line stays after it finishes.
    let pick: GenerationState["pick"];
    const started = performance.now();
    // Recorded on this device, so a build that finishes after you've left the Workshop can be found.
    const owner = user.id;
    const history = startBuild(owner, {
      mode: request.mode,
      prompt: "prompt" in request ? request.prompt : undefined,
      model: ai.model,
      baseToolId: "base" in request ? request.base.manifest.id : undefined,
    });
    analytics.count("gen_started");
    // Who pays: the free allowance, credits, or the musician's own key (free AI is accounts only).
    const funnel = {
      mode: request.mode,
      source: generator.kind === "free" ? ai.payer : generator.kind,
    };
    reportFunnel("build_start", funnel);
    try {
      const result = await generator.generate(
        {
          ...request,
          ...modelFields(ai.model, DEFAULT_MODEL),
          effort: ai.effort,
          ...(ai.about ? { about: ai.about } : {}),
        },
        (event) => {
          if (event.type === "model") pick = event.pick;
          setState((s) => progressAfter(s, event, Date.now()));
        },
        controller.signal,
        replace ? { replace: true } : undefined,
      );
      analytics.count("gen_completed");
      reportFunnel("build_done", funnel);
      analytics.count("gen_ms", performance.now() - started);
      if (result.usage?.cost)
        analytics.count("gen_cost_micro_usd", result.usage.cost * 1e6);
      const kind: VersionKind =
        request.mode === "create"
          ? "created"
          : request.mode === "repair"
            ? "repaired"
            : "changed";
      const saved = await deps.save(result.tool, label, kind, {
        usage: result.usage,
        basedOn,
        review,
      });
      const linked =
        request.mode === "create" &&
        (await deps.linkCreated(saved.manifest.id));
      setState({
        busy: false,
        summary: `${result.summary || "Your tool is ready."}${linked ? " It's linked to your lesson plan." : ""}`,
        usage: result.usage,
        ...(pick ? { pick } : {}),
      });
      finishBuild(owner, history.id, {
        status: "done",
        toolId: saved.manifest.id,
        title: saved.manifest.title,
      });
      deps.show(saved);
      const prompt = "prompt" in request ? request.prompt : undefined;
      const images = request.images;
      deps.watch((errors) =>
        latest.current.autoFix(errors, prompt, images, attempt, saved),
      );
    } catch (error) {
      if (!controller.signal.aborted) {
        analytics.count("gen_failed");
        reportFunnel("build_failed", {
          ...funnel,
          reason: failureReason(error),
        });
      }
      finishBuild(
        owner,
        history.id,
        controller.signal.aborted
          ? { status: "cancelled" }
          : { status: "failed", error: (error as Error).message },
      );
      setState({
        busy: false,
        error: controller.signal.aborted
          ? "Cancelled."
          : (error as Error).message,
        replaceable:
          !controller.signal.aborted &&
          error instanceof ServerError &&
          error.replaceable,
        ...(pick ? { pick } : {}),
      });
    } finally {
      if (abort.current === controller) abort.current = null;
      if (generator.kind === "free") ai.refreshFree();
    }
  }

  function repair(
    errors: string[],
    prompt: string | undefined,
    images: string[] | undefined,
    attempt: number,
    { base, basedOn }: Editable,
    review = false,
  ) {
    void generate(
      {
        mode: "repair",
        base,
        errors: errors.slice(0, 20),
        prompt,
        ...(images?.length ? { images } : {}),
      },
      attempt > 1 ? `Automatic fix ${attempt}` : "Fixed errors",
      attempt,
      basedOn,
      review,
    );
  }

  /** A generated tool reported errors as it started: send them back, or give up after MAX_REPAIRS. */
  function autoFix(
    errors: string[],
    prompt: string | undefined,
    images: string[] | undefined,
    attempt: number,
    tool: Tool,
  ) {
    if (attempt >= MAX_REPAIRS) {
      // Each request "finished", but the tool still doesn't run: count it, or the admin numbers
      // would call it a success (docs/plans/build-reliability.md).
      analytics.count("gen_failed");
      reportFunnel("build_failed", {
        mode: "repair",
        source: "auto_fix",
        reason: "runtime_errors",
      });
      setState((s) => ({
        ...s,
        error: `The tool still has errors after ${MAX_REPAIRS} automatic fixes. Use "Fix with AI" to try again, or change your request.`,
      }));
      return;
    }
    setState((s) => ({ ...s, summary: undefined }));
    repair(errors, prompt, images, attempt + 1, { base: tool });
  }

  // The run is checked a few seconds after generation finished: use that render's AI settings.
  const latest = useRef({ autoFix });
  latest.current = { autoFix };

  return {
    state,
    setState,
    create: (prompt: string, lesson?: string, images?: string[]) =>
      void generate(
        {
          mode: "create",
          prompt,
          lesson,
          ...(images?.length ? { images } : {}),
        },
        `Built: ${prompt}`,
        0,
      ),
    // A change to your own tool waits for Keep or Undo; a change to a template makes a new tool of yours.
    refine: (prompt: string, { base, basedOn }: Editable, images?: string[]) =>
      void generate(
        { mode: "refine", prompt, base, ...(images?.length ? { images } : {}) },
        `Changed: ${prompt}`,
        0,
        basedOn,
        !basedOn,
      ),
    /** "Fix with AI": send these errors back for a fix (also kept or undone, like any AI change). */
    fix: (errors: string[], editable: Editable) =>
      repair(errors, undefined, undefined, 1, editable, !editable.basedOn),
    cancel: () => abort.current?.abort(),
    /** Stop the free run that's already going and start the request that was just refused. */
    replaceRunning: () => {
      const saved = last.current;
      if (saved)
        void generate(
          saved.request,
          saved.label,
          saved.attempt,
          saved.basedOn,
          saved.review,
          true,
        );
    },
  };
}
