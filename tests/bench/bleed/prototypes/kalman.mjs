/**
 * The classic rival: a partitioned-block frequency-domain adaptive Kalman filter (Enzner & Vary 2006;
 * partitioned as in Kuech et al. 2014). It follows the path as it goes, judging double talk by itself.
 * Offline it may go over the take several times, carrying on with what it learned.
 */
import { fft } from "../dsp.mjs";

export function kalmanEcho(take, loop, { delay = 0, block = 1024, parts = 12, passes = 3, forget = 0.9998 } = {}) {
  const n = take.length;
  const size = 2 * block;
  const bins = block + 1;
  const lead = 96;
  const X = (i) => (i - delay + lead >= 0 && i - delay + lead < n ? loop[i - delay + lead] : 0);
  const blocks = Math.ceil(n / block);
  const xr = [], xi = [];
  for (let b = 0; b < blocks; b++) {
    const re = new Float64Array(size), im = new Float64Array(size);
    for (let t = 0; t < size; t++) re[t] = X((b - 1) * block + t);
    fft(re, im);
    xr.push(re.slice(0, bins));
    xi.push(im.slice(0, bins));
  }
  const none = new Float64Array(bins);
  const hr = Array.from({ length: parts }, () => new Float64Array(bins));
  const hi = Array.from({ length: parts }, () => new Float64Array(bins));
  const P = Array.from({ length: parts }, (_, p) => new Float64Array(bins).fill(0.1 * 0.6 ** p));
  const noise = new Float64Array(bins).fill(0);
  const echo = new Float64Array(n);
  const re = new Float64Array(size), im = new Float64Array(size);
  for (let pass = 0; pass < passes; pass++)
    for (let b = 0; b < blocks; b++) {
      re.fill(0); im.fill(0);
      for (let p = 0; p < parts; p++) {
        const u = b - p >= 0 ? xr[b - p] : none, v = b - p >= 0 ? xi[b - p] : none;
        for (let k = 0; k < bins; k++) {
          re[k] += u[k] * hr[p][k] - v[k] * hi[p][k];
          im[k] += u[k] * hi[p][k] + v[k] * hr[p][k];
        }
      }
      for (let k = 1; k < block; k++) { re[size - k] = re[k]; im[size - k] = -im[k]; }
      fft(re, im, true);
      const er = new Float64Array(size), ei = new Float64Array(size);
      for (let t = 0; t < block; t++) {
        const i = b * block + t;
        if (i >= n) break;
        echo[i] = re[block + t];
        er[block + t] = take[i] - re[block + t];
      }
      fft(er, ei);
      const gainBase = new Float64Array(bins);
      for (let k = 0; k < bins; k++) {
        const e = er[k] ** 2 + ei[k] ** 2;
        noise[k] = noise[k] ? 0.7 * noise[k] + 0.3 * e : e;
        let s = 0;
        for (let p = 0; p < parts && p <= b; p++) s += (xr[b - p][k] ** 2 + xi[b - p][k] ** 2) * P[p][k];
        gainBase[k] = 1 / (0.5 * s + noise[k] + 1e-9);
      }
      for (let p = 0; p < parts && p <= b; p++) {
        const u = xr[b - p], v = xi[b - p];
        re.fill(0); im.fill(0);
        for (let k = 0; k < bins; k++) {
          const g = P[p][k] * gainBase[k];
          re[k] = g * (u[k] * er[k] + v[k] * ei[k]);
          im[k] = g * (u[k] * ei[k] - v[k] * er[k]);
          const h2 = hr[p][k] ** 2 + hi[p][k] ** 2;
          P[p][k] = forget ** 2 * (1 - 0.5 * g * (u[k] ** 2 + v[k] ** 2)) * P[p][k] + (1 - forget ** 2) * h2;
        }
        for (let k = 1; k < block; k++) { re[size - k] = re[k]; im[size - k] = -im[k]; }
        im[0] = im[block] = 0;
        fft(re, im, true);
        for (let t = block; t < size; t++) re[t] = 0;
        im.fill(0);
        fft(re, im);
        for (let k = 0; k < bins; k++) { hr[p][k] += re[k]; hi[p][k] += im[k]; }
      }
    }
  return echo;
}
