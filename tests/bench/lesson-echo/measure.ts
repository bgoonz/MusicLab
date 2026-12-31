import { fft } from "../../../apps/web/src/sandbox/looper/looper-fft";

/** Two powers in dB. */
export const ratio = (a: number, b: number) =>
  10 * Math.log10((a + 1e-14) / (b + 1e-14));
/**
 * How far under the playing the change to it is (dB), by loudness in each short moment and band, so a filter
 * bank's harmless shift of phase doesn't count; and how much of the playing's loudness was lost where it sounds.
 */
export function harm(out: Float32Array, clean: Float32Array, from = 0) {
  const n = clean.length;
  let [best, shift] = [0, 0];
  for (let d = 0; d <= 960; d += 2) {
    let xy = 0;
    for (let i = from; i < n - 960; i += 7) xy += out[i + d]! * clean[i]!;
    if (xy > best) [best, shift] = [xy, d];
  }
  const size = 2048;
  let [change, whole, kept] = [0, 0, 0];
  const re = new Float64Array(size);
  const im = new Float64Array(size);
  for (let at = from; at + size + 960 < n; at += size / 2) {
    for (let i = 0; i < size; i++) {
      const w = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / size);
      re[i] = clean[at + i]! * w;
      im[i] = out[at + shift + i]! * w;
    }
    fft(re, im);
    for (let k = 4; k < size / 2; k++) {
      const c = Math.hypot(re[k]! + re[size - k]!, im[k]! - im[size - k]!) / 2;
      const o = Math.hypot(im[k]! + im[size - k]!, re[size - k]! - re[k]!) / 2;
      change += (o - c) ** 2;
      whole += c * c;
      kept += Math.min(o, c) ** 2;
    }
  }
  return { under: ratio(whole, change), level: ratio(kept, whole) };
}
