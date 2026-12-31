import { describe, expect, it } from "vitest";
import { toMidi } from "../score/midi-file";
import { parseAbc, parseAbcKey } from "./abc";
import { matchReading, type HeardNote, type WrittenNote } from "./match";
import { parseMidi } from "./midi";
import { parseMusicXml } from "./musicxml";
import { melodyPassage } from "./passage";
import { NoteTracker } from "./tracker";
import { readMelody, scoreKind } from "./index";

// "Ode to Joy", first phrase: E E F G | G F E D | C C D E | E. D D2
const ODE: WrittenNote[] = [
  64, 64, 65, 67, 67, 65, 64, 62, 60, 60, 62, 64, 64, 62, 62,
].map((pitch, i) => ({
  pitch,
  start: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13.5, 14][i]!,
  id: i,
}));
const BPM = 60; // a quarter a second, so starts are seconds
const played = (
  notes: WrittenNote[],
  change: (h: HeardNote, i: number) => HeardNote | null = (h) => h,
) =>
  notes
    .map((w, i) => change({ time: 10 + w.start!, pitch: w.pitch }, i))
    .filter((h): h is HeardNote => h !== null);

describe("matchReading", () => {
  it("passes a clean performance", () => {
    const r = matchReading(ODE, played(ODE), { start: 10, bpm: BPM });
    expect(r.right).toBe(15);
    expect(r.percent).toBe(100);
    expect(r.passed).toBe(true);
    expect(r.extra).toBe(0);
  });

  it("allows pitch within ±50 cents and calls more a wrong note", () => {
    const r = matchReading(
      ODE,
      played(ODE, (h, i) =>
        i === 2
          ? { ...h, pitch: h.pitch + 0.45 }
          : i === 5
            ? { ...h, pitch: h.pitch + 1 }
            : h,
      ),
      { start: 10, bpm: BPM, tune: false },
    );
    expect(r.results[2]!.verdict).toBe("right");
    expect(r.results[2]!.cents).toBe(45);
    expect(r.results[5]!.verdict).toBe("wrong");
    expect(r.wrong).toBe(1);
    expect(r.extra).toBe(0); // a wrong note in place of a written one isn't also an extra
  });

  it("takes off a steady tuning offset", () => {
    const sharp = played(ODE, (h) => ({ ...h, pitch: h.pitch + 0.3 }));
    const r = matchReading(ODE, sharp, { start: 10, bpm: BPM, cents: 25 });
    expect(r.tuningCents).toBe(30);
    expect(r.right).toBe(15);
    expect(
      matchReading(ODE, sharp, { start: 10, bpm: BPM, cents: 25, tune: false })
        .right,
    ).toBe(0);
  });

  it("marks octave slips, or counts them when asked", () => {
    const low = played(ODE, (h, i) =>
      i < 3 ? { ...h, pitch: h.pitch - 12 } : h,
    );
    const strict = matchReading(ODE, low, { start: 10, bpm: BPM });
    expect(strict.octave).toBe(3);
    expect(strict.results[0]!.verdict).toBe("octave");
    const loose = matchReading(ODE, low, {
      start: 10,
      bpm: BPM,
      octaves: true,
    });
    expect(loose.right).toBe(15);
  });

  it("counts missed and extra notes and allows a few extras", () => {
    const heard = played(ODE, (h, i) => (i === 4 || i === 9 ? null : h));
    heard.push({ time: 12.5, pitch: 72 }); // a stray C5
    const r = matchReading(ODE, heard, { start: 10, bpm: BPM });
    expect(r.missed).toBe(2);
    expect(r.results[4]!.verdict).toBe("missed");
    expect(r.extra).toBe(1);
    expect(r.extras[0]!.pitch).toBe(72);
    expect(r.percent).toBe(87);
    expect(r.passed).toBe(true);
    const noisy = [
      ...heard,
      { time: 13.2, pitch: 40 },
      { time: 15.2, pitch: 41 },
      { time: 17.7, pitch: 42 },
    ];
    expect(
      matchReading(ODE, noisy, { start: 10, bpm: BPM, maxExtra: 2 }).passed,
    ).toBe(false);
  });

  it("judges timing within a forgiving window", () => {
    const r = matchReading(
      ODE,
      played(ODE, (h, i) =>
        i === 3
          ? { ...h, time: h.time + 0.4 }
          : i === 7
            ? { ...h, time: h.time + 0.8 }
            : h,
      ),
      { start: 10, bpm: BPM },
    );
    expect(r.results[3]!.verdict).toBe("right");
    expect(r.results[3]!.offset).toBeCloseTo(0.4);
    expect(r.results[7]!.verdict).toBe("late");
    expect(r.late).toBe(1);
  });

  it("lines up a performance that is a beat late throughout", () => {
    const r = matchReading(
      ODE,
      played(ODE, (h) => ({ ...h, time: h.time + 0.9 })),
      { start: 10, bpm: BPM },
    );
    expect(r.shift).toBeCloseTo(0.9);
    expect(r.right).toBe(15);
    expect(
      matchReading(
        ODE,
        played(ODE, (h) => ({ ...h, time: h.time + 0.9 })),
        { start: 10, bpm: BPM, shift: false },
      ).late,
    ).toBe(15);
  });

  it("ignores timing in free time, matching notes in order", () => {
    const written = ODE.map(({ pitch, id }) => ({ pitch, id }));
    const heard = ODE.map((w, i) => ({
      time: i * 1.7 + Math.random() * 0.3,
      pitch: w.pitch,
    }));
    const r = matchReading(written, heard);
    expect(r.timed).toBe(false);
    expect(r.right).toBe(15);
  });

  it("does not match a note to one far away in time", () => {
    // A D at the very start: a wrong note for the first E, not a right one for a D written later.
    const r = matchReading(ODE, [{ time: 10, pitch: 62 }], {
      start: 10,
      bpm: BPM,
    });
    expect(r.results[0]!.verdict).toBe("wrong");
    expect(r.results[7]!.verdict).toBe("missed");
    expect(r.results[14]!.verdict).toBe("missed");
    expect(r.right).toBe(0);
    // Two beats away from anything written as D, and nowhere near the C5 written nowhere: extra.
    const far = matchReading(ODE, [{ time: 25.5, pitch: 72 }], {
      start: 10,
      bpm: BPM,
    });
    expect(far.extra).toBe(1);
    expect(far.missed).toBe(15);
  });

  it("handles nothing played and nothing written", () => {
    const none = matchReading(ODE, [], { start: 10, bpm: BPM });
    expect(none.missed).toBe(15);
    expect(none.passed).toBe(false);
    expect(matchReading([], [{ time: 1, pitch: 60 }]).passed).toBe(false);
  });
});

