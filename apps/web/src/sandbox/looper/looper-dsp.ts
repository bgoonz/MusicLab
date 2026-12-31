/**
 * The Looper's clean-up of a take, after it is recorded:
 *
 * - `gateSilence`: "every take should clip silence on either side" (Bryan, 10 December). The quiet before
 *   the first note and after the last is set to true silence (with a short fade), judged against the take's
 *   own noise floor. The take keeps its length.
 * - The loop's bleed: on a phone's speaker the loop comes back into the microphone, so every overdub adds a
 *   copy of it. Unlike a phone call's echo canceller, the Looper knows exactly what it played and has the
 *   whole take before it decides anything. looper-bleed.ts finds that sound and subtracts it;
 *   `suppressResidual` turns down what is left; and as the loop's sound also shows how late the take is,
 *   `cleanTake` moves the take into time with the loop.
 */
import { findLoop, fitEcho, followed, seamGains } from "./looper-bleed";
import { fft, pow2 } from "./looper-fft";

// ---------- the speaker's soft clipper (the output stage's curve, so the reference matches it) ----------

const CLIP_KNEE = 0.8;
const CLIP_CEILING = 0.995;
/** The soft clipper's curve (the same as lab.sound's, packages/sdk/src/sound/sound.ts): unchanged up to the knee. */
export function softClip(x: number): number {
  const size = Math.abs(x);
  if (size <= CLIP_KNEE) return x;
  const room = CLIP_CEILING - CLIP_KNEE;
  return (
    Math.sign(x) * (CLIP_KNEE + room * Math.tanh((size - CLIP_KNEE) / room))
  );
}

/**
 * What the speaker was sent for a loop mix played at `volume`, with the louder loop's gains (`loudness`)
 * when there were any: through the output's soft clipper, scaled back by `volume` so it stays the mix's size.
 */
export function speakerFeed(
  mix: Float32Array,
  volume: number,
  gains: Float32Array | null = null,
): Float32Array {
  if (!(volume > 0)) return mix;
  return mix.map((v, i) => softClip(v * (gains?.[i] ?? 1) * volume) / volume);
}

// ---------- the loop, louder while an overdub records on a speaker ----------

/** Each time louder asked for brings the loop's loud moments to this much level (RMS), by three times as much at most. */
const LOUD_RMS = 0.2;
const MOST_LOUDER = 3;
/** Peaks stay under this, where the clipper only just begins to round them. */
const LOUD_PEAK = 0.9;

/**
 * The gain to play each sample of a loop at so it can be heard over the playing (28 December, Bryan: "at
 * full volume"). iOS turns an app down while its microphone is open, and a plucked loop's peaks leave no
 * room to simply turn it up: until then it played twice as loud, clipped. So quiet moments come up, by at
 * least `least` times where the peaks allow, and peaks are held down: a limiter that knows what comes next.
 * The loop comes round, so the gains do too.
 */
export function loudness(
  mix: Float32Array,
  rate: number,
  least: number,
): Float32Array {
  const n = mix.length;
  const block = Math.max(1, Math.round(rate / 1000));
  const count = Math.ceil(n / block);
  const peaks = new Float32Array(count);
  for (let i = 0; i < n; i++) {
    const b = Math.floor(i / block);
    peaks[b] = Math.max(peaks[b]!, Math.abs(mix[i]!));
  }
  const rms: number[] = [];
  const window = Math.round(rate * 0.05);
  for (let from = 0; from < n; from += window) {
    const end = Math.min(n, from + window);
    let sum = 0;
    for (let i = from; i < end; i++) sum += mix[i]! * mix[i]!;
    rms.push(Math.sqrt(sum / (end - from)));
  }
  rms.sort((a, b) => a - b);
  const loud = rms[Math.floor(rms.length * 0.9)]!;
  const wanted = Math.max(
    least,
    Math.min(MOST_LOUDER * least, (LOUD_RMS * least) / (loud || 1)),
  );
  // Down 5 ms before a peak, and back up in about 0.05 s; twice round, so the start knows the end.
  const ahead = 5;
  const held = new Float32Array(count);
  let gain = wanted;
  for (let pass = 0; pass < 2; pass++)
    for (let b = 0; b < count; b++) {
      let peak = 0;
      for (let j = -1; j <= ahead * 2; j++)
        peak = Math.max(peak, peaks[(b + j + count) % count]!);
      const allowed = Math.min(wanted, LOUD_PEAK / Math.max(1e-6, peak));
      gain = Math.min(allowed, gain + (wanted - gain) / 50);
      held[b] = gain;
    }
  // Averaged over the look-ahead, so the gain bends instead of stepping.
  const bent = held.map((_, b) => {
    let sum = 0;
    for (let j = -ahead; j <= ahead; j++)
      sum += held[(b + j + 2 * count) % count]!;
    return sum / (2 * ahead + 1);
  });
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const at = i / block;
    const b = Math.floor(at);
    out[i] = bent[b]! + (bent[(b + 1) % count]! - bent[b]!) * (at - b);
  }
  return out;
}

