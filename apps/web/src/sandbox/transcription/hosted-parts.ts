import { apiFetch, isTemporaryStatus, pause } from "@practice-lab/protocol";
import { fetchFreeOffer } from "../../services/ai/generation";
import { workerFetch } from "../../services/worker-request";
import {
  namedOf,
  partsQuery,
  partsWav,
  readHeard,
  type HeardParts,
  type PartsRange,
} from "./local-parts";
import { stemsDevice } from "../../services/device-id";

/**
 * Song Studio's notes, written by MuScriptor on the app's GPU service (services/transcription/app.py; Kyutai's
 * permission, 20 December 2026): each instrument the musician names on a part of its own. Free for everyone,
 * signed in or not, up to a monthly budget the Worker keeps (apps/worker/src/song-studio/notes.ts). The Worker gives a
 * ticket; the recording goes straight to the service, which answers with a job; the app asks after it every few
 * seconds until the notes are written. Any refusal or failure is a sentence the tool shows before writing the
 * song the usual way.
 */

let offered: Promise<boolean> | null = null;
let known: boolean | null = null;
let six = false;

/** Whether the service is set up and has budget this month (the Worker's public offer), asked until it answers. */
export function notesAreOffered(): Promise<boolean> {
  offered ??= fetchFreeOffer()
    .catch(() => null)
    .then((offer) => {
      // No answer (offline, a passing error) isn't a no: ask again next time.
      if (!offer) offered = null;
      six = Boolean(offer?.notes?.parts);
      return (known = Boolean(offer?.notes));
    });
  return offered;
}

/** What the offer said once it has: null before. A tool starting before it knows is told no. */
export const notesOfferedNow = (): boolean | null => known;
/** Whether the service takes a separated song's six parts, a model for each: the offer's word, no until it is in. */
export const notesTakeSix = (): boolean => six;
/** Who writes a song's notes when each part has its own model (services/transcription/part_models.py, AUTO). */
export const NOTES_BY =
  "MuScriptor (Kyutai, Mirelo), Dettato (kobimusic) and Tsumugi (anime-song)";

/** How long the app waits for a song to be written: a 6.5-minute song is about 2 minutes on the GPU. */
export const NOTES_WAIT_MS = 8 * 60 * 1000;

/** The service gives a song's notes once: an answer cut off on its way here can't be asked for again. */
const LOST =
  "The notes were written, but the connection dropped before they arrived.";

export interface NotesEnv {
  idToken(): Promise<string | null>;
  fetch?: typeof fetch;
  ticket?: typeof workerFetch;
  /** Where this browser's id is kept (stemsDevice); localStorage by default. */
  storage?: Pick<Storage, "getItem" | "setItem"> | null;
  /** Waits between asking after the job (tests pass no wait). */
  wait?(ms: number): Promise<void>;
  now?(): number;
}

const UNAVAILABLE = "Writing each instrument apart isn't available right now.";

/**
 * Notes per instrument from the app's MuScriptor service, as createLocalParts gives them from a developer's own
 * computer: `instruments` are the song's, and times come back in the file's timeline.
 */
export function createHostedParts(env: NotesEnv) {
  // Each is sent once: the song was paid for with its ticket, and the asking below is its own retry.
  const send = (url: string, init: RequestInit) =>
    apiFetch("never", url, init, { fetch: env.fetch });
  const wait = env.wait ?? pause;
  const now = env.now ?? (() => Date.now());
  return async function hear(
    samples: Float32Array,
    rate: number,
    range: PartsRange,
  ): Promise<HeardParts> {
    const named = namedOf(range.instruments);
    const idToken = await env.idToken().catch(() => null);
    const ask = env.ticket ?? workerFetch;
    const answer = await ask("/free/notes/ticket", {
      idToken,
      body: idToken ? {} : { device: stemsDevice(env.storage) },
      appCheck: true,
    }).catch(() => null);
    const ticket = (await answer?.json().catch(() => null)) as {
      url?: unknown;
      token?: unknown;
      error?: unknown;
    } | null;
    if (
      !answer?.ok ||
      typeof ticket?.url !== "string" ||
      typeof ticket.token !== "string"
    )
      throw new Error(
        typeof ticket?.error === "string" ? ticket.error : UNAVAILABLE,
      );
    const url = ticket.url;
    const started = await send(`${url}${partsQuery(named, range)}`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${ticket.token}`,
        "Content-Type": "audio/wav",
      },
      body: partsWav(samples, rate, range),
    }).catch(() => null);
    const job = (await started?.json().catch(() => null)) as {
      job?: unknown;
      detail?: unknown;
    } | null;
    if (started?.status !== 202 || typeof job?.job !== "string")
      throw new Error(
        typeof job?.detail === "string"
          ? job.detail
          : "MuScriptor couldn't take the song. Try again in a minute.",
      );
    const at = `${url}/${encodeURIComponent(job.job)}`;
    const deadline = now() + NOTES_WAIT_MS;
    let dropped = false;
    for (let asked = 0; ; asked++) {
      await wait(asked < 15 ? 2000 : 4000);
      // A dropped connection on one ask, or a passing refusal, is tried again: the job goes on without it.
      const reply = await send(at, { method: "GET" }).catch(() => null);
      const body = (await reply?.json().catch(() => null)) as {
        detail?: unknown;
      } | null;
      // With a sentence, it's the service saying how the job ended; without one, only that ask went wrong.
      const passing =
        reply &&
        isTemporaryStatus(reply.status) &&
        typeof body?.detail !== "string";
      const unreadable =
        !!reply?.ok &&
        reply.status !== 202 &&
        (!body || typeof body !== "object");
      if (!reply || unreadable) dropped = true;
      if (!reply || unreadable || reply.status === 202 || passing) {
        if (now() > deadline)
          throw new Error(
            unreadable ? LOST : "MuScriptor took too long with this song.",
          );
        continue;
      }
      if (reply.status === 404 && dropped) throw new Error(LOST);
      if (!reply.ok)
        throw new Error(
          typeof body?.detail === "string"
            ? body.detail
            : "MuScriptor couldn't write this recording.",
        );
      return readHeard(body, named, range);
    }
  };
}
