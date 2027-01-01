import { describe, expect, it } from "vitest";
import { Note } from "tonal";
import { COMPING, GROOVES, STYLES } from "./patterns";
import { initialArrangeState, type ArrangedEvent } from "./arrange";
import { toMidi } from "../score/midi-file";
import {
  arrange,
  arrangeBar,
  bassLine,
  drumBar,
  feelFor,
  FEELS,
  music,
  swingBeat,
  toTracks,
  voiceFor,
  voiceProgression,
  voicingDegrees,
} from "./index";

const pcs = (notes: number[]) =>
  notes.map((m) => Note.pitchClass(Note.fromMidi(m)));
const motion = (a: number[], b: number[]) =>
  a.reduce((s, m) => s + Math.min(...b.map((x) => Math.abs(x - m))), 0);

describe("lab.music voicings", () => {
  it("voices a dominant rootless: 3rd, 13th, 7th, 9th, no root", () => {
    expect(voicingDegrees("G7", "rootless")).toEqual([4, 9, 10, 2]);
    const v = voiceFor("G7", { style: "rootless", range: [50, 77] });
    expect(new Set(pcs(v))).toEqual(new Set(["B", "E", "F", "A"]));
  });

  it("keeps a written alteration instead of adding a natural tension", () => {
    expect(new Set(pcs(voiceFor("G7b9", { style: "rootless" })))).toContain(
      "Ab",
    );
    expect(pcs(voiceFor("G7b9", { style: "rootless" }))).not.toContain("A");
  });

  it("leaves the major key's 13th out of a V7b9, the V of a minor key", () => {
    expect(new Set(pcs(voiceFor("G7b9", { style: "rootless" })))).toEqual(
      new Set(["B", "D", "F", "Ab"]),
    );
    expect(voicingDegrees("G13b9", "rootless")).toContain(9);
  });

  it("keeps sus, augmented and power chords what they are", () => {
    const set = (symbol: string, style: "rootless" | "quartal") =>
      new Set(voicingDegrees(symbol, style).map((s) => s % 12));
    expect(set("G7sus4", "rootless")).toEqual(new Set([5, 7, 10, 2]));
    expect(set("Csus4", "rootless")).toEqual(new Set([5, 7, 0, 2]));
    expect(set("Csus2", "rootless")).toEqual(new Set([2, 7, 0]));
    expect(set("Caug", "rootless")).toEqual(new Set([4, 8, 0, 2]));
    expect(set("C5", "rootless")).toEqual(new Set([0, 7]));
    for (const style of ["rootless", "quartal"] as const) {
      // No third in a sus or power chord, no natural fifth in an augmented one.
      for (const symbol of ["G7sus4", "Csus4", "Csus2", "C5"])
        for (const third of [3, 4])
          expect(set(symbol, style)).not.toContain(third);
      expect(set("Caug", style)).not.toContain(7);
      for (const symbol of ["G7sus4", "Csus4", "Csus2", "Caug", "C5"])
        expect(voiceFor(symbol, { style }).length).toBeGreaterThan(2);
    }
  });

  it("voices each diminished chord with its own seventh, and a triad with none", () => {
    for (const style of ["rootless", "quartal"] as const) {
      const notes = (symbol: string) =>
        new Set(voiceFor(symbol, { style }).map((midi) => midi % 12));
      // C♯ E G, with no B (that's C♯m7♭5) and no B♭ (that's C♯dim7).
      expect(notes("C#dim")).toEqual(new Set([1, 4, 7]));
      expect(notes("Bdim")).toEqual(new Set([11, 2, 5]));
      expect(notes("Bdim/D")).toEqual(new Set([11, 2, 5]));
      expect(notes("C#dim7")).toEqual(new Set([1, 4, 7, 10]));
      expect(notes("C#m7b5")).toEqual(new Set([1, 4, 7, 11]));
      expect(notes("CoM7")).toEqual(new Set([3, 6, 11, 2])); // and its ninth, as Cm(maj7) has
    }
  });

  it("alters the fourths voicing where the dominant is altered (bug hunt, 30 December)", () => {
    const quartal = (symbol: string) =>
      pcs(voiceFor(symbol, { style: "quartal" }));
    expect(quartal("G7")).toEqual(["F", "B", "E", "A"]);
    expect(quartal("G7sus4")).toEqual(["F", "C", "E", "A"]);
    expect(quartal("G7b9")).toEqual(["F", "B", "D", "Ab"]);
    expect(quartal("G7#9")).toEqual(["F", "B", "E", "Bb"]);
    expect(quartal("G7#5")).toEqual(["F", "B", "Eb", "A"]);
    expect(quartal("G7b13")).toEqual(["F", "B", "Eb", "A"]);
    expect(quartal("G7alt")).toEqual(["F", "B", "Eb", "Bb"]);
    expect(quartal("G13b9")).toEqual(["F", "B", "E", "Ab"]);
    expect(quartal("G7b9sus4")).toEqual(["F", "C", "D", "Ab"]);
  });

  it("voices an 11th chord as the sus chord it is, not a power chord", () => {
    for (const style of ["rootless", "shell", "quartal"] as const) {
      const notes = pcs(voiceFor("C11", { style }));
      expect(notes).toContain("F");
      expect(notes).toContain("Bb");
      expect(notes).not.toContain("E");
    }
    expect(new Set(pcs(voiceFor("C11", { style: "rootless" })))).toEqual(
      new Set(["F", "G", "Bb", "D"]),
    );
    // A minor 11th keeps its third.
    expect(pcs(voiceFor("Cm11", { style: "rootless" }))).toContain("Eb");
  });

  it("answers a two-beat bass with a note of the chord", () => {
    const second = (symbol: string) =>
      pcs([bassLine("two-beat", symbol, symbol)[1]!.midi])[0];
    expect(second("C")).toBe("G");
    expect(second("Bm7b5")).toBe("F");
    expect(second("A7/C#")).toBe("A");
  });

  it("moves a ii–V–I by small steps (voice leading)", () => {
    const [dm, g, c] = voiceProgression(["Dm7", "G7", "Cmaj7"], {
      style: "rootless",
      range: [50, 77],
    });
    expect(motion(dm!, g!)).toBeLessThanOrEqual(4);
    expect(motion(g!, c!)).toBeLessThanOrEqual(5);
    for (const v of [dm!, g!, c!])
      expect(v.every((m) => m >= 50 && m <= 77)).toBe(true);
  });

  it("plays triads in inversions near the last chord, not all in root position", () => {
    const voicings = voiceProgression(["C", "F", "G", "C"], {
      style: "triads",
      range: [52, 79],
    });
    const bottoms = voicings.map((v) => Note.pitchClass(Note.fromMidi(v[0]!)));
    expect(bottoms).not.toEqual(["C", "F", "G", "C"]);
  });

  it("plays a flat ninth in every full voicing, and not beside its root", () => {
    for (const symbol of ["G7b9", "G13b9", "G7sus4b9", "G7b9b5"])
      for (const style of [
        "rootless",
        "quartal",
        "open",
        "triads",
        "close",
      ] as const) {
        const notes = pcs(voiceFor(symbol, { style }));
        expect(notes, `${symbol} ${style}`).toContain("Ab");
        expect(notes, `${symbol} ${style}`).not.toContain("G");
      }
  });

  it("power chords are root, fifth, octave", () => {
    const v = voiceFor("E", { style: "power", range: [40, 67] });
    expect(v[1]! - v[0]!).toBe(7);
    expect(v[2]! - v[0]!).toBe(12);
  });

  it("never voices a muddy cluster low down", () => {
    for (const symbol of [
      "Cmaj7",
      "Dm7",
      "G13",
      "F#m7b5",
      "Bbmaj7#11",
      "Ebsus4",
    ]) {
      for (const style of [
        "rootless",
        "open",
        "triads",
        "shell",
        "quartal",
      ] as const) {
        const v = voiceFor(symbol, { style, range: [48, 79] });
        expect(v.length).toBeGreaterThan(0);
        for (let i = 1; i < v.length; i++)
          if (v[i - 1]! < 52) expect(v[i]! - v[i - 1]!).toBeGreaterThan(2);
      }
    }
  });

  it("returns [] for an unknown chord instead of throwing", () => {
    expect(voiceFor("Xyz")).toEqual([]);
  });
});

