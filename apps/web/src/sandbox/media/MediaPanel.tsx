import { RetryNotice } from "../../app/interaction/undo-and-retry/RetryNotice";
import {
  AUDIO_PEAKS,
  MEDIA_ACCEPT,
  MEDIA_TRANSPOSE,
  FULL_LEVELS,
  STEMS,
  STEMS_MAX_SECONDS,
  STEM_PARTS,
  applyMarkerControl,
  markerLoop,
  newMarkerId,
  tidyMarkers,
  type Marker,
  type MediaControl,
  type MediaFocus,
  type MediaOffer,
  type MediaState,
  type MediaStems,
  type MediaTrainer,
  type Stem,
  type StemPart,
} from "@practice-lab/protocol";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type DragEvent,
} from "react";
import { Link, useNavigate } from "react-router";
import {
  clampLoop,
  formatTime,
  waveformPeaks,
} from "../../services/recordings/takes";
import {
  decodeAudio,
  roomToDecode,
} from "../../services/recordings/decode-audio";
import { classes } from "../../app/interaction/classes";
import { createMediaGraph, type MediaGraph } from "./mediaGraph";
import { CHOOSER_SHOWN_MS } from "./choose-now";
import { createEndWatch, createPassGap } from "./pass-gap";
import {
  RECORD_MAX_SECONDS,
  recordError,
  recordingStarter,
  type Recording,
} from "./recording/media-recorder";
import { MarkerList, MarkerTicks } from "./markers/MarkerList";
import { LinkCapture } from "./recording/LinkCapture";
import { RecordingNow } from "./recording/RecordingNow";
import { SavedRecordingsDialog } from "../recording/SavedRecordingsDialog";
import { FromMyFiles } from "../../files/opening/pick";
import type { SavedSources } from "../../services/recordings/saved-recordings";
import {
  loadMarkers,
  mediaMarkerKey,
  restoreMarker,
  sameMarkers,
  updateMarkers,
} from "./markers/markerStore";
import { showUndo } from "../../app/interaction/undo-and-retry/undo";
import { aLotStored, aLotWords, holdSong } from "./stems/stored-songs";
import { msg, t, tn } from "../../i18n";
import {
  fadeVolume,
  hasFineStems,
  loadStems,
  meanPower,
  mixStems,
  playableStem,
  separateAndKeep,
  separationOf,
  stemAlone,
  stemFile,
  stemParts,
  stemPictures,
  stemsAtFull,
  type StemSet,
  type StemsQuote,
} from "./stems/stems";
import styles from "../ToolFrame.module.css";

const c = classes(styles);

const RATES = [0.5, 0.6, 0.7, 0.75, 0.8, 0.85, 0.9, 1, 1.1, 1.25];
const FOCUS_NAMES: Record<MediaFocus, string> = {
  full: msg("Full mix"),
  low: msg("band\u0004Bass"),
  mid: msg("Middle"),
  high: msg("band\u0004Treble"),
};
const STEM_NAMES: Record<Stem, string> = {
  vocals: msg("Vocals"),
  drums: msg("Drums"),
  bass: msg("instrument\u0004Bass"),
  other: msg("Other instruments"),
};

const VIDEO_EXTENSIONS = /\.(mp4|m4v|mov|webm|ogv)$/i;
/** Files bigger than this, or too long (roomToDecode), play but aren't decoded for a waveform: too much memory. */
const PEAKS_MAX_BYTES = 150 * 1024 * 1024;

const clampRate = (rate: number) =>
  Math.min(2, Math.max(0.25, Math.round(rate * 100) / 100));

/**
 * The app's media player for lab.media and lab.audio, drawn outside the sandbox. The musician opens
 * an audio or video file from their device; it plays here (pitch kept when slowed) and never
 * reaches the tool or any server. The tool controls it through `commands` and hears its state
 * through `onState`.
 */
