import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { cutScript, runScript } from "./cut-script";
import { parseAbc } from "../packages/sdk/src/reading/abc";
import {
  matchReading,
  type HeardNote,
} from "../packages/sdk/src/reading/match";
import {
  barQuarters,
  melodyPassage,
} from "../packages/sdk/src/reading/passage";
import { NoteTracker } from "../packages/sdk/src/reading/tracker";

// Play It as Written (sight-reading-listen.html): the marks shown while you play, and the metronome
// kept out of the judging. The template's pure block, run as it is.
const source = readFileSync(
  new URL("./sight-reading-listen.html", import.meta.url),
  "utf8",
);
const block =
  /\/\* live-marks:start \*\/([\s\S]*?)\/\* live-marks:end \*\//.exec(
    source,
  )![1]!;
type Click = { time: number; accent: boolean; velocity: number };
type Written = { pitch: number; start: number; id: number; index: number };
type Mark = { result: { index: number; verdict: string }; mark: string };
const live = new Function(
  `${block}; return { clickNear, isClickEcho, learnEcho, isClickPitch, markOf, liveMarks };`,
)() as {
  clickNear(time: number, clicks: Click[]): Click | null;
  isClickEcho(
    onset: { time: number; level: number },
    clicks: Click[],
    echo: number | null,
    firstBeat: number,
  ): boolean;
  learnEcho(
    echo: number | null,
    onset: { level: number },
    click: Click,
  ): number;
  isClickPitch(time: number, pitch: number, clicks: Click[]): boolean;
  markOf(verdict: string): string;
  liveMarks(
    written: Written[],
    heard: HeardNote[],
    options: {
      match: typeof matchReading;
      options: object;
      elapsed: number | null;
    },
  ): { marks: Mark[]; next: number };
};

const odeAbc = JSON.parse(
  `"${/id: "ode-to-joy",[\s\S]*?abc: "((?:[^"\\]|\\.)*)"/.exec(source)![1]}"`,
) as string;
const ode = melodyPassage(parseAbc(odeAbc));
const odeWritten: Written[] = ode.notes.map((n, i) => ({
  pitch: n.pitches.at(-1)!,
  start: n.start,
  id: i,
  index: i,
}));