describe("lab.music bass lines", () => {
  it("stays on the bass note of a slash chord", () => {
    for (const style of ["ballad", "pop", "rock"] as const)
      for (const note of bassLine(style, "C/G", "C/G"))
        expect(note.midi % 12, style).toBe(7);
  });

  it("leads into the next chord with an approach note on the last eighth", () => {
    const line = bassLine("pop", "C", "F");
    const last = line.at(-1)!;
    expect(last.beat).toBe(3.5);
    const target = Note.chroma("F");
    expect([1, 11, 7, 5]).toContain((((last.midi - target) % 12) + 12) % 12);
  });

  it("stays in the bass register", () => {
    for (const style of [
      "pop",
      "rock",
      "funk",
      "bossa",
      "motown",
      "boogie",
      "disco",
      "reggae",
      "walking",
    ] as const) {
      for (const [a, b] of [
        ["E", "A"],
        ["Bb7", "Eb"],
        ["F#m7", "B7"],
        ["G", "G"],
      ] as const) {
        for (const note of bassLine(style, a, b, { bar: 3 })) {
          expect(note.midi).toBeGreaterThanOrEqual(28);
          expect(note.midi).toBeLessThanOrEqual(60);
        }
      }
    }
  });

  it("plays a boogie line R 3 5 6 b7 6 5 3", () => {
    expect(
      bassLine("boogie", "A7", "A7").map(
        (n) => (((n.midi - 33) % 12) + 12) % 12,
      ),
    ).toEqual([0, 4, 7, 9, 10, 9, 7, 4]);
  });

  it("never plays a flat seventh against a major 7th chord", () => {
    const sevenths = (style: Parameters<typeof bassLine>[0], chord: string) =>
      [0, 1, 2, 3]
        .flatMap((bar) => bassLine(style, chord, chord, { bar }))
        .map((n) => n.midi % 12)
        .filter((pc) => pc === 10 || pc === 11);
    for (const style of ["reggae", "disco"] as const) {
      expect(new Set(sevenths(style, "Cmaj7"))).toEqual(new Set([11]));
      expect(new Set(sevenths(style, "C7"))).toEqual(new Set([10]));
    }
  });

  it("keeps funk dead notes muted and soft", () => {
    const muted = bassLine("funk", "E7", "E7").filter((n) => n.muted);
    expect(muted.length).toBeGreaterThan(0);
    expect(muted.every((n) => n.velocity <= 0.35)).toBe(true);
  });

  it("fits a short segment (two chords in a bar)", () => {
    const line = bassLine("pop", "C", "G", { beats: 2 });
    expect(line.every((n) => n.beat < 2)).toBe(true);
  });
});

