import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Counter } from "../../services/analytics/analytics";
import type { FunnelEvent, FunnelParams } from "../../services/analytics/funnel";
import {
  deliveryParams,
  deliveryReport,
  previewVerdict,
  stepFor,
  type DeliveryContext,
  type RunOutcome,
} from "./delivery";
import { CHECK_MS, READY_TIMEOUT_MS, createRunWatcher } from "./run-watch";

const MAX_REPAIRS = 2;

function sinks() {
  const events: { event: FunnelEvent; params: FunnelParams }[] = [];
  const counts: Counter[] = [];
  return {
    events,
    counts,
    sinks: {
      funnel: (event: FunnelEvent, params: FunnelParams) =>
        events.push({ event, params }),
      count: (counter: Counter) => counts.push(counter),
    },
  };
}

const create: DeliveryContext = {
  mode: "create",
  source: "free",
  path: "direct",
  step: "first_pass",
};

/** Fake timers the watcher can use without a window. */
const timers = {
  set: (fn: () => void, ms: number) => setTimeout(fn, ms) as unknown as number,
  clear: (id: number) => clearTimeout(id),
};

describe("delivery events", () => {
  it("carry only fixed enums", () => {
    expect(deliveryParams(create)).toEqual({
      mode: "create",
      source: "free",
      path: "direct",
      step: "first_pass",
    });
    // Anything that isn't a short lower-case label is never passed through.
    expect(
      deliveryParams({ ...create, source: "sk-or-v1-secret Key" }).source,
    ).toBe("other");
  });

  it("names the step from how a request began", () => {
    expect(stepFor("create", false)).toBe("first_pass");
    expect(stepFor("refine", true)).toBe("first_pass");
    expect(stepFor("repair", true)).toBe("auto_repair");
    expect(stepFor("repair", false)).toBe("manual_fix");
  });

  it("report delivery once, and count it", () => {
    const { events, counts, sinks: s } = sinks();
    const report = deliveryReport(create, s);
    report.delivered();
    report.delivered();
    report.failed("preview_timeout", "none");
    expect(events).toEqual([
      { event: "build_delivered", params: deliveryParams(create) },
    ]);
    expect(counts).toEqual(["gen_delivered"]);
  });

  it("count a failure only when nothing follows it", () => {
    const first = sinks();
    deliveryReport(create, first.sinks).failed("preview_errors", "auto_repair");
    expect(first.counts).toEqual([]);
    expect(first.events[0]).toEqual({
      event: "build_delivery_failed",
      params: {
        ...deliveryParams(create),
        stage: "preview_errors",
        next: "auto_repair",
      },
    });

    const last = sinks();
    deliveryReport(create, last.sinks).failed("save", "none");
    expect(last.counts).toEqual(["gen_delivery_failed"]);
  });

  it("never let a broken sender stop a build", () => {
    const report = deliveryReport(create, {
      funnel: () => {
        throw new Error("blocked");
      },
      count: () => {},
    });
    expect(() => report.delivered()).not.toThrow();
  });
});

describe("preview verdicts", () => {
  const outcome = (status: RunOutcome["status"], errors: string[] = []) => ({
    status,
    errors,
  });

  it("send errors back while fixes remain, then stop", () => {
    expect(previewVerdict(outcome("errors", ["x"]), 0, MAX_REPAIRS)).toEqual({
      delivered: false,
      stage: "preview_errors",
      next: "auto_repair",
    });
    expect(previewVerdict(outcome("errors", ["x"]), 2, MAX_REPAIRS)).toEqual({
      delivered: false,
      stage: "preview_errors",
      next: "none",
    });
    expect(
      previewVerdict(outcome("stopped", ["hung"]), 1, MAX_REPAIRS),
    ).toMatchObject({
      stage: "preview_stopped",
      next: "auto_repair",
    });
  });

  it("never repair a sandbox that didn't start", () => {
    expect(
      previewVerdict(outcome("unavailable"), 0, MAX_REPAIRS),
    ).toMatchObject({
      stage: "preview_unavailable",
      next: "none",
    });
    expect(previewVerdict(outcome("timeout"), 0, MAX_REPAIRS)).toMatchObject({
      stage: "preview_timeout",
      next: "none",
    });
  });
});

