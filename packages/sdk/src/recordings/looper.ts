import { askWithRetry, isBusy } from "../saving/memory";
import {
  LOOPER_EMPTY,
  LooperRequestSchema,
  withRetry,
  type InputEvent,
  type LooperRequest,
  type LooperSources,
  type LooperState,
  type RequestMethod,
  type RetryPolicy,
  type Transcription,
} from "@practice-lab/protocol";
import { countInBeats } from "../timing/count-in";
import { beganAt, createCountIns, type CountInDeps } from "./count-in";

export type {
  LooperLayer,
  LooperSources,
  LooperState,
} from "@practice-lab/protocol";
import { tell } from "../listeners";

export interface LooperRecordOptions {
  /**
   * When the layer begins: an audio-clock time (lab.clock / lab.sound time), "bar" for lab.clock's
   * next downbeat (now when the clock isn't running), "loop" for the loop's next start, "now"
   * (the default; after `countIn` when there is one), or "sound" (first layer only: when the
   * musician starts playing, so nobody has to press and play at the same moment).
   */
  at?: number | "now" | "bar" | "loop" | "sound";
  /** Beats of count-in clicks before recording begins (0–8), at the clock's tempo. Ignored when `at` is given. */
  countIn?: number;
  /** First layer: the loop's length in bars at the clock's tempo and meter. Leave out for a free loop that finish() closes. */
  bars?: number | null;
  /** Tempo and beats per bar for the loop (default: lab.clock's played tempo and meter). */
  bpm?: number;
  beatsPerBar?: number;
  /** Free loops: round the length to whole "beat"s (default), "bar"s, or "none". */
  quantize?: "beat" | "bar" | "none";
  /** Overdubs: passes to record before stopping by itself (1–8, default 1), or null to record until finish() (or a pedal press). */
  passes?: number | null;
  /** Overdubs: silence the loop from this audio-clock time (a count-in's first beat) until the layer begins, so the count-in is heard with the click alone. */
  quietFrom?: number;
  /** First layer: false to stop when the loop closes, so the musician presses Play to hear it (default true: it plays). */
  playAfter?: boolean;
  /**
   * First layer with at "sound": "silence" closes the loop by itself when the musician stops (the
   * input quiet, against the room heard while waiting, for `silenceSeconds`, default 2), rounded by
   * `quantize` when a tempo is given.
   */
  stopOn?: "silence";
  silenceSeconds?: number;
  /**
   * Silence the quiet before the first note and after the last (default true); the take keeps its
   * length, except a free loop with no rounding closed by finish(), which is cut to the playing.
   */
  trim?: boolean;
  /** Overdubs: take the loop's own sound (from a speaker) back out of the take when sure of it (default false). */
  cancelBleed?: boolean;
  /** Overdubs: play the loop louder while recording, for a speaker: this many times (1–4) where its peaks leave room, more in its quiet parts. */
  louder?: number;
  /**
   * Overdubs: open the microphone with the device's own echo cancelling (on an iPhone, Apple's voice
   * processing) instead of a raw one (default false). Noise suppression and gain control stay off.
   */
  systemCancel?: boolean;
}

type LayerRef = string | { id: string };

export interface LooperDeps extends CountInDeps {
  /** The output delay in use (s), whether it was measured, and the browser's own figure. */
  delay?(): { offset: number; measured: boolean; browser: number };
  toWall(time: number): number;
  fromWall(ms: number): number;
  /** Wall-clock ms now. */
  wallNow(): number;
  /** The clock's played tempo, and beats in its bar. */
  bpm(): number;
  beatsPerBar(): number;
  /** lab.clock's next downbeat, or null when it isn't running. */
  nextDownbeat(): number | null;
}

const idOf = (layer: LayerRef) => {
  const id = typeof layer === "string" ? layer : layer?.id;
  if (typeof id !== "string") throw new TypeError("Pass a layer or its id.");
  return id;
};

/**
 * lab.looper: a looper pedal in the app. The tool presses the pedal; the app records each layer
 * from the microphone and plays them looped, sample-aligned, on its own audio clock. The tool gets
 * the state (layers, position, level) and waveforms, never the audio. Needs "record".
 */
const AGAIN = new Set<LooperRequest["action"]>([
  "sources",
  "monitor",
  "headphones",
]);
/** How a recording turned away goes again: often, as the app counts by the second. */
const SOON: RetryPolicy = {
  waitsMs: [200, 200, 200, 200, 200, 200],
  limitMs: Infinity,
  jitter: 0,
  evenOffline: true,
};
/** What ends a recording: none begins after them, also one that is going again. */
const ENDS = new Set<LooperRequest["action"]>([
  "stop",
  "finish",
  "undo",
  "clear",
]);
/** Only while its start is this far ahead (s): the wait, and time for the app to begin. */
const RECORD_AGAIN_S = 0.5;

