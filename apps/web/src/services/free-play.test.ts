import { describe, expect, it } from "vitest";
import {
  FREE_PLAY_HIDDEN_LIMIT_SECONDS,
  FREE_PLAY_MIN_SECONDS,
  FREE_PLAY_SITTING_GAP_SECONDS,
  FREE_PLAY_SOUND_GAP_SECONDS,
  createFreePlayTracker,
  freePlayRecord,
  type Sitting,
} from "./free-play";
import { isFreePlay, routineSessions, type SessionRecord } from "./routines";

function setup(visible = true) {
  let at = 1_700_000_000_000;
  let next = 0;
  const saved: Sitting[] = [];
  const tracker = createFreePlayTracker({
    save: (sitting) => saved.push(sitting),
    now: () => at,
    newId: () => `session-${++next}`,
    visible,
  });
  return {
    tracker,
    saved,
    pass: (seconds: number) => (at += seconds * 1000),
    last: () => saved[saved.length - 1],
  };
}

describe("free play: what counts", () => {
  it("saves thirty minutes of a running click as one sitting", () => {
    const t = setup();
    t.tracker.activity("start", "sustained");
    t.pass(30 * 60);
    t.tracker.activity("stop", "sustained");
    expect(t.saved).toHaveLength(1);
    expect(t.last()).toMatchObject({ id: "session-1", seconds: 1800 });
    expect(t.last()!.endedAt - t.last()!.startedAt).toBe(1800 * 1000);
  });

  it("saves nothing under the minimum", () => {
    const t = setup();
    t.tracker.activity("start", "sustained");
    t.pass(FREE_PLAY_MIN_SECONDS - 1);
    t.tracker.activity("stop", "sustained");
    t.tracker.flush();
    expect(t.saved).toEqual([]);
  });

  it("saves from the minimum on", () => {
    const t = setup();
    t.tracker.activity("start", "sustained");
    t.pass(FREE_PLAY_MIN_SECONDS);
    t.tracker.activity("stop", "sustained");
    expect(t.last()?.seconds).toBe(FREE_PLAY_MIN_SECONDS);
  });

  it("holds the count while the tool is stopped and carries on in the same record", () => {
    const t = setup();
    t.tracker.activity("start", "sustained");
    t.pass(120);
    t.tracker.activity("stop", "sustained");
    t.pass(300); // a pause: not practice
    t.tracker.activity("start", "sustained");
    t.pass(180);
    t.tracker.activity("stop", "sustained");
    expect(t.saved.map((s) => [s.id, s.seconds])).toEqual([
      ["session-1", 120],
      ["session-1", 300],
    ]);
  });

  it("does not save again when nothing has been added", () => {
    const t = setup();
    t.tracker.activity("start", "sustained");
    t.pass(90);
    t.tracker.flush();
    t.tracker.flush();
    t.tracker.activity("stop", "sustained");
    expect(t.saved).toHaveLength(1);
  });

  it("saves a record that is still running when asked to (every few minutes, on hide and close)", () => {
    const t = setup();
    t.tracker.activity("start", "sustained");
    t.pass(200);
    t.tracker.flush();
    expect(t.last()?.seconds).toBe(200);
    t.pass(200);
    t.tracker.flush();
    expect(t.last()?.seconds).toBe(400);
    expect(t.saved.every((s) => s.id === "session-1")).toBe(true);
  });

  it("starts a new record after a long quiet stretch", () => {
    const t = setup();
    t.tracker.activity("start", "sustained");
    t.pass(100);
    t.tracker.activity("stop", "sustained");
    t.pass(FREE_PLAY_SITTING_GAP_SECONDS + 1);
    t.tracker.activity("start", "sustained");
    t.pass(100);
    t.tracker.activity("stop", "sustained");
    expect(t.saved.map((s) => [s.id, s.seconds])).toEqual([
      ["session-1", 100],
      ["session-2", 100],
    ]);
  });

  it("keeps one record across a short break", () => {
    const t = setup();
    t.tracker.activity("start", "sustained");
    t.pass(100);
    t.tracker.activity("stop", "sustained");
    t.pass(FREE_PLAY_SITTING_GAP_SECONDS - 1);
    t.tracker.activity("start", "sustained");
    t.pass(100);
    t.tracker.activity("stop", "sustained");
    expect(new Set(t.saved.map((s) => s.id)).size).toBe(1);
    expect(t.last()?.seconds).toBe(200);
  });
});

