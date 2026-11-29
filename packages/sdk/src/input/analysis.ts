/**
 * Pure analysis for musical input: pitch detection, onset detection, MIDI parsing and scoring.
 * No browser APIs here, so all of it is unit-tested and the onset detector can also run inside
 * an AudioWorklet.
 */

const NOTE_NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];

export interface PitchReading {
  /** Detected frequency in Hz. */
  hz: number;
  /** Nearest MIDI note. */
  midi: number;
  /** Nearest note name with octave, e.g. "A4". */
  note: string;
  /** How far from that note, -50 to +50 cents. */
  cents: number;
  /** 0–1: how clearly pitched the sound is. */
  clarity: number;
}

/** Name, MIDI number and cents offset for a frequency. */
export function describePitch(hz: number, clarity = 1): PitchReading {
  const exact = 69 + 12 * Math.log2(hz / 440);
  const midi = Math.round(exact);
  return {
    hz,
    midi,
    note: `${NOTE_NAMES[((midi % 12) + 12) % 12]}${Math.floor(midi / 12) - 1}`,
    cents: Math.round((exact - midi) * 100),
    clarity,
  };
}

/** Cents between a frequency and a target MIDI note (positive = sharp). */
export function centsFrom(hz: number, targetMidi: number) {
  return Math.round(1200 * Math.log2(hz / (440 * 2 ** ((targetMidi - 69) / 12))));
}

export function rms(samples: Float32Array) {
  let sum = 0;
  for (let i = 0; i < samples.length; i++) sum += samples[i]! * samples[i]!;
  return Math.sqrt(sum / Math.max(1, samples.length));
}

/**
 * Fundamental frequency by the YIN method (de Cheveigné & Kawahara), which avoids the octave
 * errors plain autocorrelation makes on rich tones like voice, brass and organ.
 */
export function detectPitch(
  samples: Float32Array,
  sampleRate: number,
  options: { minHz?: number; maxHz?: number; threshold?: number; minLevel?: number } = {},
): { hz: number; clarity: number } | null {
  const { minHz = 55, maxHz = 1600, threshold = 0.15, minLevel = 0.01 } = options;
  if (rms(samples) < minLevel) return null;
  const maxLag = Math.min(Math.floor(sampleRate / minHz), Math.floor(samples.length / 2));
  const minLag = Math.max(2, Math.floor(sampleRate / maxHz));
  // Room for lags up to maxLag + 1 (needed for the interpolation step below).
  const size = samples.length - maxLag - 1;
  if (size < 64 || minLag >= maxLag) return null;

  const diff = new Float32Array(maxLag + 2);
  for (let lag = 1; lag <= maxLag + 1; lag++) {
    let sum = 0;
    for (let i = 0; i < size; i++) {
      const d = samples[i]! - samples[i + lag]!;
      sum += d * d;
    }
    diff[lag] = sum;
  }
  // Cumulative mean normalized difference.
  const cmnd = new Float32Array(maxLag + 2);
  cmnd[0] = 1;
  let running = 0;
  for (let lag = 1; lag <= maxLag + 1; lag++) {
    running += diff[lag]!;
    cmnd[lag] = running === 0 ? 1 : (diff[lag]! * lag) / running;
  }
  let best = -1;
  for (let lag = minLag; lag <= maxLag; lag++) {
    if (cmnd[lag]! < threshold) {
      while (lag + 1 <= maxLag && cmnd[lag + 1]! < cmnd[lag]!) lag++;
      best = lag;
      break;
    }
  }
  if (best < 0) return null;
  // Parabolic interpolation for sub-sample precision.
  const a = cmnd[best - 1]!;
  const b = cmnd[best]!;
  const c = cmnd[best + 1]!;
  const denominator = a + c - 2 * b;
  const lag = denominator === 0 ? best : best + (a - c) / (2 * denominator);
  return { hz: sampleRate / lag, clarity: Math.max(0, Math.min(1, 1 - b)) };
}

export interface Onset {
  /** Audio-clock time of the attack. */
  time: number;
  /** Loudness of the attack, 0–1 (RMS). */
  level: number;
}

/**
 * Finds note attacks (claps, plucks, taps, tongued notes) in a stream of audio blocks: a jump in
 * short-term energy well above the recent average. Self-contained so it can be copied into an
 * AudioWorklet as source text.
 */
