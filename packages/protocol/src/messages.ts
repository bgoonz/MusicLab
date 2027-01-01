import "./zod-config";
import { z } from "zod";
import { LIMITS, ToolSchema } from "./manifest";
import { ExcerptSchema } from "./media/excerpt";
import { OpenFileEventSchema } from "./storage/file-pick";
import { AudioStateSchema } from "./media/audio";
import { MediaStateSchema } from "./media/media";
import { MediaModelsSchema } from "./media/transcribe";
import { VideoStateSchema } from "./media/video";
import { TakesStateSchema } from "./media/takes";
import { LooperStateSchema } from "./media/looper";
import { InstrumentSoundsSchema } from "./user-settings";
import {
  ReviewItemsSchema,
  ReviewScheduleSchema,
  SessionResultSchema,
  SettingValuesSchema,
} from "./settings";

/**
 * Messages between the host app (parent window) and the sandbox (iframe).
 *
 * The sandbox runs untrusted, AI-written code in the same realm as the bootstrap,
 * so the host must treat every message from the sandbox as untrusted input:
 * validate it with these schemas and never act on anything else.
 */

export const THEMES = ["light", "dark"] as const;
export type Theme = (typeof THEMES)[number];

export const STORAGE_METHODS = [
  "storage.load",
  "storage.save",
  "storage.carried",
] as const;
export type StorageMethod = (typeof STORAGE_METHODS)[number];

/**
 * Requests a tool can make of the host: its storage, musical input the host listens to for it, and
 * measuring this device's microphone latency (the host's sound check plays chirps and listens; needs "microphone", or a press in the tool),
 * saving a file the musician confirms in the app's own dialog ("file.export", see export.ts), and
 * recording and replaying takes in the app ("takes", see takes.ts), the app's looper ("looper", see looper.ts),
 * and the items a tool keeps between visits ("memory", see memory.ts).
 */
export const REQUEST_METHODS = [
  ...STORAGE_METHODS,
  "input.start",
  "input.stop",
  "latency.calibrate",
  "youtube.player",
  "audio.player",
  "audio.control",
  "video.player",
  "video.control",
  "media.player",
  "media.control",
  "media.transcribe",
  "file.export",
  "takes",
  "looper",
  "memory",
  "view",
  "link.open",
  "tool.open",
  /** After 1.0: only asked of a host whose init says `mediaAnalyze` (transcribe.ts). */
  "media.analyze",
  /** After 1.0: only asked of a host whose init says `pickPassage` (lab.reading.pickPassage). */
  "excerpt.open",
  /** After 1.0: only asked of a host whose init says `myFiles` (lab.files.pick, file-pick.ts). */
  "file.pick",
  /** After 1.0: only asked of a host whose init says `mediaCarryOn` (lab.media.carryOn, transcribe.ts). */
  "media.carry-on",
  /** After 1.0: only sent in answer to an "open-file" input event, which a 1.0 app never sends (file-pick.ts). */
  "file.opened",
] as const;
export type RequestMethod = (typeof REQUEST_METHODS)[number];

/**
 * lab.view: the tool asks the app to show it full page (the tool's frame covers the window, with the
 * app's own Exit button always on top) or to go back. Entering needs a press in the tool.
 */
export const ViewRequestSchema = z.object({ fullPage: z.boolean() });
export type ViewRequest = z.infer<typeof ViewRequestSchema>;

/**
 * lab.openTool / lab.canOpenTool: a built-in template opens its partner template (Staff Reader and Staff
 * Writer) on the same subject, with these settings. `check` only asks whether this page can. The app
 * answers only for built-in templates on their own pages, and opens only after a press in the tool.
 */
export const ToolOpenRequestSchema = z.object({
  file: z.string().min(1).max(80),
  settings: SettingValuesSchema.optional(),
  check: z.boolean().optional(),
});
export type ToolOpenRequest = z.infer<typeof ToolOpenRequestSchema>;

/** lab.reading.pickPassage: a score file the musician chose in the tool, for the app's passage picker to read. */
export const ExcerptOpenRequestSchema = z.object({
  file: z.custom<File>(
    (file) => typeof File !== "undefined" && file instanceof File,
  ),
});

