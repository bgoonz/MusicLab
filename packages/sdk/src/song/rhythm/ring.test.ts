import { describe, expect, it } from "vitest";
import type { TranscribedNote } from "@practice-lab/protocol";
import { gather, ring, topLine } from "./ring";
import { songScore, toMusicXML } from "../score";
import type { ScoreNote, SongScore } from "../types";

// 120 BPM, 12 ticks a quarter: a second is 24 ticks.
const rhythm = {
  ticksAt: (t: number) => t * 24,
  timeOf: (tick: number) => tick / 24,
};
const heard = (
  midi: number,
  time: number,
  duration: number,
): TranscribedNote => ({ midi, time, duration, velocity: 0.7 });
const note = (
  start: number,
  length: number,
  midi: number,
  time?: number,
  duration?: number,
): ScoreNote => ({
  start,
  length,
  midi,
  ...(time === undefined ? {} : { time, duration: duration ?? 0.1 }),
});

describe("gather", () => {
  it("moves a note written a sixteenth away but played together onto the stronger tick, keeping its end", () => {
    const out = gather([note(0, 12, 60, 0), note(3, 9, 64, 0.05)], rhythm);
    expect(out.map((n) => [n.start, n.midi, n.start + n.length])).toEqual([
      [0, 60, 12],
      [0, 64, 12],
    ]);
  });
  it("leaves notes alone when their ticks are more than 3 apart", () => {
    const out = gather([note(0, 12, 60, 0), note(4, 8, 64, 0.05)], rhythm);
    expect(out.map((n) => [n.start, n.length])).toEqual([
      [0, 12],
      [4, 8],
    ]);
  });
  it("leaves notes alone when they were not played together", () => {
    const out = gather([note(0, 12, 60, 0), note(3, 9, 64, 0.3)], rhythm);
    expect(out.map((n) => n.start)).toEqual([0, 3]);
  });
  it("leaves a run of sixteenths alone when they come closer than a slow song's rolled chord", () => {
    // 120 BPM: a sixteenth is 0.125 s.
    const run = [60, 62, 64, 65].map((midi, i) =>
      note(i * 3, 3, midi, i * 0.125),
    );
    expect(gather(run, rhythm).map((n) => n.start)).toEqual([0, 3, 6, 9]);
    // At 60 BPM, 0.125 s is half a sixteenth: a rolled chord.
    const slow = {
      ticksAt: (t: number) => t * 12,
      timeOf: (tick: number) => tick / 12,
    };
    const roll = [note(0, 12, 60, 0), note(3, 9, 64, 0.125)];
    expect(gather(roll, slow).map((n) => n.start)).toEqual([0, 0]);
  });
  it("keeps a strum whole in a very fast song", () => {
    const fast = {
      ticksAt: (t: number) => t * 48,
      timeOf: (tick: number) => tick / 48,
    };
    const strum = [note(0, 12, 60, 0), note(3, 9, 64, 0.045)];
    expect(gather(strum, fast).map((n) => n.start)).toEqual([0, 0]);
  });
});

describe("ring", () => {
  it("writes a bass note heard for 2 s to the last place it rang to, not to the next onset", () => {
    const notes = [
      note(0, 12, 43, 0, 2),
      note(12, 12, 64, 0.5, 0.1),
      note(24, 12, 65, 1, 0.1),
      note(36, 12, 66, 1.5, 0.1),
    ];
    const out = ring(notes, [heard(43, 0, 2)], rhythm);
    expect(out[0]!.midi).toBe(43);
    expect(out[0]!.length).toBe(48); // to the beat 2 s on, past the onsets at 12, 24 and 36
    expect(out.slice(1).map((n) => n.length)).toEqual([12, 12, 12]); // short notes keep their written length
  });
  it("stops a note where its own pitch is struck again", () => {
    const notes = [
      note(0, 12, 43, 0, 2),
      note(12, 12, 64, 0.5, 0.1),
      note(24, 12, 43, 1, 1),
    ];
    const out = ring(notes, [heard(43, 0, 2)], rhythm);
    expect(out.find((n) => n.start === 0)!.length).toBe(24);
  });
  it("keeps the written length of a note with no time", () => {
    const out = ring(
      [note(0, 7, 60), note(12, 12, 64, 0.5, 0.1)],
      [heard(60, 0, 3)],
      rhythm,
    );
    expect(out[0]!.length).toBe(7);
  });
  it("does not stretch a short note (heard 0.1 s) followed by a note a beat later", () => {
    const notes = [note(0, 12, 60, 0, 0.1), note(12, 12, 64, 0.5, 0.1)];
    const out = ring(notes, [heard(60, 0, 0.1), heard(64, 0.5, 0.1)], rhythm);
    expect(out.map((n) => n.length)).toEqual([12, 12]);
  });
  it("never writes a note shorter than it was written", () => {
    const out = ring([note(0, 24, 60, 0, 0.1)], [heard(60, 0, 0.1)], rhythm);
    expect(out[0]!.length).toBe(24);
  });
});

