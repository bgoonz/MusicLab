/**
 * The microphone's chord path, as the app runs it (apps/web/src/sandbox/input.ts, `chords: true`): an
 * AnalyserNode (8192-point FFT at 48 kHz, no smoothing) read every 80 ms, its spectrum through
 * `chordPitches`, and then what Chord Change Minute does with those notes: a pitch class counts when it
 * is in two of the last three readings (templates/chord-change-minute.html).
 *
 * The AnalyserNode is reproduced from the Web Audio specification: a Blackman window (a0 0.42, a1 0.5,
 * a2 0.08), an FFT divided by its size, and 20·log10 of the magnitude.
 */
import { chordPitches } from "../../../apps/web/src/sandbox/chord-chart/chord-spectrum";

export const FFT_SIZE = 8192;
export const POLL_SECONDS = 0.08;
/** Chord Change Minute keeps this many readings and needs a class in this many of them. */
export const KEEP = 3;
export const AGREE = 2;

/** In-place radix-2 FFT (forward), for a power-of-two length. */
export function fft(re: Float64Array, im: Float64Array) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      [re[i], re[j]] = [re[j]!, re[i]!];
      [im[i], im[j]] = [im[j]!, im[i]!];
    }
  }
  for (let size = 2; size <= n; size <<= 1) {
    const step = (-2 * Math.PI) / size;
    const wr = Math.cos(step);
    const wi = Math.sin(step);
    for (let start = 0; start < n; start += size) {
      let cr = 1;
      let ci = 0;
      for (let k = 0; k < size / 2; k++) {
        const a = start + k;
        const b = a + size / 2;
        const tr = re[b]! * cr - im[b]! * ci;
        const ti = re[b]! * ci + im[b]! * cr;
        re[b] = re[a]! - tr;
        im[b] = im[a]! - ti;
        re[a] = re[a]! + tr;
        im[a] = im[a]! + ti;
        const next = cr * wr - ci * wi;
        ci = cr * wi + ci * wr;
        cr = next;
      }
    }
  }
}

const WINDOW = Float64Array.from({ length: FFT_SIZE }, (_, n) => {
  const x = (2 * Math.PI * n) / FFT_SIZE;
  return 0.42 - 0.5 * Math.cos(x) + 0.08 * Math.cos(2 * x);
});

/**
 * What getFloatFrequencyData gives for the FFT_SIZE samples ending at sample `end` (silence before the
 * start of the audio).
 */
export function spectrumAt(audio: Float32Array, end: number): Float32Array {
  const re = new Float64Array(FFT_SIZE);
  const im = new Float64Array(FFT_SIZE);
  const from = end - FFT_SIZE;
  for (let i = Math.max(0, -from); i < FFT_SIZE && from + i < audio.length; i++)
    re[i] = audio[from + i]! * WINDOW[i]!;
  fft(re, im);
  const db = new Float32Array(FFT_SIZE / 2);
  for (let k = 0; k < db.length; k++)
    db[k] = 20 * Math.log10(Math.hypot(re[k]!, im[k]!) / FFT_SIZE);
  return db;
}

export interface MicReading {
  /** Seconds into the clip. */
  at: number;
  /** MIDI notes of this one reading. */
  midi: number[];
  /** Pitch classes Chord Change Minute counts as sounding (KEEP readings, AGREE to count). */
  present: number[];
}

/** Every 80 ms reading of the clip, with the tool's vote. */
export function listenChord(audio: Float32Array, rate: number): MicReading[] {
  const readings: MicReading[] = [];
  const recent: number[][] = [];
  for (let n = 1; n * POLL_SECONDS <= audio.length / rate + 1e-9; n++) {
    const at = n * POLL_SECONDS;
    const midi = chordPitches(
      spectrumAt(audio, Math.round(at * rate)),
      rate / FFT_SIZE,
    );
    recent.push(midi);
    if (recent.length > KEEP) recent.shift();
    const counts = new Map<number, number>();
    for (const frame of recent)
      for (const pc of new Set(frame.map((m) => m % 12)))
        counts.set(pc, (counts.get(pc) ?? 0) + 1);
    readings.push({
      at,
      midi,
      present: [...counts.keys()]
        .filter((pc) => counts.get(pc)! >= AGREE)
        .sort((a, b) => a - b),
    });
  }
  return readings;
}
