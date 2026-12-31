import {
  TAKES_IDLE,
  TakeDataSchema,
  TakeNameSchema,
  TakeNoteSchema,
  TakesRequestSchema,
  type InputEvent,
  type RequestMethod,
  type TakeSummary,
  type TakesRequest,
  type TakesState,
  type Transcription,
} from "@practice-lab/protocol";
import { countInBeats } from "../timing/count-in";
import { beganAt, createCountIns, type CountInDeps } from "./count-in";
import { tell } from "../listeners";

export type { TakeSummary, TakesState } from "@practice-lab/protocol";

export interface RecordOptions {
  /** Beats of count-in clicks before the take begins (0–8), at `bpm`. Ignored when `at` is given. */
  countIn?: number;
  /** Tempo for the count-in, and kept with the take (default: clicks at the tempo as played, lab.clock.bpm kept). */
  bpm?: number;
  /** Audio-clock time (lab.clock / lab.sound time) when the take's music begins: line it up with a bar. */
  at?: number;
  name?: string;
  /** The bar the take starts on, kept with it. */
  startBar?: number;
  /** Stop by itself after this many seconds (default 300, at most 600). */
  maxSeconds?: number;
  /** Start the reference recording (lab.media) from its loop start with the take. */
  withReference?: boolean;
}

export interface PlayOptions {
  /** Seconds into the take's music. */
  from?: number;
  /** Audio-clock time to start at, to line it up with lab.sound or lab.clock (default now). */
  at?: number;
  /** Play the reference recording (lab.media) along with it, lined up. */
  withReference?: boolean;
  /** 0–1. */
  volume?: number;
}

type TakeRef = string | { id: string };

export interface TakesDeps extends CountInDeps {
  /** Audio-clock time → wall-clock ms. */
  toWall(time: number): number;
  /** Wall-clock ms → audio-clock time. */
  fromWall(ms: number): number;
  /** The clock's written tempo, kept with the take. */
  bpm(): number;
  /** The tempo count-in clicks go at: as played (practice speed) in the meter's own beats. Default bpm(). */
  countInBpm?(): number;
}

const idOf = (take: TakeRef) => {
  const id = typeof take === "string" ? take : take?.id;
  if (typeof id !== "string") throw new TypeError("Pass a take or its id.");
  return id;
};

/**
 * lab.takes: the app records the musician and plays the takes back; the tool starts and stops them
 * and gets each take's details, waveform and position, never the audio. Needs "record".
 */