describe("topLine", () => {
  it("drops a low bass note struck alone", () => {
    const line = topLine([
      note(0, 12, 72),
      note(12, 12, 74),
      note(24, 12, 40),
      note(36, 12, 76),
    ]);
    expect(line.map((n) => n.midi)).toEqual([72, 74, 76]);
  });
  it("takes the top note struck at each place", () => {
    const line = topLine([note(0, 12, 60), note(0, 12, 72), note(12, 12, 74)]);
    expect(line.map((n) => n.midi)).toEqual([72, 74]);
  });
  it("drops a lower note struck under a still-ringing higher one", () => {
    const line = topLine([note(0, 48, 79), note(12, 12, 72), note(48, 12, 79)]);
    expect(line.map((n) => [n.start, n.midi])).toEqual([
      [0, 79],
      [48, 79],
    ]);
  });
  it("gives one note at a time", () => {
    const line = topLine([note(0, 48, 72), note(12, 12, 74)]);
    expect(line.map((n) => [n.start, n.length])).toEqual([
      [0, 12],
      [12, 12],
    ]);
  });
});

describe("a run of sixteenths, written through songScore", () => {
  it("keeps every note of it on a place of its own at any speed, on guitar and piano", () => {
    const scale = [
      60, 62, 64, 65, 67, 69, 71, 72, 71, 69, 67, 65, 64, 62, 60, 59,
    ];
    for (const bpm of [80, 110, 140]) {
      const step = 15 / bpm;
      const notes = Array.from({ length: 64 }, (_, i) =>
        heard(scale[i % 16]!, 1 + i * step, step * 0.95),
      );
      const beats = Array.from({ length: 17 }, (_, b) => 1 + (b * 60) / bpm);
      const grid = { beats, downbeats: beats.filter((_, b) => b % 4 === 0) };
      for (const id of ["clean_electric_guitar", "acoustic_piano"]) {
        const score = songScore([], null, null, {
          instruments: [{ id, notes }],
          grid,
        });
        const places = new Set(score.parts[0]!.notes.map((n) => n.start));
        expect(`${id} ${bpm}: ${places.size}`).toBe(`${id} ${bpm}: 64`);
      }
      const page = songScore(notes, null, null, { layout: "piano", grid });
      const places = new Set(
        page.parts.flatMap((p) => p.notes.map((n) => n.start)),
      );
      expect(places.size).toBe(64);
    }
  });
});

