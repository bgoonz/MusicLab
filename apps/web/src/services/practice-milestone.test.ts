import { expect, it, vi } from "vitest";
import {
  createPracticeMilestones,
  landedDirectly,
  resultStage,
} from "./practice-milestone";

/** A sessionStorage stand-in shared by every "page load" of one tab. */
function tab() {
  const values = new Map<string, string>();
  return {
    values,
    storage: () => ({
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => {
        values.set(key, value);
      },
    }),
  };
}

const gapStart = { measurements: { "start BPM": 80, "silent-bar cycle": 0 } };
const gapDone = { measurements: { "start BPM": 80, "silent-bar cycle": 1 } };
const gapPage =
  "https://practicelabmusic.com/practice/metronome-with-silent-bars";

it("maps each exercise's own result to begun and qualified", () => {
  expect(
    resultStage("gap-click-ramp", { measurements: { "top BPM": 80 } }),
  ).toBe(0);
  expect(resultStage("gap-click-ramp", gapStart)).toBe(1);
  expect(resultStage("gap-click-ramp", gapDone)).toBe(2);
  // Interval Ear: five answers, right or wrong.
  expect(resultStage("interval-ear", { attempts: 0, correct: 0 })).toBe(0);
  expect(resultStage("interval-ear", { attempts: 4, correct: 4 })).toBe(1);
  expect(resultStage("interval-ear", { attempts: 5, correct: 0 })).toBe(2);
  // Video Loop: passes heard is a start; one clean rep logged qualifies.
  expect(resultStage("video-loop-practice", { attempts: 2, correct: 0 })).toBe(
    1,
  );
  expect(resultStage("video-loop-practice", { attempts: 2, correct: 1 })).toBe(
    2,
  );
  expect(resultStage("video-loop-practice", {})).toBe(0);
});

it("sends begin then qualified once per attempt, with a fixed set of parameters", () => {
  const { storage } = tab();
  const send = vi.fn();
  const m = createPracticeMilestones(storage, send);
  m.open("gap-click-ramp", true);
  m.result("gap-click-ramp", { measurements: { "top BPM": 80 } }, 3);
  m.result("gap-click-ramp", gapStart, 3);
  m.result("gap-click-ramp", gapStart, 3);
  m.result("gap-click-ramp", gapDone, 3);
  m.result("gap-click-ramp", gapDone, 3);
  m.result("gap-click-ramp", gapStart, 3); // a later, smaller result never goes back
  const params = {
    exercise: "gap_click_ramp",
    entry: "direct",
    template_version: 3,
    page_location: gapPage,
  };
  expect(send.mock.calls).toEqual([
    ["practice_begin", params],
    ["practice_qualified", params],
  ]);
  // Only the four fixed keys: no score, timing, summary or tool text.
  expect(Object.keys(send.mock.calls[0]![1]).sort()).toEqual([
    "entry",
    "exercise",
    "page_location",
    "template_version",
  ]);
});

it("a first result that already qualifies sends both, in order", () => {
  const send = vi.fn();
  const m = createPracticeMilestones(tab().storage, send);
  m.open("interval-ear", false);
  m.result("interval-ear", { attempts: 6, correct: 2 }, 5);
  expect(
    send.mock.calls.map(([name, p]) => [name, p.exercise, p.entry]),
  ).toEqual([
    ["practice_begin", "interval_ear", "internal"],
    ["practice_qualified", "interval_ear", "internal"],
  ]);
});

it("a reload keeps the attempt: its entry and what was already sent", () => {
  const { storage } = tab();
  const send = vi.fn();
  // Reached by a link inside the app, begun, then the page is reloaded (now idx 1 is still not 0,
  // but even a page that would read as direct keeps the attempt's first entry).
  const first = createPracticeMilestones(storage, send);
  first.open("interval-ear", false);
  first.result("interval-ear", { attempts: 2 }, 5);
  const reloaded = createPracticeMilestones(storage, send);
  reloaded.open("interval-ear", true);
  reloaded.result("interval-ear", { attempts: 1 }, 5); // a fresh tool session starts counting again
  reloaded.result("interval-ear", { attempts: 5 }, 5);
  expect(send.mock.calls.map(([name, p]) => [name, p.entry])).toEqual([
    ["practice_begin", "internal"],
    ["practice_qualified", "internal"],
  ]);
});

it("back/forward to the page, or another exercise, never restarts an attempt", () => {
  const { storage } = tab();
  const send = vi.fn();
  const m = createPracticeMilestones(storage, send);
  m.open("gap-click-ramp", true);
  m.result("gap-click-ramp", gapDone, 3);
  m.open("interval-ear", false); // a related-practice link
  m.open("gap-click-ramp", true); // back to the landing entry
  m.result("gap-click-ramp", gapStart, 3);
  m.result("gap-click-ramp", gapDone, 3);
  m.result("interval-ear", { attempts: 1 }, 5);
  expect(
    send.mock.calls.map(([name, p]) => [name, p.exercise, p.entry]),
  ).toEqual([
    ["practice_begin", "gap_click_ramp", "direct"],
    ["practice_qualified", "gap_click_ramp", "direct"],
    ["practice_begin", "interval_ear", "internal"],
  ]);
});

it("a new tab is a new attempt", () => {
  const send = vi.fn();
  for (const storage of [tab().storage, tab().storage]) {
    const m = createPracticeMilestones(storage, send);
    m.open("video-loop-practice", true);
    m.result("video-loop-practice", { attempts: 1, correct: 1 }, 4);
  }
  expect(send).toHaveBeenCalledTimes(4);
});

it("falls back to memory when storage is blocked or holds junk", () => {
  const send = vi.fn();
  const blocked = createPracticeMilestones(() => {
    throw new Error("Storage blocked");
  }, send);
  blocked.open("gap-click-ramp", true);
  blocked.result("gap-click-ramp", gapDone, 3);
  blocked.result("gap-click-ramp", gapDone, 3);
  expect(send).toHaveBeenCalledTimes(2);

  const { values, storage } = tab();
  values.set(
    "practice-lab:practice-milestones",
    '{"gap_click_ramp":{"entry":"sneaky","stage":9},"other":1}',
  );
  const junk = createPracticeMilestones(storage, send);
  junk.open("gap-click-ramp", true);
  junk.result("gap-click-ramp", gapStart, 3);
  expect(send.mock.calls.at(-1)?.[1].entry).toBe("direct");
  expect(JSON.parse(values.get("practice-lab:practice-milestones")!)).toEqual({
    gap_click_ramp: { entry: "direct", stage: 1 },
  });
});

it("a result with no open on record counts as internal, not a guessed direct landing", () => {
  const send = vi.fn();
  createPracticeMilestones(tab().storage, send).result(
    "interval-ear",
    { attempts: 1 },
    5,
  );
  expect(send.mock.calls[0]![1].entry).toBe("internal");
});

it("reads React Router's history index: 0 is the entry the tab loaded", () => {
  expect(landedDirectly({ usr: null, key: "default", idx: 0 })).toBe(true);
  expect(landedDirectly({ usr: null, key: "abc", idx: 2 })).toBe(false);
  expect(landedDirectly(null)).toBe(true);
});
