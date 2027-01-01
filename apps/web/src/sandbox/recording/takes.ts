import { cutName } from "../../services/files/cut-name";
import { t } from "../../i18n";
import { keepDataOnDevice } from "../../services/account/keep-data";
import {
  TAKES_IDLE,
  TAKES_LIMITS,
  nextTakeName,
  takeExtension,
  takesRoom,
  type TakeSummary,
  type TakesRequest,
  type TakesState,
  type Transcription,
} from "@practice-lab/protocol";
import { clockShift } from "@practice-lab/sdk/output-time";
import { makeupGain } from "../../services/recordings/makeup-gain";
import { bucketPeaks, roundPeak } from "../../services/recordings/peaks";
import {
  isMicBlocked,
  micBlockedText,
  micProblem,
} from "../../services/sound/mic-access";
import { isNoMicrophone } from "../../services/sound/raw-mic";
import { preferPlayback } from "../../services/sound/audio-session";
import {
  loadRecordInput,
  openRecordInput,
} from "../../services/sound/record-input";
import type { MicFailureReport } from "../../services/analytics/failures";
import {
  summarizeTake,
  type StoredTake,
  TAKES_CHANGED,
  type TakeStore,
} from "../../services/recordings/tool-takes";
import { headphoneDelayNow } from "../looper/looper";
import { recordingTypes } from "../media/recording/media-recorder";
import { transcribeBlob } from "../transcription/transcribe";

/**
 * lab.takes on the app's side. The app opens the microphone, records with MediaRecorder, keeps
 * the take on this device and plays it back in its own audio element. The tool only starts and
 * stops things and hears the state (TakesState); the audio never reaches the sandbox.
 */

/** The reference recording (lab.media's player), when the tool has one open. */
export interface TakeReference {
  /** Start playing at wall-clock `at`; from `time`, or else its loop start (or where it is). Null when nothing is open. */
  start(
    at: number,
    time?: number,
    rate?: number,
  ): { time: number; rate: number } | null;
  stop(): void;
}

/** Browser pieces, injected so the recorder can be tested without a microphone. */
export interface TakeEnv {
  now(): number;
  /** Open the musician's chosen input (record-input.ts) as one channel. */
  openInput(): Promise<{ stream: MediaStream; stop(): void }>;
  createRecorder(stream: MediaStream): MediaRecorderLike;
  /** An audio element; `gain` above 1 raises a quiet take past the element's own full volume. */
  createAudio(gain?: number): AudioLike;
  objectUrl(blob: Blob): string;
  revokeUrl(url: string): void;
  peaks(blob: Blob): Promise<number[]>;
  /** The notes in seconds `from`–`to` of the file, each time plus `offset` (transcribe.ts). */
  transcribe(
    blob: Blob,
    options: { from?: number; to?: number; offset?: number },
  ): Promise<Transcription>;
  /** This device's microphone latency in ms. */
  latencyMs(): number;
  /** With headphones, how much later (s) the musician hears a sound than it is played; 0 on a speaker. */
  heardDelay(): Promise<number>;
  setTimeout(fn: () => void, ms: number): number;
  clearTimeout(id: number): void;
  setInterval(fn: () => void, ms: number): number;
  clearInterval(id: number): void;
}

export interface MediaRecorderLike {
  mimeType: string;
  state: string;
  ondataavailable: ((event: { data: Blob }) => void) | null;
  onstop: (() => void) | null;
  start(timeslice?: number): void;
  stop(): void;
}

export interface AudioLike {
  src: string;
  currentTime: number;
  volume: number;
  paused: boolean;
  onended: (() => void) | null;
  play(): Promise<void>;
  pause(): void;
}

export interface TakeHostOptions {
  /** The tool's storage key: takes are its own by this. */
  owner: string;
  /** A copy of someone else's Community tool: it sees only its own takes, as on its Community page. */
  fromCommunity?(): boolean;
  toolTitle: string;
  store: TakeStore;
  env: TakeEnv;
  /** Ask the musician (the app's own dialog). */
  confirm(prompt: {
    title: string;
    body: string;
    action: string;
    tone: "primary" | "danger";
  }): Promise<boolean>;
  download(name: string, blob: Blob): void;
  /**
   * One press does it: true when a press in this tool is the musician's own wish (one of the app's own
   * templates on its page), so Save after a press saves at once. Absent: the app asks first.
   */
  onePress?(): boolean;
  reference?: TakeReference;
  onChange?(): void;
  /** The browser couldn't store a take, so it is only in the page: what to say, and `save` puts it on the device. */
  onNotKept?(message: string, save: () => void): void;
  /** Send the state to the tool. */
  onState?(state: TakesState): void;
}