// ---------- what's left of the loop, taken down band by band ----------

export interface ResidualOptions {
  /** How long the room rings (seconds to fall 60 dB): the loop's sound is expected this long after it. */
  ring?: number;
  /** How loud the room's ring is expected, against the direct sound, once a note has sounded a while. */
  tail?: number;
  /** Over-subtraction: the expected leftover echo is taken as this many times what was learned. */
  over?: number;
  /** The most a band is turned down (a gain, 0–1). */
  floor?: number;
  /** The gain rule's power (1: a Wiener gain; under 1 gentler where the playing stands over the loop). */
  soft?: number;
  /** How much each frame's estimate leans on the last (0–1): calmer, with no "musical noise". */
  smooth?: number;
  /** Bands each side a band's leak is smoothed over (a median), so a note held in a few bands can't pass for the room. */
  spread?: number;
  /** The share of the loop's loud frames in a band assumed free of playing (the leak is learned from those). */
  quantile?: number;
  /**
   * The most of the loop's sound a band can be thought to still carry (power). After `fitEcho` little is
   * left, so a band that seems to carry more is really the playing: a part that doubles the loop.
   */
  most?: number;
}

export const RESIDUAL_DEFAULTS = {
  ring: 0.3,
  tail: 0.5,
  over: 1.5,
  floor: 0.05,
  soft: 1,
  smooth: 0.8,
  spread: 6,
  quantile: 0.1,
  most: 0.01,
} as const;

export interface Gains {
  /** One gain per frame and bin, frame-major. */
  values: Float32Array;
  frame: number;
  hop: number;
  frames: number;
  bins: number;
}

export interface ResidualResult {
  data: Float32Array;
  gains: Gains;
  /** How much was taken out of the take (dB of its power). */
  removedDb: number;
}

function sqrtHann(size: number) {
  const w = new Float64Array(size);
  for (let i = 0; i < size; i++)
    w[i] = Math.sqrt(0.5 - 0.5 * Math.cos((2 * Math.PI * i) / size));
  return w;
}

/**
 * A circular short-time spectrum of `data` (the take is one pass of a loop): `each` sees every frame's
 * spectrum (and may change it in place, for `resynthesise`). Frames start every `hop` samples.
 */
function shortTime(
  data: ArrayLike<number>,
  frame: number,
  hop: number,
  each: (m: number, re: Float64Array, im: Float64Array) => void,
  resynthesise = false,
): Float32Array | null {
  const n = data.length;
  const w = sqrtHann(frame);
  const frames = Math.ceil(n / hop);
  const out = resynthesise ? new Float64Array(n) : null;
  const norm = resynthesise ? new Float64Array(n) : null;
  const re = new Float64Array(frame);
  const im = new Float64Array(frame);
  for (let m = 0; m < frames; m++) {
    const start = m * hop;
    for (let t = 0; t < frame; t++) {
      re[t] = data[(start + t) % n]! * w[t]!;
      im[t] = 0;
    }
    fft(re, im);
    each(m, re, im);
    if (out && norm) {
      fft(re, im, true);
      for (let t = 0; t < frame; t++) {
        const i = (start + t) % n;
        out[i] = out[i]! + re[t]! * w[t]!;
        norm[i] = norm[i]! + w[t]! * w[t]!;
      }
    }
  }
  if (!out || !norm) return null;
  const result = new Float32Array(n);
  for (let i = 0; i < n; i++)
    result[i] = norm[i]! > 1e-9 ? out[i]! / norm[i]! : 0;
  return result;
}

/** The frame and hop for a rate: about 21 ms frames, a quarter of that apart. */
function framing(rate: number) {
  const frame = pow2(Math.round(rate * 0.02));
  return { frame, hop: frame / 4 };
}

