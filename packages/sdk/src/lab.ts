// First, before anything loads Tone: no audio context until the first press (tone-stand-in.ts).
import "./sound/tone-stand-in";
import * as Tone from "tone";
import {
  LIMITS,
  SDK_VERSION,
  jsonByteLength,
  prepareExport,
  resolveSettings,
  type ActivitySource,
  type Excerpt,
  type ExportRequest,
  type ExportResult,
  type InputEvent,
  type RequestMethod,
  type ReviewItem,
  type SessionResult,
  type SettingValue,
  type ToolManifest,
  type MediaPartModels,
} from "@practice-lab/protocol";
import { createActivityReporter } from "./activity";
import { connectInterruptions } from "./sound/interruptions";
import { connectLockScreen } from "./timing/lock-screen";
import {
  connectRemote,
  type Remote,
  type RemoteHandlers,
} from "./timing/remote";
import type { Drone, Sound } from "./sound/sound";
import { browserOutputLatency, createClock } from "./timing/clock";
import {
  createTiming,
  type OutputInfo,
  type TimingHost,
} from "./timing/timing";
import { drift } from "./input/drift";
import { createTrace, range, stability, vibrato } from "./input/trace";
import {
  nearestCourse,
  TUNER_INSTRUMENTS,
  tunerInstrument,
} from "./theory/tuner-instruments";
import {
  TEMPERAMENTS,
  centsFromNote,
  createToolTuning,
  exactPitch,
  frequencyOf,
  noteName,
  tune,
  type TuningOptions,
} from "./theory/tuning";
import { centsFrom, describePitch, scoreTiming } from "./input/analysis";
import { matchPerformance, timingWords, DEFAULT_WINDOWS } from "./input/match";
import { createMic } from "./input/mic";
import { createMidi } from "./input/midi";
import { random } from "./theory/random";
import { createReport } from "./saving/result";
import { createTally, type TallyOptions } from "./saving/tally";
import { createRecoverableSound } from "./sound/sound-recovery";
import { onSampleFailure, setSoundChoices } from "./sound/samples";
import {
  connectAudioSession,
  createAudioSession,
  type ContextLike,
} from "./sound/audio-session";
import { createYouTube } from "./recordings/youtube";
import { createOpenLink } from "./recordings/open-link";
import { createAudio } from "./recordings/audio";
import { createVideo } from "./recordings/video";
import { createMedia } from "./recordings/media";
import { createTakes } from "./recordings/takes";
import { createMemory } from "./saving/memory";
import { createFiles, type Files } from "./saving/files";
import { createLooper } from "./recordings/looper";
import { createView } from "./view";
import { clockShift } from "./input/output-time";
import {
  audioTimeToWallClock,
  clockTimeToWallClock,
  wallClockToAudioTime,
  wallClockToClockTime,
} from "./input/time";
import { announce } from "./ui/announce";
import { createSaver } from "./saving/save";
import { defineElements, optionalParts, type LoadedModules } from "./optional";
import { installStyles } from "./ui/styles";
import { installShortcuts, startStopTarget } from "./ui/keys/keys";
import { addKey, hideKeys, listKeys, showKeys } from "./ui/keys/keys-overlay";

// Shared tool parts (intuitive-app plan U3, stage A): lab.answer here, the elements in ui/parts/elements.ts.
import { createAnswer } from "./ui/parts/answer";
export {
  ANSWER_WORDS,
  answerText,
  resultText,
  showAnswer,
} from "./ui/parts/answer";
export {
  createProgressCount,
  parseModes,
  parseStats,
  playWords,
  type ModeOption,
  type ProgressValues,
} from "./ui/parts/model";

