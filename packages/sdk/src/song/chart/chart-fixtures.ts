/**
 * Songs to test and look at the printed chart with (chart.test.ts, scripts/sounds/scores/chart-render.ts): three
 * public-domain tunes entered by hand from the traditional melodies, a made-up 32-bar AABA tune with
 * the awkward things in it, and long charts. Ticks: 12 a quarter.
 */
import type { ChordKey } from "../../recordings/chord-beats";
import type { ScoreNote, SongScore } from "../types";

const key = (
  tonic: number,
  mode: "major" | "minor",
  name: string,
): ChordKey => ({
  tonic,
  mode,
  name,
  confidence: 1,
});

/** Notes from [start, length, midi] triples, bar by bar: each bar's starts are from its own bar line. */
function notes(
  bars: [number, number, number][][],
  barLength: number,
  first = 0,
): ScoreNote[] {
  const out: ScoreNote[] = [];
  bars.forEach((bar, i) => {
    for (const [start, length, midi] of bar)
      if (midi > 0)
        out.push({ start: (first + i) * barLength + start, length, midi });
  });
  return out;
}

const chords = (bars: string[], barLength: number, beatsPerBar = 4) =>
  bars.flatMap((bar, i) =>
    bar
      .split(/\s+/)
      .filter(Boolean)
      .map((text, k, all) => ({
        start:
          i * barLength +
          (all.length === 2
            ? k * (barLength / 2)
            : (k * barLength) / Math.max(all.length, 1)),
        text,
      }))
      .filter((c) => c.text !== "." && beatsPerBar > 0),
  );

// When the Saints Go Marching In: C major, a pickup of three beats.
export function saints(): SongScore {
  const B = 48;
  const C4 = 60,
    D4 = 62,
    E4 = 64,
    F4 = 65,
    G4 = 67;
  const pickup = [
    { start: -36, length: 12, midi: C4 },
    { start: -24, length: 12, midi: E4 },
    { start: -12, length: 12, midi: F4 },
  ];
  const body = notes(
    [
      [[0, 48, G4]],
      [
        [12, 12, C4],
        [24, 12, E4],
        [36, 12, F4],
      ],
      [[0, 48, G4]],
      [
        [12, 12, C4],
        [24, 12, E4],
        [36, 12, F4],
      ],
      [
        [0, 24, G4],
        [24, 24, E4],
      ],
      [
        [0, 24, C4],
        [24, 24, E4],
      ],
      [[0, 48, D4]],
      [
        [12, 12, E4],
        [24, 12, E4],
        [36, 12, D4],
      ],
      [
        [0, 36, C4],
        [36, 12, C4],
      ],
      [
        [0, 24, E4],
        [24, 24, G4],
      ],
      [
        [0, 12, G4],
        [12, 36, F4],
      ],
      [
        [12, 12, E4],
        [24, 12, F4],
        [36, 12, G4],
      ],
      [
        [0, 24, E4],
        [24, 24, C4],
      ],
      [
        [0, 24, D4],
        [24, 24, D4],
      ],
      [[0, 48, C4]],
      [],
    ],
    B,
  );
  return {
    title: "When the Saints Go Marching In",
    key: key(0, "major", "C major"),
    tempo: 120,
    meter: { beats: 4, beatType: 4 },
    pickup: 36,
    bars: 16,
    parts: [{ name: "Melody", clef: "treble", notes: [...pickup, ...body] }],
    chords: chords(
      [
        "C",
        ".",
        ".",
        ".",
        ".",
        ".",
        "G7",
        ".",
        "C",
        "C7",
        "F",
        "F",
        "C",
        "G7",
        "C",
        ".",
      ],
      B,
    ).filter((c) => c.text !== "."),
    sections: [
      { bar: 0, label: "Verse" },
      { bar: 8, label: "Chorus" },
    ],
    swing: true,
  };
}

