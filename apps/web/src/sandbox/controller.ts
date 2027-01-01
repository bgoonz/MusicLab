import {
  InputRequestSchema,
  LIMITS,
  SandboxToHostSchema,
  YouTubeRequestSchema,
  AudioControlSchema,
  AudioRequestSchema,
  MediaControlSchema,
  MediaRequestSchema,
  VideoControlSchema,
  VideoRequestSchema,
  TakesRequestSchema,
  LooperRequestSchema,
  MemoryRequestSchema,
  ViewRequestSchema,
  LinkOpenRequestSchema,
  ExcerptOpenRequestSchema,
  FilePickRequestSchema,
  FILE_PICK_MAX_BYTES,
  FileOpenedSchema,
  type FilePickResult,
  ToolOpenRequestSchema,
  mayOpenLink,
  openableLink,
  handleMemoryRequest,
  type MemoryBackend,
  TranscribeRangeSchema,
  AnalyzeRequestSchema,
  CarryOnSchema,
  type CarryOn,
  type ChordAnalysis,
  audioStateOf,
  type StemSource,
  type Transcription,
  type LooperRequest,
  type LooperState,
  type TakesRequest,
  type TakesState,
  type MediaControl,
  type MediaOffer,
  type MediaPartModels,
  type MediaState,
  type Video,
  type VideoControl,
  type VideoState,
  jsonByteLength,
  prepareExport,
  resolveSettings,
  type ExportFile,
  type ExportResult,
  type ReviewItem,
  type HostToSandbox,
  type ShortcutKey,
  type PianoKeyCode,
  type Excerpt,
  type SessionResult,
  type SettingValues,
  type ActivitySource,
  type InputSource,
  type RequestMethod,
  type SandboxError,
  type Theme,
  type Tool,
  type ToolDirection,
} from "@practice-lab/protocol";
import {
  keepDataOnDevice,
  tellSaveFailed,
} from "../services/account/keep-data";
import {
  isProgressStoreError,
  type ProgressRepository,
} from "../services/tools/progress";
import { loadLatency, onLatencyChange } from "../services/sound/latency";
import {
  onOutputChange,
  outputForTool,
  refreshOutput,
  saveOutputOffset,
} from "../services/sound/output-device";
import { isCapturing, onCaptureChange } from "../services/sound/audio-session";
import { lockScreenSound } from "../services/sound/phone-sound";
import {
  judgesTiming,
  needsSoundCheck,
  outputMayHaveChanged,
  runSoundCheck,
  skipSoundCheck,
  type SoundCheckState,
} from "./sound-check/sound-check";
import { InputBroker } from "./input";
import { sandboxAddress } from "@practice-lab/sdk/source";
import { takeHeadStart } from "./head-start";
import { sandboxPage } from "./offline-sandbox";
import { IS_NATIVE } from "../platform";
import {
  instrumentSounds,
  onInstrumentSoundsChange,
} from "../services/sound/instrument-sounds";
import styles from "./controller.module.css";

/**
 * - booting: iframe created, waiting for the tool to load
 * - running: tool loaded and answering pings
 * - unresponsive: stopped answering (infinite loop, frozen page) and was killed
 * - navigated: tried to leave the sandbox page and was killed
 * - unavailable: the sandbox never started (server down, misconfigured)
 * - stopped: disposed by the app
 */
export type SandboxStatus =
  | "booting"
  | "running"
  | "unresponsive"
  | "navigated"
  | "unavailable"
  | "stopped";

export type SandboxEvent =
  | { kind: "status"; status: SandboxStatus; reason?: string }
  | {
      kind: "console";
      level: "log" | "info" | "warn" | "error" | "debug";
      message: string;
    }
  | ({ kind: "error" } & Omit<SandboxError, "type">)
  | { kind: "host"; level: "info" | "warn"; message: string }
  /** The app started or stopped listening to the microphone or MIDI for this tool. */
  | { kind: "input"; source: InputSource; active: boolean }
  /** The browser is asking the musician for the microphone on this tool's behalf, or stopped asking. */
  | { kind: "input-asking"; source: InputSource; asking: boolean }
  /** The musician (or the phone) refused the microphone for this tool: only the settings turn it back on. */
  | { kind: "input-blocked"; source: InputSource }
  /** The microphone couldn't be opened for this tool for another reason (none, busy, broken). */
  | { kind: "input-failed"; source: InputSource }
  /** The automatic sound check (sound-check.ts): where it is, how it ended, or null when it was stopped. */
  | {
      kind: "sound-check";
      state: SoundCheckState | { kind: "failed"; message: string } | null;
    }
  /**
   * The tool started or stopped making music: its lab.clock or a lab.sound (reported by the SDK), or
   * the app listening to the microphone or MIDI for it (not while measuring latency). Sounds are only
   * ever active. The routine player starts a drill's timer on these.
   */
  | {
      kind: "activity";
      source: ActivitySource | InputSource;
      active: boolean;
      /** A drone that goes on, not a sound just played. */
      held?: boolean;
    }
  /** Sound the tool asked for didn't start. */
  | { kind: "sound-failed" }
  /**
   * The tool threw while it was starting (before it loaded, or in its first seconds), so it may be
   * half drawn. Once per run; the error itself also comes as an "error" event.
   */
  | { kind: "start-error"; message: string }
  /** Some instrument samples couldn't be loaded, so a synth stands in for them. Once per run. */
  | { kind: "samples-failed" }
  /** The tool reported how the session is going (lab.result). */
  | { kind: "result"; result: SessionResult }
  /** The tool offered a video (lab.video or lab.youtube) for the musician to load in the app, or removed it. */
  | {
      kind: "video";
      video: Video | null;
      /** Load the player now: the tool asked, right after the musician pasted or typed its link. */
      load?: boolean;
    }
  /** The tool asked the embedded video player to do something (lab.video). */
  | { kind: "video-control"; command: VideoControl }
  /** The tool offered the app's media player (lab.media, or lab.audio for audio files only), or removed it. */
  | {
      kind: "media-offer";
      offer: MediaOffer | null;
      mode: "audio" | "media";
      /**
       * The musician pressed or typed in the tool just now: the app may open the file chooser (the
       * press activates this page too), start recording or list saved recordings at once.
       */
      pressed?: boolean;
    }
  /**
   * The tool asked the app's media player to do something. `pressed` (separate and save-stem only): the
   * musician pressed in the tool just now; in the app's own templates the player then separates, or
   * saves the part, at once. A save-stem without a press never arrives here.
   */
  | { kind: "media-control"; command: MediaControl; pressed?: boolean }
  /** How tall the tool's content is, in CSS pixels. */
  | { kind: "size"; height: number }
  /** Phones: whether the tool has a settings panel for the bar's Settings button, and whether it is open (ui/panel.ts). */
  | {
      kind: "panel";
      available: boolean;
      settings: boolean;
      open: boolean;
    };

