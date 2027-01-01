import {
  DRUM_HITS_MAX,
  MEDIA_PART_INSTRUMENTS,
  MediaModelsSchema,
  TRANSCRIBE_LIMITS,
  TranscriptionSchema,
  type DrumHit,
  type MediaModelChoice,
  type MediaModelPart,
  type MediaPartInstrument,
  type MediaPartModels,
  type TranscribedPart,
  type Transcription,
} from "@practice-lab/protocol";
import { localOrigin } from "../local-origin";
import { wavBlob } from "../media/stems/stems";

/**
 * MuScriptor on the developer's own computer (services/transcription/README.md): a band's notes written part by
 * part, each instrument the musician names on its own staff, as the app's service does live (hosted-parts.ts),
 * for trying changes without the service. Only a development build, only in a browser told where the model runs
 * (`localStorage["practice-lab:local-parts"]`, "1" for the default address), and only at an address on this
 * computer; it then stands in for the service. Remove the key, or stop the server, and the service is used.
 */
export const LOCAL_PARTS_KEY = "practice-lab:local-parts";
export const LOCAL_PARTS_DEFAULT = "http://127.0.0.1:8790";

/** Where the private model runs, or null when it is off (the default, and always outside development). */
export function localPartsOrigin(
  read?: () => string | null,
  dev?: boolean,
): string | null {
  return localOrigin(LOCAL_PARTS_KEY, LOCAL_PARTS_DEFAULT, read, dev);
}

export const LOCAL_PARTS_DOWN =
  "MuScriptor isn't running on this computer. Start it with services/transcription/local_server.py.";

/** What to write: the passage, the song's instruments, and a separated song's takes. */
export interface PartsRange {
  from: number;
  to: number;
  instruments: readonly string[];
  takes?: readonly Take[];
  /** A separated song's six parts, in STEMS_SENT's order, instead of takes, where the server or service knows them. */
  six?: readonly Float32Array[];
  /** With `six`: the parts not left on Auto. */
  models?: MediaModelChoice;
  /** The recording is a piano alone (isPianoAlone), written by the model that writes one best. */
  piano?: boolean;
}

/** What a tool names for a piano playing alone: nothing else, in a recording of nothing else. */
export const isPianoAlone = (instruments: readonly string[]) =>
  instruments.length === 1 && instruments[0] === "acoustic_piano";

/** The six parts, in the order they are sent (services/transcription/part_models.py, STEMS). */
export const STEMS_SENT = [
  "bass",
  "vocals",
  "guitar",
  "piano",
  "rest",
  "drums",
] as const;

let models: readonly MediaPartModels[] = [];
let piano = false;
let asking: Promise<void> | null = null;
/** The models the server at `origin` offers for each part (its --trial): asked once a page, again if it was down. */
export function askLocalModels(
  origin: string,
  send: typeof fetch = (...a) => fetch(...a),
): Promise<void> {
  asking ??= send(`${origin}/health`)
    .then((r) => r.json())
    .then((health: { choices?: unknown; piano?: unknown } | null) => {
      piano = health?.piano === true;
      const offered = MediaModelsSchema.safeParse(health?.choices);
      models = offered.success ? offered.data : [];
    })
    .catch(() => {
      asking = null;
    });
  return asking;
}
/** What it answered: empty until then, and where it offers no choice. */
export const localModels = () => models;
/** Whether it writes a piano alone (its --trial): no until it has answered. */
export const localPiano = () => piano;

/** What the private model answers, in the file's timeline. */
export interface HeardParts {
  parts: TranscribedPart[];
  drums: DrumHit[];
  /** Its own beats and bar lines (Beat This!), when it found them. */
  beats: number[];
  downbeats: number[];
  meter: number | null;
  seconds: number;
  /** The parts whose chosen model failed, so another wrote them. */
  fellBack?: NonNullable<Transcription["fellBack"]>;
}

interface Answer {
  models?: unknown;
  fellBack?: unknown;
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
  return passageWavOf([samples], rate, from, to);
}

/**
 * Several mono parts at `rate`, from `from` to `to` seconds, as one 16-bit WAV with a channel each (a separated
 * song's takes). A part shorter than the passage is silent past its end.
 */
export function passageWavOf(
  channels: readonly Float32Array[],
  rate: number,
  from: number,
  to: number,
): Blob {
  const a = Math.max(0, Math.floor(from * rate));
  const longest = Math.max(0, ...channels.map((c) => c.length));
  const frames = Math.max(0, Math.min(longest, Math.ceil(to * rate)) - a);
  const count = channels.length;
  const pcm = new Int16Array(frames * count);
  channels.forEach((samples, c) => {
    const end = Math.min(frames, samples.length - a);
    for (let i = 0; i < end; i++) {
      const s = Math.max(-1, Math.min(1, samples[a + i]!));
      pcm[i * count + c] = Math.round(s * 32767);
    }
  });
  return wavBlob(pcm, count, rate);
}

