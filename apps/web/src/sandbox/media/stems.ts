import { cutName } from "../../services/files/cut-name";
import {
  apiFetch,
  AUDIO_PEAKS,
  FINE_STEMS,
  STEMS,
  STEMS_MAX_BYTES,
  STEM_PARTS,
  type FineStem,
  type Stem,
  type StemLevels,
  type StemPart,
  type StemSource,
} from "@practice-lab/protocol";
import type { PartSource } from "../transcription/part-loudness";
import { decodeAudio } from "../../services/recordings/decode-audio";
import { waveformPeaks } from "../../services/recordings/takes";
import { fetchFreeOffer } from "../../services/ai/generation";
import { msg, t } from "../../i18n";
import { workerFetch } from "../../services/worker-request";
import { IS_NATIVE } from "../../platform";

/**
 * Stems for the media player (docs/plans/song-studio.md). The musician's song goes to the separation
 * service once, with a ticket from the Worker; the stems come back as one zip and are kept on this
 * device, so the next visit uploads nothing. Everything here fails soft: without stems the player
 * plays the file as before.
 *
 * A set always has the four that make the whole song (vocals, drums, bass, other). One separated since
 * 20 December 2026 also has guitar, piano and rest, the pieces of `other`; one kept from before, or from
 * a rolled-back service, has only the four, and plays and opens the same.
 */
export type StemSet = Record<Stem, Blob> & Partial<Record<FineStem, Blob>>;

/** Whether a set has the finer pieces of `other` (all three: a set with some of them uses none). */
export function hasFineStems(set: Partial<Record<StemPart, Blob>>): boolean {
  return FINE_STEMS.every((stem) => Boolean(set[stem]));
}

/** The parts a set has, in the order they are shown: the four, or seven. */
export function stemParts(set: StemSet): readonly StemPart[] {
  return hasFineStems(set) ? STEM_PARTS : STEMS;
}

/** The files in a zip written without compression (the service stores AAC, which doesn't shrink). */
export function unzipStored(bytes: ArrayBuffer): Map<string, Uint8Array> {
  const view = new DataView(bytes);
  const files = new Map<string, Uint8Array>();
  // The end-of-central-directory record is in the last 64 KiB.
  let end = -1;
  for (
    let i = bytes.byteLength - 22;
    i >= Math.max(0, bytes.byteLength - 65_557);
    i--
  )
    if (view.getUint32(i, true) === 0x06054b50) {
      end = i;
      break;
    }
  if (end < 0) throw new Error("not a zip");
  const count = view.getUint16(end + 10, true);
  let at = view.getUint32(end + 16, true);
  const text = new TextDecoder();
  for (let n = 0; n < count; n++) {
    if (view.getUint32(at, true) !== 0x02014b50) throw new Error("bad zip");
    const method = view.getUint16(at + 10, true);
    const size = view.getUint32(at + 20, true);
    const nameLength = view.getUint16(at + 28, true);
    const extraLength = view.getUint16(at + 30, true);
    const commentLength = view.getUint16(at + 32, true);
    const local = view.getUint32(at + 42, true);
    const name = text.decode(new Uint8Array(bytes, at + 46, nameLength));
    if (method !== 0) throw new Error("compressed zip");
    const dataAt =
      local +
      30 +
      view.getUint16(local + 26, true) +
      view.getUint16(local + 28, true);
    files.set(name, new Uint8Array(bytes, dataAt, size));
    at += 46 + nameLength + extraLength + commentLength;
  }
  return files;
}

/**
 * The stems in the service's zip (`drums.m4a` …): the four, which must all be there, and guitar, piano
 * and rest when the service sent all three (a service from before, or rolled back, sends only the four).
 */
