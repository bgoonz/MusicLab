/**
 * A recording for Basic Pitch, handed over so that the model's library can take it (transcribe-worker.ts).
 *
 * The library cuts a whole recording into its two-second windows on the GPU in one go, sixteen at a time.
 * When one window is left over (17 windows, 33, 49 … 129: any recording whose length falls in the last
 * 1.6 seconds of every 26, about one song in sixteen) TensorFlow.js writes a shader for that which doesn't
 * compile ("'getT1': no matching overloaded function", found 18 December 2026), and the song gets no notes
 * at all. Two things keep clear of it:
 *
 * - A recording that would make such a count gets one window of silence after it. The library puts silence
 *   after the samples anyway, so no window hears anything different, and the rows past the recording's end
 *   are dropped.
 * - A long recording is handed over a stretch at a time, so no stretch is longer than the ones every
 *   browser test hears. Each stretch starts one window early and ends one late, and only the windows
 *   between are kept: every kept window holds exactly the samples it would in one go, so the model's
 *   answer is the same, row for row.
 */

/** The library's own framing (@spotify/basic-pitch 1.0.1, inference.js). */
const RATE = 22_050;
const FFT_HOP = 256;
/** Samples in a window the model hears at once. */
export const WINDOW = RATE * 2 - FFT_HOP;
/** Samples two neighbouring windows share: 30 of the model's frames. */
const OVERLAP = 30 * FFT_HOP;
/** Samples each window answers for. */
export const HOP = WINDOW - OVERLAP;
/** The silence the library puts before the samples, half an overlap. */
export const LEAD = OVERLAP / 2;

/** How many windows the library cuts this many samples into. */
export const windowCount = (samples: number) =>
  samples > 0 ? Math.ceil((LEAD + samples) / HOP) : 0;

/** How many rows (frames of 88 notes) the library answers for this many samples. */
export const rowCount = (samples: number) =>
  Math.floor(samples * (Math.floor(RATE / FFT_HOP) / RATE));

/** Whether the library can't cut this many windows (see above): one left over after sixteens. */
export const leavesOneOver = (windows: number) =>
  windows > 1 && windows % 16 === 1;

export interface ModelPiece {
  /** The samples to hand the model: from, up to and not including to. */
  from: number;
  to: number;
  /** Samples of silence to put after them, so the library can cut the windows. */
  pad: number;
  /** Windows at its start that only give the first kept one its real surroundings. */
  skip: number;
  /** Windows to keep after those; any after them are thrown away too. */
  take: number;
}

/**
 * The stretches to hear one after another. A recording of at most `windows` windows is one stretch, whole,
 * exactly as before. 40 windows are about 65 seconds, a length every browser test hears without trouble.
 */
export function modelPieces(samples: number, windows = 40): ModelPiece[] {
  const count = windowCount(samples);
  const piece = (from: number, to: number, skip: number, take: number) => ({
    from,
    to,
    pad: leavesOneOver(windowCount(to - from)) ? HOP : 0,
    skip,
    take,
  });
  if (count <= windows) return [piece(0, samples, 0, count)];
  const pieces: ModelPiece[] = [];
  for (let first = 0; first < count; first += windows) {
    const end = Math.min(count, first + windows);
    const skip = first ? 1 : 0;
    pieces.push(
      piece(
        (first - skip) * HOP,
        // One window past the last kept one: its samples are that window's surroundings, and the library
        // counts the rows it gives back from the stretch's length.
        Math.min(samples, (end + 1) * HOP + LEAD),
        skip,
        end - first,
      ),
    );
  }
  return pieces;
}

/** A stretch's samples as the model gets them: the recording's own, with any silence after them. */
export function pieceSamples(samples: Float32Array, piece: ModelPiece) {
  if (!piece.pad)
    return piece.from === 0 && piece.to === samples.length
      ? samples
      : samples.subarray(piece.from, piece.to);
  const padded = new Float32Array(piece.to - piece.from + piece.pad);
  padded.set(samples.subarray(piece.from, piece.to));
  return padded;
}
