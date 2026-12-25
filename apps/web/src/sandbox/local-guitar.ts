import {
  TranscribedNoteSchema,
  TRANSCRIBE_LIMITS,
  type TranscribedNote,
  type Transcription,
} from "@practice-lab/protocol";
import { pickLine } from "../../../../packages/sdk/src/song/lines";
import { localOrigin } from "./local-origin";
import { passageWav } from "./local-parts";

/**
 * The one-guitar experiment (E31.2 in docs/human-tasks.md): a guitar model on the developer's own computer
 * (services/transcription/guitar_server.py) in place of Basic Pitch, only when the musician answers "What's
 * playing in this song?" with one guitar and nothing else. Only a development build, only in a browser told
 * where it runs (`localStorage["practice-lab:local-guitar"]`, "1" for the default address), only at an address
 * on this computer. The model isn't licensed to ship: nothing here may be turned on in a production build.
 */
export const LOCAL_GUITAR_KEY = "practice-lab:local-guitar";
export const LOCAL_GUITAR_DEFAULT = "http://127.0.0.1:8792";

export function localGuitarOrigin(
  read?: () => string | null,
  dev?: boolean,
): string | null {
  return localOrigin(LOCAL_GUITAR_KEY, LOCAL_GUITAR_DEFAULT, read, dev);
}

export const LOCAL_GUITAR_DOWN =
  "The guitar model isn't running on this computer. Start it with services/transcription/guitar_server.py.";

/**
 * The model's notes as the app sends a tool Basic Pitch's (Transcription with `lines`). Its attacks are sure,
 * so they are their own `struck`; one line alone is the top of what it heard, as the bench scores it.
 */
export function guitarTranscription(
  notes: TranscribedNote[],
  seconds: number,
): Transcription {
  const kept = notes.slice(0, TRANSCRIBE_LIMITS.songNotes);
  return {
    notes: kept,
    lines: {
      solo: pickLine(kept, "top", 0),
      melody: pickLine(kept, "top", 55),
      bass: pickLine(kept, "bottom", 55),
      struck: kept,
    },
    seconds,
    truncated: notes.length > kept.length,
  };
}

/** Hears a passage with the model at `origin`; times come back in the file's timeline. Throws a sentence to show. */
export function createLocalGuitar(
  origin: string,
  send: typeof fetch = (...a) => fetch(...a),
) {
  return async function hear(
    samples: Float32Array,
    rate: number,
    range: { from: number; to: number },
  ): Promise<Transcription> {
    let response: Response;
    try {
      response = await send(`${origin}/transcribe`, {
        method: "POST",
        headers: { "Content-Type": "audio/wav" },
        body: passageWav(samples, rate, range.from, range.to),
      });
    } catch {
      throw new Error(LOCAL_GUITAR_DOWN);
    }
    const answer = (await response.json().catch(() => null)) as {
      notes?: unknown;
      error?: unknown;
    } | null;
    if (!response.ok || !Array.isArray(answer?.notes))
      throw new Error(
        typeof answer?.error === "string"
          ? `The guitar model: ${answer.error}`
          : "The guitar model couldn't write this recording.",
      );
    const notes = answer.notes.flatMap((n) => {
      const note = TranscribedNoteSchema.safeParse(n);
      return note.success
        ? [{ ...note.data, time: note.data.time + range.from }]
        : [];
    });
    return guitarTranscription(notes, Math.max(0, range.to - range.from));
  };
}
