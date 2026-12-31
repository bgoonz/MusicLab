import { decodeAudio } from "../../../services/recordings/decode-audio";
import { localOrigin } from "../../local-origin";
import { stemsFromZip, wavBlob, type StemSet } from "./stems";

/**
 * Song Studio's separation on the developer's own computer (services/stems/README.md): the same model and the
 * same seven files as the app's service at Modal (stems.ts), without a ticket, the Worker or the paid GPU, for
 * trying the Stems screen. Only a development build, only in a browser told where the server runs
 * (`localStorage["practice-lab:local-stems"]`, "1" for the default address), and only at an address on this
 * computer; it then stands in for the service. Remove the key and the service is used again.
 */
export const LOCAL_STEMS_KEY = "practice-lab:local-stems";
export const LOCAL_STEMS_DEFAULT = "http://127.0.0.1:8791";

/** Where the private separation runs, or null when it is off (the default, and always outside development). */
export function localStemsOrigin(
  read?: () => string | null,
  dev?: boolean,
): string | null {
  return localOrigin(LOCAL_STEMS_KEY, LOCAL_STEMS_DEFAULT, read, dev);
}

export const LOCAL_STEMS_DOWN =
  "Separation isn't running on this computer. Start it with services/stems/local_server.py.";

/** What decoding gives: the channels of an AudioBuffer and its rate. */
export interface DecodedSound {
  numberOfChannels: number;
  sampleRate: number;
  length: number;
  getChannelData(channel: number): Float32Array;
}

/** The sound as an interleaved 16-bit stereo WAV at its own rate (a mono file on both sides). */
export function stereoWav(sound: DecodedSound): Blob {
  const left = sound.getChannelData(0);
  const right = sound.numberOfChannels > 1 ? sound.getChannelData(1) : left;
  const pcm = new Int16Array(sound.length * 2);
  const at = (x: number) => Math.round(Math.max(-1, Math.min(1, x)) * 32767);
  for (let i = 0; i < sound.length; i++) {
    pcm[2 * i] = at(left[i]!);
    pcm[2 * i + 1] = at(right[i]!);
  }
  return wavBlob(pcm, 2, sound.sampleRate);
}

/**
 * Separates a song with the server at `origin`. The browser decodes the file itself (any format it plays) and
 * sends it as a WAV, so the server needs only macOS's own decoder. Throws a sentence to show.
 */
export function createLocalSeparator(
  origin: string,
  send: typeof fetch = (...a) => fetch(...a),
  decode: (bytes: ArrayBuffer) => Promise<DecodedSound> = (bytes) =>
    decodeAudio(bytes),
) {
  return async function separateHere(file: Blob): Promise<StemSet> {
    let body: Blob;
    try {
      body = stereoWav(await decode(await file.arrayBuffer()));
    } catch {
      throw new Error("This file's sound couldn't be read.");
    }
    let response: Response;
    try {
      response = await send(`${origin}/separate`, {
        method: "POST",
        headers: { "Content-Type": "audio/wav" },
        body,
      });
    } catch {
      throw new Error(LOCAL_STEMS_DOWN);
    }
    if (!response.ok) {
      const answer = (await response.json().catch(() => null)) as {
        error?: unknown;
      } | null;
      throw new Error(
        typeof answer?.error === "string"
          ? answer.error
          : "The song couldn't be separated on this computer.",
      );
    }
    try {
      return stemsFromZip(await response.arrayBuffer());
    } catch {
      throw new Error("The separated song came back damaged. Try again.");
    }
  };
}