describe("NoteTracker", () => {
  /** Feed readings every 25 ms for each [pitch, seconds] segment (null = silence). */
  function feed(
    tracker: NoteTracker,
    segments: [number | null, number][],
    onsets: number[] = [],
  ) {
    let t = 0;
    const pending = [...onsets];
    for (const [pitch, seconds] of segments) {
      const end = t + seconds;
      for (; t < end - 1e-9; t += 0.025) {
        while (pending.length && pending[0]! <= t)
          tracker.onset(pending.shift()!);
        if (pitch !== null) tracker.pitch(t, pitch);
      }
    }
    tracker.flush();
    return tracker.notes();
  }

  it("makes notes from steady pitches, split at pitch changes", () => {
    const notes = feed(new NoteTracker(), [
      [60, 0.4],
      [62.1, 0.4],
      [64, 0.4],
    ]);
    expect(notes.map((n) => Math.round(n.pitch))).toEqual([60, 62, 64]);
    expect(notes[1]!.time).toBeCloseTo(0.4, 1);
    expect(notes[1]!.pitch).toBeCloseTo(62.1);
  });

  it("ignores a single stray reading or octave slip", () => {
    const tracker = new NoteTracker();
    for (let i = 0; i < 20; i++) tracker.pitch(i * 0.025, i === 8 ? 72 : 60);
    tracker.flush();
    expect(tracker.notes().map((n) => Math.round(n.pitch))).toEqual([60]);
  });

  it("splits a repeated note at its attack, and at a silence", () => {
    expect(
      feed(
        new NoteTracker(),
        [
          [67, 0.5],
          [67, 0.5],
        ],
        [0, 0.5],
      ).length,
    ).toBe(2);
    expect(
      feed(new NoteTracker(), [
        [67, 0.4],
        [null, 0.2],
        [67, 0.4],
      ]).length,
    ).toBe(2);
    // A long note with no attack in it stays one note.
    expect(feed(new NoteTracker(), [[67, 1]]).length).toBe(1);
  });

  it("dates a note from the attack before it", () => {
    const notes = feed(
      new NoteTracker(),
      [
        [null, 0.5],
        [60, 0.4],
      ],
      [0.46],
    );
    expect(notes[0]!.time).toBeCloseTo(0.46, 2);
  });

  it("makes no extra note from the old pitch still arriving after an attack", () => {
    // As the microphone sends them: an attack at once, a pitch about 85 ms after the moment it describes.
    const events: { at: number; run: (tracker: NoteTracker) => void }[] = [];
    for (let i = 0; i < 32; i++) {
      const t = i * 0.025;
      events.push({
        at: t + 0.085,
        run: (tracker) => tracker.pitch(t, t < 0.41 ? 60 : 64),
      });
    }
    for (const t of [0, 0.41])
      events.push({ at: t + 0.005, run: (tracker) => tracker.onset(t) });
    const tracker = new NoteTracker();
    for (const event of events.sort((a, b) => a.at - b.at)) event.run(tracker);
    tracker.flush();
    const notes = tracker.notes();
    expect(notes.map((n) => Math.round(n.pitch))).toEqual([60, 64]);
    expect(notes[1]!.time).toBeCloseTo(0.41, 3);
  });

  it("counts a reading taken with the attack, though clock rounding puts it just before", () => {
    // Both times are converted to the audio clock on their own, which can move them a fraction of a ms.
    const tracker = new NoteTracker();
    tracker.onset(0.5001);
    tracker.pitch(0.5, 64);
    tracker.pitch(0.525, 64);
    expect(tracker.notes().map((n) => [n.pitch, n.time])).toEqual([
      [64, 0.5001],
    ]);
  });

  it("keeps the attack's time when one reading after it still has the old pitch", () => {
    const tracker = new NoteTracker();
    for (let i = 0; i < 16; i++) tracker.pitch(i * 0.025, 60);
    tracker.onset(0.4);
    tracker.pitch(0.4, 60);
    for (let i = 17; i < 32; i++) tracker.pitch(i * 0.025, 64);
    tracker.flush();
    expect(tracker.notes().map((n) => [Math.round(n.pitch), n.time])).toEqual([
      [60, 0],
      [64, 0.4],
    ]);
  });

  it("keeps the median through vibrato", () => {
    const tracker = new NoteTracker();
    for (let i = 0; i < 40; i++)
      tracker.pitch(i * 0.025, 69 + 0.3 * Math.sin(i / 2));
    tracker.flush();
    const notes = tracker.notes();
    expect(notes).toHaveLength(1);
    expect(Math.abs(notes[0]!.pitch - 69)).toBeLessThan(0.1);
  });

  it("drops blips too short to be notes", () => {
    const tracker = new NoteTracker();
    tracker.pitch(0, 60);
    tracker.pitch(0.025, 60);
    tracker.tick(1);
    expect(tracker.notes()).toEqual([]);
  });
});

