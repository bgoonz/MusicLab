/**
 * A PROTOTYPE for docs/proposals/tools/looper-bleed.md: the Looper's looper-bleed.ts (branch
 * claude/looper-airpods-mic-countin-10cf04, as it was late on 28 December 2026) with two additions, each
 * marked "NEW": the room's ring chosen for each take (`chooseFit`), and an earlier pass of the loop heard by
 * the microphone (`heardBefore`, `heardAlone`). It isn't used by the app.
 *
 * The loop's own sound taken out of an overdub recorded on a speaker (28 December 2026, round 4). Bryan:
 * "I'm hearing a lot of the signal from the original recording playing in the background, delayed."
 *
 * The app knows exactly what it played, so three steps find that sound in the take and remove it:
 *
 * 1. `followDelay`: where the loop lands in the take, followed all the way through it, as dynamic time
 *    warping does with one side free. A phone's sound can slip a few milliseconds part of the way, and
 *    one delay for the whole take then cancels only half of it.
 * 2. `fitEcho`: the path from the speaker to the microphone, in each frequency band, by weighted least
 *    squares. Each moment counts by how little else is sounding in that band, judged again after every
 *    round. The fit until round 4 counted all moments alike, so a player louder than the loop drowned it and
 *    it gave up: about 4 dB came out under louder playing, now 15 to 21 (measured in looper-bleed.test.ts).
 *    Weighting a known sound's removal by what is left is the maximum-likelihood method of Kawamura et al.,
 *    "Acoustic object canceller" (EURASIP JASM, 2023).
 * 3. `suppressResidual` (looper-dsp.ts) turns down what no such path explains.
 */
import { fft, pow2 } from "./fft.ts";

const mod = (i: number, n: number) => ((i % n) + n) % n;

function hann(size: number) {
  const w = new Float64Array(size);
  for (let i = 0; i < size; i++)
    w[i] = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / size);
  return w;
}

// ---------- 1. the delay, followed through the take ----------

export interface FollowOptions {
  /** Delays searched (seconds): from before the calibrated alignment to after it. */
  earliest?: number;
  latest?: number;
}

export const FOLLOW_DEFAULTS = { earliest: -0.03, latest: 0.25 } as const;

export interface Followed {
  /** Samples from the calibrated alignment to where the loop was heard, for most of the take. */
  delay: number;
  /** Whether that stands clear of chance. */
  sure: boolean;
  /** How strong the match is, to compare searches. */
  strength: number;
  /** The delay at each of `path.length` even steps through the take. */
  path: Float64Array;
}

/**
 * How far the pooled correlation must stand over its median for the loop to count as found. On simulated
 * phones it was 78 or more with the loop up to 40 dB under the playing, and 17 or less with no loop in the
 * take but a part that doubles it; between them the take is left as recorded.
 */
const SURE = 40;
/** How far from the main delay it is followed (seconds). */
const REACH_S = 0.012;
/** What a change costs, in correlation peaks: any slip at once, and each sample of slow drift. */
const SLIP_COST = 1.5;
const DRIFT_COST = 0.02;
/** The fastest drift followed (samples per step). */
const DRIFT = 3;

/**
 * Where the loop's sound lands in the take. Each stretch is correlated with the loop, both whitened band by
 * band, so neither a held note nor a loud player decides it. Pooled over the take that gives the delay (the
 * earliest clear peak: the direct sound comes before the room's); then the best path through the stretches,
 * where a change has to earn its cost, gives any drift or slip. Null when they can't be compared.
 */