describe("lab.music drums and feel", () => {
  it("plays fills and ghost notes in triplets over a triplet groove", () => {
    const third = (beat: number) =>
      Math.abs(beat * 3 - Math.round(beat * 3)) < 1e-6;
    for (const [groove, style] of [
      ["afro 6/8", "afro 6/8"],
      ["gospel", "gospel"],
      ["12/8 blues", "slow blues"],
      ["shuffle", "shuffle"],
    ] as const)
      for (let bar = 0; bar < 8; bar++)
        for (const hit of drumBar(GROOVES[groove]!, {
          beats: 4,
          bar,
          feel: FEELS[style]!,
          next: () => 0,
        }))
          expect(third(hit.beat), `${groove} ${bar} ${hit.beat}`).toBe(true);
    const toms = drumBar(GROOVES["afro 6/8"]!, {
      beats: 4,
      bar: 3,
      feel: FEELS["afro 6/8"]!,
      next: () => 0.99,
    }).filter((hit) => hit.drum.startsWith("tom") && hit.beat >= 3);
    expect(toms.map((hit) => Math.round((hit.beat - 3) * 3))).toEqual([
      0, 1, 2,
    ]);
    // A straight groove keeps its sixteenths.
    const rock = drumBar(GROOVES.rock!, {
      beats: 4,
      bar: 3,
      feel: FEELS.rock!,
      next: () => 0.99,
    }).filter((hit) => hit.drum === "snare" && hit.beat >= 3);
    expect(rock.map((hit) => hit.beat)).toEqual([3, 3.25, 3.5, 3.75]);
  });

  it("swings the off-beat eighth by up to a triplet", () => {
    expect(swingBeat(0.5, 1, 0.5)).toBeCloseTo(2 / 3);
    expect(swingBeat(1, 1, 0.5)).toBe(1);
    expect(swingBeat(0.5, 0, 0.5)).toBe(0.5);
    expect(swingBeat(1 / 3, 1, 0.5)).toBe(1 / 3);
  });

  it("fills the last bar of a four-bar phrase and keeps the others as the groove", () => {
    const feel = FEELS.rock!;
    const plain = drumBar(GROOVES.rock!, {
      beats: 4,
      bar: 0,
      feel,
      next: () => 0.99,
    });
    const fill = drumBar(GROOVES.rock!, {
      beats: 4,
      bar: 3,
      feel,
      next: () => 0.99,
    });
    expect(plain.filter((h) => h.drum === "snare").map((h) => h.beat)).toEqual([
      1, 3,
    ]);
    expect(fill.filter((h) => h.drum === "snare" && h.beat >= 3).length).toBe(
      4,
    );
    const longFill = drumBar(GROOVES.rock!, {
      beats: 4,
      bar: 7,
      feel,
      next: () => 0.99,
    });
    expect(longFill.some((h) => h.drum.startsWith("tom"))).toBe(true);
  });

  it("picks a feel from the groove when there is no style", () => {
    expect(feelFor(undefined, "swing")).toBe(FEELS["medium swing"]);
    expect(feelFor("nope", "nope")).toBe(FEELS.pop);
  });
});