export function stemsFromZip(bytes: ArrayBuffer): StemSet {
  const files = unzipStored(bytes);
  const set = {} as StemSet;
  const take = (stem: StemPart) => {
    const name = [...files.keys()].find((n) => n.startsWith(`${stem}.`));
    if (!name) return null;
    const type = name.endsWith(".wav") ? "audio/wav" : "audio/mp4";
    return new Blob([files.get(name)!.slice()], { type });
  };
  for (const stem of STEMS) {
    const blob = take(stem);
    if (!blob) throw new Error(`no ${stem}`);
    set[stem] = blob;
  }
  const fine = FINE_STEMS.map(take);
  if (fine.every(Boolean))
    FINE_STEMS.forEach((stem, i) => (set[stem] = fine[i]!));
  return set;
}

/**
 * Whether this build may send a song to the separation and notes services. Not the iPhone and Android apps: they carry
 * no App Check key, and the Worker gives no ticket without one, so a press there could only be refused (31 December 2026).
 * Making them work in the app also changes its App Store answer about audio (docs/plans/app-store-listing.md).
 */
export const SENDS_SONGS = !IS_NATIVE;

let offered: Promise<boolean> | null = null;
/** Whether the separation service is set up (the Worker's public offer), asked until it answers. */
export function stemsAreOffered(): Promise<boolean> {
  if (!SENDS_SONGS) return Promise.resolve(false);
  offered ??= fetchFreeOffer()
    .catch(() => null)
    .then((offer) => {
      // No answer (offline, a passing error) isn't a no: ask again next time.
      if (!offer) offered = null;
      return Boolean(offer?.stems);
    });
  return offered;
}

export interface SeparateEnv {
  idToken(): Promise<string | null>;
  fetch?: typeof fetch;
  ticket?: typeof workerFetch;
  /** Where this browser's id is kept; localStorage by default. */
  storage?: Pick<Storage, "getItem" | "setItem"> | null;
}

/**
 * Whether this person can separate a song now (the Worker's stems.ts, Bryan 21 December 2026): free,
 * with how many songs are left today, or not until tomorrow, with the sentence why. Nothing costs credit.
 */
export type StemsQuote =
  | { pay: "free"; left: number; of: number; signedIn: boolean }
  | { pay: "none"; code: string; error: string };

const BUSY = msg(
  "The separation service is busy right now, so your song wasn't separated. This didn't use one of today's songs. Try again in a few minutes.",
);

/** The Worker's refusal, with its code: stems_sign_in, stems_daily, stems_all… */
export class StemsRefusal extends Error {
  constructor(
    message: string,
    readonly code: string,
  ) {
    super(message);
  }
}

const DEVICE_KEY = "practice-lab.stems-device";
const DEVICE = /^[\w-]{16,64}$/;
let pageDevice: string | null = null;

