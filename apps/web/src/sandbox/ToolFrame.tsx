import { settingDefaultsFromPreferences, type Excerpt, type ReviewItem, type InputSource, type MediaControl, type MediaOffer, type SettingValues, type Theme, type Tool, type Video, type VideoControl } from "@practice-lab/protocol";
import { useUserSettings } from "../app/settings";
import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import { SANDBOX_ORIGIN } from "../config";
import type { ProgressRepository } from "../services/progress";
import { SandboxController, type SandboxEvent, type SandboxStatus } from "./controller";
import { classes } from "../app/classes";
import styles from "./ToolFrame.module.css";
import { VideoPanel } from "./VideoPanel";
import { MediaPanel } from "./MediaPanel";
import { MicTiming, judgesTiming } from "./MicTiming";
import { addToolForHelp, noteToolError, removeToolForHelp, updateToolForHelp } from "../help/context";
import { useConfirm } from "../app/ConfirmDialog";
import { createExportGate, downloadFile, exportPrompt } from "./save-file";

const c = classes(styles);

interface ToolFrameProps {
  tool: Tool;
  theme: Theme;
  progress: ProgressRepository;
  /** Where its progress is saved, if not under its manifest id (see SandboxOptions.storageKey). */
  storageKey?: string;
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
   * a clock, listening or player that was running.
   */
  onActivity?: (change: "start" | "stop") => void;
  className?: string;
}

/** What is making music for the tool right now; any one of them means it's playing. */
type Playing = Record<"clock" | "microphone" | "midi" | "media" | "video", boolean>;
const NOTHING_PLAYING: Playing = { clock: false, microphone: false, midi: false, media: false, video: false };

const FAILURE_TITLES: Partial<Record<SandboxStatus, string>> = {
  unresponsive: "This tool stopped responding",
  navigated: "This tool tried to leave the sandbox",
  unavailable: "The sandbox isn't available",
};

const MAX_CONTENT_HEIGHT = 3_000;
/** Shown while the browser asks for the microphone (Apple report fix 8): why, and what stays private. */
const MIC_PURPOSE =
  "This tool needs the microphone to hear the notes and beats you play. The sound stays on this device; the tool gets only the notes and beats, never the sound itself.";

