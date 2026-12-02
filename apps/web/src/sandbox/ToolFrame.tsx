import { settingDefaultsFromPreferences, type AudioControl, type AudioOffer, type Excerpt, type InputSource, type SettingValues, type Theme, type Tool, type YouTubeVideo } from "@practice-lab/protocol";
import { useUserSettings } from "../app/settings";
import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import { SANDBOX_ORIGIN } from "../config";
import type { ProgressRepository } from "../services/progress";
import { SandboxController, type SandboxEvent, type SandboxStatus } from "./controller";
import { classes } from "../app/classes";
import styles from "./ToolFrame.module.css";
import { YouTubePanel } from "./YouTubePanel";
import { AudioPanel } from "./AudioPanel";
import { MicTiming } from "./MicTiming";

const c = classes(styles);

interface ToolFrameProps {
  tool: Tool;
  theme: Theme;
  progress: ProgressRepository;
  /** Where its progress is saved, if not under its manifest id (see SandboxOptions.storageKey). */
  storageKey?: string;
  /** Preset values for the tool's declared settings. Changing them restarts the tool. */
  settings?: SettingValues | null;
  /** Items to bring back (for tools with "review": true). Changing them restarts the tool. */
  review?: string[] | null;
  /** A passage for tools with "excerpt": true. Changing it restarts the tool. */
  excerpt?: Excerpt | null;
  onEvent?: (event: SandboxEvent) => void;
  className?: string;
}

const FAILURE_TITLES: Partial<Record<SandboxStatus, string>> = {
  unresponsive: "This tool stopped responding",
  navigated: "This tool tried to leave the sandbox",
  unavailable: "The sandbox isn't available",
};

const MAX_CONTENT_HEIGHT = 3_000;

/** Runs a tool in an isolated iframe and shows a recovery screen if it has to be stopped. */
export function ToolFrame({ tool, theme, progress, storageKey, settings, review, excerpt, onEvent, className }: ToolFrameProps) {
  const settingsKey = settings ? JSON.stringify(settings) : "";
  const reviewKey = review?.length ? JSON.stringify(review) : "";
  const excerptKey = excerpt ? JSON.stringify(excerpt) : "";
  // The musician's usual tempo, clef and sound, where the tool has those settings.
  const { settings: preferences } = useUserSettings();
  const defaultsKey = JSON.stringify(settingDefaultsFromPreferences(preferences));
  const container = useRef<HTMLDivElement>(null);
  const controller = useRef<SandboxController | null>(null);
  const getController = useCallback(() => controller.current, []);
  const latest = useRef({ theme, onEvent });
  latest.current = { theme, onEvent };
  const [generation, setGeneration] = useState(0);
  const [failure, setFailure] = useState<{ status: SandboxStatus; reason?: string } | null>(null);
  const [listening, setListening] = useState<Record<InputSource, boolean>>({ microphone: false, midi: false });
  // The tool's content height. On phones the stage grows to it so the page, not the frame, scrolls.
  const [contentHeight, setContentHeight] = useState<number | null>(null);
  const [video, setVideo] = useState<YouTubeVideo | null>(null);
  // lab.audio: the player the tool offered, and its commands in order (phase 16).
  const [audioOffer, setAudioOffer] = useState<AudioOffer | null>(null);
  const [audioCommands, setAudioCommands] = useState<{ id: number; command: AudioControl }[]>([]);
  const audioCommandId = useRef(0);

  useEffect(() => {
    if (!container.current) return;
    setFailure(null);
    setListening({ microphone: false, midi: false });
    setContentHeight(null);
    setVideo(null);
    setAudioOffer(null);
    setAudioCommands([]);
    const instance = new SandboxController({
      container: container.current,
      sandboxOrigin: SANDBOX_ORIGIN,
      tool,
      theme: latest.current.theme,
      progress,
      ...(storageKey ? { storageKey } : {}),
      settings: settingsKey ? (JSON.parse(settingsKey) as SettingValues) : null,
      review: reviewKey ? (JSON.parse(reviewKey) as string[]) : null,
      excerpt: excerptKey ? (JSON.parse(excerptKey) as Excerpt) : null,
      defaults: JSON.parse(defaultsKey) as SettingValues,
      onEvent: (event) => {
        if (event.kind === "status" && FAILURE_TITLES[event.status]) setFailure({ status: event.status, reason: event.reason });
        if (event.kind === "input") setListening((current) => ({ ...current, [event.source]: event.active }));
        if (event.kind === "status" && FAILURE_TITLES[event.status]) setListening({ microphone: false, midi: false });
        if (event.kind === "youtube") {
          setVideo(event.video);
          return;
        }
        if (event.kind === "audio-offer") {
          setAudioOffer(event.offer);
          return;
        }
        if (event.kind === "audio-control") {
          const id = ++audioCommandId.current;
          setAudioCommands((list) => [...list.slice(-20), { id, command: event.command }]);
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
  }, [tool, progress, storageKey, generation, settingsKey, reviewKey, defaultsKey, excerptKey]);

  useEffect(() => {
    controller.current?.setTheme(theme);
  }, [theme]);

  return (
    <div
      className={c(`tool-frame ${className ?? ""}`)}
      data-testid="tool-frame"
      style={contentHeight ? ({ "--content-height": `${contentHeight}px` } as CSSProperties) : undefined}
    >
      {tool.manifest.permissions.includes("microphone") && !failure && <MicTiming controller={getController} />}
      {audioOffer && !failure && (
        <AudioPanel offer={audioOffer} commands={audioCommands} onState={(state) => controller.current?.sendAudioState(state)} onClose={() => setAudioOffer(null)} />
      )}
      {video && !failure && (
        <YouTubePanel key={JSON.stringify(video)} video={video} theme={theme} onClose={() => setVideo(null)} />
      )}
      <div ref={container} className={c("tool-frame-host")} />
      {(listening.microphone || listening.midi) && !failure && (
        // Drawn by the app, outside the sandbox, so a tool can't hide that it's listening.
        <div className={c("listening")} role="status" data-testid="listening">
          <span className={c("listening-dot")} aria-hidden="true" />
          {listening.microphone && listening.midi ? "Listening to the microphone and MIDI" : listening.microphone ? "Listening to the microphone" : "Listening to MIDI"}
          {listening.microphone && <button type="button" onClick={() => controller.current?.stopInput("microphone")}>Stop mic</button>}
          {listening.midi && <button type="button" onClick={() => controller.current?.stopInput("midi")}>Stop MIDI</button>}
        </div>
      )}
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
