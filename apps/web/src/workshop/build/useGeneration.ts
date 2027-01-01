import { t } from "../../i18n";
import {
  ModelIdSchema,
  PromptImagesSchema,
  tooLongToSend,
  type GenerateRequest,
  type GenerateUsage,
  type MadeWith,
  type Thought,
  type Tool,
} from "@practice-lab/protocol";
import { useEffect, useRef, useState } from "react";
import { useLocation } from "react-router";
import { toolCollected } from "./tool-collected";
import { useAi } from "../../app/ai/ai";
import { uncheckedBrowser } from "../../app/ai/build-pool";
import { useServices } from "../../app/services";
import { rememberBuildRun } from "../../services/tools/drawings";
import { ServerError } from "../../services/credits/paid-limit";
import { buildVersionId, type VersionKind } from "../../services/tools/tools";
import {
  collectableBuilds,
  finishBuild,
  forgetBuildRun,
  heldRuns,
  holdRun,
  reopenBuild,
  startBuild,
  workshopPicked,
  type BuildEntry,
} from "../../services/ai/builds/build-history";
import {
  RECONNECTING,
  friendlyError,
  isNetworkFailure,
  toolResult,
  waitForRun,
  withRecovery,
} from "../../services/ai/builds/run-recovery";
import type { GenerateResult } from "@practice-lab/generator";
import {
  clearPausedBuild,
  isCreditsStop,
  forgetPausedBuild,
  forgetRunningBuild,
  loadPausedBuild,
  pauseFailedRun,
  rememberRunningBuild,
  runningBuild,
  savePausedBuild,
  type PausedBuild,
} from "../../services/ai/builds/paused-build";
import { reportFunnelOnce } from "../../services/analytics/funnel";
import {
  STILL_UNSAVED_TEXT,
  UNKEPT_TEXT,
  UNSAVED_TEXT,
  clearUnsavedBuild,
  keepUnsavedBuild,
  loadUnsavedBuilds,
  saveWithRetry,
  type UnsavedBuild,
} from "../../services/ai/builds/unsaved-build";
import {
  measureCheckoutReturn,
  withoutOrderDetails,
} from "../../services/credits/checkout-measurement";
import { checkoutMeasurement } from "../../app/credits/checkout-measurement-deps";
import { lookUpOrder } from "../../services/credits/billing";
import type { LessonLink } from "../../services/lessons/lesson-link";
import {
  FREE_API,
  type ToolGenerator,
} from "../../services/ai/builds/generation";
import { funnelConnected } from "../../services/analytics/funnel";
import { CREDITS_SHORT_CODE } from "@practice-lab/protocol";
import { failureReason, reportFunnel } from "../../services/analytics/funnel";
import {
  deliveryReport,
  stepFor,
  type DeliveryPath,
  type DeliveryStep,
  type RunOutcome,
} from "./delivery";
import type { GenerationState } from "../request/AiBar";
import { costsSoFar } from "./run-cost";
import { DEFAULT_MODEL } from "@practice-lab/generator";
import {
  cantSend,
  isAuto,
  modelFields,
  choiceFields,
  madeWithOf,
  progressAfter,
  startProgress,
  withThoughts,
} from "../../app/ai/ai-progress";

/** Automatic repair attempts after a generated tool fails on load. */
const MAX_REPAIRS = 2;

type Editable = { base: Tool; basedOn?: string };

interface GenerationDeps {
  /** Save the result as a version; returns the tool as saved. */
  /**
   * `review`: an AI change to a saved tool, which waits for the musician's Keep or Undo. `startedAt`: when
   * it was asked for, so an edit saved since then isn't replaced without asking. `elsewhere`: on another page,
   * so the tool on this one stays.
   */
  save: (
    tool: Tool,
    label: string,
    kind: VersionKind,
    extra: {
      usage?: GenerateUsage;
      madeWith?: MadeWith;
      basedOn?: string;
      review?: boolean;
      startedAt?: number;
      versionId?: string;
      elsewhere?: boolean;
    },
  ) => Promise<Tool>;
  /** Show and run a tool. */
  show: (tool: Tool) => void;
  /** Hear how the run just started went (ready, errors, stopped…), once it has had a moment. */
  watch: (onSettled: (outcome: RunOutcome) => void) => void;
  /** Link a newly built tool to the lesson it was asked for; true when it was. */
  linkCreated: (toolId: string, link: LessonLink) => Promise<boolean>;
  /** This page's own tool is still loading: a build from before a reload waits for it. */
  loading?: boolean;
  /** The AI has made something from these pictures: they aren't sent again with the next request. */
  picturesUsed?: (images: string[]) => void;
}

/** A fix has free uses of its own; a change is paid like a build. */
const kindOf = (mode: GenerateRequest["mode"]) =>
  mode === "repair" ? "fix" : "build";

/**
 * AI building and changing tools. Each result is saved and run; if a built tool reports errors as it
 * starts, they go back to the model for a fix, up to MAX_REPAIRS times.
 */