describe("lab.music arrange", () => {
  it("is repeatable: the same seed gives the same performance", () => {
    const a = arrange({
      chords: ["Dm7", "G7", "Cmaj7", "Cmaj7"],
      style: "medium swing",
      seed: 1,
    });
    const b = arrange({
      chords: ["Dm7", "G7", "Cmaj7", "Cmaj7"],
      style: "medium swing",
      seed: 1,
    });
    expect(a).toEqual(b);
  });

  it("gives every role something to play, and plays only chord tones on the downbeats of the bass", () => {
    const events = arrange({ chords: ["C", "Am", "F", "G"], style: "pop" });
    for (const role of ["drums", "bass", "comp"])
      expect(events.some((e) => e.role === role)).toBe(true);
    const roots = events
      .filter((e) => e.role === "bass" && e.beat === 0)
      .map((e) => Note.pitchClass(Note.fromMidi(e.notes![0]!)));
    expect(roots).toEqual(["C", "A", "F", "G"]);
  });

  it("humanize 0 keeps everything on the grid", () => {
    const events = arrange({ chords: ["C", "G"], style: "rock", humanize: 0 });
    expect(events.every((e) => e.nudge === 0)).toBe(true);
    expect(
      events.every((e) => Math.abs(e.beat * 4 - Math.round(e.beat * 4)) < 1e-9),
    ).toBe(true);
  });

  it("never puts a drum hit on the downbeat early", () => {
    const events = arrange({
      chords: ["C", "G", "Am", "F"],
      style: "pop",
      bars: 16,
    });
    expect(
      events
        .filter((e) => e.role === "drums" && e.beat === 0)
        .every((e) => e.nudge >= 0),
    ).toBe(true);
  });

  it("keeps humanised timing within a few milliseconds of the beat", () => {
    const events = arrange({
      chords: ["C", "G", "Am", "F"],
      style: "pop",
      bars: 16,
    });
    expect(
      Math.max(...events.map((e) => Math.abs(e.nudge))),
    ).toBeLessThanOrEqual(0.035);
  });

  it("anticipates the next chord on the last off-beat, and then skips the downbeat stab", () => {
    // Find a bar whose comping pushed the next chord.
    const events = arrange({
      chords: ["Dm7", "G7"],
      style: "medium swing",
      bars: 24,
      seed: 7,
    });
    const pushed = events.filter((e) => e.role === "comp" && e.beat >= 3.5);
    for (const push of pushed) {
      const nextBarChord = push.bar % 2 === 0 ? "G7" : "Dm7";
      expect(push.chord).toBe(nextBarChord);
      expect(
        events.some(
          (e) => e.role === "comp" && e.bar === push.bar + 1 && e.beat === 0,
        ),
      ).toBe(false);
    }
  });

  it("follows a 3/4 bar", () => {
    const events = arrange({ chords: ["C", "G7"], style: "waltz" });
    expect(events.every((e) => e.beat < 3 + 0.34)).toBe(true);
  });

  it("uses the arrangement's comping from COMPING when it doesn't vary", () => {
    const result = arrangeBar({
      bar: 0,
      beats: 4,
      segments: [{ symbol: "C", beat: 0, beats: 4 }],
      next: "C",
      feel: { ...FEELS.pop!, varyComping: false },
      groove: null,
      comping: COMPING.pulse!,
      bass: false,
      humanize: 0,
    });
    expect(result.events.map((e) => e.beat)).toEqual([0, 1, 2, 3]);
  });

  it("changes chord where the chart does, and rests through N.C.", () => {
    const comp = (second: string) =>
      arrangeBar({
        bar: 0,
        beats: 4,
        segments: [
          { symbol: "C", beat: 0, beats: 2 },
          { symbol: second, beat: 2, beats: 2 },
        ],
        next: "C",
        feel: { ...FEELS.pop!, varyComping: false },
        groove: null,
        comping: COMPING.sustain!,
        bass: "roots",
        humanize: 0,
      }).events;
    const chords = comp("G").filter((e) => e.role === "comp");
    expect(chords.map((e) => [e.chord, e.beat])).toEqual([
      ["C", 0],
      ["G", 2],
    ]);
    // The held C stops where G arrives.
    expect(chords[0]!.duration).toBeLessThanOrEqual(2);
    const rest = comp("");
    expect(rest.length).toBeGreaterThan(0);
    for (const event of rest)
      expect(event.beat + event.duration).toBeLessThanOrEqual(2);
  });
});

