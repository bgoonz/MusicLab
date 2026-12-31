/**
 * A linear echo canceller for the bench: a partitioned frequency-domain adaptive filter over a rolling copy
 * of what was played, with a second, slower filter that only takes over the learning one's weights when they
 * have proved better (two paths, as Ochiai 1977 and SpeexDSP's mdf.c), and nothing else: no suppression.
 * Written from the published method, not from anyone's code. Not used by the app.
 */
import { fft } from "../../../apps/web/src/sandbox/looper/looper-fft";

export interface Options {
  /** Samples a block, and so the delay it adds to the outgoing sound. */
  block?: number;
  /** Echo path covered (samples), counted from `delay`. */
  tail?: number;
  /** Known delay before the echo path starts (samples). */
  delay?: number;
  step?: number;
}

export function cancel(
  mic: Float32Array,
  played: Float32Array,
  { block = 256, tail = 9600, delay = 0, step = 0.5 }: Options = {},
): Float32Array {
  const size = block * 2;
  const parts = Math.ceil(tail / block);
  const out = new Float32Array(mic.length);
  const zeros = () =>
    Array.from({ length: parts }, () => new Float64Array(size));
  const [xr, xi, wr, wi, vr, vi] = [
    zeros(),
    zeros(),
    zeros(),
    zeros(),
    zeros(),
    zeros(),
  ];
  const power = new Float64Array(size).fill(1e-6);
  const er = new Float64Array(size);
  const ei = new Float64Array(size);
  const yr = new Float64Array(size);
  const yi = new Float64Array(size);
  let [learning, trusted, input] = [0, 0, 0];
  let wins = 0;
  let turn = 0;
  const estimate = (r: Float64Array[], i: Float64Array[], head: number) => {
    yr.fill(0);
    yi.fill(0);
    for (let p = 0; p < parts; p++) {
      const [a, b, c, d] = [
        xr[(head + p) % parts]!,
        xi[(head + p) % parts]!,
        r[p]!,
        i[p]!,
      ];
      for (let k = 0; k <= block; k++) {
        yr[k]! += a[k]! * c[k]! - b[k]! * d[k]!;
        yi[k]! += a[k]! * d[k]! + b[k]! * c[k]!;
      }
    }
    for (let k = 1; k < block; k++) {
      yr[size - k] = yr[k]!;
      yi[size - k] = -yi[k]!;
    }
    fft(yr, yi, true);
  };
  let head = 0;
  for (let start = 0; start + block <= mic.length; start += block) {
    head = (head + parts - 1) % parts;
    const [a, b] = [xr[head]!, xi[head]!];
    b.fill(0);
    for (let i = 0; i < size; i++)
      a[i] = played[start - block + i - delay] ?? 0;
    fft(a, b);
    estimate(vr, vi, head);
    let safe = 0;
    let raw = 0;
    const kept = new Float64Array(block);
    for (let i = 0; i < block; i++) {
      kept[i] = mic[start + i]! - yr[block + i]!;
      safe += kept[i]! ** 2;
      raw += mic[start + i]! ** 2;
    }
    estimate(wr, wi, head);
    let error = 0;
    er.fill(0);
    ei.fill(0);
    for (let i = 0; i < block; i++) {
      er[block + i] = mic[start + i]! - yr[block + i]!;
      error += er[block + i]! ** 2;
    }
    // Which filter goes out: the trusted one, unless it makes things worse than nothing.
    trusted = 0.9 * trusted + 0.1 * safe;
    learning = 0.9 * learning + 0.1 * error;
    input = 0.9 * input + 0.1 * raw;
    for (let i = 0; i < block; i++)
      out[start + i] = trusted > input ? mic[start + i]! : kept[i]!;
    wins = learning < trusted * 0.9 && learning < input ? wins + 1 : 0;
    if (wins > 8) {
      for (let p = 0; p < parts; p++) {
        vr[p]!.set(wr[p]!);
        vi[p]!.set(wi[p]!);
      }
      trusted = learning;
      wins = 0;
    }
    if (learning > input * 2)
      for (let p = 0; p < parts; p++) {
        wr[p]!.set(vr[p]!);
        wi[p]!.set(vi[p]!);
      }
    fft(er, ei);
    let whole = 0;
    for (let k = 0; k <= block; k++) {
      let now = 0;
      for (let p = 0; p < parts; p++) now += xr[p]![k]! ** 2 + xi[p]![k]! ** 2;
      power[k] = now;
      whole += now;
    }
    const floor = (whole / block) * 1e-3 + 1e-6;
    for (let p = 0; p < parts; p++) {
      const [c, d, r, i] = [
        xr[(head + p) % parts]!,
        xi[(head + p) % parts]!,
        wr[p]!,
        wi[p]!,
      ];
      for (let k = 0; k <= block; k++) {
        // Slower where the microphone holds much more than the echo could explain.
        const g =
          step /
          (power[k]! + floor + (4 * (er[k]! ** 2 + ei[k]! ** 2)) / parts);
        r[k]! += g * (c[k]! * er[k]! + d[k]! * ei[k]!);
        i[k]! += g * (c[k]! * ei[k]! - d[k]! * er[k]!);
      }
      // One partition a block is held to its own length (the constraint), in turn.
      if (p === turn) {
        const cr = new Float64Array(size);
        const ci = new Float64Array(size);
        for (let k = 0; k <= block; k++) {
          cr[k] = r[k]!;
          ci[k] = i[k]!;
          if (k && k < block) {
            cr[size - k] = r[k]!;
            ci[size - k] = -i[k]!;
          }
        }
        fft(cr, ci, true);
        cr.fill(0, block);
        ci.fill(0);
        fft(cr, ci);
        r.set(cr);
        i.set(ci);
      }
    }
    turn = (turn + 1) % parts;
  }
  return out;
}
