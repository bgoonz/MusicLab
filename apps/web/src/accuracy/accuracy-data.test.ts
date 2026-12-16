/**
 * The accuracy page's numbers (accuracy-data.json, written by `npm run accuracy:data` from the listening
 * bench) have the shape the page reads, and never contradict the page's own claim: every simulated
 * output's "after measuring" figures are inside the tolerance the file states.
 */
import { describe, expect, it } from "vitest";
import data from "./accuracy-data.json";

const num = (v: unknown) => typeof v === "number" && Number.isFinite(v);

describe("accuracy data", () => {
  it("says when, where and from which commit it was measured", () => {
    expect(data.measuredOn).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(data.commit).toMatch(/^[0-9a-f]{7,12}$/);
    expect(data.environment.browser).toMatch(/\S+ \d+\./);
    expect(data.environment.description).toBe(
      "muted headless Chromium on macOS",
    );
    expect(num(data.environment.latencyPlaySeconds)).toBe(true);
    expect(data.limits.length).toBeGreaterThanOrEqual(5);
    for (const line of data.limits) expect(line.length).toBeGreaterThan(20);
  });

  it("has the tuner's figures by condition and by octave", () => {
    const { tuner } = data;
    expect(tuner.conditions.map((c) => c.name)).toEqual([
      "clean",
      "room noise",
      "click",
      "phone mic",
    ]);
    expect(tuner.cantSee.length).toBeGreaterThan(0);
    const conditions = tuner.recorded.byCondition.map((r) => r.condition);
    expect(conditions.sort()).toEqual(
      ["clean", "click", "phone mic", "room noise"].sort(),
    );
    for (const row of tuner.recorded.byCondition) {
      expect(row.notes).toBeGreaterThan(0);
      expect(num(row.rightPct)).toBe(true);
      expect(num(row.octaveSlipsPct)).toBe(true);
      expect(num(row.medianCents)).toBe(true);
    }
    const octaves = new Set(
      tuner.recorded.byConditionAndOctave.map((r) => r.octave),
    );
    expect(octaves.size).toBeGreaterThanOrEqual(6);
    expect(tuner.synthetic.byOctave.length).toBeGreaterThanOrEqual(8);
  });

  it("has one timing entry per simulated output, each with before and after numbers", () => {
    const { timing } = data;
    expect(timing.simulated).toBe(true);
    expect(timing.outputs.map((o) => o.output)).toEqual([
      "speaker",
      "wired",
      "bluetooth-150",
      "bluetooth-200",
      "bluetooth-250",
    ]);
    for (const o of timing.outputs) {
      expect(num(o.simulatedLatencyMs)).toBe(true);
      expect(num(o.beforeMeasuring.tapMedianErrorMs)).toBe(true);
      expect(num(o.beforeMeasuring.visualMedianErrorMs)).toBe(true);
      expect(num(o.measured.exactTaps.offsetMs)).toBe(true);
      expect(num(o.measured.steadyPerson.offsetMs)).toBe(true);
      expect(num(o.benchDispatchJitter.medianMs)).toBe(true);
    }
  });

  it("never publishes an output whose numbers miss the tolerance it claims", () => {
    const t = data.timing.tolerance;
    for (const o of data.timing.outputs) {
      const at = `${o.output}`;
      expect(Math.abs(o.measured.exactTaps.errorMs!), at).toBeLessThanOrEqual(
        t.measuredOffsetExactTapsMs,
      );
      expect(
        Math.abs(o.measured.steadyPerson.errorMs!),
        at,
      ).toBeLessThanOrEqual(t.measuredOffsetSteadyPersonMs);
      const a = o.afterMeasuring;
      expect(a.tapMedianAbsErrorMs!, at).toBeLessThanOrEqual(
        t.tapMedianAbsErrorMs,
      );
      expect(a.tapP95AbsErrorMs!, at).toBeLessThanOrEqual(t.tapP95AbsErrorMs);
      expect(a.visualMedianAbsErrorMs!, at).toBeLessThanOrEqual(
        t.visualMedianAbsErrorMs,
      );
      expect(a.visualP95AbsErrorMs!, at).toBeLessThanOrEqual(
        t.visualP95AbsErrorMs,
      );
      expect(Math.abs(a.visualDriftMsPerMinute!), at).toBeLessThanOrEqual(
        a.visualDriftAllowedMsPerMinute!,
      );
      // The allowance is the stated per-minute limit plus the slope's own uncertainty, never less.
      expect(a.visualDriftAllowedMsPerMinute!, at).toBeGreaterThanOrEqual(
        t.visualDriftMsPerMinute,
      );
      expect(a.tapBeatsMatched / a.tapBeats, at).toBeGreaterThanOrEqual(0.9);
      expect(o.keptAfterReload, at).toBe(true);
    }
  });
});
