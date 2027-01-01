import { msg, t } from "../i18n";
import { takeHanded } from "../files/opening/handed";
import { canPickFromMyFiles, usePickFile } from "../files/opening/pick";
import { openHanded } from "./media/open-handed";
import { useFilesState } from "../files/useFiles";
import { dismissUndo, showUndo } from "../app/interaction/undo-and-retry/undo";
import { createScreenAwake } from "./tool-view/wake-lock";
import { passPageKeys } from "./tool-view/page-keys";
import {
  LOOPER_EMPTY,
  MEDIA_ACCEPT,
  TAKES_IDLE,
  createMemoryBackendInPage,
  settingDefaultsFromPreferences,
  type MemoryBackend,
  type LooperState,
  type Excerpt,
  type ExportFile,
  type ReviewItem,
  type InputSource,
  type MediaControl,
  type MediaOffer,
  type MediaState,
  type VideoState,
  type Permission,
  type SettingValues,
  type TakesState,
  type Theme,
  type Tool,
  type Video,
  type VideoControl,
} from "@practice-lab/protocol";
import { useUserSettings } from "../app/settings/settings";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import { SANDBOX_ORIGIN } from "../config";
import {
  LIVE_SANDBOX_TIMEOUT_MS,
  OFFLINE_SANDBOX_ORIGIN,
  chooseSandboxOrigin,
  liveSandboxFailedThisSession,
  rememberLiveSandboxFailed,
} from "./offline-sandbox";
import { PLACEHOLDER_FADE_MS, stillStarting } from "./tool-view/starting/tool-starting";
import { rememberHeight, rememberedHeight } from "./tool-view/frame-height";
import type { ProgressRepository } from "../services/tools/progress";
import { memoryBackend } from "../services/tools/memory";
import { LeaveWarning } from "../app/frame/leave-warning";
import { useOptionalServices } from "../app/services";
import { guestUser } from "../services/sign-in/auth";
import {
  SandboxController,
  type SandboxEvent,
  type SandboxStatus,
} from "./controller";
import { classes } from "../app/interaction/classes";
import styles from "./ToolFrame.module.css";
import { explainActionError } from "../app/load-state";
import { showNotice } from "../app/interaction/undo-and-retry/undo";
import { resetTool } from "./tool-view/starting/reset-tool";
import { chooseNow } from "./media/choose-now";
import { closedMediaState } from "./media/media-closed";
import { closedVideoState } from "./tool-view/video-closed";
import { tabAudioSupport } from "./media/recording/tab-audio";
import { featureNow } from "../app/features";
import { SoundCheckBar, SoundCheckCover } from "./sound-check/SoundCheck";
import { judgesTaps, judgesTiming, type SoundCheckState } from "./sound-check/sound-check";

import { MicBlocked } from "./sound-check/MicBlocked";
import { SamplesFailed, StartError, StorageNotice } from "./tool-view/starting/ToolTrouble";
import { Interrupted } from "./tool-view/starting/Interrupted";
import {
  INTERRUPTED_NOTE,
  LEFT_SCREEN_NOTE,
  lockScreenSound,
  onPhoneSound,
  pausedByRouteLoss,
  stopsTheTool,
} from "../services/sound/phone-sound";
import { IS_NATIVE } from "../platform";
import {
  addToolForHelp,
  noteToolError,
  removeToolForHelp,
  updateToolForHelp,
} from "../help/context";
import {
  failuresOfOneRun,
  micFailure,
  type Failure,
} from "../services/analytics/failures";
import { useConfirm } from "../app/interaction/dialogs/ConfirmDialog";
import { loadChunk } from "../app/chunk-recovery";
import { downloadBlob } from "../services/files/download";
import {
  createExportGate,
  downloadFile,
  exportPrompt,
  stemSavePrompt,
} from "./save-file";
import type { TakeHost, TakeReference } from "./recording/takes";
import { isAndroid, isAppleMobile } from "./sound-check/midi-support";
import { createLateSettings } from "./tool-view/starting/late-settings";
import { loadAgain } from "./tool-view/starting/load-again";
import type { LooperHost } from "./looper/looper";
import { offerLooperUndo } from "./looper/looper-undo";
import { loadLatency } from "../services/sound/latency";
import { watchTool } from "../services/tools/tool-busy";
import { offersTuner } from "./sound-check/tuner-offer";
import { retiredInto, TEMPLATE_IDS } from "../library/templates/templates";
import { TunerDialog } from "./sound-check/TunerDialog";
import { useFullPage } from "./tool-view/full-page";
import { ToolBar, useBackLeavesFullPage, type ToolBarParts } from "./tool-view/tool-bar";
import { StatusPill, StatusPillButton, StatusPillLabel } from "./tool-view/StatusPill";
import { LevelMeter } from "./sound-check/LevelMeter";
import { Button } from "../ui";

// Loaded only for tools with the "record" permission, as the frame starts.
const loadRecordKit = () => import("./recording/record-kit");
type RecordKit = Awaited<ReturnType<typeof loadRecordKit>>;

/** The one tool whose songs the app finishes after its page is left (media/song-work). */
const finishesSongs = (file: string | undefined) => file === "song-studio";

// The media and video panels, for tools with a permission that shows one. Loaded before the frame is made, not
// as it starts: mounting them late let a tool drive its player before the panel was there.
type MediaKit = typeof import("./media/media-kit");
let mediaKit: MediaKit | null = null;
const MEDIA_PERMISSIONS: readonly Permission[] = [
  "media",
  "audio",
  "video",
  "youtube",
];
const needsMediaKit = (tool: Tool) =>
  tool.manifest.permissions.some((one) => MEDIA_PERMISSIONS.includes(one));

/** Fetch what this tool's frame needs beyond this file. main.tsx's landing tool asks early (preloadPage). */
export async function preloadFrame(tool: Tool): Promise<void> {
  if (tool.manifest.permissions.includes("record"))
    void loadRecordKit().catch(() => {});
  if (needsMediaKit(tool) && !mediaKit)
    mediaKit = await loadChunk(
      () => import("./media/media-kit"),
      (kit) => kit,
    );
}

const c = classes(styles);

/**
 * lab.media.offer open "link" works here: a computer's Chrome or Edge (they share a tab's sound) and the
 * videoLink feature switched on (YouTube's policy leaves a risk Bryan accepts first).
 */
function linkAvailableNow(): boolean {
  return !IS_NATIVE && featureNow("videoLink") && tabAudioSupport();
}

/**
 * The frame as it first looks (its bar, and the placeholder at the frame's height) for a page that must
 * read something before it can start the tool, such as a saved passage. In place of a one-line
 * "Loading the tool…", so the page doesn't jump when the frame takes its place (layout shift,
 * docs/plans/layout-shift-e1.md). Nothing in it works yet; it is gone within a moment.
 */
export function ToolFrameWaiting({
  title,
  toolId,
  bar,
}: {
  title: string;
  /** A tool page's back, name, Share and ⋯, so its bar is the same from the first moment. */
  bar?: ToolBarParts;
  /** The tool's manifest id: its remembered height (frame-height.ts). */
  toolId: string;
}) {
  const host = useRef<HTMLDivElement>(null);
  const [height, setHeight] = useState<number | null>(null);
  useLayoutEffect(() => {
    if (host.current)
      setHeight(rememberedHeight(toolId, host.current.clientWidth));
  }, [toolId]);
  const nothing = () => {};
  return (
    <div
      className={c("tool-frame")}
      data-testid="tool-frame-waiting"
      data-height-pending={height === null || undefined}
      style={
        height
          ? ({ "--content-height": `${height}px` } as CSSProperties)
          : undefined
      }
    >
      <p className="sr-only" role="status">
        {t("Loading the tool…")}
      </p>
      <div className={c("tool-frame-main")}>
        <ToolBar
          fullPage={false}
          title={title}
          lead={bar?.lead}
          tail={bar?.tail({ openTuner: null })}
          onFullScreen={nothing}
          onReset={nothing}
        />
        <div ref={host} className={c("tool-frame-host")}>
          <div
            className={c("tool-placeholder")}
            data-title={title}
            aria-hidden="true"
          >
            <span className={c("tool-placeholder-line")} />
            <span className={c("tool-placeholder-line")} />
            <span className={c("tool-placeholder-block")} />
          </div>
        </div>
      </div>
    </div>
  );
}

