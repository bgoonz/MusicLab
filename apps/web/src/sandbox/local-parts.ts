import {
  DRUM_HITS_MAX,
  MEDIA_PART_INSTRUMENTS,
  TRANSCRIBE_LIMITS,
  type DrumHit,
  type MediaPartInstrument,
  type TranscribedPart,
} from "@practice-lab/protocol";
import { wavBlob } from "./stems";

/**
 * Song Studio's private test of MuScriptor (services/transcription/README.md): a band's notes written part by
 * part, each instrument the musician names on its own staff, by a model running on the developer's own
 * computer. MuScriptor's weights are CC BY-NC 4.0 and Bryan asked Kyutai for permission on 20 December 2026;
 * until a written yes it is off: only a development build, only in a browser told where the model runs
 * (`localStorage["practice-lab:local-parts"]`, "1" for the default address), and only at an address on this
 * computer. Nothing of it reaches the live site. Remove the key, or stop the server, and Song Studio is as
 * before.
 */
export const LOCAL_PARTS_KEY = "practice-lab:local-parts";
export const LOCAL_PARTS_DEFAULT = "http://127.0.0.1:8790";
const LOOPBACK = new Set(["127.0.0.1", "localhost", "[::1]"]);

/** Where the private model runs, or null when it is off (the default, and always outside development). */
export function localPartsOrigin(
  read: () => string | null = () => {
    try {
      return localStorage.getItem(LOCAL_PARTS_KEY);
    } catch {
      return null;
    }
  },
  dev: boolean = import.meta.env.DEV,
): string | null {
  if (!dev) return null;
  const value = read()?.trim();
  if (!value) return null;
  try {
    const url = new URL(value === "1" ? LOCAL_PARTS_DEFAULT : value);
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    return LOOPBACK.has(url.hostname) ? url.origin : null;
  } catch {
    return null;
  }
}

export const LOCAL_PARTS_DOWN =
  "MuScriptor isn't running on this computer. Start it with services/transcription/local_server.py.";

/** What the private model answers, in the file's timeline. */
export interface HeardParts {
  parts: TranscribedPart[];
  drums: DrumHit[];
  /** Its own beats and bar lines (Beat This!), when it found them. */
  beats: number[];
  downbeats: number[];
  meter: number | null;
  seconds: number;
}

interface Answer {
  notes?: unknown;
  drums?: unknown;
  beats?: unknown;
  downbeats?: unknown;
  meter?: unknown;
  error?: unknown;
}

const isTime = (x: unknown): x is number =>
  typeof x === "number" && Number.isFinite(x) && x >= 0 && x <= 86_400;

/** Mono samples at `rate`, from `from` to `to` seconds, as a 16-bit WAV. */
export function passageWav(
  samples: Float32Array,
  rate: number,
  from: number,
  to: number,
): Blob {
  const a = Math.max(0, Math.floor(from * rate));
  const b = Math.min(samples.length, Math.ceil(to * rate));
  const pcm = new Int16Array(Math.max(0, b - a));
  for (let i = 0; i < pcm.length; i++) {
    const s = Math.max(-1, Math.min(1, samples[a + i]!));
    pcm[i] = Math.round(s * 32767);
  }
  return wavBlob(pcm, 1, rate);
}

/**
 * Notes per instrument from the model at `origin`. `instruments` are the song's (MEDIA_PART_INSTRUMENTS): the
 * model is told to expect them and writes no other. Times come back in the file's timeline.
 */
export function createLocalParts(
  origin: string,
  send: typeof fetch = (...a) => fetch(...a),
) {
  return async function hear(
    samples: Float32Array,
    rate: number,
    range: { from: number; to: number; instruments: readonly string[] },
  ): Promise<HeardParts> {
    const named = range.instruments.filter((n): n is MediaPartInstrument =>
      (MEDIA_PART_INSTRUMENTS as readonly string[]).includes(n),
    );
    const query = named.length
      ? `?instruments=${encodeURIComponent(named.join(","))}`
      : "";
    let response: Response;
    try {
      response = await send(`${origin}/transcribe${query}`, {
        method: "POST",
        headers: { "Content-Type": "audio/wav" },
        body: passageWav(samples, rate, range.from, range.to),
      });
    } catch {
      throw new Error(LOCAL_PARTS_DOWN);
    }
    const answer = (await response.json().catch(() => ({}))) as Answer;
    if (!response.ok)
      throw new Error(
        typeof answer.error === "string"
          ? `MuScriptor: ${answer.error}`
          : "MuScriptor couldn't write this recording.",
      );
    const at = (t: number) => t + range.from;
    const byName = new Map<string, TranscribedPart>();
    for (const note of Array.isArray(answer.notes) ? answer.notes : []) {
      const { midi, time, duration, instrument } = note as Record<
        string,
        unknown
      >;
      if (
        !Number.isInteger(midi) ||
        (midi as number) < 0 ||
        (midi as number) > 127 ||
        !isTime(time) ||
        !isTime(duration) ||
        typeof instrument !== "string" ||
        instrument.length > 40
      )
        continue;
      let part = byName.get(instrument);
      if (!part) byName.set(instrument, (part = { instrument, notes: [] }));
      if (part.notes.length >= TRANSCRIBE_LIMITS.songNotes) continue;
      // MuScriptor gives no loudness: every note as a firm one.
      part.notes.push({
        midi: midi as number,
        time: at(time),
        duration,
        velocity: 0.8,
      });
    }
    const drums: DrumHit[] = [];
    for (const hit of Array.isArray(answer.drums) ? answer.drums : []) {
      const { drum, time } = hit as Record<string, unknown>;
      if (
        (drum === "kick" || drum === "snare" || drum === "hat") &&
        isTime(time) &&
        drums.length < DRUM_HITS_MAX
      )
        drums.push({ drum, time: at(time), strength: 1 });
    }
    const times = (x: unknown) =>
      Array.isArray(x) ? x.filter(isTime).map(at) : [];
    // The parts in the order the musician named them; anything else after.
    const order = (name: string) => {
      const i = named.indexOf(name as MediaPartInstrument);
      return i < 0 ? named.length : i;
    };
    return {
      parts: [...byName.values()].sort(
        (a, b) => order(a.instrument) - order(b.instrument),
      ),
      drums,
      beats: times(answer.beats),
      downbeats: times(answer.downbeats),
      meter:
        Number.isInteger(answer.meter) &&
        (answer.meter as number) > 0 &&
        (answer.meter as number) <= 16
          ? (answer.meter as number)
          : null,
      seconds: Math.max(0, range.to - range.from),
    };
  };
}