export function followDelay(
  take: Float32Array,
  loop: Float32Array,
  rate: number,
  options: FollowOptions = {},
): Followed | null {
  const { earliest, latest } = { ...FOLLOW_DEFAULTS, ...options };
  const n = take.length;
  if (n !== loop.length || n < rate * 0.25) return null;
  const size = pow2(rate * 0.3);
  const low = Math.round(earliest * rate);
  const lags = Math.round((latest - earliest) * rate) + 1;
  // The loop is read this much earlier, so the lags searched sit in the middle of the frame.
  const middle = low + (lags >> 1);
  const steps = Math.max(4, Math.round(n / (rate * 0.08)));
  const window = hann(size);
  // Where a phone's speaker sounds.
  const from = Math.max(8, Math.round((250 * size) / rate));
  const bands = Math.min(size / 2 - 8, Math.round((9000 * size) / rate)) - from;
  const crossRe = new Float32Array(steps * bands);
  const crossIm = new Float32Array(steps * bands);
  const re = new Float64Array(size);
  const im = new Float64Array(size);
  const loopPower = new Float64Array(size / 2);
  const takePower = new Float64Array(size / 2);
  const near = 6;
  for (let m = 0; m < steps; m++) {
    const start = Math.round((m * n) / steps) - size / 2;
    for (let i = 0; i < size; i++) {
      re[i] = loop[mod(start + i - middle, n)]! * window[i]!;
      im[i] = take[mod(start + i, n)]! * window[i]!;
    }
    fft(re, im);
    // Two real signals in one transform: their spectra are its even and odd parts.
    for (let k = 1; k < size / 2; k++) {
      const xr = (re[k]! + re[size - k]!) / 2;
      const xi = (im[k]! - im[size - k]!) / 2;
      const yr = (im[k]! + im[size - k]!) / 2;
      const yi = (re[size - k]! - re[k]!) / 2;
      loopPower[k] = xr * xr + xi * xi;
      takePower[k] = yr * yr + yi * yi;
      const at = m * bands + k - from;
      if (k < from || k >= from + bands) continue;
      crossRe[at] = xr * yr + xi * yi;
      crossIm[at] = xr * yi - xi * yr;
    }
    // Summed afresh for each band: a running sum's rounding can end up under nothing beside a loud note.
    for (let k = from; k < from + bands; k++) {
      let x = 0;
      let y = 0;
      for (let j = k - near; j < k + near; j++) {
        x += loopPower[j]!;
        y += takePower[j]!;
      }
      const at = m * bands + k - from;
      const gain = 1 / Math.sqrt(x * y + 1e-20);
      crossRe[at] = crossRe[at]! * gain;
      crossIm[at] = crossIm[at]! * gain;
    }
  }
  // Each step's correlation over about half a second round it.
  const score = new Float32Array(steps * lags);
  const pooled = new Float64Array(lags);
  for (let m = 0; m < steps; m++) {
    re.fill(0);
    im.fill(0);
    for (let j = -3; j <= 3; j++) {
      const share = 1 - Math.abs(j) / 4;
      const row = mod(m + j, steps) * bands;
      for (let i = 0; i < bands; i++) {
        re[from + i] = re[from + i]! + share * crossRe[row + i]!;
        im[from + i] = im[from + i]! + share * crossIm[row + i]!;
      }
    }
    fft(re, im, true);
    for (let l = 0; l < lags; l++) {
      const value = Math.abs(re[mod(low - middle + l, size)]!);
      score[m * lags + l] = value;
      pooled[l] = pooled[l]! + value * value;
    }
  }
  // Pooled over 0.6 ms, as a drifting delay smears its peak.
  const smear = Math.max(1, Math.round(rate * 0.0003));
  const peaks = new Float64Array(lags);
  for (let l = 0; l < lags; l++)
    for (
      let j = Math.max(0, l - smear);
      j <= Math.min(lags - 1, l + smear);
      j++
    )
      peaks[l] = peaks[l]! + pooled[j]!;
  let tallest = 0;
  for (const value of peaks) tallest = Math.max(tallest, value);
  if (!(tallest > 0)) return null;
  let main = peaks.findIndex((value) => value >= tallest * 0.5);
  while (main + 1 < lags && peaks[main + 1]! > peaks[main]!) main++;
  const typical = Float64Array.from(peaks).sort()[lags >> 1]!;

  const reach = Math.round(REACH_S * rate);
  const first = Math.max(0, main - reach);
  const width = Math.min(lags, main + reach + 1) - first;
  let top = 0;
  for (let m = 0; m < steps; m++)
    for (let l = 0; l < width; l++)
      top = Math.max(top, score[m * lags + first + l]!);
  let best = new Float64Array(width);
  const back = new Int32Array(steps * width);
  const highest = (values: Float64Array) => {
    let at = 0;
    for (let l = 1; l < width; l++) if (values[l]! > values[at]!) at = l;
    return at;
  };
  for (let m = 0; m < steps; m++) {
    const next = new Float64Array(width);
    const other = highest(best);
    for (let l = 0; l < width; l++) {
      let value = best[other]! - SLIP_COST;
      let came = other;
      const end = Math.min(width - 1, l + DRIFT);
      for (let j = Math.max(0, l - DRIFT); j <= end; j++) {
        const stay = best[j]! - DRIFT_COST * Math.abs(l - j);
        if (stay > value) {
          value = stay;
          came = j;
        }
      }
      next[l] = value + score[m * lags + first + l]! / top;
      back[m * width + l] = came;
    }
    best = next;
  }
  const path = new Float64Array(steps);
  for (let m = steps - 1, l = highest(best); m >= 0; m--) {
    path[m] = low + first + l;
    l = back[m * width + l]!;
  }
  return {
    delay: Float64Array.from(path).sort()[steps >> 1]!,
    sure: tallest > typical * SURE,
    strength: tallest,
    path,
  };
}