export const INPUT_SOURCES = ["microphone", "midi"] as const;
export type InputSource = (typeof INPUT_SOURCES)[number];
export const InputRequestSchema = z.object({
  source: z.enum(INPUT_SOURCES),
  chords: z.boolean().optional(),
});

/** What the sound comes out of, as far as the app can tell. */
export const OUTPUT_KINDS = [
  "speaker",
  "wired",
  "bluetooth",
  "unknown",
] as const;

/**
 * The sound output in use and the timing offset measured for it (ms between the audio clock and the
 * listener hearing it), kept by the app per output device. No offset until one is measured. The
 * device's name stays in the app: it is often a person's name, and a tool is someone else's code.
 */
export const OutputSchema = z.object({
  kind: z.enum(OUTPUT_KINDS),
  offsetMs: z.number().int().min(-100).max(500).optional(),
  /**
   * The phone's own figure for this route's delay in ms (the iPhone app, from AVAudioSession), used as the
   * starting guess where the browser reports none. Never used once `offsetMs` is measured.
   */
  guessMs: z.number().int().min(0).max(500).optional(),
});
export type Output = z.infer<typeof OutputSchema>;

/**
 * Musical input the host forwards to a tool. Tools never get raw audio: the host listens and
 * sends only these events. `at` is wall-clock time in milliseconds (performance.timeOrigin +
 * performance.now()), which both sides convert to their own audio clock.
 */