/** Runs a tool in an isolated iframe and shows a recovery screen if it has to be stopped. */
export function ToolFrame({ tool, theme, progress, storageKey, settings, review, excerpt, onEvent, onActivity, className }: ToolFrameProps) {
  const settingsKey = settings ? JSON.stringify(settings) : "";
  const reviewKey = review?.length ? JSON.stringify(review) : "";
  const excerptKey = excerpt ? JSON.stringify(excerpt) : "";
  // The musician's usual tempo, clef and sound, where the tool has those settings.
  const { settings: preferences } = useUserSettings();
  const defaultsKey = JSON.stringify(settingDefaultsFromPreferences(preferences));
  const container = useRef<HTMLDivElement>(null);
  const controller = useRef<SandboxController | null>(null);
  const getController = useCallback(() => controller.current, []);
  const latest = useRef({ theme, onEvent, onActivity });
  latest.current = { theme, onEvent, onActivity };
  const playing = useRef<Playing>({ ...NOTHING_PLAYING });
  /** Record whether one source is playing, and report when the tool as a whole starts or stops. */
  const setPlaying = useCallback((source: keyof Playing, active: boolean) => {
    const before = Object.values(playing.current).some(Boolean);
    playing.current = { ...playing.current, [source]: active };
    const now = Object.values(playing.current).some(Boolean);
    if (now && !before) latest.current.onActivity?.("start");
    else if (before && !now) latest.current.onActivity?.("stop");
  }, []);
  const stopPlaying = useCallback(() => {
    const before = Object.values(playing.current).some(Boolean);
    playing.current = { ...NOTHING_PLAYING };
    if (before) latest.current.onActivity?.("stop");
  }, []);
  const [generation, setGeneration] = useState(0);
  const [failure, setFailure] = useState<{ status: SandboxStatus; reason?: string } | null>(null);
  const [listening, setListening] = useState<Record<InputSource, boolean>>({ microphone: false, midi: false });
  const [askingMic, setAskingMic] = useState(false);
  // Full tool stages use the reported height so scrolling stays on the page.
  const [contentHeight, setContentHeight] = useState<number | null>(null);
  // lab.video / lab.youtube: the video the tool offered, and its commands in order.
  const [video, setVideo] = useState<Video | null>(null);
  const [videoCommands, setVideoCommands] = useState<{ id: number; command: VideoControl }[]>([]);
  // lab.media / lab.audio: the player the tool offered, and its commands in order.
  const [mediaOffer, setMediaOffer] = useState<{ offer: MediaOffer; mode: "audio" | "media" } | null>(null);
  const [mediaCommands, setMediaCommands] = useState<{ id: number; command: MediaControl }[]>([]);
  const commandId = useRef(0);
  // lab.export: the app's own "Save Groove 3.mid?" before any file reaches the musician's device.
  const { confirm, dialog: saveDialog } = useConfirm();
  // What page help knows about this tool (its frame can't be read): manifest, presets, errors.
  const helpId = useRef<string | null>(null);
  useEffect(() => {
    const id = addToolForHelp({ manifest: tool.manifest, presets: settingsKey ? (JSON.parse(settingsKey) as SettingValues) : null, listening: [], failure: null, errors: [] });
    helpId.current = id;
    return () => {
      removeToolForHelp(id);
      helpId.current = null;
    };
  }, [tool, settingsKey]);
  useEffect(() => {
    if (!helpId.current) return;
    updateToolForHelp(helpId.current, {
      listening: (Object.keys(listening) as InputSource[]).filter((source) => listening[source]),
      failure: failure ? `${FAILURE_TITLES[failure.status] ?? failure.status}${failure.reason ? `: ${failure.reason}` : ""}` : null,
    });
  }, [listening, failure]);

  useEffect(() => {
    if (!container.current) return;
    setFailure(null);
    setListening({ microphone: false, midi: false });
    setContentHeight(null);
    setVideo(null);
    setVideoCommands([]);
    setMediaOffer(null);
    setMediaCommands([]);
    stopPlaying();
    const instance = new SandboxController({
      container: container.current,
      sandboxOrigin: SANDBOX_ORIGIN,
      tool,
      theme: latest.current.theme,
      progress,
      ...(storageKey ? { storageKey } : {}),
      settings: settingsKey ? (JSON.parse(settingsKey) as SettingValues) : null,
      review: reviewKey ? (JSON.parse(reviewKey) as (string | ReviewItem)[]) : null,
      excerpt: excerptKey ? (JSON.parse(excerptKey) as Excerpt) : null,
      defaults: JSON.parse(defaultsKey) as SettingValues,
      saveFile: createExportGate({
        confirm: (file) => confirm({ ...exportPrompt(file, tool.manifest.title), tone: "primary" }),
        download: (file) => downloadFile(file),
        alive: () => controller.current === instance,
      }),
      onEvent: (event) => {
        if (helpId.current && (event.kind === "error" || (event.kind === "console" && event.level === "error"))) noteToolError(helpId.current, event.message);
        if (event.kind === "status" && FAILURE_TITLES[event.status]) setFailure({ status: event.status, reason: event.reason });
        if (event.kind === "input") setListening((current) => ({ ...current, [event.source]: event.active }));
        if (event.kind === "input-asking" && event.source === "microphone") setAskingMic(event.asking);
        if (event.kind === "status" && FAILURE_TITLES[event.status]) {
          setListening({ microphone: false, midi: false });
          stopPlaying();
        }
        if (event.kind === "activity") {
          if (event.source === "sound") latest.current.onActivity?.("start");
          else setPlaying(event.source, event.active);
          return;
        }
        if (event.kind === "video") {
          setVideo(event.video);
          if (!event.video) setPlaying("video", false);
          return;
        }
        if (event.kind === "video-control") {
          const id = ++commandId.current;
          setVideoCommands((list) => [...list.slice(-20), { id, command: event.command }]);
          return;
        }
        if (event.kind === "media-offer") {
          setMediaOffer(event.offer ? { offer: event.offer, mode: event.mode } : null);
          if (!event.offer) setPlaying("media", false);
          return;
        }
        if (event.kind === "media-control") {
          const id = ++commandId.current;
          setMediaCommands((list) => [...list.slice(-20), { id, command: event.command }]);
          return;
        }
        if (event.kind === "size") {
          // Capped so a tool can't make the page endlessly tall.
          setContentHeight(Math.min(MAX_CONTENT_HEIGHT, event.height));
          return;
        }
        latest.current.onEvent?.(event);
      },
    });
    controller.current = instance;
    return () => {
      instance.dispose();
      controller.current = null;
    };
  }, [tool, progress, storageKey, generation, settingsKey, reviewKey, defaultsKey, excerptKey, setPlaying, stopPlaying, confirm]);

  useEffect(() => {
    controller.current?.setTheme(theme);
  }, [theme]);

  return (
    <div
      className={c(`tool-frame ${className ?? ""}`)}
      data-testid="tool-frame"
      style={contentHeight ? ({ "--content-height": `${contentHeight}px` } as CSSProperties) : undefined}
    >
      {mediaOffer && !failure && (
        <MediaPanel offer={mediaOffer.offer} mode={mediaOffer.mode} commands={mediaCommands}
          onState={(state) => { setPlaying("media", state.playing); controller.current?.sendMediaState(state); }}
          onClose={() => { setMediaOffer(null); setPlaying("media", false); }} />
      )}
      {video && !failure && (
        <VideoPanel key={JSON.stringify(video)} video={video} theme={theme} commands={videoCommands}
          onState={(state) => { setPlaying("video", state.playing); controller.current?.sendVideoState(state); }}
          onClose={() => { setVideo(null); setPlaying("video", false); }} />
      )}
      <div ref={container} className={c("tool-frame-host")} />
      {/* Under the tool, so the tip appearing (once the mic opens) never moves what's being clicked. */}
      {tool.manifest.permissions.includes("microphone") && !failure && <MicTiming controller={getController} timing={judgesTiming(tool.html)} listening={listening.microphone} />}
      {askingMic && !failure && (
        // Beside the browser's own prompt, which only says "use your microphone": why, and what's kept.
        <p className={c("mic-purpose")} role="status" data-testid="mic-purpose">
          {MIC_PURPOSE}
        </p>
      )}
      {(listening.microphone || listening.midi) && !failure && (
        // Drawn by the app, outside the sandbox, so a tool can't hide that it's listening.
        <div className={c("listening")} role="status" data-testid="listening">
          <span className={c("listening-dot")} aria-hidden="true" />
          {listening.microphone && listening.midi ? "Listening to the microphone and MIDI" : listening.microphone ? "Listening to the microphone" : "Listening to MIDI"}
          {listening.microphone && <button type="button" onClick={() => controller.current?.stopInput("microphone")}>Stop mic</button>}
          {listening.midi && <button type="button" onClick={() => controller.current?.stopInput("midi")}>Stop MIDI</button>}
        </div>
      )}
      {saveDialog}
      {failure && (
        <div className={c("tool-frame-failure")} role="alert">
          <strong>{FAILURE_TITLES[failure.status]}</strong>
          {failure.reason && <p>{failure.reason}</p>}
          <button type="button" className={c("primary")} onClick={() => setGeneration((value) => value + 1)}>
            Restart tool
          </button>
        </div>
      )}
    </div>
  );
}
