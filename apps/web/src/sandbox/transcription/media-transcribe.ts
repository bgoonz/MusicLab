import {
  ANALYZE_LIMITS,
  DRUM_HITS_MAX,
  TRANSCRIBE_LIMITS,
  type ChordAnalysis,
  type DrumHit,
  type MediaModelChoice,
  type MediaState,
  type StemSource,
  type Transcription,
} from "@practice-lab/protocol";
import { roomToDecode } from "../../services/recordings/decode-audio";
import {
  CANCELLED_MESSAGE,
  MEMORY_MESSAGE,
} from "../chord-chart/chord-analysis";
import {
  STEMS_SENT,
  isPianoAlone,
  namedOf,
  type HeardParts,
  type PartsRange,
  type Take,
} from "./local-parts";
import {
  envelope,
  heardLoudness,
  hitsWithLoudness,
  withLoudness,
  type PartSource,
} from "./part-loudness";

/** Mono samples of a stem of the open song, or null when it isn't separated (stems.ts). */
export type StemReader = () =>
  | ((source: PartSource) => Promise<Float32Array>)
  | null;
export const NO_STEMS_MESSAGE = "Separate the instruments first.";

function power(samples: Float32Array): number {
  let sum = 0;
  for (let i = 0; i < samples.length; i++) sum += samples[i]! * samples[i]!;
  return samples.length ? sum / samples.length : 0;
}

/**
 * How loud a separated part is against the whole recording: 1 as loud, 0.01 forty decibels under it.
 * A recording of one guitar comes back with its `vocals` and `drums` near 0.003.
 */
export function partLevel(part: Float32Array, whole: Float32Array): number {
  const all = power(whole);
  if (!all) return 0;
  return Math.min(16, Math.round(Math.sqrt(power(part) / all) * 1000) / 1000);
}

/**
 * lab.media.transcribe on the app's side: the notes in the file open in the media player (the
 * musician's own recording or video), heard by Basic Pitch (transcribe.ts). The file is decoded
 * once and kept while it stays open; the tool gets only the notes.
 */

/** What `decode` gives unless it says otherwise (transcribe.ts's SAMPLE_RATE). */
const DECODED_RATE = 22_050;
/** Files bigger than this, or too long (roomToDecode), aren't decoded, as for the waveform in MediaPanel. */
export const MEDIA_TRANSCRIBE_MAX_BYTES = 150 * 1024 * 1024;

export interface MediaTranscribeEnv {
  /** Mono samples at Basic Pitch's rate. */
  decode(file: Blob): Promise<Float32Array>;
  transcribe(
    samples: Float32Array,
    options: {
      from?: number;
      to?: number;
      lines?: boolean;
      onProgress?: (fraction: number) => void;
    },
  ): Promise<Transcription>;
  /**
   * Each named instrument's notes apart (local-parts.ts: MuScriptor on this computer, development only), from
   * mono samples at `rate`. Left out everywhere else, and then `instruments` is refused.
   */
  parts?: (
    samples: Float32Array,
    rate: number,
    range: PartsRange,
  ) => Promise<HeardParts>;
  /**
   * Whether this tool may have the song written by `parts`, asked at each request: the app's service is only for
   * the app's own templates on their own pages (ToolFrame.tsx). Left out, it may.
   */
  mayHearParts?: () => boolean;
  /**
   * Send a separated song as its six parts, for a model for each part (services/transcription/part_models.py): this
   * computer's trial, or the app's service once the Worker says it takes them. Otherwise it is sent as `takes`.
   */
  sixParts?: () => boolean;
  /** Whether `parts` writes a piano alone (Dettato), asked at each request; without it one is written as any instrument. */
  pianoAlone?: () => boolean;
  /** The rate `decode` gives (Basic Pitch's). */
  rate?: number;
}

export const NO_PARTS_MESSAGE =
  "Writing each instrument apart isn't available here.";

const BASS_PARTS: readonly string[] = [
  "electric_bass",
  "acoustic_bass",
  "contrabass",
];

