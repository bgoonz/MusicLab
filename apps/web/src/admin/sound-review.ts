/**
 * Sound review (professional tool plan, tasks 0.5 and 1.2): the clips, the machine's flags and Bryan's
 * ratings. Pure; the page is SoundReview.tsx, the store sound-review-store.ts, the clips are rendered
 * by scripts/sound-review/render.ts into sound-review/.
 */
import type { Measures, ToneShape } from "./sound-checks";

export const GROUPS = [
  { id: "style", label: "Band styles" },
  { id: "instrument", label: "Instruments" },
  { id: "drone", label: "Drone sounds" },
  { id: "click", label: "Metronome clicks" },
] as const;
export type Group = (typeof GROUPS)[number]["id"];

export interface Clip {
  id: string;
  group: Group;
  name: string;
  /** What plays: instruments, tempo, chords, or where the sound comes from. */
  detail: string;
  /** File name under sound-review/clips/. */
  file: string;
  /** Changes when the audio does, so a rating of the old sound is not taken for the new one. */
  hash: string;
  measures: Measures;
  /** Held notes at octave 3 (or the lowest the instrument has), averaged; null for struck sounds. */
  tone: (ToneShape & { midi: number[] }) | null;
  /** Whether `tone` counts for a "thin" flag (held sounds measured in octave 3; not plain waves). */
  checkThin: boolean;
}

export interface Manifest {
  renderedAt: string;
  commit: string;
  clips: Clip[];
}

// ---------- flags ----------

/** A sound whose fundamental is at least this share of its harmonics, and which moves less than… */
export const THIN_SHARE = 0.5;
/** …this many dB, reads as "a sine wave" (see toneShape in sound-checks.ts). */
export const THIN_MOVEMENT = 1.2;
/** A clip this far from its group's middle loudness stands out (the plan: styles within 3 LU). */
export const LOUDNESS_LU = 3;
/** This much silence in the middle of a clip is a hole, not a rest. */
export const GAP_SECONDS = 1.5;
/** More than one sample in a thousand above the soft clipper's knee. */
export const HOT_SHARE = 0.001;

export type FlagKind =
  | "silent"
  | "gap"
  | "clips"
  | "hot"
  | "loud"
  | "quiet"
  | "thin";

export interface Flag {
  kind: FlagKind;
  label: string;
  why: string;
}

export function median(values: number[]) {
  const sorted = [...values].sort((a, b) => a - b);
  const half = sorted.length >> 1;
  return sorted.length % 2
    ? sorted[half]!
    : (sorted[half - 1]! + sorted[half]!) / 2;
}

/** Each group's middle loudness and the distance from its quietest to its loudest, in LU. */
export function groupLoudness(clips: Clip[], group: Group) {
  const values = clips
    .filter((c) => c.group === group)
    .flatMap((c) => (c.measures.lufs === null ? [] : [c.measures.lufs]));
  if (!values.length) return null;
  return {
    median: median(values),
    spread: Math.max(...values) - Math.min(...values),
  };
}

export const isThin = (clip: Clip) =>
  clip.checkThin &&
  clip.tone !== null &&
  clip.tone.share >= THIN_SHARE &&
  clip.tone.movement <= THIN_MOVEMENT;

export function flagsFor(clips: Clip[]): Map<string, Flag[]> {
  const loudness = new Map(
    GROUPS.map((g) => [g.id, groupLoudness(clips, g.id)]),
  );
  return new Map(
    clips.map((clip) => {
      const flags: Flag[] = [];
      const { lufs, peak, hot, flat, gap } = clip.measures;
      if (lufs === null || lufs < -60)
        flags.push({
          kind: "silent",
          label: "Silent",
          why: "Nothing to hear: the render probably failed.",
        });
      if (gap >= GAP_SECONDS)
        flags.push({
          kind: "gap",
          label: "Drops out",
          why: `${gap.toFixed(1)} s of silence in the middle.`,
        });
      if (flat > 0 || peak >= 0.99)
        flags.push({
          kind: "clips",
          label: "Clips",
          why: flat
            ? `${flat} flattened tops, peaking at ${peak.toFixed(2)} of full scale.`
            : `Peaks at ${peak.toFixed(2)} of full scale: loud enough that the app's soft clipper is squashing it.`,
        });
      else if (hot > HOT_SHARE)
        flags.push({
          kind: "hot",
          label: "Very hot",
          why: `${(hot * 100).toFixed(1)}% of samples are over the level where the app starts rounding peaks off.`,
        });
      const middle = loudness.get(clip.group);
      if (lufs !== null && middle) {
        const off = lufs - middle.median;
        if (Math.abs(off) > LOUDNESS_LU)
          flags.push({
            kind: off > 0 ? "loud" : "quiet",
            label: off > 0 ? "Louder" : "Quieter",
            why: `${Math.abs(off).toFixed(1)} LU ${off > 0 ? "louder" : "quieter"} than the middle of its group.`,
          });
      }
      if (isThin(clip))
        flags.push({
          kind: "thin",
          label: "Thin",
          why: `${Math.round(clip.tone!.share * 100)}% of the tone is its fundamental and it barely moves, like the drone sounds you called sine-like.`,
        });
      return [clip.id, flags];
    }),
  );
}