/**
 * Turn the loop's leftover sound down in `take` (after `fitEcho`), band by band. The loop's expected sound
 * in each frame and band comes from `reference` (the echo that was fitted), held as the room rings; how much
 * of it each band still carries is learned from the frames where the loop is loud and the take is quietest
 * (there the musician isn't playing in that band), then smoothed across bands so a held note can't pass for
 * the room. Each band's gain follows how far the take stands over that expected leftover (a Wiener gain, its
 * estimate smoothed frame to frame), never below `floor`. Null when there's nothing to take down. Never
 * throws.
 */
export function suppressResidual(
  take: Float32Array,
  reference: Float32Array,
  rate: number,
  options: ResidualOptions = {},
): ResidualResult | null {
  try {
    const o = { ...RESIDUAL_DEFAULTS, ...options };
    const n = take.length;
    if (n !== reference.length || n < rate * 0.25) return null;
    const { frame, hop } = framing(rate);
    const bins = frame / 2 + 1;
    const frames = Math.ceil(n / hop);
    const loopPower = new Float32Array(frames * bins);
    shortTime(reference, frame, hop, (m, re, im) => {
      for (let k = 0; k < bins; k++)
        loopPower[m * bins + k] = re[k]! * re[k]! + im[k]! * im[k]!;
    });
    const takePower = new Float32Array(frames * bins);
    shortTime(take, frame, hop, (m, re, im) => {
      for (let k = 0; k < bins; k++)
        takePower[m * bins + k] = re[k]! * re[k]! + im[k]! * im[k]!;
    });
    // The expected sound: each band and its neighbours (a distorted speaker spreads), plus the room's
    // ring after it (a decaying sum, its steady level `tail` of the direct sound's), round the loop
    // twice so its start hears its end.
    const decay = 10 ** ((-6 * hop) / (rate * o.ring));
    const expected = new Float32Array(frames * bins);
    const ringing = new Float64Array(bins);
    for (let pass = 0; pass < 2; pass++)
      for (let m = 0; m < frames; m++)
        for (let k = 0; k < bins; k++) {
          const at = m * bins + k;
          const near = Math.max(
            loopPower[at]!,
            k > 0 ? loopPower[at - 1]! : 0,
            k + 1 < bins ? loopPower[at + 1]! : 0,
          );
          ringing[k] = decay * ringing[k]! + (1 - decay) * near;
          expected[at] = near + o.tail * ringing[k]!;
        }
    let loudest = 0;
    for (const value of expected) loudest = Math.max(loudest, value);
    if (!(loudest > 0)) return null;
    // How much of the loop's sound each band carries: the take against the loop in that band (the
    // direct sound alone, not spread or rung out, so the two line up), in its quietest frames among
    // those where the loop is loud in that band (there the musician isn't playing in it).
    const raw = new Float64Array(bins);
    const ratios: number[] = [];
    for (let k = 0; k < bins; k++) {
      let top = 0;
      for (let m = 0; m < frames; m++)
        top = Math.max(top, loopPower[m * bins + k]!);
      ratios.length = 0;
      if (top < loudest * 1e-7) continue;
      for (let m = 0; m < frames; m++) {
        const e = loopPower[m * bins + k]!;
        if (e >= top * 0.01) ratios.push(takePower[m * bins + k]! / e);
      }
      if (ratios.length < 8) continue;
      ratios.sort((p, q) => p - q);
      raw[k] = Math.min(
        o.most,
        ratios[Math.floor(ratios.length * o.quantile)]!,
      );
    }
    // Smoothed across bands (a median, then an average), so one band a held note filled can't stand out.
    const leak = new Float64Array(bins);
    const span = o.spread;
    const window: number[] = [];
    for (let k = 0; k < bins; k++) {
      window.length = 0;
      for (
        let j = Math.max(0, k - span);
        j <= Math.min(bins - 1, k + span);
        j++
      )
        window.push(raw[j]!);
      window.sort((p, q) => p - q);
      leak[k] = window[window.length >> 1]!;
    }
    for (let k = 0; k < bins; k++) raw[k] = leak[k]!;
    for (let k = 0; k < bins; k++) {
      let sum = 0;
      let count = 0;
      for (let j = Math.max(0, k - 2); j <= Math.min(bins - 1, k + 2); j++) {
        sum += raw[j]!;
        count++;
      }
      leak[k] = sum / count;
    }
    // The gains: decision-directed, as a noise suppressor's, with the loop's leftover as the "noise".
    const values = new Float32Array(frames * bins).fill(1);
    const last = new Float64Array(bins); // the last frame's kept power, gain² × take
    let any = false;
    for (let pass = 0; pass < 2; pass++)
      for (let m = 0; m < frames; m++)
        for (let k = 0; k < bins; k++) {
          const at = m * bins + k;
          const echo = o.over * leak[k]! * expected[at]!;
          const p = takePower[at]!;
          if (!(echo > 1e-20)) {
            last[k] = p;
            continue;
          }
          const post = p / echo;
          const prior =
            o.smooth * (last[k]! / echo) +
            (1 - o.smooth) * Math.max(0, post - 1);
          const gain = Math.max(o.floor, (prior / (1 + prior)) ** o.soft);
          values[at] = gain;
          last[k] = gain * gain * p;
          if (gain < 0.99) any = true;
        }
    if (!any) return null;
    const gains: Gains = { values, frame, hop, frames, bins };
    const data = applyGains(take, gains);
    let before = 0;
    let after = 0;
    for (let i = 0; i < n; i++) {
      before += take[i]! * take[i]!;
      after += data[i]! * data[i]!;
    }
    return {
      data,
      gains,
      removedDb:
        10 * Math.log10(Math.max(1e-30, before) / Math.max(1e-30, after)),
    };
  } catch {
    return null;
  }
}