/**
 * How a separated song's band is written (tests/bench/band/README.md, 20 December 2026): the bass part with the
 * basses named, everything else but the drums (vocals and other) with the other instruments named, and the drums
 * part with the drums, or for the beat only when the drums weren't named. On the eight test songs this made the
 * keys far better than the whole song (note F1 0.63 to 0.80), and the musician heard it on their own song. Null
 * when the band has no bass or nothing but a bass: then the whole song is written, as before.
 */
export function separatedTakes(
  instruments: readonly string[],
): { stems: StemSource[]; instruments: Take["instruments"] }[] | null {
  const named = namedOf(instruments);
  const basses = named.filter((n) => BASS_PARTS.includes(n));
  const others = named.filter((n) => n !== "drums" && !BASS_PARTS.includes(n));
  if (!basses.length || !others.length) return null;
  return [
    { stems: ["bass"], instruments: basses },
    { stems: ["vocals", "other"], instruments: others },
    { stems: ["drums"], instruments: named.includes("drums") ? ["drums"] : [] },
  ];
}

/** A separated song's takes from its stems, or null when it isn't separated, the band isn't one, or a stem won't read. */
async function readTakes(
  stems: StemReader,
  instruments: readonly string[],
): Promise<Take[] | null> {
  const read = stems();
  const plan = read && separatedTakes(instruments);
  if (!read || !plan) return null;
  try {
    return await Promise.all(
      plan.map(async (take) => {
        const parts = await Promise.all(take.stems.map((stem) => read(stem)));
        let samples = parts[0]!;
        if (parts.length > 1) {
          samples = new Float32Array(Math.max(...parts.map((p) => p.length)));
          for (const part of parts)
            for (let i = 0; i < part.length; i++) samples[i]! += part[i]!;
        }
        return { samples, instruments: take.instruments };
      }),
    );
  } catch {
    // The whole song then, as for a song not separated.
    return null;
  }
}

/** A separated band's six parts (STEMS_SENT), or null when it isn't one or has only the four stems. */
async function readSix(
  stems: StemReader,
  instruments: readonly string[],
): Promise<Float32Array[] | null> {
  const read = stems();
  if (!read || !separatedTakes(instruments)) return null;
  return Promise.all(STEMS_SENT.map((stem) => read(stem))).catch(() => null);
}

