import {
  MEDIA_FOCUS,
  MediaControlSchema,
  MediaOfferSchema,
  TRANSCRIBE_LIMITS,
  type InputEvent,
  type MediaControl,
  type MediaFocus,
  type MediaModelChoice,
  type MediaOffer,
  type MediaPartInstrument,
  type MediaPartModels,
  type MediaSettings,
  type MediaState,
  type MediaStems,
  type StemLevels,
  type StemPart,
  type StemSource,
  type MediaTrainer,
  type CarryOn,
  type ChordAnalysis,
  type RequestMethod,
  type Transcription,
} from "@practice-lab/protocol";
import {
  freezeMarkers,
  markerMethods,
  readMarkerList,
  type MarkerInput,
} from "./markers";
import { tell } from "../listeners";

/** Settings for lab.media.set(); markers may leave out their ids. */
export type MediaSetSettings = Omit<MediaSettings, "markers"> & {
  markers?: readonly MarkerInput[];
};

const NO_STEMS: MediaStems = Object.freeze({
  status: "off",
  levels: Object.freeze({ vocals: 1, drums: 1, bass: 1, other: 1 }),
});

/** Seconds asked for at a time from an app that can't hear a whole song in one go. */
const PASSAGE = 30;

const EMPTY: MediaState = {
  loaded: false,
  duration: 0,
  time: 0,
  playing: false,
  rate: 1,
  start: 0,
  end: 0,
  loop: false,
  kind: "none",
  transpose: 0,
  focus: "full",
  gap: 0,
  trainer: null,
  mirror: false,
  passes: 0,
  markers: [],
};

/**
 * lab.media: practice with an audio or video file the musician opens from their own device. The
 * app plays it in its own panel (pitch kept when slowed); the tool never receives the file, only
 * the player's state. Needs "media" in the manifest permissions.
 */