/** The same per-band gains applied to any signal of the take's length (the tests measure the playing and the echo apart). */
export function applyGains(
  signal: ArrayLike<number>,
  gains: Gains,
): Float32Array {
  const { values, frame, hop, bins } = gains;
  return shortTime(
    signal,
    frame,
    hop,
    (m, re, im) => {
      for (let k = 0; k < bins; k++) {
        const g = values[m * bins + k]!;
        re[k] = re[k]! * g;
        im[k] = im[k]! * g;
        if (k > 0 && k < frame / 2) {
          re[frame - k] = re[frame - k]! * g;
          im[frame - k] = im[frame - k]! * g;
        }
      }
    },
    true,
  )!;
}

// ---------- silence at either end of a take ----------

export interface GateOptions {
  /** Kept before the first note (seconds), so its attack isn't cut. */
  preroll?: number;
  /** Kept after the last note goes quiet (seconds): its ring. */
  tail?: number;
  /** Fades at the cut (seconds). */
  fadeIn?: number;
  fadeOut?: number;
  /**
   * When the take has no clear floor (the quiet is under a tenth of it, and the playing is steady),
   * still find the playing: by the loudest window alone (30 dB under it is silence). Off for
   * muting in place; on for cutting a free loop's ends, where a short wait before the press is
   * the usual case.
   */
  byPeak?: boolean;
  /**
   * Never count as playing a window this far under the loudest (a fraction of its RMS; 0.01 is 40 dB).
   * Off for muting in place. On for cutting a free loop's end: in a very quiet room the floor-based
   * threshold sat so low that a faint knock in the wait before the press kept the whole wait
   * (TestFlight 1.0.1 (37)). 40 dB under the loudest moment is far below a note's audible ring.
   */
  minOfPeak?: number;
}

export const GATE_DEFAULTS = {
  preroll: 0.02,
  tail: 0.12,
  fadeIn: 0.005,
  fadeOut: 0.03,
  byPeak: false,
} as const;

const WINDOW_S = 0.01;

/** The take's playing and its noise floor: 10 ms windows' RMS, the quiet one in ten, and the loudest. */
export function levels(data: Float32Array, rate: number) {
  const size = Math.max(1, Math.round(WINDOW_S * rate));
  const count = Math.ceil(data.length / size);
  const rms = new Float32Array(count);
  for (let w = 0; w < count; w++) {
    let sum = 0;
    const end = Math.min(data.length, (w + 1) * size);
    for (let i = w * size; i < end; i++) sum += data[i]! * data[i]!;
    rms[w] = Math.sqrt(sum / Math.max(1, end - w * size));
  }
  const sorted = Float32Array.from(rms).sort();
  const floor = sorted[Math.floor(count * 0.1)] ?? 0;
  const peak = sorted[count - 1] ?? 0;
  return { size, rms, floor, peak };
}

