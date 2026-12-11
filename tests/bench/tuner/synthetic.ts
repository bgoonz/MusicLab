/** Made-up notes of exactly known pitch, A0 to C8, in five timbres. */

export interface Timbre {
  /** Amplitude of partial k+1. */
  amps: number[];
  /** String inharmonicity: partial k at k·f0·√(1 + B·k²). */
  B?: number;
}

const falling = (count: number) =>
  Array.from({ length: count }, (_, k) => 1 / (k + 1));

export const TIMBRES: Record<string, Timbre> = {
  sine: { amps: [1] },
  bright: { amps: falling(12) },
  // Low brass, a voice, a piano's bottom octave: the fundamental 20 dB under the second partial.
  "weak fundamental": { amps: [0.1, 1, 0.7, 0.5, 0.35, 0.25, 0.18, 0.12] },
  // A clarinet's low register: odd partials only.
  "odd partials": { amps: [1, 0, 0.5, 0, 0.3, 0, 0.2, 0, 0.12] },
  // A piano or guitar string: stretched partials.
  "stretched string": { amps: falling(12), B: 0.0003 },
};

/** A detune from −40 to +40 cents that differs note to note, so readings are never on the grid. */
export const detuneOf = (midi: number) => ((midi * 37) % 81) - 40;

/** The note, and the frequency of its first partial (what a tuner should read). */
export function syntheticNote(
  midi: number,
  timbre: Timbre,
  rate: number,
  seconds: number,
) {
  const f0 = 440 * 2 ** ((midi - 69 + detuneOf(midi) / 100) / 12);
  const B = timbre.B ?? 0;
  const partials = timbre.amps
    .map((amp, k) => ({
      amp,
      hz: (k + 1) * f0 * Math.sqrt(1 + B * (k + 1) ** 2),
    }))
    .filter((p) => p.amp > 0 && p.hz < rate * 0.45);
  const total = partials.reduce((s, p) => s + p.amp, 0);
  const length = Math.round(seconds * rate);
  const samples = new Float32Array(length);
  for (let i = 0; i < length; i++) {
    const t = i / rate;
    const envelope = Math.min(1, t / 0.01, (seconds - t) / 0.05);
    let v = 0;
    for (const p of partials) v += p.amp * Math.sin(2 * Math.PI * p.hz * t);
    samples[i] = (0.5 * envelope * v) / total;
  }
  return { samples, hz: f0 * Math.sqrt(1 + B) };
}
