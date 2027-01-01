import { apiFetch, isTemporaryStatus, pause } from "@practice-lab/protocol";
import { fetchFreeOffer } from "../../services/ai/builds/generation";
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
import { SENDS_SONGS } from "../media/stems/stems";

/**
 * Song Studio's notes, written by MuScriptor on the app's GPU service (services/transcription/app.py; Kyutai's
 * permission, 20 December 2026): each instrument the musician names on a part of its own. Free for everyone,
 * signed in or not, up to a monthly budget the Worker keeps (apps/worker/src/song-studio/notes.ts). The Worker gives a
 * ticket; the recording goes straight to the service, which answers with a job; the app asks after it every few
 * seconds until the notes are written. Any refusal or failure is a sentence the tool shows before writing the
 * song the usual way.
 *
 * The usual answer gives the notes once. When it, or the job's address, is lost on the way, the app asks the Worker for
 * a pass to the same song (`/free/notes/again`, by the ticket's `song`), with which the service gives the notes as often
 * as asked for about ten minutes after they were finished. That counts as no new song. A Worker without `song` in its
 * ticket is an older one: then a lost answer is lost.
 */

let offered: Promise<boolean> | null = null;
let known: boolean | null = null;
let six = false;
let piano = false;

/** Whether the service is set up and has budget this month (the Worker's public offer), asked until it answers. */
export function notesAreOffered(): Promise<boolean> {
  if (!SENDS_SONGS) return Promise.resolve((known = false));
  offered ??= fetchFreeOffer()
    .catch(() => null)
    .then((offer) => {
      // No answer (offline, a passing error) isn't a no: ask again next time.
      if (!offer) {
        offered = null;
        return known ?? false;
      }
      six = Boolean(offer.notes?.parts);
      piano = Boolean(offer.notes?.piano);
      return (known = Boolean(offer.notes));
    });
  return offered;
}

/** What the offer said once it has: null before. A tool starting before it knows is told no. */
export const notesOfferedNow = (): boolean | null => known;
/** Whether the service takes a separated song's six parts, a model for each: the offer's word, no until it is in. */
export const notesTakeSix = (): boolean => six;
/** Whether it writes a piano playing alone: the offer's word too. */
export const notesTakePiano = (): boolean => piano;
/** Who writes a song's notes when each part has its own model (services/transcription/part_models.py, AUTO). */
export const NOTES_BY =
  "MuScriptor (Kyutai, Mirelo), Dettato (kobimusic) and Tsumugi (anime-song)";

/** How long the app waits for a song to be written: a 6.5-minute song is about 2 minutes on the GPU. */
export const NOTES_WAIT_MS = 8 * 60 * 1000;

/** Longer than this from one ask to the next, the device was asleep. */
const ASLEEP_MS = 60_000;

/** Cut off on the way, and not to be had again. */
const LOST =
  "The notes were written, but the connection dropped before they arrived.";

const TOO_LONG = "MuScriptor took too long with this song.";

/** How often a pass is asked for again when the Worker couldn't tell that it's this app asking. */
const UNCONFIRMED_TRIES = 5;

export interface NotesEnv {
  idToken(): Promise<string | null>;
  fetch?: typeof fetch;
  ticket?: typeof workerFetch;
  /** Where this browser's id is kept (stemsDevice); localStorage by default. */
  storage?: Pick<Storage, "getItem" | "setItem"> | null;
  /**
   * Songs the service is still writing, by what was asked for: kept from when one is taken until its notes are here (or
   * it failed), so a page that was closed meanwhile asks after the same job. Nothing is sent or counted again. What is
   * kept is a word of this file's own (`written`), never to be logged: with it the notes can be asked for.
   */
  jobs?: {
    get(asked: string): string | null;
    set(asked: string, job: string | null): void;
  };
  /** Waits between asking after the job (tests pass no wait). */
  wait?(ms: number): Promise<void>;
  now?(): number;
}

const UNAVAILABLE = "Writing each instrument apart isn't available right now.";