/** Where the loop is looked for (seconds after the calibrated alignment). */
const SEARCHES = [
  [FOLLOW_DEFAULTS.earliest, FOLLOW_DEFAULTS.latest],
  [0.2, 0.48],
  [0.43, 0.71],
] as const;

/**
 * `followDelay` over every delay an output can have, in three searches: one long one would leave too little of
 * each stretch to compare. A loop with a steady beat also matches itself a beat away, more weakly, so the
 * strongest counts, and of two about as strong the earlier.
 */
export function findLoop(
  take: Float32Array,
  loop: Float32Array,
  rate: number,
): Followed | null {
  const found = SEARCHES.map(([earliest, latest]) =>
    followDelay(take, loop, rate, { earliest, latest }),
  );
  const strongest = Math.max(0, ...found.map((each) => each?.strength ?? 0));
  return (
    found.find((each) => each?.sure && each.strength >= strongest / 2) ??
    found[0]!
  );
}

/** The moment between two steps when the delay slipped: where the two fit the take best on either side. */
function slipAt(
  take: Float32Array,
  loop: Float32Array,
  from: number,
  to: number,
  before: number,
  after: number,
) {
  const n = take.length;
  // Differences of differences: a slip shows in the detail, not in the held notes.
  const detail = (x: Float32Array, i: number) =>
    x[mod(i, n)]! - 2 * x[mod(i - 1, n)]! + x[mod(i - 2, n)]!;
  const block = 64;
  let sum = 0;
  let most = 0;
  let at = (from + to) >> 1;
  for (let start = from; start < to; start += block) {
    let fits = 0;
    let power = 1e-12;
    for (let i = start; i < Math.min(to, start + block); i++) {
      const heard = detail(take, i);
      const was = detail(loop, i - Math.round(before));
      const is = detail(loop, i - Math.round(after));
      fits += heard * (was - is);
      power += heard * heard;
    }
    // A loud player's moments count for less.
    sum += fits / power;
    if (sum > most) {
      most = sum;
      at = start + block;
    }
  }
  return at;
}

