import { Spectrum } from "./chord-features";

/**
 * Drum hits in a recording (Song Studio's rhythm line): when the kick, the snare and the hi-hat are
 * struck. Three bands of a short spectrum are watched for sudden rises: the bottom (a kick's thump), the
 * upper middle (a snare's rattle) and the top (a hat's hiss). A rise counts when it stands well above
 * its surroundings; a snare also needs the band to be noisy rather than a note, so a piano chord or a
 * sung note is not a snare. Best on a drum track alone (a separated stem); on a full mix it is a guess.
 */

export type Drum = "kick" | "snare" | "hat";
export interface DrumHit {
  drum: Drum;
  /** Seconds. */
  time: number;
  /** 0–1, against the loudest hit of its kind. */
  strength: number;
}

const BANDS: Record<Drum, [number, number]> = {
  kick: [35, 120],
  snare: [160, 1500],
  hat: [7000, 10_500],
};
const ORDER: Drum[] = ["kick", "snare", "hat"];
/** A kick or snare is at least this share of a loud one (measured on the song bench's drum stems). */
const KICK_FLOOR = 0.65;
const SNARE_FLOOR = 0.5;

function peaks(flux: Float32Array, rate: number, sensitivity: number, floor = 0.08): { frame: number; value: number }[] {
  const n = flux.length;
  const half = Math.round(rate * 0.35);
  const near = Math.max(2, Math.round(rate * 0.035));
  // "Loud" is the 99.5th percentile, so one crash doesn't set the scale.
  const sorted = Float32Array.from(flux).sort();
  const top = sorted[Math.floor((n - 1) * 0.995)]!;
  if (!top) return [];
  const prefix = new Float64Array(n + 1);
  const squares = new Float64Array(n + 1);
  for (let i = 0; i < n; i++) {
    prefix[i + 1] = prefix[i]! + flux[i]!;
    squares[i + 1] = squares[i]! + flux[i]! * flux[i]!;
  }
  const out: { frame: number; value: number }[] = [];
  for (let i = 1; i < n - 1; i++) {
    const v = flux[i]!;
    if (v < top * floor) continue;
    let isPeak = true;
    for (let j = Math.max(0, i - near); j <= Math.min(n - 1, i + near); j++)
      if (flux[j]! > v || (flux[j] === v && j < i)) {
        isPeak = false;
        break;
      }
    if (!isPeak) continue;
    const lo = Math.max(0, i - half);
    const hi = Math.min(n, i + half + 1);
    const mean = (prefix[hi]! - prefix[lo]!) / (hi - lo);
    const std = Math.sqrt(Math.max(0, (squares[hi]! - squares[lo]!) / (hi - lo) - mean * mean));
    if (v > mean + sensitivity * std) out.push({ frame: i, value: v });
  }
  return out;
}

/** The drum hits in mono samples, in time order. */
export function drumHits(samples: Float32Array, rate: number): DrumHit[] {
  const size = rate > 30_000 ? 2048 : 1024;
  const hop = size / 4;
  const spectrum = new Spectrum(size);
  const frames = Math.ceil(samples.length / hop);
  const frameRate = rate / hop;
  const bin = (hz: number) => Math.min(size / 2 - 1, Math.max(1, Math.round((hz * size) / rate)));
  const flux: Record<Drum, Float32Array> = {
    kick: new Float32Array(frames),
    snare: new Float32Array(frames),
    hat: new Float32Array(frames),
  };
  const previous = new Float64Array(size / 2);
  for (let f = 0; f < frames; f++) {
    const mag = spectrum.at(samples, f * hop);
    for (const drum of ORDER) {
      const [from, to] = BANDS[drum];
      let sum = 0;
      for (let k = bin(from); k <= bin(to); k++) {
        const v = Math.log1p(1000 * mag[k]!);
        const d = v - previous[k]!;
        if (d > 0) sum += d;
        previous[k] = v;
      }
      flux[drum][f] = sum / (bin(to) - bin(from) + 1);
    }
  }
  const hits: DrumHit[] = [];
  const found = {
    kick: peaks(flux.kick, frameRate, 1.6, KICK_FLOOR),
    snare: peaks(flux.snare, frameRate, 1.4, SNARE_FLOOR),
    hat: peaks(flux.hat, frameRate, 0.9),
  };
  const top = (list: { value: number }[]) => list.reduce((m, p) => Math.max(m, p.value), 0) || 1;
  // A kick also moves the snare's band: a rise there with a kick under it is the kick, unless it is
  // far stronger than the kick's own share (snare and kick struck together).
  const near = Math.round(frameRate * 0.035);
  const snareTop = top(found.snare);
  const kickTop = top(found.kick);
  const strong = found.snare.filter((p) => {
    const kick = found.kick.find((k) => Math.abs(k.frame - p.frame) <= near);
    return !kick || p.value / snareTop > 1.5 * (kick.value / kickTop);
  });
  for (const p of found.kick) hits.push({ drum: "kick", time: p.frame / frameRate, strength: p.value / top(found.kick) });
  for (const p of strong) hits.push({ drum: "snare", time: p.frame / frameRate, strength: p.value / snareTop });
  for (const p of found.hat) hits.push({ drum: "hat", time: p.frame / frameRate, strength: p.value / top(found.hat) });
  return hits.sort((a, b) => a.time - b.time);
}
