import {
  ANALYZE_LIMITS,
  TRANSCRIBE_LIMITS,
  type ChordAnalysis,
  type MediaState,
  type Transcription,
} from "@practice-lab/protocol";
import { CANCELLED_MESSAGE, MEMORY_MESSAGE } from "./chord-analysis";

/**
 * lab.media.transcribe on the app's side: the notes in the file open in the media player (the
 * musician's own recording or video), heard by Basic Pitch (transcribe.ts). The file is decoded
 * once and kept while it stays open; the tool gets only the notes.
 */

/** Files bigger than this aren't decoded (as for the waveform in MediaPanel). */
export const MEDIA_TRANSCRIBE_MAX_BYTES = 150 * 1024 * 1024;

export interface MediaTranscribeEnv {
  /** Mono samples at Basic Pitch's rate. */
  decode(file: Blob): Promise<Float32Array>;
  transcribe(
    samples: Float32Array,
    options: { from?: number; to?: number },
  ): Promise<Transcription>;
}

export function createMediaTranscriber(
  file: () => Blob | null,
  state: () => MediaState | null,
  env: MediaTranscribeEnv,
) {
  let decoded: { file: Blob; samples: Promise<Float32Array> } | null = null;
  return async function transcribe(range: {
    from?: number;
    to?: number;
  }): Promise<Transcription> {
    const open = file();
    const player = state();
    if (!open || !player?.loaded)
      throw new Error("Open a recording in the player first.");
    if (open.size > MEDIA_TRANSCRIBE_MAX_BYTES)
      throw new Error("This file is too big to hear the notes in.");
    // Neither end given: the passage the player loops (or the whole file).
    const whole = range.from === undefined && range.to === undefined;
    const from = whole ? player.start : (range.from ?? 0);
    const to = whole ? player.end : (range.to ?? player.duration);
    if (
      to - from > TRANSCRIBE_LIMITS.maxSeconds &&
      whole &&
      player.start === 0 &&
      player.end >= player.duration
    ) {
      throw new Error(
        `Choose a passage of up to ${TRANSCRIBE_LIMITS.maxSeconds} seconds first.`,
      );
    }
    if (decoded?.file !== open) {
      const samples = env.decode(open);
      decoded = { file: open, samples };
      samples.catch(() => {
        if (decoded?.samples === samples) decoded = null;
      });
    }
    let samples: Float32Array;
    try {
      samples = await decoded.samples;
    } catch {
      throw new Error("This browser can't read the sound in this file.");
    }
    return env.transcribe(samples, { from, to });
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
) {
  // Each analysis's number; Cancel moves it on, so one still decoding stops before it starts.
  let generation = 0;
  return {
    cancel: () => {
      generation++;
      env.cancel();
    },
    async analyze(
      range: { from?: number; to?: number },
      onProgress: (fraction: number) => void,
    ): Promise<ChordAnalysis> {
      const open = file();
      const player = state();
      if (!open || !player?.loaded)
        throw new Error("Open a recording in the player first.");
      if (open.size > MEDIA_TRANSCRIBE_MAX_BYTES)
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
      try {
        samples = await env.decode(open);
      } catch (error) {
        if (error instanceof RangeError) throw new Error(MEMORY_MESSAGE);
        throw new Error(
          "This browser can't read the sound in this file. Try an MP3, M4A or WAV file.",
        );
      }
      if (mine !== generation) throw new Error(CANCELLED_MESSAGE);
      return env.analyse(samples, { from, to }, onProgress);
    },
  };
}