describe("parseAbc", () => {
  it("skips a bar's second voice after &, and says so", () => {
    const read = (music: string, meter = "4/4") => {
      const tune = parseAbc(`X:1\nM:${meter}\nL:1/4\nK:C\n${music}`);
      return {
        notes: tune.notes.map((n) => [n.start, n.length, n.midi]),
        bars: tune.barStarts,
        length: tune.length,
        dropped: tune.dropped,
      };
    };
    const voices = "other voices (only the first is read)";
    const four = [60, 62, 64, 65].map((midi, i) => [i, 1, midi]);
    expect(read("C D E F & C,2 C,2 | G4 |]")).toEqual({
      notes: [...four, [4, 4, 67]],
      bars: [4],
      length: 8,
      dropped: [voices],
    });
    // Two of them in a bar, one with a chord, a field and a name in it, before a repeat sign; and a waltz.
    expect(
      read('C D E F & [CE]2 [L:1/8] "A|B" C4 & z4 :| G4 || A4 |]').notes,
    ).toEqual([...four, [4, 4, 67], [8, 4, 69]]);
    expect(read("C2 D & G,3 | E3 & G,3 |]", "3/4").notes).toEqual([
      [0, 2, 60],
      [2, 1, 62],
      [3, 3, 64],
    ]);
    // A tie goes on past it.
    expect(read("C2 D2- & G,4 | D2 E2 |]").notes).toEqual([
      [0, 2, 60],
      [2, 4, 62],
      [6, 2, 64],
    ]);
    expect(read("C D E F | G4 |]").dropped).toEqual([]);
  });

  it("reads accidentals after the key, a natural too", () => {
    const scale = (key: string) =>
      parseAbc(`X:1\nM:4/4\nL:1/4\nK:${key}\nC D E F | G A B c |]`).notes.map(
        (n) => n.midi,
      );
    // D major without its C sharp: F sharp only.
    const natural = [60, 62, 64, 66, 67, 69, 71, 72];
    expect(scale("D =c")).toEqual(natural);
    expect(scale("D mix")).toEqual(natural);
    expect(scale("D =c clef=treble")).toEqual(natural);
    expect(scale("clef=treble D =c")).toEqual(natural);
    expect(parseAbcKey("D =c")).toMatchObject({ key: "D", fifths: 2 });
    expect(parseAbcKey("D =c clef=bass").clef).toBe("bass");
    // Ahava raba on D: B and E flat, F sharp; and A harmonic minor.
    expect(scale("D phr ^f")).toEqual([60, 62, 63, 66, 67, 69, 70, 72]);
    expect(scale("Am ^g")).toEqual([60, 62, 64, 65, 68, 69, 71, 72]);
    expect(scale("Gm _e ^f")).toEqual([60, 62, 63, 66, 67, 69, 70, 72]);
    // Settings are still settings, with spaces round the "=" or without.
    expect(parseAbcKey("F clef = bass")).toMatchObject({
      key: "F",
      clef: "bass",
      extra: {},
    });
    expect(parseAbcKey("G octave=-1 transpose=-2")).toMatchObject({
      key: "G",
      extra: {},
    });
  });

  it("reads a folk tune: key, meter, lengths, octaves and bars", () => {
    const tune = parseAbc(`X:1
T:Test Tune
C:Trad.
M:3/4
L:1/8
Q:1/4=96
K:G
D2 | G2 B2 d2 | c2 A2 F2 | G6 |]`);
    expect(tune.title).toBe("Test Tune");
    expect(tune.composer).toBe("Trad.");
    expect(tune.meter).toEqual({ beats: 3, unit: 4 });
    expect(tune.key).toBe("G");
    expect(tune.tempo).toBe(96);
    expect(tune.notes.map((n) => n.midi)).toEqual([
      62, 67, 71, 74, 72, 69, 66, 67,
    ]); // F is F#
    expect(tune.notes[0]).toMatchObject({ start: 0, length: 1 });
    expect(tune.notes.at(-1)).toMatchObject({ start: 7, length: 3 });
    expect(tune.barStarts).toEqual([1, 4, 7]);
    const passage = melodyPassage(tune);
    expect(passage.measures[0]!.length).toBe(1); // the pickup
    expect(passage.measures).toHaveLength(4);
    expect(passage.notes.map((n) => n.measure)).toEqual([
      0, 1, 1, 1, 2, 2, 2, 3,
    ]);
  });

  it("keeps accidentals to the end of the bar, and ties, dots, broken rhythm and rests", () => {
    const tune = parseAbc(
      `X:1\nM:4/4\nL:1/4\nK:C\n^F F =F z | A>B c2- | c4 |]`,
    );
    expect(tune.notes.map((n) => n.midi)).toEqual([66, 66, 65, 69, 71, 72]);
    expect(tune.notes.map((n) => n.length)).toEqual([1, 1, 1, 1.5, 0.5, 6]);
    expect(tune.notes[3]!.start).toBe(4);
  });

  it("holds a tied note's accidental across the bar line (bug hunt U)", () => {
    const tune = parseAbc(`X:1\nM:4/4\nL:1/4\nK:C\nz3 ^F- | F2 _B2- | B4 |]`);
    expect(tune.notes.map((n) => n.midi)).toEqual([66, 70]);
    expect(tune.notes.map((n) => n.length)).toEqual([3, 6]);
  });

  it("reads modes, clefs, chords, triplets and skips decorations", () => {
    expect(parseAbcKey("A dor").key).toBe("G");
    expect(parseAbcKey("Em").key).toBe("Em");
    expect(parseAbcKey("D mix").fifths).toBe(1);
    expect(parseAbcKey("F clef=bass").clef).toBe("bass");
    const tune = parseAbc(
      `X:1\nM:2/4\nL:1/8\nK:C clef=bass\n"C"!f![C,E,]2 (3C,D,E, | ~F,4 |]`,
    );
    expect(tune.clef).toBe("bass");
    expect(tune.notes.map((n) => n.midi)).toEqual([52, 48, 50, 52, 53]);
    expect(tune.notes[2]!.length).toBeCloseTo(1 / 3);
    expect(tune.dropped).toEqual(
      expect.arrayContaining([
        "chord symbols",
        "chords (the top note is kept)",
      ]),
    );
  });

  it("reads a tuplet over ten or more notes", () => {
    const run = "CDEFGABcdefg";
    const tune = parseAbc(`X:1\nM:4/4\nL:1/8\nK:C\n(3:2:12${run} |]`);
    expect(tune.notes).toHaveLength(12);
    expect(tune.notes[11]!.length).toBeCloseTo(1 / 3);
    expect(tune.length).toBeCloseTo(4);
  });

  it("plays repeats once, taking the last ending", () => {
    const tune = parseAbc(`X:1\nM:2/4\nL:1/4\nK:C\n|: C D |1 E E :|2 G G |]`);
    expect(tune.notes.map((n) => n.midi)).toEqual([60, 62, 67, 67]);
    expect(tune.dropped).toContain("repeats (played once)");
  });

  it("reads the first voice when the voices are switched inside the lines (bug hunt, 30 December)", () => {
    const listed = parseAbc(
      `X:1\nM:4/4\nL:1/4\nV:1 clef=treble\nV:2 clef=bass\nK:C\n[V:1] C D E F |\n[V:2] C, C, C, C, |\n[V:1] G4 |]\n[V:2] G,4 |]`,
    );
    expect(listed.notes.map((n) => n.midi)).toEqual([60, 62, 64, 65, 67]);
    expect(listed.length).toBe(8);
    expect(listed.dropped).toContain("other voices (only the first is read)");
    // Not listed first, and two voices on one line.
    const plain = parseAbc(
      `X:1\nM:4/4\nL:1/4\nK:C\n[V:1] C D E F | [V:2 name="Bass"] C,4 |\n[V:1] G4 |]`,
    );
    expect(plain.notes.map((n) => n.midi)).toEqual([60, 62, 64, 65, 67]);
    // V: lines still switch, and a header's list alone hides nothing.
    const lines = parseAbc(
      `X:1\nL:1/4\nV:1\nV:2\nK:C\nV:1\nC D |\nV:2\nC, D, |\nV:1\nE F |]`,
    );
    expect(lines.notes.map((n) => n.midi)).toEqual([60, 62, 64, 65]);
    expect(parseAbc(`X:1\nL:1/4\nV:1\nV:2\nK:C\nC D |]`).notes).toHaveLength(2);
  });

  it("holds a chord tied note by note, and says a meter change on its own line is left out", () => {
    const tied = parseAbc(
      `X:1\nM:4/4\nL:1/4\nK:C\n[C-E-G-][CEG] [C-EG][CEG] |]`,
    );
    expect(tied.notes).toEqual([
      { start: 0, length: 2, midi: 67 },
      { start: 2, length: 1, midi: 67 },
      { start: 3, length: 1, midi: 67 },
    ]);
    const change = "meter changes (the first meter is kept)";
    expect(
      parseAbc(`X:1\nM:4/4\nL:1/4\nK:C\nC4 |\nM:3/4\nD3 |]`).dropped,
    ).toContain(change);
    expect(
      parseAbc(`X:1\nM:4/4\nL:1/4\nK:C\nC4 |\nM:4/4\nD4 |]`).dropped,
    ).not.toContain(change);
  });

  it("explains text that isn't ABC", () => {
    expect(() => parseAbc("hello there")).toThrow(/K:/);
  });

  it("plays the notes after a key change in the new key, whether it's a line or inline", () => {
    for (const change of ["\nK:C\n", " [K:C] "]) {
      const tune = parseAbc(
        `X:1\nM:4/4\nL:1/4\nK:G\nF G A B |${change}F G A B |]`,
      );
      expect([tune.notes[0]!.midi, tune.notes[4]!.midi]).toEqual([66, 65]);
      expect(tune.key).toBe("G");
    }
    // One that only changes the clef keeps the key.
    const clef = parseAbc(
      `X:1\nM:4/4\nL:1/4\nK:G\nF G A B | [K:clef=bass] F G A B |]`,
    );
    expect(clef.notes[4]!.midi).toBe(66);
  });

  it("plays only the last of three endings", () => {
    const tune = parseAbc(
      `X:1\nM:2/4\nL:1/4\nK:C\n|: C D |1 E E :|2 F F :|3 G G |]`,
    );
    expect(tune.notes.map((n) => n.midi)).toEqual([60, 62, 67, 67]);
  });

  it("keeps a section's last ending when a later section has more of them", () => {
    const tune = parseAbc(
      `X:1\nM:4/4\nL:1/4\nK:C\n|: C4 |1 D4 :|2 E4 |: F4 |1 G4 :|2 A4 :|3 B4 |]`,
    );
    expect(tune.notes.map((n) => n.midi)).toEqual([60, 64, 65, 71]);
  });
});