// Greensleeves: A minor in 6/8, a pickup of one eighth, the first strain played twice with two endings.
export function greensleeves(): SongScore {
  const B = 36;
  const E4 = 64,
    Fs4 = 66,
    Gs4 = 68,
    G4 = 67,
    A4 = 69,
    B4 = 71,
    C5 = 72,
    D5 = 74,
    E5 = 76,
    F5 = 77,
    Fs5 = 78,
    G5 = 79;
  const b1: [number, number, number][] = [
    [0, 12, C5],
    [12, 6, D5],
    [18, 9, E5],
    [27, 3, F5],
    [30, 6, E5],
  ];
  const b2: [number, number, number][] = [
    [0, 12, D5],
    [12, 6, B4],
    [18, 9, G4],
    [27, 3, A4],
    [30, 6, B4],
  ];
  const b3: [number, number, number][] = [
    [0, 12, C5],
    [12, 6, A4],
    [18, 9, A4],
    [27, 3, Gs4],
    [30, 6, A4],
  ];
  const b4: [number, number, number][] = [
    [0, 12, B4],
    [12, 6, Gs4],
    [18, 12, E4],
    [30, 6, A4],
  ];
  const b7: [number, number, number][] = [
    [0, 9, C5],
    [9, 3, B4],
    [12, 6, A4],
    [18, 9, Gs4],
    [27, 3, Fs4],
    [30, 6, Gs4],
  ];
  const b16: [number, number, number][] = [
    [0, 18, G5],
    [18, 9, G5],
    [27, 3, Fs5],
    [30, 6, E5],
  ];
  const b19: [number, number, number][] = [
    [0, 12, B4],
    [12, 6, Gs4],
    [18, 18, E4],
  ];
  const strain = (last: [number, number, number][]) => [
    b1,
    b2,
    b3,
    b4,
    b1,
    b2,
    b7,
    last,
  ];
  const melody = notes(
    [
      ...strain([
        [0, 18, A4],
        [30, 6, A4],
      ]),
      ...strain([[0, 18, A4]]),
      b16,
      b2,
      b3,
      b19,
      b16,
      b2,
      b7,
      [[0, 36, A4]],
    ],
    B,
  );
  const ch = (bars: string[]) =>
    bars.flatMap((bar, i) =>
      bar.split(" ").map((text, k) => ({ start: i * B + k * 18, text })),
    );
  const A = ["Am", "G", "Am", "E", "Am", "G", "Am E", "Am"];
  return {
    title: "Greensleeves",
    key: key(9, "minor", "A minor"),
    tempo: 100,
    meter: { beats: 6, beatType: 8 },
    pickup: 6,
    bars: 24,
    parts: [
      {
        name: "Melody",
        clef: "treble",
        notes: [{ start: -6, length: 6, midi: A4 }, ...melody],
      },
    ],
    chords: ch([...A, ...A, "C", "G", "Am", "E", "C", "G", "Am E", "Am"]),
    sections: [
      { bar: 0, label: "A" },
      { bar: 8, label: "A" },
      { bar: 16, label: "B" },
    ],
  };
}

// Amazing Grace: G major in 3/4, a pickup of one beat, a tie over the last bar line.
export function amazingGrace(): SongScore {
  const B = 36;
  const D4 = 62,
    E4 = 64,
    G4 = 67,
    A4 = 69,
    B4 = 71,
    D5 = 74;
  const melody = notes(
    [
      [
        [0, 24, G4],
        [24, 6, B4],
        [30, 6, G4],
      ],
      [
        [0, 24, B4],
        [24, 12, A4],
      ],
      [
        [0, 24, G4],
        [24, 12, E4],
      ],
      [
        [0, 24, D4],
        [24, 12, D4],
      ],
      [
        [0, 24, G4],
        [24, 6, B4],
        [30, 6, G4],
      ],
      [
        [0, 24, B4],
        [24, 12, A4],
      ],
      [[0, 36, D5]],
      [
        [0, 24, D5],
        [24, 12, B4],
      ],
      [
        [0, 24, D5],
        [24, 6, B4],
        [30, 6, G4],
      ],
      [
        [0, 24, B4],
        [24, 12, A4],
      ],
      [
        [0, 24, G4],
        [24, 12, E4],
      ],
      [
        [0, 24, D4],
        [24, 12, D4],
      ],
      [
        [0, 24, G4],
        [24, 6, B4],
        [30, 6, G4],
      ],
      [
        [0, 24, B4],
        [24, 12, A4],
      ],
      [[0, 60, G4]],
      [],
    ],
    B,
  );
  return {
    title: "Amazing Grace",
    key: key(7, "major", "G major"),
    tempo: 76,
    meter: { beats: 3, beatType: 4 },
    pickup: 12,
    bars: 16,
    parts: [
      {
        name: "Melody",
        clef: "treble",
        notes: [{ start: -12, length: 12, midi: D4 }, ...melody],
      },
    ],
    chords: chords(
      [
        "G",
        "G7",
        "C",
        "G",
        "G",
        "Em",
        "D",
        "D7",
        "G",
        "G7",
        "C",
        "G",
        "Em",
        "D7",
        "G",
        ".",
      ],
      B,
    ).filter((c) => c.text !== "."),
    sections: [{ bar: 0, label: "Verse" }],
  };
}

