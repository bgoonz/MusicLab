/** Small signal tools the bench and the prototypes share. Offline only: nothing here makes a sound. */

const plans = new Map();
function plan(n) {
  let p = plans.get(n);
  if (p) return p;
  const rev = new Uint32Array(n);
  const bits = Math.log2(n);
  for (let i = 0; i < n; i++) {
    let r = 0;
    for (let b = 0; b < bits; b++) if (i & (1 << b)) r |= 1 << (bits - 1 - b);
    rev[i] = r;
  }
  const cos = new Float64Array(n / 2);
  const sin = new Float64Array(n / 2);
  for (let i = 0; i < n / 2; i++) {
    cos[i] = Math.cos((2 * Math.PI * i) / n);
    sin[i] = -Math.sin((2 * Math.PI * i) / n);
  }
  p = { rev, cos, sin };
  plans.set(n, p);
  return p;
}

/** In-place FFT, radix 2 with a table; `inverse` divides by n. */
export function fft(re, im, inverse = false) {
  if (inverse) {
    fft(im, re);
    const s = 1 / re.length;
    for (let i = 0; i < re.length; i++) {
      re[i] *= s;
      im[i] *= s;
    }
    return;
  }
  const n = re.length;
  const { rev, cos, sin } = plan(n);
  for (let i = 0; i < n; i++) {
    const j = rev[i];
    if (j > i) {
      let t = re[i];
      re[i] = re[j];
      re[j] = t;
      t = im[i];
      im[i] = im[j];
      im[j] = t;
    }
  }
  for (let half = 1; half < n; half <<= 1) {
    const step = n / (2 * half);
    for (let start = 0; start < n; start += 2 * half)
      for (let k = 0, w = 0; k < half; k++, w += step) {
        const a = start + k;
        const b = a + half;
        const tr = re[b] * cos[w] - im[b] * sin[w];
        const ti = re[b] * sin[w] + im[b] * cos[w];
        re[b] = re[a] - tr;
        im[b] = im[a] - ti;
        re[a] += tr;
        im[a] += ti;
      }
  }
}

export const pow2 = (n) => 2 ** Math.ceil(Math.log2(Math.max(2, n)));
export const power = (x, a = 0, b = x.length) => {
  let s = 0;
  for (let i = a; i < b; i++) s += x[i] * x[i];
  return s;
};
export const db = (a, b = 1) => 10 * Math.log10(Math.max(1e-30, a) / Math.max(1e-30, b));
export const mod = (a, n) => ((a % n) + n) % n;

/** Linear convolution, the first `count` samples (default: as long as x). */
export function convolve(x, h, count = x.length) {
  const size = pow2(x.length + h.length);
  const re = new Float64Array(size);
  const im = new Float64Array(size);
  re.set(x);
  im.set(h); // two real signals in one transform
  fft(re, im);
  const r = new Float64Array(size);
  const m = new Float64Array(size);
  for (let k = 0; k < size; k++) {
    const j = (size - k) & (size - 1);
    const xr = (re[k] + re[j]) / 2;
    const xi = (im[k] - im[j]) / 2;
    const hr = (im[k] + im[j]) / 2;
    const hi = (re[j] - re[k]) / 2;
    r[k] = xr * hr - xi * hi;
    m[k] = xr * hi + xi * hr;
  }
  fft(r, m, true);
  return r.slice(0, count);
}

/** RBJ biquads. */
export function biquad(x, rate, type, hz, q = 0.707, gainDb = 0) {
  const w = (2 * Math.PI * hz) / rate;
  const c = Math.cos(w);
  const al = Math.sin(w) / (2 * q);
  const A = 10 ** (gainDb / 40);
  let b0, b1, b2, a0, a1, a2;
  if (type === "hp") [b0, b1, b2, a0, a1, a2] = [(1 + c) / 2, -(1 + c), (1 + c) / 2, 1 + al, -2 * c, 1 - al];
  else if (type === "lp") [b0, b1, b2, a0, a1, a2] = [(1 - c) / 2, 1 - c, (1 - c) / 2, 1 + al, -2 * c, 1 - al];
  else [b0, b1, b2, a0, a1, a2] = [1 + al * A, -2 * c, 1 - al * A, 1 + al / A, -2 * c, 1 - al / A];
  const out = new Float64Array(x.length);
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < x.length; i++) {
    const y = (b0 * x[i] + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2) / a0;
    x2 = x1; x1 = x[i]; y2 = y1; y1 = y;
    out[i] = y;
  }
  return out;
}

export function sqrtHann(size) {
  const w = new Float64Array(size);
  for (let i = 0; i < size; i++) w[i] = Math.sqrt(0.5 - 0.5 * Math.cos((2 * Math.PI * i) / size));
  return w;
}

/** Short-time spectra (not circular: zeros before the start and after the end). frames × (frame/2+1). */
export function stft(x, frame, hop) {
  const n = x.length;
  const bins = frame / 2 + 1;
  const pad = frame - hop;
  const frames = Math.ceil((n + pad) / hop);
  const w = sqrtHann(frame);
  const Re = new Float32Array(frames * bins);
  const Im = new Float32Array(frames * bins);
  const re = new Float64Array(frame);
  const im = new Float64Array(frame);
  // Two real frames per transform.
  for (let m = 0; m < frames; m += 2) {
    for (let t = 0; t < frame; t++) {
      const i = m * hop - pad + t;
      const j = i + hop;
      re[t] = i >= 0 && i < n ? x[i] * w[t] : 0;
      im[t] = j >= 0 && j < n ? x[j] * w[t] : 0;
    }
    fft(re, im);
    for (let k = 0; k < bins; k++) {
      const j = (frame - k) & (frame - 1);
      Re[m * bins + k] = (re[k] + re[j]) / 2;
      Im[m * bins + k] = (im[k] - im[j]) / 2;
      if (m + 1 < frames) {
        Re[(m + 1) * bins + k] = (im[k] + im[j]) / 2;
        Im[(m + 1) * bins + k] = (re[j] - re[k]) / 2;
      }
    }
  }
  return { Re, Im, frames, bins, frame, hop, n, pad };
}

/** The signal back from (changed) short-time spectra. */
export function istft({ Re, Im, frames, bins, frame, hop, n, pad }) {
  const w = sqrtHann(frame);
  const out = new Float64Array(n);
  const re = new Float64Array(frame);
  const im = new Float64Array(frame);
  const scale = (2 * hop) / frame;
  for (let m = 0; m < frames; m += 2) {
    const two = m + 1 < frames;
    for (let k = 0; k < bins; k++) {
      const a = m * bins + k;
      const b = a + bins;
      const ar = Re[a], ai = k && k < bins - 1 ? Im[a] : 0;
      const br = two ? Re[b] : 0, bi = two && k && k < bins - 1 ? Im[b] : 0;
      re[k] = ar - bi;
      im[k] = ai + br;
      if (k && k < bins - 1) {
        re[frame - k] = ar + bi;
        im[frame - k] = br - ai;
      }
    }
    fft(re, im, true);
    for (let t = 0; t < frame; t++) {
      const i = m * hop - pad + t;
      if (i >= 0 && i < n) out[i] += re[t] * w[t] * scale;
      const j = i + hop;
      if (j >= 0 && j < n) out[j] += im[t] * w[t] * scale;
    }
  }
  return out;
}

export function random(seed) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 2 ** 32 - 0.5;
  };
}