export function useGeneration(deps: GenerationDeps) {
  const ai = useAi();
  const { analytics, user, auth } = useServices();
  const [state, setState] = useState<GenerationState>({ busy: false });
  const abort = useRef<AbortController | null>(null);
  // The Worker request that's running, so Cancel also stops it there after its stream broke.
  const running = useRef<{
    runId: string;
    historyId: string;
    cancel?: ToolGenerator["cancelRun"];
    status?: ToolGenerator["runStatus"];
  } | null>(null);
  const cancelledAt = useRef(-Infinity);
  // Whether the Workshop is still open: a build can finish after the musician has left it.
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  // Finished builds whose save failed (E-2), for Save again, oldest first; also kept on the device.
  const unsaved = useRef<UnsavedBuild[]>([]);
  /** The one Save again and Discard are about: the newest. */
  const waiting = () => unsaved.current.at(-1);
  const forgetUnsaved = (historyId: string) => {
    unsaved.current = unsaved.current.filter(
      (kept) => kept.run.historyId !== historyId,
    );
    clearUnsavedBuild(user.id, historyId);
  };
  // Another build ran since: whatever became of it, the one that waits is offered again.
  useEffect(() => {
    const kept = waiting();
    if (state.busy || state.unsaved || !kept) return;
    setState((s) =>
      s.busy || s.unsaved
        ? s
        : {
            ...s,
            unsaved: true,
            unsavedMessage: STILL_UNSAVED_TEXT(kept.result.tool.manifest.title),
          },
    );
  }, [state.busy, state.unsaved]);
  const last = useRef<{
    request: GenerateRequest;
    label: string;
    attempt: number;
    basedOn?: string;
    review: boolean;
    step: DeliveryStep;
    carryOn?: PausedBuild;
    lessonLink?: LessonLink;
  } | null>(null);

  /** The month's shared pool, or this network's part of it, has no room for a fix: what they can do instead. */
  const noFreeFix = (reason?: string) =>
    `This tool can't be fixed for free right now. It stays as it is. ${
      ai.freeMessage ??
      reason ??
      "Sign in to get free AI tool builds of your own, or use your own OpenRouter key."
    }`;

  async function generate(
    request: GenerateRequest,
    label: string,
    attempt: number,
    basedOn?: string,
    review = false,
    replace = false,
    step: DeliveryStep = stepFor(request.mode, false),
    /** The build that ran short of credits this carries on, from its saved draft when there is one. */
    carryOn?: PausedBuild,
    /** The step of a lesson's plan the new tool is for. */
    lessonLink?: LessonLink,
  ) {
    const resume = carryOn?.resumeRunId;
    last.current = {
      request,
      label,
      attempt,
      basedOn,
      review,
      step,
      carryOn,
      lessonLink,
    };
    // Where the build was started. It can end after the musician has gone to another page, and a
    // paused build is offered again only on the page it belongs to.
    const startedOn = location.pathname;
    const generator =
      request.payWith === "free"
        ? ai.toolGenerator(kindOf(request.mode), true)
        : ai.toolGenerator(kindOf(request.mode));
    const payer = ai.payers[kindOf(request.mode)];
    if (!generator && request.mode === "repair" && ai.freeOffer?.pool) {
      setState({ busy: false, notice: noFreeFix() });
      return;
    }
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
    const tooLong = tooLongToSend(request);
    if (tooLong) {
      setState({ busy: false, error: tooLong });
      return;
    }
    const offline = cantSend();
    if (offline) {
      setState({
        busy: false,
        error: offline,
        ...(carryOn ? { paused: true } : {}),
      });
      return;
    }
    // It's running again. A failure below puts it back.
    if (carryOn) forgetPausedBuild(user.id, carryOn);
    abort.current?.abort();
    const previous = running.current;
    if (previous?.cancel) void previous.cancel(previous.runId);
    const controller = new AbortController();
    abort.current = controller;
    setState((s) => ({
      busy: true,
      ...startProgress(Date.now()),
      // On their own key this page does the building; a hosted build says when it no longer needs the page.
      ...(generator.kind === "browser" ? { closing: "loses" as const } : {}),
      building: {
        mode: request.mode,
        ...("prompt" in request && request.prompt
          ? { prompt: request.prompt }
          : {}),
      },
      // An automatic fix is part of its build: the cost line adds them up.
      ...(step === "auto_repair" ? { earlierCosts: costsSoFar(s) } : {}),
    }));
    // Auto's choice for this request, kept on the result so the line stays after it finishes.
    let pick: GenerationState["pick"];
    const started = performance.now();
    const startedAt = Date.now();
    // Recorded on this device, so a build that finishes after you've left the Workshop can be found.
    const owner = user.id;
    // A Worker request gets a run id: if its stream breaks, the result is collected from the Worker.
    const runId = generator.runStatus ? crypto.randomUUID() : undefined;
    // The gear's choices: sent by name, and kept with the version this makes.
    const choices = choiceFields(request.mode, ai.choices, payer);
    const madeWith = madeWithOf(choices, ai.model, ai.effort, payer);
    const history = startBuild(owner, {
      mode: request.mode,
      prompt: "prompt" in request ? request.prompt : undefined,
      model: ai.model,
      baseToolId: "base" in request ? request.base.manifest.id : undefined,
      ...(runId
        ? {
            run: {
              id: runId,
              label,
              attempt,
              basedOn,
              review,
              step,
              sentTo: generator.kind,
              startedOn,
              ...(madeWith ? { madeWith } : {}),
              ...(lessonLink ? { lessonLink } : {}),
            },
          }
        : {}),
    });
    const releaseRun = runId ? holdRun(runId) : () => {};
    if (runId) {
      rememberRunningBuild(owner, {
        ...pausedFrom(
          { request, label, attempt, basedOn, review, step, lessonLink },
          runId,
          CREDITS_SHORT_CODE,
          startedOn,
        ),
        ...(carryOn
          ? {
              carriedFrom: {
                ...(resume ? { resumeRunId: resume } : {}),
                code: carryOn.code,
                pausedAt: carryOn.pausedAt,
              },
            }
          : {}),
      });
    }
    running.current = runId
      ? {
          runId,
          historyId: history.id,
          cancel: generator.cancelRun,
          status: generator.runStatus,
        }
      : null;
    analytics.count("gen_started");
    // Who pays: the free allowance, credits, or the musician's own key (free AI is accounts only).
    const funnel = {
      mode: request.mode,
      source: generator.kind === "free" ? payer : generator.kind,
    };
    reportFunnel("build_start", funnel);
    // Whether the result had to be collected after the stream broke (for the delivered stage).
    let path: DeliveryPath = "direct";
    // The Worker carries on with it if this page closes, and keeps it until an app says it has it.
    let hosted = false;
    const lookup = runLookup(generator.runStatus, hearThoughts(controller));
    try {
      const result = await withRecovery(
        (signal, alive) =>
          afterCancel(signal, () =>
            generator.generate(
              {
                ...request,
                ...(resume ? { resume } : {}),
                ...modelFields(ai.model, DEFAULT_MODEL),
                ...choices,
                effort: ai.effort,
                ...(ai.about ? { about: ai.about } : {}),
                // How to save it, for whichever of their devices it reaches. Without an account it stays with this page.
                ...(generator.kind === "free" && !user.isGuest
                  ? {
                      keep: {
                        label: label.slice(0, 500),
                        review,
                        ...(basedOn ? { basedOn } : {}),
                        ...(madeWith ? { madeWith } : {}),
                      },
                    }
                  : {}),
              },
              (event) => {
                alive();
                if (event.type === "model") pick = event.pick;
                if (event.type === "hosted") {
                  hosted = true;
                  setState((s) => ({ ...s, closing: "fine" }));
                }
                setState((s) => progressAfter(s, event, Date.now()));
              },
              signal,
              {
                ...(replace ? { replace: true } : {}),
                ...(runId ? { runId } : {}),
                ...(ai.freeOffer?.thinking ? { thinking: true } : {}),
                onOwnKey: () => {
                  forgetBuildRun(owner, history.id);
                  if (runId) forgetRunningBuild(owner, runId);
                  setState((s) => ({ ...s, closing: "loses" }));
                },
              },
            ),
          ),
        {
          runId,
          ...(lookup.status ? { lookup: { status: lookup.status } } : {}),
          result: toolResult,
          signal: controller.signal,
          onReconnecting: () => {
            path = "reconnect";
            setState((s) => ({ ...s, message: RECONNECTING }));
          },
        },
      );
      analytics.count("gen_completed");
      reportFunnel("build_done", funnel);
      analytics.count("gen_ms", performance.now() - started);
      if (result.usage?.cost)
        analytics.count("gen_cost_micro_usd", result.usage.cost * 1e6);
      if (request.mode !== "repair" && request.images?.length)
        deps.picturesUsed?.(request.images);
      // It's made: Cancel has nothing to stop there any more, and must not collect it a second time.
      running.current = null;
      const kept = await deliver(result, {
        ...(runId ? { runId } : {}),
        ...(lookup.saved() ? { savedElsewhere: true } : {}),
        mode: request.mode,
        label,
        attempt,
        basedOn,
        review,
        historyId: history.id,
        prompt: "prompt" in request ? request.prompt : undefined,
        images: request.images,
        pick,
        ...(madeWith ? { madeWith } : {}),
        source: funnel.source,
        path,
        step,
        startedOn,
        startedAt,
        ...(carryOn ? { carriedOn: true } : {}),
        ...(lessonLink ? { lessonLink } : {}),
        ...(request.payWith === "free" ? { freeFixes: true } : {}),
      });
      // Not waited for: until this returns, the tool it made can't be fixed when it fails to start.
      if (hosted && kept && runId) void generator.buildSeen?.(runId);
    } catch (error) {
      // Replaced by a newer request (a fix, or one the musician started): that one owns the bar now.
      const replaced = abort.current !== controller;
      if (!controller.signal.aborted) {
        analytics.count("gen_failed");
        reportFunnel("build_failed", {
          ...funnel,
          reason: failureReason(error),
        });
      }
      const message = friendlyError((error as Error).message);
      // Out of credits, partway or before it could start: keep the build so it can carry on.
      const stopped =
        !controller.signal.aborted &&
        error instanceof ServerError &&
        isCreditsStop(error.code)
          ? pausedFrom(
              { request, label, attempt, basedOn, review, step, lessonLink },
              error.code === CREDITS_SHORT_CODE
                ? error.resumable
                  ? (runId ?? resume)
                  : undefined
                : resume,
              error.code as PausedBuild["code"],
              startedOn,
            )
          : // A Continue that failed for another reason (offline, the server) can be tried again.
            !controller.signal.aborted && carryOn
            ? carryOn
            : null;
      finishBuild(
        owner,
        history.id,
        controller.signal.aborted
          ? { status: "cancelled" }
          : {
              status: "failed",
              error: message,
              away: !mounted.current,
              // Its Continue is there.
              ...(stopped ? { page: stopped.path } : {}),
            },
      );
      if (stopped) savePausedBuild(owner, stopped);
      // They were told here. Not when only this page lost touch with it: it may finish yet.
      if (
        hosted &&
        runId &&
        !controller.signal.aborted &&
        !isNetworkFailure(error)
      )
        void generator.buildSeen?.(runId);
      // Google's check turned a visitor's browser away as the build started: no free build, and what to do instead.
      if (
        !replaced &&
        user.isGuest &&
        error instanceof ServerError &&
        error.code === "app_check"
      ) {
        setState({ busy: false, notice: uncheckedBrowser() });
        return;
      }
      // A free fix nothing pays for any more: a plain word about it, with the tool as it was.
      if (
        !replaced &&
        !stopped &&
        request.mode === "repair" &&
        ai.freeOffer?.pool &&
        error instanceof ServerError &&
        (error.code === "signed_out" || error.code === "used_up")
      ) {
        setState({
          busy: false,
          notice: noFreeFix(user.isGuest ? undefined : message),
        });
        return;
      }
      // The month's free builds for anyone ran out just now: from here it's as it is without them.
      if (
        !replaced &&
        user.isGuest &&
        error instanceof ServerError &&
        error.code === "signed_out"
      )
        ai.askForAi();
      const replaceable =
        !controller.signal.aborted &&
        error instanceof ServerError &&
        error.replaceable;
      if (!replaced)
        setState({
          busy: false,
          error: controller.signal.aborted ? "Cancelled." : message,
          replaceable,
          // Another build in the way of a Continue: Replace is the way on, and the paused bar hides it.
          ...(stopped && !replaceable ? { paused: true } : {}),
          ...(pick ? { pick } : {}),
        });
    } finally {
      if (abort.current === controller) abort.current = null;
      if (running.current?.runId === runId) running.current = null;
      releaseRun();
      // Kept only while the run might still be collected after a reload (when this never runs).
      if (runId) forgetRunningBuild(owner, runId);
      if (generator.kind === "free") ai.refreshFree();
    }
  }

  /** A build looked up while it runs says what the AI is thinking: shown unless another request has the bar. */
  const hearThoughts =
    (controller: AbortController) => (thoughts: readonly Thought[]) => {
      if (abort.current !== controller || controller.signal.aborted) return;
      setState((s) => (s.busy ? withThoughts(s, thoughts) : s));
    };

  /**
   * Right after Cancel the Worker still holds the credits of the request it is stopping, and refuses the next
   * one as "busy": asked again a few times, two seconds apart.
   */
  async function afterCancel<T>(
    signal: AbortSignal,
    ask: () => Promise<T>,
  ): Promise<T> {
    for (let again = 3; ; again--) {
      try {
        return await ask();
      } catch (error) {
        const stopping =
          error instanceof ServerError &&
          error.code === "busy" &&
          !error.replaceable &&
          Date.now() - cancelledAt.current < 30_000;
        if (!stopping || again === 0) throw error;
        await new Promise((resolve) => setTimeout(resolve, 2_000));
        if (signal.aborted) throw error;
      }
    }
  }

  /**
   * Tell the Worker to stop a request that was cancelled here. When it had already finished, the tool was
   * counted or charged, so it is collected after all. When the Worker can't be told (offline), the build
   * stays in the history as running: asked again once back online, or collected when the Workshop next opens.
   */
  async function stopThere(run: NonNullable<typeof running.current>) {
    if (!run.cancel) return;
    const owner = user.id;
    // The request here ends first: it says "Cancelled." and lets go of the bar.
    await new Promise((resolve) => setTimeout(resolve, 0));
    let reopened = false;
    // Asked about here until the Worker has heard: nothing else on this page collects it meanwhile.
    const release = holdRun(run.runId);
    try {
      for (let tries = 20; (await run.cancel(run.runId)) === null; tries--) {
        reopened = Boolean(reopenBuild(owner, run.historyId));
        if (!reopened || tries === 0) return;
        await backOnline();
      }
    } finally {
      release();
    }
    // It answers "stopped" for one that is just being settled, so look at what became of it.
    for (let again = 4; again > 0; again--) {
      const now = await run.status?.(run.runId).catch(() => null);
      if (now?.status === "done") {
        const entry = reopenBuild(owner, run.historyId);
        if (entry?.run && mounted.current)
          await latest.current.collect({ ...entry, run: entry.run });
        return;
      }
      if (now && now.status !== "running") break;
      await new Promise((resolve) => setTimeout(resolve, 1_500));
    }
    if (reopened) finishBuild(owner, run.historyId, { status: "cancelled" });
  }

  /**
   * Save a finished result, show it, and watch it start (fixing errors it reports). False when it couldn't
   * be saved.
   */
  async function deliver(
    result: GenerateResult,
    run: {
      mode: GenerateRequest["mode"];
      label: string;
      attempt: number;
      basedOn?: string;
      review: boolean;
      historyId: string;
      prompt?: string;
      images?: string[];
      pick?: GenerationState["pick"];
      madeWith?: MadeWith;
      source: string;
      path: DeliveryPath;
      step: DeliveryStep;
      /** The page the build was started on, when known. */
      startedOn?: string;
      /** When it was asked for. */
      startedAt?: number;
      /** The Worker's id for a hosted build (its picture is paid the same way). */
      runId?: string;
      /** Another device saved it already, and may have changed it since. */
      savedElsewhere?: boolean;
      /** A Continue: what else this page could carry on with stays. */
      carriedOn?: boolean;
      /** The step of a lesson's plan a new tool is for. */
      lessonLink?: LessonLink;
      /** A free fix of a build our free budget finished: the next one is free too. */
      freeFixes?: boolean;
    },
  ): Promise<boolean> {
    const owner = user.id;
    const linkTo = async (toolId: string) =>
      run.mode === "create" && run.lessonLink
        ? deps.linkCreated(toolId, run.lessonLink)
        : false;
    if (run.savedElsewhere) {
      const { id, title } = result.tool.manifest;
      // Only this device knows what it was for.
      await linkTo(id);
      const away = !mounted.current;
      finishBuild(owner, run.historyId, {
        status: "done",
        toolId: id,
        title,
        away,
      });
      if (away) toolCollected(id);
      setState({
        busy: false,
        summary: t("“{title}” is ready. It's in Your tools.", { title }),
      });
      return true;
    }
    // The delivered stage: saved, then running with no errors (workshop/build/delivery.ts).
    const report = deliveryReport(
      { mode: run.mode, source: run.source, path: run.path, step: run.step },
      { funnel: reportFunnel, count: (counter) => analytics.count(counter) },
    );
    const kind: VersionKind =
      run.mode === "create"
        ? "created"
        : run.mode === "repair"
          ? "repaired"
          : "changed";
    // Asked for on another tool's page than the one open now.
    const elsewhere =
      mounted.current &&
      run.startedOn !== undefined &&
      run.startedOn !== location.pathname;
    let saved: Tool;
    try {
      // A save that fails is tried again before anything is given up (E-2).
      saved = await saveWithRetry(() =>
        deps.save(result.tool, run.label, kind, {
          usage: result.usage,
          ...(run.madeWith ? { madeWith: run.madeWith } : {}),
          basedOn: run.basedOn,
          review: run.review,
          ...(run.startedAt ? { startedAt: run.startedAt } : {}),
          // Whoever else saves this build saves this same version: there is never a second one.
          ...(run.runId ? { versionId: buildVersionId(run.runId) } : {}),
          ...(elsewhere ? { elsewhere } : {}),
        }),
      );
    } catch {
      report.failed("save", "none");
      // E-2: the build was made, and maybe paid for: keep it on this device and offer Save again.
      // It's offered on the page it was asked for on, wherever the musician is by now.
      const { images: _images, ...rest } = run;
      const page = run.startedOn ?? location.pathname;
      const kept: UnsavedBuild = {
        result,
        run: rest,
        page,
        keptAt: Date.now(),
      };
      unsaved.current = [
        ...unsaved.current.filter(
          (other) => other.run.historyId !== run.historyId,
        ),
        kept,
      ];
      const error = keepUnsavedBuild(owner, kept) ? UNSAVED_TEXT : UNKEPT_TEXT;
      finishBuild(owner, run.historyId, {
        status: "failed",
        error,
        page,
        away: !mounted.current,
      });
      setState({
        busy: false,
        unsaved: true,
        error,
        ...(run.pick ? { pick: run.pick } : {}),
      });
      return false;
    }
    // Saved at last: this one doesn't wait for Save again any more. Another that does goes on waiting.
    if (unsaved.current.some((kept) => kept.run.historyId === run.historyId))
      forgetUnsaved(run.historyId);
    if (run.runId) rememberBuildRun(saved.manifest.id, run.runId);
    const linked = await linkTo(saved.manifest.id);
    // A paused build on the page this one was started from is replaced by it; one paused on another
    // page, or since this one was asked for, can still be carried on.
    if (run.startedOn !== undefined && !run.carriedOn)
      clearPausedBuild(owner, run.startedOn, run.startedAt);
    const apart =
      elsewhere && location.pathname !== `/t/${saved.manifest.id}/edit`;
    setState((s) => ({
      busy: false,
      summary: apart
        ? t("“{title}” is ready. It's in Your tools.", {
            title: saved.manifest.title,
          })
        : `${result.summary || "Your tool is ready."}${linked ? " It's linked to your lesson plan." : ""}`,
      usage: result.usage,
      ...(result.cost ? { cost: result.cost } : {}),
      ...(result.cost?.paid && run.runId
        ? { costRun: run.runId, costPending: true }
        : {}),
      ...(run.step === "auto_repair" && s.earlierCosts
        ? { earlierCosts: s.earlierCosts }
        : {}),
      ...(run.pick ? { pick: run.pick } : {}),
    }));
    const away = !mounted.current;
    finishBuild(owner, run.historyId, {
      status: "done",
      toolId: saved.manifest.id,
      title: saved.manifest.title,
      away,
    });
    // The pages open now (its tool's own Workshop again, or a list of tools) show what it saved.
    if (away) toolCollected(saved.manifest.id);
    // Left the Workshop meanwhile: the build is saved, but there is no preview here to run it, and
    // watching would time out and count as a failed delivery.
    if (!mounted.current || apart) return true;
    deps.show(saved);
    deps.watch((outcome) => {
      report.settle(outcome, run.attempt, MAX_REPAIRS);
      if (outcome.errors.length > 0)
        latest.current.autoFix(
          outcome.errors,
          run.prompt,
          run.images,
          run.attempt,
          saved,
          // Our free budget finished this build: its automatic fixes don't go back to the credits.
          run.freeFixes || (result.cost?.paid && result.cost.finishedFree),
        );
    });
    return true;
  }

  /**
   * A build whose stream broke before the page went away (iOS can reload a tab left in the
   * background): when the Workshop opens, collect it from the Worker if it finished, wait for it if
   * it's still running, or say plainly that it failed.
   */
  async function collect(
    entry: BuildEntry & { run: NonNullable<BuildEntry["run"]> },
  ) {
    // Whoever pays now, and whatever is left: this one was accepted when it was sent.
    const generator = ai.runLookup(entry.run.sentTo);
    if (!generator?.runStatus || abort.current) return;
    const controller = new AbortController();
    abort.current = controller;
    const releaseRun = holdRun(entry.run.id);
    const hosted = Boolean(ai.free?.background);
    const lookup = runLookup(generator.runStatus, hearThoughts(controller));
    running.current = {
      runId: entry.run.id,
      historyId: entry.id,
      cancel: generator.cancelRun,
      status: generator.runStatus,
    };
    setState({
      busy: true,
      ...startProgress(entry.startedAt, RECONNECTING),
      ...(hosted ? { closing: "fine" as const } : {}),
    });
    // The page it was started on, from its remembered request.
    const started = runningBuild(user.id, entry.run.id);
    try {
      const result = await waitForRun({
        runId: entry.run.id,
        lookup: { status: lookup.status ?? generator.runStatus },
        result: toolResult,
        signal: controller.signal,
      });
      running.current = null;
      const saved = await deliver(result, {
        ...(lookup.saved() ? { savedElsewhere: true } : {}),
        mode: entry.mode,
        ...entry.run,
        runId: entry.run.id,
        historyId: entry.id,
        ...(entry.prompt ? { prompt: entry.prompt } : {}),
        source:
          generator.kind !== "free"
            ? generator.kind
            : result.cost?.paid
              ? "credits"
              : "free",
        path: "reconnect",
        startedAt: entry.startedAt,
        ...(started ? { startedOn: started.path } : {}),
        ...(started?.carriedFrom ? { carriedOn: true } : {}),
        // Entries saved before the step was recorded: a fix is counted as automatic.
        step: entry.run.step ?? stepFor(entry.mode, true),
      });
      if (hosted && saved) void generator.buildSeen?.(entry.run.id);
    } catch (error) {
      const message = friendlyError((error as Error).message);
      // Ran short of credits while the page was away, or was a Continue that failed: it can carry on.
      const kept = controller.signal.aborted
        ? null
        : pauseFailedRun(
            user.id,
            entry.run.id,
            error instanceof ServerError
              ? { code: error.code, resumable: error.resumable }
              : {},
          );
      // Its Continue is on the page it was asked for on, which may not be this one.
      const elsewhere = kept !== null && kept.path !== location.pathname;
      finishBuild(
        user.id,
        entry.id,
        controller.signal.aborted
          ? { status: "cancelled" }
          : {
              status: "failed",
              error: message,
              away: !mounted.current || elsewhere,
              ...(kept ? { page: kept.path } : {}),
            },
      );
      if (hosted && !controller.signal.aborted)
        void generator.buildSeen?.(entry.run.id);
      // Not when a newer request replaced it: that one owns the bar now.
      if (abort.current === controller)
        setState({
          busy: false,
          error: controller.signal.aborted ? "Cancelled." : message,
          ...(kept && !elsewhere ? { paused: true } : {}),
        });
    } finally {
      if (abort.current === controller) abort.current = null;
      if (running.current?.runId === entry.run.id) running.current = null;
      releaseRun();
      forgetRunningBuild(user.id, entry.run.id);
      // Its hold is settled now: what can pay may have changed.
      if (generator.kind === "free") ai.refreshFree();
    }
  }

  // Back from Stripe Checkout (a build that ran short of credits sends the buyer back here): as in
  // Settings, GA4's `purchase` only once the Worker confirms this account's order was paid
  // (investigation 06), and the order details leave the address. Then offer the paused build again.
  const returnSearch = useRef(location.search);
  const measured = useRef(false);
  useEffect(() => {
    const search = returnSearch.current;
    if (!new URLSearchParams(search).has("credits")) return;
    if (measured.current || user.isGuest || !funnelConnected()) return;
    measured.current = true;
    void measureCheckoutReturn(
      checkoutMeasurement(async (order) =>
        lookUpOrder(await auth.idToken(), order),
      ),
      search,
      Boolean(FREE_API),
    );
  }, [auth, user.isGuest]);
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    if (params.has("credits")) {
      if (params.get("credits") === "cancelled")
        reportFunnelOnce("checkout_cancelled");
      // The Workshop has no "bought" notice of its own (the paused build's bar says it), so `credits` goes too.
      const rest = new URLSearchParams(withoutOrderDetails(location.search));
      rest.delete("credits");
      const cleaned = rest.toString();
      history.replaceState(
        history.state,
        "",
        `${location.pathname}${cleaned ? `?${cleaned}` : ""}${location.hash}`,
      );
    }
    unsaved.current = loadUnsavedBuilds(user.id, location.pathname);
    const kept = waiting();
    if (kept)
      setState((s) =>
        s.busy ? s : { busy: false, unsaved: true, error: UNSAVED_TEXT },
      );
  }, [user.id]);
  // The build paused on this page, each page its own: the Workshop goes from one tool to the next as it is.
  // Read again at each visit (`key`): "Open" in the notice about one can lead to the page already open.
  const { pathname: path, key: visit } = useLocation();
  const showPaused = () => {
    const paused = loadPausedBuild(user.id, location.pathname);
    setState((s) => {
      if (s.busy || s.unsaved) return s;
      if (!paused) return s.paused ? { busy: false } : s;
      return {
        busy: false,
        paused: true,
        error:
          paused.code === CREDITS_SHORT_CODE && paused.resumeRunId
            ? "There weren't enough credits left to finish this build. Add credits, then Continue: it carries on from where it stopped."
            : "This build needs more credits than you have. Add credits, then Continue.",
      };
    });
  };
  useEffect(showPaused, [user.id, path, visit]);

  // Back from Checkout with credits bought: Stripe's word to the Worker can come seconds later, and until
  // the page knows of them Continue would only say there are none.
  const refreshFree = ai.refreshFree;
  useEffect(() => {
    if (new URLSearchParams(returnSearch.current).get("credits") !== "bought")
      return;
    const timers = [2_000, 6_000, 15_000, 40_000].map((ms) =>
      setTimeout(refreshFree, ms),
    );
    return () => timers.forEach(clearTimeout);
  }, [refreshFree]);

  // Once AI is ready: anything left to collect from before a reload (only Worker requests have one).
  const collected = useRef<string | null>(null);
  const canLookUp = ai.runLookup() !== null;
  useEffect(() => {
    // The tool still loading would be drawn over the change collected for it.
    if (deps.loading) return;
    if (collected.current === user.id || !ai.ready || !canLookUp) return;
    collected.current = user.id;
    // Not a build another tab of this browser is still waiting on (bug hunt O).
    void heldRuns().then((elsewhere) => {
      const [newest] = collectableBuilds(user.id, Date.now(), elsewhere);
      if (newest?.run)
        void latest.current.collect({ ...newest, run: newest.run });
      // The older ones don't wait for this page to be left (collect-builds.ts).
      workshopPicked(user.id);
    });
  }, [ai.ready, canLookUp, user.id, deps.loading]);

  function repair(
    errors: string[],
    prompt: string | undefined,
    images: string[] | undefined,
    attempt: number,
    { base, basedOn }: Editable,
    review = false,
    automatic = false,
    free = false,
  ) {
    void generate(
      {
        mode: "repair",
        base,
        errors: errors.slice(0, 20),
        prompt,
        ...(images?.length ? { images } : {}),
        ...(free ? { payWith: "free" as const } : {}),
      },
      attempt > 1 ? `Automatic fix ${attempt}` : "Fixed errors",
      attempt,
      basedOn,
      review,
      false,
      stepFor("repair", automatic),
    );
  }

  /** A generated tool reported errors as it started: send them back, or give up after MAX_REPAIRS. */
  function autoFix(
    errors: string[],
    prompt: string | undefined,
    images: string[] | undefined,
    attempt: number,
    tool: Tool,
    free = false,
  ) {
    // The musician started another request since this run: leave it be.
    if (abort.current) return;
    if (attempt >= MAX_REPAIRS) {
      // Each request "finished", but the tool still doesn't run: count it, or the admin numbers
      // would call it a success (docs/plans/ai-and-money/build-reliability.md).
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
    repair(
      errors,
      prompt,
      images,
      attempt + 1,
      { base: tool },
      false,
      true,
      free,
    );
  }

  // The run is checked a few seconds after generation finished: use that render's AI settings.
  const latest = useRef({ autoFix, collect });
  latest.current = { autoFix, collect };

  return {
    state,
    setState,
    create: (
      prompt: string,
      lesson?: string,
      images?: string[],
      lessonLink?: LessonLink,
    ) =>
      void generate(
        {
          mode: "create",
          prompt,
          lesson,
          ...(images?.length ? { images } : {}),
        },
        `Built: ${prompt}`,
        0,
        undefined,
        false,
        false,
        undefined,
        undefined,
        lessonLink,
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
    cancel: () => {
      abort.current?.abort();
      cancelledAt.current = Date.now();
      // After its stream broke the Worker keeps going: tell it to stop too.
      const run = running.current;
      if (run) void stopThere(run);
    },
    /**
     * Carry on with the build that ran short of credits: from its saved draft when the Worker still
     * has it, else the same request again (what was typed is kept either way).
     */
    continuePaused: () => {
      const paused = loadPausedBuild(user.id, location.pathname);
      if (!paused) return;
      // Nothing can run yet (the AI status is still loading, or no way to pay is set up): ask, and
      // keep the paused build for the next press instead of throwing it away.
      if (!ai.toolGenerator(kindOf(paused.request.mode))) {
        // Credits bought a moment ago may not have been counted yet when the page looked.
        ai.refreshFree();
        ai.askForAi();
        return;
      }
      void generate(
        paused.request,
        paused.label,
        paused.attempt,
        paused.basedOn,
        paused.review,
        false,
        paused.step ?? stepFor(paused.request.mode, false),
        paused,
        paused.lessonLink,
      );
    },
    /** Save the build whose save failed again (E-2). */
    saveAgain: () => {
      const kept = waiting();
      if (!kept || abort.current) return;
      setState({ busy: false, unsaved: true, saving: true });
      void deliver(kept.result, kept.run).catch((error: unknown) =>
        setState({
          busy: false,
          // Saved, then a later step failed: nothing is left to save again.
          unsaved: unsaved.current.includes(kept),
          error: friendlyError((error as Error).message),
        }),
      );
    },
    /** Throw away the build whose save failed, after the musician said so. */
    discardUnsaved: () => {
      const kept = waiting();
      if (kept) forgetUnsaved(kept.run.historyId);
      setState({ busy: false });
    },
    /** Forget the paused build; another one of this page is offered next. */
    discardPaused: () => {
      const paused = loadPausedBuild(user.id, location.pathname);
      if (paused) forgetPausedBuild(user.id, paused);
      setState({ busy: false });
      showPaused();
    },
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
          saved.step,
          saved.carryOn,
          saved.lessonLink,
        );
    },
  };
}