export function createMedia(
  allowed: boolean,
  request: (method: RequestMethod, params?: unknown) => Promise<unknown>,
  onInput: (listener: (event: InputEvent) => void) => void,
  /** The host answers media.analyze (its init said so). */
  canAnalyze = false,
  /** The host knows offer `open` (its init said mediaOpen) and, of those, open "link" (mediaLink). */
  opens: { open: boolean; link: boolean } = { open: false, link: false },
  /** The host's media.transcribe takes `lines` and sends progress (its init said mediaLines). */
  hearsLines = false,
  /** The host's media.transcribe takes `instruments` (its init said mediaParts, or a "media-parts" input does later). */
  hearsParts = false,
  /** The models a musician may choose for a separated song's parts (its init's mediaModels). */
  partModels: readonly MediaPartModels[] = [],
  /** Who writes the notes (its init's mediaNotesBy). */
  notesBy = "MuScriptor (Kyutai, Mirelo)",
  /** The host finishes a song after the musician has left (its init's mediaCarryOn). */
  carriesOn = false,
  /** The host writes a piano playing alone (its init's mediaPiano, or a "media-parts" input's `piano`). */
  hearsPiano = false,
) {
  let state: MediaState = EMPTY;
  /** The progress listener of the analysis running now. */
  let progress: ((fraction: number) => void) | null = null;
  /** And of the transcription. */
  let heard: ((fraction: number) => void) | null = null;
  let peaks: readonly number[] = [];
  /** Each separated part's waveform, kept as the song's is (sent once). */
  let stemPeaks: Readonly<Partial<Record<StemPart, readonly number[]>>> = {};
  const listeners = new Set<(state: MediaState) => void>();
  if (allowed) {
    onInput((event) => {
      if (event.kind === "analysis") {
        progress?.(event.fraction);
        return;
      }
      if (event.kind === "transcribing") {
        heard?.(event.fraction);
        return;
      }
      if (event.kind === "media-parts") {
        hearsParts = true;
        notesBy = event.notesBy ?? notesBy;
        hearsPiano = event.piano ?? hearsPiano;
        tell(listeners, state);
        return;
      }
      if (event.kind !== "media") return;
      if (event.state.peaks) {
        peaks = Object.freeze([...event.state.peaks]);
        // A new song's waveform: the last song's parts are not its.
        stemPeaks = {};
      }
      if (event.state.stemPeaks)
        stemPeaks = Object.freeze(
          Object.fromEntries(
            Object.entries(event.state.stemPeaks).map(([name, list]) => [
              name,
              Object.freeze([...(list ?? [])]),
            ]),
          ),
        );
      // Not separated (another song, or none): no parts' waveforms.
      if (event.state.stems?.status !== "ready") stemPeaks = {};
      const { peaks: _peaks, stemPeaks: _stemPeaks, ...rest } = event.state;
      state = Object.freeze({
        ...rest,
        trainer: rest.trainer ? Object.freeze({ ...rest.trainer }) : null,
        ...(rest.stems
          ? {
              stems: Object.freeze({
                ...rest.stems,
                levels: Object.freeze({ ...rest.stems.levels }),
                ...(rest.stems.parts
                  ? {
                      parts: Object.freeze(
                        rest.stems.parts.map((part) =>
                          Object.freeze({ ...part }),
                        ),
                      ) as MediaStems["parts"],
                    }
                  : {}),
              }),
            }
          : {}),
        ...(rest.recording
          ? { recording: Object.freeze({ ...rest.recording }) }
          : {}),
        markers: freezeMarkers(rest.markers) as MediaState["markers"],
      });
      tell(listeners, state);
    });
  }

  function check() {
    if (!allowed)
      throw new Error(
        'This tool needs "media" in its manifest permissions to use lab.media.',
      );
  }
  async function control(command: MediaControl) {
    check();
    const parsed = MediaControlSchema.safeParse(command);
    if (!parsed.success) {
      throw new RangeError(
        `Times are seconds from 0 to 86400, rates 0.25 to 2, transpose -12 to 12 semitones, focus one of ${MEDIA_FOCUS.join(", ")}, and the gap 0 to 10 seconds.`,
      );
    }
    await request("media.control", parsed.data);
  }
  const markers = markerMethods(
    check,
    (command) => request("media.control", command).then(() => {}),
    () => state,
  );

  return Object.freeze({
    /**
     * Ask the musician to open an audio or video file in the app's player, with optional starting
     * settings. Called from a press in the tool, `open` says what happens at once: "file" opens the
     * file chooser, "record" starts recording the microphone, "saved" lists their saved recordings,
     * "link" (with `link`, where canOpenLink) records a YouTube video's sound. Without `open`, a press
     * opens the file chooser when no file is open (and `record` isn't set).
     */
    async offer(options: MediaOffer = {}): Promise<void> {
      check();
      const parsed = MediaOfferSchema.safeParse(options);
      if (!parsed.success) {
        throw new RangeError(
          'Use seconds from 0 to 86400 (end after start), rates from 0.25 to 2 (trainer to ≥ from, step 0.01–0.5), transpose -12 to 12, a gap of 0–10 s, a prompt of at most 200 characters, open "file", "record", "saved" or "link" and a link of at most 300 characters.',
        );
      }
      await request("media.player", { action: "show", offer: parsed.data });
    },
    /**
     * Whether this app does lab.media.offer's `open` at once ("file", "record", "saved"; "link" only
     * where canOpenLink). False in apps from before it: they ignore `open` and show the player, whose
     * own buttons open a file or record.
     */
    get canOpen(): boolean {
      return allowed && opens.open;
    },
    /**
     * Whether offer({ open: "link", link }) records a video's sound here: a computer's Chrome or Edge,
     * with the feature switched on. Elsewhere offer to record with the microphone instead.
     */
    get canOpenLink(): boolean {
      return allowed && opens.open && opens.link;
    },
    /**
     * Stop the recording running in the player (state.recording not null); it then opens in the player.
     * Resolves false when nothing was recording, the app is from before it, or the app didn't take the stop:
     * `state.recording` is then still there, so go on showing it.
     */
    async stopRecording(): Promise<boolean> {
      check();
      if (!opens.open || !state.recording) return false;
      try {
        await request("media.control", { action: "stop-recording" });
        return true;
      } catch {
        return false;
      }
    },
    /** Remove the player. */
    async hide(): Promise<void> {
      check();
      await request("media.player", { action: "hide" });
    },
    play: () => control({ action: "play" }),
    pause: () => control({ action: "pause" }),
    seek: (time: number) => control({ action: "seek", time }),
    /** Loop (or play) between two times in seconds. */
    setRange: (start: number, end: number) =>
      control({ action: "range", start, end }),
    setLoop: (loop: boolean) => control({ action: "loop", loop }),
    /** Speed, 0.25–2; the pitch stays the same. */
    setRate: (rate: number) => control({ action: "rate", rate }),
    /**
     * Change several settings in one go (one request instead of many): any of start, end, loop,
     * rate, transpose, focus, gap, trainer (null to stop), mirror and markers (replaces them all).
     */
    set: async (settings: MediaSetSettings) => {
      check();
      const { markers: list, ...rest } = settings ?? {};
      await control({
        action: "set",
        settings:
          list === undefined
            ? rest
            : { ...rest, markers: readMarkerList(list) },
      });
    },
    /** Shift the pitch by whole semitones (-12 to 12) without changing the speed. */
    setTranspose: (semitones: number) =>
      control({ action: "transpose", semitones }),
    /** Hear one part of the sound: "full", "low" (bass), "mid" (voices, guitar, keys) or "high". */
    setFocus: (focus: MediaFocus) => control({ action: "focus", focus }),
    /** Seconds to wait before each repeat (0–10). */
    setGap: (gap: number) => control({ action: "gap", gap }),
    /** Speed up by `step` after each finished pass, from `from` to `to`; null turns it off. */
    setTrainer: (trainer: MediaTrainer | null) =>
      control({ action: "trainer", trainer }),
    /** Flip a video left to right, so a teacher facing you plays on the same side as you. */
    setMirror: (mirror: boolean) => control({ action: "mirror", mirror }),
    /**
     * The notes in the open file, heard by the app (Basic Pitch, several notes at once): seconds
     * `from`–`to` of it, or the passage the player loops when neither is given, at most 90 seconds.
     * Times are seconds in the file. The first call loads the model (a few seconds). With `stem`
     * ("vocals", "drums", "bass", "other" or "no-drums") it listens to that part of a separated song
     * (lab.media.stems.status "ready") and rejects when the song isn't separated.
     *
     * With `lines` it hears up to six minutes in one go and also answers `lines: { solo, melody, bass, struck? }`,
     * the same sound decoded one note at a time, for lab.notation.songScore. `struck` is everything heard, but only the
     * notes whose attacks are sure (fewer, and few that were never played); apps from before it leave it out. Apps from before it are asked a
     * passage at a time and answer without `lines`. `onProgress(0–1)` follows the work.
     */
    async transcribe(
      options: {
        from?: number;
        to?: number;
        stem?: StemSource;
        lines?: boolean;
        /** The recording's instruments (MEDIA_PART_INSTRUMENTS), where canHearParts: each one's notes apart. */
        instruments?: readonly MediaPartInstrument[];
        /** With `instruments` and a separated song: the parts not left on Auto, each with a model from partModels. */
        models?: MediaModelChoice;
        onProgress?: (fraction: number) => void;
      } = {},
    ): Promise<Transcription> {
      check();
      const { onProgress, lines, instruments, models, ...range } = options;
      if (instruments && hearsParts) {
        heard = onProgress ?? null;
        const listener = heard;
        try {
          return (await request("media.transcribe", {
            ...range,
            instruments: [...instruments],
            ...(models && partModels.length ? { models } : {}),
          })) as Transcription;
        } finally {
          if (heard === listener) heard = null;
        }
      }
      const listener = onProgress ?? null;
      if (!lines || hearsLines) {
        heard = listener;
        try {
          return (await request("media.transcribe", {
            ...range,
            ...(lines ? { lines } : {}),
          })) as Transcription;
        } finally {
          if (heard === listener) heard = null;
        }
      }
      // An app from before `lines`: the song a passage at a time.
      const whole = range.from === undefined && range.to === undefined;
      const from = whole ? state.start : (range.from ?? 0);
      const end = whole ? state.end : (range.to ?? state.duration);
      const to = Math.min(end, from + TRANSCRIBE_LIMITS.songSeconds);
      const all: Transcription = { notes: [], seconds: 0, truncated: false };
      for (let at = from; at < to; at += PASSAGE) {
        const part = (await request("media.transcribe", {
          ...range,
          from: at,
          to: Math.min(to, at + PASSAGE),
        })) as Transcription;
        all.notes.push(...part.notes);
        all.seconds += part.seconds;
        all.truncated ||= part.truncated;
        listener?.(Math.min(1, (at + PASSAGE - from) / (to - from)));
      }
      return all;
    },
    /**
     * Whether this app can analyse the open file for a chord chart (lab.media.analyze). False in apps
     * from before it (the first iPhone app): use transcribe and chordTimeline on its notes there.
     */
    get canAnalyze(): boolean {
      return allowed && canAnalyze;
    },
    /**
     * Whether transcribe takes `instruments` here: name the instruments in the recording and each one's notes
     * come back apart (`parts`), with the drums' hits (`drums`) and the beats and bar lines (`grid`). Yes where
     * the app's MuScriptor service is offered (free up to a monthly budget, from 20 December 2026) or a
     * development build runs MuScriptor on the developer's own computer (services/transcription/README.md);
     * elsewhere it is false and `instruments` is left out. A song refused there (the budget spent) fails with
     * a sentence to show, and the tool writes it the usual way. It can turn true a moment after the tool starts
     * (a slow connection): onChange's listeners are then called.
     */
    get canHearParts(): boolean {
      return allowed && hearsParts;
    },
    /**
     * The models offered for each part of a separated song, [{ part, options: [{ id, name, about }] }], the one Auto
     * uses first; empty where the app offers no choice. For transcribe's `models`.
     */
    get partModels(): readonly MediaPartModels[] {
      return allowed && hearsParts ? partModels : [];
    },
    /**
     * Whether transcribe with `instruments: ["acoustic_piano"]` and nothing else writes a piano playing alone better than
     * the device does. It sends the recording, so only after a press that says so. As canHearParts, it can turn true later.
     */
    get canHearPiano(): boolean {
      return allowed && hearsParts && hearsPiano;
    },
    /** Who writes each instrument's notes, to show as their credit; empty where canHearParts is false. */
    get notesBy(): string {
      return allowed && hearsParts ? notesBy : "";
    },
    /**
     * Whether this app goes on with a song when the musician goes to another page (carryOn), and tells them there.
     * Only Song Studio on its own page; never for a recording made from a link, which isn't kept.
     */
    get canCarryOn(): boolean {
      return allowed && carriesOn;
    },
    /**
     * What the app is to finish with the open song if the musician leaves before it is done; null once it is.
     * Never rejects: without it the work just stops with the page, as before.
     */
    async carryOn(plan: CarryOn | null): Promise<void> {
      if (!allowed || !carriesOn) return;
      await request("media.carry-on", plan).catch(() => {});
    },
    /**
     * What a chord chart needs from the open file, heard by the app: `{ beats, tempo, tuning, chroma,
     * bass, middle, energy, … }`, a beat at a time, for the passage the player loops (or the whole file) or
     * seconds `from`–`to`, up to 6 minutes. Feed it to lab.theory.chordTimeline or chordChart.
     * `onProgress(0–1)` follows the work; lab.media.cancelAnalysis() stops it (the promise rejects).
     * Rejects with a sentence to show: too short, too quiet, an unreadable file, out of memory, too long.
     */
    async analyze(
      options: {
        from?: number;
        to?: number;
        /** One part of a separated song; "drums" also answers `drums`: [{ drum, time, strength }]. */
        stem?: StemSource;
        onProgress?: (fraction: number) => void;
      } = {},
    ): Promise<ChordAnalysis> {
      check();
      if (!canAnalyze)
        throw new Error(
          "This version of the app can't find chords this way. Update the app, or use lab.media.transcribe.",
        );
      const { onProgress, ...range } = options;
      const listener = onProgress ?? null;
      progress = listener;
      try {
        return (await request("media.analyze", range)) as ChordAnalysis;
      } finally {
        if (progress === listener) progress = null;
      }
    },
    /** Stop lab.media.analyze's work, and a transcribe with `lines`; their promises reject. */
    async cancelAnalysis(): Promise<void> {
      check();
      if (!canAnalyze) return;
      await request("media.analyze", { cancel: true });
    },
    /**
     * The open song's stems: `{ status, message?, levels, parts? }`. `status` is "off" (this app or song
     * can't be separated; older apps always), "ready-to-ask", "asking", "working" or "ready". Offer them
     * with lab.media.offer({ stems: true }). With "ready", `parts` lists the parts this song has, each
     * `{ name, level? }`: "vocals", "drums", "bass", "other", and for a song separated since 20 December
     * 2026 also "guitar", "piano" and "rest" (the pieces of "other"). `level` is how loud the part is
     * against the whole recording once the app has worked it out (under about 0.03: nothing in it). Apps
     * from before it leave `parts` out: they have the four, without stemPeaks or saveStem.
     */
    get stems(): MediaStems {
      return state.stems ?? NO_STEMS;
    },
    /**
     * Separate the song into vocals, drums, bass and other. Call it from the musician's press (a
     * "Separate the instruments" button). In the app's own templates the song then goes to the app's
     * service at once; in other tools, without a press, or when the song can't go yet (no free
     * separations left today), the player opens its Instruments, whose button sends it.
     * Show lab.media.stems.message beside the button: before a song is sent it says how many free
     * separations are left today, or why not. Watch lab.media.stems.status. Resolves false where separating isn't possible.
     */
    async separate(): Promise<boolean> {
      check();
      const status = state.stems?.status ?? "off";
      if (status === "off") return false;
      // "asking" too: the player asks because a press didn't count, and the next one may.
      if (status !== "ready-to-ask" && status !== "asking") return true;
      try {
        await request("media.control", { action: "separate" });
        return true;
      } catch {
        return false;
      }
    },
    /**
     * How loud each stem plays, 0–1: `setStems({ vocals: 0 })` silences the voice. "guitar", "piano" and
     * "rest" are pieces of "other" (each plays at other × its own level): `{ guitar: 0 }` is the song
     * without its guitar, and `{ vocals: 0, drums: 0, bass: 0, other: 1, guitar: 1, piano: 0, rest: 0 }`
     * the guitar alone. One part alone at full plays that part's own file, at once.
     */
    setStems: (levels: StemLevels) =>
      control({ action: "set", settings: { stems: levels } }),
    /**
     * One separated part's waveform, as lab.media.peaks is the whole song's (loudest level 0–1 per slice);
     * empty until the app has drawn it, and in apps from before it.
     */
    stemPeaks(stem: StemPart): readonly number[] {
      return stemPeaks[stem] ?? [];
    },
    /**
     * Save one separated part to the musician's device, as the app keeps it (an .m4a named "<song> -
     * Guitar"). Call it from the musician's press (a Save button); needs "export" in the manifest
     * permissions. Resolves false when it can't: no press, not separated, no such part, or an app from
     * before it (lab.media.stems.parts missing).
     */
    async saveStem(stem: StemPart): Promise<boolean> {
      check();
      if (!state.stems?.parts?.some((part) => part.name === stem)) return false;
      try {
        return (
          (await request("media.control", { action: "save-stem", stem })) ===
          true
        );
      } catch {
        return false;
      }
    },
    /**
     * Open the app's list of the separated songs this device keeps, to delete some: from the musician's press, beside
     * what `lab.media.stems.stored` says (`{ songs, bytes }`, there only once they take a lot of room).
     */
    async showStoredSongs(): Promise<void> {
      check();
      if (state.stems?.stored)
        await request("media.control", { action: "stored-songs" });
    },
    /** The player's latest state. */
    get state(): MediaState {
      return state;
    },
    /** Markers on the open recording ({ id, time, name }), in time order. Saved with the recording, not the tool. */
    get markers(): MediaState["markers"] {
      return state.markers;
    },
    ...markers,
    /** Loudest level (0–1) per slice of the whole file, for drawing a waveform; empty until loaded. */
    get peaks(): readonly number[] {
      return peaks;
    },
    /** Hear every change: a file opened, play or pause, the position (about ten times a second), settings, passes. */
    onChange(listener: (state: MediaState) => void): () => void {
      check();
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  });
}