describe("parseMidi", () => {
  it("reads a melody, meter, tempo and a key", () => {
    const bytes = toMidi(
      ["G4", "A4:1/2", "B4:1/2", "|", ["C5", "E5", "G5:2"], "z"],
      { bpm: 100, meter: "3/4", title: "Waltz" },
    );
    const tune = parseMidi(bytes, "waltz.mid");
    expect(tune.title).toBe("Waltz");
    expect(tune.meter).toEqual({ beats: 3, unit: 4 });
    expect(tune.tempo).toBe(100);
    expect(tune.notes.map((n) => n.midi)).toEqual([67, 69, 71, 79]); // top of the chord
    expect(tune.notes.map((n) => n.length)).toEqual([1, 0.5, 0.5, 2]);
    expect(tune.dropped).toContain("chords (the top note is kept)");
  });

  it("keeps the top note of a chord whose notes come a few ticks apart, as a hand plays it", () => {
    const track = [
      0,
      0x90,
      60,
      80, // C4 at 0
      5,
      0x90,
      67,
      80, // G4 at 5
      3,
      0x90,
      64,
      80, // E4 at 8
      0x83,
      0x58,
      0x80,
      60,
      0, // C4 off at 480
      0,
      0x80,
      64,
      0,
      0x83,
      0x60,
      0x80,
      67,
      0, // G4 off at 960
      0,
      0xff,
      0x2f,
      0,
    ];
    const bytes = new Uint8Array([
      ...[0x4d, 0x54, 0x68, 0x64, 0, 0, 0, 6, 0, 0, 0, 1, 0x01, 0xe0],
      ...[0x4d, 0x54, 0x72, 0x6b, 0, 0, 0, track.length],
      ...track,
    ]);
    const tune = parseMidi(bytes);
    expect(tune.notes).toEqual([{ start: 0, length: 2, midi: 67 }]);
    expect(tune.dropped).toContain("chords (the top note is kept)");
  });

  it("says when the metre, key or tempo changes, as only the first is kept", () => {
    const track = [
      ...[0, 0xff, 0x58, 4, 3, 2, 24, 8], // 3/4
      ...[0, 0xff, 0x59, 2, 1, 0], // G
      ...[0, 0xff, 0x51, 3, 0x07, 0xa1, 0x20], // 120
      ...[0, 0x90, 60, 80, 0x83, 0x60, 0x80, 60, 0],
      ...[0, 0xff, 0x58, 4, 4, 2, 24, 8], // 4/4
      ...[0, 0xff, 0x59, 2, 0, 0], // C
      ...[0, 0xff, 0x51, 3, 0x0f, 0x42, 0x40], // 60
      ...[0, 0xff, 0x2f, 0],
    ];
    const tune = parseMidi(
      new Uint8Array([
        ...[0x4d, 0x54, 0x68, 0x64, 0, 0, 0, 6, 0, 0, 0, 1, 0x01, 0xe0],
        ...[0x4d, 0x54, 0x72, 0x6b, 0, 0, 0, track.length],
        ...track,
      ]),
    );
    expect(tune.meter).toEqual({ beats: 3, unit: 4 });
    expect([...tune.dropped].sort()).toEqual([
      "key changes (the first key is kept)",
      "meter changes (the first meter is kept)",
      "tempo changes (the first tempo is kept)",
    ]);
  });

  it("steps over a SysEx message whole, so the notes after it stay on their beats", () => {
    const track = [
      ...[0, 0xf0, 5, 0x7e, 0x7f, 9, 1, 0xf7], // "GM on"
      ...[0, 0x90, 60, 80, 0x83, 0x60, 0x80, 60, 0], // C4, a quarter
      ...[0, 0x90, 62, 80, 0x83, 0x60, 0x80, 62, 0], // D4
      ...[0, 0xff, 0x2f, 0],
    ];
    const tune = parseMidi(
      new Uint8Array([
        ...[0x4d, 0x54, 0x68, 0x64, 0, 0, 0, 6, 0, 0, 0, 1, 0x01, 0xe0],
        ...[0x4d, 0x54, 0x72, 0x6b, 0, 0, 0, track.length],
        ...track,
      ]),
    );
    expect(tune.notes.map((n) => [n.midi, n.start])).toEqual([
      [60, 0],
      [62, 1],
    ]);
  });

  it("reads a title with accents, as our own files write it and as older ones do", () => {
    const bytes = toMidi(["G4", "A4"], { title: "Für Elise" });
    expect(parseMidi(bytes).title).toBe("Für Elise");
    const name = [...new TextEncoder().encode("Für")];
    const at = bytes.findIndex((_, i) =>
      name.every((b, k) => bytes[i + k] === b),
    );
    // "Für Elise" in Windows-1252, with a space at the end to keep the length.
    const old = Uint8Array.from(bytes);
    old.set([0x46, 0xfc, ...new TextEncoder().encode("r Elise ")], at);
    expect(parseMidi(old).title).toBe("Für Elise");
  });

  it("skips a program's own chunk before, between and after the tracks", () => {
    const extra = [...new TextEncoder().encode("XFIH"), 0, 0, 0, 3, 1, 2, 3];
    const bytes = [...toMidi(["G4", "A4"], { title: "Tune" })];
    const second = bytes.lastIndexOf(0x4d); // the last "MTrk"
    const tune = parseMidi(
      Uint8Array.from([
        ...bytes.slice(0, 14),
        ...extra,
        ...bytes.slice(14, second),
        ...extra,
        ...extra,
        ...bytes.slice(second),
        ...extra,
      ]),
    );
    expect(tune.title).toBe("Tune");
    expect(tune.notes.map((n) => n.midi)).toEqual([67, 69]);
    expect(() =>
      parseMidi(Uint8Array.from([...bytes.slice(0, 14), ...extra])),
    ).toThrow("no notes");
  });

  it("refuses files that aren't MIDI", () => {
    expect(() =>
      parseMidi(new TextEncoder().encode("not midi at all")),
    ).toThrow(/MIDI/);
  });
});