/** Beside a take the browser couldn't store, and in the message when that happens. */
export const notKeptText = (name: string) =>
  t(
    "“{name}” isn't kept: this browser's storage is full or blocked. Save it before you close this page.",
    { name },
  );
/** For the tool, with a take the browser couldn't store. */
const NOT_KEPT =
  "This browser couldn't keep the take (storage is full or blocked). Save it before you close this page.";
/** For the tool, with a take that ended because its microphone was unplugged or taken by something else. */
const MIC_GONE =
  "The microphone went away, so the take stopped. What was recorded is kept.";
/** Minimum time between two recordings starting, and after the microphone was refused. */
const START_GAP_MS = 1_000;
const REFUSED_PAUSE_MS = 10_000;
/** A Cancel on "Save …?" or "Delete …?" stops a tool asking again for this long (doubling, up to a minute). */
const ASK_COOLDOWN_MS = 2_000;

interface RecordOptions {
  startAt?: number;
  name?: string;
  startBar?: number;
  bpm?: number;
  maxSeconds?: number;
  withReference?: boolean;
}

interface Recording {
  id: string;
  name: string;
  input: { stream: MediaStream; stop(): void };
  recorder: MediaRecorderLike;
  chunks: Blob[];
  bytes: number;
  recordedFrom: number;
  startAt: number;
  maxSeconds: number;
  startBar: number | null;
  bpm: number | null;
  reference: { time: number; rate: number } | null;
  /** The reference is playing (or about to) for this take, so its end stops it. */
  referenceOn: boolean;
  /** How late (s) the musician heard what they played along with; 0 for a take of nothing but themselves. */
  heardDelay: Promise<number>;
  done: Promise<TakeSummary | null>;
  finish: (summary: TakeSummary | null) => void;
  reason?: string;
  /** Asked to stop (Stop, a limit, the tool closing); not when the microphone goes away. */
  asked?: boolean;
}

/** A short listen (lab.takes.listen): recorded, transcribed, then thrown away. */
interface Listening {
  input: { stream: MediaStream; stop(): void };
  recorder: MediaRecorderLike;
  chunks: Blob[];
  startAt: number;
  timer: number | null;
  done: Promise<Transcription>;
}

interface Playing {
  take: StoredTake;
  audio: AudioLike;
  url: string;
  startAt: number;
  timer: number | null;
  reference: boolean;
}

/** A recorder the browser won't make or start mustn't leave the microphone open behind it. */
function recorderFor(
  env: TakeEnv,
  input: { stream: MediaStream; stop(): void },
): MediaRecorderLike {
  try {
    return env.createRecorder(input.stream);
  } catch (error) {
    input.stop();
    throw error;
  }
}
function startOrRelease(recorder: MediaRecorderLike, input: { stop(): void }) {
  try {
    recorder.start(1_000);
  } catch (error) {
    input.stop();
    throw error;
  }
}

const newTakeId = () =>
  `take-${crypto.randomUUID().replace(/-/g, "").slice(0, 16)}`;

export class TakeHost {
  readonly #o: TakeHostOptions;
  #recording: Recording | null = null;
  #playing: Playing | null = null;
  #listening: Listening | null = null;
  #ticker: number | null = null;
  #count = 0;
  /** A record request is between its checks and its recorder (see record). */
  #starting = false;
  /** Stop was pressed while #starting: the microphone is let go once the browser's prompt is answered. */
  #stopAsked = false;
  #lastStart = -Infinity;
  #updating: Promise<void> = Promise.resolve();
  #refusedAt = -Infinity;
  #asking = false;
  #declinedAt = -Infinity;
  #declines = 0;
  #disposed = false;
  #state: TakesState = TAKES_IDLE;

  constructor(options: TakeHostOptions) {
    this.#o = options;
    void this.#refreshCount();
    globalThis.addEventListener?.(TAKES_CHANGED, this.#changed);
  }

  /** A take was deleted or put back in Saved recordings. */
  #changed = () => void this.#refreshCount();

  get state(): TakesState {
    return this.#state;
  }

  get community() {
    return (
      this.#o.owner.startsWith("community:") ||
      this.#o.fromCommunity?.() === true
    );
  }

  /** A request's `startAt`, from the tool's frame, by this page's own clock. */
  #ownTime<T extends { startAt?: number }>(request: T): T {
    return request.startAt === undefined
      ? request
      : { ...request, startAt: request.startAt - clockShift() };
  }