/** When the connection is back; on one that is up in name only, a while later. */
const backOnline = () =>
  new Promise<void>((resolve) => {
    const done = () => {
      clearTimeout(timer);
      window.removeEventListener("online", done);
      resolve();
    };
    const timer = navigator.onLine ? setTimeout(done, 15_000) : undefined;
    window.addEventListener("online", done);
  });

/** What a build that stopped for credits needs to carry on (services/ai/builds/paused-build.ts). */
function pausedFrom(
  run: {
    request: GenerateRequest;
    label: string;
    attempt: number;
    basedOn?: string;
    review: boolean;
    step: DeliveryStep;
    lessonLink?: LessonLink;
  },
  resumeRunId: string | undefined,
  code: PausedBuild["code"],
  path: string,
): PausedBuild {
  return {
    request: run.request,
    label: run.label,
    attempt: run.attempt,
    ...(run.basedOn ? { basedOn: run.basedOn } : {}),
    review: run.review,
    step: run.step,
    ...(run.lessonLink ? { lessonLink: run.lessonLink } : {}),
    path,
    ...(resumeRunId ? { resumeRunId } : {}),
    code,
    pausedAt: Date.now(),
  };
}

/**
 * A run lookup that remembers whether another device saved the build already, and passes on what the AI is
 * thinking while it runs.
 */
function runLookup(
  status: ToolGenerator["runStatus"],
  onThoughts: (thoughts: readonly Thought[]) => void,
) {
  let saved = false;
  return {
    saved: () => saved,
    status:
      status &&
      (async (runId: string) => {
        const run = await status(runId);
        saved = run.saved === true;
        if (run.status === "running" && run.thinking) onThoughts(run.thinking);
        return run;
      }),
  };
}