export interface SandboxOptions {
  container: HTMLElement;
  sandboxOrigin: string;
  tool: Tool;
  theme: Theme;
  progress: ProgressRepository;
  /**
   * Where the tool's saved progress lives. Set by the host from where the tool came from, never
   * from the tool's own manifest id, which a publisher chooses: a community preview passes
   * "community:<published id>" so it can't reach progress saved by a tool of yours.
   * Defaults to the manifest id (your own tools and templates, whose ids the app assigns).
   */
  storageKey?: string;
  /**
   * Storage keys of templates retired into this one (library/templates/templates.ts, retiredInto), whose saved
   * progress the tool may read with lab.carried(). Only for a template opened as itself.
   */
  carriedFrom?: readonly string[];
  /** Preset values for the tool's declared settings (e.g. from a routine). */
  settings?: SettingValues | null;
  /**
   * Items to bring back, for tools that declare "review": true: plain words, or items with their
   * review box and due date (spaced repetition, services/practice/review.ts).
   */
  review?: readonly (string | ReviewItem)[] | null;
  /** Starting values from the musician's preferences (e.g. { bpm: 90 }), used where nothing else is set. */
  defaults?: SettingValues | null | (() => SettingValues | null);
  /**
   * Asked as the tool is about to be told how to start: something its defaults still wait for (the account's
   * settings), or null to start at once. It must end by itself, soon.
   */
  startAfter?: () => Promise<void> | null;
  /** A passage the musician chose, given to tools that declare "excerpt": true. */
  excerpt?: Excerpt | null;
  onEvent: (event: SandboxEvent) => void;
  onSwipe?: (direction: ToolDirection) => void;
  /**
   * lab.view: show the tool full page (true) or put it back (false). Returns whether it is now full
   * page. Without it, tools here can't go full page.
   */
  fullPage?: (on: boolean) => boolean;
  /**
   * lab.openTool: a built-in template opens its partner template, on its own page, with these settings.
   * `can` says whether `file` may be opened from here. Without it, tools here can't open others.
   */
  openTool?: {
    can: (file: string) => boolean;
    open: (file: string, settings: SettingValues | undefined) => void;
  };
  /**
   * lab.reading.pickPassage: give a score file chosen in the tool to the page's passage picker. Rejects, with
   * words for the musician, when it can't be read. Without it, the page has no picker.
   */
  openPassage?: (file: File) => Promise<void>;
  /**
   * lab.files.pick, and the tool's own <input type="file">: the app's chooser, which lists only the files in
   * My files that `accept` takes, beside "From this device". `available` says whether My files can be
   * chosen from now (the SDK then answers the tool's file inputs this way); `pick` resolves to the file
   * picked and where it came from, or null. Without it, tools open files with the browser's own chooser.
   */
  pickFile?: {
    available(): boolean;
    pick(
      accept: string,
    ): Promise<{ file: File; from: "my-files" | "device" } | null>;
  };
  /**
   * The app draws a Settings button above the tool, so on a phone the tool's settings and "How to use" may
   * move into a panel it opens (sendPanel). Off where there is no bar (the tuner popup).
   */
  panel?: boolean;
  /**
   * Offer a file the tool asked to save (lab.export), already checked and safely named; resolves to
   * whether it was saved. `pressed`: the musician pressed in the tool just now. The app saves at once
   * where that press is enough (its own templates: one press does it) and otherwise shows its own Save
   * button. Without it, a tool can't save files here.
   */
  saveFile?: (file: ExportFile, pressed: boolean) => Promise<boolean>;
  /**
   * The app's take recorder for this tool (lab.takes, "record" permission). `activated` says the
   * musician pressed something just now; recording only starts then. Without it, no takes here.
   */
  takes?: {
    handle(request: TakesRequest, activated: boolean): Promise<unknown>;
  };
  /**
   * Where lab.memory keeps this person's items and files (services/tools/memory.ts). Items are filed under
   * the storage key, like progress. Without it, lab.memory isn't available here.
   */
  memory?: MemoryBackend;
  /** The app's looper for this tool (lab.looper, "record" permission), with the same press check as takes. */
  looper?: {
    handle(request: LooperRequest, activated: boolean): Promise<unknown>;
  };
  /**
   * The notes in the file open in the app's media player (lab.media.transcribe), from seconds
   * `from` to `to` of it, or its loop when neither is given, with progress. `lines`: a whole song, with its
   * melody and bass decoded on their own. Without it, no transcribing here.
   */
  transcribeMedia?: (
    range: {
      from?: number;
      to?: number;
      stem?: StemSource;
      lines?: boolean;
      instruments?: readonly string[];
    },
    onProgress: (fraction: number) => void,
  ) => Promise<Transcription>;
  /**
   * transcribeMedia answers `instruments`: MuScriptor on this computer (development: local-parts.ts) or on the
   * app's service (hosted-parts.ts). A function is asked when the tool starts, so an offer that arrives while
   * the tool's page loads still counts.
   */
  partsMedia?: boolean | (() => boolean);
  /** With partsMedia: the models offered for a separated song's parts, asked when the tool starts (local-parts.ts). */
  mediaModels?: () => readonly MediaPartModels[];
  /** With partsMedia: who writes the notes, when it isn't MuScriptor alone (hosted-parts.ts, NOTES_BY). */
  mediaNotesBy?: () => string | null;
  /** With partsMedia: a piano playing alone is written too, better than on the device (media/song-work/ears.ts). */
  mediaPiano?: () => boolean;
  /** lab.media.carryOn: what the app finishes with the open song once the page is left (media/song-work). */
  carryOn?: (plan: CarryOn | null) => void;
  /**
   * The beat analysis of the file open in the media player (lab.media.analyze): the loop when neither
   * end is given, with progress; `cancel` stops it. Without it, tools are told this app can't.
   */
  analyzeMedia?: {
    analyze(
      range: { from?: number; to?: number; stem?: StemSource },
      onProgress: (fraction: number) => void,
    ): Promise<ChordAnalysis>;
    cancel(): void;
  };
  /**
   * lab.media.offer's open "link" works here (a desktop browser that records a tab's sound, and the
   * videoLink feature on). Without it, tools are told it doesn't and offer the microphone instead.
   */
  mediaLink?: boolean;
  /** How often to ping the tool and how long it may stay silent before it is killed. */
  watchdog?: { intervalMs: number; timeoutMs: number };
  /** How long the sandbox may take to boot. */
  bootTimeoutMs?: number;
  /**
   * Load the sandbox page once more when it loaded but never said ready (default true). ToolFrame turns
   * it off where it moves to the app's own copy of the sandbox instead.
   */
  retryStart?: boolean;
  /**
   * The tool is one of the site's own templates, unchanged, and this is its file (templateSource in
   * library/templates/templates.ts): the sandbox loads only the parts of the SDK it names. Without it, the whole SDK.
   */
  template?: string;
}

const MAX_EVENTS = 1_000;
/** The fewest taps lab.timing.begin measures from (its analyzeTapCalibration: 60% of eight clicks). */
const MIN_MEASURED_TAPS = 5;
/** An error this soon after the tool loaded counts as one while starting: it may have left the tool half drawn. */
export const START_ERROR_WINDOW_MS = 2_000;
/** How long a tool may take to say it took the file it was given; reading it comes after. */
const OPEN_FILE_ANSWER_MS = 5_000;
/**
 * How long after the sandbox page loaded its "ready" may take. The page says ready as its scripts finish,
 * and its load event waits for them, so silence past this means a script didn't load: just after a sandbox
 * deploy, Cloudflare can answer the page from one deployment and a script from the other (a 404 for a
 * moment; scripts/release/assets/carry-sandbox-assets.mjs). The page is then loaded once more, with a full start limit.
 */
export const READY_AFTER_LOAD_MS = 3_000;

/** A start limit that fires this long after it was due: the page was suspended meanwhile. */
const BOOT_LATE_MS = 2_000;

/**
 * What a musician reads when the sandbox didn't start: no server names or commands. A development
 * build adds what the developer needs.
 */
export function didNotStartReason(
  sandboxOrigin: string,
  dev: boolean = import.meta.env.DEV,
): string {
  const plain = "Check your internet connection, then press Restart tool.";
  return dev
    ? `${plain} (Development: the sandbox at ${sandboxOrigin} did not start. Is it running (npm run dev)?)`
    : plain;
}
/** A phone-sized window: only there do tools put their settings in the Settings panel (the SDK's ui/panel.ts). */
const PANEL_PHONE = "(max-width: 520px)";
/** A tool stops waiting for what it saved after 10 seconds (apps/sandbox/src/request-timeouts.ts): answered before. */
const LOAD_WITHIN_MS = 8_000;
/** The number of the request that keeps what a tool saved before the app was there (head-start.ts). */
const SAVED_EARLY_ID = Number.MAX_SAFE_INTEGER;
const MAX_REQUESTS_PER_SECOND = 10;
/**
 * What only stops, pauses or hides something: the request's action, or null when it has none. Answered even
 * when the tool has used up its requests, and not counted: refused, nothing asks again, and the microphone or
 * the sound stays on. Never what starts, opens or moves something. Each costs next to nothing, and
 * MAX_MESSAGES_PER_SECOND still holds back a flood of them.
 */
const STOPS: Partial<Record<RequestMethod, readonly string[] | null>> = {
  "input.stop": null,
  takes: ["stop"],
  looper: ["stop", "finish"],
  "media.control": ["stop-recording", "pause"],
  "audio.control": ["pause"],
  "video.control": ["pause"],
  "media.player": ["hide"],
  "audio.player": ["hide"],
  "video.player": ["hide"],
  "youtube.player": ["hide"],
};
function onlyStops(method: RequestMethod, params: unknown): boolean {
  const actions = STOPS[method];
  if (!actions) return actions === null;
  const action = (params as { action?: unknown } | null | undefined)?.action;
  return typeof action === "string" && actions.includes(action);
}
const MAX_SIZES_PER_SECOND = 30;
/** Every message of any kind, counted before it's even parsed, so a flood can't keep the app busy. */
const MAX_MESSAGES_PER_SECOND = 300;

/**
 * Owns one sandboxed iframe running one tool. Everything that arrives from the iframe is
 * untrusted: it is validated, rate-limited and answered only through the narrow protocol.
 */
