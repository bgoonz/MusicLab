import {
  TRANSCRIBE_LIMITS,
  type MediaState,
  type Transcription,
} from "@practice-lab/protocol";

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
