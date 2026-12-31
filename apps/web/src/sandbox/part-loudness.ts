import type {
  DrumHit,
  FineStem,
  StemSource,
  TranscribedNote,
  TranscribedPart,
} from "@practice-lab/protocol";

/**
 * How loud each written note was in the recording (30 December 2026, Bryan: "if the guitar was loud in the
 * recording at a certain point, it should be loud in the playback of the notes"). MuScriptor gives no loudness,
 * so it is measured in the instrument's own separated part, as the note starts.
 *
 * It is a field of its own (`loudness`), never the note's `velocity`: the page is written with `velocity` (where
 * the beats are, which notes are stray), and how loud a note plays must not move it on the page.
 */

/** A part's sound, ready to be asked how loud any stretch of it is. */
export interface Envelope {
  /** Power summed from the start, at every hop: a stretch's is one subtraction. */
  sums: Float64Array;
}
const HOP = 0.01;

export function envelope(samples: Float32Array, rate: number): Envelope {
  const size = Math.max(1, Math.round(rate * HOP));
  const hops = Math.floor(samples.length / size);
  const sums = new Float64Array(hops + 1);
  for (let h = 0; h < hops; h++) {
    let sum = 0;
    for (let i = h * size; i < (h + 1) * size; i++)
      sum += samples[i]! * samples[i]!;
    sums[h + 1] = sums[h]! + sum / size;
  }
  return { sums };
}

/** RMS from `from` to `to`, seconds; 0 outside the sound. */
export function loudAt({ sums }: Envelope, from: number, to: number): number {
  const last = sums.length - 1;
  const a = Math.min(last, Math.max(0, Math.round(from / HOP)));
  const b = Math.min(last, Math.max(a, Math.round(to / HOP)));
  return b > a ? Math.sqrt(Math.max(0, sums[b]! - sums[a]!) / (b - a)) : 0;
}

/** What a separated song's part can be read from: the four, everything but the drums, and the finer three. */
export type PartSource = StemSource | FineStem;

const GUITARS = /guitar/;
const KEYS = /piano|organ/;
const BASSES = /_bass$/;

/**
 * Where an instrument is heard, its own part first. The separation often leaves an electric piano or an organ out
 * of the piano part and in the rest, so where its own is silent the next is read.
 */
export function sourcesOf(instrument: string): PartSource[] {
  if (instrument === "voice") return ["vocals"];
  if (BASSES.test(instrument) || instrument === "contrabass") return ["bass"];
  if (GUITARS.test(instrument)) return ["guitar", "rest"];
  if (KEYS.test(instrument)) return ["piano", "rest"];
  return ["rest"];
}

/** Under this share of the recording (32 dB down) nothing is playing: what is left of the other parts. */
const SILENT = 0.025;
/** A note's loudness is its start's: up to this long, and at least a tenth of a second. */
const START = 0.3;
/** Notes sounding together share the part's sound, up to this many (a model hears overtones as notes too). */
const TOGETHER = 6;

const round = (value: number) => Math.round(value * 1000) / 1000;

/** How many of `sorted` are at or under `value`. */
function upTo(sorted: Float64Array, value: number): number {
  let low = 0;
  let high = sorted.length;
  while (low < high) {
    const middle = (low + high) >> 1;
    if (sorted[middle]! <= value) low = middle + 1;
    else high = middle;
  }
  return low;
}

/**
 * The notes of one part, each with how loud it was: 1 is as loud as the whole recording usually is. A chord's
 * notes share its sound, so each is quieter than the chord (four together, half as loud each).
 */
export function withLoudness<T extends TranscribedNote>(
  notes: readonly T[],
  parts: readonly Envelope[],
  whole: number,
): (T & { loudness?: number })[] {
  if (!parts.length || !(whole > 0)) return [...notes];
  const starts = Float64Array.from(notes, (n) => n.time).sort();
  const ends = Float64Array.from(notes, (n) => n.time + n.duration).sort();
  return notes.map((note) => {
    const to = note.time + Math.min(START, Math.max(0.1, note.duration));
    let loud = 0;
    for (const part of parts) {
      const here = loudAt(part, note.time, to) / whole;
      loud = Math.max(loud, here);
      if (here >= SILENT) {
        loud = here;
        break;
      }
    }
    // Counted a moment in, so a rolled chord counts whole.
    const at = note.time + 0.05;
    const together = Math.max(1, upTo(starts, at) - upTo(ends, at));
    return {
      ...note,
      loudness: Math.min(
        16,
        round(loud / Math.sqrt(Math.min(TOGETHER, together))),
      ),
    };
  });
}

/** The same for a drum's hits: each as loud as the kit is as it is struck. */
export function hitsWithLoudness<T extends { time: number }>(
  hits: readonly T[],
  kit: Envelope,
  whole: number,
): (T & { loudness?: number })[] {
  if (!(whole > 0)) return [...hits];
  return hits.map((hit) => ({
    ...hit,
    loudness: Math.min(
      16,
      round(loudAt(kit, hit.time - 0.01, hit.time + 0.09) / whole),
    ),
  }));
}

type Read = (source: PartSource) => Promise<Float32Array>;
/** Each open song's parts, measured once: null for one it doesn't have. */
const measured = new WeakMap<Read, Map<PartSource, Promise<Envelope | null>>>();

function envelopeOf(
  read: Read,
  source: PartSource,
  rate: number,
): Promise<Envelope | null> {
  let parts = measured.get(read);
  if (!parts) measured.set(read, (parts = new Map()));
  let one = parts.get(source);
  if (!one) {
    one = read(source).then(
      (samples) => envelope(samples, rate),
      () => null,
    );
    parts.set(source, one);
  }
  return one;
}

/**
 * Every instrument's notes and the drums' hits with how loud each was in its own part. `whole`: the recording's
 * RMS. A part that can't be read leaves its notes as they were: they play as they did before.
 */
export async function heardLoudness(
  heard: {
    parts: readonly TranscribedPart[];
    drums: readonly DrumHit[];
  },
  read: Read,
  rate: number,
  whole: number,
): Promise<{ parts: TranscribedPart[]; drums: DrumHit[] }> {
  // Instruments heard in the same part share its sound.
  const groups = new Map<string, TranscribedPart[]>();
  for (const part of heard.parts) {
    const key = sourcesOf(part.instrument).join();
    groups.set(key, [...(groups.get(key) ?? []), part]);
  }
  const done = new Map<TranscribedPart, TranscribedPart>();
  // One at a time: each is a whole song's sound to decode.
  for (const group of groups.values()) {
    const from: Envelope[] = [];
    for (const source of sourcesOf(group[0]!.instrument)) {
      const one = await envelopeOf(read, source, rate);
      if (one) from.push(one);
    }
    // A song kept from before guitar, piano and rest has only `other`.
    if (!from.length) {
      const other = await envelopeOf(read, "other", rate);
      if (other) from.push(other);
    }
    const notes = withLoudness(
      group.flatMap((part) => part.notes),
      from,
      whole,
    );
    let at = 0;
    for (const part of group)
      done.set(part, {
        ...part,
        notes: notes.slice(at, (at += part.notes.length)),
      });
  }
  const kit = heard.drums.length ? await envelopeOf(read, "drums", rate) : null;
  return {
    parts: heard.parts.map((part) => done.get(part) ?? part),
    drums: kit ? hitsWithLoudness(heard.drums, kit, whole) : [...heard.drums],
  };
}
