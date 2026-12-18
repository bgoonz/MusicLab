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

function peaks(
  flux: Float32Array,
  rate: number,
  sensitivity: number,
  floor = 0.08,
): { frame: number; value: number }[] {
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
    const std = Math.sqrt(
      Math.max(0, (squares[hi]! - squares[lo]!) / (hi - lo) - mean * mean),
    );
    if (v > mean + sensitivity * std) out.push({ frame: i, value: v });
  }
  return out;
}

/**
 * A hat rises at least this share as far as the song's strong ones do. Set on 18 December: on the song
 * bench's seven drum stems (held out) the hat's F went from 90 to 96 at 0.3 and fell to 92 at 0.35 (the
 * quiet hats of drive-a-150 drop out); on the four band scores the drums went from 64 to 84 % same.
 */
const HAT_SHARE = 0.3;

/**
 * The hat's hits among the rises in its band. A cymbal left to ring wobbles, and every wobble is a rise:
 * on four band scores (18 December, tests/bench/roundtrip/band-report.ts) two to three hats were heard
 * for each one played. A stroke lifts the band well out of the dip before it and a wobble barely does,
 * so a rise counts by how far it climbs from that dip. It is placed where the climb begins: an open hat
 * or a crash swells for a tenth of a second, and its steepest moment is a sixteenth late in a fast song.
 */
function struck(
  found: { frame: number; value: number }[],
  level: Float32Array,
  rate: number,
): { frame: number; value: number }[] {
  const back = Math.round(rate * 0.15);
  const after = Math.round(rate * 0.06);
  const climbs = new Map<number, number>();
  for (const p of found) {
    let crest = 0;
    for (let f = p.frame; f <= Math.min(level.length - 1, p.frame + after); f++)
      crest = Math.max(crest, level[f]!);
    // Back to the dip the climb began in: its last frame, and no further than where the stroke before rings.
    let low = level[p.frame]!;
    let from = p.frame;
    for (let f = p.frame - 1; f >= Math.max(0, p.frame - back); f--) {
      if (level[f]! > low + 0.15 * (crest - low)) break;
      if (level[f]! < low - 0.005) {
        low = level[f]!;
        from = f;
      }
    }
    const start = Math.min(p.frame, from + 1);
    climbs.set(start, Math.max(climbs.get(start) ?? 0, crest - low));
  }
  const sorted = [...climbs.values()].sort((a, b) => a - b);
  const strong = sorted[Math.floor((sorted.length - 1) * 0.9)] ?? 0;
  return [...climbs]
    .filter(([, climb]) => climb >= strong * HAT_SHARE)
    .sort((a, b) => a[0] - b[0])
    .map(([frame, value]) => ({ frame, value }));
}

/** The drum hits in mono samples, in time order. */
export function drumHits(samples: Float32Array, rate: number): DrumHit[] {
  const size = rate > 30_000 ? 2048 : 1024;
  const hop = size / 4;
  const spectrum = new Spectrum(size);
  const frames = Math.ceil(samples.length / hop);
  const frameRate = rate / hop;
  const bin = (hz: number) =>
    Math.min(size / 2 - 1, Math.max(1, Math.round((hz * size) / rate)));
  const flux: Record<Drum, Float32Array> = {
    kick: new Float32Array(frames),
    snare: new Float32Array(frames),
    hat: new Float32Array(frames),
  };
  // How loud the hat's band is, frame by frame: a hat is a rise out of the dip before it (below).
  const hiss = new Float32Array(frames);
  const previous = new Float64Array(size / 2);
  for (let f = 0; f < frames; f++) {
    const mag = spectrum.at(samples, f * hop);
    for (const drum of ORDER) {
      const [from, to] = BANDS[drum];
      let sum = 0;
      let all = 0;
      for (let k = bin(from); k <= bin(to); k++) {
        const v = Math.log1p(1000 * mag[k]!);
        const d = v - previous[k]!;
        if (d > 0) sum += d;
        all += v;
        previous[k] = v;
      }
      flux[drum][f] = sum / (bin(to) - bin(from) + 1);
      if (drum === "hat") hiss[f] = all / (bin(to) - bin(from) + 1);
    }
  }
  const hits: DrumHit[] = [];
  const found = {
    kick: peaks(flux.kick, frameRate, 1.6, KICK_FLOOR),
    snare: peaks(flux.snare, frameRate, 1.4, SNARE_FLOOR),
    hat: struck(peaks(flux.hat, frameRate, 0.9), hiss, frameRate),
  };
  const top = (list: { value: number }[]) =>
    list.reduce((m, p) => Math.max(m, p.value), 0) || 1;
  // A kick also moves the snare's band: a rise there with a kick under it is the kick, unless it is
  // far stronger than the kick's own share (snare and kick struck together).
  const near = Math.round(frameRate * 0.035);
  const snareTop = top(found.snare);
  const kickTop = top(found.kick);
  const strong = found.snare.filter((p) => {
    const kick = found.kick.find((k) => Math.abs(k.frame - p.frame) <= near);
    return !kick || p.value / snareTop > 1.5 * (kick.value / kickTop);
  });
  for (const p of found.kick)
    hits.push({
      drum: "kick",
      time: p.frame / frameRate,
      strength: p.value / top(found.kick),
    });
  for (const p of strong)
    hits.push({
      drum: "snare",
      time: p.frame / frameRate,
      strength: p.value / snareTop,
    });
  for (const p of found.hat)
    hits.push({
      drum: "hat",
      time: p.frame / frameRate,
      strength: p.value / top(found.hat),
    });
  return hits.sort((a, b) => a.time - b.time);
}