const XML = `<?xml version="1.0" encoding="UTF-8"?>
<score-partwise version="4.0">
  <work><work-title>Little Song</work-title></work>
  <identification><creator type="composer">Anon.</creator></identification>
  <part-list><score-part id="P1"><part-name>Flute</part-name></score-part><score-part id="P2"><part-name>Piano</part-name></score-part></part-list>
  <part id="P1">
    <measure number="1">
      <attributes><divisions>2</divisions><key><fifths>-1</fifths></key><time><beats>2</beats><beat-type>4</beat-type></time><clef><sign>G</sign><line>2</line></clef></attributes>
      <direction><sound tempo="72"/></direction>
      <note><pitch><step>F</step><octave>4</octave></pitch><duration>2</duration><voice>1</voice></note>
      <note><grace/><pitch><step>C</step><octave>5</octave></pitch><voice>1</voice></note>
      <note><pitch><step>B</step><alter>-1</alter><octave>4</octave></pitch><duration>1</duration><voice>1</voice></note>
      <note><chord/><pitch><step>D</step><octave>5</octave></pitch><duration>1</duration><voice>1</voice></note>
      <note><pitch><step>A</step><octave>4</octave></pitch><duration>1</duration><voice>1</voice><tie type="start"/></note>
    </measure>
    <measure number="2">
      <note><pitch><step>A</step><octave>4</octave></pitch><duration>2</duration><voice>1</voice><tie type="stop"/></note>
      <note><rest/><duration>2</duration><voice>1</voice></note>
    </measure>
  </part>
  <part id="P2"><measure number="1"><note><rest/><duration>4</duration></note></measure></part>
</score-partwise>`;

