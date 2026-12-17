import {
  STEMS,
  STEMS_MAX_BYTES,
  type Stem,
  type StemLevels,
  type StemSource,
} from "@practice-lab/protocol";
import { decodeAudio } from "../services/decode-audio";
import { fetchFreeOffer } from "../services/generation";
import { workerFetch } from "../services/worker-request";

/**
 * Stems for the media player (docs/plans/song-studio.md). The musician's song goes to the separation
 * service once, with a ticket from the Worker; the four stems come back as one zip and are kept on
 * this device, so the next visit uploads nothing. Everything here fails soft: without stems the
 * player plays the file as before.
 */
export type StemSet = Record<Stem, Blob>;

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

/** The four stems in the service's zip (`drums.m4a` …), or an error when one is missing. */
export function stemsFromZip(bytes: ArrayBuffer): StemSet {
  const files = unzipStored(bytes);
  const set = {} as StemSet;
  for (const stem of STEMS) {
    const name = [...files.keys()].find((n) => n.startsWith(`${stem}.`));
    if (!name) throw new Error(`no ${stem}`);
    const type = name.endsWith(".wav") ? "audio/wav" : "audio/mp4";
    set[stem] = new Blob([files.get(name)!.slice()], { type });
  }
  return set;
}

let offered: Promise<boolean> | null = null;
/** Whether the separation service is set up, asked once a visit (the Worker's public offer). */
export function stemsAreOffered(): Promise<boolean> {
  offered ??= fetchFreeOffer()
    .then((offer) => Boolean(offer?.stems))
    .catch(() => false);
  return offered;
}

export interface SeparateEnv {
  idToken(): Promise<string | null>;
  fetch?: typeof fetch;
  ticket?: typeof workerFetch;
}

/** Sends the song to the separation service and returns its stems; throws a sentence to show. */
export async function separate(file: Blob, env: SeparateEnv): Promise<StemSet> {
  if (file.size > STEMS_MAX_BYTES)
    throw new Error("This file is too large to separate (60 MB at most).");
  const idToken = await env.idToken().catch(() => null);
  if (!idToken) throw new Error("Sign in to separate the instruments.");
  const ask = env.ticket ?? workerFetch;
  const answer = await ask("/free/stems/ticket", {
    idToken,
    body: {},
    appCheck: true,
  }).catch(() => null);
  const ticket = (await answer?.json().catch(() => null)) as {
    url?: string;
    token?: string;
    error?: string;
  } | null;
  if (!answer?.ok || !ticket?.url || !ticket.token)
    throw new Error(ticket?.error ?? "Separating isn't available right now.");
  // Called on its own: a fetch taken off an object throws "Illegal invocation".
  const send = env.fetch ?? fetch;
  const response = await send(ticket.url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${ticket.token}`,
      "Content-Type": "application/octet-stream",
    },
    body: file,
  }).catch(() => null);
  if (!response?.ok) {
    const detail = (await response?.json().catch(() => null)) as {
      detail?: string;
    } | null;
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

async function folder(key: string, create: boolean) {
  const root = await navigator.storage.getDirectory();
  const all = await root.getDirectoryHandle("stems", { create });
  const name = key.replace(/[^\w.-]+/g, "_").slice(0, 120);
  return all.getDirectoryHandle(name, { create });
}

export async function saveStems(key: string, set: StemSet): Promise<void> {
  try {
    const dir = await folder(key, true);
    for (const stem of STEMS) {
      const handle = await dir.getFileHandle(stem, { create: true });
      const writer = await handle.createWritable();
      await writer.write(set[stem]);
      await writer.close();
    }
  } catch {
    // No private file system here (older WebKit): the stems last until the song is closed.
  }
}

export async function loadStems(key: string): Promise<StemSet | null> {
  try {
    const dir = await folder(key, false);
    const set = {} as StemSet;
    for (const stem of STEMS) {
      const file = await (await dir.getFileHandle(stem)).getFile();
      if (!file.size) return null;
      set[stem] = file;
    }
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

type Decoded = { channels: Float32Array[]; rate: number };

/** The stems mixed at `levels`, as stereo WAV. One stem is decoded at a time to keep memory down. */
export async function mixStems(
  set: StemSet,
  levels: Required<StemLevels>,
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
  for (const stem of STEMS) {
    const gain = levels[stem];
    if (gain <= 0 && sum) continue;
    const decoded = await decode(set[stem]);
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

/**
 * Mono samples of one stem, or of everything but the drums, for lab.media.analyze and transcribe.
 * Each stem is decoded once and kept while the set is open.
 */
export function stemSamples(
  set: StemSet,
  decode: (blob: Blob) => Promise<Float32Array>,
) {
  const cache = new Map<StemSource, Promise<Float32Array>>();
  const one = (source: StemSource): Promise<Float32Array> => {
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