describe("lab.music toTracks", () => {
  it("exports an arrangement as a three-track MIDI file", () => {
    const events = arrange({ chords: ["Am7", "D7"], style: "bossa", bars: 4 });
    const tracks = toTracks(events, { bpm: 120 });
    expect(tracks.map((t) => t.name)).toEqual(["Drums", "Bass", "Chords"]);
    expect(tracks.every((t) => t.notes.length > 0)).toBe(true);
    const bytes = toMidi({ bpm: 120, tracks });
    expect(String.fromCharCode(...bytes.slice(0, 4))).toBe("MThd");
  });
});

describe("phrase", () => {
  it("keeps the place of a chord it can't read, going on over the one before", () => {
    const phrase = music.phrase({ chords: ["Dm7", "%", "G7", "C"], seed: 3 });
    expect(phrase).toEqual(
      music.phrase({ chords: ["Dm7", "Dm7", "G7", "C"], seed: 3 }),
    );
    expect(music.phrase({ chords: ["%"], seed: 3 }).bars).toBe(0);
  });
  const chords = ["Dm7", "G7", "Cmaj7", "Cmaj7"];
  it("is repeatable for a seed and fills every bar", () => {
    const a = music.phrase({ chords, seed: 3 });
    expect(music.phrase({ chords, seed: 3 })).toEqual(a);
    expect(a.bars).toBe(4);
    for (let bar = 0; bar < 4; bar += 1) {
      const inBar = a.notes.filter(
        (n) => n.beat >= bar * 4 && n.beat < bar * 4 + 4,
      );
      expect(inBar.length).toBeGreaterThan(0);
      expect(inBar.reduce((t, n) => t + n.duration, 0)).toBeCloseTo(4);
    }
  });
  it("puts chord tones on downbeats, stays in range and ends on the root", () => {
    for (let seed = 0; seed < 20; seed += 1) {
      const p = music.phrase({
        chords,
        seed,
        range: [60, 76],
        density: seed % 2 ? "busy" : "sparse",
      });
      for (const n of p.notes) {
        expect(n.midi).toBeGreaterThanOrEqual(60);
        expect(n.midi).toBeLessThanOrEqual(76);
        if (n.beat % 4 === 0) expect(n.chordTone).toBe(true);
      }
      expect(p.notes[p.notes.length - 1]!.midi % 12).toBe(0);
    }
  });
  it("answers the motif with the same rhythm", () => {
    const p = music.phrase({ chords, seed: 9 });
    const rhythm = (from: number, to: number) =>
      p.notes
        .filter((n) => n.beat >= from && n.beat < to)
        .map((n) => [n.beat - from, n.duration]);
    expect(rhythm(8, 16)).toEqual(rhythm(0, 8));
  });
  it("takes its passing notes from the first chord's own scale", () => {
    const heard = (chord: string, scale?: string) => {
      const classes = new Set<string>();
      for (let seed = 0; seed < 60; seed++)
        for (const note of music.phrase({
          chords: [chord, chord],
          density: "busy",
          seed,
          ...(scale ? { scale } : {}),
        }).notes)
          classes.add(Note.pitchClass(note.note));
      return classes;
    };
    // Dominants have their b7, not the major seventh.
    for (const chord of ["C9", "C13", "C7b9", "C7sus4"]) {
      expect(heard(chord), chord).toContain("Bb");
      expect(heard(chord), chord).not.toContain("B");
    }
    expect(heard("C7b9")).not.toContain("D");
    // Half-diminished: B Locrian, F and not F#.
    expect(heard("Bm7b5")).toContain("F");
    expect(heard("Bm7b5")).not.toContain("Gb");
    // Plain chords as before.
    expect(heard("Dm7")).toEqual(heard("Dm7", "D dorian"));
    expect(heard("G7")).toEqual(heard("G7", "G mixolydian"));
    expect(heard("Cmaj7")).toEqual(heard("Cmaj7", "C major"));
  });
  it("works in 3/4 and returns nothing for unknown chords", () => {
    const p = music.phrase({ chords: ["C", "G7"], beatsPerBar: 3, seed: 1 });
    expect(
      p.notes.every(
        (n) =>
          Math.floor(n.beat / 3) ===
          Math.floor((n.beat + n.duration - 1e-6) / 3),
      ),
    ).toBe(true);
    expect(music.phrase({ chords: ["nope"] }).notes).toEqual([]);
  });
});