export const InputEventSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("chord-pitches"),
    midi: z.array(z.number().int().min(0).max(127)).max(12),
  }),
  z.object({
    kind: z.literal("pitch"),
    hz: z.number().positive().max(20_000),
    clarity: z.number().min(0).max(1),
    at: z.number(),
  }),
  z.object({
    kind: z.literal("onset"),
    level: z.number().min(0).max(1),
    /** How much of the attack is above about 1 kHz (a clap is bright, a marimba note dull). */
    bright: z.number().min(0).max(1).optional(),
    at: z.number(),
  }),
  z.object({ kind: z.literal("level"), value: z.number().min(0).max(1) }),
  z.object({ kind: z.literal("silence"), at: z.number() }),
  z.object({
    kind: z.literal("midi"),
    type: z.enum(["note-on", "note-off"]),
    midi: z.number().int().min(0).max(127),
    velocity: z.number().min(0).max(1),
    channel: z.number().int().min(1).max(16),
    input: z.string().max(200),
    at: z.number(),
  }),
  z.object({
    kind: z.literal("midi-inputs"),
    inputs: z.array(z.string().max(200)).max(64),
  }),
  z.object({
    kind: z.literal("stopped"),
    source: z.enum(INPUT_SOURCES),
    reason: z.string().max(400).optional(),
  }),
  /**
   * Whether the app page has a microphone open right now (for this tool, calibration, the tuner popup,
   * the looper or takes). On an iPhone the whole page shares one audio session, so the tool's SDK must
   * ask for play-and-record while it is, never playback (which turns the microphone off), and resume
   * its sound when it changes. Sandboxes from before it ignore it.
   */
  z.object({ kind: z.literal("capture"), on: z.boolean() }),
  /** This device's microphone latency changed (the musician measured it again): apply it from now on. */
  z.object({ kind: z.literal("latency"), ms: z.number().min(-1000).max(1000) }),
  /** The app's audio player changed (lab.audio, tools with "audio" permission only). */
  z.object({ kind: z.literal("audio"), state: AudioStateSchema }),
  /** The app's media player changed (lab.media, tools with "media" permission only). */
  z.object({ kind: z.literal("media"), state: MediaStateSchema }),
  /** The embedded video player changed (lab.video, tools with "video" permission only). */
  z.object({ kind: z.literal("video"), state: VideoStateSchema }),
  /** The app's take recorder or player changed (lab.takes, tools with "record" permission only). */
  z.object({ kind: z.literal("takes"), state: TakesStateSchema }),
  /** The app's looper changed (lab.looper, tools with "record" permission only). */
  z.object({ kind: z.literal("looper"), state: LooperStateSchema }),
  /** The app showed the tool full page or put it back (its Exit button, Escape, or the tool's own request). */
  z.object({ kind: z.literal("view"), fullPage: z.boolean() }),
  /**
   * The app's Settings button: whether the app's window is phone-sized (the panel is used only then, never
   * because a tool's frame is narrow on a wide screen, beside a video say), and whether to open the panel.
   */
  z.object({ kind: z.literal("panel"), open: z.boolean(), phone: z.boolean() }),
  /**
   * The phone needed the sound (a call, Siri, an alarm; the iPhone app only, phone app plan M7): stop
   * playing, so nothing starts again by itself when it gives the sound back, and the tool's Play is ready.
   * The app stops its own parts (microphone, looper, takes, players) and says why. Sandboxes from before
   * it drop the message; the phone's own interruption still silences them.
   */
  z.object({ kind: z.literal("interrupted") }),
  /**
   * The sound output in use changed, or its stored timing measurement did (lab.timing): the SDK uses the
   * new offset from now on. Sandboxes from before it drop the message and keep the browser's own figure.
   */
  z.object({ kind: z.literal("output"), output: OutputSchema }),
  /**
   * Whether My files can be chosen from now (lab.files.pick, init's `myFiles`): the musician picked or
   * stopped using a folder. Sandboxes from before it drop the message.
   */
  z.object({ kind: z.literal("my-files"), available: z.boolean() }),
  /**
   * lab.media.transcribe takes `instruments` from now (init's `mediaParts`): the Worker's answer came after the tool
   * had started, as on a slow connection. `notesBy` is init's `mediaNotesBy`. Sandboxes from before it drop the message.
   */
  z.object({
    kind: z.literal("media-parts"),
    notesBy: z.string().max(200).optional(),
    /** init's `mediaPiano`. */
    piano: z.boolean().optional(),
  }),
  /**
   * The musician chose other instrument sounds under Settings (init's `sounds`): instruments change over
   * the next time they play. Sandboxes from before it drop the message.
   */
  z.object({ kind: z.literal("sounds"), sounds: InstrumentSoundsSchema }),
  /** The app's "Measure" (its notice after the output changed): the tool opens its tap measurement. */
  z.object({ kind: z.literal("timing-measure") }),
  /**
   * Headphones or AirPods went away (the iPhone app only, phone app plan M12). With the screen locked iOS
   * pauses the tool's sound when they do, as it does for a lock-screen Pause; this tells the two apart, so
   * the sound plays on from the speaker (Bryan's decision of 11 December) instead of the tool stopping.
   * Sandboxes from before it drop the message.
   */
  z.object({ kind: z.literal("route-lost") }),
  /**
   * How far lab.media.analyze has got, 0–1 (tools with "media" permission only), a few times a second
   * while it works. Hosts from before it never send it.
   */
  z.object({ kind: z.literal("analysis"), fraction: z.number().min(0).max(1) }),
  /** The same for lab.media.transcribe, which may run beside it. Hosts from before `mediaLines` never send it. */
  z.object({
    kind: z.literal("transcribing"),
    fraction: z.number().min(0).max(1),
  }),
  OpenFileEventSchema,
]);
export type InputEvent = z.infer<typeof InputEventSchema>;

// ---------- host → sandbox ----------

