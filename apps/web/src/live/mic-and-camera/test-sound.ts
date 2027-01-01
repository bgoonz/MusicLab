/**
 * The sound check's test sound: a rising chord of four soft bells, each with a touch of brush at its start. A
 * plain tone looks the same at every delay, and like the same note on any synthesizer; the brush is noise that
 * nothing else makes, which is what the match needs (echo-match.ts). Worked out rather than recorded, so what was played is known to the sample.
 */
export const TEST_SOUND_S = 1.4;
/** Listened to from its start until its end can have arrived, also over Bluetooth. */
export const TEST_LISTEN_S = 2.2;
const PEAK = 0.25;
const NOTES = [523.25, 659.25, 783.99, 1046.5];
/** Overtones a little out of tune, as a bell's are, so they don't line up at every period. */
const OVERTONES = [1, 2.01, 3.02, 4.17, 5.43, 6.79, 8.21];

/** The brush beside the bells; without it a synthesizer playing during the check could pass for the sound. */
const BRUSH = 3;

export function testSound(rate: number): Float32Array<ArrayBuffer> {
  const out = new Float32Array(Math.round(TEST_SOUND_S * rate));
  let noise = 1;
  for (const [i, hz] of NOTES.entries()) {
    const start = Math.round((0.02 + i * 0.16) * rate);
    for (const [k, times] of OVERTONES.entries()) {
      const turn = (2 * Math.PI * hz * times) / rate;
      const fade = (4 + 2.5 * k) / rate;
      for (let j = 0; start + j < out.length; j++)
        out[start + j]! +=
          (Math.min(1, j / (0.002 * rate)) *
            Math.exp(-j * fade) *
            Math.sin(turn * j)) /
          (k + 1);
    }
    let soft = 0;
    for (let j = 0; j < 0.12 * rate; j++) {
      noise = (Math.imul(noise, 1664525) + 1013904223) >>> 0;
      soft += 0.5 * (noise / 2 ** 32 - 0.5 - soft);
      out[start + j]! +=
        BRUSH *
        soft *
        Math.min(1, j / (0.002 * rate)) *
        Math.exp((-j * 35) / rate);
    }
  }
  let peak = 0;
  for (const value of out) peak = Math.max(peak, Math.abs(value));
  const ending = 0.05 * rate;
  return out.map(
    (value, i) =>
      ((value * PEAK) / peak) * Math.min(1, (out.length - 1 - i) / ending),
  );
}