/** The loop as it landed in the take: each moment at the delay followed there. */
export function followed(
  take: Float32Array,
  loop: Float32Array,
  rate: number,
  { path }: Followed,
): Float32Array {
  const n = loop.length;
  const steps = path.length;
  const edge = (m: number) => Math.round((m * n) / steps);
  const slip = rate * 0.0005;
  const delays = new Float32Array(n);
  const slips: number[] = [];
  for (let m = 0; m < steps; m++) {
    const here = path[m]!;
    // The last step holds its delay: the loop's start wasn't heard after its end in this take.
    const change = path[Math.min(steps - 1, m + 1)]! - here;
    if (Math.abs(change) > slip) {
      slips.push(m);
      delays.fill(here, edge(m), edge(m + 1));
    } else
      for (let i = edge(m); i < edge(m + 1); i++)
        delays[i] = here + (change * (i - edge(m))) / (edge(m + 1) - edge(m));
  }
  // Each stretch was half a second long, so a slip can be a few steps from where the path shows it.
  const around = Math.round((4 * n) / steps);
  for (const m of slips) {
    const from = edge(m);
    const to = edge(m + 1);
    const [before, after] = [path[m]!, path[m + 1]!];
    const at = slipAt(
      take,
      loop,
      Math.max(0, from - around),
      Math.min(n, to + around),
      before,
      after,
    );
    if (at < to) delays.fill(after, at, to);
    else delays.fill(before, to, at);
  }
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const place = i - delays[i]!;
    const whole = Math.floor(place);
    const part = place - whole;
    out[i] =
      loop[mod(whole, n)]! * (1 - part) + loop[mod(whole + 1, n)]! * part;
  }
  return out;
}

// ---------- 2. the path to the microphone, fitted and subtracted ----------

export interface FitOptions {
  /** Frames of this long (seconds) or a little more: long, so a band needs only a few of them for the room. */
  frame?: number;
  /** How many frames cover each moment; by default 4, or 2 in a long loop, where there is plenty to learn from. */
  overlap?: number;
  /** How much of the room's ring is fitted (seconds). */
  tail?: number;
  rounds?: number;
  /** The highest band fitted (Hz). */
  top?: number;
  /** How many passes were recorded at each sample of the loop (default 1): the loop is in the take as often. */
  passes?: Uint8Array;
  /** The loop was silent until the take began (a count-in), so nothing of its end rings on into the start. */
  silentBefore?: boolean;
  /** Samples at the end that were never recorded: nothing is learned from them. */
  unheard?: number;
  /**
   * NEW. Samples of the app's seam (SEAM_S in looper.ts): a take fades in over this long, and what is heard for this
   * long after its end is faded out and added at its start. On a speaker that is the loop's ending.
   */
  seam?: number;
  /** NEW. The microphone's sound of an earlier pass of the same loop, with nobody playing (`heardAlone`). */
  heardBefore?: Float32Array;
  /** NEW, for `chooseFit`: look at every `stride`-th band, and report how well each half predicts the other. */
  stride?: number;
  onCheck?: (left: number) => void;
}

export const FIT_DEFAULTS = {
  frame: 0.1,
  tail: 0.09,
  rounds: 8,
  top: 24_000,
} as const;

/** One pass of a loop as overlapping spectra, bands under `bands` only, frame by frame. */
interface Frames {
  re: Float32Array;
  im: Float32Array;
}

/**
 * A phone's speaker isn't a straight wire: it turns loud moments down, and it distorts. Copies of the loop
 * that behave so are fitted beside it, each with a few of its own weights: the loop times its own loudness,
 * its square and its cube.
 */
function speakerCopies(loop: Float32Array, rate: number): Float32Array[] {
  const loudness = new Float32Array(loop.length);
  let level = 0;
  // Twice round, so the start knows the end.
  for (let pass = 0; pass < 2; pass++)
    for (let i = 0; i < loop.length; i++) {
      const size = Math.abs(loop[i]!);
      level += (size - level) / (rate * (size > level ? 0.005 : 0.12));
      loudness[i] = level;
    }
  let mean = 0;
  for (const value of loudness) mean += value / loop.length;
  return [
    loop.map((v, i) => v * (loudness[i]! - mean)),
    loop.map((v) => v * v),
    loop.map((v) => v * v * v),
  ];
}