export const InitMessage = z.object({
  type: z.literal("init"),
  tool: ToolSchema,
  theme: z.enum(THEMES),
  /** Preset values for the tool's declared settings, when the host opens it with some (e.g. from a routine). */
  settings: SettingValuesSchema.optional(),
  /** Starting values from the musician's preferences, used only where nothing else is set. */
  defaults: SettingValuesSchema.optional(),
  /** Items to bring back, from what this drill missed recently (only for tools with "review": true). */
  review: ReviewItemsSchema.optional(),
  /**
   * The same items with their review box and due date (spaced repetition). A separate field, so a
   * sandbox from before it ignores it and still gets `review`.
   */
  reviewItems: ReviewScheduleSchema.optional(),
  /** This device's measured microphone latency in ms (the calibration bar above tools that listen), applied to mic times. */
  inputLatencyMs: z.number().int().min(-500).max(500).optional(),
  /**
   * The sound output in use and its measured timing offset, for beat visuals and tap times (lab.timing).
   * Hosts from before it (the 1.0 phone app) leave it out, and the SDK uses the browser's own figure.
   */
  output: OutputSchema.optional(),
  /** A passage the musician chose, for tools with "excerpt": true. */
  excerpt: ExcerptSchema.optional(),
  /**
   * The app draws a Settings button above the tool, so on a phone the SDK may move the tool's settings and
   * its "How to use" into a panel that button opens (ui/panel.ts). Hosts from before it leave it out, and the
   * settings stay where the tool put them.
   */
  panel: z.boolean().optional(),
  /** With panel: whether the app's window is phone-sized as the tool starts (later changes come as panel input). */
  phone: z.boolean().optional(),
  /**
   * The iPhone app plays a tool's sound on with the screen locked and shows it on the lock screen (phone app
   * plan M12): the SDK names the tool there and takes the lock screen's Pause as the tool's Stop. Hosts from
   * before it, the website and the Android app leave it out, and nothing changes.
   */
  lockScreen: z.boolean().optional(),
  /**
   * The app answers lab.media.analyze (the chord chart's beat analysis, added after the 1.0 phone app).
   * Hosts from before it leave it out; the SDK then never asks, so a request isn't left unanswered.
   */
  mediaAnalyze: z.boolean().optional(),
  /**
   * The app knows lab.media.offer's `open` and `link`, the player's `recording` state and the
   * "stop-recording" control (Song Studio 2). Hosts from before it leave it out and show the player as
   * before; a phone app from before it can run a newer sandbox, so the SDK reads this, not its own age.
   */
  mediaOpen: z.boolean().optional(),
  /** With mediaOpen: open "link" works here (a desktop browser that can record a tab's sound, feature on). */
  mediaLink: z.boolean().optional(),
  /**
   * lab.media.transcribe takes `lines` (a whole song in one go, with the melody and bass decoded on their
   * own) and sends its progress. Hosts from before it leave it out; the SDK then asks a passage at a time.
   */
  mediaLines: z.boolean().optional(),
  /**
   * lab.media.transcribe takes `instruments` and answers each one's notes apart (`parts`): MuScriptor on the app's
   * service when the Worker offers it (from 20 December 2026), or on the developer's own computer in a
   * development build (services/transcription/README.md). Other hosts leave it out.
   */
  mediaParts: z.boolean().optional(),
  /** With mediaParts: the models a musician may choose for a separated song's parts (transcribe.ts). */
  mediaModels: MediaModelsSchema.optional(),
  /** With mediaParts: who writes the notes, to credit beside them. Left out: MuScriptor alone. */
  mediaNotesBy: z.string().max(200).optional(),
  /** With mediaParts: `instruments: ["acoustic_piano"]` alone is a piano playing alone, written better than on the device. */
  mediaPiano: z.boolean().optional(),
  /**
   * The app takes `media.carry-on`: a song still being separated or written down is finished after the musician has
   * gone to another page, and they are told there. Song Studio on its own page only; other hosts leave it out.
   */
  mediaCarryOn: z.boolean().optional(),
  /**
   * The page has a passage picker that takes a file from the tool (lab.reading.pickPassage). Hosts from before
   * it, and pages without a picker, leave it out.
   */
  pickPassage: z.boolean().optional(),
  /**
   * A browser (the website): the SDK takes Play and Stop from headset, remote and lock-screen buttons through
   * `navigator.mediaSession` (sdk/src/timing/remote.ts, pass 3 H2). The phone apps leave it out: they have their own
   * lock-screen controls (lockScreen above), and the 1.0 app knows nothing of it.
   */
  mediaSession: z.boolean().optional(),
  /**
   * The app answers lab.files.pick, with My files to choose from right now (file-pick.ts): the SDK then
   * answers a tool's own `<input type="file">` with the app's chooser, which lists only the files the
   * input's `accept` takes, beside "From this device". Changes later come as a "my-files" input event.
   * Hosts from before it, the phone apps and browsers without My files leave it out: the tool's own
   * chooser opens as before.
   */
  myFiles: z.boolean().optional(),
  /**
   * Instrument id → the sound set the musician chose (Settings › Instrument sounds). Left out, or from
   * hosts before it, every instrument plays its default.
   */
  sounds: InstrumentSoundsSchema.optional(),
});

export const PingMessage = z.object({
  type: z.literal("ping"),
  id: z.number().int(),
});