export function createLooper(
  allowed: boolean,
  request: (method: RequestMethod, params?: unknown) => Promise<unknown>,
  onInput: (listener: (event: InputEvent) => void) => void,
  deps: LooperDeps,
) {
  let state: LooperState = LOOPER_EMPTY;
  /**
   * Where the loop was (seconds into it, as heard) at this frame's wall-clock `at`, from the app's
   * `state.position`; null when it isn't playing. See `follow`.
   */
  let heard: { at: number; pos: number; key: string } | null = null;
  const listeners = new Set<(state: LooperState) => void>();
  /** Each layer's waveform, with what the clean-up had done to it by then. */
  const peaks = new Map<string, { heard: string; list: Promise<number[]> }>();
  /** Counts what ends a recording, and each new one asked for: an older one no longer goes again. */
  let ends = 0;
  const countIns = createCountIns(deps);
  if (allowed) {
    onInput((event) => {
      if (event.kind !== "looper") return;
      const waited = state.status === "waiting";
      state = Object.freeze({
        ...event.state,
        layers: Object.freeze(
          event.state.layers.map((layer) => Object.freeze({ ...layer })),
        ),
      }) as LooperState;
      follow(state);
      // Ended in the app before the layer began.
      if (
        waited &&
        !["waiting", "recording", "overdubbing"].includes(state.status)
      )
        countIns.cancel();
      tell(listeners, state);
    });
  }

  function check() {
    if (!allowed)
      throw new Error(
        'This tool needs "record" in its manifest permissions to use lab.looper.',
      );
  }
  /** `inTime`: whether a command turned away as one too many this second would still be in time a moment later. */
  async function send(
    params: LooperRequest,
    inTime?: () => boolean,
  ): Promise<unknown> {
    check();
    const parsed = LooperRequestSchema.safeParse(params);
    if (!parsed.success) {
      const issue = parsed.error.issues[0];
      throw new RangeError(
        `lab.looper.${params.action}: ${issue ? `${issue.path.join(".")} ${issue.message}`.trim() : "invalid options"}`,
      );
    }
    const ask = () => request("looper", parsed.data);
    if (ENDS.has(params.action)) countIns.cancel();
    // Turned away because the tool asked a lot this second: these can wait a moment and go again, so a quick
    // press of the pedal isn't lost. The others are commands in order, or have their time in them.
    if (ENDS.has(params.action) || inTime) ends += 1;
    if (inTime) {
      const mine = ends;
      const askStill = async () => {
        if (mine !== ends) throw new Error("Recording was stopped.");
        return ask();
      };
      return withRetry(SOON, askStill, {
        temporary: (error) => isBusy(error) && inTime(),
      });
    }
    return AGAIN.has(params.action) ? askWithRetry(ask) : ask();
  }

  /** The loop position (s) at this frame's wall-clock `ms`, from the last `heard`. */
  function heardAt(ms: number): number {
    if (!heard || !state.length) return 0;
    const moved = ((ms - heard.at) / 1000) * state.speed;
    const pos = heard.pos + (state.reverse ? -moved : moved);
    return ((pos % state.length) + state.length) % state.length;
  }

  /**
   * Keep the loop's place from the app's `state.position` and this frame's own clock. It used to be
   * worked out from `state.start`, a wall-clock time from the app's page, against this frame's wall
   * clock: two documents whose clocks need not agree (on an iPhone `performance.now()` stops while the
   * phone sleeps, so a page opened before a sleep runs behind one opened after it). The ring then came
   * round out of step with the loop (Bryan, TestFlight 1.0.2 (42): the loop restarted about a quarter
   * turn past the top). Messages arrive a few ms late and unevenly, so the place is only moved back a
   * little at a time (0.1 ms a message), forward at once, and anew when it is far out (a new play).
   */
  function follow(next: LooperState) {
    if (next.start === null || !next.length) {
      heard = null;
      return;
    }
    const now = deps.wallNow();
    // A new speed, direction or length starts afresh.
    const key = `${next.speed}/${next.reverse}/${next.length}`;
    if (heard && heard.key === key) {
      const predicted = heardAt(now);
      let behind = predicted - next.position;
      if (next.reverse) behind = -behind;
      behind -= Math.round(behind / next.length) * next.length;
      if (behind >= 0 && behind < 0.05) {
        const back = Math.min(behind, 0.0001) * (next.reverse ? -1 : 1);
        heard = { at: now, pos: predicted - back, key };
        return;
      }
    }
    heard = { at: now, pos: next.position, key };
  }

  /** Wall-clock ms of the loop's next start at or after `after`, or null when it isn't playing. */
  function nextStartWall(after: number): number | null {
    if (state.start === null || !state.length) return null;
    const pass = (state.length / state.speed) * 1000;
    const passes = Math.max(0, Math.ceil((after - state.start) / pass));
    return state.start + passes * pass;
  }

  const looper = {
    /**
     * Record a layer: the first sets the loop (in `bars`, or free until finish()), later ones
     * overdub while the loop plays. Call it from a button the musician presses. Resolves to
     * { id, at }: the layer's id and the audio-clock time recording begins.
     */
    async record(
      options: LooperRecordOptions = {},
    ): Promise<{ id: string; at: number }> {
      check();
      // With every layer undone the loop is empty, though its length is kept for redo.
      const first = state.status === "empty" || state.length === 0;
      const bpm = options.bpm ?? deps.bpm();
      let at: number | undefined;
      const sound = options.at === "sound";
      if (sound && !first)
        throw new RangeError(
          'lab.looper.record: at "sound" is for the first layer; overdubs line up with the loop.',
        );
      if (typeof options.at === "number") at = options.at;
      else if (options.at === "bar") at = deps.nextDownbeat() ?? undefined;
      else if (options.at === "loop") {
        const wall = nextStartWall(deps.wallNow() + 50);
        if (wall !== null) at = deps.fromWall(wall);
      } else if (options.at !== undefined && options.at !== "now" && !sound)
        throw new RangeError(
          'lab.looper.record: at is a time, "now", "bar", "loop" or "sound".',
        );
      const beats = sound ? 0 : countInBeats(options.countIn);
      const counting =
        at === undefined && beats > 0 ? countIns.start(beats, bpm) : null;
      at ??= counting?.at;
      const startAt = at === undefined ? undefined : deps.toWall(at);
      // With its start still ahead (a count-in, the loop's next top) or waiting for a sound, it can go again: a
      // press soon after the tool opened was turned away after the microphone had opened, and nothing was recorded.
      const inTime = () =>
        sound || (at !== undefined && at - deps.now() > RECORD_AGAIN_S);
      const command: LooperRequest = {
        action: "record",
        ...(startAt === undefined ? {} : { startAt }),
        ...(first
          ? {
              bars: options.bars ?? null,
              bpm: Math.min(400, Math.max(20, bpm)),
              beatsPerBar: options.beatsPerBar ?? deps.beatsPerBar(),
              ...(options.quantize ? { quantize: options.quantize } : {}),
            }
          : {}),
        ...(options.passes === undefined ? {} : { passes: options.passes }),
        ...(first && options.playAfter === false ? { playAfter: false } : {}),
        ...(typeof options.quietFrom === "number" && !first
          ? { quietFrom: deps.toWall(options.quietFrom) }
          : {}),
        ...(sound ? { startOn: "sound" } : {}),
        ...(sound && first && options.stopOn === "silence"
          ? {
              stopOn: "silence",
              ...(options.silenceSeconds === undefined
                ? {}
                : { silenceSeconds: options.silenceSeconds }),
            }
          : {}),
        ...(options.trim === undefined ? {} : { trim: options.trim }),
        ...(!first && options.cancelBleed ? { cancelBleed: true } : {}),
        ...(!first && options.louder && options.louder > 1
          ? { louder: Math.min(4, options.louder) }
          : {}),
        ...(!first && options.systemCancel ? { systemCancel: true } : {}),
      };
      const result = (await send(command, inTime).catch((error: unknown) => {
        counting?.cancel(); // no layer: no more clicks for it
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
    /**
     * End the recording now and keep playing; closes a free loop (its length rounded to the beat unless
     * quantize said otherwise). `at`: when the musician pressed (audio clock, as record's `at`), such
     * as a pointerdown's time; the app uses it when it was within the last half second.
     */
    async finish(options: { at?: number } = {}): Promise<void> {
      await send({
        action: "finish",
        ...(typeof options.at === "number" && Number.isFinite(options.at)
          ? { at: deps.toWall(options.at) }
          : {}),
      });
    },
    /**
     * Play the loop from its start (or `from` seconds into it, to carry on after a pause), now or at an
     * audio-clock time ("bar" for the clock's next downbeat).
     */
    async play(
      options: { at?: number | "bar"; from?: number } = {},
    ): Promise<void> {
      const at = options.at === "bar" ? deps.nextDownbeat() : options.at;
      await send({
        action: "play",
        ...(typeof at === "number" ? { startAt: deps.toWall(at) } : {}),
        ...(typeof options.from === "number" && options.from > 0
          ? { from: options.from }
          : {}),
      });
    },
    /** Stop playing (a recording in progress is kept as a layer). */
    async stop(): Promise<void> {
      await send({ action: "stop" });
    },
    /**
     * One footswitch, as on a looper pedal: records the first layer when empty (with `options`, as
     * record()), finishes the recording or overdub that is going, cancels one still counting in,
     * and otherwise overdubs (playing the loop first if it was stopped). Call it from a press.
     * Resolves to what it did.
     */
    async pedal(
      options: LooperRecordOptions = {},
    ): Promise<"recorded" | "finished" | "cancelled" | "overdubbed"> {
      check();
      const status = state.status;
      if (status === "waiting") {
        await send({ action: "undo" });
        return "cancelled";
      }
      if (status === "recording" || status === "overdubbing") {
        // A press's time (a number `at`) ends it where the finger landed.
        await looper.finish(
          typeof options.at === "number" ? { at: options.at } : {},
        );
        return "finished";
      }
      if (status === "empty") {
        await looper.record(options);
        return "recorded";
      }
      if (status === "stopped") await send({ action: "play" });
      await looper.record({
        ...(options.passes === undefined ? {} : { passes: options.passes }),
        ...(options.at === "loop" || options.at === "bar"
          ? { at: options.at }
          : {}),
      });
      return "overdubbed";
    },
    async mute(layer: LayerRef, muted = true): Promise<void> {
      await send({ action: "layer", id: idOf(layer), muted });
    },
    /** A layer's volume, 0–1. */
    async volume(layer: LayerRef, volume: number): Promise<void> {
      await send({ action: "layer", id: idOf(layer), volume });
    },
    /** Delete one layer (undo can't bring it back). */
    async remove(layer: LayerRef): Promise<void> {
      await send({ action: "remove", id: idOf(layer) });
    },
    /** Take away the last layer (or throw away the one being recorded); redo() brings it back. */
    async undo(): Promise<void> {
      await send({ action: "undo" });
    },
    async redo(): Promise<void> {
      await send({ action: "redo" });
    },
    /** Every layer goes, and a free loop's length with them. */
    async clear(): Promise<void> {
      await send({ action: "clear" });
    },
    /** 0.5 plays the loop at half speed (an octave down), 1 at normal speed. */
    async setSpeed(speed: 0.5 | 1): Promise<void> {
      await send({ action: "playback", speed });
    },
    async setReverse(reverse: boolean): Promise<void> {
      await send({ action: "playback", reverse });
    },
    /** The whole loop's volume, 0–1. */
    async setVolume(volume: number): Promise<void> {
      await send({ action: "volume", volume });
    },
    /** A layer's loudness (0–1) in 120 slices across the loop, for drawing it. */
    /**
     * The notes in one layer, or in the loop as it sounds (unmuted layers) without one: { notes: [{ midi,
     * time, duration, velocity }], seconds, truncated }, times in seconds from the loop's start. Heard by
     * the app, several notes at once; the first call loads the model (a few seconds).
     */
    async transcribe(layer?: LayerRef): Promise<Transcription> {
      return (await send(
        layer === undefined
          ? { action: "transcribe" }
          : { action: "transcribe", id: idOf(layer) },
      )) as Transcription;
    },
    peaks(layer: LayerRef): Promise<number[]> {
      const id = idOf(layer);
      const cached = peaks.get(id);
      const now = state.layers.find((each) => each.id === id);
      // A layer's audio changes only in the clean-up after its take, so its waveform is kept until then (undo and
      // redo bring it back); the oldest go first.
      const heard = now
        ? JSON.stringify([now.trimmed, now.bleedDb, now.bleed])
        : (cached?.heard ?? "");
      if (cached?.heard === heard) return cached.list;
      const list = send({ action: "peaks", id }).then(
        (value) => value as number[],
      );
      const asked = { heard, list };
      list.catch(() => {
        if (peaks.get(id) === asked) peaks.delete(id);
      });
      peaks.set(id, asked);
      while (peaks.size > 32) peaks.delete(peaks.keys().next().value!);
      return list;
    },
    /**
     * Save the mixed loop (as heard: mutes, volumes, speed, direction) as a WAV; the app asks first.
     * With `check`, the last overdub instead, for checking its bleed: the take as recorded (left) and
     * what the speaker played (right).
     */
    async save(
      options: { name?: string; passes?: number; check?: boolean } = {},
    ): Promise<{ saved: boolean; name: string }> {
      return (await send({ action: "save", ...options })) as {
        saved: boolean;
        name: string;
      };
    },
    /** Keep the mixed loop as a take on this device (lab.takes), and with `layers: true` each layer too. Call it from a press. */
    async keep(
      options: { name?: string; layers?: boolean } = {},
    ): Promise<{ ids: string[] }> {
      return (await send({ action: "keep", ...options })) as { ids: string[] };
    },
    /**
     * Microphones and audio interfaces on this device, and whether MIDI keyboards work here.
     * `ask: true` (from a press) opens the browser's microphone prompt so the input names can be shown.
     */
    async sources(options: { ask?: boolean } = {}): Promise<LooperSources> {
      return (await send({
        action: "sources",
        ...(options.ask ? { ask: true } : {}),
      })) as LooperSources;
    },
    /**
     * The input the next recording uses. Leave `deviceId` out, or pass "", for the default microphone.
     * `channel`: 0 (default) mixes all the input's channels, so a guitar on any input of an audio
     * interface is heard; 1–8 records only that input.
     */
    async setInput(options: {
      source: "microphone" | "midi";
      deviceId?: string;
      label?: string;
      channel?: number;
    }): Promise<void> {
      await send({
        action: "input",
        source: options.source,
        ...(options.deviceId !== undefined
          ? { deviceId: options.deviceId }
          : {}),
        ...(options.label !== undefined ? { label: options.label } : {}),
        ...(options.channel !== undefined ? { channel: options.channel } : {}),
      });
    },
    /**
     * Check the input: the app opens it and reports its level in `state.level` (with
     * `state.monitoring`), until `monitor(false)`, a recording, or a minute. Call it from a press.
     */
    async monitor(on = true): Promise<void> {
      await send({ action: "monitor", on });
    },
    /**
     * For the app's Looper sound report: a count-in just shown. `counts`: each count's `due` time and the
     * time it was drawn (`drawn`), on the audio clock, and `page`, performance.now() then. Never rejects.
     */
    counted(
      layer: "first" | "overdub",
      counts: { due: number; drawn: number; page: number }[],
    ): void {
      const figures = deps.delay?.();
      const start = counts[0];
      if (!allowed || !start || !figures) return;
      const ms = (seconds: number) => Math.round(seconds * 1000);
      send({
        action: "counted",
        layer,
        offsetMs: ms(figures.offset),
        measured: figures.measured,
        browserMs: Math.round(figures.browser * 10_000) / 10,
        counts: counts.slice(0, 16).map((count) => ({
          due: ms(count.due - start.due),
          heard: ms(count.due - start.due + figures.offset),
          drawn: ms(count.drawn - start.due),
          page: Math.round(count.page - start.page),
        })),
      }).catch(() => {});
    },
    /**
     * Add an audio file the musician picks as a layer (the loop, if there isn't one yet).
     * Call it from a press. Resolves to null if they cancel, or `{ id, trimmed, cut }` (`trimmed` when only the first minute was kept, `cut` when it was longer than the loop).
     */
    async loadFile(): Promise<{
      id: string;
      trimmed: boolean;
      cut?: boolean;
    } | null> {
      return (await send({ action: "file" })) as {
        id: string;
        trimmed: boolean;
        cut?: boolean;
      } | null;
    },
    /**
     * Tell the app whether the musician wears headphones (a setting in the tool): it then stops
     * suggesting them. `state.route` is where the app thinks the sound goes, to default the setting.
     * A tool that shows `state.headphonesTip` itself passes `shown: true`, and the app leaves its own out.
     */
    async headphones(
      on: boolean,
      options: { shown?: boolean } = {},
    ): Promise<void> {
      await send({
        action: "headphones",
        on,
        ...(options.shown ? { shown: true } : {}),
      });
    },
    /** Seconds into the loop now, as heard (0 when it isn't playing). */
    position(): number {
      if (state.start === null || !state.length) return 0;
      return heardAt(deps.wallNow());
    },
    /** The audio-clock time of the loop's next start, to line up lab.sound with it; null when it isn't playing. */
    nextLoopStart(): number | null {
      const wall = nextStartWall(deps.toWall(deps.now()));
      return wall === null ? null : deps.fromWall(wall);
    },
    /** { status, length, bars, bpm, layers, redo, position, pass, speed, reverse, volume, recording, level, monitoring, input }. */
    get state(): LooperState {
      return state;
    },
    /** Hear every change, and about 20 times a second while the loop plays or records. */
    onChange(listener: (state: LooperState) => void): () => void {
      check();
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
  return Object.freeze(looper);
}