describe("parseMusicXml", () => {
  it("goes straight to the last ending, as the ABC reader does (bug hunt, 30 December)", () => {
    const bar = (step: string, before = "", after = "") =>
      `<measure>${before}<note><pitch><step>${step}</step><octave>4</octave></pitch><duration>4</duration></note>${after}</measure>`;
    const left = (number: string) =>
      `<barline location="left"><ending number="${number}" type="start"/></barline>`;
    const right = (number: string, type = "stop", repeat = "") =>
      `<barline location="right"><ending number="${number}" type="${type}"/>${repeat}</barline>`;
    const back = `<repeat direction="backward"/>`;
    const read = (...bars: string[]) =>
      parseMusicXml(
        `<score-partwise><part-list><score-part id="P1"><part-name>Tune</part-name></score-part></part-list><part id="P1">${bars.join("")}</part></score-partwise>`,
      );
    // C |1 D E :|2 F | G, the first ending two bars long.
    const tune = read(
      bar("C"),
      bar("D", left("1")),
      bar("E", "", right("1", "stop", back)),
      bar("F", left("2"), right("2", "discontinue")),
      bar("G"),
    );
    expect(tune.notes.map((n) => [n.midi, n.start])).toEqual([
      [60, 0],
      [65, 4],
      [67, 8],
    ]);
    expect(tune.barStarts).toEqual([0, 4, 8]);
    expect(tune.length).toBe(12);
    expect(tune.dropped).toContain("repeats (played once)");
    // Three endings (the first for two times round): the last. An ending without its end stops at the next.
    const three = read(
      bar("C"),
      bar("D", left("1, 2")),
      bar("E", left("3")),
      bar("F"),
    );
    expect(three.notes.map((n) => n.midi)).toEqual([60, 64, 65]);
    // An ending with nothing after it is music like any other.
    const only = read(
      bar("C"),
      bar("D", left("1"), right("1", "stop", back)),
      bar("E"),
    );
    expect(only.notes.map((n) => n.midi)).toEqual([60, 62, 64]);
  });

  it("reads the tempo from the printed mark when the file has no sound tempo", () => {
    const at = (mark: string) =>
      parseMusicXml(
        XML.replace(
          `<direction><sound tempo="72"/></direction>`,
          `<direction><direction-type><metronome>${mark}</metronome></direction-type></direction>`,
        ),
      ).tempo;
    expect(
      at("<beat-unit>quarter</beat-unit><per-minute>132</per-minute>"),
    ).toBe(132);
    expect(
      at(
        "<beat-unit>quarter</beat-unit><beat-unit-dot/><per-minute>60</per-minute>",
      ),
    ).toBe(90);
  });

  it("adds up a meter written as two pairs, in the shorter unit", () => {
    const meter = (time: string) =>
      parseMusicXml(
        XML.replace(
          "<beats>2</beats><beat-type>4</beat-type>",
          time.replace(
            /(\S+)\/(\d+) ?/g,
            "<beats>$1</beats><beat-type>$2</beat-type>",
          ),
        ),
      ).meter;
    expect(meter("3/8 2/8")).toEqual({ beats: 5, unit: 8 });
    expect(meter("2/4 3/8")).toEqual({ beats: 7, unit: 8 });
    expect(meter("3+2/8")).toEqual({ beats: 5, unit: 8 });
  });

  it("counts the silence a <forward> writes at a bar's end", () => {
    const note = (step: string) =>
      `<note><pitch><step>${step}</step><octave>4</octave></pitch><duration>1</duration></note>`;
    const tune = parseMusicXml(
      `<score-partwise><part-list><score-part id="P1"><part-name>Flute</part-name></score-part></part-list><part id="P1"><measure>${note("E")}${note("F")}<forward><duration>2</duration></forward></measure><measure>${note("G")}</measure></part></score-partwise>`,
    );
    expect(tune.notes.map((n) => n.start)).toEqual([0, 1, 4]);
  });

  it("leaves out cue notes, but not the time they take", () => {
    const note = (step: string, extra = "") =>
      `<note>${extra}<pitch><step>${step}</step><octave>4</octave></pitch><duration>1</duration></note>`;
    const tune = parseMusicXml(
      `<score-partwise><part-list><score-part id="P1"><part-name>Flute</part-name></score-part></part-list><part id="P1"><measure>${note("C", "<cue/>")}${note("D", "<cue/>")}${note("E")}${note("F")}</measure><measure>${note("G")}</measure></part></score-partwise>`,
    );
    expect(tune.notes.map((n) => [n.midi, n.start])).toEqual([
      [64, 2],
      [65, 3],
      [67, 4],
    ]);
    expect(tune.dropped).toContain("cue notes");
  });

  it("reads the first part's melody: ties joined, chords to the top note, grace notes skipped", () => {
    const tune = parseMusicXml(XML);
    expect(tune.title).toBe("Little Song");
    expect(tune.composer).toBe("Anon.");
    expect(tune.part).toBe("Flute");
    expect(tune.key).toBe("F");
    expect(tune.tempo).toBe(72);
    expect(tune.meter).toEqual({ beats: 2, unit: 4 });
    expect(tune.notes).toEqual([
      { start: 0, length: 1, midi: 65 },
      { start: 1, length: 0.5, midi: 74 },
      { start: 1.5, length: 1.5, midi: 69 },
    ]);
    expect(tune.barStarts).toEqual([0, 2]);
    expect(tune.dropped).toEqual(
      expect.arrayContaining(["grace notes", "chords (the top note is kept)"]),
    );
    expect(tune.dropped.some((d) => d.startsWith("other parts"))).toBe(true);
    // As a passage, the tied note crosses the bar line.
    const passage = melodyPassage(tune);
    expect(passage.toAbc()).toContain("A2-");
  });

  it("keeps a transposing part as written and says how it sounds: a B♭ clarinet's D5 sounds C5 (G-4)", () => {
    const part = (
      transpose: string,
    ) => `<score-partwise><part-list><score-part id="P1"><part-name>Clarinet in Bb</part-name></score-part></part-list><part id="P1">
      <measure number="1"><attributes><divisions>1</divisions>${transpose}</attributes>
        <note><pitch><step>D</step><octave>5</octave></pitch><duration>4</duration><voice>1</voice></note></measure>
    </part></score-partwise>`;
    const clarinet = parseMusicXml(
      part(
        "<transpose><diatonic>-1</diatonic><chromatic>-2</chromatic></transpose>",
      ),
    );
    expect(clarinet.notes).toEqual([{ start: 0, length: 4, midi: 74 }]);
    expect(clarinet.transpose).toBe(-2);
    expect(melodyPassage(clarinet).transpose).toBe(-2);
    // A bass clarinet sounds an octave lower still.
    expect(
      parseMusicXml(
        part(
          "<transpose><diatonic>-1</diatonic><chromatic>-2</chromatic><octave-change>-1</octave-change></transpose>",
        ),
      ).transpose,
    ).toBe(-14);
    // A guitar's clef has a small 8 under it: the file's D5 is written D6 and sounds D5.
    const guitar = parseMusicXml(
      part(
        "<clef><sign>G</sign><line>2</line><clef-octave-change>-1</clef-octave-change></clef>",
      ),
    );
    expect([guitar.notes[0]!.midi, guitar.transpose]).toEqual([86, -12]);
    const concert = parseMusicXml(part(""));
    expect(concert.transpose).toBeUndefined();
    expect("transpose" in melodyPassage(concert)).toBe(false);
  });

  it("explains files that aren't MusicXML scores", () => {
    expect(() => parseMusicXml("<html></html>")).toThrow(/MusicXML/);
  });

  it("joins a tied chord written bottom note first into one note, and keeps an out-of-range character reference as text (bug hunt 15 December)", () => {
    const pitch = (step: string, tie: string) =>
      `<pitch><step>${step}</step><octave>4</octave></pitch><duration>4</duration><voice>1</voice><tie type="${tie}"/>`;
    const tune =
      parseMusicXml(`<score-partwise><work><work-title>Odd &#x110000; Title</work-title></work><part id="P1">
      <measure number="1"><attributes><divisions>1</divisions></attributes>
        <note>${pitch("C", "start")}</note><note><chord/>${pitch("E", "start")}</note></measure>
      <measure number="2">
        <note>${pitch("C", "stop")}</note><note><chord/>${pitch("E", "stop")}</note></measure>
    </part></score-partwise>`);
    expect(tune.title).toBe("Odd &#x110000; Title");
    expect(tune.notes).toEqual([{ start: 0, length: 8, midi: 64 }]);
  });
});

