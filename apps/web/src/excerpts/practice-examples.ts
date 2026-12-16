import type { Excerpt } from "@practice-lab/protocol";

// Short, original 4/4 phrases. They travel through the same player and scoring
// path as imported music, without adding records to the musician's library.
type Note = [midi: number, beats: number];
type Bar = Note[];

function phrase(
  title: string,
  part: string,
  tempo: number,
  bars: Bar[],
  tuning?: number[],
): Excerpt {
  return {
    title,
    part,
    tempo,
    tempoMarks: [],
    clef: part === "Bass" ? "bass" : "treble",
    measures: bars.map((_, i) => ({
      start: i * 4,
      length: 4,
      number: String(i + 1),
      meter: { beats: 4, unit: 4 },
      key: tuning ? "Em" : "C",
    })),
    notes: bars.flatMap((bar, measure) => {
      let start = measure * 4;
      return bar.map(([pitch, length]) => {
        const note = { measure, start, length, pitches: [pitch] };
        start += length;
        // Both starter riffs stay on the lowest string.
        return tuning
          ? {
              ...note,
              frets: [{ string: tuning.length, fret: pitch - tuning[0]! }],
            }
          : note;
      });
    }),
    ...(tuning ? { tuning } : {}),
  };
}

const rhythm = (beats: number[]) => beats.map((length): Note => [60, length]);

export const practiceExamples = new Map<string, Record<string, Excerpt>>([
  [
    "template:tab-riff-trainer",
    {
      "sample-low-e": phrase(
        "Low E",
        "Guitar",
        68,
        [
          [
            [40, 1],
            [43, 1],
            [45, 1],
            [43, 1],
          ],
          [
            [40, 1],
            [40, 0.5],
            [43, 0.5],
            [40, 2],
          ],
        ],
        [40, 45, 50, 55, 59, 64],
      ),
      "sample-bass": phrase(
        "Bass walk",
        "Bass",
        70,
        [
          [
            [28, 1],
            [30, 1],
            [31, 1],
            [33, 1],
          ],
          [
            [35, 1],
            [33, 0.5],
            [31, 0.5],
            [30, 1],
            [28, 1],
          ],
        ],
        [28, 33, 38, 43],
      ),
    },
  ],
  [
    "template:sight-reading-listen",
    {
      "sample-c": phrase("C steps", "Melody", 64, [
        [
          [60, 1],
          [62, 1],
          [64, 1],
          [67, 1],
        ],
        [
          [65, 1],
          [64, 1],
          [62, 2],
        ],
        [
          [64, 1],
          [67, 1],
          [65, 1],
          [62, 1],
        ],
        [[60, 4]],
      ]),
      "sample-skips": phrase("Thirds", "Melody", 70, [
        [
          [60, 1],
          [64, 1],
          [62, 1],
          [65, 1],
        ],
        [
          [64, 1],
          [67, 1],
          [64, 2],
        ],
        [
          [65, 1],
          [62, 1],
          [64, 1],
          [60, 1],
        ],
        [
          [62, 2],
          [60, 2],
        ],
      ]),
    },
  ],
  [
    "template:rhythm-reading",
    {
      "sample-pairs": phrase("Eighths", "Rhythm", 64, [
        rhythm([1, 1, 1, 1]),
        rhythm([1, 0.5, 0.5, 1, 1]),
        rhythm([1, 0.5, 0.5, 1, 0.5, 0.5]),
        rhythm([1, 1, 2]),
      ]),
      "sample-offbeat": phrase("Offbeats", "Rhythm", 70, [
        rhythm([1, 0.5, 1, 0.5, 1]),
        rhythm([1, 0.5, 1, 0.5, 1]),
        rhythm([0.5, 1, 0.5, 0.5, 1, 0.5]),
        rhythm([0.5, 1, 0.5, 2]),
      ]),
    },
  ],
]);
