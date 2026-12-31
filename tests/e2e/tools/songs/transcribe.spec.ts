import { fileURLToPath } from "node:url";
import { expect, test } from "@playwright/test";

// Basic Pitch in the app: the model and TensorFlow.js load on demand and hear several notes at once.
// A synthesized C major chord, then a melody, transcribed in the page.

test("Basic Pitch hears a chord and a melody", async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto("/");
  const result = await page.evaluate(async () => {
    type Notes = { notes: { midi: number; time: number }[] };
    const path = "/src/sandbox/transcription/transcribe.ts"; // served by the app's dev server
    const { transcribeSamples } = (await import(/* @vite-ignore */ path)) as {
      transcribeSamples(
        samples: Float32Array,
        options?: { offset?: number },
      ): Promise<Notes>;
    };
    const rate = 22_050;
    const tone = (
      out: Float32Array,
      midi: number,
      from: number,
      to: number,
    ) => {
      const hz = 440 * 2 ** ((midi - 69) / 12);
      for (
        let i = Math.floor(from * rate);
        i < Math.min(out.length, to * rate);
        i++
      ) {
        const t = i / rate - from;
        const env = Math.min(1, t * 50) * Math.exp(-t * 1.5);
        // A few harmonics, like a plucked or struck string.
        out[i]! +=
          0.15 *
          env *
          (Math.sin(2 * Math.PI * hz * t) +
            0.5 * Math.sin(4 * Math.PI * hz * t) +
            0.25 * Math.sin(6 * Math.PI * hz * t));
      }
    };
    const chord = new Float32Array(rate * 2);
    for (const midi of [60, 64, 67]) tone(chord, midi, 0.2, 1.8);
    const melody = new Float32Array(rate * 3);
    [62, 65, 69, 72].forEach((midi, i) =>
      tone(melody, midi, 0.2 + i * 0.6, 0.7 + i * 0.6),
    );
    const a = await transcribeSamples(chord);
    const b = await transcribeSamples(melody, { offset: 10 });
    return {
      chord: a.notes.map((n) => n.midi),
      melody: b.notes.map((n) => [n.midi, Math.round(n.time * 10) / 10]),
    };
  });
  expect([...new Set(result.chord)].sort()).toEqual(
    expect.arrayContaining([60, 64, 67]),
  );
  expect(result.melody.map(([midi]) => midi)).toEqual(
    expect.arrayContaining([62, 65, 69, 72]),
  );
  // The offset moves every time.
  expect(result.melody[0]![1]).toBeGreaterThanOrEqual(10);
  console.log(JSON.stringify(result));
});

// Song Chord Map's chart (lab.theory.chordTimeline) from synthesized strums heard by Basic Pitch:
// sevenths, sus, slash chords and a change every 0.6 s.
test("chordTimeline names sevenths, sus and slash chords in what Basic Pitch hears", async ({
  page,
}) => {
  test.setTimeout(240_000);
  await page.goto("/");
  const timelinePath = `/@fs${fileURLToPath(new URL("../../../../packages/sdk/src/recordings/chord-timeline.ts", import.meta.url))}`;
  const out = await page.evaluate(async (timelinePath) => {
    const transcribePath = "/src/sandbox/transcription/transcribe.ts";
    const { transcribeSamples } = (await import(
      /* @vite-ignore */ transcribePath
    )) as any; // served by the app's dev server
    const { chordTimeline } = (await import(
      /* @vite-ignore */ timelinePath
    )) as any;
    const rate = 22_050;
    const render = (chords: number[][], seconds: number) => {
      const out = new Float32Array(
        Math.ceil(rate * (chords.length * seconds + 0.5)),
      );
      chords.forEach((chord, c) =>
        chord.forEach((midi, s) => {
          const hz = 440 * 2 ** ((midi - 69) / 12);
          const from = c * seconds + 0.1 + s * 0.03;
          for (
            let i = Math.floor(from * rate);
            i < Math.min(out.length, (c * seconds + seconds - 0.05) * rate);
            i++
          ) {
            const t = i / rate - from;
            const env = Math.min(1, t * 80) * Math.exp(-t * 1.2);
            out[i]! +=
              0.1 *
              env *
              (Math.sin(2 * Math.PI * hz * t) +
                0.4 * Math.sin(4 * Math.PI * hz * t) +
                0.2 * Math.sin(6 * Math.PI * hz * t));
          }
        }),
      );
      return out;
    };
    const cases: Record<string, [number[][], number]> = {
      "ii-V-I (Dm7 G7 Cmaj7)": [
        [
          [50, 57, 60, 65],
          [43, 59, 62, 65],
          [48, 52, 55, 59],
        ],
        2,
      ],
      "Dsus4 D": [
        [
          [50, 57, 62, 67],
          [50, 57, 62, 66],
        ],
        2,
      ],
      "C C/B Am": [
        [
          [48, 52, 55, 60],
          [47, 52, 55, 60],
          [45, 52, 57, 60],
        ],
        2,
      ],
      "C/E G": [
        [
          [52, 55, 60, 64],
          [43, 50, 55, 59],
        ],
        2,
      ],
      "fast C F G C": [
        [
          [48, 52, 55, 60],
          [41, 53, 57, 60],
          [43, 55, 59, 62],
          [48, 52, 55, 60],
        ],
        0.6,
      ],
      "Am7 D7 Gmaj7 Em": [
        [
          [45, 52, 55, 60],
          [50, 57, 60, 66],
          [43, 54, 59, 62],
          [40, 47, 52, 55, 59],
        ],
        2,
      ],
    };
    const result: Record<string, string> = {};
    for (const [name, [chords, seconds]] of Object.entries(cases)) {
      const { notes } = await transcribeSamples(render(chords, seconds));
      result[name] = chordTimeline(notes)
        .map((c: any) => `${c.text}@${c.time}`)
        .join(" ");
    }
    return result;
  }, timelinePath);
  expect(out).toEqual({
    "ii-V-I (Dm7 G7 Cmaj7)": "Dm7@0.1 G7@2.1 Cmaj7@4.1",
    "Dsus4 D": "Dsus4@0.1 D@2.1",
    "C C/B Am": "C@0.1 C/B@2.1 Am@4.1",
    "C/E G": "C/E@0.1 G@2.1",
    "fast C F G C": "C@0.1 F@0.7 G@1.3 C@1.9",
    "Am7 D7 Gmaj7 Em": "Am7@0.1 D7@2.1 Gmaj7@4.1 Em@6.1",
  });
});