/**
 * Where the playing is in a take: from just before its first note to its last note's ring. A 10 ms
 * window is silence only when it is both within 12 dB of the take's own noise floor and at least
 * 30 dB under the loudest window: when the musician never stops, the "floor" is music, and a dying
 * note must not count as silence (11 December: it muted 0.35 s before the loop came round). Null
 * when there is no clear playing (all noise, or all playing; with `byPeak`, all playing is judged
 * by the loudest window alone).
 */
export function playingSpan(
  data: Float32Array,
  rate: number,
  options: GateOptions = {},
): { start: number; end: number } | null {
  const o = { ...GATE_DEFAULTS, ...options };
  const { size, rms, floor, peak } = levels(data, rate);
  // Nothing stands out from the noise: leave it.
  const clearFloor = peak >= floor * 6;
  if (!(peak > 1e-4) || (!clearFloor && !o.byPeak)) return null;
  // Playing: over 4x the floor, or over 3% of the loudest window (whichever is lower).
  const threshold = Math.max(
    1e-4,
    peak * (o.minOfPeak ?? 0),
    clearFloor ? Math.min(floor * 4, peak * 0.03) : peak * 0.03,
  );
  let first = -1;
  let last = -1;
  for (let w = 0; w < rms.length; w++)
    if (rms[w]! >= threshold) {
      if (first < 0) first = w;
      last = w;
    }
  if (first < 0) return null;
  const start = Math.max(0, first * size - Math.round(o.preroll * rate));
  const end = Math.min(
    data.length,
    (last + 1) * size + Math.round(o.tail * rate),
  );
  return { start, end };
}

/**
 * Silence before the playing and after it (in place), with short fades, keeping the take's length.
 * Returns the span kept, or null when nothing was changed.
 */
export function gateSilence(
  data: Float32Array,
  rate: number,
  options: GateOptions = {},
): { start: number; end: number } | null {
  const o = { ...GATE_DEFAULTS, ...options };
  const span = playingSpan(data, rate, o);
  if (!span || (span.start === 0 && span.end === data.length)) return null;
  const fadeIn = Math.max(1, Math.round(o.fadeIn * rate));
  const fadeOut = Math.max(1, Math.round(o.fadeOut * rate));
  for (let i = 0; i < span.start; i++) data[i] = 0;
  for (let i = 0; i < fadeIn && span.start + i < data.length; i++)
    data[span.start + i] = data[span.start + i]! * (i / fadeIn);
  for (let i = span.end; i < data.length; i++) data[i] = 0;
  for (let i = 0; i < fadeOut && span.end - 1 - i >= 0; i++)
    data[span.end - 1 - i] = data[span.end - 1 - i]! * (i / fadeOut);
  return span;
}

// ---------- one take's whole clean-up ----------

export interface CleanJob {
  take: Float32Array;
  rate: number;
  /** What the speaker played, one pass (cancel its bleed), or null. */
  reference: Float32Array | null;
  /** The part recorded: from this sample of the loop, for this many (more than one pass: sound on sound). Default: one pass. */
  heard?: {
    start: number;
    length: number;
    /** The loop was silent until the recording began (a count-in, or it started with it). */
    silentBefore?: boolean;
    /** Samples the recording was faded over at its ends, its end's fade-out added at its start (looper.ts, SEAM_S). */
    seam?: number;
  };
  trim: boolean;
}

/** What happened to the loop's bleed in one overdub: shown in the debug view, and kept for checking. */
export interface BleedReport {
  /** "cancelled": taken out. "unclear": no clear sound of the loop was found, so the take was left. */
  outcome: "cancelled" | "unclear" | "unsure";
  /** Where the loop's sound landed, ms after the calibrated alignment, and whether that was clear. */
  delayMs: number;
  sure: boolean;
  /** The take was moved earlier by this much (ms), so the loop's sound in it, and the playing, land in time. */
  movedMs?: number;
  /** How far the delay changed during the take (ms), when it did. */
  slipMs?: number;
  /** The subtracted echo, dB relative to the take. */
  echoDb?: number;
  /** Older apps: the fit's check, and the room's length used (ms). */
  fit?: number;
  tailMs?: number;
  /** dB taken out of the take by each stage. */
  linearDb?: number;
  residualDb?: number;
}

export interface CleanAnswer {
  data: Float32Array;
  trimmed: boolean;
  /** Set when the bleed was taken out: how loud it was, dB relative to the take (the loop's sound in it). */
  bleedDb?: number;
  bleed?: BleedReport;
}