function localStore(): Pick<Storage, "getItem" | "setItem"> | null {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

/**
 * This browser's random id, sent only signed out: the Worker counts free songs by it and by the
 * network, so clearing it doesn't start the count again. Kept for the page when storage is blocked.
 */
export function stemsDevice(
  storage: Pick<Storage, "getItem" | "setItem"> | null = localStore(),
): string {
  try {
    const kept = storage?.getItem(DEVICE_KEY);
    if (kept && DEVICE.test(kept)) return kept;
    if (!storage) throw new Error("no storage");
    const made = crypto.randomUUID();
    storage.setItem(DEVICE_KEY, made);
    return made;
  } catch {
    return (pageDevice ??= crypto.randomUUID());
  }
}

/** The Worker's answer, checked; null when it doesn't say (an older Worker, offline). */
function readQuote(json: unknown): StemsQuote | null {
  const q = json as Record<string, unknown> | null;
  const n = (v: unknown) => (typeof v === "number" && v >= 0 ? v : null);
  if (q?.pay === "free" && n(q.left) !== null && n(q.of) !== null)
    return {
      pay: "free",
      left: n(q.left)!,
      of: n(q.of)!,
      signedIn: q.signedIn === true,
    };
  if (q?.pay === "none" && typeof q.code === "string")
    return {
      pay: "none",
      code: q.code,
      error:
        typeof q.error === "string"
          ? q.error
          : "Separating isn't available right now.",
    };
  return null;
}

/** Whether the next song can be separated, before anything is sent. Null when the Worker can't say. */
export async function stemsQuote(env: SeparateEnv): Promise<StemsQuote | null> {
  const idToken = await env.idToken().catch(() => null);
  const ask = env.ticket ?? workerFetch;
  const answer = await ask("/free/stems/status", {
    idToken,
    body: idToken ? {} : { device: stemsDevice(env.storage) },
    appCheck: false,
    retry: "read",
  }).catch(() => null);
  if (!answer?.ok) return null;
  return readQuote(await answer.json().catch(() => null));
}

/**
 * Sends the song to the separation service and returns its stems; throws a sentence to show (a
 * StemsRefusal when the Worker said no).
 */
export async function separate(file: Blob, env: SeparateEnv): Promise<StemSet> {
  if (file.size > STEMS_MAX_BYTES)
    throw new Error("This file is too large to separate (60 MB at most).");
  const idToken = await env.idToken().catch(() => null);
  const ask = env.ticket ?? workerFetch;
  const answer = await ask("/free/stems/ticket", {
    idToken,
    body: idToken ? {} : { device: stemsDevice(env.storage) },
    appCheck: true,
  }).catch(() => null);
  if (!answer)
    throw new Error(
      t(
        "Practice Lab couldn't be reached. Check your connection, then try again.",
      ),
    );
  const ticket = (await answer.json().catch(() => null)) as {
    url?: string;
    token?: string;
    error?: string;
    code?: string;
  } | null;
  if (!answer.ok || !ticket?.url || !ticket.token)
    throw new StemsRefusal(
      ticket?.error ??
        (answer.status === 401
          ? "Sign in to separate the instruments."
          : "Separating isn't available right now."),
      ticket?.code ?? "unavailable",
    );
  // Never sent again by itself: up to 60 MB, another of the day's songs and a second wait of minutes,
  // when what helps is pressing again a little later.
  const response = await apiFetch(
    "never",
    ticket.url,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${ticket.token}`,
        "Content-Type": "application/octet-stream",
      },
      body: file,
    },
    { fetch: env.fetch },
  ).catch(() => null);
  if (!response?.ok) {
    const detail = (await response?.json().catch(() => null)) as {
      detail?: string;
    } | null;
    // The service gave up before the song was done: every GPU was taken. It told the Worker so, and the
    // Worker gives the try back. A minute isn't long enough for one to come free.
    if (detail?.detail?.startsWith?.("Separating took too long"))
      throw new Error(t(BUSY));
    throw new Error(
      typeof detail?.detail === "string"
        ? detail.detail
        : "The song couldn't be separated. Try again in a minute.",
    );
  }
  try {
    return stemsFromZip(await response.arrayBuffer());
  } catch {
    throw new Error("The separated song came back damaged. Try again.");
  }
}

// --- Kept on the device (the browser's private file system), one folder a song. ---

/**
 * A song's folder. The key ends in the song's size and length: where it is too long to be a name whole, a hash of all of
 * it takes the place of its end, or two long names that begin alike would share a folder.
 */
export async function stemsFolderName(key: string): Promise<string> {
  const name = key.replace(/[^\w.-]+/g, "_");
  if (name.length <= 120) return name;
  const hash = new Uint8Array(
    await crypto.subtle.digest("SHA-256", new TextEncoder().encode(key)),
  );
  const mark = [...hash.slice(0, 10)]
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
  return `${name.slice(0, 99)}-${mark}`;
}

/**
 * Before 31 December 2026 a long name was only cut short, so two songs could share a folder. `sure`: enough of this
 * song's size is left in it to know that it's this one's. Null for a name that was never cut.
 */
export function cutFolderName(
  key: string,
): { name: string; sure: boolean } | null {
  const name = key.replace(/[^\w.-]+/g, "_");
  if (name.length <= 120) return null;
  const end = /_(\d+)_\d+$/.exec(name);
  return {
    name: name.slice(0, 120),
    sure: end !== null && 120 >= end.index + 1 + Math.min(4, end[1]!.length),
  };
}

/** Beside the parts in a song's folder: what the list in Settings says of it (stored-songs.ts). */
export const ABOUT_FILE = "song.json";
/** A song deleted in Settings while a page still plays it: kept from being opened again until its folder can go. */
export const DELETED_FILE = "deleted";

export const isDeleted = (dir: FileSystemDirectoryHandle) =>
  dir.getFileHandle(DELETED_FILE).then(
    () => true,
    () => false,
  );

/** Notes a song's name and when it was separated: its folder's name is cut and has no spaces. Nobody waits for it. */
async function noteSong(
  dir: FileSystemDirectoryHandle,
  key: string,
  at: number,
) {
  try {
    const name = /^file:(.*):\d+:\d+$/s.exec(key)?.[1];
    if (!name) return;
    const file = await dir.getFileHandle(ABOUT_FILE, { create: true });
    const writer = await file.createWritable();
    await writer.write(JSON.stringify({ name, at }));
    await writer.close();
  } catch {
    // The list then reads the name off the folder.
  }
}

export const allStems = async (create: boolean) =>
  (await navigator.storage.getDirectory()).getDirectoryHandle("stems", {
    create,
  });

async function folder(key: string, create: boolean) {
  const all = await allStems(create);
  const name = await stemsFolderName(key);
  return all.getDirectoryHandle(name, { create });
}

/** The folder a song with a long name had before; one that may be another song's goes, as nothing opens it now. */
async function cutFolder(key: string) {
  const cut = cutFolderName(key);
  if (!cut) return null;
  const all = await allStems(false);
  if (cut.sure) return all.getDirectoryHandle(cut.name);
  await all.removeEntry(cut.name, { recursive: true }).catch(() => {});
  return null;
}

/** Whether the stems are on the device now. */
export async function saveStems(key: string, set: StemSet): Promise<boolean> {
  try {
    const dir = await folder(key, true);
    // Deleted before, and separated again.
    if (await isDeleted(dir)) await dir.removeEntry(DELETED_FILE);
    // The four main parts last: a set cut short (the page closed) then reads as none, not as a song that never had
    // its guitar and piano apart.
    for (const stem of [...stemParts(set)].reverse()) {
      const handle = await dir.getFileHandle(stem, { create: true });
      const writer = await handle.createWritable();
      try {
        await writer.write(set[stem]!);
        await writer.close();
      } catch (error) {
        await writer.abort().catch(() => {});
        throw error;
      }
    }
    void noteSong(dir, key, Date.now());
    return true;
  } catch {
    // No private file system here (older WebKit), or it is full: separateAndKeep holds them until the page
    // closes. What was written is no use without the rest, so it doesn't stay to take up room.
    await allStems(false)
      .then(async (all) =>
        all.removeEntry(await stemsFolderName(key), { recursive: true }),
      )
      .catch(() => {});
    return false;
  }
}

/** Songs being separated on this page, by key, and any whose stems the device couldn't store. */
const separations = new Map<string, Promise<StemSet>>();

/** The separation this page already has for a song, running or held; null when there is none. */
export function separationOf(key: string): Promise<StemSet> | null {
  return separations.get(key) ?? null;
}

/** One at a time for a song across this browser's tabs, where it has Web Locks. */
function inTurn<T>(key: string, work: () => Promise<T>): Promise<T> {
  const locks = globalThis.navigator?.locks;
  return locks
    ? (locks.request(`practice-lab:stems:${key}`, work) as Promise<T>)
    : work();
}

/**
 * Separate a song and keep its stems under `key`, whatever the player has open by then: it used one of
 * the day's songs. A song is never sent twice (Bryan, 29 December 2026): asked again while it is being
 * separated, both get the same stems; another tab waits its turn, then takes the ones that were kept.
 * A separation that failed is forgotten, so the next press can try again.
 */
export function separateAndKeep(
  run: () => Promise<StemSet>,
  key: string,
  keep = saveStems,
  load = loadStems,
): Promise<StemSet> {
  const already = separations.get(key);
  if (already) return already;
  const work = inTurn(key, async () => {
    const kept = await load(key);
    if (kept) return { set: kept, stored: true };
    const set = await run();
    return { set, stored: await keep(key, set) };
  }).then(
    ({ set, stored }) => {
      if (stored) separations.delete(key);
      return set;
    },
    (error: unknown) => {
      separations.delete(key);
      throw error;
    },
  );
  separations.set(key, work);
  return work;
}

export async function loadStems(key: string): Promise<StemSet | null> {
  try {
    const dir = await folder(key, false).catch(() => cutFolder(key));
    if (!dir || (await isDeleted(dir))) return null;
    const set = {} as StemSet;
    let at = 0;
    for (const stem of STEMS) {
      const file = await (await dir.getFileHandle(stem)).getFile();
      if (!file.size) return null;
      set[stem] = file;
      at = file.lastModified;
    }
    // Kept before 31 December 2026, without its name.
    dir.getFileHandle(ABOUT_FILE).catch(() => noteSong(dir, key, at));
    // The finer parts, when this song was separated with them (all three, or none are used).
    const fine = await Promise.all(
      FINE_STEMS.map((stem) =>
        dir
          .getFileHandle(stem)
          .then((handle) => handle.getFile())
          .then((file) => (file.size ? file : null))
          .catch(() => null),
      ),
    );
    if (fine.every(Boolean))
      FINE_STEMS.forEach((stem, i) => (set[stem] = fine[i]!));
    return set;
  } catch {
    return null;
  }
}

// --- Playing a mix of the stems: one WAV the player's own element plays, so speed, loop, transpose
// and markers work as they do for any file. ---

/** Interleaved 16-bit PCM as a WAV file. */
export function wavBlob(pcm: Int16Array, channels: number, rate: number): Blob {
  const header = new DataView(new ArrayBuffer(44));
  const ascii = (at: number, word: string) => {
    for (let i = 0; i < word.length; i++)
      header.setUint8(at + i, word.charCodeAt(i));
  };
  ascii(0, "RIFF");
  header.setUint32(4, 36 + pcm.byteLength, true);
  ascii(8, "WAVEfmt ");
  header.setUint32(16, 16, true);
  header.setUint16(20, 1, true);
  header.setUint16(22, channels, true);
  header.setUint32(24, rate, true);
  header.setUint32(28, rate * channels * 2, true);
  header.setUint16(32, channels * 2, true);
  header.setUint16(34, 16, true);
  ascii(36, "data");
  header.setUint32(40, pcm.byteLength, true);
  return new Blob([header, pcm.buffer as ArrayBuffer], { type: "audio/wav" });
}

/**
 * The files that make the sound at `levels`, each with its gain. `other` plays whole unless one of its
 * pieces (guitar, piano, rest) is set apart from it and the set has them: then the three pieces play
 * instead, each at `other` times its own level. A level left out is full.
 */
export function stemGains(
  levels: StemLevels,
  fine: boolean,
): [StemPart, number][] {
  const at = (stem: StemPart) => levels[stem] ?? 1;
  const gains: [StemPart, number][] = [
    ["vocals", at("vocals")],
    ["drums", at("drums")],
    ["bass", at("bass")],
  ];
  if (fine && FINE_STEMS.some((stem) => at(stem) !== 1))
    for (const stem of FINE_STEMS) gains.push([stem, at("other") * at(stem)]);
  else gains.push(["other", at("other")]);
  return gains;
}

/** Every part at full: the player plays the recording itself. */
export function stemsAtFull(levels: StemLevels, fine: boolean): boolean {
  const gains = stemGains(levels, fine);
  return gains.length === STEMS.length && gains.every(([, gain]) => gain === 1);
}

/**
 * The one part playing alone at full level, or null. Its own file is then what the player plays, with
 * nothing to decode or mix, so a part is heard alone at once. `fine`: the set has guitar, piano and rest.
 */
export function stemAlone(levels: StemLevels, fine = false): StemPart | null {
  const on = stemGains(levels, fine).filter(([, gain]) => gain > 0);
  return on.length === 1 && on[0]![1] === 1 ? on[0]![0] : null;
}

const fades = new WeakMap<HTMLMediaElement, number>();

/**
 * Moves a media element's volume to `to` over `ms`, in small steps, so a change of mix mid-song dips
 * instead of cutting off with a click. It is the element's volume, not a Web Audio gain, so a timer steps
 * it; an iPhone ignores element volume and just swaps. A newer fade on the same element stops this one:
 * the promise then gives false.
 */
export function fadeVolume(
  el: HTMLMediaElement,
  to: number,
  ms: number,
): Promise<boolean> {
  const id = (fades.get(el) ?? 0) + 1;
  fades.set(el, id);
  return new Promise((done) => {
    const from = el.volume;
    const start = performance.now();
    const step = () => {
      if (fades.get(el) !== id) return done(false);
      const k = ms > 0 ? Math.min(1, (performance.now() - start) / ms) : 1;
      el.volume = Math.min(1, Math.max(0, from + (to - from) * k));
      if (k < 1) setTimeout(step, 4);
      else done(true);
    };
    step();
  });
}

/** A stem as a file the player's element can open: one kept on the device has lost its type. */
export async function playableStem(blob: Blob): Promise<Blob> {
  if (blob.type) return blob;
  const head = new Uint8Array(await blob.slice(0, 4).arrayBuffer());
  const riff = [0x52, 0x49, 0x46, 0x46].every((byte, i) => head[i] === byte);
  return new Blob([blob], { type: riff ? "audio/wav" : "audio/mp4" });
}

type Decoded = { channels: Float32Array[]; rate: number };

/** The stems mixed at `levels`, as stereo WAV. One stem is decoded at a time to keep memory down. */
export async function mixStems(
  set: StemSet,
  levels: StemLevels,
  decode: (blob: Blob) => Promise<Decoded> = async (blob) => {
    const buffer = await decodeAudio(blob.arrayBuffer());
    return {
      rate: buffer.sampleRate,
      channels: Array.from({ length: buffer.numberOfChannels }, (_, i) =>
        buffer.getChannelData(i),
      ),
    };
  },
): Promise<Blob> {
  let sum: Float32Array | null = null;
  let rate = 44_100;
  for (const [stem, gain] of stemGains(levels, hasFineStems(set))) {
    if (gain <= 0 && sum) continue;
    const decoded = await decode(set[stem]!);
    rate = decoded.rate;
    const left = decoded.channels[0]!;
    const right = decoded.channels[1] ?? left;
    sum ??= new Float32Array(left.length * 2);
    const frames = Math.min(left.length, sum.length / 2);
    if (gain > 0)
      for (let i = 0; i < frames; i++) {
        sum[2 * i]! += left[i]! * gain;
        sum[2 * i + 1]! += right[i]! * gain;
      }
  }
  const mixed = sum ?? new Float32Array(2);
  const pcm = new Int16Array(mixed.length);
  for (let i = 0; i < mixed.length; i++)
    pcm[i] = Math.max(-32768, Math.min(32767, Math.round(mixed[i]! * 32767)));
  return wavBlob(pcm, 2, rate);
}

const power = (channels: Float32Array[]) => {
  let sum = 0;
  let count = 0;
  for (const channel of channels) {
    for (let i = 0; i < channel.length; i++) sum += channel[i]! * channel[i]!;
    count += channel.length;
  }
  return count ? sum / count : 0;
};

/** The mean power of a recording's samples, every channel (for partLevels' `whole`). */
export const meanPower = power;

/**
 * Each part's waveform (the same points as the whole song's) and how loud it is against the whole
 * recording (1 as loud, 0.01 forty decibels under it), as lab.media.transcribe({ stem }) says it.
 * `whole` gives the recording's mean power, asked once the parts are done (the recording is decoded
 * for its own waveform meanwhile); unknown (a file too big to decode), the four parts' powers added
 * stand in for it. One part is decoded at a time to keep memory down; `each` hears every part
 * as soon as it is done. A part that can't be decoded is left out.
 */
export async function stemPictures(
  set: StemSet,
  whole: () => number | null,
  decode: (blob: Blob) => Promise<Float32Array[]> = async (blob) => {
    const buffer = await decodeAudio(blob.arrayBuffer());
    return Array.from({ length: buffer.numberOfChannels }, (_, i) =>
      buffer.getChannelData(i),
    );
  },
  points = AUDIO_PEAKS,
): Promise<{
  peaks: Partial<Record<StemPart, number[]>>;
  levels: Partial<Record<StemPart, number>>;
}> {
  const peaks: Partial<Record<StemPart, number[]>> = {};
  const powers: Partial<Record<StemPart, number>> = {};
  for (const stem of stemParts(set)) {
    try {
      const channels = await decode(set[stem]!);
      peaks[stem] = waveformPeaks(channels, points).map(
        (p) => Math.round(Math.min(1, p) * 1000) / 1000,
      );
      powers[stem] = power(channels);
    } catch {
      // Not decodable here: no waveform or level for it, and the rest still come.
    }
  }
  const all =
    whole() ?? STEMS.reduce((sum, stem) => sum + (powers[stem] ?? 0), 0);
  const levels: Partial<Record<StemPart, number>> = {};
  if (all > 0)
    for (const [stem, p] of Object.entries(powers) as [StemPart, number][])
      levels[stem] = Math.min(16, Math.round(Math.sqrt(p / all) * 1000) / 1000);
  return { peaks, levels };
}

/** "Song - Guitar.m4a": a part saved by itself, named for the song and the part. */
export const STEM_FILE_NAMES: Record<StemPart, string> = {
  vocals: "Vocals",
  drums: "Drums",
  bass: "Bass",
  other: "Other instruments",
  guitar: "Guitar",
  piano: "Piano",
  rest: "Other instruments",
};
export async function stemFile(
  song: string,
  stem: StemPart,
  blob: Blob,
): Promise<{ name: string; blob: Blob }> {
  const sound = await playableStem(blob);
  const extension = sound.type === "audio/wav" ? "wav" : "m4a";
  const base =
    cutName(
      song
        .replace(/\.[a-z0-9]{2,5}$/i, "")
        .replace(/[\u0000-\u001f<>:"/\\|?*]+/g, " ")
        .replace(/\s+/g, " ")
        .trim(),
      80,
    ) || "Song";
  return {
    name: `${base} - ${STEM_FILE_NAMES[stem]}.${extension}`,
    blob: sound,
  };
}

/**
 * Mono samples of one stem, or of everything but the drums, for lab.media.analyze and transcribe.
 * Each stem is decoded once and kept while the set is open.
 */
export function stemSamples(
  set: StemSet,
  decode: (blob: Blob) => Promise<Float32Array>,
) {
  const cache = new Map<StemSource, Promise<Float32Array>>();
  const one = (source: PartSource): Promise<Float32Array> => {
    // The finer pieces are only measured (part-loudness.ts), so their sound isn't kept.
    if (source === "guitar" || source === "piano" || source === "rest") {
      const piece = hasFineStems(set) ? set[source] : undefined;
      return piece ? decode(piece) : Promise.reject(new Error("no part"));
    }
    let samples = cache.get(source);
    if (!samples) {
      samples =
        source === "no-drums"
          ? Promise.all([one("vocals"), one("bass"), one("other")]).then(
              (parts) => {
                const out = new Float32Array(
                  Math.max(...parts.map((p) => p.length)),
                );
                for (const part of parts)
                  for (let i = 0; i < part.length; i++) out[i]! += part[i]!;
                return out;
              },
            )
          : decode(set[source]);
      cache.set(source, samples);
      samples.catch(() => cache.delete(source));
    }
    return samples;
  };
  return one;
}