export class OnsetDetector {
  sampleRate: number;
  ratio: number;
  minLevel: number;
  refractory: number;
  slow = 0;
  lastOnset = -Infinity;

  constructor(options: { sampleRate: number; ratio?: number; minLevel?: number; refractory?: number }) {
    this.sampleRate = options.sampleRate;
    this.ratio = options.ratio ?? 2.5;
    this.minLevel = options.minLevel ?? 0.02;
    this.refractory = options.refractory ?? 0.07;
  }

  /** Feed one block of samples starting at `startTime`; returns any attacks in it. */
  process(block: Float32Array, startTime: number): Onset[] {
    const onsets: Onset[] = [];
    const hop = 64;
    for (let offset = 0; offset < block.length; offset += hop) {
      let sum = 0;
      const end = Math.min(block.length, offset + hop);
      for (let i = offset; i < end; i++) sum += block[i]! * block[i]!;
      const level = Math.sqrt(sum / (end - offset));
      const time = startTime + offset / this.sampleRate;
      if (level > this.minLevel && level > this.slow * this.ratio && time - this.lastOnset > this.refractory) {
        onsets.push({ time, level });
        this.lastOnset = time;
      }
      // Slow-moving average of the recent level (about 100 ms).
      const alpha = 1 - Math.exp(-(end - offset) / (0.1 * this.sampleRate));
      this.slow += (level - this.slow) * alpha;
    }
    return onsets;
  }
}

export interface MidiNoteEvent {
  /** "note-on" or "note-off" (a note-on with velocity 0 counts as off). */
  type: "note-on" | "note-off";
  midi: number;
  note: string;
  /** 0–1. */
  velocity: number;
  channel: number;
}

/** Parse a raw MIDI message; returns null for anything other than note on/off. */
export function parseMidiMessage(data: ArrayLike<number>): MidiNoteEvent | null {
  if (data.length < 3) return null;
  const status = data[0]! & 0xf0;
  const channel = (data[0]! & 0x0f) + 1;
  const midi = data[1]! & 0x7f;
  const velocity = data[2]! & 0x7f;
  if (status !== 0x90 && status !== 0x80) return null;
  const on = status === 0x90 && velocity > 0;
  return { type: on ? "note-on" : "note-off", midi, note: describePitch(440 * 2 ** ((midi - 69) / 12)).note, velocity: velocity / 127, channel };
}

export interface TimingResult {
  /** Each matched note: when it was due, when it was played, and the error in seconds (positive = late). */
  hits: { expected: number; played: number; error: number }[];
  /** Expected times nobody played. */
  missed: number[];
  /** Played times that matched nothing. */
  extra: number[];
  /** Mean absolute error in seconds, or null with no hits. */
  meanAbsError: number | null;
  /** Mean signed error: negative = rushing, positive = dragging. */
  meanError: number | null;
}

/** Match played times to expected ones (closest first, each used once) within `window` seconds. */
export function scoreTiming(expected: number[], played: number[], window = 0.1): TimingResult {
  const pairs: { e: number; p: number; distance: number }[] = [];
  expected.forEach((e, ei) => played.forEach((p, pi) => {
    const distance = Math.abs(p - e);
    if (distance <= window) pairs.push({ e: ei, p: pi, distance });
  }));
  pairs.sort((a, b) => a.distance - b.distance);
  const usedE = new Set<number>();
  const usedP = new Set<number>();
  const hits: TimingResult["hits"] = [];
  for (const pair of pairs) {
    if (usedE.has(pair.e) || usedP.has(pair.p)) continue;
    usedE.add(pair.e);
    usedP.add(pair.p);
    hits.push({ expected: expected[pair.e]!, played: played[pair.p]!, error: played[pair.p]! - expected[pair.e]! });
  }
  hits.sort((a, b) => a.expected - b.expected);
  const mean = (values: number[]) => (values.length ? values.reduce((s, v) => s + v, 0) / values.length : null);
  return {
    hits,
    missed: expected.filter((_, i) => !usedE.has(i)),
    extra: played.filter((_, i) => !usedP.has(i)),
    meanAbsError: mean(hits.map((h) => Math.abs(h.error))),
    meanError: mean(hits.map((h) => h.error)),
  };
}