describe("very long scores (bug hunt 15 December)", () => {
  it("refuses a melody that would need more bars than a passage holds, instead of filling memory", () => {
    const notes = [
      { start: 0, length: 1, midi: 60 },
      { start: 4 * 1_000_000, length: 1, midi: 62 }, // a MIDI file with a huge gap between two notes
    ];
    expect(() =>
      melodyPassage({
        title: "Gap",
        meter: { beats: 4, unit: 4 },
        key: null,
        notes,
      }),
    ).toThrow(/too long/);
    // A long real piece (500 bars) still opens.
    const long = Array.from({ length: 500 }, (_, bar) => ({
      start: bar * 4,
      length: 4,
      midi: 60,
    }));
    expect(
      melodyPassage({
        title: "Long",
        meter: { beats: 4, unit: 4 },
        key: null,
        notes: long,
      }).measures,
    ).toHaveLength(500);
  });

  it("refuses an ABC multi-bar rest longer than a passage holds", () => {
    expect(() =>
      parseAbc("X:1\nM:4/4\nL:1/4\nK:C\nC4 | Z1000 | C4 |]"),
    ).toThrow(/rest/);
    expect(
      parseAbc("X:1\nM:4/4\nL:1/4\nK:C\nC4 | Z3 | C4 |]").notes[1]!.start,
    ).toBe(16);
  });
});