/**
 * One part of a separated song, written on its own with the instruments it holds (an empty list: heard only for
 * the beat). services/transcription/notes.py takes 2 or 3.
 */
export interface Take {
  samples: Float32Array;
  instruments: readonly MediaPartInstrument[];
}

/**
 * The query for MuScriptor: the instruments named and, for a separated song, its six parts or each take's. A service from before
 * takes reads only `instruments` and hears the channels together, which is the whole song.
 */
export function partsQuery(
  named: readonly MediaPartInstrument[],
  { six, takes, piano }: Pick<PartsRange, "six" | "takes" | "piano"> = {},
): string {
  const query = new URLSearchParams();
  if (named.length) query.set("instruments", named.join(","));
  if (piano) query.set("piano", "1");
  else if (six) query.set("parts", STEMS_SENT.join("|"));
  else if (takes?.length)
    query.set(
      "takes",
      takes
        .map((t) => (t.instruments.length ? t.instruments.join(",") : "-"))
        .join("|"),
    );
  const text = query.toString();
  return text ? `?${text}` : "";
}

/** The WAV MuScriptor is sent: the passage, or each of the six parts or takes as a channel of it. */
export function partsWav(
  samples: Float32Array,
  rate: number,
  range: Pick<PartsRange, "from" | "to" | "six" | "takes">,
): Blob {
  const channels =
    range.six ??
    (range.takes?.length ? range.takes.map((t) => t.samples) : [samples]);
  return passageWavOf(channels, rate, range.from, range.to);
}

/** The instruments named that MuScriptor knows (MEDIA_PART_INSTRUMENTS), in the order named. */
export function namedOf(instruments: readonly string[]): MediaPartInstrument[] {
  return instruments.filter((n): n is MediaPartInstrument =>
    (MEDIA_PART_INSTRUMENTS as readonly string[]).includes(n),
  );
}

const GUITARS = [
  "acoustic_guitar",
  "clean_electric_guitar",
  "distorted_electric_guitar",
];
/** The part of a separated song an instrument is written in, as the service has it (part_models.py, GROUPS). */
const partOf = (instrument: string): MediaModelPart =>
  instrument === "voice" || instrument === "drums"
    ? instrument
    : /bass$/.test(instrument)
      ? "bass"
      : GUITARS.includes(instrument)
        ? "guitar"
        : ["acoustic_piano", "electric_piano", "organ"].includes(instrument)
          ? "keys"
          : "lead";

/**
 * The instruments named that a model wrote as one: of the models for a part (the answer's `models`), only
 * MuScriptor says which instrument each note is. Another's notes all come under the first one named, so the
 * ones after it are on its staff (`with`), not silent.
 */
function together(
  parts: TranscribedPart[],
  named: readonly MediaPartInstrument[],
  models: unknown,
): TranscribedPart[] {
  if (!models || typeof models !== "object") return parts;
  const by = models as Record<string, unknown>;
  return parts.map((part) => {
    const its = partOf(part.instrument);
    const model = by[its];
    if (typeof model !== "string" || /^MuScriptor/.test(model)) return part;
    const others = named.filter(
      (id) => id !== part.instrument && partOf(id) === its,
    );
    const alone = !parts.some((one) =>
      others.includes(one.instrument as never),
    );
    return others.length && alone ? { ...part, with: others } : part;
  });
}

/** MuScriptor's answer (services/transcription/notes.py), checked, in the file's timeline. */
export function readHeard(
  json: unknown,
  named: readonly MediaPartInstrument[],
  range: { from: number; to: number },
): HeardParts {
  const answer = (json ?? {}) as Answer;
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
  const fell = TranscriptionSchema.shape.fellBack.safeParse(answer.fellBack);
  // The parts in the order the musician named them; anything else after.
  const order = (name: string) => {
    const i = named.indexOf(name as MediaPartInstrument);
    return i < 0 ? named.length : i;
  };
  return {
    parts: together(
      [...byName.values()].sort(
        (a, b) => order(a.instrument) - order(b.instrument),
      ),
      named,
      answer.models,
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
    ...(fell.data?.length ? { fellBack: fell.data } : {}),
  };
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
    range: PartsRange,
  ): Promise<HeardParts> {
    const named = namedOf(range.instruments);
    const chosen = Object.entries(range.models ?? {})
      .map(([part, model]) => `${part}:${model}`)
      .join(",");
    const models =
      range.six && chosen ? `&models=${encodeURIComponent(chosen)}` : "";
    let response: Response;
    try {
      response = await send(
        `${origin}/transcribe${partsQuery(named, range)}${models}`,
        {
          method: "POST",
          headers: { "Content-Type": "audio/wav" },
          body: partsWav(samples, rate, range),
        },
      );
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
    return readHeard(answer, named, range);
  };
}