describe("the run watcher", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("settles ready after a quiet moment of running", () => {
    const w = createRunWatcher(timers);
    const settled: RunOutcome[] = [];
    w.start();
    w.watch((o) => settled.push(o));
    w.status("booting");
    w.status("running");
    vi.advanceTimersByTime(CHECK_MS - 1);
    expect(settled).toEqual([]);
    vi.advanceTimersByTime(1);
    expect(settled).toEqual([{ status: "ready", errors: [] }]);
  });

  it("settles with the errors reported while it ran, once each", () => {
    const w = createRunWatcher(timers);
    const settled: RunOutcome[] = [];
    w.start();
    w.watch((o) => settled.push(o));
    w.status("running");
    w.error("Error: boom (line 3)");
    w.error("Error: boom (line 3)");
    vi.advanceTimersByTime(CHECK_MS);
    expect(settled).toEqual([
      { status: "errors", errors: ["Error: boom (line 3)"] },
    ]);
  });

  it("settles stopped at once when the sandbox stops the tool", () => {
    const w = createRunWatcher(timers);
    const settled: RunOutcome[] = [];
    w.start();
    w.watch((o) => settled.push(o));
    w.status("running");
    w.status("unresponsive", "The tool stopped responding.");
    expect(settled).toEqual([
      { status: "stopped", errors: ["The tool stopped responding."] },
    ]);
    vi.advanceTimersByTime(READY_TIMEOUT_MS);
    expect(settled).toHaveLength(1);
  });

  it("times out a run that never starts, and reports an unreachable sandbox", () => {
    const w = createRunWatcher(timers);
    const settled: RunOutcome[] = [];
    w.start();
    w.watch((o) => settled.push(o));
    vi.advanceTimersByTime(READY_TIMEOUT_MS);
    expect(settled).toEqual([{ status: "timeout", errors: [] }]);

    w.start();
    w.watch((o) => settled.push(o));
    w.status("unavailable", "did not start");
    expect(settled[1]).toEqual({ status: "unavailable", errors: [] });
  });

  it("drops the watch when another run replaces it", () => {
    const w = createRunWatcher(timers);
    const settled: RunOutcome[] = [];
    w.start();
    w.watch((o) => settled.push(o));
    w.start(); // the musician ran something else
    w.status("running");
    vi.advanceTimersByTime(READY_TIMEOUT_MS);
    expect(settled).toEqual([]);
  });

  it("a live sandbox that falls back still settles when the copy runs", () => {
    const w = createRunWatcher(timers);
    const settled: RunOutcome[] = [];
    w.start();
    w.watch((o) => settled.push(o));
    // ToolFrame swallows "unavailable" when it can fall back, so the watcher only sees the new boot.
    vi.advanceTimersByTime(8_000);
    w.status("booting");
    w.status("running");
    vi.advanceTimersByTime(CHECK_MS);
    expect(settled).toEqual([{ status: "ready", errors: [] }]);
  });
});

/**
 * The whole delivered stage as useGeneration drives it, with the save, the sandbox and the model
 * stubbed: each request's deliver() makes a report, the watcher settles the run, and errors go back
 * for an automatic fix up to MAX_REPAIRS.
 */