export function MediaPanel({
  offer,
  mode,
  commands,
  onState,
  onFile,
  onOwnPause,
  onLeftRecording,
  onClose,
  separator,
  stemsQuote,
  onSignIn,
  onStems,
  onSaveStem,
  ask,
  linkAvailable = false,
  theme = "light",
  savedSources,
  playNow,
  chooseFileNow,
}: {
  offer: MediaOffer;
  /** "audio" for older lab.audio tools: audio files only. */
  mode: "audio" | "media";
  /** Commands from the tool, newest last; each is applied once. */
  commands: { id: number; command: MediaControl; pressed?: boolean }[];
  /**
   * The tool's Play, started straight from its message instead of on the next render: Safari counts the
   * musician's press for about a second and only in that task, so a Play that waits can be refused. Given
   * the command's id, it answers whether it played (false when earlier commands still wait: order first).
   */
  playNow?: { current: ((id: number, before: number) => boolean) | null };
  onState: (state: MediaState) => void;
  /** The file the musician opened (kept in the app, for hearing its notes). */
  onFile?: (file: File) => void;
  /**
   * Called just before the panel pauses for a reason of its own: the musician's Pause, a command, a
   * passage's end. A pause without it may be the phone's (headphones going away; ToolFrame, M7).
   */
  onOwnPause?: () => void;
  /** The panel closed while "Record yourself" ran: what it has, and its seconds. It is the musician's playing. */
  onLeftRecording?: (file: File, seconds: number) => void;
  onClose: () => void;
  /**
   * Separates a song into stems at the app's service (stems.ts); absent where that isn't set up.
   * Used only when the tool's offer asks for stems, and only on the musician's press: the player's
   * button, or a press in a built-in template (one press does it).
   */
  separator?: (file: Blob) => Promise<StemSet>;
  /** Whether the next song can be separated (free songs left today), shown before the press. */
  stemsQuote?: () => Promise<StemsQuote | null>;
  /** The app's sign-in, offered when today's free songs without an account are used up. */
  onSignIn?: () => Promise<void>;
  /** The open song's stems, or null when it has none (for lab.media.analyze and transcribe). */
  onStems?: (set: StemSet | null) => void;
  /**
   * Save one separated part as a file (the tool's "save-stem", only ever from a press in the tool).
   * `onePress`: the press was in one of the app's own templates, so it saves at once.
   */
  onSaveStem?: (name: string, blob: Blob, onePress: boolean) => void;
  /**
   * The tool's latest offer, numbered: `pressed` when it came from a press in the tool, so the panel may
   * do the offer's `open` at once (recording, saved recordings, a link). `file`: the one the musician
   * chose for it, before there was a panel (ToolFrame, chooseNow).
   */
  ask?: { id: number; pressed: boolean; file?: File };
  /**
   * The file chooser for a press in the tool, opened straight from its message as `playNow` is: Safari
   * refuses one a task later. Given the offer and what to accept, it answers whether that offer was for a
   * file (and the chooser asked for).
   */
  chooseFileNow?: {
    current: ((asked: MediaOffer, accept: string) => boolean) | null;
  };
  /** open "link" works here (a computer's Chrome or Edge, the feature on). */
  linkAvailable?: boolean;
  theme?: "light" | "dark";
  /** Where saved recordings are listed from (tests); the device's by default. */
  savedSources?: () => Promise<SavedSources>;
}) {
  const navigate = useNavigate();
  const media = useRef<HTMLVideoElement>(null);
  const ownPause = useRef(onOwnPause);
  ownPause.current = onOwnPause;
  const leftRecording = useRef(onLeftRecording);
  leftRecording.current = onLeftRecording;
  const graph = useRef<MediaGraph | null>(null);
  const [file, setFile] = useState<{
    url: string;
    name: string;
    size: number;
    kind: "audio" | "video";
    /** Recorded here (Record yourself), not opened from the device. */
    recorded?: boolean;
    /** Where it came from (MediaState.source); a "link" recording is never saved or separated. */
    source: "file" | "recorded" | "saved" | "link";
  } | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  /** Your saved recordings (open "saved", or the panel's button). */
  const [savedOpen, setSavedOpen] = useState(false);
  /** Recording a video link's sound (open "link"): the link, and a counter the tool's Stop bumps. */
  const [linkMode, setLinkMode] = useState<string | null>(null);
  const [linkSeconds, setLinkSeconds] = useState<number | null>(null);
  const [linkStop, setLinkStop] = useState(0);
  /** Asked for a video link where its sound can't be recorded: say so, offer the microphone. */
  const [noLink, setNoLink] = useState(false);
  /** Record yourself (offer `record`): the recording running now and when it started. */
  const recorder = useRef<Recording | null>(null);
  const [recordingSince, setRecordingSince] = useState<number | null>(null);
  const recordedFrom = useRef(0);
  const [recordedSeconds, setRecordedSeconds] = useState(0);
  const [peaks, setPeaks] = useState<number[]>([]);
  const [duration, setDuration] = useState(0);
  const [time, setTime] = useState(0);
  const [range, setRange] = useState<{ start: number; end: number } | null>(
    null,
  );
  const [loop, setLoop] = useState(offer.loop ?? true);
  const [rate, setRate] = useState(offer.trainer?.from ?? offer.rate ?? 1);
  const [transpose, setTranspose] = useState(offer.transpose ?? 0);
  const [focus, setFocus] = useState<MediaFocus>(offer.focus ?? "full");
  /** The browser refused a Play that didn't come from a press on this page. */
  const [blocked, setBlocked] = useState(false);
  const [gap, setGap] = useState(offer.gap ?? 0);
  const [trainer, setTrainer] = useState<MediaTrainer | null>(
    offer.trainer ?? null,
  );
  const [mirror, setMirror] = useState(offer.mirror ?? false);
  const [playing, setPlaying] = useState(false);
  const [passes, setPasses] = useState(0);
  const [error, setError] = useState("");
  /** Takes one message away once the same thing is tried again; another problem's stays. */
  const clearError = (message: string) =>
    setError((shown) => (shown === message ? "" : shown));
  const [hint, setHint] = useState("");
  const [dragging, setDragging] = useState(false);
  /** Markers on this file, saved on the device under `markerKey` once its length is known. */
  const [markers, setMarkers] = useState<readonly Marker[]>([]);
  const markerKey = useRef<string | null>(null);
  /** Stems: the open file itself, its separated parts, how loud each plays, and the mix playing now. */
  const opened = useRef<Blob | null>(null);
  const offersStems = Boolean(offer.stems && mode === "media");
  const [stems, setStems] = useState<StemSet | null>(null);
  const [stemStatus, setStemStatus] = useState<MediaStems["status"]>("off");
  const [stemMessage, setStemMessage] = useState("");
  /** The separated songs on this device, once they take a lot of room (stored-songs.ts). */
  const [stored, setStored] = useState<MediaStems["stored"] | null>(null);
  const [quote, setQuote] = useState<StemsQuote | null>(null);
  // What the musician reads before pressing (and the tool as lab.media.stems.message): what went
  // wrong, else what the next song costs, else nothing.
  const stemNote =
    stemMessage ||
    (stemStatus === "ready-to-ask" || stemStatus === "asking"
      ? quoteNote(quote, stemStatus === "asking")
      : "");
  const [levels, setLevels] = useState<MediaStems["levels"]>(FULL_LEVELS);
  /** Each part's waveform and how loud it is against the whole, once worked out (stemPictures). */
  const [pictures, setPictures] = useState<{
    peaks: Partial<Record<StemPart, number[]>>;
    levels: Partial<Record<StemPart, number>>;
  } | null>(null);
  /** The open recording's mean power, from decoding it for its waveform: what a part's level is against. */
  const wholePower = useRef<number | null>(null);
  const sentPictures = useRef<object | null>(null);
  const [mixUrl, setMixUrl] = useState<string | null>(null);
  const swapping = useRef<{ time: number; volume: number } | null>(null);
  /** Whether the song should be playing, so a change of mix doesn't start it again after a Pause. */
  const wanted = useRef(false);
  /** The player's volume before a change of mix dipped it, until it is back. */
  const mixVolume = useRef<number | null>(null);
  const stemsChanged = useRef(onStems);
  stemsChanged.current = onStems;
  const applied = useRef(0);
  /** The waveform the tool has: an empty one, as a song opens, takes the last song's away. */
  const sentPeaks = useRef<readonly number[] | null>(null);
  /** The file whose waveform has been asked for. */
  const waved = useRef<Blob | null>(null);
  /** Where a press moved the song to, until it is played from somewhere else: past a passage's end is no pass. */
  const soughtTo = useRef<number | null>(null);
  const passGap = useRef(createPassGap());
  const latest = useRef({
    file,
    range,
    loop,
    rate,
    transpose,
    focus,
    gap,
    trainer,
    mirror,
    duration,
    peaks,
    passes,
    markers,
    stemStatus,
    stemMessage: stemNote,
    quote,
    levels,
    recordingSince,
    linkSeconds,
    stems,
    pictures,
    stored,
  });
  latest.current = {
    file,
    range,
    loop,
    rate,
    transpose,
    focus,
    gap,
    trainer,
    mirror,
    duration,
    peaks,
    passes,
    markers,
    stemStatus,
    stemMessage: stemNote,
    quote,
    levels,
    recordingSince,
    linkSeconds,
    stems,
    pictures,
    stored,
  };
  const kind = mode === "audio" ? "audio" : (offer.kind ?? "any");

  const state = (): MediaState => {
    const l = latest.current;
    const el = media.current;
    const d = Math.min(86_400, l.duration);
    const base: MediaState = {
      loaded: Boolean(l.file && l.duration),
      ...(l.file ? { name: l.file.name } : {}),
      duration: d,
      time: Math.min(86_400, el?.currentTime ?? 0),
      playing: Boolean(el && !el.paused),
      rate: l.rate,
      start: l.range?.start ?? 0,
      end: l.range?.end ?? d,
      loop: l.loop,
      kind: l.file?.kind ?? "none",
      transpose: l.transpose,
      focus: l.focus,
      gap: l.gap,
      trainer: l.trainer,
      mirror: l.mirror,
      passes: l.passes,
      markers: [...l.markers],
      ...(l.file?.recorded ? { recorded: true } : {}),
      ...(l.file ? { source: l.file.source } : {}),
      recording:
        l.recordingSince !== null
          ? {
              seconds: Math.min(86_400, (Date.now() - l.recordingSince) / 1000),
              source: "microphone",
            }
          : l.linkSeconds !== null
            ? { seconds: Math.min(86_400, l.linkSeconds), source: "video" }
            : null,
      ...(mode === "media"
        ? {
            stems: {
              status: l.stemStatus,
              ...(l.stemMessage ? { message: l.stemMessage } : {}),
              ...(l.stored ? { stored: l.stored } : {}),
              levels: l.levels,
              // The parts this song has, each with its level once known (and with them: save-stem
              // and stemPeaks are answered here).
              ...(l.stemStatus === "ready" && l.stems
                ? {
                    parts: stemParts(l.stems).map((name) => ({
                      name,
                      ...(l.pictures?.levels[name] !== undefined
                        ? { level: l.pictures.levels[name] }
                        : {}),
                    })),
                  }
                : {}),
            },
          }
        : {}),
    };
    const newPeaks = l.file !== null && sentPeaks.current !== l.peaks;
    if (newPeaks) {
      sentPeaks.current = l.peaks;
      // With a song's waveform the tool lets go of its parts': they go again.
      sentPictures.current = null;
    }
    // Each part's waveform goes once, as the song's does: the tool keeps it.
    const pictured =
      mode === "media" &&
      l.pictures &&
      sentPictures.current !== l.pictures &&
      Object.keys(l.pictures.peaks).length
        ? l.pictures
        : null;
    if (pictured) sentPictures.current = pictured;
    const extra = {
      ...(pictured ? { stemPeaks: pictured.peaks } : {}),
      ...(newPeaks ? { peaks: l.peaks } : {}),
    };
    return { ...base, ...extra };
  };
  const report = () => onState(state());

  const url = file?.url;
  useEffect(
    () => () => {
      if (url) URL.revokeObjectURL(url);
      graph.current?.close();
      graph.current = null;
    },
    [url],
  );
  useEffect(() => {
    const gap = passGap.current;
    return () => gap.cancel();
  }, []);
  // A recording still running when the panel closes ends there and is handed over, and the microphone let go.
  // One still waiting for the permission prompt is thrown away when the answer comes (record).
  const starter = useRef(recordingStarter());
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      void stopRecording();
    };
    // stopRecording reads refs only. -- why: once, as the panel closes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    if (recordingSince === null) return;
    const timer = setInterval(() => {
      const seconds = (Date.now() - recordingSince) / 1000;
      setRecordedSeconds(seconds);
      if (seconds >= RECORD_MAX_SECONDS) void stopRecording();
    }, 250);
    return () => clearInterval(timer);
    // stopRecording reads refs only. -- why: the timer restarts only with a new recording
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [recordingSince]);

  async function record() {
    // A second press while the browser asks for the microphone must not start a second recording.
    if (recorder.current) return;
    // The song would be in the recording, or a pass waiting out its gap would start in the middle of it.
    passGap.current.cancel();
    pauseSong();
    setError("");
    setHint("");
    setNoLink(false);
    setLinkMode(null);
    try {
      const started = await starter.current.begin();
      if (!started) return;
      if (!mounted.current) {
        started.cancel();
        return;
      }
      recorder.current = started;
      started.onEnded = () => {
        if (recorder.current === started) void stopRecording();
      };
      setRecordedSeconds(0);
      recordedFrom.current = Date.now();
      setRecordingSince(recordedFrom.current);
    } catch (error) {
      recorder.current = null;
      setError(recordError(error));
    }
  }

  const recorderLevel = useCallback(() => recorder.current?.level() ?? 0, []);

  async function stopRecording() {
    const running = recorder.current;
    if (!running) return;
    recorder.current = null;
    const seconds = (Date.now() - recordedFrom.current) / 1000;
    setRecordingSince(null);
    const recorded = await running.stop();
    // Left meanwhile: there is no player to open it in.
    if (!mounted.current) {
      if (recorded.size) leftRecording.current?.(recorded, seconds);
      return;
    }
    if (!recorded.size) {
      setError(t("Nothing was recorded. Check the microphone and try again."));
      return;
    }
    // Kept as one left running is: opened here only, it would be gone with the page or the next recording.
    leftRecording.current?.(recorded, seconds);
    await open(recorded, "recorded");
  }

  async function open(
    chosen: File | undefined,
    source: "file" | "recorded" | "saved" | "link" = "file",
  ) {
    if (!chosen) return;
    const recorded = source === "recorded";
    setNoLink(false);
    if (source !== "link") setLinkMode(null);
    setError("");
    setBlocked(false);
    setHint("");
    const isVideo =
      chosen.type.startsWith("video/") ||
      (!chosen.type && VIDEO_EXTENSIONS.test(chosen.name));
    if (mode === "audio" && isVideo) {
      setError(t("This tool plays audio files. Try an MP3, M4A, WAV or OGG."));
      return;
    }
    // The last song's gap: it would start this one by itself. Its player goes while it plays, so its own
    // pause is never heard, and the button would still say Pause.
    passGap.current.cancel();
    pauseSong();
    onFile?.(chosen);
    opened.current = chosen;
    setStems(null);
    stemsChanged.current?.(null);
    setStemStatus("off");
    setStemMessage("");
    setQuote(null);
    setLevels(FULL_LEVELS);
    setPictures(null);
    wholePower.current = null;
    sentPictures.current = null;
    setMixUrl(null);
    swapping.current = null;
    // A new song plays at the volume a change of mix had dipped.
    if (mixVolume.current !== null && media.current) {
      void fadeVolume(media.current, mixVolume.current, 0);
      mixVolume.current = null;
    }
    setFile({
      url: URL.createObjectURL(chosen),
      name: chosen.name.slice(0, 200),
      size: chosen.size,
      kind: isVideo ? "video" : "audio",
      ...(recorded ? { recorded: true } : {}),
      source,
    });
    markerKey.current = null;
    setMarkers([]);
    setDuration(0);
    setPeaks([]);
    setPasses(0);
    setRange(null);
    soughtTo.current = null;
    // The same file opened again needs its waveform again.
    waved.current = null;
  }

  /** The open song's waveform, once its length is known. Too big or too long to decode, it plays without one. */
  async function drawWave(seconds: number) {
    const chosen = opened.current;
    if (!chosen || !seconds || waved.current === chosen) return;
    waved.current = chosen;
    if (chosen.size > PEAKS_MAX_BYTES || !roomToDecode(seconds)) return;
    try {
      // Its context is closed even when the sound can't be decoded.
      const buffer = await decodeAudio(chosen.arrayBuffer());
      // Another file was opened meanwhile: this waveform isn't its.
      if (opened.current !== chosen) return;
      const channels = Array.from({ length: buffer.numberOfChannels }, (_, i) =>
        buffer.getChannelData(i),
      );
      wholePower.current = meanPower(channels);
      setPeaks(waveformPeaks(channels, AUDIO_PEAKS).map((p) => Math.min(1, p)));
    } catch {
      // Some videos' sound can't be decoded here; they still play, just without a waveform.
    }
  }

  function loaded() {
    const el = media.current;
    if (!el) return;
    // A new mix of the same song: carry on from where it was.
    const swap = swapping.current;
    if (swap) {
      swapping.current = null;
      el.currentTime = Math.min(swap.time, el.duration || swap.time);
      // It went quiet for the change (see the mix below): it comes back in as it starts again.
      if (wanted.current)
        void el
          .play()
          .then(() => fadeVolume(el, swap.volume, 40))
          .catch(() => {
            el.volume = swap.volume;
            return true;
          })
          // Back at its volume, unless another change has started to dip it again.
          .then((back) => {
            if (back) mixVolume.current = null;
          });
      else {
        el.volume = swap.volume;
        mixVolume.current = null;
      }
      return;
    }
    // A recording made in the browser (MediaRecorder's WebM) has no length written in it: Chrome says
    // Infinity until it has looked at the end. Seek far past it once, then start again.
    if (el.duration === Infinity && !el.dataset.measuring) {
      el.dataset.measuring = "1";
      const measured = () => {
        if (!Number.isFinite(el.duration)) return;
        el.removeEventListener("durationchange", measured);
        el.currentTime = 0;
        loaded();
      };
      el.addEventListener("durationchange", measured);
      el.currentTime = 1e101;
      return;
    }
    const d = Number.isFinite(el.duration) ? el.duration : 0;
    setDuration(d);
    void drawWave(d);
    const was = latest.current.file;
    // A video file with no picture is a recording.
    const f: typeof was =
      was?.kind === "video" && el.videoWidth === 0
        ? { ...was, kind: "audio" }
        : was;
    if (f !== was) setFile(f);
    void findStems(d, f);
    if (f && d) {
      markerKey.current = mediaMarkerKey(f, d);
      setMarkers(tidyMarkers(loadMarkers(markerKey.current), d));
    }
    if (offer.start !== undefined || offer.end !== undefined)
      setRange(clampLoop(offer.start ?? 0, offer.end ?? d, d));
  }

  /** Once the song's length is known: its stems from an earlier visit, or whether it can be separated. */
  async function findStems(d: number, f = latest.current.file) {
    const blob = opened.current;
    // A video link's sound is held in memory only: never kept, never sent to be separated.
    if (!offersStems || !f || !blob || !d || f.source === "link") return;
    const key = mediaMarkerKey(f, d);
    // Closed and opened again while it was being separated: wait for those stems, never send it twice.
    const running = separationOf(key);
    if (running) return takeStems(running, blob);
    // Stems kept from an earlier visit work without the service (signed out or offline too).
    const kept = await loadStems(key);
    if (opened.current !== blob) return;
    if (kept) {
      setStems(kept);
      stemsChanged.current?.(kept);
      setStemStatus("ready");
      return;
    }
    if (!separator) return;
    if (f.kind === "video") {
      setStemMessage(
        t("Videos can't be separated yet: open the song as audio."),
      );
      return;
    }
    if (d > STEMS_MAX_SECONDS) {
      setStemMessage(t("Songs up to six and a half minutes can be separated."));
      return;
    }
    // With the offer, not after it: the page doesn't move when it is said.
    const room = await aLotStored();
    if (opened.current !== blob) return;
    setStored(room);
    setStemStatus("ready-to-ask");
    void refreshQuote();
  }

  // Its parts are read from their files as it plays: deleted in Settings meanwhile, they go once it is closed.
  useEffect(() => {
    const f = latest.current.file;
    if (stems && f) return holdSong(mediaMarkerKey(f, latest.current.duration));
  }, [stems]);

  // The app learns whether it can separate songs when a tool first offers it, which can be after this
  // song opened (a quick open, a slow connection): the song is looked at again then. It used to stay
  // without the offer until it was opened a second time.
  const canSeparateSongs = Boolean(separator);
  useEffect(() => {
    const l = latest.current;
    if (
      canSeparateSongs &&
      l.duration &&
      l.stemStatus === "off" &&
      !l.stemMessage
    )
      void findStems(l.duration);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- findStems reads the open song from refs
  }, [canSeparateSongs]);

  /** Asks the Worker what the next song costs; the note and the button follow it. */
  async function refreshQuote() {
    if (!stemsQuote) return;
    const blob = opened.current;
    const next = await stemsQuote().catch(() => null);
    if (opened.current === blob) setQuote(next);
  }

  async function separateNow() {
    const f = latest.current.file;
    const blob = opened.current;
    if (!separator || !f || !blob) return;
    // Kept even when another song was opened meanwhile: it used one of the day's free songs.
    await takeStems(
      separateAndKeep(
        () => separator(blob),
        mediaMarkerKey(f, latest.current.duration),
      ),
      blob,
    );
  }

  /** Shows a song's separation as working, then its stems or what went wrong, while it is still open. */
  async function takeStems(coming: Promise<StemSet>, blob: Blob) {
    setStemStatus("working");
    setStemMessage("");
    try {
      const set = await coming;
      if (opened.current !== blob) return;
      setStems(set);
      stemsChanged.current?.(set);
      setStemStatus("ready");
    } catch (error) {
      if (opened.current !== blob) return;
      setStemStatus("ready-to-ask");
      setStemMessage(
        error instanceof Error && error.message
          ? error.message
          : t("The song couldn't be separated."),
      );
      void refreshQuote();
    }
  }

  // Back from signing in in another tab: the count and the button follow.
  useEffect(() => {
    if (stemStatus !== "ready-to-ask" && stemStatus !== "asking") return;
    const again = () => void refreshQuote();
    window.addEventListener("focus", again);
    return () => window.removeEventListener("focus", again);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- refreshQuote reads the open song from a ref
  }, [stemStatus]);

  // Each part's waveform and level, worked out once for the song's stems (off the page's way: one
  // part decoded at a time, after the sound has started).
  useEffect(() => {
    if (!stems) return;
    let stale = false;
    const timer = setTimeout(() => {
      void stemPictures(stems, () => wholePower.current)
        .then((made) => {
          if (!stale) setPictures(made);
        })
        .catch(() => {});
    }, 0);
    return () => {
      stale = true;
      clearTimeout(timer);
    };
  }, [stems]);

  // The stems at their levels become the sound the player plays; all at full is the file itself.
  useEffect(() => {
    if (!stems) return;
    const fine = hasFineStems(stems);
    const full = stemsAtFull(levels, fine);
    let stale = false;
    // A new mix while the song plays: the sound dips out over 30 ms, the new mix takes over at the same
    // place and comes back in, so a Solo or Mute mid-song neither starts the song again nor clicks.
    const swap = (next: string | null) => {
      const el = media.current;
      if (!el || el.readyState === 0) {
        setMixUrl(next);
        return;
      }
      const playing = !el.paused;
      wanted.current = playing;
      const volume = (mixVolume.current ??= el.volume);
      const change = (dipped = true) => {
        if (stale || !dipped) {
          if (next) URL.revokeObjectURL(next);
          // Changed again while it dipped: it comes back in, unless a newer mix dips it first.
          if (dipped && playing)
            void fadeVolume(el, volume, 40).then((back) => {
              if (back) mixVolume.current = null;
            });
          return;
        }
        swapping.current = { time: el.currentTime, volume };
        setMixUrl(next);
      };
      if (playing) void fadeVolume(el, 0, 30).then(change);
      else change();
    };
    if (full) {
      clearError(t("This browser couldn't mix the separated parts."));
      if (latest.current.file && mixUrlRef.current) swap(null);
      return () => {
        stale = true;
      };
    }
    clearError(t("This browser couldn't mix the separated parts."));
    // One part alone is its own file: no mixing, so it plays at once.
    const alone = stemAlone(levels, fine);
    const timer = setTimeout(
      () => {
        void (alone ? playableStem(stems[alone]!) : mixStems(stems, levels))
          .then((sound) => {
            if (!stale) swap(URL.createObjectURL(sound));
          })
          .catch(() => {
            if (!stale)
              setError(t("This browser couldn't mix the separated parts."));
          });
      },
      alone ? 0 : 250,
    );
    return () => {
      stale = true;
      clearTimeout(timer);
    };
  }, [stems, levels]);
  const mixUrlRef = useRef<string | null>(null);
  useEffect(() => {
    mixUrlRef.current = mixUrl;
    return () => {
      if (mixUrl) URL.revokeObjectURL(mixUrl);
    };
  }, [mixUrl]);

  // Speed, with pitch kept.
  useEffect(() => {
    const el = media.current as
      | (HTMLVideoElement & { webkitPreservesPitch?: boolean })
      | null;
    if (!el) return;
    el.preservesPitch = true;
    el.webkitPreservesPitch = true;
    el.playbackRate = rate;
  }, [rate, file, mixUrl]);

  // Transposing and focusing go through Web Audio, built the first time either is used.
  useEffect(() => {
    const el = media.current;
    if (!el || !file) return;
    if (!graph.current && transpose === 0 && focus === "full") return;
    clearError(t("This browser can't transpose or filter this file."));
    try {
      graph.current ??= createMediaGraph(el);
      graph.current.set({ transpose, focus });
      void graph.current.resume().then(() => {
        if (graph.current?.suspended)
          setHint(t("Press Play to hear the change."));
      });
    } catch {
      setError(t("This browser can't transpose or filter this file."));
    }
  }, [transpose, focus, file]);

  /** Changes the file's markers and returns the new list; `shown` is what the panel has now. */
  function changeMarkers(
    change: (current: readonly Marker[]) => readonly Marker[],
    shown = latest.current.markers,
  ) {
    const next = markerKey.current
      ? updateMarkers(markerKey.current, change)
      : change(shown);
    if (sameMarkers(next, shown)) return shown;
    setMarkers(next);
    return next;
  }

  /** Loop the passage between two markers (or times) and go to its start. */
  function loopBetween(
    from: string | number,
    to: string | number | null,
    marks: readonly Marker[],
    play: boolean,
  ) {
    const el = media.current;
    const d = latest.current.duration || el?.duration || 0;
    const passage = markerLoop(marks, from, to, d);
    if (!el || !passage) return;
    setRange(clampLoop(passage.start, passage.end, d));
    setLoop(true);
    if (play) playFrom(passage.start);
    else {
      seekTo(passage.start);
      setTime(passage.start);
    }
  }

  function playFrom(start: number) {
    const el = media.current;
    if (!el) return;
    passGap.current.cancel();
    wanted.current = true;
    soughtTo.current = null;
    el.currentTime = start;
    void graph.current?.resume();
    void el.play().catch((error: unknown) => {
      // Paused, or another song opened, before it had started: the browser refused nothing.
      if ((error as { name?: unknown } | null)?.name === "AbortError") return;
      setHint(t("Press Play to start; the browser needs a click first."));
      // A tool with its own Play (compact) gets this player's Play back until one works.
      setBlocked(true);
    });
  }

  /** Move to where the musician, or the tool, pressed. */
  function seekTo(to: number) {
    const el = media.current;
    if (!el) return;
    soughtTo.current = to;
    el.currentTime = to;
  }

  /** Pause for a reason of the panel's own (onOwnPause). */
  function pauseSong() {
    wanted.current = false;
    ownPause.current?.();
    media.current?.pause();
    // A player that is loading a new mix is paused already, and says nothing when it is paused again.
    setPlaying(false);
  }

  /**
   * Play, from the tool or this player's button: from the loop's start when outside it or between two passes,
   * from the top after the end. It asks the player where it is: `time` can be a tenth of a second behind.
   */
  function playAsAsked() {
    const el = media.current;
    if (!el) return;
    const d = latest.current.duration || el.duration || 0;
    const r = latest.current.range;
    if (passGap.current.waiting) playFrom(nextPassStart());
    else if (r && (el.currentTime < r.start || el.currentTime >= r.end))
      playFrom(r.start);
    else playFrom(el.currentTime >= d ? 0 : el.currentTime);
  }
  useEffect(() => {
    if (!playNow) return;
    playNow.current = (id, before) => {
      // A command sent before this Play and still waiting goes first: Play then takes the usual way.
      if (!media.current || !file || applied.current < before) return false;
      applied.current = id;
      playAsAsked();
      return true;
    };
    return () => {
      playNow.current = null;
    };
  });

  /** Where the pass after the gap begins: the passage's start, or where the musician moved to in it meanwhile. */
  function nextPassStart() {
    const l = latest.current;
    const start = l.range?.start ?? 0;
    const to = soughtTo.current;
    return to !== null && to >= start && to < (l.range?.end ?? l.duration)
      ? to
      : start;
  }

  /** The passage finished: count it, speed up if training, then repeat (after the gap) or stop. */
  function finishPass() {
    const el = media.current;
    const l = latest.current;
    if (!el || passGap.current.waiting) return;
    // A press past the end isn't a pass that was played: back to the start, uncounted.
    if (
      soughtTo.current !== null &&
      soughtTo.current >= (l.range?.end ?? l.duration)
    ) {
      if (l.loop) playFrom(l.range?.start ?? 0);
      else pauseSong();
      return;
    }
    // Only a move made from here on, in the gap, is where the next pass begins.
    soughtTo.current = null;
    setPasses((n) => n + 1);
    if (l.trainer)
      setRate((r) => clampRate(Math.min(l.trainer!.to, r + l.trainer!.step)));
    // Read when it plays: the passage can be moved in the gap, or Loop turned off.
    const again = () => {
      if (latest.current.loop) playFrom(nextPassStart());
    };
    if (!l.loop) {
      pauseSong();
      return;
    }
    if (l.gap > 0) {
      pauseSong();
      passGap.current.wait(again, l.gap);
    } else again();
  }

  // While recording, the tool hears the time about once a second.
  const recordedTick = Math.floor(recordedSeconds);
  const linkTick = linkSeconds === null ? -1 : Math.floor(linkSeconds);
  // Tell the tool when anything changes, and the position about ten times a second while playing.
  useEffect(() => {
    report();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- report the state when it changes; report is rebuilt each render
  }, [
    file,
    duration,
    peaks,
    range,
    loop,
    rate,
    playing,
    transpose,
    focus,
    gap,
    trainer,
    mirror,
    passes,
    markers,
    stemStatus,
    stemNote,
    levels,
    pictures,
    recordingSince,
    recordedTick,
    linkTick,
  ]);
  useEffect(() => {
    if (!playing) return;
    const end = createEndWatch(() => {
      const el = media.current;
      const r = latest.current.range;
      if (!el || !r) return null;
      return ((r.end - el.currentTime) * 1000) / (el.playbackRate || 1);
    }, finishPass);
    const timer = setInterval(() => {
      if (media.current) setTime(media.current.currentTime);
      end.check();
      report();
    }, 100);
    return () => {
      clearInterval(timer);
      end.stop();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- one timer per play; finishPass and report read the latest state from refs
  }, [playing]);

  // Commands from the tool.
  useEffect(() => {
    const el = media.current;
    // Marker commands in one batch see each other (an add, then a loop to it).
    let marks = latest.current.markers;
    for (const { id, command, pressed } of commands) {
      if (id <= applied.current) continue;
      applied.current = id;
      if (command.action === "stop-recording") {
        if (recorder.current) void stopRecording();
        else {
          // The browser may still be asking for the microphone.
          starter.current.stop();
          if (linkMode) setLinkStop((n) => n + 1);
        }
        continue;
      }
      if (!el || !file) continue;
      const d = latest.current.duration || el.duration || 0;
      const r = latest.current.range;
      switch (command.action) {
        case "play":
          playAsAsked();
          break;
        case "pause":
          passGap.current.cancel();
          pauseSong();
          break;
        case "seek":
          seekTo(Math.min(d, command.time));
          setTime(el.currentTime);
          report();
          break;
        case "range":
          setRange(clampLoop(command.start, command.end, d));
          break;
        case "rate":
          setRate(clampRate(command.rate));
          break;
        case "loop":
          setLoop(command.loop);
          break;
        case "transpose":
          setTranspose(command.semitones);
          break;
        case "focus":
          setFocus(command.focus);
          break;
        case "gap":
          setGap(command.gap);
          break;
        case "trainer":
          setTrainer(command.trainer);
          if (command.trainer) setRate(command.trainer.from);
          break;
        case "mirror":
          setMirror(command.mirror);
          break;
        case "separate":
          // One press does it (Bryan, 17 December 2026): a press in one of the app's own templates
          // (ToolFrame passes `pressed` only for those) separates at once when the musician can (a
          // free song, or credit with the price already shown). Any other tool, a tool asking by
          // itself, or a song that can't go yet opens the player's Instruments to show why or ask.
          // Once it asks, a press in the tool still sends the song: the one before may not have counted.
          if (
            latest.current.stemStatus !== "ready-to-ask" &&
            latest.current.stemStatus !== "asking"
          )
            break;
          if (pressed && canSeparate(latest.current.quote)) void separateNow();
          else setStemStatus("asking");
          break;
        case "save-stem": {
          // Only ever from a press in the tool (the controller drops it otherwise); `pressed` here says
          // the press was in one of the app's own templates, which saves at once.
          const set = latest.current.stems;
          const blob = set?.[command.stem];
          if (!blob || !onSaveStem || !latest.current.file) break;
          const song = latest.current.file.name;
          clearError(t("This part couldn't be saved. Try again."));
          void stemFile(song, command.stem, blob)
            .then((saved) =>
              onSaveStem(saved.name, saved.blob, Boolean(pressed)),
            )
            .catch(() =>
              setError(t("This part couldn't be saved. Try again.")),
            );
          break;
        }
        case "stored-songs":
          void navigate("/settings#songs");
          break;
        case "marker-add":
        case "marker-remove":
        case "marker-rename":
          marks = changeMarkers(
            (current) => applyMarkerControl(current, command, d),
            marks,
          );
          break;
        case "loop-between":
          loopBetween(command.from, command.to, marks, false);
          break;
        case "set": {
          const {
            start,
            end,
            loop: l,
            rate: rt,
            transpose: tp,
            focus: f,
            gap: g,
            trainer: tr,
            mirror: m,
            markers: mk,
            stems: sl,
          } = command.settings;
          // The same levels again are the same mix: nothing to load anew (a new one would cut the sound).
          if (sl !== undefined)
            setLevels((now) => {
              const next = { ...now, ...sl };
              return STEM_PARTS.every((stem) => next[stem] === now[stem])
                ? now
                : next;
            });
          if (mk !== undefined)
            marks = changeMarkers(() => tidyMarkers(mk, d), marks);
          if (start !== undefined || end !== undefined)
            setRange(clampLoop(start ?? r?.start ?? 0, end ?? r?.end ?? d, d));
          if (l !== undefined) setLoop(l);
          if (tp !== undefined) setTranspose(tp);
          if (f !== undefined) setFocus(f);
          if (g !== undefined) setGap(g);
          if (m !== undefined) setMirror(m);
          if (tr !== undefined) setTrainer(tr);
          if (tr) setRate(tr.from);
          else if (rt !== undefined) setRate(clampRate(rt));
          break;
        }
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- run each command once, when it arrives or the file changes
  }, [commands, file]);

  // The tool's offer came from a press: do its `open` now (a file is chosen before this, in the message's
  // own task: chooseFileNow, or ToolFrame when there is no panel yet). Without a press the panel shows.
  const handledAsk = useRef(0);
  /** The file chooser was opened for the tool's press: cancelling it with nothing open closes the panel. */
  const choosingForTool = useRef(false);
  /** When the chooser was asked for: a "cancel" sooner than anyone could press one isn't the musician's. */
  const chooserAt = useRef(0);
  useEffect(() => {
    if (!ask || ask.id === handledAsk.current) return;
    handledAsk.current = ask.id;
    if (ask.file) void open(ask.file);
    if (!ask.pressed) return;
    if (recorder.current) return;
    switch (offer.open) {
      case "record":
        if (mode === "media") void record();
        break;
      case "saved":
        setSavedOpen(true);
        break;
      case "link":
        setError("");
        if (!linkAvailable) {
          setLinkMode(null);
          setNoLink(true);
        } else if (offer.link) {
          setNoLink(false);
          setLinkMode(offer.link);
        } else setError(t("The tool didn't give a video link."));
        break;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per offer; the rest is read as it is now
  }, [ask]);

  useEffect(() => {
    if (!chooseFileNow) return;
    chooseFileNow.current = (asked, accept) => {
      const input = fileInput.current;
      if (!input || recorder.current) return false;
      const other = asked.record || latest.current.file || linkMode;
      if ((asked.open ?? (other ? null : "file")) !== "file") return false;
      input.accept = accept;
      chooseFile(true);
      return true;
    };
    return () => {
      chooseFileNow.current = null;
    };
  });

  /** Open the file chooser; `forTool`: for the tool's press, so a cancel with nothing open closes the panel. */
  function chooseFile(forTool = false) {
    const input = fileInput.current;
    if (!input) return;
    input.value = "";
    choosingForTool.current = forTool;
    chooserAt.current = performance.now();
    input.click();
  }
  // Closing the chooser without a file: the cancel event (Chrome, Safari 16.4+, Firefox).
  useEffect(() => {
    const input = fileInput.current;
    if (!input) return;
    const cancelled = () => {
      // A browser that didn't show its chooser says "cancel" within milliseconds: the player stays, with
      // its own button to open a file.
      if (performance.now() - chooserAt.current < CHOOSER_SHOWN_MS) return;
      const forTool = choosingForTool.current;
      choosingForTool.current = false;
      if (
        forTool &&
        !latest.current.file &&
        !recorder.current &&
        !latest.current.linkSeconds
      )
        onCloseRef.current();
    };
    input.addEventListener("cancel", cancelled);
    return () => input.removeEventListener("cancel", cancelled);
  }, []);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  function mark(edge: "start" | "end") {
    const el = media.current;
    if (!el || !duration) return;
    const current = range ?? { start: 0, end: duration };
    const next =
      edge === "start"
        ? {
            start: el.currentTime,
            end: Math.max(current.end, el.currentTime + 0.25),
          }
        : {
            start: Math.min(current.start, el.currentTime - 0.25),
            end: el.currentTime,
          };
    setRange(clampLoop(next.start, next.end, duration));
  }

  /** A recording under way keeps the player: its Stop is there, and Close or a dropped file would end it. */
  const capturing = recordingSince !== null || linkSeconds !== null;

  function drop(event: DragEvent) {
    event.preventDefault();
    setDragging(false);
    if (capturing) return;
    void open(event.dataTransfer.files?.[0]);
  }

  const shown = range ?? { start: 0, end: duration };
  /** Recording now (the microphone or a video link): the open and record buttons wait. */
  const busy = recordingSince !== null || linkMode !== null;
  const percent = (seconds: number) =>
    duration ? (100 * seconds) / duration : 0;
  // A tool with its own Play, position and Open (offer `compact`): with a file open, only what the tool
  // can't show stays on the page (a video's picture, messages, a recording, the musician's own press for
  // stems), and with none of those the panel takes no room at all. The file still plays from here.
  const tucked = Boolean(offer.compact && file && mode === "media");
  // The browser refused the tool's Play: this player's own Play is the press it wants.
  const needsPress = tucked && blocked;
  const stemsNeedPlayer = offersStems && stemStatus === "asking";
  const bare =
    tucked &&
    !busy &&
    !noLink &&
    !error &&
    !hint &&
    !savedOpen &&
    !stemsNeedPlayer &&
    file?.kind !== "video";
  return (
    <section
      className={c(
        "banner media-panel",
        dragging && "media-panel-drop",
        bare && "media-panel-bare",
      )}
      data-compact={tucked || undefined}
      aria-label={
        mode === "audio"
          ? t("Audio player for this tool")
          : t("Media player for this tool")
      }
      data-testid="media-panel"
      onDragOver={(event) => {
        event.preventDefault();
        setDragging(!capturing);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={drop}
    >
      <input
        ref={fileInput}
        type="file"
        hidden
        accept={MEDIA_ACCEPT[kind]}
        data-testid="media-panel-file"
        onChange={(event) => {
          choosingForTool.current = false;
          void open(event.target.files?.[0]);
        }}
      />
      {!file && (
        <div className={c("row spread")}>
          <strong className={c("small")}>
            {offer.prompt ||
              (mode === "audio"
                ? t("Open a recording to practice with")
                : t("Open a song or video to practice with"))}
          </strong>
          {!capturing && (
            <button type="button" className={c("link small")} onClick={onClose}>
              {t("Close")}
            </button>
          )}
        </div>
      )}
      {!file && !busy && (
        <p className={c("muted small")}>
          {offersStems
            ? t(
                "The file stays on this device and plays here, unless you ask to separate its instruments, to write each one apart, or to write a piano more accurately: then it is sent to Practice Lab's service for that. The tool only sees where it's playing.",
              )
            : t(
                "The file stays on this device and plays here; the tool only sees where it's playing.",
              )}
        </p>
      )}
      {recordingSince !== null && (
        <RecordingNow
          title={t("Recording")}
          seconds={recordedSeconds}
          limit={RECORD_MAX_SECONDS}
          level={recorderLevel}
          onStop={() => void stopRecording()}
        />
      )}
      {linkMode !== null && (
        <LinkCapture
          link={linkMode}
          theme={theme}
          stopSignal={linkStop}
          onRecording={setLinkSeconds}
          onRecorded={(recorded) => {
            setLinkSeconds(null);
            setLinkMode(null);
            void open(recorded, "link");
          }}
          onMicrophone={() => void record()}
          onCancel={() => {
            setLinkSeconds(null);
            setLinkMode(null);
            if (!latest.current.file) onClose();
          }}
        />
      )}
      {noLink && !busy && (
        <div
          className={c("media-recording")}
          data-testid="media-link-unavailable"
        >
          <p className={c("small")} role="status">
            {t(
              "This browser can't record a video's sound: that works in Chrome or Edge on a computer. Play the video on another device or speaker and record it with the microphone instead.",
            )}
          </p>
          {mode === "media" && (
            <button
              type="button"
              className={c("button primary")}
              onClick={() => void record()}
            >
              {t("Record with the microphone")}
            </button>
          )}
          <button
            type="button"
            className={c("button ghost")}
            data-testid="media-link-cancel"
            onClick={() => {
              setNoLink(false);
              if (!latest.current.file) onClose();
            }}
          >
            {t("Cancel")}
          </button>
        </div>
      )}
      {!busy && !tucked && (
        <div className={c("media-actions")}>
          <button
            type="button"
            className={c("button small-button media-open")}
            data-testid="media-panel-open"
            onClick={() => chooseFile()}
          >
            {file
              ? t("Open another file")
              : kind === "audio"
                ? t("Open an audio file")
                : kind === "video"
                  ? t("Open a video")
                  : t("Open audio or video")}
          </button>
          <FromMyFiles
            accept={MEDIA_ACCEPT[kind]}
            plainClassName={c("button small-button media-open")}
            testId="media-panel-my-files"
            onFile={(chosen) => void open(chosen, "saved")}
          />
          <button
            type="button"
            className={c("button small-button media-open")}
            data-testid="media-panel-saved"
            onClick={() => setSavedOpen(true)}
          >
            {t("Saved recordings")}
          </button>
          {offer.record && mode === "media" && (
            <button
              type="button"
              className={c("button small-button media-open")}
              data-testid="media-panel-record"
              onClick={() => void record()}
            >
              {file?.recorded ? t("Record again") : t("Record yourself")}
            </button>
          )}
        </div>
      )}
      {!file && !busy && (
        <span className={c("muted small")}>
          {kind === "audio"
            ? t("or drop a file here. MP3, M4A, WAV, OGG, FLAC.")
            : t(
                "or drop a file here. MP3, M4A, WAV, OGG, FLAC, MP4, MOV or WebM.",
              )}
        </span>
      )}
      {error && (
        <p className={c("error small")} role="alert">
          {error}
        </p>
      )}
      {hint && (
        <p className={c("small")} role="status">
          {hint}
        </p>
      )}
      {file && (
        <>
          <div
            className={c("row small")}
            hidden={tucked && !needsPress && !error}
          >
            <strong className={c("media-name")}>{file.name}</strong>
            <button
              type="button"
              onClick={() => {
                if (playing) pauseSong();
                else playAsAsked();
              }}
            >
              {playing ? t("player\u0004Pause") : t("player\u0004Play")}
            </button>
            <span style={{ fontVariantNumeric: "tabular-nums" }}>
              {formatTime(time)} / {formatTime(duration)}
            </span>
            {passes > 0 && (
              <span className={c("muted")}>
                {tn(passes, "{count} pass", "{count} passes", {
                  count: passes,
                })}
              </span>
            )}
            {!capturing && (
              <button
                type="button"
                className={c("link small media-close")}
                onClick={onClose}
              >
                {t("Close")}
              </button>
            )}
          </div>
          <video
            key={file.url}
            ref={media}
            src={mixUrl ?? file.url}
            preload="auto"
            playsInline
            className={c(
              file.kind === "video" ? "media-video" : "media-hidden",
              mirror && "media-mirror",
            )}
            onLoadedMetadata={loaded}
            onPlay={() => {
              setPlaying(true);
              setHint("");
              setBlocked(false);
            }}
            onPause={() => {
              setPlaying(false);
              setTime(media.current?.currentTime ?? 0);
            }}
            onEnded={() => {
              ownPause.current?.();
              setPlaying(false);
              setTime(media.current?.currentTime ?? 0);
              if (
                !latest.current.range ||
                latest.current.range.end >= latest.current.duration - 0.05
              )
                finishPass();
            }}
            onSeeked={() => {
              setTime(media.current?.currentTime ?? 0);
              report();
            }}
            onError={() =>
              setError(
                kind === "audio"
                  ? t(
                      "This browser can't play that file. Try an MP3, M4A, WAV or OGG.",
                    )
                  : t(
                      "This browser can't play that file. Try an MP3, M4A, WAV, MP4 or WebM.",
                    ),
              )
            }
          />
          {duration > 0 && !tucked && (
            <div
              className={c("media-wave")}
              role="slider"
              tabIndex={0}
              aria-label={t("Position")}
              aria-valuemin={0}
              aria-valuemax={Math.round(duration)}
              aria-valuenow={Math.round(time)}
              aria-valuetext={t("{time} of {total}", {
                time: formatTime(time),
                total: formatTime(duration),
              })}
              onClick={(event) => {
                const box = event.currentTarget.getBoundingClientRect();
                seekTo(((event.clientX - box.left) / box.width) * duration);
              }}
              onKeyDown={(event) => {
                const el = media.current;
                if (!el) return;
                const to = {
                  ArrowRight: el.currentTime + 5,
                  ArrowUp: el.currentTime + 5,
                  ArrowLeft: el.currentTime - 5,
                  ArrowDown: el.currentTime - 5,
                  PageUp: el.currentTime + 30,
                  PageDown: el.currentTime - 30,
                  Home: 0,
                  End: duration,
                }[event.key];
                if (to === undefined) return;
                event.preventDefault();
                seekTo(Math.max(0, Math.min(duration, to)));
              }}
            >
              <svg
                viewBox={`0 0 ${Math.max(1, peaks.length)} 100`}
                preserveAspectRatio="none"
                aria-hidden="true"
              >
                {peaks.map((p, i) => (
                  <rect
                    key={i}
                    x={i + 0.15}
                    width={0.7}
                    y={50 - p * 48}
                    height={Math.max(1, p * 96)}
                  />
                ))}
              </svg>
              <MarkerTicks markers={markers} duration={duration} />
              {range && (
                <span
                  className={c("media-range")}
                  style={{
                    left: `${percent(range.start)}%`,
                    width: `${percent(range.end - range.start)}%`,
                  }}
                />
              )}
              <span
                className={c("media-head")}
                style={{ left: `${percent(time)}%` }}
              />
            </div>
          )}
          <div className={c("row small")} hidden={tucked}>
            <label className={c("row")}>
              {t("Speed")}
              <select
                value={rate}
                onChange={(event) => {
                  setTrainer(null);
                  setRate(Number(event.target.value));
                }}
              >
                {RATES.map((r) => (
                  <option key={r} value={r}>
                    {Math.round(r * 100)}%
                  </option>
                ))}
                {!RATES.includes(rate) && (
                  <option value={rate}>{Math.round(rate * 100)}%</option>
                )}
              </select>
            </label>
            <label className={c("row")}>
              {t("Transpose")}
              <select
                value={transpose}
                onChange={(event) => setTranspose(Number(event.target.value))}
              >
                {Array.from(
                  { length: MEDIA_TRANSPOSE * 2 + 1 },
                  (_, i) => i - MEDIA_TRANSPOSE,
                ).map((semi) => (
                  <option key={semi} value={semi}>
                    {semi === 0
                      ? t("Original key")
                      : tn(
                          Math.abs(semi),
                          "{sign}{count} semitone",
                          "{sign}{count} semitones",
                          { sign: semi > 0 ? "+" : "−", count: Math.abs(semi) },
                        )}
                  </option>
                ))}
              </select>
            </label>
            <label className={c("row")}>
              {t("Hear")}
              <select
                value={focus}
                onChange={(event) => setFocus(event.target.value as MediaFocus)}
              >
                {(Object.keys(FOCUS_NAMES) as MediaFocus[]).map((f) => (
                  <option key={f} value={f}>
                    {t(FOCUS_NAMES[f])}
                  </option>
                ))}
              </select>
            </label>
            {file.kind === "video" && (
              <label className={c("row")}>
                <input
                  type="checkbox"
                  checked={mirror}
                  onChange={(event) => setMirror(event.target.checked)}
                />{" "}
                {t("Mirror")}
              </label>
            )}
          </div>
          <div className={c("row small")} hidden={tucked}>
            <button type="button" onClick={() => mark("start")}>
              {t("Mark A")}
            </button>
            <button type="button" onClick={() => mark("end")}>
              {t("Mark B")}
            </button>
            <label className={c("row")}>
              <input
                type="checkbox"
                checked={loop}
                onChange={(event) => setLoop(event.target.checked)}
              />{" "}
              {t("Loop")}
            </label>
            <label className={c("row")}>
              {t("Gap")}
              <select
                value={gap}
                onChange={(event) => setGap(Number(event.target.value))}
              >
                {[0, 1, 2, 3, 5].map((g) => (
                  <option key={g} value={g}>
                    {g ? t("{seconds} s", { seconds: g }) : t("None")}
                  </option>
                ))}
                {![0, 1, 2, 3, 5].includes(gap) && (
                  <option value={gap}>
                    {t("{seconds} s", { seconds: gap })}
                  </option>
                )}
              </select>
            </label>
            {range && (
              <span className={c("muted")}>
                {formatTime(shown.start)} – {formatTime(shown.end)}{" "}
                <button
                  type="button"
                  className={c("link")}
                  onClick={() => setRange(null)}
                >
                  {t("Whole file")}
                </button>
              </span>
            )}
            {trainer && (
              <span className={c("muted")}>
                {t("Speed trainer: {from}% → {to}%, +{step}% a pass", {
                  from: Math.round(trainer.from * 100),
                  to: Math.round(trainer.to * 100),
                  step: Math.round(trainer.step * 100),
                })}{" "}
                <button
                  type="button"
                  className={c("link")}
                  onClick={() => setTrainer(null)}
                >
                  {t("Stop training")}
                </button>
              </span>
            )}
          </div>
          {offersStems &&
            duration > 0 &&
            (tucked ? stemsNeedPlayer : stemStatus !== "off" || stemNote) && (
              <details
                className={c("small")}
                data-testid="media-stems"
                open={
                  stemStatus === "asking" ||
                  stemStatus === "working" ||
                  undefined
                }
              >
                <summary>{t("Instruments")}</summary>
                {stemStatus === "ready" ? (
                  <div className={c("row small")}>
                    {STEMS.map((stem) => (
                      <label key={stem} className={c("row")}>
                        {t(STEM_NAMES[stem])}
                        <input
                          type="range"
                          min={0}
                          max={1}
                          step={0.05}
                          value={levels[stem]}
                          aria-valuetext={`${Math.round(levels[stem] * 100)}%`}
                          onChange={(event) =>
                            setLevels({
                              ...levels,
                              [stem]: Number(event.target.value),
                            })
                          }
                        />
                      </label>
                    ))}
                    <button
                      type="button"
                      className={c("link")}
                      onClick={() => setLevels(FULL_LEVELS)}
                    >
                      {t("All at full")}
                    </button>
                  </div>
                ) : stemStatus === "working" ? (
                  <p role="status">
                    {t(
                      "Separating the song. This takes about a minute, up to two for a long song; keep this page open.",
                    )}
                  </p>
                ) : (
                  stemStatus !== "off" && (
                    <>
                      <p className={c("muted")}>
                        {t(
                          "Separate this song into vocals, drums, bass and the other instruments, to hear or silence each one. For this the song is sent to Practice Lab's separation service, which deletes it when the job is done. Modal, the company whose computers it runs on, can hold a copy of the song and the result for up to 7 days. The parts are kept on this device.",
                        )}
                      </p>
                      {stored && (
                        <p className={c("muted")}>
                          {aLotWords(stored)}{" "}
                          <Link to="/settings#songs">
                            {t("See them in Settings")}
                          </Link>
                        </p>
                      )}
                      {canSeparate(quote) && (
                        <button
                          type="button"
                          data-testid="media-stems-separate"
                          onClick={() => void separateNow()}
                        >
                          {stemMessage && stemStatus === "ready-to-ask"
                            ? t("Try again")
                            : t("Separate the instruments")}
                        </button>
                      )}
                      {/* Uses one of the day's songs, so only a press does it. Closed, the button above is there. */}
                      {stemMessage &&
                        stemStatus === "ready-to-ask" &&
                        canSeparate(quote) && (
                          <RetryNotice
                            testId="media-stems-failed"
                            message={stemMessage}
                            reads={false}
                            onRetry={() => void separateNow()}
                            whenClosed={null}
                          />
                        )}
                      {quote?.pay === "none" &&
                        SIGN_IN_CODES.has(quote.code) &&
                        onSignIn && (
                          <button
                            type="button"
                            data-testid="media-stems-sign-in"
                            onClick={() =>
                              void onSignIn().then(refreshQuote, () => {})
                            }
                          >
                            {t("Sign in")}
                          </button>
                        )}
                    </>
                  )
                )}
                {stemNote && (
                  <p className={c("small")} role="status">
                    {stemNote}
                  </p>
                )}
              </details>
            )}
          {duration > 0 && !tucked && (
            <MarkerList
              markers={markers}
              onAdd={() => {
                const at = Math.min(
                  duration,
                  media.current?.currentTime ?? time,
                );
                changeMarkers((current) =>
                  applyMarkerControl(
                    current,
                    {
                      action: "marker-add",
                      marker: {
                        id: newMarkerId(),
                        time: at,
                        name: t("Marker {number}", {
                          number: current.length + 1,
                        }),
                      },
                    },
                    duration,
                  ),
                );
              }}
              onJump={(m) => {
                seekTo(m.time);
                setTime(m.time);
              }}
              onLoop={(m) => loopBetween(m.id, null, markers, true)}
              onRename={(m, name) =>
                changeMarkers((current) =>
                  applyMarkerControl(current, {
                    action: "marker-rename",
                    marker: m.id,
                    name,
                  }),
                )
              }
              onRemove={(m) => {
                changeMarkers((current) =>
                  applyMarkerControl(current, {
                    action: "marker-remove",
                    marker: m.id,
                  }),
                );
                const key = markerKey.current;
                if (key)
                  showUndo({
                    message: t('Removed the marker "{name}".', {
                      name: m.name,
                    }),
                    onUndo: () => {
                      const next = restoreMarker(key, m);
                      if (markerKey.current === key) setMarkers(next);
                    },
                  });
              }}
            />
          )}
        </>
      )}
      {savedOpen && (
        <SavedRecordingsDialog
          accept={MEDIA_ACCEPT[kind]}
          {...(savedSources ? { sources: savedSources } : {})}
          onClose={() => setSavedOpen(false)}
          onChoose={(chosen) => {
            setSavedOpen(false);
            void open(chosen, "saved");
          }}
        />
      )}
    </section>
  );
}

/** Refusals that signing in answers: today's free songs without an account. */
const SIGN_IN_CODES = new Set(["stems_sign_in"]);

/** Whether a press can send the song now. Unknown (an older Worker): try, and the Worker decides. */
function canSeparate(quote: StemsQuote | null): boolean {
  return !quote || quote.pay === "free";
}

/** The sentence beside the button (and the tool's lab.media.stems.message) before a song is sent. */
function quoteNote(quote: StemsQuote | null, asking: boolean): string {
  const press = asking
    ? t("To send the song, press {button} in the player's Instruments.", {
        button: t("Separate the instruments"),
      })
    : "";
  if (!quote) return press;
  if (quote.pay === "none") return quote.error;
  const counts = { left: quote.left, of: quote.of };
  return (
    (quote.signedIn
      ? t("{left} of {of} free separations left today.", counts)
      : t(
          "{left} of {of} free separations left today without an account.",
          counts,
        )) + (press ? ` ${press}` : "")
  );
}