export function createMediaTranscriber(
  file: () => Blob | null,
  state: () => MediaState | null,
  env: MediaTranscribeEnv,
  stems: StemReader = () => null,
) {
  let decoded: { file: Blob; samples: Promise<Float32Array> } | null = null;
  /** The open file's own samples, decoded once. */
  const mix = (open: Blob) => {
    if (decoded?.file !== open) {
      const samples = env.decode(open);
      decoded = { file: open, samples };
      samples.catch(() => {
        if (decoded?.samples === samples) decoded = null;
      });
    }
    return decoded.samples;
  };
  return async function transcribe(
    range: {
      from?: number;
      to?: number;
      stem?: StemSource;
      lines?: boolean;
      instruments?: readonly string[];
      models?: MediaModelChoice;
    },
    onProgress?: (fraction: number) => void,
  ): Promise<Transcription> {
    const open = file();
    const player = state();
    if (!open || !player?.loaded)
      throw new Error("Open a recording in the player first.");
    if (
      open.size > MEDIA_TRANSCRIBE_MAX_BYTES ||
      !roomToDecode(player.duration, env.rate ?? DECODED_RATE)
    )
      throw new Error("This file is too big to hear the notes in.");
    // Neither end given: the passage the player loops (or the whole file).
    const whole = range.from === undefined && range.to === undefined;
    const from = whole ? player.start : (range.from ?? 0);
    const to = whole ? player.end : (range.to ?? player.duration);
    const options = {
      from,
      to,
      ...(range.lines ? { lines: true } : {}),
      ...(onProgress ? { onProgress } : {}),
    };
    if (range.instruments) {
      // A video link's sound stays on this device: never sent to be written, as it's never sent to be separated.
      if (
        !env.parts ||
        env.mayHearParts?.() === false ||
        player.source === "link"
      )
        throw new Error(NO_PARTS_MESSAGE);
      if (to - from > TRANSCRIBE_LIMITS.songSeconds)
        throw new Error(
          `Choose a passage of up to ${TRANSCRIBE_LIMITS.songSeconds / 60} minutes first.`,
        );
      let samples: Float32Array;
      try {
        samples = await mix(open);
      } catch {
        throw new Error("This browser can't read the sound in this file.");
      }
      onProgress?.(0);
      // A piano alone: the whole recording, separated or not.
      const piano =
        isPianoAlone(range.instruments) && env.pianoAlone?.() === true;
      // A separated song: each part written with the instruments it holds.
      const six =
        !piano && env.sixParts?.()
          ? await readSix(stems, range.instruments)
          : null;
      const takes =
        six || piano ? null : await readTakes(stems, range.instruments);
      const heard = await env.parts(samples, env.rate ?? DECODED_RATE, {
        from,
        to,
        instruments: range.instruments,
        ...(piano ? { piano } : {}),
        ...(six
          ? { six, ...(range.models ? { models: range.models } : {}) }
          : takes
            ? { takes }
            : {}),
      });
      // A separated song: how loud each note was in its own part, for playing them back. A piano alone plays them all
      // equally firmly, as in the two songs Bryan chose it from (31 December 2026).
      const read = piano ? null : stems();
      const { parts, drums } = read
        ? await heardLoudness(
            heard,
            read,
            env.rate ?? 22_050,
            Math.sqrt(power(samples)),
          )
        : heard;
      onProgress?.(1);
      const all = parts
        .flatMap((part) => part.notes)
        .sort((a, b) => a.time - b.time || a.midi - b.midi);
      return {
        notes: all.slice(0, TRANSCRIBE_LIMITS.songNotes),
        seconds: heard.seconds,
        truncated: all.length > TRANSCRIBE_LIMITS.songNotes,
        parts,
        drums,
        ...(heard.fellBack?.length ? { fellBack: heard.fellBack } : {}),
        grid: {
          beats: heard.beats.slice(0, 4000),
          downbeats: heard.downbeats.slice(0, 4000),
          meter: heard.meter,
        },
      };
    }
    if (
      !range.lines &&
      to - from > TRANSCRIBE_LIMITS.maxSeconds &&
      whole &&
      player.start === 0 &&
      player.end >= player.duration
    ) {
      throw new Error(
        `Choose a passage of up to ${TRANSCRIBE_LIMITS.maxSeconds} seconds first.`,
      );
    }
    if (range.stem) {
      const read = stems();
      if (!read) throw new Error(NO_STEMS_MESSAGE);
      let part: Float32Array;
      try {
        part = await read(range.stem);
      } catch {
        throw new Error("This browser can't read the separated sound.");
      }
      const heard = await env.transcribe(part, options);
      // How much of the recording this part is: a part with nothing in it says so.
      const whole = await mix(open).catch(() => null);
      if (!whole) return heard;
      const sound = [envelope(part, env.rate ?? 22_050)];
      const usual = Math.sqrt(power(whole));
      const loud = (notes: Transcription["notes"]) =>
        withLoudness(notes, sound, usual);
      const { lines } = heard;
      return {
        ...heard,
        notes: loud(heard.notes),
        ...(lines
          ? {
              lines: {
                solo: loud(lines.solo),
                melody: loud(lines.melody),
                bass: loud(lines.bass),
                ...(lines.struck ? { struck: loud(lines.struck) } : {}),
              },
            }
          : {}),
        level: partLevel(part, whole),
      };
    }
    let samples: Float32Array;
    try {
      samples = await mix(open);
    } catch {
      throw new Error("This browser can't read the sound in this file.");
    }
    return env.transcribe(samples, options);
  };
}

/** One decoded copy of the open file, shared by lab.media.transcribe and lab.media.analyze. */
export function decodeOnce(decode: (file: Blob) => Promise<Float32Array>) {
  let decoded: { file: Blob; samples: Promise<Float32Array> } | null = null;
  return (file: Blob) => {
    if (decoded?.file !== file) {
      const samples = decode(file);
      decoded = { file, samples };
      samples.catch(() => {
        if (decoded?.samples === samples) decoded = null;
      });
    }
    return decoded.samples;
  };
}