/**
 * Solve A·x = b for a Hermitian positive A (its lower half, `size` × `size`, real and imaginary parts
 * interleaved), in place: b becomes x, A its Cholesky factor. `spread` receives the diagonal of A's inverse,
 * how unsure each weight is.
 */
function solve(
  A: Float64Array,
  b: Float64Array,
  size: number,
  spread: Float64Array,
) {
  for (let j = 0; j < size; j++) {
    let pivot = A[2 * (j * size + j)]!;
    for (let q = 0; q < 2 * j; q++) pivot -= A[2 * j * size + q]! ** 2;
    pivot = Math.sqrt(Math.max(pivot, 1e-300));
    A[2 * (j * size + j)] = pivot;
    for (let i = j + 1; i < size; i++) {
      const at = 2 * (i * size + j);
      let r = A[at]!;
      let s = A[at + 1]!;
      for (let q = 0; q < j; q++) {
        const ar = A[2 * (i * size + q)]!;
        const ai = A[2 * (i * size + q) + 1]!;
        const br = A[2 * (j * size + q)]!;
        const bi = A[2 * (j * size + q) + 1]!;
        r -= ar * br + ai * bi;
        s -= ai * br - ar * bi;
      }
      A[at] = r / pivot;
      A[at + 1] = s / pivot;
    }
  }
  /** Forward through the factor, from row `first`. */
  const forward = (x: Float64Array, first: number) => {
    for (let i = first; i < size; i++) {
      let r = x[2 * i]!;
      let s = x[2 * i + 1]!;
      for (let q = first; q < i; q++) {
        const ar = A[2 * (i * size + q)]!;
        const ai = A[2 * (i * size + q) + 1]!;
        r -= ar * x[2 * q]! - ai * x[2 * q + 1]!;
        s -= ar * x[2 * q + 1]! + ai * x[2 * q]!;
      }
      const pivot = A[2 * (i * size + i)]!;
      x[2 * i] = r / pivot;
      x[2 * i + 1] = s / pivot;
    }
  };
  forward(b, 0);
  for (let i = size - 1; i >= 0; i--) {
    let r = b[2 * i]!;
    let s = b[2 * i + 1]!;
    for (let q = i + 1; q < size; q++) {
      const ar = A[2 * (q * size + i)]!;
      const ai = -A[2 * (q * size + i) + 1]!;
      r -= ar * b[2 * q]! - ai * b[2 * q + 1]!;
      s -= ar * b[2 * q + 1]! + ai * b[2 * q]!;
    }
    const pivot = A[2 * (i * size + i)]!;
    b[2 * i] = r / pivot;
    b[2 * i + 1] = s / pivot;
  }
  const column = new Float64Array(2 * size);
  for (let c = 0; c < size; c++) {
    column.fill(0);
    column[2 * c] = 1;
    forward(column, c);
    let sum = 0;
    for (let i = 2 * c; i < 2 * size; i++) sum += column[i]! ** 2;
    spread[c] = sum;
  }
}

/** A loop this long (seconds) is fitted with fewer frames, or a minute of it would take a phone too long. */
const LONG_S = 12;
/** Frames overlap, so each is worth this much of a new one. */
const TRUST = 0.4;

/**
 * The sound of `loop` (as it landed: `followed`) in `take`, one pass of each. In each band the echo is a
 * weighted sum of the loop's last few frames; the weights are the likeliest ones given how loud everything
 * else is at each moment (judged again each round from what is left) and how large the weights of
 * neighbouring bands are. With nothing of the loop in the take the weights shrink to nothing, so a take
 * without bleed stays as it is.
 */