/** A seeded random number generator, so a failure repeats. */
function seeded(seed: number) {
  let s = seed >>> 0;
  return () => (s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32;
}

describe("the metronome is kept out of the judging", () => {
  const clicks: Click[] = [
    { time: 1, accent: true, velocity: 1 },
    { time: 1.5, accent: false, velocity: 0.6 },
    { time: 2, accent: true, velocity: 1 }, // the first beat
    { time: 2.5, accent: false, velocity: 0.6 },
  ];
  it("treats every attack at a count-in click as the click", () => {
    expect(live.isClickEcho({ time: 1.04, level: 0.9 }, clicks, null, 2)).toBe(
      true,
    );
    expect(live.isClickEcho({ time: 1.04, level: 0.9 }, clicks, null, 0)).toBe(
      true,
    ); // first beat not known yet
    expect(live.isClickEcho({ time: 1.3, level: 0.9 }, clicks, null, 2)).toBe(
      false,
    ); // between clicks
  });
  it("after the count-in, counts an attack on the beat as yours when it's louder than the click's echo", () => {
    expect(live.isClickEcho({ time: 2.51, level: 0.05 }, clicks, 0.08, 2)).toBe(
      true,
    ); // ≤ 2 × 0.08 × 0.6
    expect(live.isClickEcho({ time: 2.51, level: 0.4 }, clicks, 0.08, 2)).toBe(
      false,
    );
    expect(live.isClickEcho({ time: 2.01, level: 0.12 }, clicks, 0.08, 2)).toBe(
      true,
    ); // accent: 2 × 0.08
    // The click never came back in the count-in (headphones): every attack is yours.
    expect(live.isClickEcho({ time: 2.51, level: 0.01 }, clicks, null, 2)).toBe(
      false,
    );
  });
  it("learns the echo per unit of velocity", () => {
    const first = live.learnEcho(null, { level: 0.06 }, clicks[1]!);
    expect(first).toBeCloseTo(0.1);
    expect(live.learnEcho(first, { level: 0.2 }, clicks[0]!)).toBeCloseTo(0.13);
  });
  it("leaves out the click's own pitch just after it, and nothing else", () => {
    expect(live.isClickPitch(2.02, 93.1, clicks)).toBe(true);
    expect(live.isClickPitch(2.52, 85.8, clicks)).toBe(true);
    expect(live.isClickPitch(2.52, 93, clicks)).toBe(false); // not this click's pitch
    expect(live.isClickPitch(2.02, 64, clicks)).toBe(false); // the player's note
    expect(live.isClickPitch(2.3, 93, clicks)).toBe(false); // away from any click
  });

  const BPM = 100;
  const BEAT = 60 / BPM;
  const FIRST = 2.4; // the first beat; a bar of count-in before it
  const metronome = () => {
    const clicks: Click[] = [];
    for (let k = -4; k < 34; k++) {
      const accent = ((k % 4) + 4) % 4 === 0;
      clicks.push({
        time: FIRST + k * BEAT,
        accent,
        velocity: accent ? 1 : 0.6,
      });
    }
    return clicks;
  };

  /**
   * Ode to Joy at 100 BPM as the microphone would hear it over a speaker: the player's pitch readings
   * (40 a second, a little vibrato, a few cents sharp), an attack for every note, and the metronome
   * on every beat: its echo attack and a few readings of its beep. Where a note starts on the beat the
   * two attacks are one (the louder). Count-in first. Returns the events in time order.
   */
  function perform(seed: number, { echoLevel = 0.08, player = 0.4 } = {}) {
    const random = seeded(seed);
    const clicks = metronome();
    type Event = { time: number; onset?: number; pitch?: number };
    const events: Event[] = [];
    const starts = odeWritten.map(
      (w) => FIRST + w.start * BEAT + (random() - 0.5) * 0.06,
    );
    odeWritten.forEach((w, i) => {
      const end = (starts[i + 1] ?? starts[i]! + 2 * BEAT) - 0.05;
      events.push({ time: starts[i]!, onset: player });
      for (let t = starts[i]! + 0.02; t < end; t += 0.025)
        events.push({
          time: t,
          pitch: w.pitch + 0.08 + 0.1 * Math.sin(t * 30),
        });
    });
    for (const c of clicks) {
      const level = echoLevel * c.velocity;
      const together = events.find(
        (e) => e.onset !== undefined && Math.abs(e.time - c.time) < 0.04,
      );
      if (together) together.onset = Math.max(together.onset!, level);
      else events.push({ time: c.time + 0.005, onset: level });
      for (let r = 0; r < 3; r++)
        events.push({
          time: c.time + 0.01 + r * 0.025,
          pitch: c.accent ? 93 : 86,
        });
    }
    return { events: events.sort((a, b) => a.time - b.time), clicks };
  }

  /** Through the real note tracker, with the template's filters (or none). */
  function track(
    events: ReturnType<typeof perform>["events"],
    clicks: Click[],
    filter = true,
  ) {
    const tracker = new NoteTracker();
    let echo: number | null = null;
    let firstBeat = 0;
    for (const e of events) {
      if (!firstBeat && e.time > FIRST - 0.2) firstBeat = FIRST; // the clock's onBeat sets it a little ahead
      if (e.onset !== undefined) {
        const onset = { time: e.time, level: e.onset };
        const click = live.clickNear(e.time, clicks);
        if (click && (!firstBeat || e.time < firstBeat - 0.1))
          echo = live.learnEcho(echo, onset, click);
        if (!filter || !live.isClickEcho(onset, clicks, echo, firstBeat))
          tracker.onset(e.time);
      } else if (!filter || !live.isClickPitch(e.time, e.pitch!, clicks))
        tracker.pitch(e.time, e.pitch!);
    }
    tracker.flush();
    return tracker.notes();
  }

  for (const seed of [1, 2, 3, 4, 5])
    it(`every note right and no extra notes over a speaker, seed ${seed}`, () => {
      const { events, clicks } = perform(seed);
      const result = matchReading(odeWritten, track(events, clicks), {
        start: FIRST,
        bpm: BPM,
      });
      const off = result.results
        .filter((r) => r.verdict !== "right")
        .map((r) => `${r.index} ${r.verdict}`);
      expect(off.join(", ")).toBe("");
      expect(result.extra).toBe(0);
    });

  it("a loud speaker (echo as loud as a soft player) still leaves every note right", () => {
    const { events, clicks } = perform(2, { echoLevel: 0.15, player: 0.35 });
    const result = matchReading(odeWritten, track(events, clicks), {
      start: FIRST,
      bpm: BPM,
    });
    expect(result.right).toBe(30);
    expect(result.extra).toBe(0);
  });

  it("without the filters the same sound has extra notes, so the filters matter", () => {
    const { events, clicks } = perform(1);
    const unfiltered = matchReading(odeWritten, track(events, clicks, false), {
      start: FIRST,
      bpm: BPM,
    });
    expect(unfiltered.extra).toBeGreaterThan(5);
  });
});

describe("marks while you play", () => {
  const options = { start: 1, bpm: 120 };
  const beat = 0.5;
  /** The first `count` notes played right and on time, changed (or left out, null) by `change`. */
  const played = (
    count: number,
    change: (n: HeardNote, i: number) => HeardNote | null = (n) => n,
  ) =>
    odeWritten
      .slice(0, count)
      .map((w, i) =>
        change(
          { time: 1 + w.start * beat + 0.02, pitch: w.pitch, duration: 0.3 },
          i,
        ),
      )
      .filter((n): n is HeardNote => n !== null);
  const verdicts = (marks: Mark[]) =>
    Object.fromEntries(marks.map((m) => [m.result.index, m.mark]));

  it("turns each note green as it is played, and lights the one to play now", () => {
    // Five notes played; we're on the sixth's beat (quarter 5.1).
    const { marks, next } = live.liveMarks(odeWritten, played(5), {
      match: matchReading,
      options,
      elapsed: 5.1,
    });
    expect(verdicts(marks)).toEqual({
      0: "good",
      1: "good",
      2: "good",
      3: "good",
      4: "good",
    });
    expect(next).toBe(5);
    // Once the sixth is heard it's green, and nothing is lit until the seventh's beat.
    const after = live.liveMarks(odeWritten, played(6), {
      match: matchReading,
      options,
      elapsed: 5.5,
    });
    expect(verdicts(after.marks)[5]).toBe("good");
    expect(after.next).toBe(-1);
  });

  it("marks a wrong note at once, and a missed one only once it is two beats past", () => {
    const heard = played(8, (n, i) =>
      i === 3 ? { ...n, pitch: n.pitch + 1 } : i === 5 ? null : n,
    );
    const soon = live.liveMarks(odeWritten, heard, {
      match: matchReading,
      options,
      elapsed: 6.4,
    });
    expect(verdicts(soon.marks)[3]).toBe("bad");
    expect(verdicts(soon.marks)[5]).toBeUndefined(); // the sixth (quarter 5) isn't called missed yet
    const later = live.liveMarks(odeWritten, heard, {
      match: matchReading,
      options,
      elapsed: 7.6,
    });
    expect(verdicts(later.marks)[5]).toBe("bad");
    expect(later.marks.find((m) => m.result.index === 5)!.result.verdict).toBe(
      "missed",
    );
  });

  it("marks early or late notes amber", () => {
    const heard = played(3, (n, i) =>
      i === 2 ? { ...n, time: n.time + 0.8 * beat } : n,
    );
    const { marks } = live.liveMarks(odeWritten, heard, {
      match: matchReading,
      options,
      elapsed: 3.5,
    });
    expect(verdicts(marks)[2]).toBe("ok");
  });

  it("at your own pace: green as played, a skipped note marked once a later one is played", () => {
    const heard = played(6, (n, i) => (i === 2 ? null : n));
    const { marks, next } = live.liveMarks(odeWritten, heard, {
      match: matchReading,
      options: {},
      elapsed: null,
    });
    expect(verdicts(marks)).toEqual({
      0: "good",
      1: "good",
      2: "bad",
      3: "good",
      4: "good",
      5: "good",
    });
    expect(next).toBe(6);
    expect(
      live.liveMarks(odeWritten, [], {
        match: matchReading,
        options: {},
        elapsed: null,
      }),
    ).toEqual({ marks: [], next: 0 });
  });

  it("at your own pace: nothing is left once the last note is played, right or wrong", () => {
    const next = (heard: HeardNote[]) =>
      live.liveMarks(odeWritten, heard, {
        match: matchReading,
        options: {},
        elapsed: null,
      }).next;
    expect(next(played(30))).toBe(-1);
    expect(
      next(played(30, (n, i) => (i === 29 ? { ...n, pitch: n.pitch + 1 } : n))),
    ).toBe(-1);
    // As many notes as are written, two of them played twice.
    const twice = played(28).flatMap((n, i) =>
      i < 2 ? [n, { ...n, time: n.time + 0.2 }] : [n],
    );
    expect(twice).toHaveLength(30);
    expect(next(twice)).toBeGreaterThan(0);
  });

  for (const seed of [1, 2, 3])
    it(`played through: a green note stays green, and the marks at the end are the final score's (seed ${seed})`, () => {
      const random = seeded(seed);
      // A little jitter, one wrong note and one missed.
      const heard = played(30, (n, i) =>
        i === 11
          ? null
          : {
              ...n,
              time: n.time + (random() - 0.5) * 0.08,
              pitch: i === 20 ? n.pitch + 2 : n.pitch + 0.1,
            },
      );
      const seen = new Map<number, string>();
      const end = odeWritten.at(-1)!.start + 4;
      for (let elapsed = 0; elapsed <= end; elapsed += 0.25) {
        const sofar = heard.filter((n) => n.time <= 1 + elapsed * beat);
        for (const m of live.liveMarks(odeWritten, sofar, {
          match: matchReading,
          options,
          elapsed,
        }).marks) {
          if (seen.get(m.result.index) === "good")
            expect(m.mark, `note ${m.result.index} at ${elapsed}`).toBe("good");
          seen.set(m.result.index, m.mark);
        }
      }
      const final = matchReading(odeWritten, heard, options);
      for (const r of final.results)
        expect(seen.get(r.index), `note ${r.index}`).toBe(
          live.markOf(r.verdict),
        );
    });
});

describe("a tune that starts with a pickup", () => {
  /** Plays the clock through the template's own onBeat, and returns what it clicked, said and timed. */
  function play(abc: string, from = 0) {
    const passage = melodyPassage(parseAbc(abc));
    const { beats, unit } = passage.meter;
    const to = passage.measures.length - 1;
    let onBeat: (event: Record<string, unknown>) => void = () => {};
    let stopped = false;
    const feedback = { textContent: "" };
    const scope: Record<string, any> = {
      passage,
      from,
      to,
      listening: true,
      reachedEnd: false,
      clicks: [],
      $: (id: string) => (id === "metronome" ? { checked: true } : feedback),
      lab: {
        sound: { click: () => {} },
        clock: {
          meter: passage.meter,
          stop: () => (stopped = true),
          onBeat: (handler: typeof onBeat) => (onBeat = handler),
        },
      },
    };
    const helpers =
      /\/\* pickup-clock:start \*\/([\s\S]*?)\/\* pickup-clock:end \*\//;
    runScript(
      `${helpers.exec(source)?.[1] ?? ""}
      ${cutScript("sight-reading-listen.html", "lab.clock.onBeat(", "function tunesMode(")}`,
      scope,
    );
    const said: string[] = [];
    // 60 BPM: a quarter note is a second.
    // As start() sets it: a bar of the first meter for each bar, or more when a later bar is longer.
    const quarters = passage.measures
      .slice(from, to + 1)
      .reduce((sum, m) => sum + Math.max(m.length, barQuarters(m.meter)), 0);
    for (let n = 0; n < (quarters * unit) / 4 && !stopped; n++) {
      onBeat({
        time: 10 + (n * 4) / unit,
        bar: Math.floor(n / beats),
        beat: n % beats,
        bpm: 60,
        countingIn: false,
        ui: (draw: () => void) => draw(),
      });
      said.push(feedback.textContent);
    }
    return { scope, said, passage, stopped };
  }
  const accents = (scope: Record<string, any>) =>
    (scope.clicks as Click[]).filter((c) => c.accent).map((c) => c.time - 10);

  it("accents the first beat of each bar, not the pickup", () => {
    const { scope, said } = play("X:1\nM:4/4\nL:1/4\nK:C\nG | cdef | gfed |]");
    expect(accents(scope)).toEqual([1, 5]);
    expect(said.slice(0, 6)).toEqual([
      "Bar 1 of 3",
      ...Array(4).fill("Bar 2 of 3"),
      "Bar 3 of 3",
    ]);
    expect(scope.firstBeat).toBe(10);
  });
  it("ends with the music, not three beats after it", () => {
    const { scope, stopped } = play(
      "X:1\nM:4/4\nL:1/4\nK:C\nG | cdef | gfed |]",
    );
    expect(scope.clicks).toHaveLength(9);
    expect([scope.reachedEnd, stopped]).toEqual([true, true]);
  });
  it("starts a pickup shorter than a beat partway through one, so the clicks stay on the beat", () => {
    const { scope } = play("X:1\nM:3/4\nL:1/8\nK:C\nG | c2d2e2 | f2e2d2 |]");
    expect(scope.firstBeat).toBeCloseTo(10.5);
    expect(accents(scope)).toEqual([1, 4]);
  });
  it("follows a change of time signature, bar by bar", () => {
    const { scope, said, stopped } = play(
      "X:1\nM:3/4\nL:1/4\nK:C\ncde | [M:4/4] cdef | gfed |]",
    );
    expect(accents(scope)).toEqual([0, 3, 7]);
    expect(said[3]).toBe("Bar 2 of 3");
    expect(said[7]).toBe("Bar 3 of 3");
    expect(scope.clicks).toHaveLength(11);
    expect([scope.reachedEnd, stopped]).toEqual([true, false]);
  });
  it("leaves a tune without one as it was", () => {
    for (const { scope, said, stopped } of [
      play("X:1\nM:4/4\nL:1/4\nK:C\ncdef | gfed |]"),
      play("X:1\nM:4/4\nL:1/4\nK:C\nG | cdef | gfed |]", 1),
    ]) {
      expect(accents(scope)).toEqual([0, 4]);
      expect(said[0]).toBe("Bar 1 of 2");
      expect(said.at(-1)).toBe("Bar 2 of 2");
      expect(scope.firstBeat).toBe(10);
      expect([scope.reachedEnd, stopped]).toEqual([true, false]);
    }
  });
});