describe("delivery across a build and its fixes", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  type Run = "healthy" | "broken" | "hangs" | "save_fails";

  async function build(
    runs: Run[],
    first: Pick<DeliveryContext, "mode" | "path" | "step"> = {
      mode: "create",
      path: "direct",
      step: "first_pass",
    },
  ) {
    const { events, counts, sinks: s } = sinks();
    const watcher = createRunWatcher(timers);
    let attempt = first.step === "manual_fix" ? 1 : 0;
    let context: DeliveryContext = { ...first, source: "credits" };
    for (const run of runs) {
      const report = deliveryReport(context, s);
      // deps.save
      if (run === "save_fails") {
        report.failed("save", "none");
        break;
      }
      // deps.show + deps.watch
      watcher.start();
      let outcome: RunOutcome | undefined;
      watcher.watch((o) => (outcome = o));
      watcher.status("booting");
      if (run !== "hangs") watcher.status("running");
      if (run === "broken")
        watcher.error("Error: lab.clock.nope is not a function");
      await vi.advanceTimersByTimeAsync(READY_TIMEOUT_MS);
      const verdict = report.settle(outcome!, attempt, MAX_REPAIRS);
      if (verdict.delivered || verdict.next === "none") break;
      // autoFix → repair(attempt + 1), automatic
      attempt += 1;
      context = {
        mode: "repair",
        source: "credits",
        path: "direct",
        step: "auto_repair",
      };
    }
    return { events, counts };
  }

  it("a healthy first pass is delivered", async () => {
    const { events, counts } = await build(["healthy"]);
    expect(events.map((e) => [e.event, e.params.step])).toEqual([
      ["build_delivered", "first_pass"],
    ]);
    expect(counts).toEqual(["gen_delivered"]);
  });

  it("a broken first pass is delivered after one automatic fix", async () => {
    const { events, counts } = await build(["broken", "healthy"]);
    expect(events).toEqual([
      {
        event: "build_delivery_failed",
        params: {
          mode: "create",
          source: "credits",
          path: "direct",
          step: "first_pass",
          stage: "preview_errors",
          next: "auto_repair",
        },
      },
      {
        event: "build_delivered",
        params: {
          mode: "repair",
          source: "credits",
          path: "direct",
          step: "auto_repair",
        },
      },
    ]);
    expect(counts).toEqual(["gen_delivered"]);
  });

  it("gives up after the last automatic fix, counted once", async () => {
    const { events, counts } = await build([
      "broken",
      "broken",
      "broken",
      "healthy",
    ]);
    expect(events.map((e) => [e.event, e.params.step, e.params.next])).toEqual([
      ["build_delivery_failed", "first_pass", "auto_repair"],
      ["build_delivery_failed", "auto_repair", "auto_repair"],
      ["build_delivery_failed", "auto_repair", "none"],
    ]);
    expect(counts).toEqual(["gen_delivery_failed"]);
  });

  it("a manual fix that works is its own step", async () => {
    const { events } = await build(["healthy"], {
      mode: "repair",
      path: "direct",
      step: "manual_fix",
    });
    expect(events[0]).toMatchObject({
      event: "build_delivered",
      params: { step: "manual_fix" },
    });
  });

  it("a result collected after a reconnect is delivered on the reconnect path", async () => {
    const { events } = await build(["healthy"], {
      mode: "create",
      path: "reconnect",
      step: "first_pass",
    });
    expect(events).toEqual([
      {
        event: "build_delivered",
        params: {
          mode: "create",
          source: "credits",
          path: "reconnect",
          step: "first_pass",
        },
      },
    ]);
  });

  it("a save that fails stops delivery at the save stage", async () => {
    const { events, counts } = await build(["save_fails"]);
    expect(events.map((e) => [e.event, e.params.stage])).toEqual([
      ["build_delivery_failed", "save"],
    ]);
    expect(counts).toEqual(["gen_delivery_failed"]);
  });

  it("a tool that never starts times out without a fix", async () => {
    const { events } = await build(["hangs", "healthy"]);
    expect(events.map((e) => [e.event, e.params.stage, e.params.next])).toEqual(
      [["build_delivery_failed", "preview_timeout", "none"]],
    );
  });
});