export type { BeatInfo, BeatCallback, Clock } from "./timing/clock";
export type {
  Meter,
  Position,
  RangeOptions,
  TempoPlan,
} from "./timing/position";
export type {
  Drum,
  Instrument,
  Pitch,
  Sound,
  SynthInstrument,
} from "./sound/sound";
export { SAMPLED_INSTRUMENTS, DRUM_KIT } from "./sound/sound-catalog";
export { positionAt } from "./timing/position";
export { installPanel, PANEL_SELECTOR, type PanelState } from "./ui/panel";
export type { Mic, TimedPitch } from "./input/mic";
export type { Band, BandOptions, Part, Parts } from "./music/parts";
export type { Effects, EffectsInput } from "./sound/effects";
export type {
  Pattern,
  PatternEvent,
  SectionStyle,
  Style,
  TimedEvent,
} from "./music/patterns";
export type {
  ChordFunction,
  MelodyNote,
  RandomChord,
  RandomMelody,
  RandomProgression,
  RandomPrompt,
  RandomRhythm,
  RhythmCell,
} from "./theory/randomizer";
export type {
  GuitarOptions,
  GuitarShape,
  KeyboardOptions,
} from "./chords/voicings";
export type { Midi, TimedMidiNote } from "./input/midi";
export type { Onset, PitchReading, TimingResult } from "./input/analysis";
export type {
  CalibrationResult,
  OutputKind,
  Strictness,
} from "./input/calibration";
export type { OutputInfo, TapMeasurement, Timing } from "./timing/timing";
export type { LabExcerpt } from "./score/excerpt";
export type {
  HeardNote,
  ReadingOptions,
  ReadingResult,
  WrittenNote,
} from "./reading";
export type {
  LibraryEntry,
  LibraryFilter,
  LibraryFormat,
} from "./score/library";
export type { YouTubeOptions } from "./recordings/youtube";
export type { Chart, ChartBar, ChartChord } from "./chords/charts";
export type { DriftBeat, DriftResult } from "./input/drift";
export type { Tally, TallyOptions, TallyStats } from "./saving/tally";
export type { AccuracyEntry } from "./ui/elements/playing/accuracy";
export type { BeatLevel } from "./ui/elements/playing/beats";
export type { Stability, TracePoint, Vibrato } from "./input/trace";
export type {
  NoteNames,
  TemperamentName,
  TunedReading,
  TuningOptions,
} from "./theory/tuning";
export type { NamingSystem, NoteLabelOptions } from "./theory/note-names";
export type { Numeral, NumeralKind } from "./theory/numerals";
export type { ToneRow } from "./theory/tone-row";
export type { TunerCourse, TunerInstrument } from "./theory/tuner-instruments";
export type {
  VideoLinkInfo,
  VideoOptions,
  VideoShowOptions,
} from "./recordings/video";
export type {
  MidiNotes,
  MidiOptions,
  MidiTrack,
  NotationItem,
} from "./score/midi-file";
export type { Passage, Render, RenderOptions } from "./sound/render";
export type {
  PlayOptions,
  RecordOptions,
  TakeSummary,
  TakesState,
} from "./recordings/takes";
export type {
  Memory,
  MemoryAdd,
  MemoryChange,
  MemoryFile,
  MemoryItem,
  MemoryItemWithData,
  MemoryUsage,
  Shelf,
} from "./saving/memory";
export type {
  LooperLayer,
  LooperRecordOptions,
  LooperSources,
  LooperState,
} from "./recordings/looper";
export type {
  BarSummary,
  ExpectedNote,
  ExtraNote,
  MatchOptions,
  MatchResult,
  NoteRating,
  NoteResult,
  PassSummary,
  PlayedInput,
} from "./input/match";
export { matchPerformance } from "./input/match";

/** What the SDK needs from whoever embeds it (the sandbox bootstrap). */
export interface LabHost {
  manifest: ToolManifest;
  request(method: RequestMethod, params?: unknown): Promise<unknown>;
  /** Register for musical input events the host forwards (microphone and MIDI). */
  onInput(listener: (event: InputEvent) => void): void;
  /** Preset values for the tool's declared settings, when the host opened it with some. */
  settings?: Record<string, unknown> | null;
  /** Starting values from the musician's preferences, used when there is no preset. */
  defaults?: Record<string, unknown> | null;
  /** Send a session result to the host. */
  report?(result: SessionResult): void;
  /** Items to bring back, when the host asks for review. */
  review?: readonly string[] | null;
  /** The same items with their review box and due date, from hosts that keep them. */
  reviewItems?: readonly ReviewItem[] | null;
  /** This device's measured microphone latency in ms (applied to lab.mic times). */
  inputLatencyMs?: number | null;
  /** The output in use (speaker, wired, Bluetooth) and its measured timing offset, from the app. */
  output?: OutputInfo | null;
  /** Hand the app a newly measured output offset to keep for this output device. */
  saveOutputOffset?: TimingHost["saveOutputOffset"];
  /** A passage the musician chose, for tools with "excerpt": true in the manifest. */
  excerpt?: Excerpt | null;
  /** Tell the host the tool started or stopped making music (the routine player's drill timer). */
  activity?(source: ActivitySource, active: boolean, held?: boolean): void;
  /** Sound the tool asked for didn't start; the app counts it. */
  soundFailed?(): void;
  /** Some instrument samples couldn't be loaded and a synth stands in; the app says so once. */
  samplesFailed?(): void;
  /** The iPhone app shows the tool on the lock screen, whose Pause stops it (lock-screen.ts). */
  lockScreen?: boolean | null;
  /** The app answers lab.media.analyze (hosts from before it don't, and are never asked). */
  mediaAnalyze?: boolean | null;
  /** The app knows lab.media.offer's `open` and `link` and can stop a recording (hosts from before it don't). */
  mediaOpen?: boolean | null;
  /** open "link" works in this app and browser (desktop Chrome or Edge, feature switched on). */
  mediaLink?: boolean | null;
  /** lab.media.transcribe takes `lines` and sends progress (hosts from before it hear 90 s at a time). */
  mediaLines?: boolean | null;
  /** lab.media.transcribe takes `instruments` (MuScriptor: the app's service, or a developer's computer). */
  mediaParts?: boolean | null;
  /** The models offered for each part of a separated song (lab.media.partModels). */
  mediaModels?: readonly MediaPartModels[] | null;
  /** Who writes the notes, to credit (lab.media.notesBy). */
  mediaNotesBy?: string | null;
  /** The app writes a piano playing alone better than the device does (lab.media.canHearPiano). */
  mediaPiano?: boolean | null;
  /** The app finishes a song after the musician has left the page (lab.media.carryOn). */
  mediaCarryOn?: boolean | null;
  /** The page's passage picker takes a file from the tool (lab.reading.pickPassage). */
  pickPassage?: boolean | null;
  /** The app answers lab.files.pick, with My files to choose from now (later changes come as input). */
  myFiles?: boolean | null;
  /**
   * A browser: headset, remote and lock-screen Play and Stop come through `navigator.mediaSession`
   * (remote.ts). The website and downloaded tool files say so; the phone app, which has its own lock
   * screen controls, doesn't.
   */
  mediaSession?: boolean | null;
  /** Instrument id → the sound set the musician chose (Settings › Instrument sounds); left out, the defaults. */
  sounds?: Readonly<Record<string, string>> | null;
}

