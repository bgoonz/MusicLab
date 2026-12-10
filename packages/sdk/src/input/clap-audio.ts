/**
 * Synthetic microphone audio for testing clap input: hand claps (noise bursts with a fast attack and
 * an exponential decay), steady background noise, and a speaker's marimba notes leaking into the
 * microphone. Deterministic from a seed, so a failing case can be replayed. Test support only: not
 * part of lab.
 */

/** A small seeded random generator (mulberry32). */
export function seeded(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface ClapAudioOptions {
  sampleRate?: number;
  seconds: number;
  /** Clap times (s) and peak level of each (0–1). */
  claps: { time: number; level: number }[];
  /** Background noise RMS (0 = silent room). */
  noise?: number;
  /** Notes from the speaker: time, frequency and peak level at the microphone. */
  bleed?: { time: number; hz: number; level: number }[];
  seed?: number;
}

/**
 * One hand clap: 1–2 ms attack, 12–30 ms decay, noise through a band-pass centred somewhere from
 * 1 to 2.5 kHz (where a real clap's energy is, through a phone's microphone).
 */
function addClap(
  out: Float32Array,
  rate: number,
  time: number,
  level: number,
  random: () => number,
) {
  const start = Math.round(time * rate);
  const attack = (0.001 + random() * 0.001) * rate;
  const decay = (0.012 + random() * 0.018) * rate;
  const length = Math.round(decay * 6);
  // A two-pole resonator (Q about 1.2), scaled so `level` is roughly the peak.
  const centre = 1000 + random() * 1500;
  const w = (2 * Math.PI * centre) / rate;
  const r = 1 - w / 2.4;
  const a1 = 2 * r * Math.cos(w);
  const a2 = -r * r;
  const gain = Math.sqrt(1 - r) * 0.3;
  let y1 = 0;
  let y2 = 0;
  for (let i = 0; i < length && start + i < out.length; i++) {
    const white = random() * 2 - 1;
    const y = gain * white + a1 * y1 + a2 * y2;
    y2 = y1;
    y1 = y;
    if (start + i < 0) continue;
    const envelope = i < attack ? i / attack : Math.exp(-(i - attack) / decay);
    out[start + i]! += level * envelope * y;
  }
}

/** A marimba-like note: a quick attack and a decaying sine with a weaker fourth partial. */
function addNote(
  out: Float32Array,
  rate: number,
  time: number,
  hz: number,
  level: number,
) {
  const start = Math.round(time * rate);
  const length = Math.round(0.6 * rate);
  for (let i = 0; i < length && start + i < out.length; i++) {
    if (start + i < 0) continue;
    const t = i / rate;
    const envelope = Math.min(1, t / 0.002) * Math.exp(-t / 0.18);
    out[start + i]! +=
      level *
      envelope *
      (Math.sin(2 * Math.PI * hz * t) +
        0.25 * Math.exp(-t / 0.03) * Math.sin(2 * Math.PI * hz * 4 * t));
  }
}

/** Renders the claps, noise and bleed as one mono signal. */
export function clapAudio(options: ClapAudioOptions): Float32Array {
  const rate = options.sampleRate ?? 48000;
  const random = seeded(options.seed ?? 1);
  const out = new Float32Array(Math.round(options.seconds * rate));
  const noise = options.noise ?? 0;
  if (noise > 0) {
    // Pinkish noise (a leaky integrator over white noise), scaled to the RMS asked for.
    let low = 0;
    for (let i = 0; i < out.length; i++) {
      const white = random() * 2 - 1;
      low = 0.97 * low + 0.03 * white;
      out[i] = (white * 0.5 + low * 4) * noise * 1.6;
    }
  }
  for (const note of options.bleed ?? [])
    addNote(out, rate, note.time, note.hz, note.level);
  for (const clap of options.claps)
    addClap(out, rate, clap.time, clap.level, random);
  return out;
}

export interface ClapPlan {
  /** Where the player meant to clap. */
  intended: number[];
  /** The claps actually in the audio (jittered, with misses left out and extras added). */
  claps: {
    time: number;
    level: number;
    extra: boolean;
    target: number | null;
  }[];
}

/**
 * A player clapping `targets` (s) with timing jitter (standard deviation, s), leaving out a share of
 * them and adding a few extra claps between them.
 */
export function planClaps(
  targets: number[],
  options: {
    jitter?: number;
    missed?: number;
    extras?: number;
    level?: [number, number];
    seed?: number;
  } = {},
): ClapPlan {
  const random = seeded(options.seed ?? 7);
  const gaussian = () => {
    const u = Math.max(1e-9, random());
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * random());
  };
  const [low, high] = options.level ?? [0.25, 0.7];
  const level = () => low + random() * (high - low);
  const claps: ClapPlan["claps"] = [];
  targets.forEach((target, index) => {
    if (random() < (options.missed ?? 0)) return;
    claps.push({
      time: target + gaussian() * (options.jitter ?? 0),
      level: level(),
      extra: false,
      target: index,
    });
  });
  const extras = options.extras ?? 0;
  const gaps = Array.from(
    { length: Math.max(0, targets.length - 1) },
    (_, i) => i,
  );
  for (let k = 0; k < extras && gaps.length; k++) {
    // Half way between two targets, where it can't be taken for either; one per gap.
    const i = gaps.splice(Math.floor(random() * gaps.length), 1)[0]!;
    claps.push({
      time: (targets[i]! + targets[i + 1]!) / 2,
      level: level(),
      extra: true,
      target: null,
    });
  }
  claps.sort((a, b) => a.time - b.time);
  return { intended: targets, claps };
}

/** Runs audio through an onset detector in 128-sample blocks, as the AudioWorklet does. */
export function detectAll(
  detector: {
    process(
      block: Float32Array,
      start: number,
    ): { time: number; level: number; bright?: number }[];
  },
  audio: Float32Array,
  sampleRate = 48000,
) {
  const found: { time: number; level: number; bright?: number }[] = [];
  for (let i = 0; i < audio.length; i += 128)
    found.push(...detector.process(audio.subarray(i, i + 128), i / sampleRate));
  return found;
}

/** Pairs detected times with true ones within `window` s: hits, misses and false positives. */
export function compareOnsets(truth: number[], found: number[], window = 0.03) {
  const used = new Set<number>();
  let hits = 0;
  const errors: number[] = [];
  for (const time of truth) {
    let best = -1;
    for (let j = 0; j < found.length; j++) {
      if (used.has(j)) continue;
      if (
        Math.abs(found[j]! - time) <= window &&
        (best < 0 || Math.abs(found[j]! - time) < Math.abs(found[best]! - time))
      )
        best = j;
    }
    if (best >= 0) {
      used.add(best);
      hits++;
      errors.push(found[best]! - time);
    }
  }
  return {
    hits,
    missed: truth.length - hits,
    falsePositives: found.length - used.size,
    rate: truth.length ? hits / truth.length : 1,
    errors,
  };
}