describe("free play: a hidden tab", () => {
  it("keeps counting for a while, because a click goes on while the music is read elsewhere", () => {
    const t = setup();
    t.tracker.activity("start", "sustained");
    t.pass(60);
    t.tracker.visibility(false);
    t.pass(300);
    t.tracker.visibility(true);
    t.pass(60);
    t.tracker.activity("stop", "sustained");
    expect(t.last()?.seconds).toBe(420);
  });

  it("stops counting after the limit and carries on when the tab is shown again", () => {
    const t = setup();
    t.tracker.activity("start", "sustained");
    t.pass(60);
    t.tracker.visibility(false);
    t.pass(FREE_PLAY_HIDDEN_LIMIT_SECONDS + 300);
    t.tracker.visibility(true);
    t.pass(60);
    t.tracker.activity("stop", "sustained");
    expect(t.last()?.seconds).toBe(60 + FREE_PLAY_HIDDEN_LIMIT_SECONDS + 60);
  });

  it("starts a new record when the tab was hidden for a very long time", () => {
    const t = setup();
    t.tracker.activity("start", "sustained");
    t.pass(100);
    t.tracker.visibility(false);
    t.pass(3 * 3600);
    t.tracker.visibility(true);
    t.pass(100);
    t.tracker.activity("stop", "sustained");
    expect(t.saved.map((s) => s.id)).toEqual(["session-1", "session-2"]);
    expect(t.saved[0]!.seconds).toBe(100 + FREE_PLAY_HIDDEN_LIMIT_SECONDS);
    expect(t.last()?.seconds).toBe(100);
  });

  it("counts nothing for a tool that was stopped while hidden", () => {
    const t = setup();
    t.tracker.activity("start", "sustained");
    t.pass(90);
    t.tracker.visibility(false);
    t.tracker.activity("stop", "sustained");
    t.pass(500);
    t.tracker.visibility(true);
    expect(t.last()?.seconds).toBe(90);
  });

  it("opening in a background tab counts only up to the limit", () => {
    const t = setup(false);
    t.tracker.activity("start", "sustained");
    t.pass(FREE_PLAY_HIDDEN_LIMIT_SECONDS * 3);
    t.tracker.activity("stop", "sustained");
    expect(t.last()?.seconds).toBe(FREE_PLAY_HIDDEN_LIMIT_SECONDS);
  });
});

describe("free play: tools that only make sounds", () => {
  it("counts the gaps between sounds that follow each other", () => {
    const t = setup();
    for (let i = 0; i < 13; i += 1) {
      t.tracker.activity("start", "sound");
      t.pass(5);
    }
    // 12 gaps of 5 seconds
    t.tracker.flush();
    expect(t.last()?.seconds).toBe(60);
  });

  it("counts nothing for a silence longer than the gap", () => {
    const t = setup();
    t.tracker.activity("start", "sound");
    t.pass(FREE_PLAY_SOUND_GAP_SECONDS + 1);
    t.tracker.activity("start", "sound");
    t.pass(20);
    t.tracker.activity("start", "sound");
    t.tracker.flush();
    expect(t.saved).toEqual([]);
    expect(t.tracker.sitting()?.seconds).toBe(20);
  });

  it("does not add sounds on top of a clock that is already counting", () => {
    const t = setup();
    t.tracker.activity("start", "sustained");
    for (let i = 0; i < 90; i += 1) {
      t.pass(1);
      t.tracker.activity("start", "sound");
    }
    t.tracker.activity("stop", "sustained");
    expect(t.last()?.seconds).toBe(90);
  });
});

describe("free play: the session record", () => {
  const sitting: Sitting = {
    id: "session-9",
    startedAt: 1000,
    endedAt: 1_801_000,
    seconds: 1800.4,
  };

  it("has no routine and no drills, and names the tool and the seconds", () => {
    const record = freePlayRecord("guest-1", sitting, {
      key: "template:standard-metronome",
      title: "Standard Metronome",
    });
    expect(record).toMatchObject({
      id: "session-9",
      ownerId: "guest-1",
      routineId: "",
      routineTitle: "Standard Metronome",
      drills: [],
      pickUp: "",
      freePlay: {
        tool: "template:standard-metronome",
        title: "Standard Metronome",
        seconds: 1800,
      },
    });
    expect(isFreePlay(record)).toBe(true);
  });

  it("is left out of what reads sessions as routine history", () => {
    const free = freePlayRecord("u", sitting, { key: "tool:a", title: "A" });
    const routine: SessionRecord = {
      id: "session-r",
      ownerId: "u",
      routineId: "routine-1",
      routineTitle: "Morning",
      startedAt: 1,
      endedAt: 2,
      drills: [],
      pickUp: "",
      updatedAt: 2,
    };
    expect(routineSessions([free, routine])).toEqual([routine]);
  });
});