/** What lab.review is: the words to bring back, with their boxes as `items` (box 1 when the host didn't say). */
function reviewList(
  words: readonly string[],
  scheduled: readonly ReviewItem[],
) {
  const byItem = new Map(scheduled.map((entry) => [entry.item, entry]));
  const items = Object.freeze(
    words.map((item) =>
      Object.freeze({ ...(byItem.get(item) ?? { item, box: 1 }) }),
    ),
  );
  return Object.freeze(Object.assign([...words], { items }));
}

/** lab.sound methods that make a sound; each one tells the host the tool is playing. */
const SOUNDING = [
  "note",
  "notes",
  "chord",
  "sequence",
  "drum",
  "drone",
  "click",
  "hold",
] as const;

function createLab(host: LabHost, loaded: LoadedModules) {
  // Parts a tool may never use (optional.ts): the real ones when loaded, stand-ins that become them if not.
  const optional = optionalParts(loaded);
  const session = createAudioSession({
    context: () => Tone.getContext().rawContext as unknown as ContextLike,
  });
  // The same lab.sound throughout, even when the phone's paused context is replaced (sound-recovery.ts).
  const recovery = createRecoverableSound(session, {
    onFail: () => host.soundFailed?.(),
    // No audio context until the first press, so a tool page shows no autoplay warnings (S-6).
    startOnFirstPress: true,
  });
  const sound = recovery.sound;
  // Told once per page, whichever sound engine (a renewed one too) hit it.
  if (host.samplesFailed) onSampleFailure(() => host.samplesFailed?.());
  // The sound set the musician chose for each instrument (Settings › Instrument sounds), and later changes.
  setSoundChoices(host.sounds);
  host.onInput((event) => {
    if (event.kind === "sounds") setSoundChoices(event.sounds);
  });
  const input = {
    permissions: host.manifest.permissions,
    request: host.request,
    onInput: host.onInput,
    inputLatencyMs: host.inputLatencyMs,
    // With measured headphones, the output delay the browser didn't report (timing.ts).
    outputUnreported: () => timing.unreported,
  };
  // Created before the clock, which reads its offset; it stops the clock through this once there is one.
  let stopClock = () => {};
  const timing = createTiming(
    {
      output: host.output,
      onInput: host.onInput,
      checkSound: () => host.request("latency.calibrate"),
      saveOutputOffset: host.saveOutputOffset,
    },
    sound,
    () => stopClock(),
  );
  const clock = createClock(sound, () => timing.offset);
  /** What lets lab.takes and lab.looper drop the count-in clicks still to come. */
  const countIns = {
    timers: {
      now: () => Tone.getContext().now(),
      setTimeout: (callback: () => void, seconds: number) =>
        Tone.getContext().setTimeout(callback, seconds),
      clearTimeout: (id: number) => void Tone.getContext().clearTimeout(id),
    },
    onClockStop: (cancel: () => void) => void clock.on("stop", cancel),
  };
  stopClock = () => clock.stop();
  if (host.activity) {
    const activity = createActivityReporter(
      host.activity,
      undefined,
      () => Tone.getContext().state === "running",
    );
    clock.on("start", () => activity.clock(true));
    clock.on("stop", () => activity.clock(false));
    const methods = sound as unknown as Record<
      string,
      (...args: unknown[]) => unknown
    >;
    for (const name of SOUNDING) {
      const play = methods[name];
      if (typeof play !== "function") continue;
      methods[name] = (...args: unknown[]) => {
        activity.sound();
        const made = play.apply(sound, args);
        return name === "drone"
          ? untilStopped(made as Drone, activity.hold())
          : made;
      };
    }
    const stopAll = methods.stopAll;
    if (typeof stopAll === "function")
      methods.stopAll = (...args: unknown[]) => {
        activity.releaseAll();
        return stopAll.apply(sound, args);
      };
  }
  // Headset, remote and lock-screen buttons in a browser (remote.ts); connected once lab.looper and
  // lab.media exist, below. Not in the phone app, whose lock screen is lock-screen.ts's.
  let remote: Remote | null = null;
  const wantsRemote = Boolean(host.mediaSession) && !host.lockScreen;
  if (wantsRemote) watchSounds(sound, () => remote);
  const parts = optional.parts(sound, clock);
  const fields = host.manifest.settings ?? [];
  const values = Object.freeze(
    resolveSettings(fields, host.settings ?? host.defaults),
  );
  const toolTuning = createToolTuning();
  const mic = createMic(input, () => toolTuning.current);
  connectAudioSession(session, { onInput: host.onInput, mic });
  const startStop = () => startStopTarget();
  connectInterruptions({ onInput: host.onInput, clock, sound, startStop });
  if (host.lockScreen)
    connectLockScreen({
      title: host.manifest.title,
      onInput: host.onInput,
      session,
      clock,
      sound,
      startStop,
    });
  // lab.save, coalesced: never more sends than the app answers, the newest data always sent (save.ts).
  let toldSaveFailed = false;
  const saver = createSaver((data) => host.request("storage.save", data), {
    onFail: (error) => {
      // The app shows its own notice when its store is full; this tells the tool's author and screen readers, once.
      if (toldSaveFailed) return;
      toldSaveFailed = true;
      const why = error instanceof Error ? error.message : String(error);
      console.warn(`lab.save: this wasn't saved. ${why}`);
      announce("Your progress couldn't be saved on this device.");
    },
  });
  // lab.files.save is lab.export, which is defined on lab below.
  const files = createFiles(host, (file) =>
    lab.export(file as unknown as ExportRequest),
  );
  const lab = {
    version: SDK_VERSION,
    /** The running tool's manifest. */
    tool: Object.freeze({ ...host.manifest }),
    clock,
    /**
     * Output timing: how late these speakers or headphones play, measured once by the app's own sound check
     * (<lab-timing> is the ready-made control). lab.clock uses it for beat visuals and inputTime().
     */
    timing,
    sound,
    theory: optional.theory,
    /**
     * Reference pitch, temperaments (equal, just, pythagorean or 12 offsets), transposing instruments,
     * solfège and instrument tunings: frequency(midi, options), name(midi, options), instruments,
     * instrument(id), course(hz, id). lab.score.pitch and <lab-tuner> take the same options.
     * set(options) makes them the tool's own: lab.mic readings, pitch traces, <lab-tuner> and
     * frequency/name without options follow them; set(null) goes back to A440.
     */
    tuning: Object.freeze({
      temperaments: TEMPERAMENTS,
      /** Built-in instrument tunings for a chromatic tuner. See REFERENCE.md. */
      instruments: TUNER_INSTRUMENTS,
      /** One tuning by id, or null. */
      instrument: (id: string) => tunerInstrument(id) ?? null,
      /**
       * The open string closest to `hz` for that instrument, or null when it is chromatic
       * (or unknown). `held` is a course name to keep until another string is clearly closer.
       * Cents are whole cents.
       */
      course(hz: number, instrumentId: string, held?: string | null) {
        const instrument = tunerInstrument(instrumentId);
        if (!instrument) return null;
        const options = toolTuning.current ?? undefined;
        const current = held
          ? (instrument.courses.find((course) => course.name === held) ?? null)
          : null;
        const found = nearestCourse(hz, instrument, options, current);
        if (!found) return null;
        return {
          name: found.course.name,
          midi: found.course.midi,
          note: noteName(found.course.midi, options),
          cents: Math.round(found.cents) || 0,
        };
      },
      frequency: (midi: number, options?: TuningOptions) =>
        frequencyOf(midi, options ?? toolTuning.current ?? undefined),
      name: (midi: number, options?: TuningOptions) =>
        noteName(midi, options ?? toolTuning.current ?? undefined),
      set: toolTuning.set,
      /** The tool's tuning from set(), or null (A4 = 440, equal, letters). */
      get current() {
        return toolTuning.current;
      },
    }),
    random,
    /**
     * Spaced repetition (FSRS) for a tool's own cards: review(memory, right) returns { memory, due,
     * days, box }; keep memory with lab.save. recall(memory), fromBox(box, seen). See REFERENCE.md.
     */
    spaced: optional.spaced,
    /**
     * Per-item accuracy kept across sessions: lab.tally(saved?.tally) → add(item, right), stats(item),
     * entries(items), weakest(n), pick(items, key?, previous?) leaning toward weak items, toJSON() for
     * lab.save. Show it with <lab-accuracy>. See REFERENCE.md.
     */
    tally: (saved?: unknown, options?: TallyOptions) =>
      createTally(saved, options),
    /**
     * Roll a progression, a one-bar rhythm or a scale lick. lab.randomizer.seeded(seed) repeats a
     * roll; prompt() builds all three from one seed. See REFERENCE.md.
     */
    randomizer: optional.randomizer,
    /**
     * Staff notation (ABC) and MIDI: notation.staff, notation.render, notesToAbc, and
     * notation.toMidi(notes, { bpm, meter, instrument }) for a MIDI file to save with lab.export.
     */
    notation: optional.notation,
    /**
     * Render a passage to a WAV file instead of the speakers: lab.render.wav({ seconds, bpm },
     * (sound, passage) => { … }) resolves to bytes for lab.export({ type: "wav" }). See REFERENCE.md.
     */
    render: optional.render(sound),
    /**
     * Reusable patterns: beat-relative rhythms, grooves, comping and melodies you can transpose,
     * stretch, join, play and score. See REFERENCE.md.
     */
    patterns: optional.patterns,
    /** Instrument voicings: keyboard inversions, guitar shapes, smooth voice leading. See REFERENCE.md. */
    voicings: optional.voicings,
    /** Backing parts with mute, solo and volume; mute/solo changes land on the next downbeat. */
    parts,
    /** A backing band (chords, bass, drums, click) on the clock, built from parts. */
    band: optional.band(clock, parts, sound),
    /**
     * The music engine behind lab.band: whole arrangements as data, voicings, bass lines and feels.
     * See REFERENCE.md.
     */
    music: optional.music,
    /** Microphone input: pitch and note attacks. Needs "microphone" in the manifest permissions. */
    mic,
    /** MIDI keyboard input. Needs "midi" in the manifest permissions. */
    midi: createMidi(input),
    /** An optional YouTube player shown by the app, with the musician's consent. */
    youtube: createYouTube(
      host.manifest.permissions.includes("youtube"),
      host.request,
    ),
    /** A recording the musician opens in the app (phase 16). Needs "audio" in the manifest permissions. */
    audio: createAudio(
      host.manifest.permissions.includes("audio"),
      host.request,
      host.onInput,
    ),
    /** A YouTube, TikTok, Facebook or Instagram video in the site's own player. Needs "video" in the manifest permissions. */
    video: createVideo(
      host.manifest.permissions.includes("video"),
      host.request,
      host.onInput,
    ),
    /**
     * Open a YouTube or TikTok search, or one video, in a new tab, from a click handler (the app opens
     * it; tools can't open windows). Needs "video" (or "youtube", for YouTube) in the manifest permissions.
     */
    openLink: createOpenLink(host.manifest.permissions, host.request),
    /** An audio or video file the musician opens in the app. Needs "media" in the manifest permissions. */
    media: createMedia(
      host.manifest.permissions.includes("media"),
      host.request,
      host.onInput,
      !!host.mediaAnalyze,
      { open: !!host.mediaOpen, link: !!host.mediaLink },
      !!host.mediaLines,
      !!host.mediaParts,
      host.mediaModels ?? [],
      host.mediaNotesBy ?? undefined,
      !!host.mediaCarryOn,
      !!host.mediaPiano,
    ),
    /**
     * Takes: the app records the musician and plays takes back, lined up with the clock or the
     * reference recording; the tool never gets the audio. Needs "record" in the manifest permissions.
     */
    takes: createTakes(
      host.manifest.permissions.includes("record"),
      host.request,
      host.onInput,
      {
        now: () => clock.now(),
        // The app plays a take, and the recording it was made to, through an output delay of its own, and
        // moves a take back by it (apps/web sandbox/recording/takes.ts, `heardDelay`).
        toWall: clockTimeToWallClock,
        fromWall: wallClockToClockTime,
        bpm: () => clock.bpm,
        // Count-in clicks in the meter's own beats, as played (same as lab.looper below).
        countInBpm: () => clock.bpm * clock.speed * (clock.meter.unit / 4),
        click: (time, accent) => sound.click(time, { accent }),
        ...countIns,
      },
    ),
    /**
     * A looper pedal in the app: record a first layer (in bars at the clock's tempo, or free), overdub,
     * mute, undo/redo, half speed, reverse, save as WAV. The app records and plays; the tool never gets
     * the audio. Needs "record" in the manifest permissions.
     */
    looper: createLooper(
      host.manifest.permissions.includes("record"),
      host.request,
      host.onInput,
      {
        delay: () => ({
          offset: timing.offset,
          measured: timing.measured,
          browser: browserOutputLatency(),
        }),
        now: () => clock.now(),
        toWall: audioTimeToWallClock,
        fromWall: wallClockToAudioTime,
        wallNow: () =>
          performance.timeOrigin + performance.now() + clockShift(),
        // Tempo in the meter's own beats (a 6/8 bar is six eighths), as played.
        bpm: () => clock.bpm * clock.speed * (clock.meter.unit / 4),
        beatsPerBar: () => Math.min(16, Math.max(1, clock.meter.beats)),
        nextDownbeat: () => clock.nextDownbeat(),
        click: (time, accent) => sound.click(time, { accent }),
        ...countIns,
      },
    ),
    /**
     * Full page: lab.view.setFullPage(true) after a press asks the app to show the tool over the whole
     * window (the app keeps an Exit button on top); lab.view.onChange(fn) hears when it ends.
     */
    view: createView(host.request, host.onInput),
    /**
     * Chord charts as musicians write them: lab.charts.parse("| Dm7 | G7 | C / / A7 |") with %, /,
     * N.C., [A] sections (with a style: [B: bossa]), |: :| repeats, 1./2. endings and time signatures
     * (| 3/4 C |). Play one with lab.band({ chart }); lab.clock.setTempoMap(chart.meterMap) for its meters.
     */
    charts: optional.charts,
    /**
     * Pitch over time from lab.mic, and what singing and long-tone tools grade from it: steadiness,
     * vibrato and range. See REFERENCE.md.
     */
    analysis: Object.freeze({
      /** Keep the last `seconds` (default 10) of mic pitch readings. Call stop() when done. */
      pitchTrace(options: { seconds?: number } = {}) {
        const trace = createTrace(options.seconds ?? 10);
        const stop = mic.onPitch((reading) =>
          trace.add({
            time: reading.time,
            pitch: exactPitch(reading.hz, toolTuning.current ?? undefined),
            clarity: reading.clarity,
          }),
        );
        return { points: trace.points, clear: trace.clear, stop };
      },
      stability,
      vibrato,
      range,
    }),
    /** Scoring helpers for what the player did. */
    score: {
      /** Match played times to expected ones within `window` seconds (default 0.1). */
      timing: scoreTiming,
      /**
       * Match a performance: expected notes ({ time } or { beat }, optional pitch and bar) against
       * what was played (times, mic onsets/pitches, MIDI notes). Per-note early/late in ms, misses,
       * extras, per-bar summary and a 0–100 score. See REFERENCE.md.
       */
      match: matchPerformance,
      /**
       * One note's timing in words: "You got it" within `goodMs` (default 35), else "42 ms late" or
       * "42 ms early".
       */
      words: timingWords,
      /** The default timing windows for match, in ms. */
      windows: DEFAULT_WINDOWS,
      /**
       * Cents between a frequency and a target MIDI note (positive = sharp). With tuning options
       * ({ reference, temperament, key }) the target follows them.
       */
      cents(hz: number, targetMidi: number, tuning?: TuningOptions) {
        return tuning
          ? Math.round(centsFromNote(hz, targetMidi, tuning))
          : centsFrom(hz, targetMidi);
      },
      /**
       * Note name, MIDI number and cents for a frequency. With tuning options ({ reference, temperament,
       * key, transpose, names }) it also gives `name` (written pitch, as letters or solfège) and `written`.
       */
      pitch(hz: number, tuning?: TuningOptions | number) {
        return typeof tuning === "object"
          ? tune(hz, 1, tuning)
          : describePitch(hz, tuning);
      },
      /**
       * How the player's time moved while the click was silent: per-beat offsets, the average and the
       * change per beat over silent beats, where they were when it came back, and "rushing",
       * "dragging" or "steady". See REFERENCE.md.
       */
      drift,
    },

    /**
     * Sight reading by ear: notes heard on the microphone (`listen`), lined up with the written ones
     * and judged with a forgiving tolerance (`match`), and score files (MusicXML, MIDI, ABC) read
     * as a melody (`open`, `abc`, `passage`) with the same helpers as `lab.excerpt`. See REFERENCE.md.
     */
    reading: optional.reading(
      mic,
      host.pickPassage
        ? (file) => host.request("excerpt.open", { file })
        : undefined,
    ),

    /**
     * The score library that comes with Practice Lab: free-licensed MusicXML, Guitar Pro, text tab,
     * MIDI and ABC files (`list`, `open`), each with its licence and credit. [] when it can't be
     * reached. See REFERENCE.md.
     */
    library: optional.library,

    /**
     * The tool's declared settings (manifest "settings"): the values a routine opened it with, or
     * else the defaults (adjusted by the musician's preferences, like their usual tempo). When
     * `preset` is true, start from these instead of preferences saved with lab.save.
     */
    settings: Object.freeze({
      values,
      preset: Boolean(host.settings && fields.length > 0),
      get(key: string): SettingValue | undefined {
        return values[key];
      },
    }),

    /**
     * Items a routine asks this tool to bring back, in the same words the tool reported them in
     * lab.result({ missed, correctItems }): the ones due for review, lowest box first. Empty when
     * there's nothing to review. Tools that support it set "review": true in the manifest and ask
     * these items more often. `lab.review.items` has each one's box (1–5, by how long it waits) and due date.
     */
    review: reviewList(
      host.manifest.review ? (host.review ?? []) : [],
      host.reviewItems ?? [],
    ),

    /**
     * A passage of real music the musician imported (MusicXML) and chose for this tool, or null.
     * Only for tools with "excerpt": true in the manifest. See REFERENCE.md.
     */
    excerpt: optional.excerpt(host.manifest.excerpt ? host.excerpt : null),

    /**
     * Report how this session is going, for the practice recap and history. Call it whenever the
     * tally changes; each report replaces the previous one. All fields are optional:
     * { summary, attempts, correct, reps, measurements: { name: number }, missed: [ "item" ],
     * correctItems: [ "item" ] }. Missed items go back to review box 1; correct ones move up a box.
     * Only the first 30 missed items and the last 60 correct ones are kept.
     * `part`: a tool of several modes names the one reporting (see REFERENCE.md).
     */
    result: createReport((result) => host.report?.(result)),

    /**
     * Tell screen readers about a scored attempt, an error, or a finished session through a polite
     * status line. Don't use it for individual beats or anything that changes several times a second.
     */
    announce,

    /**
     * The answer words every tool uses: "Correct", "Not quite. It's X.", "8 of 10 correct.", then "Again".
     * `lab.answer.show(feedback, ok, answer)` writes one into a `.lab-feedback` line.
     */
    answer: createAnswer(),

    /**
     * Save JSON-serializable progress or settings for this tool (≤ 100 KB). Replaces what was saved.
     * Call it as often as you like (every slider step): calls close together are merged and only the
     * newest data is sent. It never throws an uncaught error: await it to know it landed or to catch
     * a failure; the app tells the musician once when this device can't keep it. Data over the limit isn't
     * saved, and only the tool can say so on screen: catch it.
     */
    save(data: unknown): Promise<void> {
      const size = jsonByteLength(data);
      if (size === Infinity)
        return Promise.reject(
          new TypeError("lab.save: data must be JSON-serializable"),
        );
      if (size > LIMITS.stateBytes)
        return saver.refuse(
          new RangeError(
            `lab.save: data is ${size} bytes; the limit is ${LIMITS.stateBytes}`,
          ),
        );
      // A copy as it is now: the tool may change its object before the merged save is sent.
      return saver.save(JSON.parse(JSON.stringify(data)) as unknown);
    },

    /**
     * Offer the musician a file to save: lab.export({ name: "Groove 3", type: "midi", data }). The app
     * asks "Save Groove 3.mid?" first. Types: midi, wav, png, pdf (bytes), musicxml, abc, svg, csv, txt
     * (text). At most 24 MB. Needs "export" in the manifest permissions. Resolves to { saved, name }.
     */
    /** A printable PDF to draw on and save with lab.export({ type: "pdf" }): lab.pdf({ size: "a4" }). */
    pdf: optional.pdf,

    /**
     * The musician's files: lab.files.pick({ accept: ".musicxml,.mxl" }) opens one, from My files (only
     * files `accept` takes) or this device, from a click; null when none was picked. A tool's own
     * <input type="file"> gets the same chooser by itself. lab.files.save is lab.export.
     */
    files: Object.freeze({
      get available() {
        return files.available;
      },
      pick: files.pick,
      save: files.save,
    }) as Files,

    async export(file: ExportRequest): Promise<ExportResult> {
      if (!host.manifest.permissions.includes("export"))
        throw new Error(
          'This tool needs "export" in its manifest permissions to use lab.export.',
        );
      const data =
        (file?.data as unknown) instanceof ArrayBuffer
          ? new Uint8Array(file.data as unknown as ArrayBuffer)
          : file?.data;
      // Checked here too, so a mistake shows up in the tool with the same words the app would use.
      const checked = prepareExport({ ...file, data });
      if (!checked.ok) throw new TypeError(`lab.export: ${checked.error}`);
      // A copy of just these bytes (a view may sit on a much larger buffer).
      const sent = data instanceof Uint8Array ? data.slice() : data;
      return (await host.request("file.export", {
        name: file.name,
        type: file.type,
        data: sent,
      })) as ExportResult;
    },

    /**
     * Things kept between visits, on named shelves: const riffs = lab.memory("riffs"); then
     * riffs.add({ name, data, file }), list(), get(id), update(id, change), put(name, data),
     * remove(id), file(id), clear(), onChange(fn). Signed in, items follow the musician's account;
     * files stay on the device they were added on. lab.memory.usage(). Show a shelf with <lab-shelf>.
     */
    memory: createMemory(host.request),

    /** Load what this tool last saved, or null. */
    async load<T = unknown>(): Promise<T | null> {
      return (await saver.load(() => host.request("storage.load"))) as T | null;
    },

    /**
     * What the tools merged into this one saved before the merge, by their old ids
     * ({ "scale-reader": { … } }); {} for every other tool. The app decides which ids, from its
     * list of retired templates, so a tool can't read another's progress. Read only: save as usual.
     */
    async carried(): Promise<Record<string, unknown>> {
      const found = await host.request("storage.carried");
      return found && typeof found === "object"
        ? (found as Record<string, unknown>)
        : {};
    },

    /**
     * Keyboard keys: "?" lists every key the tool offers. add(keys, label) names a key the tool handles
     * itself (returns a remover); show(), hide() and list() open, close and read that list. See REFERENCE.md.
     */
    keys: Object.freeze({
      add: (keys: string | readonly string[], label: string) =>
        addKey(keys, label),
      show: () => showKeys(),
      hide: () => hideKeys(),
      list: () => listKeys(),
    }),
    /**
     * Headset, Bluetooth remote and lock-screen Play and Stop in a browser (Media Session). Built in:
     * they press the tool's Start/Stop. handle({ play, pause }) gives the tool's own (returns a remover).
     */
    remote: Object.freeze({
      handle: (handlers: RemoteHandlers) =>
        remote ? remote.handle(handlers) : () => {},
      /** Whether headset and lock-screen buttons reach this tool here (a browser, not the phone app). */
      get active() {
        return Boolean(remote?.active);
      },
      /** Whether the SDK counts the tool as playing (what the lock screen shows). */
      get playing() {
        return Boolean(remote?.playing);
      },
    }),

    /**
     * Whether this page can open the built-in template `file` (lab.openTool). False in the workshop, a
     * routine, the community and for tools built with AI: show the button only when true.
     */
    async canOpenTool(file: string): Promise<boolean> {
      return (await host.request("tool.open", { file, check: true })) === true;
    },

    /**
     * After a press: leaves this tool for the built-in template `file`, opened with `settings` (as a
     * shared settings link). Resolves false when the page can't.
     */
    async openTool(
      file: string,
      settings?: Record<string, string | number | boolean>,
    ): Promise<boolean> {
      return (
        (await host.request("tool.open", {
          file,
          ...(settings ? { settings } : {}),
        })) === true
      );
    },
  };
  if (wantsRemote)
    try {
      remote = connectRemote({
        title: host.manifest.title,
        clock,
        sound,
        looper: lab.looper,
        media: lab.media,
        startStop,
      });
    } catch {
      remote = null;
    }
  pageShownFor.set(lab, recovery.pageShown);
  saverFor.set(lab, saver);
  filesFor.set(lab, files);
  return lab;
}