interface ToolFrameProps {
  tool: Tool;
  /** The site's own template this tool is, unchanged (templateSource): it starts with less to download. */
  template?: string | undefined;
  theme: Theme;
  progress: ProgressRepository;
  /** Where its progress is saved, if not under its manifest id (see SandboxOptions.storageKey). */
  storageKey?: string;
  /** The tool is a copy of someone else's Community tool (ToolRecord.fromCommunity). */
  fromCommunity?: boolean;
  /** Preset values for the tool's declared settings. Changing them restarts the tool. */
  settings?: SettingValues | null;
  /** Items to bring back (for tools with "review": true), as words or with review boxes. Changing them restarts the tool. */
  review?: readonly (string | ReviewItem)[] | null;
  /** A passage for tools with "excerpt": true. Changing it restarts the tool. */
  excerpt?: Excerpt | null;
  onEvent?: (event: SandboxEvent) => void;
  /**
   * The tool started making music (its clock, a sound, the mic or MIDI it listens to, or the media or
   * video player it opened), or everything stopped. "start" can repeat (each sound); "stop" follows only
   * a clock, listening or player that was running. A "start" for a sound carries `"sound"` as its
   * second argument: those repeat while sounds go on and are never followed by a "stop".
   * `held`: a drone that goes on, which needs nobody there.
   */
  onActivity?: (
    change: "start" | "stop",
    source?: "sound",
    held?: boolean,
  ) => void;
  /**
   * Given, the frame asks the tool for a picture of its page a moment after it starts (the card image
   * of a tool built with AI) and hands it over as a JPEG data: URL. Nothing happens if it can't be drawn.
   */
  onSnapshot?: (image: string) => void;
  className?: string;
  /**
   * Count this run's failures in the day's totals (services/analytics/failures.ts). Off where the tool is being
   * made or tested (Workshop, the admin's labs), as "tool opened" is.
   */
  countFailures?: boolean;
  /** The app's Reset and Full screen bar above the tool (default on; off inside the tuner popup). */
  toolbar?: boolean;
  /**
   * A tool page's parts of the bar (back, name, Share, ⋯; tool/ToolPageLayout.tsx). The tuner is then
   * offered in ⋯ rather than as a button, and the bar stays when the tool fails, since it holds the page's h1.
   */
  bar?: ToolBarParts;
  /**
   * Given, full screen keeps a place under its bar for the page's passage picker (excerpts/passage-slot.tsx):
   * called with that place when full screen starts and with null when it ends.
   */
  onFullPageSlot?: (slot: HTMLElement | null) => void;
  /** Given: the page's passage picker takes a score file chosen in the tool (lab.reading.pickPassage). */
  openPassage?: (file: File) => Promise<void>;
  /**
   * lab.openTool: where a built-in template may open another (tool/templates/open-template.ts). Only a template's
   * own pages pass it; elsewhere (the workshop, routines, the community) tools can't leave the page.
   */
  openTool?: {
    can: (file: string) => boolean;
    open: (file: string, settings: SettingValues | undefined) => void;
  };
  /**
   * The built-in template this is, on its own pages only: a file pressed on in My files opens in it once it runs
   * (files/opening/open-in.ts). A saved, community or changed tool never gets one.
   */
  opensFilesOf?: string;
  /**
   * The page knows this is one of the site's own templates, unchanged (templateSource, never its name or its
   * manifest), so MuScriptor may write its songs away from its own pages too: a routine's step.
   */
  ownTemplate?: boolean;
}

/** The card picture's size: the share-image shape (1200 × 630), small enough to keep with the tool. */
export const SNAPSHOT_SIZE = { width: 800, height: 420 } as const;
/** How long a tool runs before its picture is taken, so it has drawn itself. */
const SNAPSHOT_DELAY_MS = 2_500;
/** The app's own Looper (templates/looper.html), whose loop is kept on the device. */
const LOOPER_ID = "looper";

/** What is making music for the tool right now; any one of them means it's playing. */
type Playing = Record<
  "clock" | "microphone" | "midi" | "media" | "video",
  boolean
>;
const NOTHING_PLAYING: Playing = {
  clock: false,
  microphone: false,
  midi: false,
  media: false,
  video: false,
};

const FAILURE_TITLES: Partial<Record<SandboxStatus, string>> = {
  unresponsive: msg("This tool stopped responding"),
  navigated: msg("This tool tried to leave the sandbox"),
  unavailable: msg("This tool couldn't start"),
};

const MAX_CONTENT_HEIGHT = 3_000;
/** How long a tool's reported height must hold before its frame shrinks to it (growing is at once). */
const SHRINK_SETTLE_MS = 400;
/** A one-off sound this recent (a note, a drone starting) counts as the tool sounding when the phone takes the sound. */
const RECENT_SOUND_MS = 30_000;
/** How long after the phone stops a tool a sound it reported before may still arrive (it reports one a second). */
const LATE_SOUND_MS = 1_500;
/** The screen stays on this long (ms) after a sound: exercises played note by note have no clock that keeps it on. */
const SOUND_AWAKE_MS = 60_000;
/**
 * Shown while the browser asks for the microphone (Apple report fix 8): why, and what stays private.
 * This note is the whole explanation: there is no separate "Allow microphone" screen before the
 * browser's prompt (Bryan, 7 December 2026), so it names the prompt and the button to press.
 */
function micPurpose(): string {
  return IS_NATIVE
    ? t(
        "Practice Lab is asking to use the microphone. Choose Allow so this tool can hear the notes and beats you play. The sound stays on this device: the tool gets only the notes and beats, never the recording.",
      )
    : t(
        "Your browser is asking to use the microphone. Choose Allow so this tool can hear the notes and beats you play. The sound stays on this device: the tool gets only the notes and beats, never the recording.",
      );
}

/** lab.memory for a frame shown outside the app's services (kept until the page reloads). */
let pageMemory: MemoryBackend | null = null;

/**
 * lab.memory for the person using the app now: their items (account or device) and this device's
 * files. Stable across sign-in changes, so the tool isn't restarted; each request uses whoever is
 * signed in when it arrives.
 */
function useToolMemory(): MemoryBackend {
  const services = useOptionalServices();
  const current = useRef<MemoryBackend | null>(null);
  current.current = services
    ? memoryBackend(
        services.memory,
        services.memoryFiles,
        services.memory !== services.device.memory,
      )
    : (pageMemory ??= createMemoryBackendInPage());
  const stable = useRef<MemoryBackend | null>(null);
  stable.current ??= {
    get synced() {
      return current.current!.synced;
    },
    list: (tool) => current.current!.list(tool),
    get: (id) => current.current!.get(id),
    put: (record) => current.current!.put(record),
    remove: (id) => current.current!.remove(id),
    readFile: (id) => current.current!.readFile(id),
    writeFile: (id, tool, bytes) => current.current!.writeFile(id, tool, bytes),
    removeFile: (id) => current.current!.removeFile(id),
    filesHere: (ids) => current.current!.filesHere(ids),
    fileBytes: (tool) => current.current!.fileBytes(tool),
  };
  return stable.current;
}

/** Runs a tool in an isolated iframe and shows a recovery screen if it has to be stopped. */
export function ToolFrame(props: ToolFrameProps) {
  const { tool, bar } = props;
  const waits = needsMediaKit(tool) && !mediaKit;
  const [error, setError] = useState<unknown>(null);
  const [, ready] = useState(false);
  useEffect(() => {
    if (!waits) return;
    let gone = false;
    preloadFrame(tool).then(
      () => !gone && ready(true),
      (reason: unknown) => !gone && setError(reason),
    );
    return () => {
      gone = true;
    };
  }, [waits, tool]);
  // As a page whose code didn't load: "just updated", or try again (app/PageErrorBoundary.tsx).
  if (error) throw error;
  if (waits)
    return (
      <ToolFrameWaiting
        title={tool.manifest.title}
        toolId={tool.manifest.id}
        bar={bar}
      />
    );
  return <RunningFrame {...props} />;
}