export class SandboxController {
  readonly #options: Required<
    Pick<SandboxOptions, "watchdog" | "bootTimeoutMs">
  > &
    SandboxOptions;
  readonly #iframe: HTMLIFrameElement;
  #status: SandboxStatus = "booting";
  /** The file given to the tool that it hasn't answered for yet (openFile). */
  #opening: { id: number; done(ok: boolean): void } | null = null;
  #openFileId = 0;
  #ready = false;
  /** The sandbox is ready and waits for `startAfter`. */
  #held = false;
  #loads = 0;
  /** The sandbox page's address, for loading it once more (#retryStart). */
  #src = "";
  /** Whether the page was loaded again after it loaded without saying ready. */
  #retried = false;
  #bootTimer = 0;
  #dropLastSave = false;
  /** When the tool said it had loaded (performance.now()), or null before. */
  #loadedAt: number | null = null;
  #startErrorSent = false;
  #samplesFailedSent = false;
  /** The frame's window, kept after the frame leaves the page (#keepLastSave). */
  #frameWindow: Window | null = null;
  #pingId = 0;
  #lastPong = 0;
  #events = 0;
  #invalidMessages = 0;
  #requestWindow = { start: 0, count: 0 };
  #sizeWindow = { start: 0, count: 0 };
  /** The newest height held back by the rate limit, sent when the window ends (so the last one counts). */
  #sizeLate: number | null = null;
  #sizeTimer = 0;
  #timers: number[] = [];
  #input: InputBroker | null = null;
  #swipes?: MessagePort;
  #phone: MediaQueryList | null = null;
  /** A file the musician is being asked about; one at a time, so a tool can't queue up dialogs. */
  #exporting = false;
  #picking = false;
  /** What the tool was last told about My files (init's myFiles, then "my-files" input). */
  #myFiles = false;
  /** Whether the tool was told it can have each instrument written apart (init's mediaParts, or "media-parts" input). */
  #partsTold = false;
  /** While the sound check runs, the tool's own microphone would hear the chirps; hold its attacks back. */
  #calibrating: AbortController | null = null;
  /** The musician put the headphones back on after holding one side to the microphone. */
  #checkReady: (() => void) | null = null;
  /** The app's level meter (LevelMeter.tsx): the microphone's level, as the tool gets it. */
  #levelListeners = new Set<(level: number) => void>();
  /** A new latency measured anywhere on this device reaches a running tool that listens. */
  #stopLatencyWatch = onLatencyChange((latency) => {
    if (!this.#options.tool.manifest.permissions.includes("microphone")) return;
    if (this.#ready && this.#status === "running")
      this.#post({
        type: "input",
        event: { kind: "latency", ms: latency?.latencyMs ?? 0 },
      });
  });

  /** Settings › Instrument sounds changed: a running tool's instruments change over as they next play. */
  #stopSoundsWatch = onInstrumentSoundsChange((sounds) => {
    if (this.#ready && this.#status === "running")
      this.#post({ type: "input", event: { kind: "sounds", sounds } });
  });

  /**
   * The speakers or headphones in use changed, or a tool measured their timing: every running tool's
   * clock uses the new offset at once (lab.timing).
   */
  #stopOutputWatch = onOutputChange((change) => {
    if (change === "maybe-device") outputMayHaveChanged();
    this.#sendOutput();
  });

  /**
   * Whether any microphone is open on the app page reaches the tool, whose SDK sets the iPhone's
   * shared audio session to match and resumes its sound (services/sound/audio-session.ts).
   */
  #stopCaptureWatch = onCaptureChange((on) => {
    if (this.#ready && this.#status !== "stopped")
      this.#post({ type: "input", event: { kind: "capture", on } });
  });

  constructor(options: SandboxOptions) {
    this.#options = {
      watchdog: { intervalMs: 1_000, timeoutMs: 4_000 },
      bootTimeoutMs: 15_000,
      ...options,
    };
    const { tool, sandboxOrigin, container } = this.#options;

    this.#src = sandboxAddress(
      new URL(sandboxPage(sandboxOrigin), sandboxOrigin).href,
      this.#options.template,
    );
    window.__toolStart?.(this.#initMessage());
    // Started by the page before the app loaded (head-start.ts), or made here.
    const early = window.__headStart
      ? takeHeadStart(this.#initMessage(), container)
      : null;
    const iframe = early?.frame ?? document.createElement("iframe");
    // allow-scripts only: an opaque origin with no same-origin access, forms, popups, modals
    // or top-level navigation.
    iframe.setAttribute("sandbox", "allow-scripts");
    // No microphone or MIDI delegation: browsers refuse capture in opaque-origin frames anyway.
    // The app listens on the tool's behalf (see InputBroker) and sends only musical events.
    // In the iPhone app (M12) the frame is allowed the microphone policy for one reason: WebKit reads the
    // frame's navigator.audioSession (the SDK sets "playback") only where that policy allows, and only
    // a "playback" session plays on with the screen locked. It still can't open a microphone:
    // CapacitorView.swift's MainFrameGuard refuses every capture request from a frame.
    iframe.setAttribute(
      "allow",
      IS_NATIVE && lockScreenSound() ? "autoplay; microphone *" : "autoplay",
    );
    iframe.referrerPolicy = "no-referrer";
    iframe.title = tool.manifest.title;
    iframe.className = styles["tool-iframe"] ?? "tool-iframe";
    if (early) iframe.removeAttribute("style");
    iframe.dataset.testid = "tool-iframe";
    this.#iframe = iframe;

    window.addEventListener("message", this.#onMessage);
    window.addEventListener("visibilitychange", this.#onVisible);
    // Listeners go on before src is set, so the first load event is always the sandbox page.
    iframe.addEventListener("load", this.#onLoad);
    if (!early) {
      iframe.src = this.#src;
      container.appendChild(iframe);
    }
    // The same window for the frame's whole life, also once the page has taken the frame out.
    this.#frameWindow = iframe.contentWindow;

    this.#startBootTimer();
    if (early) {
      this.#loads = early.loads;
      this.#ready = true;
      this.#useSwipes(early.port);
      this.#initMyFiles();
      this.#afterInit();
      // What the tool said meanwhile, once the page has this controller.
      queueMicrotask(() => {
        // Told it was kept, so not answered again: the tool's page knows no request by this number.
        if (early.saved)
          this.#receive(
            {
              type: "request",
              id: SAVED_EARLY_ID,
              method: "storage.save",
              params: early.saved.data,
            },
            "null",
          );
        for (const { data, origin } of early.messages)
          this.#receive(data, origin);
        this.setTheme(this.#options.theme);
        this.#sendOutput();
      });
    }
  }

  /** Everything the tool is told as it starts. */
  #initMessage(): Extract<HostToSandbox, { type: "init" }> {
    return {
      type: "init",
      tool: this.#options.tool,
      theme: this.#options.theme,
      ...this.#presetSettings(),
      ...this.#defaultSettings(),
      ...this.#review(),
      ...this.#inputLatency(),
      output: outputForTool(),
      ...(this.#options.tool.manifest.excerpt && this.#options.excerpt
        ? { excerpt: this.#options.excerpt }
        : {}),
      ...(this.#options.panel
        ? {
            panel: true,
            phone:
              typeof matchMedia === "function" &&
              matchMedia(PANEL_PHONE).matches,
          }
        : {}),
      // The lock screen names the tool, and its Pause stops it (the iPhone app, M12).
      ...(IS_NATIVE && lockScreenSound() ? { lockScreen: true } : {}),
      ...(this.#options.analyzeMedia ? { mediaAnalyze: true } : {}),
      // lab.media.offer's `open` and `link`, the recording state and stop-recording (Song Studio 2).
      mediaOpen: true,
      ...(this.#options.mediaLink ? { mediaLink: true } : {}),
      ...(this.#options.transcribeMedia ? { mediaLines: true } : {}),
      ...(this.#hearsParts()
        ? {
            mediaParts: true,
            ...(this.#options.mediaModels?.().length
              ? { mediaModels: [...this.#options.mediaModels()] }
              : {}),
            ...(this.#options.mediaNotesBy?.()
              ? { mediaNotesBy: this.#options.mediaNotesBy()! }
              : {}),
            ...(this.#options.mediaPiano?.() ? { mediaPiano: true } : {}),
          }
        : {}),
      ...(this.#options.carryOn ? { mediaCarryOn: true } : {}),
      ...(this.#options.openPassage ? { pickPassage: true } : {}),
      ...(this.#options.pickFile?.available() ? { myFiles: true } : {}),
      // Headset and lock-screen Play and Stop through the browser (pass 3 H2); the phone app has its own.
      ...(IS_NATIVE ? {} : { mediaSession: true }),
      ...(Object.keys(instrumentSounds()).length
        ? { sounds: { ...instrumentSounds() } }
        : {}),
    };
  }

  /** Whether this tool may have each instrument written apart, as far as the app knows now. */
  #hearsParts(): boolean {
    const { transcribeMedia, partsMedia } = this.#options;
    return Boolean(
      transcribeMedia &&
      (typeof partsMedia === "function" ? partsMedia() : partsMedia),
    );
  }

  /** The sandbox is ready: start the tool, once what its defaults wait for is there. */
  #startWhenSettled() {
    if (this.#ready || this.#held) return;
    const settled = this.#options.startAfter?.();
    if (!settled) return this.#init();
    this.#held = true;
    // The sandbox did start: its limit is over.
    window.clearTimeout(this.#bootTimer);
    void settled.then(() => {
      this.#held = false;
      if (this.#status === "booting") this.#init();
    });
  }

  #init() {
    this.#ready = true;
    this.#initMyFiles();
    this.#partsTold = this.#hearsParts();
    this.#post(this.#initMessage());
    this.#afterInit();
  }

  #afterInit() {
    // A microphone already open on the page (another tool's, the tuner popup): play-and-record.
    if (isCapturing())
      this.#post({ type: "input", event: { kind: "capture", on: true } });
    this.#startWatchdog();
  }

  #startBootTimer() {
    window.clearTimeout(this.#bootTimer);
    const due = performance.now() + this.#options.bootTimeoutMs;
    this.#bootTimer = window.setTimeout(() => {
      if (!this.#ready && this.#status === "booting") {
        // Out of sight, or suspended with the app until long after it was due: that time doesn't count.
        if (
          document.visibilityState === "hidden" ||
          performance.now() > due + BOOT_LATE_MS
        )
          return this.#startBootTimer();
        this.#halt(
          "unavailable",
          didNotStartReason(this.#options.sandboxOrigin),
        );
      }
    }, this.#options.bootTimeoutMs);
    this.#timers.push(this.#bootTimer);
  }

  /** Back in view while still starting: a fresh limit, as nothing loads while a phone's app is away. */
  #onVisible = () => {
    if (
      document.visibilityState === "visible" &&
      !this.#ready &&
      this.#status === "booting"
    )
      this.#startBootTimer();
  };

  /**
   * The sandbox page loaded but never said ready (READY_AFTER_LOAD_MS): load it once more. No tool code has
   * run yet (it comes with "init", after ready), so this is the same as a first start.
   */
  #retryStart() {
    if (this.#ready || this.#held || this.#status !== "booting") return;
    if (this.#retried) return;
    this.#retried = true;
    this.#loads = 0;
    this.#startBootTimer();
    // With the whole SDK this time, as an address that differs only after its # wouldn't load the page again.
    this.#iframe.src = sandboxAddress(this.#src.replace(/#.*/, ""));
  }

  get status() {
    return this.#status;
  }

  /**
   * The phone needed the sound (a call, Siri, an alarm; ToolFrame, phone app plan M7): the tool stops as if
   * its Stop were pressed (the SDK's interruptions.ts). Sandboxes from before it drop the message.
   */
  interrupt() {
    if (this.#ready && this.#status === "running")
      this.#post({ type: "input", event: { kind: "interrupted" } });
  }

  /**
   * Headphones or AirPods went away (ToolFrame, phone app plan M12): with the screen locked the SDK then
   * plays on from the speaker rather than taking iOS's pause for the lock screen's Pause (lock-screen.ts).
   * Sandboxes from before it drop the message.
   */
  routeLost() {
    if (IS_NATIVE && this.#ready && this.#status === "running")
      this.#post({ type: "input", event: { kind: "route-lost" } });
  }

  /** Tell a tool with "media" (or the older "audio") permission what the app's media player is doing. */
  sendMediaState(state: MediaState) {
    if (!this.#ready || this.#status !== "running") return;
    const permissions = this.#options.tool.manifest.permissions;
    if (permissions.includes("media"))
      this.#post({ type: "input", event: { kind: "media", state } });
    if (permissions.includes("audio"))
      this.#post({
        type: "input",
        event: { kind: "audio", state: audioStateOf(state) },
      });
  }

  /** Tell a tool with "record" permission what the app's take recorder and player are doing. */
  sendTakesState(state: TakesState) {
    if (!this.#options.tool.manifest.permissions.includes("record")) return;
    if (this.#ready && this.#status === "running")
      this.#post({ type: "input", event: { kind: "takes", state } });
  }

  /** Tell a tool with "record" permission what the app's looper is doing. */
  sendLooperState(state: LooperState) {
    if (!this.#options.tool.manifest.permissions.includes("record")) return;
    if (this.#ready && this.#status === "running")
      this.#post({ type: "input", event: { kind: "looper", state } });
  }

  /** Tell the tool whether My files can be chosen from now (a folder was picked, or let go). */
  sendMyFiles(available: boolean) {
    if (!this.#options.pickFile || available === this.#myFiles) return;
    // After init (which told it then), whether or not the tool has finished loading.
    if (
      this.#ready &&
      (this.#status === "running" || this.#status === "booting")
    ) {
      this.#myFiles = available;
      this.#post({ type: "input", event: { kind: "my-files", available } });
    }
  }

  /**
   * The Worker's answer on writing each instrument apart is in (ToolFrame). A tool that started without it, as on
   * a slow connection, hears of it now.
   */
  sendMediaParts() {
    if (this.#partsTold || !this.#ready || !this.#hearsParts()) return;
    if (this.#status !== "running" && this.#status !== "booting") return;
    this.#partsTold = true;
    const notesBy = this.#options.mediaNotesBy?.();
    this.#post({
      type: "input",
      event: {
        kind: "media-parts",
        ...(notesBy ? { notesBy } : {}),
        ...(this.#options.mediaPiano?.() ? { piano: true } : {}),
      },
    });
  }

  /**
   * Give the tool one file for its `<input type="file" id={input}>`, as if it had been picked there. Only for the
   * app's own templates, after a press on that file in My files (files/opening/open-in.ts). False when the tool didn't
   * say it took it: a sandbox from before "open-file" drops the message.
   */
  async openFile(file: File, input: string): Promise<boolean> {
    if (file.size > FILE_PICK_MAX_BYTES) return false;
    const bytes = new Uint8Array(await file.arrayBuffer());
    if (!this.#ready || this.#status !== "running") return false;
    // One at a time: a newer file takes the place of one not answered for.
    this.#opening?.done(false);
    const id = ++this.#openFileId;
    return new Promise((resolve) => {
      const done = (ok: boolean) => {
        window.clearTimeout(timer);
        this.#opening = null;
        resolve(ok);
      };
      const timer = window.setTimeout(() => done(false), OPEN_FILE_ANSWER_MS);
      this.#opening = { id, done };
      this.#post({
        type: "input",
        event: {
          kind: "open-file",
          id,
          input,
          name: file.name,
          type: file.type,
          bytes,
          modified: file.lastModified,
        },
      });
    });
  }

  /** Tell the tool it is (or no longer is) shown full page, e.g. after the app's Exit button. */
  sendView(fullPage: boolean) {
    if (this.#ready && this.#status === "running")
      this.#post({ type: "input", event: { kind: "view", fullPage } });
  }

  /** Phones: open or close the tool's settings panel (the bar's Settings button). */
  sendPanel(open: boolean) {
    if (this.#ready && this.#status === "running")
      this.#post({
        type: "input",
        event: { kind: "panel", open, phone: this.#phone?.matches ?? false },
      });
  }

  /** Tell the tool whether the app's window is phone-sized, now and whenever that changes (rotating, resizing). */
  #watchPhone() {
    if (!this.#options.panel || this.#phone || typeof matchMedia !== "function")
      return;
    this.#phone = matchMedia(PANEL_PHONE);
    this.#phone.addEventListener("change", this.#onPhone);
    this.#onPhone();
  }
  #onPhone = () => this.sendPanel(false);

  /** Tell a tool with "video" permission what the embedded video player is doing. */
  sendVideoState(state: VideoState) {
    if (!this.#options.tool.manifest.permissions.includes("video")) return;
    if (this.#ready && this.#status === "running")
      this.#post({ type: "input", event: { kind: "video", state } });
  }

  /** Hear the microphone's level (0–1, about 40 times a second) while it's open. Returns a cleanup. */
  onLevel(listener: (level: number) => void): () => void {
    this.#levelListeners.add(listener);
    return () => {
      this.#levelListeners.delete(listener);
    };
  }

  /** Pass a shortcut key (Space, K, 1–9) pressed on the page to the tool. False when it isn't running. */
  pressKey(key: ShortcutKey): boolean {
    if (!this.#ready || this.#status !== "running") return false;
    this.#post({ type: "key", key });
    return true;
  }

  /** Pass a computer-keyboard piano key going down or up on the page to the tool. False when it isn't running. */
  pressPianoKey(code: PianoKeyCode, key: string, down: boolean): boolean {
    if (!this.#ready || this.#status !== "running") return false;
    this.#post({ type: "piano-key", code, key, down });
    return true;
  }

  setTheme(theme: Theme) {
    this.#options.theme = theme;
    if (this.#ready) this.#post({ type: "theme", theme });
  }

  /** Stop listening to the microphone or MIDI for this tool (the user's stop button). */
  stopInput(source: InputSource) {
    if (source === "microphone") this.#calibrating?.abort();
    this.#input?.stop(source, "Stopped by you.");
  }

  #snapshotId = 0;
  #snapshots = new Map<
    number,
    { resolve: (image: string) => void; reject: (error: Error) => void }
  >();

  /**
   * A picture of the running tool's page as a JPEG data: URL (the card image of a tool built with AI),
   * drawn by the sandbox itself. Rejects if the tool isn't running, the sandbox can't draw it, or it
   * takes too long (a sandbox from before this asks for nothing back).
   */
  snapshot(width: number, height: number, timeoutMs = 10_000): Promise<string> {
    if (!this.#ready || this.#status !== "running")
      return Promise.reject(new Error("The tool isn't running."));
    const id = ++this.#snapshotId;
    return new Promise((resolve, reject) => {
      const timer = window.setTimeout(() => {
        this.#snapshots.delete(id);
        reject(new Error("The picture took too long."));
      }, timeoutMs);
      this.#snapshots.set(id, {
        resolve: (image) => {
          window.clearTimeout(timer);
          resolve(image);
        },
        reject: (error) => {
          window.clearTimeout(timer);
          reject(error);
        },
      });
      this.#post({ type: "snapshot", id, width, height });
    });
  }

  /**
   * Stop the tool. Initiated by the app, so it emits no status event. `lastSave` false: what it still had to save
   * is dropped (Reset), also when it is disposed again.
   */
  dispose({ lastSave = true } = {}) {
    if (!lastSave) this.#dropLastSave = true;
    this.#phone?.removeEventListener("change", this.#onPhone);
    this.#teardown();
    if (this.#status === "booting" || this.#status === "running")
      this.#status = "stopped";
  }

  // ---------- internals ----------

  #setStatus(status: SandboxStatus, reason?: string) {
    if (this.#status === status) return;
    this.#status = status;
    this.#options.onEvent({ kind: "status", status, reason });
  }

  #teardown() {
    this.#swipes?.close();
    window.clearTimeout(this.#sizeTimer);
    this.#sizeTimer = 0;
    this.#sizeLate = null;
    // Closing a tool always stops listening for it.
    this.#calibrating?.abort();
    this.#stopLatencyWatch();
    this.#stopOutputWatch();
    this.#stopSoundsWatch();
    this.#stopCaptureWatch();
    this.#input?.dispose();
    this.#input = null;
    for (const waiting of this.#snapshots.values())
      waiting.reject(new Error("The tool closed."));
    this.#snapshots.clear();
    window.removeEventListener("message", this.#onMessage);
    window.removeEventListener("visibilitychange", this.#onVisible);
    this.#iframe.removeEventListener("load", this.#onLoad);
    for (const timer of this.#timers) {
      window.clearTimeout(timer);
      window.clearInterval(timer);
    }
    this.#timers = [];
    if (!this.#dropLastSave) this.#acceptLastSave();
    // Removing the iframe destroys its browsing context, including a frozen or navigated page.
    this.#iframe.remove();
  }

  /**
   * lab.save waits up to a moment to merge quick saves, and sends what's waiting as the tool's page is
   * hidden (C1, T-4). Closing the tool hides it, so that last save comes after the frame left the
   * page: it still lands, for a second after. Only a save; nothing is answered.
   */
  #keepLastSave(event: MessageEvent<unknown>) {
    if (!this.#ready || event.origin !== "null") return;
    const parsed = SandboxToHostSchema.safeParse(event.data);
    if (
      !parsed.success ||
      parsed.data.type !== "request" ||
      parsed.data.method !== "storage.save" ||
      jsonByteLength(parsed.data.params) > LIMITS.stateBytes
    )
      return;
    const storageKey =
      this.#options.storageKey ?? this.#options.tool.manifest.id;
    void this.#options.progress
      .save(storageKey, parsed.data.params ?? null)
      .catch((error: unknown) => {
        if (isProgressStoreError(error)) tellSaveFailed();
      });
  }

  /** After teardown: the frame's last save (see #keepLastSave). */
  #acceptLastSave() {
    const source = this.#frameWindow;
    if (!source || !this.#ready) return;
    const onLast = (event: MessageEvent<unknown>) => {
      if (event.source === source) this.#keepLastSave(event);
    };
    window.addEventListener("message", onLast);
    window.setTimeout(
      () => window.removeEventListener("message", onLast),
      1_000,
    );
  }

  /**
   * The automatic sound check (sound-check.ts): before a tool that judges timing starts listening, from the
   * app's Check again, and from the tool's lab.mic.calibrate() and lab.timing.measure(). The listening sign
   * shows, and the tool's own attacks are held back so it doesn't react to the chirps. What it measures is
   * saved for the device and sent to the tool at once.
   */
  async checkSound() {
    if (this.#calibrating) throw new Error("Already measuring.");
    const calibrating = new AbortController();
    this.#calibrating = calibrating;
    const tell = (
      state: SoundCheckState | { kind: "failed"; message: string } | null,
    ) => this.#options.onEvent({ kind: "sound-check", state });
    this.#options.onEvent({
      kind: "input",
      source: "microphone",
      active: true,
    });
    try {
      const result = await runSoundCheck({
        signal: calibrating.signal,
        broker: this.#input,
        onState: tell,
        // Time to put the headphones back on: their press, or a few seconds.
        ready: () =>
          new Promise<void>((resolve) => {
            const done = () => {
              window.clearTimeout(timer);
              resolve();
            };
            const timer = window.setTimeout(done, 8_000);
            this.#checkReady = done;
            calibrating.signal.addEventListener("abort", done, { once: true });
          }),
      });
      tell(result.ok ? null : { kind: "failed", message: result.message });
      return result;
    } catch (error) {
      tell(
        calibrating.signal.aborted
          ? null
          : { kind: "failed", message: (error as Error).message },
      );
      throw error;
    } finally {
      this.#calibrating = null;
      this.#checkReady = null;
      if (this.#status !== "stopped")
        this.#options.onEvent({
          kind: "input",
          source: "microphone",
          active: this.#input?.listening.microphone ?? false,
        });
    }
  }

  /** The musician pressed Skip: the tool starts on the device's own figures, and isn't asked again for a week. */
  skipSoundCheck() {
    if (!this.#calibrating) return;
    skipSoundCheck();
    this.#calibrating.abort();
  }

  /** The headphones are back on: start the tool now. */
  soundCheckReady() {
    this.#checkReady?.();
  }

  #sendOutput() {
    if (this.#ready && this.#status === "running")
      this.#post({
        type: "input",
        event: { kind: "output", output: outputForTool() },
      });
  }

  #halt(status: SandboxStatus, reason?: string) {
    this.#teardown();
    this.#setStatus(status, reason);
  }

  /**
   * The musician just pressed or typed in the tool: the press or key activates this page too (user
   * activation v2) and leaves focus in the tool's frame. A press on the app itself (opening the tool)
   * doesn't count, so a tool can't open tabs, take recordings or load a video site by itself.
   */
  #pressedInTool() {
    const activation = (
      navigator as Navigator & { userActivation?: { isActive: boolean } }
    ).userActivation;
    return (
      (activation ? activation.isActive : true) &&
      document.activeElement === this.#iframe
    );
  }

  #initMyFiles() {
    this.#myFiles = Boolean(this.#options.pickFile?.available());
    return this.#myFiles;
  }

  #post(message: HostToSandbox) {
    // An opaque-origin frame can only be addressed with "*". We halt the frame as soon as it
    // navigates, so messages never go to a page other than the sandbox.
    const target = this.#iframe.contentWindow;
    if (!target) return;
    // Transfer a private port at startup, before tool code runs. Ordinary messages from
    // a tool cannot trigger navigation. Older sandboxes simply ignore the port.
    if (
      message.type === "init" &&
      this.#options.onSwipe &&
      navigator.maxTouchPoints > 0
    ) {
      const channel = new MessageChannel();
      this.#useSwipes(channel.port1);
      target.postMessage(message, "*", [channel.port2]);
      return;
    }
    target.postMessage(message, "*");
  }

  #useSwipes(port: MessagePort | null) {
    if (!port) return;
    this.#swipes = port;
    port.onmessage = ({ data }: MessageEvent<unknown>) => {
      if (data === "previous" || data === "next") this.#options.onSwipe?.(data);
    };
  }

  #emit(event: SandboxEvent) {
    this.#events += 1;
    if (this.#events < MAX_EVENTS) this.#options.onEvent(event);
    else if (this.#events === MAX_EVENTS)
      this.#options.onEvent({
        kind: "host",
        level: "warn",
        message: `Stopped showing tool output after ${MAX_EVENTS} messages.`,
      });
  }

  #onLoad = () => {
    this.#loads += 1;
    if (this.#loads > 1) {
      this.#halt(
        "navigated",
        "The tool tried to navigate away from the sandbox and was stopped.",
      );
      return;
    }
    if (this.#options.retryStart !== false && !this.#retried && !this.#ready)
      this.#timers.push(
        window.setTimeout(() => this.#retryStart(), READY_AFTER_LOAD_MS),
      );
  };

  #startWatchdog() {
    const { intervalMs, timeoutMs } = this.#options.watchdog;
    this.#lastPong = performance.now();
    let lastTick = performance.now();
    this.#timers.push(
      window.setInterval(() => {
        const now = performance.now();
        // This page was busy itself (Basic Pitch hearing a recording, say): the tool's answers couldn't
        // be read meanwhile, so don't count that time against it.
        if (now - lastTick > intervalMs * 2) this.#lastPong = now;
        lastTick = now;
        if (now - this.#lastPong > timeoutMs) {
          this.#halt(
            "unresponsive",
            `The tool stopped responding for over ${Math.round(timeoutMs / 1000)} seconds and was stopped.`,
          );
          return;
        }
        this.#post({ type: "ping", id: ++this.#pingId });
      }, intervalMs),
    );
  }

  #allowRequest() {
    const now = performance.now();
    if (now - this.#requestWindow.start > 1_000)
      this.#requestWindow = { start: now, count: 0 };
    this.#requestWindow.count += 1;
    return this.#requestWindow.count <= MAX_REQUESTS_PER_SECOND;
  }

  #messageWindow = { start: 0, count: 0, warned: false };

  /** Whether this message fits the overall budget; past it, messages are dropped unread. */
  #withinBudget() {
    const now = performance.now();
    if (now - this.#messageWindow.start > 1_000)
      this.#messageWindow = {
        start: now,
        count: 0,
        warned: this.#messageWindow.warned,
      };
    this.#messageWindow.count += 1;
    if (this.#messageWindow.count <= MAX_MESSAGES_PER_SECOND) return true;
    if (!this.#messageWindow.warned) {
      this.#messageWindow.warned = true;
      this.#emit({
        kind: "host",
        level: "warn",
        message: `The tool sent more than ${MAX_MESSAGES_PER_SECOND} messages in a second; extra ones are ignored.`,
      });
    }
    return false;
  }

  #onMessage = (event: MessageEvent<unknown>) => {
    if (
      event.source !== this.#iframe.contentWindow ||
      this.#status === "stopped"
    ) {
      // The page took the frame out before closing the tool (a route change): its last save lands.
      if (
        event.source !== null &&
        event.source === this.#frameWindow &&
        !this.#iframe.contentWindow
      )
        this.#keepLastSave(event);
      return;
    }
    this.#receive(event.data, event.origin);
  };

  #receive(data: unknown, origin: string) {
    if (this.#status === "stopped") return;
    // The tool's lifecycle signals always get through (each is cheap to handle), so a flood of other
    // messages can't make a working tool look hung.
    const type = (data as { type?: unknown } | null)?.type;
    if (
      type !== "ready" &&
      type !== "loaded" &&
      type !== "pong" &&
      !this.#withinBudget()
    )
      return;
    if (origin !== "null") {
      this.#halt(
        "unavailable",
        import.meta.env.DEV
          ? `The sandbox is not isolated (origin ${origin}). Check the iframe sandbox attribute.`
          : "Check your internet connection, then press Restart tool.",
      );
      return;
    }

    const parsed = SandboxToHostSchema.safeParse(data);
    if (!parsed.success) {
      this.#invalidMessages += 1;
      if (this.#invalidMessages === 1)
        this.#emit({
          kind: "host",
          level: "warn",
          message: "Ignored a malformed message from the tool.",
        });
      return;
    }
    const message = parsed.data;

    switch (message.type) {
      case "ready":
        this.#startWhenSettled();
        break;
      case "loaded":
        this.#loadedAt ??= performance.now();
        if (this.#status === "booting") this.#setStatus("running");
        this.#watchPhone();
        break;
      case "pong":
        this.#lastPong = performance.now();
        break;
      case "console":
        this.#emit({
          kind: "console",
          level: message.level,
          message: message.message,
        });
        break;
      case "error": {
        const { type: _type, ...rest } = message;
        this.#emit({ kind: "error", ...rest });
        // A throw while starting can leave the tool half drawn: the app offers Restart tool (E-11).
        // A rejected promise is left out: tools often start work that may fail without harm.
        if (
          !this.#startErrorSent &&
          message.source !== "promise" &&
          (this.#loadedAt === null ||
            performance.now() - this.#loadedAt <= START_ERROR_WINDOW_MS)
        ) {
          this.#startErrorSent = true;
          this.#options.onEvent({
            kind: "start-error",
            message: message.message,
          });
        }
        break;
      }
      case "request":
        void this.#handleRequest(message.id, message.method, message.params);
        break;
      case "sound-failed":
        this.#options.onEvent({ kind: "sound-failed" });
        return;
      case "output-offset": {
        // The musician tapped along in the tool: keep it for this output, for every tool. Saving tells
        // the output watchers, this one included, so the tool hears the stored value back. Every tool then
        // goes by it, so not from one that nobody just tapped in, nor with fewer taps than measuring takes.
        const { type: _type, ...measurement } = message;
        if (measurement.taps < MIN_MEASURED_TAPS || !this.#pressedInTool())
          return;
        saveOutputOffset(measurement);
        return;
      }
      case "samples-failed":
        if (this.#samplesFailedSent) return;
        this.#samplesFailedSent = true;
        this.#options.onEvent({ kind: "samples-failed" });
        return;
      case "result":
        // Not counted against the output limit: a long session's last tally is what gets saved, and
        // the message budget already limits how often it can come.
        this.#options.onEvent({ kind: "result", result: message.result });
        break;
      case "snapshot": {
        // Only an answer to a picture we asked for counts.
        const waiting = this.#snapshots.get(message.id);
        if (!waiting) return;
        this.#snapshots.delete(message.id);
        if (message.image) waiting.resolve(message.image);
        else waiting.reject(new Error(message.error ?? "No picture."));
        break;
      }
      case "panel":
        // From the SDK on changes only; the overall message budget limits a tool that posts its own.
        this.#options.onEvent({
          kind: "panel",
          available: message.available,
          settings: message.settings,
          open: message.open,
        });
        break;
      case "activity":
        // Not tool output (the SDK sends these on changes only); the overall message budget limits them.
        this.#options.onEvent({
          kind: "activity",
          source: message.source,
          active: message.active,
          ...(message.held ? { held: true } : {}),
        });
        break;
      case "size": {
        // Not counted as tool output, but rate-limited: a tool could post these itself.
        const now = performance.now();
        if (now - this.#sizeWindow.start > 1_000)
          this.#sizeWindow = { start: now, count: 0 };
        this.#sizeWindow.count += 1;
        if (this.#sizeWindow.count <= MAX_SIZES_PER_SECOND) {
          this.#options.onEvent({ kind: "size", height: message.height });
          break;
        }
        // Over the limit: keep only the newest, and send it when this window ends.
        this.#sizeLate = message.height;
        this.#sizeTimer ||= window.setTimeout(
          () => {
            this.#sizeTimer = 0;
            const height = this.#sizeLate;
            this.#sizeLate = null;
            this.#sizeWindow = { start: performance.now(), count: 1 };
            if (height !== null)
              this.#options.onEvent({ kind: "size", height });
          },
          Math.max(0, this.#sizeWindow.start + 1_000 - now),
        );
        break;
      }
    }
  }

  /** What to bring back, as words (every sandbox reads them) and, when known, with boxes and due dates. */
  #review(): { review?: string[]; reviewItems?: ReviewItem[] } {
    const given = this.#options.review?.slice(0, 30);
    if (!this.#options.tool.manifest.review || !given?.length) return {};
    const review = given.map((entry) =>
      typeof entry === "string" ? entry : entry.item,
    );
    const items = given.filter(
      (entry): entry is ReviewItem => typeof entry !== "string",
    );
    return {
      review,
      ...(items.length === given.length ? { reviewItems: items } : {}),
    };
  }

  /** Preference defaults for the settings the tool declares (only keys it has, checked by the SDK too). */
  #defaultSettings(): { defaults?: SettingValues } {
    const fields = this.#options.tool.manifest.settings;
    const given = this.#options.defaults;
    const wanted = typeof given === "function" ? given() : given;
    if (!wanted || !fields?.length) return {};
    const defaults = Object.fromEntries(
      Object.entries(wanted).filter(([key]) =>
        fields.some((f) => f.key === key),
      ),
    );
    return Object.keys(defaults).length
      ? {
          defaults: resolveSettings(fields, {
            ...resolveSettings(fields),
            ...defaults,
          }),
        }
      : {};
  }

  /** Preset values, checked against the settings the tool declares. */
  #presetSettings(): { settings?: SettingValues } {
    const fields = this.#options.tool.manifest.settings;
    if (!this.#options.settings || !fields?.length) return {};
    return { settings: resolveSettings(fields, this.#options.settings) };
  }

  /** This device's measured microphone latency, for tools that listen. */
  #inputLatency(): { inputLatencyMs?: number } {
    if (!this.#options.tool.manifest.permissions.includes("microphone"))
      return {};
    const latency = loadLatency();
    return latency ? { inputLatencyMs: latency.latencyMs } : {};
  }

  #broker() {
    this.#input ??= new InputBroker(
      (event) => {
        if (event.kind === "level")
          for (const listener of this.#levelListeners) listener(event.value);
        if (this.#calibrating && event.kind === "onset") return;
        if (this.#ready && this.#status === "running")
          this.#post({ type: "input", event });
      },
      (source, active) => {
        this.#options.onEvent({ kind: "input", source, active });
        this.#options.onEvent({ kind: "activity", source, active });
      },
      (source, asking) =>
        this.#options.onEvent({ kind: "input-asking", source, asking }),
      (source) => this.#options.onEvent({ kind: "input-blocked", source }),
      (source) => this.#options.onEvent({ kind: "input-failed", source }),
    );
    return this.#input;
  }

  async #handleRequest(id: number, method: RequestMethod, params: unknown) {
    const respond = (
      ok: boolean,
      result?: unknown,
      error?: string,
      code?: string,
    ) => {
      if (this.#ready && this.#status !== "stopped")
        this.#post({
          type: "response",
          id,
          ok,
          result,
          error,
          ...(code ? { code } : {}),
        });
    };
    if (!onlyStops(method, params) && !this.#allowRequest()) {
      respond(false, undefined, "Too many requests. Try again in a moment.");
      return;
    }
    const toolId = this.#options.tool.manifest.id;
    const storageKey = this.#options.storageKey ?? toolId;
    try {
      if (method === "youtube.player") {
        if (!this.#options.tool.manifest.permissions.includes("youtube")) {
          return respond(
            false,
            undefined,
            'This tool needs "youtube" in its manifest permissions.',
          );
        }
        const parsed = YouTubeRequestSchema.safeParse(params);
        if (!parsed.success)
          return respond(false, undefined, "Invalid YouTube player request.");
        if (parsed.data.action === "hide")
          this.#options.onEvent({ kind: "video", video: null });
        else {
          const { videoId, rate, ...rest } = parsed.data.video;
          // lab.youtube allows speeds up to 16; YouTube offers at most 2.
          const video: Video = {
            ...rest,
            ...(rate === undefined
              ? {}
              : { rate: Math.min(2, Math.max(0.25, rate)) }),
            source: { provider: "youtube", id: videoId },
          };
          this.#options.onEvent({ kind: "video", video });
        }
        return respond(true);
      }
      if (method === "video.player" || method === "video.control") {
        if (!this.#options.tool.manifest.permissions.includes("video")) {
          return respond(
            false,
            undefined,
            'This tool needs "video" in its manifest permissions.',
          );
        }
        if (method === "video.player") {
          const parsed = VideoRequestSchema.safeParse(params);
          if (!parsed.success)
            return respond(false, undefined, "Invalid video player request.");
          const show = parsed.data.action === "show" ? parsed.data : null;
          // Loading connects to the video site, so only for a link the musician just pasted or typed.
          const load = Boolean(show?.load) && this.#pressedInTool();
          this.#options.onEvent({
            kind: "video",
            video: show ? show.video : null,
            ...(load ? { load } : {}),
          });
          return respond(true, load);
        }
        const parsed = VideoControlSchema.safeParse(params);
        if (!parsed.success)
          return respond(false, undefined, "Invalid video control.");
        this.#options.onEvent({ kind: "video-control", command: parsed.data });
        return respond(true);
      }
      if (
        method === "audio.player" ||
        method === "audio.control" ||
        method === "media.player" ||
        method === "media.control"
      ) {
        const audio = method.startsWith("audio.");
        const permission = audio ? "audio" : "media";
        if (!this.#options.tool.manifest.permissions.includes(permission)) {
          return respond(
            false,
            undefined,
            `This tool needs "${permission}" in its manifest permissions.`,
          );
        }
        if (method === "audio.player" || method === "media.player") {
          const parsed = (
            audio ? AudioRequestSchema : MediaRequestSchema
          ).safeParse(params);
          if (!parsed.success)
            return respond(
              false,
              undefined,
              `Invalid ${permission} player request.`,
            );
          const offer =
            parsed.data.action === "show"
              ? {
                  ...parsed.data.offer,
                  ...(audio ? { kind: "audio" as const } : {}),
                }
              : null;
          // Checked before anything else runs: the press's activation lasts about a second in Safari.
          const pressed = Boolean(offer) && this.#pressedInTool();
          this.#options.onEvent({
            kind: "media-offer",
            offer,
            mode: audio ? "audio" : "media",
            ...(pressed ? { pressed } : {}),
          });
          return respond(true);
        }
        const parsed = (
          audio ? AudioControlSchema : MediaControlSchema
        ).safeParse(params);
        if (!parsed.success)
          return respond(false, undefined, `Invalid ${permission} control.`);
        // Checked first, as for the player offer: Safari's activation lasts about a second.
        const pressed =
          (parsed.data.action === "separate" ||
            parsed.data.action === "save-stem" ||
            parsed.data.action === "stored-songs") &&
          this.#pressedInTool();
        // Leaves the page: never by itself.
        if (parsed.data.action === "stored-songs" && !pressed)
          return respond(true, false);
        // Saving a part puts a file on the device: only from a press, and only with "export", as
        // lab.export. Without either it answers false and nothing happens.
        if (
          parsed.data.action === "save-stem" &&
          (!pressed ||
            !this.#options.tool.manifest.permissions.includes("export"))
        )
          return respond(true, false);
        this.#options.onEvent({
          kind: "media-control",
          command: parsed.data,
          ...(pressed ? { pressed } : {}),
        });
        return parsed.data.action === "save-stem"
          ? respond(true, true)
          : respond(true);
      }
      if (method === "media.transcribe") {
        if (!this.#options.tool.manifest.permissions.includes("media")) {
          return respond(
            false,
            undefined,
            'This tool needs "media" in its manifest permissions.',
          );
        }
        const parsed = TranscribeRangeSchema.safeParse(params ?? {});
        if (!parsed.success)
          return respond(
            false,
            undefined,
            "Invalid lab.media.transcribe request.",
          );
        if (!this.#options.transcribeMedia)
          return respond(
            false,
            undefined,
            "Hearing the notes isn't available here.",
          );
        const heard = await this.#options.transcribeMedia(
          parsed.data,
          (fraction) =>
            this.#post({
              type: "input",
              event: { kind: "transcribing", fraction },
            }),
        );
        return respond(true, heard);
      }
      if (method === "media.carry-on") {
        const plan = CarryOnSchema.nullable().safeParse(params ?? null);
        if (!this.#options.carryOn || !plan.success)
          return respond(
            false,
            undefined,
            "Invalid lab.media.carryOn request.",
          );
        this.#options.carryOn(plan.data);
        return respond(true, true);
      }
      if (method === "media.analyze") {
        if (!this.#options.tool.manifest.permissions.includes("media")) {
          return respond(
            false,
            undefined,
            'This tool needs "media" in its manifest permissions.',
          );
        }
        const parsed = AnalyzeRequestSchema.safeParse(params ?? {});
        if (!parsed.success)
          return respond(
            false,
            undefined,
            "Invalid lab.media.analyze request.",
          );
        const analyzer = this.#options.analyzeMedia;
        if (!analyzer)
          return respond(
            false,
            undefined,
            "Finding the chords isn't available here.",
          );
        if (parsed.data.cancel) {
          analyzer.cancel();
          return respond(true, true);
        }
        const { from, to, stem } = parsed.data;
        const analysis = await analyzer.analyze(
          { from, to, stem },
          (fraction) =>
            this.#post({
              type: "input",
              event: { kind: "analysis", fraction },
            }),
        );
        return respond(true, analysis);
      }
      if (method === "file.export") {
        // Checked before anything else runs: the press's activation lasts about a second in Safari.
        const pressed = this.#pressedInTool();
        // Needs "export" in the manifest; the app decides whether the press saves at once (saveFile).
        if (!this.#options.tool.manifest.permissions.includes("export")) {
          return respond(
            false,
            undefined,
            'This tool needs "export" in its manifest permissions to save files.',
          );
        }
        const prepared = prepareExport(params);
        if (!prepared.ok) return respond(false, undefined, prepared.error);
        if (!this.#options.saveFile)
          return respond(
            false,
            undefined,
            "Saving files isn't available here.",
          );
        if (this.#exporting)
          return respond(
            false,
            undefined,
            "Already asking to save a file. Wait for the musician to answer.",
          );
        this.#exporting = true;
        try {
          const saved = await this.#options.saveFile(prepared.file, pressed);
          const result: ExportResult = {
            saved: saved && this.#status !== "stopped",
            name: prepared.file.name,
          };
          return respond(true, result);
        } finally {
          this.#exporting = false;
        }
      }
      if (method === "takes") {
        if (!this.#options.tool.manifest.permissions.includes("record")) {
          return respond(
            false,
            undefined,
            'This tool needs "record" in its manifest permissions to use lab.takes.',
          );
        }
        const parsed = TakesRequestSchema.safeParse(params);
        if (!parsed.success)
          return respond(false, undefined, "Invalid lab.takes request.");
        if (!this.#options.takes)
          return respond(
            false,
            undefined,
            "Recording takes isn't available here.",
          );
        // A press inside the tool activates this page too (user activation v2) and leaves focus in the
        // tool's frame; a press on the app itself (opening the tool) doesn't count.
        const pressed = this.#pressedInTool();
        const result = await this.#options.takes.handle(parsed.data, pressed);
        return respond(true, result ?? null);
      }
      if (method === "link.open") {
        const parsed = LinkOpenRequestSchema.safeParse(params);
        const link = parsed.success ? openableLink(parsed.data.url) : null;
        if (!link)
          return respond(
            false,
            undefined,
            "lab.openLink opens only a YouTube, TikTok or Instagram search or video link.",
          );
        if (
          !mayOpenLink(this.#options.tool.manifest.permissions, link.provider)
        )
          return respond(
            false,
            undefined,
            'This tool needs "video" (or "youtube", for YouTube) in its manifest permissions to use lab.openLink.',
          );
        // Only after a press in the tool, so a tool can't open tabs by itself.
        const pressed = this.#pressedInTool();
        if (!pressed) return respond(true, false);
        if (IS_NATIVE) {
          // The apps' web view can't open tabs: the video site's own app, or else the browser.
          void import("../native/video-link").then(({ openVideoLink }) =>
            openVideoLink(link.url),
          );
        } else {
          // noopener: the new tab gets no handle on the app (window.open then returns null).
          window.open(link.url, "_blank", "noopener,noreferrer");
        }
        return respond(true, true);
      }
      if (method === "tool.open") {
        const parsed = ToolOpenRequestSchema.safeParse(params);
        if (!parsed.success)
          return respond(false, undefined, "Invalid lab.openTool request.");
        const opener = this.#options.openTool;
        const can = opener?.can(parsed.data.file) ?? false;
        if (parsed.data.check || !can) return respond(true, can);
        // Only after a press in the tool, so a tool can't leave the page by itself.
        if (!this.#pressedInTool()) return respond(true, false);
        opener!.open(parsed.data.file, parsed.data.settings);
        return respond(true, true);
      }
      if (method === "file.opened") {
        const parsed = FileOpenedSchema.safeParse(params);
        if (!parsed.success || parsed.data.id !== this.#opening?.id)
          return respond(false, undefined, "No file was given.");
        this.#opening.done(parsed.data.ok);
        return respond(true);
      }
      if (method === "file.pick") {
        // Checked first: the press's activation lasts about a second in Safari.
        const pressed = this.#pressedInTool();
        const parsed = FilePickRequestSchema.safeParse(params ?? {});
        if (!parsed.success)
          return respond(false, undefined, "Invalid lab.files.pick request.");
        const picker = this.#options.pickFile;
        if (!picker)
          return respond(false, undefined, "Files can't be opened here.");
        // Only after a press in the tool, so a tool can't put up a chooser by itself.
        if (!pressed)
          return respond(
            false,
            undefined,
            "lab.files.pick opens the chooser only from a press in the tool.",
          );
        if (this.#picking)
          return respond(
            false,
            undefined,
            "Already asking for a file. Wait for the musician to pick one.",
          );
        this.#picking = true;
        try {
          const picked = await picker.pick(parsed.data.accept);
          if (!picked) return respond(true, null);
          if (picked.file.size > FILE_PICK_MAX_BYTES)
            return respond(
              false,
              undefined,
              `“${picked.file.name}” is too big to open in a tool (over ${Math.round(FILE_PICK_MAX_BYTES / 1_000_000)} MB).`,
            );
          const result: FilePickResult = {
            name: picked.file.name || "File",
            type: picked.file.type,
            bytes: new Uint8Array(await picked.file.arrayBuffer()),
            modified: picked.file.lastModified,
            from: picked.from,
          };
          return respond(true, result);
        } finally {
          this.#picking = false;
        }
      }
      if (method === "excerpt.open") {
        const parsed = ExcerptOpenRequestSchema.safeParse(params);
        const open = this.#options.openPassage;
        if (!parsed.success || !open)
          return respond(false, undefined, "Files can't be opened here.");
        await open(parsed.data.file);
        return respond(true);
      }
      if (method === "view") {
        const parsed = ViewRequestSchema.safeParse(params);
        if (!parsed.success)
          return respond(false, undefined, "Invalid lab.view request.");
        if (!this.#options.fullPage) return respond(true, false);
        if (!parsed.data.fullPage)
          return respond(true, this.#options.fullPage(false));
        // Only after a press in the tool, so a tool can't take over the window by itself.
        const pressed = this.#pressedInTool();
        return respond(true, pressed ? this.#options.fullPage(true) : false);
      }
      if (method === "looper") {
        if (!this.#options.tool.manifest.permissions.includes("record")) {
          return respond(
            false,
            undefined,
            'This tool needs "record" in its manifest permissions to use lab.looper.',
          );
        }
        const parsed = LooperRequestSchema.safeParse(params);
        if (!parsed.success)
          return respond(false, undefined, "Invalid lab.looper request.");
        if (!this.#options.looper)
          return respond(false, undefined, "The looper isn't available here.");
        // As for takes: a press inside the tool, with focus still in its frame.
        const pressed = this.#pressedInTool();
        const result = await this.#options.looper.handle(parsed.data, pressed);
        return respond(true, result ?? null);
      }
      if (method === "input.start" || method === "input.stop") {
        const parsed = InputRequestSchema.safeParse(params);
        if (!parsed.success)
          return respond(false, undefined, "Unknown input source.");
        const { source } = parsed.data;
        // Only for sources the tool declared up front, which the app shows to the user.
        if (!this.#options.tool.manifest.permissions.includes(source)) {
          return respond(
            false,
            undefined,
            `This tool needs "${source}" in its manifest permissions.`,
          );
        }
        if (method === "input.stop") {
          if (source === "microphone") this.#calibrating?.abort();
          this.#input?.stop(source);
          return respond(true);
        }
        await this.#broker().start(source, parsed.data.chords);
        // A tool that judges when a note was played waits for the sound check, once for each speaker or
        // pair of headphones. Nothing it finds, or doesn't, keeps the tool from starting.
        if (
          source === "microphone" &&
          !parsed.data.chords &&
          !this.#calibrating &&
          judgesTiming(this.#options.tool.html) &&
          needsSoundCheck(await refreshOutput()) &&
          // Closed, or told to stop listening, while the output was looked up.
          this.#input?.listening.microphone
        )
          await this.checkSound().catch(() => undefined);
        return respond(true);
      }
      if (method === "latency.calibrate") {
        // A tool that only takes taps may ask for it too (lab.timing.measure), from a press in it: the app
        // listens to its own chirps, and the tool gets numbers, never what was heard.
        if (
          !this.#options.tool.manifest.permissions.includes("microphone") &&
          !this.#pressedInTool()
        ) {
          return respond(
            false,
            undefined,
            'This tool needs "microphone" in its manifest permissions.',
          );
        }
        if (this.#calibrating)
          return respond(false, undefined, "Already measuring.");
        return respond(true, await this.checkSound());
      }
      if (method === "memory") {
        const parsed = MemoryRequestSchema.safeParse(params);
        if (!parsed.success)
          return respond(
            false,
            undefined,
            `Invalid lab.memory request: ${parsed.error.issues[0]?.message ?? "unknown"}`,
          );
        if (!this.#options.memory)
          return respond(
            false,
            undefined,
            "Keeping things between visits isn't available here.",
          );
        return respond(
          true,
          await handleMemoryRequest(
            this.#options.memory,
            storageKey,
            parsed.data,
          ),
        );
      }
      if (method === "storage.carried") {
        const carried: Record<string, unknown> = {};
        for (const id of this.#options.carriedFrom ?? []) {
          const saved = await this.#options.progress.load(id);
          if (saved !== null) carried[id] = saved;
        }
        return respond(true, carried);
      }
      if (method === "storage.load") {
        respond(
          true,
          await this.#options.progress.load(storageKey, {
            within: LOAD_WITHIN_MS,
          }),
        );
      } else {
        if (jsonByteLength(params) > LIMITS.stateBytes) {
          respond(
            false,
            undefined,
            `Saved data must be at most ${LIMITS.stateBytes} bytes.`,
          );
          return;
        }
        try {
          await this.#options.progress.save(storageKey, params ?? null);
        } catch (error) {
          // Full or blocked storage: said once, in plain words, whether or not the tool catches it (D-6).
          if (isProgressStoreError(error)) tellSaveFailed();
          throw error;
        }
        respond(true);
        // Ask the browser to keep what's saved here (D-5); says so once if it won't.
        void keepDataOnDevice();
      }
    } catch (error) {
      respond(
        false,
        undefined,
        error instanceof Error ? error.message : "Storage failed.",
        // The microphone was refused: the app shows how to turn it back on, so the tool can say less.
        (error as { code?: unknown } | null)?.code === "mic-blocked"
          ? "mic-blocked"
          : undefined,
      );
    }
  }
}