export function fitEcho(
  take: Float32Array,
  loop: Float32Array,
  rate: number,
  options: FitOptions = {},
): Float32Array {
  const o = { ...FIT_DEFAULTS, ...options };
  const n = take.length;
  const size = pow2(rate * o.frame);
  if (o.silentBefore) {
    // The frames go round the loop. With a stretch of silence after the take, as long as the fit looks back,
    // what comes round to its start is silence, as it was in the room.
    const unheard = Math.ceil(1.4 * (size + o.tail * rate));
    const longer = (x: Float32Array) => {
      const out = new Float32Array(n + unheard);
      out.set(x);
      return out;
    };
    const passes = new Uint8Array(n + unheard).fill(1);
    if (o.passes) passes.set(o.passes);
    const played = longer(loop);
    // What the seam holds: the loop's ending, still arriving just past the take's end.
    const seam = o.seam ?? 0;
    if (seam)
      for (let i = 0; i < Math.min(n, unheard) && o.passes?.[i] === 0; i++)
        played[n + i] = loop[i]!;
    const echo = fitEcho(longer(take), played, rate, {
      ...options,
      seam: 0,
      silentBefore: false,
      passes,
      unheard,
      heardBefore: o.heardBefore && longer(o.heardBefore),
    });
    const turn = Math.PI / 2;
    for (let i = 0; i < seam; i++)
      echo[i] =
        echo[i]! * Math.sin((i / seam) * turn) +
        echo[n + i]! * Math.cos(((i + 1) / seam) * turn);
    return echo.slice(0, n);
  }
  const overlap = o.overlap ?? (n > rate * LONG_S ? 2 : 4);
  const frames = Math.max(8, Math.round((n * overlap) / size));
  const stride = Math.max(1, o.stride ?? 1);
  const bands = Math.floor(
    Math.min(size / 2, Math.round((o.top * size) / rate)) / stride,
  );
  const window = hann(size);
  const startOf = (m: number) => Math.round((m * n) / frames);
  const re = new Float64Array(size);
  const im = new Float64Array(size);
  const spectra = (x: Float32Array): Frames => {
    const out = {
      re: new Float32Array(frames * bands),
      im: new Float32Array(frames * bands),
    };
    for (let m = 0; m < frames; m++) {
      for (let i = 0; i < size; i++) {
        re[i] = x[(startOf(m) + i) % n]! * window[i]!;
        im[i] = 0;
      }
      fft(re, im);
      for (let k = 0; k < bands; k++) {
        out.re[m * bands + k] = re[k * stride]!;
        out.im[m * bands + k] = im[k * stride]!;
      }
    }
    return out;
  };
  const powerOf = ({ re, im }: Frames) => {
    let sum = 0;
    for (let i = 0; i < re.length; i++) sum += re[i]! ** 2 + im[i]! ** 2;
    return sum / re.length;
  };
  const heard = spectra(take);
  const loudness = powerOf(heard);

  // What the echo is built from: each copy now and in the frames before, at a common size.
  const ring = Math.max(1, Math.round((o.tail * rate * frames) / n));
  const parts: { from: Frames; ago: number; scale: number }[] = [];
  for (const [i, copy] of [loop, ...speakerCopies(loop, rate)].entries()) {
    const { passes } = o;
    const from = spectra(passes ? copy.map((v, j) => v * passes[j]!) : copy);
    const power = powerOf(from);
    for (let ago = 0; ago <= (i === 0 ? ring : 1); ago++)
      parts.push({ from, ago, scale: power > 0 ? 1 / Math.sqrt(power) : 0 });
  }
  if (o.heardBefore) {
    const from = spectra(o.heardBefore);
    const power = powerOf(from);
    parts.push({ from, ago: 0, scale: power > 0 ? 1 / Math.sqrt(power) : 0 });
  }
  const count = parts.length;
  const weights = new Float64Array(bands * count * 2);
  const spread = new Float64Array(bands * count);
  const expected = new Float64Array(bands * count).fill(loudness);
  const other = new Float32Array(frames * bands);
  const echoRe = new Float32Array(frames * bands);
  const echoIm = new Float32Array(frames * bands);
  const doubt = new Float32Array(frames * bands);
  const across = new Float32Array(frames * bands);

  /**
   * How loud everything but the loop is: what is left, smoothed over a frame and two bands each way, plus
   * how unsure the echo is there. Without that a part that doubles the loop is taken for it, more each round.
   */
  const listen = () => {
    for (let m = 0; m < frames; m++)
      for (let k = 0; k < bands; k++) {
        const low = Math.max(0, k - 2);
        const high = Math.min(bands - 1, k + 2);
        let sum = 0;
        for (let i = m * bands + low; i <= m * bands + high; i++)
          sum +=
            (heard.re[i]! - echoRe[i]!) ** 2 +
            (heard.im[i]! - echoIm[i]!) ** 2 +
            doubt[i]!;
        across[m * bands + k] = sum / (high - low + 1);
      }
    for (let m = 0; m < frames; m++) {
      const before = mod(m - 1, frames) * bands;
      const after = mod(m + 1, frames) * bands;
      for (let k = 0; k < bands; k++)
        other[m * bands + k] =
          (across[before + k]! + across[m * bands + k]! + across[after + k]!) /
            3 +
          loudness * 1e-7;
    }
  };

  const partRe = new Float64Array(frames * count);
  const partIm = new Float64Array(frames * count);
  const A = new Float64Array(count * count * 2);
  const b = new Float64Array(count * 2);
  const unsure = new Float64Array(count);
  // NEW. The halves are every other quarter of the take, so each has some of its start and some of its end.
  const halfOf = (m: number) => Math.floor((4 * m) / frames) % 2;
  /** Fit band `k`, from every frame or only those of one `half` (the other is then what it predicts). */
  const fitBand = (k: number, half?: 0 | 1) => {
    for (const [p, { from, ago, scale }] of parts.entries())
      for (let m = 0; m < frames; m++) {
        const at = mod(m - ago, frames) * bands + k;
        partRe[m * count + p] = from.re[at]! * scale;
        partIm[m * count + p] = from.im[at]! * scale;
      }
    A.fill(0);
    b.fill(0);
    for (let m = 0; m < frames; m++) {
      if (startOf(m) >= n - (o.unheard ?? 0)) continue;
      if (half !== undefined && halfOf(m) !== half) continue;
      const weight = TRUST / other[m * bands + k]!;
      const yr = heard.re[m * bands + k]!;
      const yi = heard.im[m * bands + k]!;
      for (let p = 0; p < count; p++) {
        const r = partRe[m * count + p]! * weight;
        const s = partIm[m * count + p]! * weight;
        b[2 * p] = b[2 * p]! + r * yr + s * yi;
        b[2 * p + 1] = b[2 * p + 1]! + r * yi - s * yr;
        for (let q = 0; q <= p; q++) {
          const at = 2 * (p * count + q);
          const u = partRe[m * count + q]!;
          const v = partIm[m * count + q]!;
          A[at] = A[at]! + r * u + s * v;
          A[at + 1] = A[at + 1]! + r * v - s * u;
        }
      }
    }
    for (let p = 0; p < count; p++) {
      const at = 2 * (p * count + p);
      A[at] = A[at]! + 1 / expected[k * count + p]!;
    }
    solve(A, b, count, unsure);
    weights.set(b, k * count * 2);
    spread.set(unsure, k * count);
    for (let m = 0; m < frames; m++) {
      if (half !== undefined && halfOf(m) === half) continue;
      let r = 0;
      let s = 0;
      let d = 0;
      for (let p = 0; p < count; p++) {
        const u = partRe[m * count + p]!;
        const v = partIm[m * count + p]!;
        r += u * b[2 * p]! - v * b[2 * p + 1]!;
        s += u * b[2 * p + 1]! + v * b[2 * p]!;
        d += (u * u + v * v) * unsure[p]!;
      }
      echoRe[m * bands + k] = r;
      echoIm[m * bands + k] = s;
      doubt[m * bands + k] = d;
    }
  };
  /** How large each weight is likely to be: what its neighbours in frequency (within 90 Hz) came to. */
  const near = Math.max(2, Math.round((90 * size) / rate / stride));
  const expect = () => {
    for (let k = 0; k < bands; k++)
      for (let p = 0; p < count; p++) {
        const low = Math.max(0, k - near);
        const high = Math.min(bands - 1, k + near);
        let sum = 0;
        for (let j = low; j <= high; j++) {
          const at = j * count + p;
          sum +=
            weights[2 * at]! ** 2 + weights[2 * at + 1]! ** 2 + spread[at]!;
        }
        expected[k * count + p] = Math.max(
          sum / (high - low + 1),
          loudness * 1e-9,
        );
      }
  };
  for (let round = 0; round < o.rounds; round++) {
    if (round) expect();
    listen();
    for (let k = 0; k < bands; k++) fitBand(k);
  }

  if (o.onCheck) {
    // How likely each half is, given what the other taught: the mean log of what was left.
    for (let k = 0; k < bands; k++) {
      fitBand(k, 0);
      fitBand(k, 1);
    }
    let left = 0;
    let of = 0;
    for (let m = 0; m < frames; m++) {
      if (startOf(m) >= n - (o.unheard ?? 0)) continue;
      for (let k = 2; k < bands; k++) {
        const at = m * bands + k;
        const r = heard.re[at]! - echoRe[at]!;
        const i = heard.im[at]! - echoIm[at]!;
        left += Math.log(r * r + i * i + loudness * 1e-6);
        of++;
      }
    }
    o.onCheck(left / of);
    return new Float32Array(n);
  }

  const echo = new Float32Array(n);
  const cover = new Float32Array(n);
  for (let m = 0; m < frames; m++) {
    re.fill(0);
    im.fill(0);
    re.set(echoRe.subarray(m * bands, (m + 1) * bands));
    im.set(echoIm.subarray(m * bands, (m + 1) * bands));
    im[0] = 0;
    for (let k = 1; k < bands; k++) {
      re[size - k] = re[k]!;
      im[size - k] = -im[k]!;
    }
    fft(re, im, true);
    for (let i = 0; i < size; i++) {
      const at = (startOf(m) + i) % n;
      echo[at] = echo[at]! + re[i]! * window[i]!;
      cover[at] = cover[at]! + window[i]! ** 2;
    }
  }
  return echo.map((v, i) => v / Math.max(1e-9, cover[i]!));
}