describe("lab.music: round 1 comping (sound review, December 2026)", () => {
  /** The comping events of `bars` bars of one chord progression, in a style, with the players live. */
  function comp(
    style: string,
    chords: string[],
    options: { guitar?: boolean; bars?: number } = {},
  ) {
    let state = initialArrangeState();
    const bars: ArrangedEvent[][] = [];
    for (let bar = 0; bar < (options.bars ?? 8); bar++) {
      const symbol = chords[bar % chords.length]!;
      const result = arrangeBar(
        {
          bar,
          beats: 4,
          segments: [{ symbol, beat: 0, beats: 4 }],
          next: chords[(bar + 1) % chords.length]!,
          feel: FEELS[style]!,
          groove: null,
          comping: COMPING[STYLES[style]!.comping]!,
          compingName: STYLES[style]!.comping,
          compGuitar: options.guitar ?? false,
          bass: false,
          seed: "test",
        },
        state,
      );
      state = result.state;
      bars.push(result.events.filter((e) => e.role === "comp"));
    }
    return bars;
  }
  const rhythm = (events: ArrangedEvent[]) =>
    events.map((e) => e.beat.toFixed(2)).join(" ");

  it("plays the quiet styles louder by their level, never past full velocity", () => {
    const quiet = comp("ballad", ["C", "F"], { bars: 4 }).flat();
    const plain = (() => {
      const level = FEELS.ballad!.level;
      FEELS.ballad!.level = undefined;
      try {
        return comp("ballad", ["C", "F"], { bars: 4 }).flat();
      } finally {
        FEELS.ballad!.level = level;
      }
    })();
    expect(quiet.length).toBe(plain.length);
    quiet.forEach((event, i) => {
      expect(event.velocity).toBeLessThanOrEqual(1);
      expect(event.velocity).toBeCloseTo(
        Math.min(1, plain[i]!.velocity * FEELS.ballad!.level!),
      );
    });
    expect(FEELS.gospel!.level).toBeGreaterThan(1);
  });

  it("varies the slow blues, shuffle, gospel, disco and fusion comping from bar to bar", () => {
    for (const style of [
      "slow blues",
      "shuffle",
      "gospel",
      "disco",
      "fusion",
    ]) {
      const rhythms = new Set(comp(style, ["C7", "F7"]).map(rhythm));
      expect(rhythms.size, style).toBeGreaterThan(2);
    }
  });

  it("keeps the shuffle's chords short", () => {
    for (const bar of comp("shuffle", ["C7"]))
      for (const event of bar) expect(event.duration).toBeLessThanOrEqual(1.3);
  });

  it("plays a blues guitarist's boogie on a guitar in the shuffle and blues", () => {
    for (const style of ["shuffle", "blues"]) {
      const bars = comp(style, ["A7", "D7"], { guitar: true });
      for (const [i, bar] of bars.entries()) {
        expect(bar).toHaveLength(8);
        const root = i % 2 ? 2 : 9;
        for (const event of bar) {
          expect(event.notes).toHaveLength(2);
          expect(event.notes![0]! % 12).toBe(root);
          expect(event.notes![0]!).toBeGreaterThanOrEqual(40);
          expect(event.notes![0]!).toBeLessThanOrEqual(51);
          expect([7, 9, 10]).toContain(event.notes![1]! - event.notes![0]!);
        }
      }
    }
  });

  it("slides into a gospel chord change from a half step above", () => {
    const bars = comp("gospel", ["C", "F"], { bars: 16 });
    const approaches = bars
      .flatMap((bar) => bar)
      .filter((e) => e.beat > 3.2 && e.beat < 3.5);
    expect(approaches.length).toBeGreaterThan(0);
    // G-flat into F, D-flat into C: each has a note in neither C major nor F major.
    const inKey = [0, 2, 4, 5, 7, 9, 11];
    for (const event of approaches)
      expect(event.notes!.some((m) => !inKey.includes(m % 12))).toBe(true);
  });

  it("loops the same hip-hop keys bar after bar", () => {
    const rhythms = new Set(comp("hip-hop", ["Cm9"]).map(rhythm));
    expect(rhythms.size).toBe(1);
  });
});