/** The same drone, telling `ended` when it is stopped. */
const untilStopped = (drone: Drone, ended: () => void): Drone => ({
  ...drone,
  setPitch: drone.setPitch.bind(drone),
  setVolume: drone.setVolume.bind(drone),
  stop(fade?: number) {
    ended();
    return drone.stop(fade);
  },
});

/**
 * Tell the remote when the tool plays: a note (playing for a few seconds), a drone (until it stops),
 * or stopAll. Wraps lab.sound's methods, as the activity reporter does.
 */
function watchSounds(sound: Sound, remote: () => Remote | null) {
  const methods = sound as unknown as Record<
    string,
    (...args: unknown[]) => unknown
  >;
  for (const name of SOUNDING) {
    const play = methods[name];
    if (typeof play !== "function") continue;
    methods[name] =
      name === "drone"
        ? (...args: unknown[]) => {
            const drone = play.apply(sound, args) as Drone;
            const ended = remote()?.droneStarted();
            return ended ? untilStopped(drone, ended) : drone;
          }
        : (...args: unknown[]) => {
            remote()?.sounded();
            return play.apply(sound, args);
          };
  }
  const stopAll = methods.stopAll;
  if (typeof stopAll === "function")
    methods.stopAll = (...args: unknown[]) => {
      remote()?.stoppedAll();
      return stopAll.apply(sound, args);
    };
}