describe("reading files", () => {
  it("tells the kinds apart by content, then name", () => {
    const enc = (s: string) => new TextEncoder().encode(s);
    expect(scoreKind("x.mid", toMidi(["C4"]))).toBe("midi");
    expect(scoreKind("song", enc(XML))).toBe("musicxml");
    expect(scoreKind("tune.abc", enc("X:1\nK:C\nCDE"))).toBe("abc");
    expect(scoreKind("notes", enc("T:Hi\nK:G\nGAB"))).toBe("abc");
    expect(scoreKind("photo.png", enc("\x89PNG"))).toBeNull();
  });

  it("reads a file to a melody, or explains", async () => {
    const midi = await readMelody({
      name: "a.mid",
      bytes: toMidi(["C4", "D4"]),
    });
    expect(midi.kind).toBe("midi");
    expect(midi.notes).toHaveLength(2);
    const abc = await readMelody(new Blob(["X:1\nK:D\nDEF"]));
    expect(abc.notes.map((n) => n.midi)).toEqual([62, 64, 66]);
    await expect(
      readMelody({ name: "photo.png", bytes: new Uint8Array([1, 2, 3]) }),
    ).rejects.toThrow(/MusicXML/);
  });
});

// Bug hunt, 10 December.
describe("ABC keys and note lengths", () => {
  it("reads G♯, D♯ and A♯ minor (and modes on them) in their own key, not C minor", () => {
    expect(parseAbcKey("G#m").fifths).toBe(5);
    expect(parseAbcKey("D#m").fifths).toBe(6);
    expect(parseAbcKey("A#m").fifths).toBe(7);
    expect(parseAbcKey("G#dor").fifths).toBe(6);
    expect(parseAbcKey("D#phr").fifths).toBe(5);
    expect(
      parseAbc("X:1\nM:6/8\nL:1/8\nK:G#m\nG2A|").notes.map((n) => n.midi),
    ).toEqual([68, 70]);
    // Unchanged.
    expect(parseAbcKey("F#m").fifths).toBe(3);
    expect(parseAbcKey("Bbm").fifths).toBe(-5);
  });
  it("applies an L: line partway through from there on, not to the notes before it", () => {
    const tune = parseAbc("X:1\nM:4/4\nL:1/4\nK:C\nCDEF|\nL:1/8\nCDEFGABc|");
    expect(tune.notes.slice(0, 4).map((n) => n.length)).toEqual([1, 1, 1, 1]);
    expect(tune.notes.slice(4).map((n) => n.length)).toEqual(
      Array(8).fill(0.5),
    );
    expect(tune.length).toBe(8);
  });
});
