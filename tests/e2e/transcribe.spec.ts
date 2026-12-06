import { expect, test } from "@playwright/test";

// Basic Pitch in the app: the model and TensorFlow.js load on demand and hear several notes at once.
// A synthesized C major chord, then a melody, transcribed in the page.

test("Basic Pitch hears a chord and a melody", async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto("/");
  const result = await page.evaluate(async () => {
    type Notes = { notes: { midi: number; time: number }[] };
    const path = "/src/sandbox/transcribe.ts"; // served by the app's dev server
    const { transcribeSamples } = (await import(/* @vite-ignore */ path)) as { transcribeSamples(samples: Float32Array, options?: { offset?: number }): Promise<Notes> };
    const rate = 22_050;
    const tone = (out: Float32Array, midi: number, from: number, to: number) => {
      const hz = 440 * 2 ** ((midi - 69) / 12);
      for (let i = Math.floor(from * rate); i < Math.min(out.length, to * rate); i++) {
        const t = i / rate - from;
        const env = Math.min(1, t * 50) * Math.exp(-t * 1.5);
        // A few harmonics, like a plucked or struck string.
        out[i]! += 0.15 * env * (Math.sin(2 * Math.PI * hz * t) + 0.5 * Math.sin(4 * Math.PI * hz * t) + 0.25 * Math.sin(6 * Math.PI * hz * t));
      }
    };
    const chord = new Float32Array(rate * 2);
    for (const midi of [60, 64, 67]) tone(chord, midi, 0.2, 1.8);
    const melody = new Float32Array(rate * 3);
    [62, 65, 69, 72].forEach((midi, i) => tone(melody, midi, 0.2 + i * 0.6, 0.7 + i * 0.6));
    const a = await transcribeSamples(chord);
    const b = await transcribeSamples(melody, { offset: 10 });
    return { chord: a.notes.map((n) => n.midi), melody: b.notes.map((n) => [n.midi, Math.round(n.time * 10) / 10]) };
  });
  expect([...new Set(result.chord)].sort()).toEqual(expect.arrayContaining([60, 64, 67]));
  expect(result.melody.map(([midi]) => midi)).toEqual(expect.arrayContaining([62, 65, 69, 72]));
  // The offset moves every time.
  expect(result.melody[0]![1]).toBeGreaterThanOrEqual(10);
  console.log(JSON.stringify(result));
});