/** NEW. The room's ring to fit: the length whose fit on one half of the take best predicts the other half. */
export function chooseFit(
  take: Float32Array,
  loop: Float32Array,
  rate: number,
  options: FitOptions = {},
  tails: readonly number[] = [0.045, 0.2, 0.45],
): FitOptions {
  let best = options;
  let least = Infinity;
  for (const tail of tails)
    fitEcho(take, loop, rate, {
      ...options,
      heardBefore: undefined,
      tail,
      stride: 16,
      rounds: 4,
      onCheck: (left) => {
        if (left >= least) return;
        least = left;
        best = { ...options, tail };
      },
    });
  return best;
}

/** How much of any half second of an earlier pass may be something other than the loop (dB). */
const QUIET_DB = -13;

/**
 * NEW. Whether an earlier pass was the loop alone: with the loop taken out of it, no half second may keep more
 * than `QUIET_DB`. Somebody playing over it would otherwise be subtracted from the take. It can be judged
 * while the take is still being recorded. `options`: `silentBefore` and `passes`, if that pass began from silence.
 */
export function heardAlone(
  pass: Float32Array,
  loop: Float32Array,
  rate: number,
  options: FitOptions = {},
): boolean {
  const echo = fitEcho(pass, loop, rate, { ...options, tail: 0.2 });
  const step = Math.round(rate / 2);
  let mean = 0;
  for (const value of echo) mean += (value * value) / echo.length;
  for (let from = 0; from + step <= pass.length; from += step) {
    let left = 0;
    for (let i = from; i < from + step; i++)
      left += (pass[i]! - echo[i]!) ** 2 / step;
    if (left > mean * 10 ** (QUIET_DB / 10)) return false;
  }
  return true;
}
