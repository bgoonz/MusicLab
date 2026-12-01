import { describe, expect, it } from "vitest";
import { describeEstimate, estimateTarget, logTempo, newSection } from "./repertoire";

const withLog = (target: number | null, log: [string, number][]) =>
  log.reduce((s, [date, bpm]) => logTempo(s, { date, bpm, note: "" }), { ...newSection("A"), targetBpm: target });

describe("logTempo", () => {
  it("keeps takes in date order and ignores impossible tempos", () => {
    const section = withLog(120, [["2026-11-03", 80], ["2026-11-01", 70], ["2026-11-02", 9000]]);
    expect(section.log.map((e) => e.bpm)).toEqual([70, 80]);
  });
});

describe("estimateTarget", () => {
  it("projects the days left from the recent trend", () => {
    // +2 BPM a day: 80 on the 1st, 90 on the 6th; today (the 6th) is 90, so 30 more is 15 days.
    const estimate = estimateTarget(withLog(120, [["2026-11-01", 80], ["2026-11-06", 90]]), "2026-11-06");
    expect(estimate).toEqual({ kind: "eta", days: 15, perWeek: 14, latest: 90 });
    expect(describeEstimate(estimate, 120)).toMatch(/About 15 days to 120 BPM/);
  });

  it("says when the target is reached, the trend is flat, or there's too little to go on", () => {
    expect(estimateTarget(withLog(100, [["2026-11-01", 100]]), "2026-11-02").kind).toBe("reached");
    expect(estimateTarget(withLog(120, [["2026-11-01", 90], ["2026-11-05", 90]]), "2026-11-05").kind).toBe("flat");
    expect(estimateTarget(withLog(120, [["2026-11-01", 90]]), "2026-11-05").kind).toBe("not-enough");
    expect(estimateTarget(withLog(null, [["2026-11-01", 90], ["2026-11-05", 99]]), "2026-11-05").kind).toBe("not-enough");
  });

  it("uses each day's best take and ignores takes older than the window", () => {
    const estimate = estimateTarget(withLog(140, [["2026-01-01", 40], ["2026-11-01", 80], ["2026-11-01", 100], ["2026-11-11", 110]]), "2026-11-11");
    expect(estimate).toMatchObject({ kind: "eta", latest: 110 });
  });
});