export interface MediaAnalyseEnv {
  /** Mono samples at transcribe.ts's SAMPLE_RATE (decodeOnce: the same copy as transcribe's). */
  decode(file: Blob): Promise<Float32Array>;
  analyse(
    samples: Float32Array,
    range: { from: number; to: number },
    onProgress: (fraction: number) => void,
  ): Promise<ChordAnalysis>;
  cancel(): void;
  /** Kick, snare and hi-hat hits in a drum stem (drum-hits.ts), times from the samples' start. */
  drums?(samples: Float32Array): DrumHit[];
}

/**
 * lab.media.analyze on the app's side: the beats and per-beat pitch classes of the passage the player
 * loops (or the whole file, up to ANALYZE_LIMITS.maxSeconds), or of `from`–`to`. Every failure is a
 * sentence the tool can show as it is.
 */
export function createMediaAnalyser(
  file: () => Blob | null,
  state: () => MediaState | null,
  env: MediaAnalyseEnv,
  stems: StemReader = () => null,
) {
  // Each analysis's number; Cancel moves it on, so one still decoding stops before it starts.
  let generation = 0;
  return {
    cancel: () => {
      generation++;
      env.cancel();
    },
    async analyze(
      range: { from?: number; to?: number; stem?: StemSource },
      onProgress: (fraction: number) => void,
    ): Promise<ChordAnalysis> {
      const open = file();
      const player = state();
      if (!open || !player?.loaded)
        throw new Error("Open a recording in the player first.");
      if (
        open.size > MEDIA_TRANSCRIBE_MAX_BYTES ||
        !roomToDecode(player.duration, DECODED_RATE)
      )
        throw new Error(
          "This file is too big to find the chords in. Try a shorter recording, or an MP3 or M4A.",
        );
      const whole = range.from === undefined && range.to === undefined;
      const from = whole ? player.start : (range.from ?? 0);
      let to = whole ? player.end : (range.to ?? player.duration);
      if (!(to > from)) to = player.duration;
      const max = ANALYZE_LIMITS.maxSeconds;
      if (to - from > max)
        throw new Error(
          `This is longer than ${max / 60} minutes: drag across the part you want (up to ${max / 60} minutes) and try again.`,
        );
      if (to - from < ANALYZE_LIMITS.minSeconds)
        throw new Error(
          `This passage is under ${ANALYZE_LIMITS.minSeconds} seconds: choose a longer one.`,
        );
      const mine = ++generation;
      let samples: Float32Array;
      const read = range.stem ? stems() : null;
      if (range.stem && !read) throw new Error(NO_STEMS_MESSAGE);
      try {
        samples = read ? await read(range.stem!) : await env.decode(open);
      } catch (error) {
        if (error instanceof RangeError) throw new Error(MEMORY_MESSAGE);
        throw new Error(
          "This browser can't read the sound in this file. Try an MP3, M4A or WAV file.",
        );
      }
      if (mine !== generation) throw new Error(CANCELLED_MESSAGE);
      // A separated part also says how much of the recording it is.
      const mix = read ? await env.decode(open).catch(() => null) : null;
      const level = mix ? { level: partLevel(samples, mix) } : {};
      if (range.stem !== "drums" || !env.drums) {
        const heard = env.analyse(samples, { from, to }, onProgress);
        return mix ? { ...(await heard), ...level } : heard;
      }
      // A drum stem: its hits, and the beats when they can be found (drums alone have no chords).
      const rate = samples.length / Math.max(player.duration, 1e-6);
      const part = samples.subarray(
        Math.floor(from * rate),
        Math.ceil(to * rate),
      );
      const hits = env
        .drums(part)
        .map((hit) => ({ ...hit, time: hit.time + from }))
        .slice(0, DRUM_HITS_MAX);
      const drums = mix
        ? hitsWithLoudness(hits, envelope(samples, rate), Math.sqrt(power(mix)))
        : hits;
      const analysis = await env
        .analyse(samples, { from, to }, onProgress)
        .catch((error: unknown) => {
          if (error instanceof Error && error.message === CANCELLED_MESSAGE)
            throw error;
          return {
            seconds: to - from,
            offset: from,
            tuning: 0,
            tempo: 0,
            beats: [],
            chroma: [],
            bass: [],
            energy: [],
          } satisfies ChordAnalysis;
        });
      return { ...analysis, drums, ...level };
    },
  };
}