// ---------- ratings ----------

export const VERDICTS = [
  { id: "keep", label: "Keep", key: "k" },
  { id: "fix", label: "Fix", key: "f" },
  { id: "cut", label: "Cut", key: "c" },
] as const;
export type Verdict = (typeof VERDICTS)[number]["id"];

export const NOTE_MAX = 300;

export interface Rating {
  verdict?: Verdict;
  note?: string;
  /** The clip's hash when it was rated. */
  hash: string;
  at: number;
}
export type Ratings = Record<string, Rating>;

/** The rating of the sound as it is now; a rating of an earlier render doesn't count. */
export function currentRating(
  clip: Clip,
  ratings: Ratings,
): Rating | undefined {
  const rating = ratings[clip.id];
  return rating?.hash === clip.hash ? rating : undefined;
}

export const verdictOf = (clip: Clip, ratings: Ratings) =>
  currentRating(clip, ratings)?.verdict;

export function tally(clips: Clip[], ratings: Ratings) {
  const counts = { keep: 0, fix: 0, cut: 0, rated: 0, total: clips.length };
  for (const clip of clips) {
    const verdict = verdictOf(clip, ratings);
    if (!verdict) continue;
    counts[verdict]++;
    counts.rated++;
  }
  return counts;
}

/** The next clip without a verdict, looking forward from `after` and wrapping; null when all rated. */
export function nextUnrated(
  clips: Clip[],
  ratings: Ratings,
  after?: string,
): Clip | null {
  const from = after ? clips.findIndex((c) => c.id === after) + 1 : 0;
  for (let i = 0; i < clips.length; i++) {
    const clip = clips[(from + i) % clips.length]!;
    if (clip.id !== after && !verdictOf(clip, ratings)) return clip;
  }
  return null;
}

export type Filter = "all" | "unrated" | "changed" | "flagged" | "fix" | "cut";

/** Rated once, and re-rendered since: the clips to hear again in the next round. */
export const changedSinceRated = (clip: Clip, ratings: Ratings) =>
  !!ratings[clip.id] && ratings[clip.id]!.hash !== clip.hash;

export function matchesFilter(
  clip: Clip,
  filter: Filter,
  ratings: Ratings,
  flags: Map<string, Flag[]>,
) {
  if (filter === "all") return true;
  if (filter === "unrated") return !verdictOf(clip, ratings);
  if (filter === "changed") return changedSinceRated(clip, ratings);
  if (filter === "flagged") return (flags.get(clip.id)?.length ?? 0) > 0;
  return verdictOf(clip, ratings) === filter;
}

/** Every rating as plain text, to paste into a chat with Claude Code (task 1.2 acts on it). */
export function ratingsText(manifest: Manifest, ratings: Ratings) {
  const flags = flagsFor(manifest.clips);
  const counts = tally(manifest.clips, ratings);
  const lines = manifest.clips.flatMap((clip) => {
    const rating = currentRating(clip, ratings);
    if (!rating?.verdict && !rating?.note) return [];
    const machine = flags.get(clip.id)!.map((f) => f.kind);
    return [
      `${clip.id} (${clip.name}): ${rating.verdict ?? "not rated"}${rating.note ? `; note: ${rating.note}` : ""}${machine.length ? `; machine: ${machine.join(", ")}` : ""}`,
    ];
  });
  return [
    `Sound review ratings, clips rendered at ${manifest.commit}: ${counts.rated} of ${counts.total} rated (${counts.keep} keep, ${counts.fix} fix, ${counts.cut} cut)`,
    ...lines,
  ].join("\n");
}