export const ResponseMessage = z.object({
  type: z.literal("response"),
  id: z.number().int(),
  ok: z.boolean(),
  result: z.unknown().optional(),
  error: z.string().optional(),
  /**
   * Why it failed, when a tool may want to word it differently: "mic-blocked" means the microphone was
   * refused and the app already shows how to turn it back on (added after the 1.0 app, which never sends it).
   */
  code: z.string().max(40).optional(),
});

export const ThemeMessage = z.object({
  type: z.literal("theme"),
  theme: z.enum(THEMES),
});

export const InputMessage = z.object({
  type: z.literal("input"),
  event: InputEventSchema,
});

/**
 * Ask the sandbox for a picture of the tool's page as it looks now (the card image for a tool built
 * with AI). The sandbox draws its own page; the host never sees inside the frame.
 */
export const SnapshotRequestMessage = z.object({
  type: z.literal("snapshot"),
  id: z.number().int(),
  /** Size of the picture in pixels; the page is drawn at its own width and scaled to fit. */
  width: z.number().int().min(64).max(1600),
  height: z.number().int().min(64).max(1600),
});

/**
 * A shortcut key pressed on the app's page while nothing there had focus (Space, K, 1–9, and "?" for the
 * list of the tool's keys, added after the 1.0 app), passed to the tool so it works as if pressed inside it,
 * instead of scrolling the page.
 */
export const KeyMessage = z.object({
  type: z.literal("key"),
  key: z.enum([
    " ",
    "k",
    "K",
    "1",
    "2",
    "3",
    "4",
    "5",
    "6",
    "7",
    "8",
    "9",
    "?",
  ]),
});
export type ShortcutKey = z.infer<typeof KeyMessage>["key"];

/** The number key pressed, "0" to "9", or null. A French keyboard types & on its 1 key: without Shift the key itself counts. */
export function digitKey(event: {
  key: string;
  code?: string;
  shiftKey?: boolean;
}): string | null {
  if (/^\d$/.test(event.key)) return event.key;
  if (event.shiftKey) return null;
  return /^Digit(\d)$/.exec(event.code ?? "")?.[1] ?? null;
}

/** Physical keys of the computer-keyboard piano (`<lab-keyboard>`): A–' and W E T Y U O P play, Z and X move the octave. */
export const PIANO_KEY_CODES = [
  "KeyA",
  "KeyW",
  "KeyS",
  "KeyE",
  "KeyD",
  "KeyF",
  "KeyT",
  "KeyG",
  "KeyY",
  "KeyH",
  "KeyU",
  "KeyJ",
  "KeyK",
  "KeyO",
  "KeyL",
  "KeyP",
  "Semicolon",
  "Quote",
  "KeyZ",
  "KeyX",
] as const;

/**
 * A piano key pressed or let go on the app's page while nothing there had focus, passed to the tool
 * (down and up, so held notes sustain). K travels this way too: the tool plays it, or starts and stops.
 */
export const PianoKeyMessage = z.object({
  type: z.literal("piano-key"),
  code: z.enum(PIANO_KEY_CODES),
  /** The character in the musician's layout ("k"), for the tool's shortcuts. */
  key: z.string().max(4),
  down: z.boolean(),
});
export type PianoKeyCode = (typeof PIANO_KEY_CODES)[number];

export const HostToSandboxSchema = z.discriminatedUnion("type", [
  InitMessage,
  SnapshotRequestMessage,
  PingMessage,
  ResponseMessage,
  ThemeMessage,
  InputMessage,
  KeyMessage,
  PianoKeyMessage,
]);
export type HostToSandbox = z.infer<typeof HostToSandboxSchema>;

// ---------- sandbox → host ----------

const text = z.string().max(LIMITS.logChars);

export const ReadyMessage = z.object({
  type: z.literal("ready"),
  sdkVersion: z.string().max(20),
});

export const LoadedMessage = z.object({
  type: z.literal("loaded"),
});

export const PongMessage = z.object({
  type: z.literal("pong"),
  id: z.number().int(),
});

export const ErrorMessage = z.object({
  type: z.literal("error"),
  source: z.enum(["runtime", "promise", "load"]),
  message: text,
  stack: text.optional(),
  line: z.number().int().optional(),
  column: z.number().int().optional(),
});