  /** Handle a validated request from the tool. `activated`: the musician pressed something just now. */
  async handle(request: TakesRequest, activated: boolean): Promise<unknown> {
    switch (request.action) {
      case "record": {
        if (!activated)
          throw new Error("Start a take from a button the musician presses.");
        const { id, startAt } = await this.record(this.#ownTime(request));
        return { id, startAt: startAt + clockShift() };
      }
      case "listen":
        if (!activated)
          throw new Error("Listen from a button the musician presses.");
        return this.listen(request.seconds);
      case "stop":
        return this.stop();
      case "play":
        await this.play(
          await this.#visible(request.id),
          this.#ownTime(request),
        );
        return null;
      case "list":
        return this.list(request.all === true);
      case "get": {
        const take = await this.#visible(request.id);
        return {
          ...summarizeTake(take, this.#o.owner),
          data: take.data ?? null,
        };
      }
      case "peaks":
        return [...(await this.#visible(request.id)).peaks];
      case "rename":
        await this.#update(await this.#own(request.id), { name: request.name });
        return null;
      case "note":
        await this.#update(await this.#own(request.id), { note: request.note });
        return null;
      case "data":
        await this.#update(await this.#own(request.id), {
          data: request.data ?? null,
        });
        return null;
      case "remove": {
        const take = await this.#own(request.id);
        const ok = await this.#ask({
          title: `Delete “${take.name}”?`,
          body: `“${this.#o.toolTitle}” wants to delete this take from your device. This can't be undone.`,
          action: "Delete",
          tone: "danger",
        });
        if (ok) await this.remove(take.id);
        return ok;
      }
      case "transcribe": {
        const take = await this.#visible(request.id);
        // The request is in the take's music; the file starts with the count-in.
        return this.#o.env.transcribe(take.blob, {
          from: take.offset + (request.from ?? 0),
          to: request.to === undefined ? undefined : take.offset + request.to,
          offset: -take.offset,
        });
      }
      case "save": {
        const take = await this.#visible(request.id);
        const name = this.fileName(take);
        // One press does it: the template's own Save button already said what it saves.
        if (activated && this.#o.onePress?.()) {
          this.#o.download(name, take.blob);
          return { saved: true, name };
        }
        const ok = await this.#ask({
          title: `Save ${name}?`,
          body: `“${this.#o.toolTitle}” wants to save your take (${Math.round(take.bytes / 1_000) || 1} KB) to your device.`,
          action: "Save",
          tone: "primary",
        });
        if (ok) this.#o.download(name, take.blob);
        return { saved: ok, name };
      }
    }
  }

  // ---------- recording ----------

  async record(options: RecordOptions) {
    // Claimed before the first await: two requests in the same moment (a double press, or a tool
    // asking twice) would otherwise both pass the checks below, and the first recorder and its
    // microphone could never be stopped, even after the tool closed.
    if (this.#starting)
      throw new Error("Already recording a take. Stop it first.");
    return this.#claimStart(() => this.#record(options));
  }

  async #claimStart<T>(start: () => Promise<T>): Promise<T> {
    this.#starting = true;
    this.#stopAsked = false;
    try {
      return await start();
    } finally {
      this.#starting = false;
    }
  }

  /** The microphone opened after the tool was closed or Stop was pressed: let it go. */
  #refuseLate(input: { stop(): void }) {
    if (!this.#disposed && !this.#stopAsked) return;
    input.stop();
    throw new Error(
      this.#disposed ? "The tool was closed." : "Recording was stopped.",
    );
  }

  async #record(options: RecordOptions) {
    const { env } = this.#o;
    if (this.#recording)
      throw new Error("Already recording a take. Stop it first.");
    if (this.#listening)
      throw new Error("Still listening. Wait for it to finish.");
    const now = env.now();
    if (now - this.#lastStart < START_GAP_MS)
      throw new Error("Wait a moment before starting another take.");
    if (now - this.#refusedAt < REFUSED_PAUSE_MS)
      throw new Error(
        `The microphone was refused a moment ago. ${micBlockedText()}`,
      );
    const startAt = options.startAt ?? now;
    if (startAt < now - 1_000 || startAt > now + TAKES_LIMITS.maxLeadMs)
      throw new Error(
        `A take must begin within ${TAKES_LIMITS.maxLeadMs / 1000} seconds.`,
      );
    const all = await this.#o.store.all();
    const room = takesRoom(all);
    if (!room.ok) throw new Error(room.error);
    this.#lastStart = now;
    this.#stopPlaying();

    let input: { stream: MediaStream; stop(): void };
    try {
      input = await env.openInput();
    } catch (error) {
      if (isNoMicrophone(error)) throw error;
      // Only a refusal pauses retries: a busy or missing input can be fixed and tried at once.
      if (isMicBlocked(error)) this.#refusedAt = env.now();
      throw new Error(micProblem(error).text);
    }
    this.#refuseLate(input);
    const recorder = recorderFor(env, input);
    let finish: (summary: TakeSummary | null) => void = () => {};
    const done = new Promise<TakeSummary | null>((resolve) => {
      finish = resolve;
    });
    const recording: Recording = {
      id: newTakeId(),
      name:
        options.name ??
        nextTakeName(all.filter((take) => take.owner === this.#o.owner)),
      input,
      recorder,
      chunks: [],
      bytes: 0,
      recordedFrom: env.now(),
      startAt: Math.max(startAt, env.now()),
      maxSeconds: Math.min(
        TAKES_LIMITS.maxSeconds,
        options.maxSeconds ?? TAKES_LIMITS.defaultSeconds,
      ),
      startBar: options.startBar ?? null,
      bpm: options.bpm ?? null,
      reference: null,
      referenceOn: false,
      // Played along with a recording or the tool's own sound: in headphones that is heard late, and the
      // playing is as late. Looked up now the microphone is open, as opening it can move a phone's route.
      heardDelay:
        options.startAt !== undefined ||
        (options.withReference && this.#o.reference)
          ? env.heardDelay().catch(() => 0)
          : Promise.resolve(0),
      done,
      finish,
    };
    // The take begins at the time asked for; recording starts now, so a count-in is in the audio and skipped on replay.
    recording.startAt =
      startAt < recording.recordedFrom ? recording.recordedFrom : startAt;
    recorder.ondataavailable = (event) => {
      if (!event.data.size) return;
      recording.chunks.push(event.data);
      recording.bytes += event.data.size;
      if (recording.bytes >= TAKES_LIMITS.maxBytes)
        void this.stop("The take got too large and stopped.");
    };
    recorder.onstop = () => void this.#save(recording);
    startOrRelease(recorder, input);
    this.#recording = recording;
    if (options.withReference && this.#o.reference)
      recording.reference = this.#o.reference.start(recording.startAt);
    recording.referenceOn = recording.reference !== null;
    this.#tick();
    return { id: recording.id, startAt: recording.startAt };
  }

  // ---------- listening ----------

  /**
   * Record `seconds` from the chosen input and return the notes heard, times from the listen's
   * start. No take is stored and the audio is dropped once transcribed. The state says "recording"
   * (with no take) meanwhile, so the app's recording sign shows.
   */
  async listen(seconds: number): Promise<Transcription> {
    if (this.#recording || this.#starting)
      throw new Error("Already recording a take. Stop it first.");
    if (this.#listening) throw new Error("Already listening.");
    // Claimed while the microphone opens, like record.
    const listening = await this.#claimStart(() => this.#listen(seconds));
    return listening.done;
  }

  async #listen(seconds: number): Promise<Listening> {
    const { env } = this.#o;
    const now = env.now();
    if (now - this.#lastStart < START_GAP_MS)
      throw new Error("Wait a moment before listening again.");
    if (now - this.#refusedAt < REFUSED_PAUSE_MS)
      throw new Error(
        `The microphone was refused a moment ago. ${micBlockedText()}`,
      );
    const length = Math.max(
      TAKES_LIMITS.listenMin,
      Math.min(TAKES_LIMITS.listenMax, seconds),
    );
    this.#lastStart = now;
    this.#stopPlaying();

    let input: { stream: MediaStream; stop(): void };
    try {
      input = await env.openInput();
    } catch (error) {
      if (isNoMicrophone(error)) throw error;
      // Only a refusal pauses retries: a busy or missing input can be fixed and tried at once.
      if (isMicBlocked(error)) this.#refusedAt = env.now();
      throw new Error(micProblem(error).text);
    }
    this.#refuseLate(input);
    const recorder = recorderFor(env, input);
    let resolve: (
      value: Transcription | PromiseLike<Transcription>,
    ) => void = () => {};
    let reject: (error: unknown) => void = () => {};
    const done = new Promise<Transcription>((yes, no) => {
      resolve = yes;
      reject = no;
    });
    const listening: Listening = {
      input,
      recorder,
      chunks: [],
      startAt: env.now(),
      timer: null,
      done,
    };
    recorder.ondataavailable = (event) => {
      if (event.data.size) listening.chunks.push(event.data);
    };
    recorder.onstop = () => {
      input.stop();
      if (listening.timer !== null) env.clearTimeout(listening.timer);
      if (this.#listening === listening) this.#listening = null;
      this.#emit();
      const mime =
        recorder.mimeType || listening.chunks[0]?.type || "audio/webm";
      const blob = new Blob(listening.chunks, { type: mime });
      listening.chunks = [];
      if (this.#disposed) return reject(new Error("The tool was closed."));
      if (!blob.size)
        return reject(
          new Error("Nothing was heard. Check the microphone and try again."),
        );
      // As a take's offset: skip what the device's latency puts at the start, so times are of the playing.
      const offset = Math.max(0, env.latencyMs() / 1000);
      resolve(env.transcribe(blob, { from: offset, offset: -offset }));
    };
    startOrRelease(recorder, input);
    this.#listening = listening;
    listening.timer = env.setTimeout(() => {
      listening.timer = null;
      if (recorder.state !== "inactive") recorder.stop();
    }, length * 1000);
    this.#tick();
    return listening;
  }

  /** The microphone is being opened for a take, which the state says nothing of yet. */
  get starting(): boolean {
    return this.#starting;
  }

  /** Stop recording (resolves to the new take) or playing. */
  async stop(reason?: string): Promise<TakeSummary | null> {
    const listening = this.#listening;
    if (listening) {
      // Stop early: the notes so far still go to listen()'s caller.
      if (listening.recorder.state !== "inactive") listening.recorder.stop();
      return null;
    }
    const recording = this.#recording;
    if (recording) {
      if (reason) recording.reason = reason;
      recording.asked = true;
      if (recording.recorder.state !== "inactive") recording.recorder.stop();
      this.#stopReference(recording);
      return recording.done;
    }
    if (this.#starting) this.#stopAsked = true;
    this.#stopPlaying();
    this.#emit();
    return null;
  }

  /** The backing recording stops with its take, whichever ends it. */
  #stopReference(recording: Recording) {
    if (!recording.referenceOn) return;
    recording.referenceOn = false;
    this.#o.reference?.stop();
  }

  async #save(recording: Recording) {
    const { env } = this.#o;
    // It may have ended by itself (the microphone was unplugged).
    this.#stopReference(recording);
    recording.input.stop();
    const stoppedAt = env.now();
    this.#recording = null;
    const duration = Math.max(
      0,
      Math.min(recording.maxSeconds, (stoppedAt - recording.startAt) / 1000),
    );
    if (!recording.chunks.length || duration < 0.2) {
      recording.finish(null);
      this.#emit({
        stopped:
          recording.reason ??
          (recording.asked
            ? "The take was too short to keep."
            : "The microphone went away before there was a take to keep."),
      });
      return;
    }
    const mime =
      recording.recorder.mimeType || recording.chunks[0]?.type || "audio/webm";
    const blob = new Blob(recording.chunks, { type: mime });
    const offset = Math.max(
      0,
      (recording.startAt - recording.recordedFrom) / 1000 +
        env.latencyMs() / 1000 +
        (await recording.heardDelay),
    );
    const unread: StoredTake = {
      id: recording.id,
      owner: this.#o.owner,
      tool: this.#o.toolTitle,
      name: recording.name,
      note: "",
      createdAt: Date.now(),
      duration,
      startBar: recording.startBar,
      bpm: recording.bpm,
      rate: recording.reference?.rate ?? 1,
      refStart: recording.reference?.time ?? null,
      offset,
      mime,
      bytes: blob.size,
      blob,
      peaks: [],
      gain: makeupGain(0, 0.0005),
      data: null,
    };
    // Kept before its waveform is read: that decodes all of it, and a page closed meanwhile lost the take.
    try {
      await this.#o.store.put(unread);
    } catch {
      // It is the musician's playing: still here to hear and save until the page closes.
      this.#o.store.hold(unread);
    }
    try {
      const peaks = await env.peaks(blob);
      // On the take as it is by now: it is listed already, so it can have a new name, or be deleted.
      await this.#update(unread, {
        peaks: trimPeaks(peaks, offset, duration),
        // Stored peaks are rounded to 0.001, so allow half of that.
        gain: makeupGain(peaks.length ? Math.max(...peaks) : 0, 0.0005),
      });
    } catch {
      // It is kept, and plays, without a waveform.
    }
    const take = await this.#o.store.get(unread.id).catch(() => unread);
    if (!take) {
      recording.finish(null);
      this.#emit();
      return;
    }
    // Ask the browser to keep takes (D-5): Safari clears them after seven days without a visit.
    void keepDataOnDevice();
    await this.#refreshCount();
    const summary = summarizeTake(take, this.#o.owner);
    recording.finish(summary);
    const notKept = this.isHeld(take.id);
    const stopped = notKept
      ? NOT_KEPT
      : (recording.reason ?? (recording.asked ? undefined : MIC_GONE));
    this.#emit({ finished: summary, ...(stopped ? { stopped } : {}) });
    if (notKept)
      this.#o.onNotKept?.(notKeptText(take.name), () =>
        this.#o.download(this.fileName(take), take.blob),
      );
    this.#o.onChange?.();
  }

  // ---------- playing ----------

  async play(
    take: StoredTake,
    options: {
      from?: number;
      startAt?: number;
      withReference?: boolean;
      volume?: number;
    } = {},
  ) {
    const { env } = this.#o;
    if (this.#recording)
      throw new Error("Stop recording before playing a take.");
    if (this.#listening)
      throw new Error("Wait for listening to finish before playing a take.");
    this.#stopPlaying();
    const from = Math.min(options.from ?? 0, take.duration);
    const now = env.now();
    const startAt = Math.min(
      now + TAKES_LIMITS.maxLeadMs,
      Math.max(now, options.startAt ?? now),
    );
    const audio = env.createAudio(take.gain ?? 1);
    const url = env.objectUrl(take.blob);
    audio.src = url;
    audio.volume = options.volume ?? 1;
    const playing: Playing = {
      take,
      audio,
      url,
      startAt,
      timer: null,
      reference: false,
    };
    this.#playing = playing;
    audio.onended = () => {
      if (this.#playing === playing) {
        this.#stopPlaying();
        this.#emit();
      }
    };
    if (options.withReference && take.refStart !== null && this.#o.reference) {
      playing.reference =
        this.#o.reference.start(
          startAt,
          take.refStart + from * take.rate,
          take.rate,
        ) !== null;
    }
    const begin = () => {
      if (this.#playing !== playing) return;
      playing.timer = null;
      audio.currentTime =
        take.offset + from + Math.max(0, (env.now() - startAt) / 1000);
      audio.play().catch(() => {
        if (this.#playing === playing) {
          this.#stopPlaying();
          this.#emit({ stopped: "The browser wouldn't play the take." });
        }
      });
    };
    const wait = startAt - now;
    if (wait > 5) playing.timer = env.setTimeout(begin, wait);
    else begin();
    this.#tick();
  }

  #stopPlaying() {
    const playing = this.#playing;
    if (!playing) return;
    this.#playing = null;
    if (playing.timer !== null) this.#o.env.clearTimeout(playing.timer);
    playing.audio.pause();
    playing.audio.onended = null;
    this.#o.env.revokeUrl(playing.url);
    if (playing.reference) this.#o.reference?.stop();
  }

  // ---------- the list ----------

  /** This tool's takes, or every take on the device (community tools and copies of them only ever see their own). */
  async list(all = false): Promise<TakeSummary[]> {
    const takes = await this.#o.store.all();
    return takes
      .filter(
        (take) => take.owner === this.#o.owner || (all && !this.community),
      )
      .map((take) => summarizeTake(take, this.#o.owner));
  }

  async remove(id: string) {
    if (this.#playing?.take.id === id) this.#stopPlaying();
    // After a change under way, which would bring it back.
    await this.#updating;
    await this.#o.store.delete(id);
    await this.#refreshCount();
    this.#emit();
    this.#o.onChange?.();
  }

  async rename(id: string, name: string) {
    await this.#update(await this.#own(id), {
      name: cutName(name.trim(), 60) || "Take",
    });
  }

  /** Download a take: the musician pressed Save in the app's own list, so no question. */
  async download(id: string) {
    const take = await this.#own(id);
    this.#o.download(this.fileName(take), take.blob);
  }

  /** A take that is only in this page, because the browser couldn't store it. */
  isHeld(id: string) {
    return this.#o.store.held(id);
  }

  async playFromApp(id: string) {
    await this.play(await this.#own(id));
  }

  fileName(take: Pick<StoredTake, "name" | "mime">) {
    const base =
      cutName(
        take.name
          .replace(/[<>:"/\\|?*\u0000-\u001f]+/g, "-")
          .replace(/^[.\s-]+/, "")
          .trim(),
        60,
      ) || "Take";
    return `${base}.${takeExtension(take.mime)}`;
  }

  dispose() {
    this.#disposed = true;
    globalThis.removeEventListener?.(TAKES_CHANGED, this.#changed);
    // A take in progress is kept: it's the musician's playing.
    if (this.#recording) this.#recording.asked = true;
    if (this.#recording?.recorder.state === "recording")
      this.#recording.recorder.stop();
    if (this.#recording) this.#stopReference(this.#recording);
    if (this.#listening?.recorder.state === "recording")
      this.#listening.recorder.stop();
    this.#stopPlaying();
    if (this.#ticker !== null) this.#o.env.clearInterval(this.#ticker);
    this.#ticker = null;
  }

  // ---------- internals ----------

  async #visible(id: string) {
    const take = await this.#o.store.get(id);
    if (!take || (take.owner !== this.#o.owner && this.community))
      throw new Error("There's no take with that id.");
    return take;
  }

  async #own(id: string) {
    const take = await this.#o.store.get(id);
    if (!take || take.owner !== this.#o.owner)
      throw new Error("There's no take of this tool with that id.");
    return take;
  }

  /** One change at a time, each on the take as it is by then: a new name and new data at once are both kept. */
  #update(
    { id }: StoredTake,
    change: Partial<
      Pick<StoredTake, "name" | "note" | "data" | "peaks" | "gain">
    >,
  ): Promise<void> {
    const work = this.#updating.then(async () => {
      const take = await this.#o.store.get(id);
      if (!take) throw new Error("There's no take with that id.");
      await this.#o.store.put({ ...take, ...change });
      this.#o.onChange?.();
    });
    this.#updating = work.catch(() => {});
    return work;
  }

  /** One question at a time, and a pause after each Cancel so a tool can't nag. */
  async #ask(prompt: {
    title: string;
    body: string;
    action: string;
    tone: "primary" | "danger";
  }) {
    if (this.#asking)
      throw new Error("Already asking the musician. Wait for an answer.");
    const wait = Math.min(
      60_000,
      ASK_COOLDOWN_MS * 2 ** Math.max(0, this.#declines - 1),
    );
    if (this.#o.env.now() - this.#declinedAt < wait) return false;
    this.#asking = true;
    try {
      const ok = await this.#o.confirm(prompt);
      if (this.#disposed) return false;
      if (ok) this.#declines = 0;
      else {
        this.#declines += 1;
        this.#declinedAt = this.#o.env.now();
      }
      return ok;
    } finally {
      this.#asking = false;
    }
  }

  async #refreshCount() {
    try {
      this.#count = (await this.#o.store.all()).filter(
        (take) => take.owner === this.#o.owner,
      ).length;
    } catch {
      this.#count = 0;
    }
    this.#emit();
  }

  #tick() {
    this.#emit();
    if (this.#ticker !== null) return;
    this.#ticker = this.#o.env.setInterval(() => {
      if (!this.#recording && !this.#playing && !this.#listening) {
        if (this.#ticker !== null) this.#o.env.clearInterval(this.#ticker);
        this.#ticker = null;
        return;
      }
      const recording = this.#recording;
      if (
        recording &&
        (this.#o.env.now() - recording.startAt) / 1000 >= recording.maxSeconds
      )
        void this.stop("The take reached its time limit and stopped.");
      this.#emit();
    }, 100);
  }

  #emit(extra: Pick<TakesState, "finished" | "stopped"> = {}) {
    if (this.#disposed && !extra.finished) return;
    const now = this.#o.env.now();
    const recording = this.#recording;
    const playing = this.#playing;
    const listening = this.#listening;
    const clamp = (time: number) =>
      Math.round(Math.max(-60, Math.min(86_400, time)) * 1000) / 1000;
    let state: TakesState;
    if (listening) {
      state = {
        status: "recording",
        take: null,
        time: clamp((now - listening.startAt) / 1000),
        count: this.#count,
      };
    } else if (recording) {
      state = {
        status: now < recording.startAt ? "waiting" : "recording",
        take: recording.id,
        time: clamp((now - recording.startAt) / 1000),
        count: this.#count,
      };
    } else if (playing) {
      const time =
        playing.audio.paused && now < playing.startAt
          ? 0
          : playing.audio.currentTime - playing.take.offset;
      state = {
        status: "playing",
        take: playing.take.id,
        time: clamp(Math.max(0, time)),
        count: this.#count,
      };
    } else {
      state = { status: "idle", take: null, time: 0, count: this.#count };
    }
    this.#state = state;
    this.#o.onState?.({ ...state, ...extra });
    this.#o.onChange?.();
  }
}

/** The peaks of the take's music only: skip the count-in at the start. */
export function trimPeaks(
  peaks: readonly number[],
  offset: number,
  duration: number,
): number[] {
  if (!peaks.length) return [];
  const total = offset + duration;
  const from = total > 0 ? Math.floor((offset / total) * peaks.length) : 0;
  const music = peaks.slice(from);
  if (music.length <= TAKES_LIMITS.peaks) return music.map(roundPeak);
  return bucketPeaks([music], TAKES_LIMITS.peaks, {
    edges: "fractional",
    round: true,
  });
}

/** The real browser: the microphone without voice processing, MediaRecorder, an audio element. */
export function browserTakeEnv(
  latencyMs: () => number,
  waveform: (channels: Float32Array[], buckets: number) => number[],
  onMicError?: MicFailureReport,
): TakeEnv {
  return {
    now: () => performance.timeOrigin + performance.now(),
    openInput: () => openRecordInput(loadRecordInput(), { onMicError }),
    createRecorder(stream) {
      const mimeType = recordingTypes().find(
        (type) =>
          typeof MediaRecorder.isTypeSupported === "function" &&
          MediaRecorder.isTypeSupported(type),
      );
      return new MediaRecorder(
        stream,
        mimeType ? { mimeType } : undefined,
      ) as unknown as MediaRecorderLike;
    },
    createAudio: (gain = 1) =>
      gain > 1.01 ? boostedAudio(gain) : (new Audio() as unknown as AudioLike),
    objectUrl: (blob) => URL.createObjectURL(blob),
    revokeUrl: (url) => URL.revokeObjectURL(url),
    async peaks(blob) {
      const context = new OfflineAudioContext(1, 1, 44_100);
      const buffer = await context.decodeAudioData(await blob.arrayBuffer());
      return waveform(
        Array.from({ length: buffer.numberOfChannels }, (_, i) =>
          buffer.getChannelData(i),
        ),
        TAKES_LIMITS.peaks * 4,
      );
    },
    transcribe: (blob, options) => transcribeBlob(blob, options),
    latencyMs,
    heardDelay: () => headphoneDelayNow(0, latencyMs() / 1000),
    setTimeout: (fn, ms) => window.setTimeout(fn, ms),
    clearTimeout: (id) => window.clearTimeout(id),
    setInterval: (fn, ms) => window.setInterval(fn, ms),
    clearInterval: (id) => window.clearInterval(id),
  };
}

let boostContext: AudioContext | null = null;

/**
 * An audio element played through a gain on the app page's own context, for a quiet take (an
 * element's volume stops at 1). If that context can't run (no tap yet in a browser that needs one),
 * the take plays as recorded rather than not at all.
 */
function boostedAudio(gain: number): AudioLike {
  const audio = new Audio();
  let node: GainNode | null = null;
  let volume = 1;
  /** Counts each play and pause: a play still waiting for the context starts only if nothing came after it. */
  let asked = 0;
  return {
    get src() {
      return audio.src;
    },
    set src(value) {
      audio.src = value;
    },
    get currentTime() {
      return audio.currentTime;
    },
    set currentTime(value) {
      audio.currentTime = value;
    },
    get volume() {
      return volume;
    },
    set volume(value) {
      volume = value;
      if (node) node.gain.value = gain * value;
      else audio.volume = value;
    },
    get paused() {
      return audio.paused;
    },
    get onended() {
      return audio.onended as (() => void) | null;
    },
    set onended(fn) {
      audio.onended = fn;
    },
    async play() {
      const mine = ++asked;
      try {
        // The boost goes through Web Audio: out of "auto" (ambient, muted by the silent switch).
        preferPlayback();
        boostContext ??= new AudioContext();
        if (boostContext.state !== "running")
          await Promise.race([
            boostContext.resume(),
            new Promise((resolve) => setTimeout(resolve, 300)),
          ]);
        if (!node && boostContext.state === "running") {
          node = boostContext.createGain();
          node.gain.value = gain * volume;
          audio.volume = 1;
          boostContext
            .createMediaElementSource(audio)
            .connect(node)
            .connect(boostContext.destination);
        }
      } catch {
        /* plays at its recorded level */
      }
      // Stopped while the context woke: pausing an element that hasn't started does nothing.
      if (mine !== asked) return;
      return audio.play();
    },
    pause() {
      asked++;
      audio.pause();
    },
  };
}