export function createTakes(
  allowed: boolean,
  request: (method: RequestMethod, params?: unknown) => Promise<unknown>,
  onInput: (listener: (event: InputEvent) => void) => void,
  deps: TakesDeps,
) {
  let state: TakesState = TAKES_IDLE;
  const listeners = new Set<(state: TakesState) => void>();
  const countIns = createCountIns(deps);
  if (allowed) {
    onInput((event) => {
      if (event.kind !== "takes") return;
      const waited = state.status === "waiting";
      state = Object.freeze({ ...event.state });
      // Stopped in the app before the take began.
      if (waited && state.status === "idle") countIns.cancel();
      tell(listeners, state);
    });
  }

  function check() {
    if (!allowed)
      throw new Error(
        'This tool needs "record" in its manifest permissions to use lab.takes.',
      );
  }
  async function send(params: TakesRequest): Promise<unknown> {
    check();
    const parsed = TakesRequestSchema.safeParse(params);
    if (!parsed.success)
      throw new RangeError(
        `lab.takes.${params.action}: ${parsed.error.issues[0]?.message ?? "invalid options"}`,
      );
    return request("takes", parsed.data);
  }

  return Object.freeze({
    /**
     * Start recording a take. Call it from a button the musician presses. With `countIn` the app
     * hears clicks first; with `at` the take begins at that clock time (a downbeat). Resolves to
     * { id, at }: the new take's id and the audio-clock time its music begins (later than asked when the
     * microphone wasn't open in time: line things up with this one).
     */
    async record(
      options: RecordOptions = {},
    ): Promise<{ id: string; at: number }> {
      check();
      const bpm = options.bpm ?? deps.bpm();
      const beats = countInBeats(options.countIn);
      // Like lab.looper: clicks follow what's played (speed, x/8 meters); the take keeps the written tempo.
      const clickBpm = options.bpm ?? deps.countInBpm?.() ?? bpm;
      if (
        options.name !== undefined &&
        !TakeNameSchema.safeParse(options.name).success
      )
        throw new RangeError("A take's name is 1 to 60 characters.");
      const counting =
        options.at === undefined && beats > 0
          ? countIns.start(beats, clickBpm)
          : null;
      const at = options.at ?? counting?.at;
      const startAt = at === undefined ? undefined : deps.toWall(at);
      const result = (await send({
        action: "record",
        ...(startAt === undefined ? {} : { startAt }),
        ...(options.name === undefined ? {} : { name: options.name }),
        ...(options.startBar === undefined
          ? {}
          : { startBar: options.startBar }),
        ...(options.bpm === undefined && beats === 0 ? {} : { bpm }),
        ...(options.maxSeconds === undefined
          ? {}
          : { maxSeconds: options.maxSeconds }),
        ...(options.withReference ? { withReference: true } : {}),
      }).catch((error: unknown) => {
        counting?.cancel(); // no take: no more clicks for it
        throw error;
      })) as { id: string; startAt: number };
      return {
        id: result.id,
        at:
          at === undefined || startAt === undefined
            ? deps.fromWall(result.startAt)
            : beganAt(at, startAt, result.startAt),
      };
    },
    /** Stop recording (resolves to the new take) or playing (resolves to null). */
    async stop(): Promise<TakeSummary | null> {
      countIns.cancel();
      return ((await send({ action: "stop" })) ?? null) as TakeSummary | null;
    },
    /** Play a take in the app's player, lined up from `from` seconds into its music. */
    async play(take: TakeRef, options: PlayOptions = {}): Promise<void> {
      await send({
        action: "play",
        id: idOf(take),
        ...(options.from === undefined
          ? {}
          : { from: Math.max(0, options.from) }),
        ...(options.at === undefined
          ? {}
          : { startAt: deps.toWall(options.at) }),
        ...(options.withReference ? { withReference: true } : {}),
        ...(options.volume === undefined ? {} : { volume: options.volume }),
      });
    },
    /** This tool's takes, oldest first; { all: true } for every take on the device (not in community tools). */
    async list(options: { all?: boolean } = {}): Promise<TakeSummary[]> {
      return (await send({
        action: "list",
        ...(options.all ? { all: true } : {}),
      })) as TakeSummary[];
    },
    /** One take, with the data the tool kept with it (setData). */
    async get(take: TakeRef): Promise<TakeSummary & { data: unknown }> {
      return (await send({ action: "get", id: idOf(take) })) as TakeSummary & {
        data: unknown;
      };
    },
    /** The take's loudness (0–1) in 200 slices, for drawing it. */
    async peaks(take: TakeRef): Promise<number[]> {
      return (await send({ action: "peaks", id: idOf(take) })) as number[];
    },
    async rename(take: TakeRef, name: string): Promise<void> {
      if (!TakeNameSchema.safeParse(name).success)
        throw new RangeError("A take's name is 1 to 60 characters.");
      await send({ action: "rename", id: idOf(take), name });
    },
    /** A note on the take ("rushed bar 3"), at most 300 characters. */
    async note(take: TakeRef, text: string): Promise<void> {
      if (!TakeNoteSchema.safeParse(text).success)
        throw new RangeError("A note is at most 300 characters.");
      await send({ action: "note", id: idOf(take), note: text });
    },
    /** Keep the tool's own data with a take (a pitch trace, a score): JSON, at most 50 KB. */
    async setData(take: TakeRef, data: unknown): Promise<void> {
      if (!TakeDataSchema.safeParse(data).success)
        throw new RangeError("Take data must be JSON of at most 50 KB.");
      await send({ action: "data", id: idOf(take), data: data ?? null });
    },
    /** Delete a take; the app asks the musician first. Resolves to whether it was deleted. */
    async remove(take: TakeRef): Promise<boolean> {
      return Boolean(await send({ action: "remove", id: idOf(take) }));
    },
    /** Save a take as an audio file; the app asks the musician first. Resolves to { saved, name }. */
    async save(take: TakeRef): Promise<{ saved: boolean; name: string }> {
      return (await send({ action: "save", id: idOf(take) })) as {
        saved: boolean;
        name: string;
      };
    },
    /**
     * The notes in a take, heard by the app (several at once, so chords too): { notes: [{ midi, time,
     * duration, velocity }], seconds, truncated }. Times are seconds of the take's music, as in play().
     * `from`/`to` pick a part; at most 90 s at a time. The first call loads the model (a few seconds).
     */
    async transcribe(
      take: TakeRef,
      options: { from?: number; to?: number } = {},
    ): Promise<Transcription> {
      return (await send({
        action: "transcribe",
        id: idOf(take),
        ...options,
      })) as Transcription;
    },
    /**
     * Listen to the musician for `seconds` (0.5–10) and get back the notes heard, as transcribe()
     * gives them, with times from the start of listening. Nothing is kept: no take, no audio. Call it
     * from a button the musician presses; the app shows its recording sign meanwhile, and stop()
     * ends it early. Name a chord with lab.theory.chordsIn(result.notes).
     */
    async listen(options: { seconds: number }): Promise<Transcription> {
      const seconds = options?.seconds;
      if (typeof seconds !== "number" || !(seconds >= 0.5 && seconds <= 10))
        throw new RangeError("lab.takes.listen: seconds is 0.5 to 10.");
      return (await send({ action: "listen", seconds })) as Transcription;
    },
    /** The recorder and player: { status: "idle" | "waiting" | "recording" | "playing", take, time, count }. */
    get state(): TakesState {
      return state;
    },
    /** Hear every change: recording started or finished (`finished` has the new take), playing, position. */
    onChange(listener: (state: TakesState) => void): () => void {
      check();
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  });
}
