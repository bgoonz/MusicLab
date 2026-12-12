/**
 * What a note goes through before the tuner hears it. Deterministic: the same file always gets the
 * same noise, so two runs compare.
 *
 * - clean: as recorded.
 * - room noise: pink noise 20 dB below the note's steady level (a fan, traffic, a noisy practice room).
 * - click: the SDK's own metronome click (lab.sound.click "beep": a sine at 1175 Hz, 1760 Hz on the
 *   accent, 1 ms attack, 40 ms decay) at 120 BPM, its peak as loud as the note's peaks would be
 *   (twice the steady RMS), as when the metronome plays through the speaker beside the microphone.
 * - phone mic: a stand-in for a phone's built-in microphone: little below 150 Hz (a 4th-order
 *   high-pass) and little above 7 kHz (2nd-order low-pass). An assumption until the real-device
 *   sitting (plan task 1.3) measures one.
 */

export const CONDITIONS = [
  "clean",
  "room noise",
  "click",
  "phone mic",
] as const;
export type Condition = (typeof CONDITIONS)[number];

/** Small seeded generator (mulberry32). */
function random(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function seedOf(text: string) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++)
    h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
}

/** Pink noise (Paul Kellet's filter) scaled to an RMS. */
export function pinkNoise(length: number, rms: number, seed: number) {
  const next = random(seed);
  const out = new Float32Array(length);
  let b0 = 0,
    b1 = 0,
    b2 = 0,
    b3 = 0,
    b4 = 0,
    b5 = 0,
    b6 = 0;
  for (let i = 0; i < length; i++) {
    const white = next() * 2 - 1;
    b0 = 0.99886 * b0 + white * 0.0555179;
    b1 = 0.99332 * b1 + white * 0.0750759;
    b2 = 0.969 * b2 + white * 0.153852;
    b3 = 0.8665 * b3 + white * 0.3104856;
    b4 = 0.55 * b4 + white * 0.5329522;
    b5 = -0.7616 * b5 - white * 0.016898;
    out[i] = b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362;
    b6 = white * 0.115926;
  }
  let sum = 0;
  for (const v of out) sum += v * v;
  const scale = rms / Math.sqrt(sum / length);
  for (let i = 0; i < length; i++) out[i] = out[i]! * scale;
  return out;
}

/** lab.sound.click's "beep" at `bpm`, the first click `offset` seconds in, accent every fourth. */
export function clickTrack(
  length: number,
  rate: number,
  peak: number,
  bpm = 120,
  offset = 0.25,
) {
  const out = new Float32Array(length);
  const beat = 60 / bpm;
  for (let n = 0; ; n++) {
    const start = Math.round((offset + n * beat) * rate);
    if (start >= length) break;
    const accent = n % 4 === 0;
    const hz = accent ? 1760 : 1175;
    const gain = peak * (accent ? 1 : 0.6);
    const end = Math.min(length, start + Math.round(0.08 * rate));
    for (let i = start; i < end; i++) {
      const t = (i - start) / rate;
      // Tone's envelope: a linear 1 ms attack, then an exponential fall to nothing over the 40 ms decay.
      const envelope = t < 0.001 ? t / 0.001 : Math.exp(-(t - 0.001) / 0.008);
      out[i] = out[i]! + gain * envelope * Math.sin(2 * Math.PI * hz * t);
    }
  }
  return out;
}

/** A biquad (RBJ cookbook), run in place. */
function biquad(
  samples: Float32Array,
  rate: number,
  type: "highpass" | "lowpass",
  hz: number,
  q: number,
) {
  const w = (2 * Math.PI * hz) / rate;
  const alpha = Math.sin(w) / (2 * q);
  const cos = Math.cos(w);
  const b =
    type === "highpass"
      ? [(1 + cos) / 2, -(1 + cos), (1 + cos) / 2]
      : [(1 - cos) / 2, 1 - cos, (1 - cos) / 2];
  const a0 = 1 + alpha;
  const a1 = -2 * cos;
  const a2 = 1 - alpha;
  let x1 = 0,
    x2 = 0,
    y1 = 0,
    y2 = 0;
  for (let i = 0; i < samples.length; i++) {
    const x = samples[i]!;
    const y = (b[0]! * x + b[1]! * x1 + b[2]! * x2 - a1 * y1 - a2 * y2) / a0;
    x2 = x1;
    x1 = x;
    y2 = y1;
    y1 = y;
    samples[i] = y;
  }
}

/** The phone microphone stand-in: 4th-order Butterworth high-pass at 150 Hz, 2nd-order low-pass at 7 kHz. */
export function phoneMic(samples: Float32Array, rate: number) {
  const out = Float32Array.from(samples);
  biquad(out, rate, "highpass", 150, 0.5412);
  biquad(out, rate, "highpass", 150, 1.3066);
  biquad(out, rate, "lowpass", 7000, Math.SQRT1_2);
  return out;
}

/** The note as the tuner hears it under `condition`. `level` is the note's steady RMS. */
export function apply(
  samples: Float32Array,
  rate: number,
  condition: Condition,
  level: number,
  seed: number,
): Float32Array {
  switch (condition) {
    case "clean":
      return samples;
    case "room noise": {
      const noise = pinkNoise(samples.length, level / 10, seed);
      return samples.map((v, i) => v + noise[i]!);
    }
    case "click": {
      const click = clickTrack(samples.length, rate, level * 2);
      return samples.map((v, i) => v + click[i]!);
    }
    case "phone mic":
      return phoneMic(samples, rate);
  }
}