function RunningFrame({
  tool,
  theme,
  progress,
  template,
  storageKey,
  fromCommunity = false,
  settings,
  review,
  excerpt,
  onEvent,
  onActivity,
  onSnapshot,
  className,
  toolbar = true,
  bar,
  onFullPageSlot,
  openPassage,
  openTool,
  opensFilesOf,
  ownTemplate = false,
  countFailures = true,
}: ToolFrameProps) {
  const settingsKey = settings ? JSON.stringify(settings) : "";
  const reviewKey = review?.length ? JSON.stringify(review) : "";
  const excerptKey = excerpt ? JSON.stringify(excerpt) : "";
  // The musician's usual tempo, clef and sound, where the tool has those settings.
  // Read as the tool starts, never a reason to start it again: an account's settings can come late, in the
  // middle of playing, and would end the sound and the take being recorded. A change reaches the next start.
  const { settings: preferences, loaded: preferencesLoaded } =
    useUserSettings();
  const latestPreferences = useRef(preferences);
  latestPreferences.current = preferences;
  const container = useRef<HTMLDivElement>(null);
  const controller = useRef<SandboxController | null>(null);
  const memory = useToolMemory();
  // lab.view: the tool shown over the whole window, with the app's Exit bar.
  const fullPage = useFullPage(tool.manifest.title, (on) =>
    controller.current?.sendView(on),
  );
  // The browser's Back leaves full page (and full screen) before it leaves the page.
  useBackLeavesFullPage(fullPage.on, fullPage.leave);
  const getController = useCallback(() => controller.current, []);
  /** The current run's failure count (set as each run starts), for the panels outside it. */
  const countRun = useRef<(failure: Failure) => void>(() => {});
  const subscribeLevel = useCallback(
    (listener: (level: number) => void) =>
      controller.current?.onLevel(listener),
    [],
  );
  const latest = useRef({
    theme,
    fromCommunity,
    onEvent,
    onActivity,
    onSnapshot,
    openPassage,
    openTool,
    opensFilesOf,
    ownTemplate,
    bar,
  });
  // Phones: the tool's settings panel (ui/panel.ts in the SDK), opened by the bar's Settings button.
  const [panel, setPanel] = useState<{
    settings: boolean;
    open: boolean;
  } | null>(null);
  // Opened or closed with a key, the panel leaves the focus on that button when it closes. Not after a touch or a click:
  // the next Space (a foot pedal's too) is then the tool's, not the button's.
  const panelButton = useRef<HTMLButtonElement>(null);
  const panelByKey = useRef(false);
  const panelOpen = Boolean(panel?.open);
  useEffect(() => {
    if (panelOpen) return;
    if (panelByKey.current) panelButton.current?.focus();
    panelByKey.current = false;
  }, [panelOpen]);
  latest.current = {
    theme,
    fromCommunity,
    onEvent,
    onActivity,
    onSnapshot,
    openPassage,
    openTool,
    opensFilesOf,
    ownTemplate,
    bar,
  };
  const playing = useRef<Playing>({ ...NOTHING_PLAYING });
  // The phone took the sound (a call, Siri, an alarm; the app only), or the app left the screen while the
  // tool listened and played (M12): the tool was stopped, and the note says why.
  const [interrupted, setInterrupted] = useState<string | null>(null);
  /** When the tool last made a one-off sound (a note, a drone), to tell whether it may be sounding. */
  const lastSound = useRef<number | null>(null);
  /** When the phone stopped it: a sound reported just before then may still be on its way. */
  const interruptedAt = useRef(-Infinity);
  // When headphones last went away, and when each player last paused, by itself or because the app
  // asked: a pause the phone made is played on, on the speaker; one the app or the musician made never is.
  const routeLostAt = useRef<number | null>(null);
  const mediaPausedAt = useRef<number | null>(null);
  const mediaOwnPauseAt = useRef<number | null>(null);
  const videoPausedAt = useRef<number | null>(null);
  const videoOwnPauseAt = useRef<number | null>(null);
  // The screen stays on while the tool plays or listens.
  const awake = useRef<ReturnType<typeof createScreenAwake> | null>(null);
  useEffect(() => {
    const screen = createScreenAwake();
    awake.current = screen;
    return () => {
      screen.dispose();
      awake.current = null;
    };
  }, []);
  /** The same for a tool that only makes sounds: on from each one until a while after the last. */
  const soundAwake = useRef<{
    on(): void;
    off(): void;
  }>({ on() {}, off() {} });
  useEffect(() => {
    const screen = createScreenAwake();
    let over: number | undefined;
    const off = () => {
      window.clearTimeout(over);
      screen.set(false);
    };
    soundAwake.current = {
      on() {
        window.clearTimeout(over);
        screen.set(true);
        over = window.setTimeout(off, SOUND_AWAKE_MS);
      },
      off,
    };
    return () => {
      off();
      screen.dispose();
    };
  }, []);
  /** Record whether one source is playing, and report when the tool as a whole starts or stops. */
  const setPlaying = useCallback((source: keyof Playing, active: boolean) => {
    const before = Object.values(playing.current).some(Boolean);
    playing.current = { ...playing.current, [source]: active };
    const now = Object.values(playing.current).some(Boolean);
    if (now !== before) awake.current?.set(now);
    if (source === "clock" && !active) soundAwake.current.off();
    // Something starts again after the phone stopped it: the note has done its job.
    if (active) setInterrupted(null);
    if (now && !before) latest.current.onActivity?.("start");
    else if (before && !now) latest.current.onActivity?.("stop");
  }, []);
  const stopPlaying = useCallback(() => {
    const before = Object.values(playing.current).some(Boolean);
    playing.current = { ...NOTHING_PLAYING };
    awake.current?.set(false);
    soundAwake.current.off();
    if (before) latest.current.onActivity?.("stop");
  }, []);
  const [generation, setGeneration] = useState(0);
  // The apps only: the live sandbox didn't start, so tools run on the app's own copy (offline-sandbox.ts).
  // Remembered for the session, so the next tool doesn't wait for the live sandbox again (M-7).
  const [liveSandboxFailed, setLiveSandboxFailed] = useState(
    liveSandboxFailedThisSession,
  );
  const [tunerOpen, setTunerOpen] = useState(false);
  const [failure, setFailure] = useState<{
    status: SandboxStatus;
    reason?: string;
  } | null>(null);
  // The placeholder over the frame while the tool starts (tool-starting.ts); "leaving" while it fades.
  const [starting, setStarting] = useState<"yes" | "leaving" | "no">("yes");
  useEffect(() => {
    if (starting !== "leaving") return;
    const timer = window.setTimeout(
      () => setStarting("no"),
      PLACEHOLDER_FADE_MS,
    );
    return () => window.clearTimeout(timer);
  }, [starting]);
  const [soundCheck, setSoundCheck] = useState<SoundCheckState | null>(null);
  const [soundCheckFailed, setSoundCheckFailed] = useState<string | null>(null);
  const [listening, setListening] = useState<Record<InputSource, boolean>>({
    microphone: false,
    midi: false,
  });
  const [askingMic, setAskingMic] = useState(false);
  // The microphone was refused: say where to turn it back on (MicBlocked.tsx).
  const [micBlocked, setMicBlocked] = useState(false);
  // The tool threw while starting and may be half drawn (E-11); samples didn't load (E-12). Each once a run.
  const [startError, setStartError] = useState(false);
  const [samplesFailed, setSamplesFailed] = useState(false);
  // Full tool stages use the reported height so scrolling stays on the page. Until the tool reports,
  // the height it last reported at this width (frame-height.ts), so the page doesn't jump.
  const [contentHeight, setContentHeight] = useState<number | null>(null);
  const lastHeight = useCallback(
    () =>
      container.current
        ? rememberedHeight(tool.manifest.id, container.current.clientWidth)
        : null,
    [tool.manifest.id],
  );
  // Before the first paint, so the frame is drawn at that height from the start.
  useLayoutEffect(() => {
    setContentHeight(lastHeight());
  }, [lastHeight]);
  // Until the tool's height is known, a tool page holds back what sits under the frame (global.css,
  // `data-height-pending`), so it appears once instead of jumping when the frame shrinks or grows (U2).
  // A tool that never says its height lets it show after a few seconds.
  const [heightWaitOver, setHeightWaitOver] = useState(false);
  useEffect(() => {
    const timer = window.setTimeout(() => setHeightWaitOver(true), 4000);
    return () => window.clearTimeout(timer);
  }, []);
  // lab.video / lab.youtube: the video the tool offered, and its commands in order.
  const [video, setVideo] = useState<Video | null>(null);
  // The tool asked to load the player now (a link the musician just pasted or typed): no Load button.
  const [videoLoad, setVideoLoad] = useState(false);
  const [videoCommands, setVideoCommands] = useState<
    { id: number; command: VideoControl }[]
  >([]);
  // lab.media / lab.audio: the player the tool offered, and its commands in order.
  const [mediaOffer, setMediaOffer] = useState<{
    offer: MediaOffer;
    mode: "audio" | "media";
    /** Numbered, whether the panel is to do `open` at once (a press in the tool), and a file chosen for it. */
    ask: { id: number; pressed: boolean; file?: File };
  } | null>(null);
  /** The player's file chooser, callable in the same task as the tool's message (MediaPanel). */
  const mediaChooseNow = useRef<
    ((asked: MediaOffer, accept: string) => boolean) | null
  >(null);
  /** Forgets the chooser open for a tool that has no player yet. */
  const forgetChooser = useRef<(() => void) | null>(null);
  const offerCount = useRef(0);
  const linkAvailable = linkAvailableNow();
  /** The media player's Play, callable in the same task as the tool's message (MediaPanel `playNow`). */
  const mediaPlayNow = useRef<((id: number, before: number) => boolean) | null>(
    null,
  );
  /** The newest command sent to the player (video commands share the counter, so not simply id - 1). */
  const mediaSent = useRef(0);
  const [mediaCommands, setMediaCommands] = useState<
    { id: number; command: MediaControl; pressed?: boolean }[]
  >([]);
  const commandId = useRef(0);
  // lab.takes: the app's recorder and player for this tool, its state, and a counter for the list.
  const [takeHost, setTakeHost] = useState<TakeHost | null>(null);
  // The recorder's code and panels (record-kit.ts), once loaded for a tool with "record".
  const [recordKit, setRecordKit] = useState<RecordKit | null>(null);
  const [takesState, setTakesState] = useState<TakesState>(TAKES_IDLE);
  const [takesVersion, setTakesVersion] = useState(0);
  // Closing or reloading the tab loses the take being recorded (leaving inside the app keeps it), so the browser asks.
  // A recording in the media player is lost the same way.
  const takeRunning = takesState.status === "recording" && !!takesState.take;
  const [mediaRecording, setMediaRecording] = useState(false);
  const panelRecording = Boolean(mediaOffer) && !failure && mediaRecording;
  const losesRecording = takeRunning || panelRecording;
  useEffect(() => {
    if (!losesRecording) return;
    const ask = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", ask);
    return () => window.removeEventListener("beforeunload", ask);
  }, [losesRecording]);
  const mediaState = useRef<MediaState | null>(null);
  const videoState = useRef<VideoState | null>(null);
  /** The file open in the media player, for lab.media.transcribe; it stays in the app. */
  const mediaFile = useRef<File | null>(null);
  const services = useOptionalServices();
  // Signed in, a tool that is ready to start gives the account's settings a moment to come. A guest's are on
  // this device and are there by then.
  const preferencesCome = useRef(createLateSettings()).current;
  preferencesCome.set(preferencesLoaded || !services || services.user.isGuest);
  /** Song Studio's songs, which the app finishes after its page is left (media/song-work); null for other tools. */
  const songFrame = useRef<ReturnType<MediaKit["createSongFrame"]> | null>(
    null,
  );
  // Before the effect that runs the tool, so that it leaves with its song still open. Reset and a changed setting end
  // the work instead (there).
  useEffect(() => () => songFrame.current?.leave(), [tool.manifest.id]);
  /** The open song's stems as samples for lab.media.analyze and transcribe; null until separated. */
  const mediaStems = useRef<ReturnType<MediaKit["stemSamples"]> | null>(null);
  // Whether the app's separation service is set up (the Worker's public offer says so).
  const [stemsOffered, setStemsOffered] = useState(false);
  const wantsStems = Boolean(mediaOffer?.offer.stems);
  // Separation on this computer instead, in a development build told where it runs (local-stems.ts).
  const [localStems] = useState(() => {
    const origin = mediaKit?.localStemsOrigin();
    return origin ? mediaKit!.createLocalSeparator(origin) : null;
  });
  useEffect(() => {
    if (!wantsStems || localStems || !mediaKit) return;
    let stale = false;
    void mediaKit.stemsAreOffered().then((yes) => {
      if (!stale) setStemsOffered(yes);
    });
    return () => {
      stale = true;
    };
  }, [wantsStems, localStems]);
  // lab.looper: the app's looper for this tool and its state.
  const [looper, setLooper] = useState<LooperHost | null>(null);
  const [looperState, setLooperState] = useState<LooperState>(LOOPER_EMPTY);
  // A layer being recorded, or a loop that isn't kept on the device: leaving the page asks first.
  const [loopAtRisk, setLoopAtRisk] = useState(false);
  // The Undo message for a cleared loop; it goes when the loop does anything else (a new layer, a recording).
  const lastCleared = useRef<{ id: number; kept: number } | null>(null);
  useEffect(() => {
    const cleared = lastCleared.current;
    if (cleared && looperState.status !== "empty") {
      dismissUndo(cleared.id);
      lastCleared.current = null;
    }
  }, [looperState.status]);
  const [askingRecord, setAskingRecord] = useState(false);
  // lab.export: the app's own "Save Groove 3.mid?" before any file reaches the musician's device.
  const { confirm, dialog: saveDialog } = useConfirm();
  // lab.files.pick and the tool's own file inputs: the app's chooser, with My files' files it can open.
  const { pick: pickFile, dialog: pickDialog } = usePickFile(
    t("Open a file in {tool}", { tool: tool.manifest.title }),
  );
  const myFilesHere = canPickFromMyFiles(useFilesState());
  useEffect(() => {
    controller.current?.sendMyFiles(myFilesHere);
  }, [myFilesHere]);
  // Space, K and 1–9 pressed on the page (nothing focused) go to the tool, not to scrolling. Only the
  // page's main tool (the one with the app's bar) takes them.
  useEffect(() => {
    if (!toolbar) return;
    return passPageKeys(
      () => container.current,
      (key) => controller.current?.pressKey(key) ?? false,
      (code, key, down) =>
        controller.current?.pressPianoKey(code, key, down) ?? false,
    );
  }, [toolbar]);
  // What page help knows about this tool (its frame can't be read): manifest, presets, errors.
  const helpId = useRef<string | null>(null);
  useEffect(() => {
    const id = addToolForHelp({
      manifest: tool.manifest,
      presets: settingsKey ? (JSON.parse(settingsKey) as SettingValues) : null,
      listening: [],
      failure: null,
      errors: [],
    });
    helpId.current = id;
    return () => {
      removeToolForHelp(id);
      helpId.current = null;
    };
  }, [tool, settingsKey]);
  useEffect(() => {
    if (!helpId.current) return;
    updateToolForHelp(helpId.current, {
      listening: (Object.keys(listening) as InputSource[]).filter(
        (source) => listening[source],
      ),
      failure: failure
        ? `${FAILURE_TITLES[failure.status] ?? failure.status}${failure.reason ? `: ${failure.reason}` : ""}`
        : null,
    });
  }, [listening, failure]);

  useEffect(() => {
    if (!container.current) return;
    // This run's failures, each kind counted once (services/analytics/failures.ts).
    const count = failuresOfOneRun(countFailures);
    const micError = (error: unknown) => count(micFailure(error));
    countRun.current = count;
    setFailure(null);
    setStarting("yes");
    setInterrupted(null);
    lastSound.current = null;
    setListening({ microphone: false, midi: false });
    // The last tool's microphone notices aren't this one's (bug hunt U).
    setMicBlocked(false);
    setAskingMic(false);
    setStartError(false);
    setSamplesFailed(false);
    setContentHeight(lastHeight());
    setVideo(null);
    videoState.current = null;
    setVideoCommands([]);
    setMediaOffer(null);
    setMediaCommands([]);
    mediaSent.current = 0;
    setTakesState(TAKES_IDLE);
    mediaState.current = null;
    mediaFile.current = null;
    stopPlaying();
    const pushMedia = (command: MediaControl) => {
      const id = ++commandId.current;
      mediaSent.current = id;
      setMediaCommands((list) => [...list.slice(-20), { id, command }]);
    };
    // Takes recorded or played "with the reference" start the media player at the same moment.
    let referenceTimer: number | undefined;
    const reference: TakeReference = {
      start(at, time, rate) {
        window.clearTimeout(referenceTimer);
        const media = mediaState.current;
        if (!media?.loaded) return null;
        const from = time ?? (media.loop ? media.start : media.time);
        const speed = rate ?? media.rate;
        pushMedia({ action: "pause" });
        pushMedia({ action: "seek", time: from });
        if (rate !== undefined) pushMedia({ action: "rate", rate: speed });
        referenceTimer = window.setTimeout(
          () => pushMedia({ action: "play" }),
          Math.max(0, at - (performance.timeOrigin + performance.now())),
        );
        return { time: from, rate: speed };
      },
      stop() {
        // Stopped during the count-in: it hasn't started yet, and mustn't.
        window.clearTimeout(referenceTimer);
        pushMedia({ action: "pause" });
      },
    };
    setTakeHost(null);
    setLooper(null);
    setLooperState(LOOPER_EMPTY);
    setLoopAtRisk(false);
    setAskingRecord(false);
    // lab.takes and lab.looper: requests that arrive before record-kit.ts has loaded wait for it.
    let takes: TakeHost | null = null;
    let loop: LooperHost | null = null;
    let disposed = false;
    /** Stops taking songs opened from the notice (song-notice.tsx) while this tool is on the page. */
    let stopOpening = () => {};
    let shrinkTimer: number | undefined;
    // One press does it (rule 9) only in the app's own templates, on their own pages (the ones given
    // openTool): their Save button already said what it saves. The press check says a press happened in
    // the tool, not which button it was, so a community, AI-built or edited tool still gets the app's own
    // Save button, as media-control does below.
    const onePress = () => Boolean(latest.current.openTool);
    const saveGate = () => {
      const gate = createExportGate({
        confirm: (file) =>
          confirm({
            ...exportPrompt(file, tool.manifest.title),
            tone: "primary",
          }),
        download: (file) => downloadFile(file, { tool: tool.manifest.title }),
        alive: () => controller.current === instance,
      });
      return (file: ExportFile, pressed = false) =>
        gate(file, pressed && onePress());
    };
    const createRecorders = (kit: RecordKit) => {
      takes = new kit.TakeHost({
        owner: storageKey ?? tool.manifest.id,
        fromCommunity: () => latest.current.fromCommunity,
        toolTitle: tool.manifest.title,
        store: kit.deviceTakeStore,
        env: kit.browserTakeEnv(
          () => loadLatency()?.latencyMs ?? 0,
          kit.waveformPeaks,
          micError,
        ),
        confirm: (prompt) => confirm(prompt),
        download: (name, blob) =>
          downloadBlob(name, blob, {
            hint: { folder: "recordings", sub: tool.manifest.title },
          }),
        reference,
        onePress,
        onNotKept: (message, save) =>
          void showUndo({
            message,
            undoLabel: t("Save"),
            onUndo: save,
          }),
        onState: (state) => {
          setTakesState(state);
          controller.current?.sendTakesState(state);
          if (state.finished) setTakesVersion((v) => v + 1);
        },
        onChange: () => setTakesVersion((v) => v + 1),
      });
      loop = new kit.LooperHost({
        owner: storageKey ?? tool.manifest.id,
        toolTitle: tool.manifest.title,
        env: kit.browserLooperEnv(
          () => loadLatency()?.latencyMs ?? 0,
          micError,
        ),
        onAsking: (asking) => setAskingRecord(asking),
        outputRoute: kit.currentOutput,
        takes: kit.deviceTakeStore,
        // Only the app's own Looper is made to start with a loop already there; any other tool's is asked about.
        ...(services && !storageKey && tool.manifest.id === LOOPER_ID
          ? {
              keeper: kit.deviceLoopKeeper(
                services.user.id,
                tool.manifest.id,
                guestUser().id,
              ),
            }
          : {}),
        onAtRisk: (atRisk) => {
          if (!disposed) setLoopAtRisk(atRisk);
        },
        saveFile: saveGate(),
        onState: (state) => {
          setLooperState(state);
          controller.current?.sendLooperState(state);
        },
        onTakes: () => setTakesVersion((v) => v + 1),
        // The tool's own Clear and Delete go at once too, with the same Undo as Clear loop below.
        onAside: offerLooperUndo(() => loop),
      });
      setRecordKit(kit);
      setTakeHost(takes);
      setLooper(loop);
      return { takes, loop };
    };
    // Not there yet (a bad connection as the tool started): the next press asks for it again.
    const recorders = tool.manifest.permissions.includes("record")
      ? loadAgain(() =>
          loadChunk(loadRecordKit, (kit) => kit).then(
            (kit) => {
              if (disposed) throw new Error("This tool was closed.");
              return createRecorders(kit);
            },
            () => {
              throw new Error(
                t(
                  "Recording couldn't be loaded. Check your connection and try again.",
                ),
              );
            },
          ),
        )
      : null;
    // Unhandled only if nothing asks; the request that does gets the error.
    recorders?.().catch(() => {});
    const sandboxOrigin = chooseSandboxOrigin({
      live: SANDBOX_ORIGIN,
      offline: OFFLINE_SANDBOX_ORIGIN,
      online: navigator.onLine,
      liveFailed: liveSandboxFailed,
    });
    // With a copy to fall back on, the live sandbox gets less time to start before the tool moves to it.
    const canFallBack =
      OFFLINE_SANDBOX_ORIGIN !== null &&
      sandboxOrigin !== OFFLINE_SANDBOX_ORIGIN;
    const instance = new SandboxController({
      container: container.current,
      sandboxOrigin,
      // Where it can fall back, a page that doesn't start moves to the app's copy rather than loading again.
      ...(canFallBack
        ? { bootTimeoutMs: LIVE_SANDBOX_TIMEOUT_MS, retryStart: false }
        : {}),
      tool,
      ...(template === undefined ? {} : { template }),
      theme: latest.current.theme,
      progress,
      memory,
      ...(storageKey
        ? { storageKey }
        : { carriedFrom: retiredInto(tool.manifest.id) }),
      settings: settingsKey ? (JSON.parse(settingsKey) as SettingValues) : null,
      review: reviewKey
        ? (JSON.parse(reviewKey) as (string | ReviewItem)[])
        : null,
      excerpt: excerptKey ? (JSON.parse(excerptKey) as Excerpt) : null,
      defaults: () => settingDefaultsFromPreferences(latestPreferences.current),
      startAfter: () => preferencesCome.wait(),
      saveFile: saveGate(),
      pickFile: { available: () => canPickFromMyFiles(), pick: pickFile },
      ...(tool.manifest.permissions.includes("media") && linkAvailableNow()
        ? { mediaLink: true }
        : {}),
      ...(tool.manifest.permissions.includes("media") && mediaKit
        ? (() => {
            const kit = mediaKit;
            // MuScriptor writing each instrument named: on this computer in a development build told where it
            // runs, else on the app's service when the Worker offers it (asked as the tool starts, and the tool is
            // told when the answer comes later than that).
            const local = kit.localPartsOrigin();
            if (!local)
              void kit
                .notesAreOffered()
                .then(() => controller.current?.sendMediaParts());
            else void kit.askLocalModels(local);
            // Only the app's own templates, on their own pages or as a routine's step, may send a song to the
            // service. Any other tool is told there are no parts, and its notes are written on the device.
            const mayHearParts = () =>
              local !== null || onePress() || latest.current.ownTemplate;
            const open = {
              file: () => mediaFile.current,
              state: () => mediaState.current,
              stems: () => mediaStems.current,
            };
            const env = {
              idToken: () => services?.auth.idToken() ?? Promise.resolve(null),
              mayHearParts,
            };
            // Song Studio on its own page: the app goes on with a song after the page is left (song-work.ts).
            const songs = finishesSongs(latest.current.opensFilesOf)
              ? kit.createSongFrame(open, env)
              : null;
            songFrame.current = songs;
            const ears = songs ?? kit.createEars(open, env);
            return {
              transcribeMedia: ears.transcribe,
              mediaModels: () => (local ? kit.localModels() : []),
              mediaNotesBy: () => (kit.sixParts() ? kit.NOTES_BY : null),
              mediaPiano: () => kit.pianoAlone(),
              partsMedia: () =>
                mayHearParts() &&
                (local !== null || kit.notesOfferedNow() === true),
              analyzeMedia: ears,
              ...(songs ? { carryOn: songs.carryOn } : {}),
            };
          })()
        : {}),
      ...(recorders
        ? {
            takes: {
              handle: (request, activated) =>
                recorders().then(({ takes }) =>
                  takes.handle(request, activated),
                ),
            },
            looper: {
              handle: (request, activated) =>
                recorders().then(({ loop }) => loop.handle(request, activated)),
            },
          }
        : {}),
      fullPage: fullPage.request,
      // Built-in templates only, opened as themselves; the page decides where they may go.
      ...(!storageKey && TEMPLATE_IDS.has(tool.manifest.id)
        ? {
            openTool: {
              can: (file: string) =>
                file !== tool.manifest.id &&
                (latest.current.openTool?.can(file) ?? false),
              open: (file: string, settings: SettingValues | undefined) =>
                latest.current.openTool?.open(file, settings),
            },
          }
        : {}),
      ...(latest.current.openPassage && tool.manifest.excerpt
        ? {
            openPassage: async (file: File) =>
              latest.current.openPassage?.(file),
          }
        : {}),
      panel: toolbar,
      onSwipe: bar
        ? (direction) => latest.current.bar?.swipe(direction)
        : undefined,
      onEvent: (event) => {
        if (event.kind === "status")
          setStarting((now) =>
            stillStarting(event.status, canFallBack)
              ? "yes"
              : event.status === "running" && now !== "no"
                ? "leaving"
                : "no",
          );
        if (
          helpId.current &&
          (event.kind === "error" ||
            (event.kind === "console" && event.level === "error"))
        )
          noteToolError(helpId.current, event.message);
        if (
          canFallBack &&
          event.kind === "status" &&
          event.status === "unavailable"
        ) {
          // No failure shown: the tool starts again on the app's own copy, and so does the next one.
          rememberLiveSandboxFailed();
          setLiveSandboxFailed(true);
          return;
        }
        if (
          event.kind === "error" ||
          (event.kind === "status" && FAILURE_TITLES[event.status])
        )
          count("tool_error");
        if (event.kind === "sound-failed") {
          count("sound_not_started");
          return;
        }
        if (event.kind === "start-error") {
          setStartError(true);
          return;
        }
        if (event.kind === "samples-failed") {
          setSamplesFailed(true);
          return;
        }
        if (
          event.kind === "status" &&
          event.status === "running" &&
          latest.current.opensFilesOf
        ) {
          const open = (handed: Parameters<typeof openHanded>[0]) =>
            openHanded(handed, {
              alive: () => controller.current === instance,
              play: (offer, file) =>
                setMediaOffer({
                  offer,
                  mode: "media",
                  ask: { id: ++offerCount.current, pressed: false, file },
                }),
              passage: (file) => latest.current.openPassage?.(file),
              input: (file, input) => instance.openFile(file, input),
            });
          const handed = takeHanded(latest.current.opensFilesOf);
          if (handed) open(handed);
          const kit = mediaKit;
          const songStudio = kit?.DEFAULT_TOOLS.find((one) =>
            finishesSongs(one.file),
          );
          if (kit && songFrame.current && songStudio) {
            const openSong = async (pressed: boolean) => {
              const file = await kit.songToShow(
                // By itself only while nothing else is open: they may have chosen another song by now.
                () =>
                  controller.current === instance &&
                  (pressed || !mediaFile.current),
              );
              if (file) open({ tool: songStudio, file });
            };
            stopOpening();
            stopOpening = kit.onOpenSong(() => void openSong(true));
            if (!handed) void openSong(false);
          }
        }
        if (event.kind === "status" && FAILURE_TITLES[event.status])
          setFailure({ status: event.status, reason: event.reason });
        // The loop kept on the device may have come before the tool was there to hear of it.
        if (
          event.kind === "status" &&
          event.status === "running" &&
          loop?.state.layers.length
        )
          instance.sendLooperState(loop.state);
        if (
          event.kind === "status" &&
          event.status === "running" &&
          latest.current.onSnapshot
        ) {
          window.setTimeout(() => {
            if (controller.current !== instance || !latest.current.onSnapshot)
              return;
            instance
              .snapshot(SNAPSHOT_SIZE.width, SNAPSHOT_SIZE.height)
              .then((image) => {
                if (controller.current === instance)
                  latest.current.onSnapshot?.(image);
              })
              .catch(() => {
                /* no picture: the card keeps its label */
              });
          }, SNAPSHOT_DELAY_MS);
        }
        if (event.kind === "input")
          setListening((current) => ({
            ...current,
            [event.source]: event.active,
          }));
        if (event.kind === "sound-check") {
          const failed = event.state?.kind === "failed" ? event.state : null;
          setSoundCheck(event.state?.kind === "failed" ? null : event.state);
          setSoundCheckFailed(failed?.message ?? null);
          return;
        }
        if (event.kind === "input-asking" && event.source === "microphone")
          setAskingMic(event.asking);
        if (event.kind === "input-blocked" && event.source === "microphone") {
          count("mic_denied");
          setMicBlocked(true);
        }
        if (event.kind === "input-failed") {
          if (event.source === "microphone") count("mic_failed");
          return;
        }
        if (
          event.kind === "input" &&
          event.source === "microphone" &&
          event.active
        )
          setMicBlocked(false);
        if (event.kind === "status" && FAILURE_TITLES[event.status]) {
          setListening({ microphone: false, midi: false });
          setSoundCheck(null);
          // The recording signs are hidden while it's stopped, so nothing may go on recording or
          // looping: a take in progress is ended and kept, as when the tool is closed.
          takes?.dispose();
          loop?.dispose();
          stopPlaying();
        }
        if (event.kind === "activity") {
          if (event.source === "sound") {
            const now = performance.now();
            lastSound.current = now;
            soundAwake.current.on();
            if (now - interruptedAt.current > LATE_SOUND_MS)
              setInterrupted(null);
            latest.current.onActivity?.("start", "sound", event.held);
          } else {
            // Stopped: its last notes don't count as sounding any more.
            if (event.source === "clock" && !event.active)
              lastSound.current = null;
            setPlaying(event.source, event.active);
          }
          return;
        }
        if (event.kind === "video") {
          setVideo(event.video);
          if (!event.video) videoState.current = null;
          setVideoLoad(Boolean(event.load));
          if (!event.video) setPlaying("video", false);
          return;
        }
        if (event.kind === "video-control") {
          if (event.command.action === "pause")
            videoOwnPauseAt.current = performance.now();
          const id = ++commandId.current;
          setVideoCommands((list) => [
            ...list.slice(-20),
            { id, command: event.command },
          ]);
          return;
        }
        if (event.kind === "media-offer") {
          const { offer, mode } = event;
          // A new press asks again. An offer the tool makes by itself leaves the musician choosing.
          if (!offer || event.pressed) {
            forgetChooser.current?.();
            forgetChooser.current = null;
          }
          const show = (pressed: boolean, file?: File) =>
            setMediaOffer(
              offer && {
                offer,
                mode,
                ask: {
                  id: ++offerCount.current,
                  pressed,
                  ...(file ? { file } : {}),
                },
              },
            );
          // A press for a file: the chooser opens in this task (Safari refuses it later), and a tool
          // with no player yet gets one only once there is a file, so no box shows behind the chooser.
          const accept = MEDIA_ACCEPT[offer?.kind ?? "any"];
          if (
            offer &&
            event.pressed &&
            !mediaChooseNow.current &&
            (offer.open ?? (offer.record ? null : "file")) === "file"
          ) {
            forgetChooser.current = chooseNow(accept, (answer) => {
              if (answer instanceof File) show(false, answer);
              // The browser never showed it: the player's own button opens one.
              else if (answer === "not-shown") show(false);
            });
            return;
          }
          const chosen =
            offer && event.pressed && mediaChooseNow.current?.(offer, accept);
          show(Boolean(event.pressed && !chosen));
          if (!event.offer) {
            setPlaying("media", false);
            mediaState.current = null;
            mediaFile.current = null;
          }
          return;
        }
        if (event.kind === "media-control") {
          const id = ++commandId.current;
          const before = mediaSent.current;
          mediaSent.current = id;
          // Play starts in this task, while Safari still counts the musician's press in the tool.
          if (
            event.command.action === "play" &&
            mediaPlayNow.current?.(id, before)
          )
            return;
          // A press separates at once only in the app's own templates, on their own pages (the
          // ones given openTool). The press check says a press happened in the tool, not which
          // button it was, so a community, AI-built or edited tool gets the player's own button.
          const pressed = Boolean(event.pressed && latest.current.openTool);
          setMediaCommands((list) => [
            ...list.slice(-20),
            {
              id,
              command: event.command,
              ...(pressed ? { pressed: true } : {}),
            },
          ]);
          return;
        }
        if (event.kind === "panel") {
          setPanel(
            event.available
              ? { settings: event.settings, open: event.open }
              : null,
          );
          return;
        }
        if (event.kind === "size") {
          // Capped so a tool can't make the page endlessly tall.
          const height = Math.min(MAX_CONTENT_HEIGHT, event.height);
          const apply = () => {
            setContentHeight(height);
            // Remembered for the next visit; not a full-page height, which is the screen's.
            const host = container.current;
            if (host && !host.closest("[data-full-page]"))
              rememberHeight(tool.manifest.id, host.clientWidth, height);
          };
          // A tool reports a short height for a moment while it builds its page, then its real one:
          // grow at once, but shrink only once its reports settle, so the page doesn't jump twice.
          window.clearTimeout(shrinkTimer);
          const shown = container.current?.clientHeight ?? 0;
          if (height < shown)
            shrinkTimer = window.setTimeout(apply, SHRINK_SETTLE_MS);
          else apply();
          return;
        }
        latest.current.onEvent?.(event);
      },
    });
    controller.current = instance;
    return () => {
      disposed = true;
      forgetChooser.current?.();
      forgetChooser.current = null;
      window.clearTimeout(shrinkTimer);
      takes?.dispose();
      window.clearTimeout(referenceTimer);
      loop?.dispose();
      stopOpening();
      songFrame.current?.end();
      songFrame.current = null;
      instance.dispose();
      controller.current = null;
      setPanel(null);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- adding these would rebuild the sandbox and restart the tool; memory changes with progress
  }, [
    tool,
    template,
    progress,
    storageKey,
    generation,
    liveSandboxFailed,
    settingsKey,
    reviewKey,
    excerptKey,
    setPlaying,
    stopPlaying,
    confirm,
  ]);

  useEffect(() => {
    controller.current?.setTheme(theme);
  }, [theme]);

  /** The bar's Full screen: the same full page a tool can ask for with lab.view, started by the app. */
  const enterFullScreen = () => {
    if (fullPage.request(true)) controller.current?.sendView(true);
  };
  /** The bar's Reset: forget what the tool saved on this device and start it again from the beginning. */
  const reset = async () => {
    const ok = await confirm({
      title: t("Reset {title}?", { title: tool.manifest.title }),
      body: t(
        "The tool starts over and forgets everything it saved: scores and streaks, the settings you chose, and what was due for review. Signed in, that clears it on all your devices, not just this one. Recorded takes, loops and what it keeps for you (like saved riffs or scores) stay; delete those in Settings.",
      ),
      action: t("Reset"),
      tone: "danger",
    });
    if (!ok) return;
    // A loop that only this page has goes to the takes: the words above say that loops stay.
    if (loopAtRisk && looper) {
      try {
        looper.stop();
        if (looper.state.layers.length) await looper.keep(undefined, true);
      } catch (error) {
        showNotice(explainActionError(t("The tool couldn't be reset."), error));
        return;
      }
    }
    await resetTool({
      stop: () => controller.current?.dispose({ lastSave: false }),
      forget: async () => {
        await progress.clear(storageKey ?? tool.manifest.id);
        // What the tools merged into this one saved is part of it now (lab.carried): without this, a reset
        // would bring their old scores straight back.
        if (!storageKey)
          for (const id of retiredInto(tool.manifest.id))
            await progress.clear(id);
      },
      restart: () => setGeneration((value) => value + 1),
      failed: (error) =>
        showNotice(
          explainActionError(t("The tool couldn't be reset."), error),
        ),
    });
  };

  // The phone and the sound (phone app plan M7; services/sound/phone-sound.ts, the app only).
  const sendMedia = (command: MediaControl) => {
    const id = ++commandId.current;
    mediaSent.current = id;
    setMediaCommands((list) => [...list.slice(-20), { id, command }]);
  };
  const sendVideo = (command: VideoControl) => {
    if (command.action === "pause") videoOwnPauseAt.current = performance.now();
    const id = ++commandId.current;
    setVideoCommands((list) => [...list.slice(-20), { id, command }]);
  };
  /**
   * A call, Siri or an alarm took the sound: stop everything this tool runs, each through its own Stop
   * (the tool's, the microphone's, the looper's, the take's, the players'), so nothing plays on by itself
   * when the phone gives the sound back. True when something was playing or listening.
   */
  const stopForPhone = useRef<() => boolean>(() => false);
  /** "Record yourself" in the media panel, which only it knows of: it ends and keeps what it has. */
  const stopOwnRecording = useRef(() => {});
  stopOwnRecording.current = () => {
    if (mediaOffer) sendMedia({ action: "stop-recording" });
  };
  stopForPhone.current = () => {
    // The looper is asked itself, not by the state it last sent: a first layer still opening its
    // microphone says "empty" until it opens, and went on to record by itself (TestFlight 1.0.2 (42)).
    const looperBusy = looper?.interrupt() ?? false;
    const busy =
      Object.values(playing.current).some(Boolean) ||
      listening.microphone ||
      (lastSound.current !== null &&
        performance.now() - lastSound.current < RECENT_SOUND_MS) ||
      looperBusy ||
      !["empty", "stopped"].includes(looperState.status) ||
      takeHost?.starting ||
      takesState.status !== "idle";
    controller.current?.interrupt();
    if (listening.microphone) controller.current?.stopInput("microphone");
    if (takeHost && (takeHost.starting || takesState.status !== "idle"))
      void takeHost.stop();
    if (playing.current.media) sendMedia({ action: "pause" });
    stopOwnRecording.current();
    if (playing.current.video) sendVideo({ action: "pause" });
    return busy;
  };
  useEffect(
    () =>
      onPhoneSound((event) => {
        if (event.kind === "route") {
          if (!event.lost) return;
          const now = performance.now();
          routeLostAt.current = now;
          // With the screen locked the tool's sound plays on from the speaker too (the SDK's lock-screen.ts).
          controller.current?.routeLost();
          // A player the phone paused just before the notice came: play on, on the speaker.
          if (
            pausedByRouteLoss({
              pausedAt: mediaPausedAt.current,
              lostAt: now,
              ownPauseAt: mediaOwnPauseAt.current,
            })
          )
            sendMedia({ action: "play" });
          if (
            pausedByRouteLoss({
              pausedAt: videoPausedAt.current,
              lostAt: now,
              ownPauseAt: videoOwnPauseAt.current,
            })
          )
            sendVideo({ action: "play" });
          return;
        }
        if (stopsTheTool(event) && stopForPhone.current()) {
          interruptedAt.current = performance.now();
          setInterrupted(INTERRUPTED_NOTE);
        }
      }),
    [],
  );
  /** Playing, listening or recording now: the app keeps what it wants to say for later. */
  const busy = useRef<() => boolean>(() => false);
  busy.current = () =>
    Object.values(playing.current).some(Boolean) ||
    listening.microphone ||
    panelRecording ||
    !["empty", "stopped"].includes(looperState.status) ||
    takesState.status !== "idle";
  useEffect(() => watchTool(() => busy.current()), []);
  // A take, a loop or the media player's recording keeps the screen on too, also with the clock stopped: a phone
  // that locks ends each of them. A holder of its own, as setPlaying also counts practice.
  const recordingOrLooping =
    panelRecording ||
    takesState.status === "waiting" ||
    takesState.status === "recording" ||
    !["empty", "stopped"].includes(looperState.status);
  useEffect(() => {
    if (!recordingOrLooping) return;
    const screen = createScreenAwake();
    screen.set(true);
    return () => screen.dispose();
  }, [recordingOrLooping]);
  /**
   * The app left the screen (locked, or another app in front; the iPhone app since M12, where tools play on
   * in the background): a tool that listens while it plays, or a take on its way, would go on with a
   * microphone iOS has muted (AudioSessionPlugin.swift), so it stops as for a call, with its own note.
   * A tool that only plays plays on; one that only listens (a tuner) waits, as before, and hears again
   * when the app comes back. The looper stops its own recording (looper.ts). True when it stopped.
   */
  const stopOnLeaving = useRef<() => boolean>(() => false);
  stopOnLeaving.current = () => {
    const sounding =
      playing.current.clock ||
      (lastSound.current !== null &&
        performance.now() - lastSound.current < RECENT_SOUND_MS);
    const taking =
      takeHost?.starting ||
      takesState.status === "waiting" ||
      takesState.status === "recording";
    if (!(listening.microphone && sounding) && !taking) return false;
    return stopForPhone.current();
  };
  useEffect(() => {
    if (!IS_NATIVE || !lockScreenSound()) return;
    const changed = () => {
      if (document.visibilityState !== "hidden") return;
      if (!stopOnLeaving.current()) return;
      interruptedAt.current = performance.now();
      setInterrupted(LEFT_SCREEN_NOTE);
    };
    document.addEventListener("visibilitychange", changed);
    return () => document.removeEventListener("visibilitychange", changed);
  }, []);

  // The same for a recording made in the media panel.
  useEffect(() => {
    if (!(isAppleMobile() || isAndroid())) return;
    const changed = () => {
      if (document.visibilityState === "hidden") stopOwnRecording.current();
    };
    document.addEventListener("visibilitychange", changed);
    return () => document.removeEventListener("visibilitychange", changed);
  }, []);

  // The website on a phone or tablet, and the Android app: nothing is heard with the screen off or in another app,
  // so a take ends there instead of running on as silence. A computer goes on recording behind another tab.
  useEffect(() => {
    const taking =
      takesState.status === "waiting" || takesState.status === "recording";
    if (!takeHost || !(isAppleMobile() || isAndroid())) return;
    const changed = () => {
      if (document.visibilityState !== "hidden") return;
      if (!taking && !takeHost.starting) return;
      void takeHost.stop();
      setInterrupted(LEFT_SCREEN_NOTE);
    };
    document.addEventListener("visibilitychange", changed);
    return () => document.removeEventListener("visibilitychange", changed);
  }, [takeHost, takesState.status]);

  const showBar = toolbar && (!failure || Boolean(bar));
  // Drawn by the app, outside the sandbox, so a tool can't hide that it's listening or recording.
  const statusPills = !failure && (
    <>
      {(listening.microphone || listening.midi) && (
        <StatusPill place="listening" testId="listening" dot="sm">
          <StatusPillLabel>
            {listening.microphone && listening.midi
              ? t("Listening to the microphone and MIDI")
              : listening.microphone
                ? t("Listening to the microphone")
                : t("Listening to MIDI")}
          </StatusPillLabel>
          {listening.microphone && <LevelMeter subscribe={subscribeLevel} />}
          {listening.microphone && (
            <StatusPillButton
              onClick={() => controller.current?.stopInput("microphone")}
            >
              {t("Stop mic")}
            </StatusPillButton>
          )}
          {listening.midi && (
            <StatusPillButton
              onClick={() => controller.current?.stopInput("midi")}
            >
              {t("Stop MIDI")}
            </StatusPillButton>
          )}
        </StatusPill>
      )}
      {recordKit && takeHost && (
        <recordKit.RecordingIndicator
          state={takesState}
          onStop={() => void takeHost.stop()}
        />
      )}
      {recordKit && looper && (
        <recordKit.LooperRecordingIndicator
          state={looperState}
          onStop={() => looper.finish()}
          onStopCheck={() => looper.stopMonitor()}
        />
      )}
    </>
  );

  return (
    <div
      ref={fullPage.root}
      className={c(`tool-frame ${className ?? ""} ${fullPage.className}`)}
      data-testid="tool-frame"
      data-full-page={fullPage.on || undefined}
      data-swipe-blocked={
        fullPage.on ||
        panel?.open ||
        panelRecording ||
        ["waiting", "recording"].includes(takesState.status) ||
        ["waiting", "recording", "overdubbing"].includes(looperState.status) ||
        undefined
      }
      data-height-pending={
        (contentHeight === null && !failure && !heightWaitOver) || undefined
      }
      style={
        contentHeight
          ? ({ "--content-height": `${contentHeight}px` } as CSSProperties)
          : undefined
      }
    >
      {!showBar && fullPage.bar}
      {mediaOffer && !failure && mediaKit && (
        <mediaKit.MediaPanel
          offer={mediaOffer.offer}
          mode={mediaOffer.mode}
          ask={mediaOffer.ask}
          linkAvailable={linkAvailable}
          theme={theme}
          commands={mediaCommands}
          playNow={mediaPlayNow}
          chooseFileNow={mediaChooseNow}
          onFile={(file) => {
            mediaFile.current = file;
            mediaStems.current = null;
          }}
          {...(localStems
            ? { separator: (file: Blob) => localStems(file) }
            : stemsOffered && services
              ? {
                  separator: (file: Blob) =>
                    mediaKit!.separate(file, {
                      idToken: () => services.auth.idToken(),
                    }),
                  stemsQuote: () =>
                    mediaKit!.stemsQuote({
                      idToken: () => services.auth.idToken(),
                    }),
                  onSignIn: () => services.auth.signIn().then(() => undefined),
                }
              : {})}
          onStems={(set) => {
            mediaStems.current = set
              ? mediaKit!.stemSamples(set, async (blob) =>
                  mediaKit!.monoSamples(await blob.arrayBuffer()),
                )
              : null;
          }}
          onSaveStem={(name, blob, onePress) => {
            // A part of the song, saved where recordings go. One press in the app's own templates; any
            // other tool's press gets the app's own question first, as lab.export does.
            const save = () =>
              downloadBlob(name, blob, {
                hint: { folder: "recordings", sub: tool.manifest.title },
              });
            if (onePress) return save();
            void confirm({
              ...stemSavePrompt(name, blob.size, tool.manifest.title),
              tone: "primary",
            }).then((ok) => {
              if (ok) save();
            });
          }}
          onOwnPause={() => {
            mediaOwnPauseAt.current = performance.now();
          }}
          onLeftRecording={(file, seconds) =>
            void mediaKit!.keepRecording(file, seconds, {
              id: storageKey ?? tool.manifest.id,
              title: tool.manifest.title,
            })
          }
          onState={(state) => {
            setMediaRecording(Boolean(state.recording));
            const was = mediaState.current?.playing ?? false;
            mediaState.current = state;
            if (was && !state.playing) {
              mediaPausedAt.current = performance.now();
              // Headphones went away just now: iOS paused it, but the sound plays on (decision 2, M7).
              if (
                pausedByRouteLoss({
                  pausedAt: mediaPausedAt.current,
                  lostAt: routeLostAt.current,
                  ownPauseAt: mediaOwnPauseAt.current,
                })
              )
                sendMedia({ action: "play" });
            }
            setPlaying("media", state.playing);
            const kept = songFrame.current?.kept();
            controller.current?.sendMediaState(
              kept ? { ...state, kept } : state,
            );
          }}
          onClose={() => {
            // The panel is gone before it could say so itself: the tool would go on as if the song played.
            const closed = closedMediaState(mediaState.current);
            if (closed) controller.current?.sendMediaState(closed);
            mediaState.current = null;
            mediaFile.current = null;
            setMediaOffer(null);
            setPlaying("media", false);
          }}
        />
      )}
      {video && !failure && mediaKit && (
        <mediaKit.VideoPanel
          key={JSON.stringify(video)}
          video={video}
          theme={theme}
          connect={videoLoad}
          commands={videoCommands}
          onState={(state) => {
            if (playing.current.video && !state.playing) {
              videoPausedAt.current = performance.now();
              if (
                pausedByRouteLoss({
                  pausedAt: videoPausedAt.current,
                  lostAt: routeLostAt.current,
                  ownPauseAt: videoOwnPauseAt.current,
                })
              )
                sendVideo({ action: "play" });
            }
            setPlaying("video", state.playing);
            videoState.current = state;
            controller.current?.sendVideoState(state);
          }}
          onClose={() => {
            // Without this the tool goes on as if the video were still there.
            const closed = closedVideoState(videoState.current);
            if (closed) controller.current?.sendVideoState(closed);
            videoState.current = null;
            setVideo(null);
            setPlaying("video", false);
          }}
        />
      )}
      {/* The tool and everything attached to it (its bar, mic tips, takes). One column beside a video;
          elsewhere display: contents, as if it weren't there. */}
      <div className={c("tool-frame-main")}>
        {showBar && (
          <ToolBar
            fullPage={fullPage.on}
            title={tool.manifest.title}
            onExit={fullPage.leave}
            onFullScreen={enterFullScreen}
            onReset={() => void reset()}
            failed={Boolean(failure)}
            lead={bar?.lead}
            tail={bar?.tail({
              openTuner:
                offersTuner(tool) && !failure ? () => setTunerOpen(true) : null,
            })}
            settings={
              panel &&
              !failure && (
                <Button
                  size="sm"
                  className={c("tool-bar-button")}
                  ref={panelButton}
                  onClick={(event) => {
                    panelByKey.current = event.detail === 0;
                    controller.current?.sendPanel(!panel.open);
                  }}
                  aria-haspopup="dialog"
                  aria-expanded={panel.open}
                  // What Android's Back looks for (native/shell.ts).
                  data-tool-panel-open={panel.open || undefined}
                  data-testid="tool-panel"
                  icon={
                    panel.settings ? (
                      <svg
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.75"
                        strokeLinecap="round"
                        aria-hidden="true"
                      >
                        <path d="M4 7h10M18 7h2M4 17h4M12 17h8" />
                        <circle cx="16" cy="7" r="2" />
                        <circle cx="10" cy="17" r="2" />
                      </svg>
                    ) : (
                      <svg
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.75"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        aria-hidden="true"
                      >
                        <circle cx="12" cy="12" r="9" />
                        <path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .8-1 1.5V14M12 17.5h.01" />
                      </svg>
                    )
                  }
                >
                  <span className={c("tool-bar-label")}>
                    {panel.settings ? t("Settings") : t("How to use")}
                  </span>
                </Button>
              )
            }
          >
            {/* In the bar's own row, so listening and recording signs never cover Reset or Full screen. */}
            <span className={c("tool-bar-status")}>{statusPills}</span>
            {/* A tool page offers it in ⋯ (tool/ToolPageLayout.tsx); lessons and routines keep the button. */}
            {!bar && offersTuner(tool) && !fullPage.on && (
              <Button
                size="sm"
                className={c("tool-bar-button")}
                onClick={() => setTunerOpen(true)}
                aria-haspopup="dialog"
                data-testid="open-tuner"
                icon={
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.75"
                    strokeLinecap="round"
                    aria-hidden="true"
                  >
                    <path d="M4 10v4M8 6v12M12 3v18M16 6v12M20 10v4" />
                  </svg>
                }
              >
                <span className={c("tool-bar-label")}>{t("Open tuner")}</span>
              </Button>
            )}
          </ToolBar>
        )}
        {fullPage.on && onFullPageSlot && !failure && (
          <div
            ref={onFullPageSlot}
            className={c("tool-frame-passage")}
            data-testid="full-page-passage"
          />
        )}
        <div ref={container} className={c("tool-frame-host")}>
          {/* Over the frame, the same size, until the tool has loaded: never a blank or white box. The
              controller adds the iframe to this same box. The tool's name is drawn from data-title. */}
          {startError && !failure && (
            <StartError
              onRestart={() => setGeneration((value) => value + 1)}
              onClose={() => setStartError(false)}
            />
          )}
          {soundCheck && !failure && (
            <SoundCheckCover
              state={soundCheck}
              onSkip={() => controller.current?.skipSoundCheck()}
              onReady={() => controller.current?.soundCheckReady()}
            />
          )}
          {starting !== "no" && !failure && (
            <div
              className={c("tool-placeholder")}
              data-testid="tool-placeholder"
              data-leaving={starting === "leaving" || undefined}
              // Drawn by CSS (::before), so the page's text and a screen reader don't get the name twice.
              data-title={tool.manifest.title}
              aria-hidden="true"
            >
              <span className={c("tool-placeholder-line")} />
              <span className={c("tool-placeholder-line")} />
              <span className={c("tool-placeholder-block")} />
            </div>
          )}
        </div>
        {tunerOpen && (
          <TunerDialog
            theme={theme}
            progress={progress}
            onClose={() => setTunerOpen(false)}
          />
        )}
        {/* Under the tool, so a line appearing (once the mic opens) never moves what's being clicked. */}
        {(judgesTiming(tool.html) || judgesTaps(tool.html)) && !failure && (
          <SoundCheckBar
            controller={getController}
            hears={
              judgesTiming(tool.html) &&
              tool.manifest.permissions.includes("microphone")
            }
            listening={listening.microphone}
            failed={soundCheckFailed}
            onClose={() => setSoundCheckFailed(null)}
          />
        )}
        {askingMic && !failure && (
          // Beside the browser's own prompt, which only says "use your microphone": why, and what's kept.
          <p
            className={c("mic-purpose")}
            role="status"
            data-testid="mic-purpose"
          >
            {micPurpose()}
          </p>
        )}
        {micBlocked && !askingMic && !failure && (
          <MicBlocked onClose={() => setMicBlocked(false)} />
        )}
        {!failure && !micBlocked && <StorageNotice />}
        {samplesFailed && !failure && !micBlocked && !interrupted && (
          <SamplesFailed
            onRestart={() => setGeneration((value) => value + 1)}
            onClose={() => setSamplesFailed(false)}
          />
        )}
        {interrupted && !failure && (
          <Interrupted
            note={interrupted}
            onClose={() => setInterrupted(null)}
          />
        )}
        {askingRecord && !failure && (
          <p
            className={c("mic-purpose")}
            role="status"
            data-testid="looper-mic-purpose"
          >
            {t(
              "Allow the microphone to record this loop. The sound stays on this device. Choose an audio interface if your guitar is plugged into one.",
            )}
          </p>
        )}
        {!showBar && statusPills}
        {recordKit && looper && !failure && (
          <recordKit.LooperPanel
            state={looperState}
            onStop={() => looper.stop()}
            onClear={() => {
              // At once, with Undo: the layers are kept aside for a few seconds (looper.clearKeeping).
              const kept = looper.clearKeeping();
              if (kept > 0) {
                const id = showUndo({
                  message: t("The loop was cleared."),
                  onUndo: () => {
                    if (!looper.restoreCleared(kept))
                      throw new Error("The loop has changed since.");
                  },
                });
                // Once the loop changes in any other way, the old layers can't come back: so neither does Undo.
                lastCleared.current = { id, kept };
              }
            }}
          />
        )}
        {recordKit &&
          takeHost &&
          !failure &&
          recordKit.recordsTakes(tool.html) && (
            <recordKit.RecordInputPicker
              onMicError={(error) => countRun.current(micFailure(error))}
              busy={
                takesState.status === "recording" ||
                takesState.status === "waiting"
              }
            />
          )}
        {recordKit && takeHost && !failure && (
          <recordKit.TakesPanel
            host={takeHost}
            state={takesState}
            version={takesVersion}
            onDelete={(take) =>
              confirm({
                title: t("Delete “{name}”?", { name: take.name }),
                body: t(
                  "This take will be removed from this device. This can't be undone.",
                ),
                action: t("Delete"),
                tone: "danger",
              })
            }
          />
        )}
        {saveDialog}
        <LeaveWarning dirty={loopAtRisk && !failure} />
        {pickDialog}
        {failure && (
          <div className={c("tool-frame-failure")} role="alert">
            <strong>
              {failure.status in FAILURE_TITLES
                ? t(FAILURE_TITLES[failure.status] as string)
                : undefined}
            </strong>
            {failure.reason && <p>{failure.reason}</p>}
            <Button
              variant="primary"
              onClick={() => setGeneration((value) => value + 1)}
            >
              {t("Restart tool")}
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