/** A song the service has: the address its job answers at (null when that never arrived), and the ticket's `song`. */
interface Sent {
  at: string | null;
  song: string | null;
}
/** Kept as "address#song"; one kept before `song` came is the address alone. */
const written = ({ at, song }: Sent) => `${at ?? ""}${song ? `#${song}` : ""}`;
function readSent(kept: string): Sent {
  const cut = kept.indexOf("#");
  return cut < 0
    ? { at: kept, song: null }
    : { at: kept.slice(0, cut) || null, song: kept.slice(cut + 1) };
}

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
  /** The Worker, asked as whoever is here: the same account or browser gets its own song again. */
  async function askWorker(
    path: string,
    body: { song?: string; piano?: boolean },
    idToken: string | null,
  ) {
    const ask = env.ticket ?? workerFetch;
    const answer = await ask(path, {
      idToken,
      body: idToken ? body : { ...body, device: stemsDevice(env.storage) },
      appCheck: true,
    }).catch(() => null);
    const said = (await answer?.json().catch(() => null)) as {
      url?: unknown;
      token?: unknown;
      song?: unknown;
      code?: unknown;
      error?: unknown;
    } | null;
    return { answer, said };
  }
  /** Sends the song with a ticket. `keep` is told of it as soon as it may have reached the service. */
  async function start(
    samples: Float32Array,
    rate: number,
    range: PartsRange,
    query: string,
    keep: (sent: Sent) => void,
  ): Promise<Sent> {
    const { answer, said: ticket } = await askWorker(
      "/free/notes/ticket",
      range.piano ? { piano: true } : {},
      await env.idToken().catch(() => null),
    );
    if (
      !answer?.ok ||
      typeof ticket?.url !== "string" ||
      typeof ticket.token !== "string"
    )
      throw new Error(
        typeof ticket?.error === "string" ? ticket.error : UNAVAILABLE,
      );
    const url = ticket.url;
    const song =
      typeof ticket.song === "string" && ticket.song ? ticket.song : null;
    if (song) keep({ at: null, song });
    const started = await send(`${url}${query}`, {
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
    if (started?.status === 202 && typeof job?.job === "string") {
      const sent = { at: `${url}/${encodeURIComponent(job.job)}`, song };
      keep(sent);
      return sent;
    }
    // No answer, or one cut off: the service may well have taken the song.
    if (song && (!started || (started.ok && !job))) return { at: null, song };
    throw new Error(
      typeof job?.detail === "string"
        ? job.detail
        : "MuScriptor couldn't take the song. Try again in a minute.",
    );
  }
  /** A pass to a song's notes; null when asking went wrong in passing. `unconfirmed`: how often it was, so far. */
  async function passTo(song: string, unconfirmed: { times: number }) {
    // Signed in, but with no fresh token just now: asked as a visitor, the song would be somebody else's.
    const idToken = await env.idToken().catch(() => undefined);
    if (idToken === undefined) return null;
    const { answer, said } = await askWorker(
      "/free/notes/again",
      { song },
      idToken,
    );
    if (
      answer?.ok &&
      typeof said?.url === "string" &&
      typeof said.token === "string"
    )
      return { url: said.url, token: said.token };
    if (!answer || answer.ok || isTemporaryStatus(answer.status)) return null;
    // Each ask gets an App Check token of its own, and just after a dropped connection there may be none.
    if (said?.code === "app_check" && ++unconfirmed.times < UNCONFIRMED_TRIES)
      return null;
    // An older Worker (rolled back) has no such page: its own 404 says nothing about the song.
    const why = answer.status === 404 && said?.code !== "notes_gone";
    throw new Error(
      !why && typeof said?.error === "string" ? said.error : LOST,
    );
  }
  /** Asks after a song until its notes are written. */
  async function answerOf({ at, song }: Sent): Promise<unknown> {
    let deadline = now() + NOTES_WAIT_MS;
    let looked = now();
    let dropped = false;
    /** The usual answer was lost, or never had an address: from here on it is asked for with a pass. */
    let again = song !== null && at === null;
    let pass: { url: string; token: string } | null = null;
    let tries = 0;
    const unconfirmed = { times: 0 };
    for (let times = 0; ; times++) {
      await wait(
        again
          ? Math.min(3000 + 1000 * tries++, 10_000)
          : times < 15
            ? 2000
            : 4000,
      );
      // The device slept meanwhile: that time wasn't spent asking.
      const gap = now() - looked;
      if (gap > ASLEEP_MS) deadline += gap;
      looked = now();
      if (again && song) {
        pass ??= await passTo(song, unconfirmed);
        if (!pass) {
          if (now() > deadline) throw new Error(TOO_LONG);
          continue;
        }
      }
      // A dropped connection on one ask, or a passing refusal, is tried again: the job goes on without it.
      const reply = await send(
        pass ? `${pass.url}/again` : at!,
        pass
          ? {
              method: "GET",
              headers: { Authorization: `Bearer ${pass.token}` },
            }
          : { method: "GET" },
      ).catch(() => null);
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
      // The pass ran out while the song waited its turn: a new one.
      const stale = pass !== null && reply?.status === 401;
      if (stale) pass = null;
      // Its notes went out, here or to a page closed since, and may not have arrived.
      const gone = song !== null && !again && reply?.status === 404;
      if (song && (dropped || gone)) again = true;
      if (
        !reply ||
        unreadable ||
        reply.status === 202 ||
        passing ||
        stale ||
        gone
      ) {
        if (now() > deadline) throw new Error(unreadable ? LOST : TOO_LONG);
        continue;
      }
      if (reply.status === 404 && dropped && !song) throw new Error(LOST);
      if (!reply.ok)
        throw new Error(
          typeof body?.detail === "string"
            ? body.detail
            : "MuScriptor couldn't write this recording.",
        );
      return body;
    }
  }
  return async function hear(
    samples: Float32Array,
    rate: number,
    range: PartsRange,
  ): Promise<HeardParts> {
    const named = namedOf(range.instruments);
    const query = partsQuery(named, range);
    const asked = `${query}|${Math.round(range.from)}|${Math.round(range.to)}`;
    const kept = env.jobs?.get(asked);
    try {
      const sent = kept
        ? readSent(kept)
        : await start(samples, rate, range, query, (taken) =>
            env.jobs?.set(asked, written(taken)),
          );
      return readHeard(await answerOf(sent), named, range);
    } finally {
      env.jobs?.set(asked, null);
    }
  };
}
