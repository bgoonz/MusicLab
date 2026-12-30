/** A made-up singer: a voice-like tone whose pitch swings evenly, of exactly known pitch at every sample. */

/** Even noise from -1 to 1, the same for the same seed. */
export function noise(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (Math.imul(a, 1664525) + 1013904223) >>> 0;
    return a / 2147483648 - 1;
  };
}

/** How loud a voice's partial is: falling with its number, through an "ah" (three resonances). */
function strength(hz: number, k: number) {
  const near = (centre: number, width: number) =>
    1 / (1 + ((hz - centre) / width) ** 2);
  return (
    k ** -1.2 *
    (0.25 + near(650, 150) + 0.7 * near(1150, 200) + 0.4 * near(2800, 400))
  );
}

/** `cents(t)` is how far the pitch is from `hz` at `t` seconds. Level 0.1 RMS, noise 25 dB below it. */
export function sung(
  hz: number,
  sampleRate: number,
  seconds: number,
  cents: (t: number) => number,
): Float32Array {
  const samples = new Float32Array(Math.round(seconds * sampleRate));
  const hiss = noise(Math.round(hz));
  let phase = 0;
  let energy = 0;
  for (let i = 0; i < samples.length; i++) {
    const now = hz * 2 ** (cents(i / sampleRate) / 1200);
    phase += (2 * Math.PI * now) / sampleRate;
    let v = 0;
    for (let k = 1; k <= 20 && k * now < 8000; k++)
      v += strength(k * now, k) * Math.sin(k * phase);
    samples[i] = v;
    energy += v * v;
  }
  const level = 0.1 / Math.sqrt(energy / samples.length);
  for (let i = 0; i < samples.length; i++)
    samples[i] = samples[i]! * level + 0.0097 * hiss();
  return samples;
}

export const vibratoOf = (width: number, rate: number) => (t: number) =>
  width * Math.sin(2 * Math.PI * rate * t);