export const ConsoleMessage = z.object({
  type: z.literal("console"),
  level: z.enum(["log", "info", "warn", "error", "debug"]),
  message: text,
});

export const RequestMessage = z.object({
  type: z.literal("request"),
  id: z.number().int(),
  method: z.enum(REQUEST_METHODS),
  params: z.unknown().optional(),
});

/** A session result the tool reported with lab.result(). */
export const ResultMessage = z.object({
  type: z.literal("result"),
  result: SessionResultSchema,
});

/** How tall the tool's page is, so the host can let it grow instead of scrolling inside (phones). */
export const SizeMessage = z.object({
  type: z.literal("size"),
  height: z.number().int().min(0).max(100_000),
});

/**
 * The tool started or stopped making music, sent by the SDK (not the tool's own code): "clock" when
 * lab.clock starts or stops, "sound" (active only) when lab.sound plays something. The routine player
 * starts a drill's timer on it. A tool can only report this; the host never acts on it beyond its own
 * timer, and listens to the microphone, MIDI and media players itself.
 */
export const ACTIVITY_SOURCES = ["clock", "sound"] as const;
export type ActivitySource = (typeof ACTIVITY_SOURCES)[number];
export const ActivityMessage = z.object({
  type: z.literal("activity"),
  source: z.enum(ACTIVITY_SOURCES),
  active: z.boolean(),
  /** A drone that goes on sounding, said again every few seconds: nobody need be playing. */
  held: z.boolean().optional(),
});

/** The longest picture a sandbox may send back, as a data: URL. */
export const SNAPSHOT_MAX_CHARS = 600_000;

/** The picture the host asked for, as a JPEG or PNG data: URL, or why there isn't one. */
export const SnapshotMessage = z.object({
  type: z.literal("snapshot"),
  id: z.number().int(),
  image: z
    .string()
    .max(SNAPSHOT_MAX_CHARS)
    .regex(/^data:image\/(jpeg|png);base64,[A-Za-z0-9+/=]+$/)
    .optional(),
  error: z.string().max(400).optional(),
});

/**
 * Phones: whether the tool has a settings panel for the app's Settings button to open (the SDK's, never the
 * tool's own code), whether it holds settings or only "How to use", and whether it is open now.
 */
export const PanelMessage = z.object({
  type: z.literal("panel"),
  available: z.boolean(),
  settings: z.boolean(),
  open: z.boolean(),
});

/**
 * Sound the tool asked for didn't start (sdk/src/sound/sound-recovery.ts), sent by the SDK. The host only
 * counts it, at most once per run of a tool.
 */
export const SoundFailedMessage = z.object({
  type: z.literal("sound-failed"),
});

/**
 * A tool measured this output's timing by itself (lab.timing.begin: tapping along to clicks). The host
 * keeps it for the output device in use, so every tool gets it. `kind` is what they said they were
 * listening on when the app couldn't tell. A host from before it (the 1.0 phone app) drops the message;
 * the tool still uses the measurement until it is closed.
 */
export const OutputOffsetMessage = z.object({
  type: z.literal("output-offset"),
  offsetMs: z.number().int().min(-100).max(500),
  spreadMs: z.number().min(0).max(1000),
  taps: z.number().int().min(0).max(64),
  kind: z.enum(OUTPUT_KINDS),
});

/**
 * Some instrument samples couldn't be fetched, so a synth plays in their place (sdk/src/sound/samples.ts).
 * Sent once per page; the app says so to the musician once.
 */
export const SamplesFailedMessage = z.object({
  type: z.literal("samples-failed"),
});

export const SandboxToHostSchema = z.discriminatedUnion("type", [
  ActivityMessage,
  SoundFailedMessage,
  OutputOffsetMessage,
  SamplesFailedMessage,
  PanelMessage,
  SnapshotMessage,
  ResultMessage,
  SizeMessage,
  ReadyMessage,
  LoadedMessage,
  PongMessage,
  ErrorMessage,
  ConsoleMessage,
  RequestMessage,
]);
export type SandboxToHost = z.infer<typeof SandboxToHostSchema>;
export type SandboxError = z.infer<typeof ErrorMessage>;
export type SandboxConsole = z.infer<typeof ConsoleMessage>;