describe("one instrument's staves, written through songScore", () => {
  // A low note held 2 s, and a tune above it for six bars; the tune's two notes a half bar are alike, so the
  // reducer sees no chord.
  const tune: TranscribedNote[] = [];
  for (let bar = 0; bar < 6; bar++)
    [67, 67, 72, 72].forEach((midi, i) =>
      tune.push(heard(midi, bar * 2 + i * 0.5, 0.45)),
    );
  const played = [heard(43, 0, 2), ...tune];

  it("holds the low note under the tune and writes the tune as the lead", () => {
    const score = songScore(played, null, null, {
      layout: "chords",
      strums: true,
    });
    expect(score.layout).toBe("chords");
    expect(score.tempo).toBe(120);
    const lower = score.parts.find((p) => p.name === "Lower staff")!;
    const low = lower.notes.find((n) => n.midi === 43)!;
    expect(low.length).toBeGreaterThan(12); // rings longer than a beat
    expect(score.lead?.length).toBeGreaterThan(0);
    expect(score.lead!.every((n) => n.midi >= 67)).toBe(true);
  });
  it("ties the held low note under the notes that start while it rings (piano)", () => {
    const moving = [heard(50, 0.5, 0.45), heard(52, 1.5, 0.45)];
    const score = songScore([...played, ...moving], null, null, {
      layout: "piano",
    });
    expect(score.layout).toBe("piano");
    const left = score.parts[1]!.notes;
    expect(left.find((n) => n.midi === 43)!.length).toBeGreaterThan(12);
    expect(score.lead!.every((n) => n.midi >= 67)).toBe(true);
    expect(toMusicXML(score)).toContain('<tie type="start"/>');
  });
  it("a band layout has no lead", () => {
    const score = songScore(played, null, null, { layout: "band" });
    expect(score.layout).toBe("band");
    expect(score.lead).toBeUndefined();
  });
});

describe("toMusicXML ties", () => {
  const score = (parts: SongScore["parts"], bars = 1): SongScore => ({
    title: "Ties",
    key: null,
    tempo: 120,
    meter: { beats: 4, beatType: 4 },
    pickup: 0,
    bars,
    parts,
    chords: [],
    sections: [],
  });
  const quarters = (midis: number[]) =>
    midis.map((midi, i) => ({ start: i * 12, length: 12, midi }));

  it("writes no ties for a one-voice part with nothing crossing a bar line", () => {
    const xml = toMusicXML(
      score([
        { name: "Melody", clef: "treble", notes: quarters([60, 62, 64, 65]) },
      ]),
    );
    expect(xml).not.toContain("<tie");
    expect(xml).not.toContain("<tied");
  });
  it("still ties a one-voice note across a bar line, once", () => {
    const xml = toMusicXML(
      score(
        [
          {
            name: "Melody",
            clef: "treble",
            notes: [
              { start: 0, length: 36, midi: 60 },
              { start: 36, length: 24, midi: 62 },
              { start: 60, length: 12, midi: 64 },
              { start: 72, length: 24, midi: 65 },
            ],
          },
        ],
        2,
      ),
    );
    expect(xml.match(/<tie type="start"\/>/g)!.length).toBe(1);
    expect(xml.match(/<tie type="stop"\/>/g)!.length).toBe(1);
  });
  it("writes a whole note held under four quarter notes as four stretches tied together", () => {
    const xml = toMusicXML(
      score([
        {
          name: "Guitar",
          clef: "treble",
          notes: [
            { start: 0, length: 48, midi: 48 },
            ...[64, 65, 67, 69].map((midi, i) => ({
              start: i * 12,
              length: 12,
              midi,
            })),
          ],
        },
      ]),
    );
    const c3 = xml
      .split("<note>")
      .filter((n) => n.includes("<step>C</step><octave>3</octave>"));
    expect(c3.length).toBe(4);
    expect(c3.map((n) => n.includes('<tie type="start"/>'))).toEqual([
      true,
      true,
      true,
      false,
    ]);
    expect(c3.map((n) => n.includes('<tie type="stop"/>'))).toEqual([
      false,
      true,
      true,
      true,
    ]);
    expect(xml).not.toContain("<backup>");
    for (const m of xml.split("<measure ").slice(1)) {
      const total = [...m.matchAll(/<duration>(\d+)<\/duration>/g)]
        .map((x) => Number(x[1]))
        .reduce((a, b) => a + b, 0);
      // Chord notes repeat the duration of their stem; count each stem once.
      const stems = m
        .split("<note>")
        .slice(1)
        .filter((n) => !n.startsWith("<chord/>"));
      const sum = stems.reduce(
        (s, n) => s + Number(/<duration>(\d+)<\/duration>/.exec(n)![1]),
        0,
      );
      expect(sum).toBe(48);
      expect(total).toBeGreaterThanOrEqual(48);
    }
  });
});
