/**
 * The delivered stage of an AI build (Investigation 03, docs/investigations/03-build-quality.md).
 *
 * `build_done` and `gen_completed` mean the model returned a tool. They fire before the tool is saved
 * and before it runs, so a build can count as done and still never reach the musician. This module
 * adds the stage after that: the tool was saved and its preview ran for a moment with no errors
 * (`build_delivered`), or delivery stopped at a coarse, fixed stage (`build_delivery_failed`).
 *
 * Every parameter is a fixed enum: no prompt, source, error text, tool id or run id, so the events are
 * safe for Google Analytics (funnel.ts) and the daily counters (analytics.ts).
 */
import type { GenerateRequest } from "@practice-lab/protocol";
import type { Counter } from "../../services/analytics/analytics";
import type { FunnelEvent, FunnelParams } from "../../services/analytics/funnel";

/** How the request that produced this result began. */
export type DeliveryStep = "first_pass" | "auto_repair" | "manual_fix";
/** Whether the result came back on the request's own stream or was collected after a reconnect. */
export type DeliveryPath = "direct" | "reconnect";
/** Where delivery stopped. Never the error itself. */
export type DeliveryStage =
  | "save" // saving the version threw (storage, permissions, network)
  | "preview_errors" // the tool ran and reported errors (thrown, console.error, blocked calls)
  | "preview_stopped" // the sandbox stopped it (unresponsive, or it navigated away)
  | "preview_unavailable" // the sandbox couldn't be reached at all
  | "preview_timeout"; // it never reached "running" in time
/** What happens next: another automatic fix, or nothing (the musician sees the result as it is). */
export type DeliveryNext = "auto_repair" | "none";

/** How a watched run settled (useToolRun's `watch`). */
export interface RunOutcome {
  status: "ready" | "errors" | "stopped" | "unavailable" | "timeout";
  /** The run's errors, for the automatic fix. Never reported. */
  errors: string[];
}

export interface DeliveryContext {
  mode: GenerateRequest["mode"];
  /** Who pays, as build_start reports it (free, credits, key…). */
  source: string;
  path: DeliveryPath;
  step: DeliveryStep;
}

export interface DeliverySinks {
  funnel: (event: FunnelEvent, params: FunnelParams) => void;
  count: (counter: Counter) => void;
}

/** A source label as build_start sends it, kept to a short fixed shape. */
const cleanSource = (source: string) =>
  /^[a-z_]{1,16}$/.test(source) ? source : "other";

/** The fixed parameters every delivery event carries. */
export function deliveryParams(context: DeliveryContext): FunnelParams {
  return {
    mode: context.mode,
    source: cleanSource(context.source),
    path: context.path,
    step: context.step,
  };
}

/** The step a request is, from how it was started. */
export function stepFor(
  mode: GenerateRequest["mode"],
  automatic: boolean,
): DeliveryStep {
  if (mode !== "repair") return "first_pass";
  return automatic ? "auto_repair" : "manual_fix";
}

/**
 * Turn a settled run into a verdict: delivered, or the stage it stopped at and whether an automatic fix
 * follows. `attempt` is the request's attempt number (0 for a build or change, 1.. for fixes).
 */
export function previewVerdict(
  outcome: RunOutcome,
  attempt: number,
  maxRepairs: number,
):
  | { delivered: true }
  | { delivered: false; stage: DeliveryStage; next: DeliveryNext } {
  switch (outcome.status) {
    case "ready":
      return { delivered: true };
    case "errors":
    case "stopped":
      return {
        delivered: false,
        stage:
          outcome.status === "errors" ? "preview_errors" : "preview_stopped",
        // Only runs with errors go back to the model, and only up to the limit (useGeneration.autoFix).
        next:
          outcome.errors.length > 0 && attempt < maxRepairs
            ? "auto_repair"
            : "none",
      };
    case "unavailable":
      return { delivered: false, stage: "preview_unavailable", next: "none" };
    case "timeout":
      return { delivered: false, stage: "preview_timeout", next: "none" };
  }
}

/**
 * One request's delivery report: at most one event, whichever comes first. A terminal failure (no
 * automatic fix follows) also adds to the daily `gen_delivery_failed` counter; delivery adds to
 * `gen_delivered`.
 */
export function deliveryReport(context: DeliveryContext, sinks: DeliverySinks) {
  let reported = false;
  const once = (send: () => void) => {
    if (reported) return;
    reported = true;
    try {
      send();
    } catch {
      // Measurement never gets in the way of a build.
    }
  };
  return {
    delivered() {
      once(() => {
        sinks.count("gen_delivered");
        sinks.funnel("build_delivered", deliveryParams(context));
      });
    },
    failed(stage: DeliveryStage, next: DeliveryNext) {
      once(() => {
        if (next === "none") sinks.count("gen_delivery_failed");
        sinks.funnel("build_delivery_failed", {
          ...deliveryParams(context),
          stage,
          next,
        });
      });
    },
    /** Settle from a watched run; returns the verdict so the caller can start a fix. */
    settle(outcome: RunOutcome, attempt: number, maxRepairs: number) {
      const verdict = previewVerdict(outcome, attempt, maxRepairs);
      if (verdict.delivered) this.delivered();
      else this.failed(verdict.stage, verdict.next);
      return verdict;
    },
  };
}