export type Lab = ReturnType<typeof createLab>;

/** Each lab's "the page is back" handler (sound-recovery.ts), for installLab's listeners. */
const pageShownFor = new WeakMap<object, () => void>();
/** Each lab's file-input chooser (files.ts), installed with the lab. */
const filesFor = new WeakMap<object, { install(): void }>();
/** Each lab's lab.save queue, sent at once when the page is hidden or closed. */
const saverFor = new WeakMap<object, { flush(): Promise<void> }>();

declare global {
  interface Window {
    lab: Lab;
  }
}

/**
 * Create `window.lab`, the base styles and the lab-* components from the modules already loaded. Call once,
 * before tool code runs. index.ts has it with every module; lean.ts loads what one tool names first.
 */
export function installLabWith(host: LabHost, loaded: LoadedModules): Lab {
  // Before lab.view listens: an Escape that stops the tool doesn't leave full page as well.
  installShortcuts();
  const lab = createLab(host, loaded);
  Object.defineProperty(window, "lab", {
    value: Object.freeze(lab),
    writable: false,
    configurable: false,
  });
  installStyles();
  defineElements(lab, loaded);
  filesFor.get(lab)?.install();

  // Browsers only start audio after a user gesture; resume on each one. On a touch screen a finger
  // going down doesn't count as one (Safari waits for it to lift), so the lift and the click also
  // resume it, and an iPhone whose audio was interrupted (a call, the lock screen, another app) gets
  // it back on the next tap.
  const unlock = () => {
    void lab.sound.unlock().catch(() => undefined);
  };
  for (const type of [
    "pointerdown",
    "pointerup",
    "touchend",
    "click",
    "keydown",
  ]) {
    document.addEventListener(type, unlock, { capture: true });
  }
  // Back from another app: get the sound going again before the next press needs it.
  const pageShown = () => {
    if (document.visibilityState === "visible") pageShownFor.get(lab)?.();
  };
  document.addEventListener("visibilitychange", pageShown);
  window.addEventListener("pageshow", pageShown);
  // Leaving, switching app or locking the phone: send the waiting save now, not after the gap.
  const flushSave = () => {
    void saverFor
      .get(lab)
      ?.flush()
      .catch(() => undefined);
  };
  // On a reload of the whole site the page around the tool is already going at `pagehide`, and what is sent
  // then can be lost; `beforeunload` comes while it still listens (computers; the iPhone never sends it).
  window.addEventListener("beforeunload", flushSave);
  window.addEventListener("pagehide", flushSave);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") flushSave();
  });
  return lab;
}
