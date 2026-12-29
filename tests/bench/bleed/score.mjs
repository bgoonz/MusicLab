/**
 * What a clean-up did, with the echo and the playing apart. Every method says what it subtracted and
 * the gains it then applied, so the same steps run on each alone:
 *   removed  how much quieter the loop's sound became (dB; includes any playing it wrongly subtracted)
 *   heard    the loop's sound still audible: what stands above the playing's own masking (dB relative
 *            to the playing; lower is better; −40 is as good as gone)
 *   clean    how far the change to the playing itself lies under the playing (dB; higher is better,
 *            over 20 is hard to hear, under 10 is plainly damaged)
 */
import { db, istft, power, stft } from "./dsp.mjs";

const FRAME = 2048, HOP = 512;
let edges;
function bands() {
  if (edges) return edges;
  edges = [];
  const erb = (f) => 21.4 * Math.log10(1 + 0.00437 * f);
  const bins = FRAME / 2 + 1;
  let from = 2;
  let next = erb((2 * 48000) / FRAME) + 1;
  for (let k = 3; k < bins; k++)
    if (erb((k * 48000) / FRAME) >= next) {
      edges.push([from, k]);
      from = k;
      next = Math.max(next + 1, erb((k * 48000) / FRAME) + 0.5);
    }
  return edges;
}
function bandPower(x) {
  const s = stft(x, FRAME, HOP);
  const b = bands();
  const out = new Float64Array(s.frames * b.length);
  for (let m = 0; m < s.frames; m++)
    b.forEach(([a, z], j) => {
      let p = 0;
      for (let k = a; k < z; k++) p += s.Re[m * s.bins + k] ** 2 + s.Im[m * s.bins + k] ** 2;
      out[m * b.length + j] = p;
    });
  return { out, frames: s.frames, count: b.length };
}

/** The part of `rest` heard over `play` (simple masking: 14 dB under it in its band, falling 10 dB a band up and 25 down). */
export function audible(rest, play, reference = power(play)) {
  const r = bandPower(rest);
  const p = bandPower(play);
  const { frames, count } = r;
  let left = 0;
  let total = 0;
  const quiet = (reference / play.length) * FRAME * 0.5 * 10 ** -6.5; // 65 dB under the playing: nobody hears it
  for (let m = 0; m < frames; m++) {
    for (let j = 0; j < count; j++) {
      let mask = quiet / count;
      for (let i = Math.max(0, j - 4); i <= Math.min(count - 1, j + 2); i++) {
        const away = i < j ? 10 * (j - i) : 25 * (i - j);
        let v = p.out[m * count + i];
        if (m) v = Math.max(v, 0.15 * p.out[(m - 1) * count + i]);
        mask = Math.max(mask, v * 10 ** (-(14 + away) / 10));
      }
      const e = r.out[m * count + j];
      total += p.out[m * count + j];
      left += Math.max(0, e - mask);
    }
  }
  return db(left, Math.max(total, 1e-30));
}

export function applyGains(x, gains) {
  if (!gains) return x;
  if (gains.apply) return gains.apply(x);
  const s = stft(x, gains.frame, gains.hop);
  for (let i = 0; i < s.Re.length; i++) {
    s.Re[i] *= gains.values[i];
    s.Im[i] *= gains.values[i];
  }
  return istft(s);
}

/** `did`: { subtracted: samples or null, gains: or null }. */
export function score(s, did) {
  const minus = did.subtracted;
  const leftRaw = minus ? s.echo.map((v, i) => v - minus[i]) : s.echo;
  const left = applyGains(leftRaw, did.gains);
  const kept = applyGains(s.play, did.gains);
  const error = kept.map((v, i) => v - s.play[i]);
  // With nobody playing, "heard" is against the loop's own bleed level.
  const against = s.silent ? power(s.echo) : power(s.play);
  const none = power(s.echo) < 1e-12;
  return {
    removed: none ? NaN : db(power(s.echo), power(left)),
    heard: s.silent ? db(power(left), against) : audible(left, s.play),
    clean: s.silent ? NaN : Math.min(60, db(power(s.play), power(error))),
    // Headphones: whatever was subtracted is damage.
    total: s.silent ? NaN : db(power(s.play), power(error.map((v, i) => v + left[i]))),
  };
}