/**
 * A made-up 32-bar AABA tune in D♭ major: ii–V–I chords, triplets (in a beat and across two),
 * syncopation, sixteenths, ties over bar lines, chromatic notes, ledger lines, and a bridge with altered
 * and slash chords. The second A differs only in its last bar, so it folds into two endings.
 * `shift` moves it by semitones (−2 gives C♭ major with seven flats, with keyFifths −7).
 */
export function synthetic(shift = 0): SongScore {
  const B = 48;
  const t = (m: number) => m + shift;
  type N = [number, number, number];
  const a: N[][] = [
    [
      [0, 12, 68],
      [12, 6, 65],
      [18, 6, 68],
      [24, 6, 70],
      [30, 12, 72],
      [42, 12, 73],
    ],
    [
      [6, 6, 72],
      [12, 4, 70],
      [16, 4, 69],
      [20, 4, 70],
      [24, 24, 65],
    ],
    [
      [0, 3, 63],
      [3, 3, 65],
      [6, 6, 66],
      [12, 12, 68],
      [24, 8, 70],
      [32, 8, 72],
      [40, 8, 73],
    ],
    [
      [0, 36, 72],
      [36, 6, 71],
      [42, 6, 70],
    ],
    [
      [6, 6, 68],
      [12, 6, 66],
      [18, 6, 65],
      [24, 6, 63],
      [30, 6, 61],
      [36, 12, 57],
    ],
    [
      [0, 18, 63],
      [18, 6, 64],
      [24, 24, 65],
    ],
    [
      [0, 4, 68],
      [4, 4, 67],
      [8, 4, 68],
      [12, 12, 75],
      [24, 12, 74],
      [36, 12, 73],
    ],
  ];
  const end1: N[] = [
    [0, 24, 72],
    [36, 12, 68],
  ];
  const end2: N[] = [[0, 48, 73]];
  const bridge: N[][] = [
    [
      [0, 12, 66],
      [12, 12, 70],
      [24, 12, 73],
      [36, 12, 77],
    ],
    [
      [0, 6, 80],
      [6, 6, 79],
      [12, 6, 77],
      [18, 6, 75],
      [24, 18, 74],
      [42, 6, 72],
    ],
    [
      [0, 9, 72],
      [9, 3, 70],
      [12, 9, 68],
      [21, 3, 67],
      [24, 24, 68],
    ],
    [[0, 48, 70]],
    [
      [0, 12, 70],
      [12, 6, 67],
      [18, 18, 66],
      [36, 12, 0],
    ],
    [
      [0, 6, 68],
      [6, 6, 70],
      [12, 6, 71],
      [18, 6, 73],
      [24, 12, 74],
      [36, 12, 75],
    ],
    [
      [0, 36, 76],
      [36, 4, 75],
      [40, 4, 74],
      [44, 4, 73],
    ],
    [
      [0, 24, 72],
      [24, 12, 0],
      [36, 12, 68],
    ],
  ];
  const bars = [...a, end1, ...a, end2, ...bridge, ...a, end2];
  const melody = notes(
    bars.map((bar) => bar.map(([s, l, m]) => [s, l, m ? t(m) : 0] as N)),
    B,
  );
  const names = [
    "Eb",
    "E",
    "F",
    "Gb",
    "G",
    "Ab",
    "A",
    "Bb",
    "B",
    "C",
    "Db",
    "D",
  ];
  const tr = (sym: string) =>
    shift
      ? sym.replace(/([A-G][b#]?)/g, (r) => {
          const pc =
            { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }[r[0] as "C"] +
            (r[1] === "b" ? -1 : r[1] === "#" ? 1 : 0);
          const n = (((pc + shift) % 12) + 12) % 12;
          const flatNames = [
            "C",
            "Db",
            "D",
            "Eb",
            "Fb",
            "F",
            "Gb",
            "G",
            "Ab",
            "A",
            "Bb",
            "Cb",
          ];
          return shift < 0 ? flatNames[n]! : names[(n + 9) % 12]!;
        })
      : sym;
  const A = [
    "Ebm7 Ab7",
    "Dbmaj7",
    "Ebm7 Ab7",
    "Dbmaj7 Bb7b9",
    "Ebm7",
    "Ab7",
    "Fm7 Bb7",
    "Ebm7 Ab7",
  ];
  const A2 = [...A.slice(0, 7), "Db6/9"];
  const Bc = [
    "Gbmaj7",
    "Gm7b5 C7",
    "Fm7 E7alt",
    "Bbm(maj7) Bbm7",
    "Ebm7",
    "Ab7sus4 Ab7(b9#11)",
    "Bdim7 Ab/C",
    "Ebm7 Ab7",
  ];
  return {
    title: "Blue Lantern",
    key: shift
      ? key((((1 + shift) % 12) + 12) % 12, "major", "")
      : key(1, "major", "Db major"),
    tempo: 168,
    meter: { beats: 4, beatType: 4 },
    pickup: 0,
    bars: 32,
    parts: [{ name: "Melody", clef: "treble", notes: melody }],
    chords: chords([...A, ...A2, ...Bc, ...A2].map(tr), B),
    sections: [
      { bar: 0, label: "A" },
      { bar: 8, label: "A" },
      { bar: 16, label: "B" },
      { bar: 24, label: "A" },
    ],
    swing: true,
  };
}

/** A long chart: `bars` bars of blues and rhythm changes in B♭, with eighth-note lines for the lead view. */
export function longTune(barsCount = 100): SongScore {
  const B = 48;
  const blues = [
    "Bb7",
    "Eb7",
    "Bb7",
    "Fm7 Bb7",
    "Eb7",
    "Edim7",
    "Bb7 G7",
    "Cm7 F7",
    "Dm7 G7",
    "Cm7 F7",
    "Bb7 G7",
    "Cm7 F7",
  ];
  const bars: string[] = [];
  const sections: { bar: number; label: string }[] = [];
  let chorus = 0;
  while (bars.length < barsCount) {
    sections.push({ bar: bars.length, label: `Chorus ${++chorus}` });
    bars.push(...blues);
  }
  bars.length = barsCount;
  const scale = [58, 60, 62, 63, 65, 67, 68, 70, 72, 74, 75, 77];
  const melody: ScoreNote[] = [];
  for (let b = 0; b < barsCount; b++) {
    const pattern = b % 4;
    for (let k = 0; k < 8; k++) {
      if (pattern === 3 && k >= 4) {
        if (k === 4)
          melody.push({
            start: b * B + 24,
            length: 24,
            midi: scale[(b * 3) % 12]!,
          });
        continue;
      }
      if (pattern === 1 && k % 3 === 2) continue;
      melody.push({
        start: b * B + k * 6,
        length: 6,
        midi:
          scale[(b * 5 + k * (pattern + 1)) % 12]! +
          (k === 5 && pattern === 2 ? 1 : 0),
      });
    }
  }
  return {
    title: "Long Road Blues",
    key: key(10, "major", "Bb major"),
    tempo: 140,
    meter: { beats: 4, beatType: 4 },
    pickup: 0,
    bars: barsCount,
    parts: [{ name: "Melody", clef: "treble", notes: melody }],
    chords: chords(bars, B),
    sections,
    swing: true,
  };
}