const round1 = (value: number) => Math.round(value * 10) / 10;
const powerOf = (values: ArrayLike<number>) => {
  let sum = 0;
  for (let i = 0; i < values.length; i++) sum += values[i]! * values[i]!;
  return Math.max(1e-30, sum);
};
const dbOver = (a: ArrayLike<number>, b: ArrayLike<number>) =>
  round1(10 * Math.log10(powerOf(a) / powerOf(b)));

/** A take this close to the loop's time (seconds) isn't moved. */
const IN_TIME_S = 0.002;
/** Nor one with the loop this faint in it (dB under the take): too little to tell the time by. */
const FAINT_DB = -35;

/**
 * How many times the loop is in the take at each of its `n` samples; undefined for once each. A loop that was
 * silent before the take is heard `delay` samples into it, not from its first.
 */
function passesOf(n: number, heard: CleanJob["heard"], delay: number) {
  const late = heard?.silentBefore ? Math.max(0, Math.round(delay)) : 0;
  if (!heard || (heard.length === n && !late)) return undefined;
  const passes = new Uint16Array(n).fill(Math.floor(heard.length / n));
  for (let i = 0; i < heard.length % n; i++) {
    const at = (heard.start + i) % n;
    passes[at] = passes[at]! + 1;
  }
  for (let i = 0; i < Math.min(late, heard.length); i++) {
    const at = (heard.start + i) % n;
    passes[at] = passes[at]! - 1;
  }
  return passes;
}

/** `reference` out of `take`, and the take moved into time with it; as it was when the loop isn't clearly in it. */
function removeLoop({ take, rate, heard }: CleanJob, reference: Float32Array) {
  const found = findLoop(take, reference, rate);
  const bleed: BleedReport = {
    outcome: "unclear",
    delayMs: round1(((found?.delay ?? 0) / rate) * 1000),
    sure: found?.sure ?? false,
  };
  if (!found?.sure) return { data: take, bleed };
  // Once round from the loop's start: its end is never heard before its start.
  const silentBefore =
    heard?.silentBefore && heard.start === 0 && heard.length <= take.length;
  const seam = (heard?.length === take.length && heard.seam) || 0;
  const echo = fitEcho(take, followed(take, reference, rate, found), rate, {
    passes: passesOf(take.length, heard, found.delay),
    silentBefore,
    seam,
  });
  // The loop sounded before the take as after it: the seam holds it twice, faded in and faded out.
  if (heard && !heard.silentBefore)
    for (let i = 0; i < seam; i++) {
      const at = (heard.start + i) % take.length;
      const { fadeIn, fadeOut } = seamGains(i, seam);
      echo[at] = echo[at]! * (fadeIn + fadeOut);
    }
  let data: Float32Array = take.map((v, i) => v - echo[i]!);
  bleed.outcome = "cancelled";
  bleed.echoDb = dbOver(echo, take);
  bleed.linearDb = dbOver(take, data);
  const residual = suppressResidual(data, echo, rate);
  if (residual) {
    bleed.residualDb = round1(residual.removedDb);
    data = residual.data;
  }
  const slip = Math.max(...found.path) - Math.min(...found.path);
  if (slip > rate * 0.0005) bleed.slipMs = round1((slip / rate) * 1000);
  // The musician played to what they heard, and the microphone heard both: so however late the loop landed,
  // the playing is as late. (That is why the leftover loop was heard as an echo.) The take is one pass of a
  // loop, so what comes before its start belongs at its end, and turning it leaves no seam.
  if (Math.abs(found.delay) > rate * IN_TIME_S && bleed.echoDb > FAINT_DB) {
    const by = ((found.delay % data.length) + data.length) % data.length;
    const moved = new Float32Array(data.length);
    moved.set(data.subarray(by));
    moved.set(data.subarray(0, by), data.length - by);
    data = moved;
    bleed.movedMs = bleed.delayMs;
  }
  return { data, bleed };
}

/** The loop's sound out of the take (when it is clearly there), then the quiet at either end silenced. */
export function cleanTake(job: CleanJob): CleanAnswer {
  const { data, bleed } = job.reference
    ? removeLoop(job, job.reference)
    : { data: job.take, bleed: undefined };
  const trimmed = job.trim ? gateSilence(data, job.rate) !== null : false;
  return {
    data,
    trimmed,
    ...(bleed?.echoDb === undefined ? {} : { bleedDb: bleed.echoDb }),
    ...(bleed ? { bleed } : {}),
  };
}
