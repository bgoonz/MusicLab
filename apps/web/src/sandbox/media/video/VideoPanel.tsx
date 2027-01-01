import {
  newMarkerId,
  VIDEO_CAPABILITIES,
  VIDEO_PROVIDER_NAMES,
  VideoPlayerKeySchema,
  VideoPlayerStateSchema,
  applyMarkerControl,
  markerLoop,
  tidyMarkers,
  videoMarkerKey,
  type Marker,
  type Video,
  type VideoControl,
  type VideoPlayback,
  type VideoPlayerControl,
  type VideoState,
} from "@practice-lab/protocol";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { SANDBOX_ORIGIN } from "../../../config";
import styles from "../../ToolFrame.module.css";
import { MarkerList } from "../markers/MarkerList";
import {
  loadMarkers,
  restoreMarker,
  sameMarkers,
  updateMarkers,
} from "../markers/markerStore";
import { coverPage } from "../../../app/interaction/dialogs/cover";
import { showUndo } from "../../../app/interaction/undo-and-retry/undo";
import { t } from "../../../i18n";
import { videoLayout } from "./video-layout";

function playerUrl(video: Video, theme: "light" | "dark") {
  const url = new URL(`/${video.source.provider}.html`, SANDBOX_ORIGIN);
  // The fragment carries the video locally without putting it in the HTTP request.
  url.hash = new URLSearchParams({
    video: JSON.stringify(video),
    theme,
  }).toString();
  return url.href;
}

/**
 * Command entries a panel has applied. The frame keeps its list of commands when the tool offers
 * another video, and that video's panel is a new one: without this it would apply the last video's
 * marker commands again, to this video's saved markers.
 */
const appliedCommands = new WeakSet<object>();

/** The commands after `after` that no panel has applied yet, now marked applied. */
export function takeNewCommands<T extends { id: number }>(
  commands: readonly T[],
  after: number,
): T[] {
  const fresh = commands.filter(
    (entry) => entry.id > after && !appliedCommands.has(entry),
  );
  for (const entry of fresh) appliedCommands.add(entry);
  return fresh;
}

/**
 * A video a tool offered (lab.video or lab.youtube), shown by the site's own player in a page on
 * the sandbox origin. Nothing connects to the site until the musician chooses to load it. Commands
 * from the tool go to the player page; its state comes back through `onState`. Markers stay here,
 * saved on this device per video, and are added to the state the tool hears.
 */
export function VideoPanel({
  video,
  theme,
  commands,
  onState,
  onClose,
  loadImmediately = false,
  connect = false,
  embed = false,
}: {
  video: Video;
  theme: "light" | "dark";
  /** Commands from the tool, newest last; each is applied once. */
  commands: readonly { id: number; command: VideoControl }[];
  onState?: (state: VideoState) => void;
  onClose?: () => void;
  embed?: boolean;
  /** True when the musician has just chosen to open a saved video. */
  loadImmediately?: boolean;
  /**
   * Load the player without the Load button and without playing: the musician has just pasted or
   * typed this video's link in the tool, which is their choice to connect to the site.
   */
  connect?: boolean;
}) {
  const name = VIDEO_PROVIDER_NAMES[video.source.provider];
  const portrait =
    video.source.provider !== "youtube" && video.source.provider !== "facebook";
  const [player, setPlayer] = useState<string | null>(() =>
    loadImmediately || connect || embed ? playerUrl(video, theme) : null,
  );
  // The same video asked to load after it was offered (the musician pasted its link again).
  useEffect(() => {
    if (connect) setPlayer((current) => current ?? playerUrl(video, theme));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only a new request to connect; a loaded player keeps its address
  }, [connect]);
  const [size, setSize] = useState(35);
  const [fullPage, setFullPage] = useState(false);
  const section = useRef<HTMLElement>(null);
  const fullPageButton = useRef<HTMLButtonElement>(null);
  const exitButton = useRef<HTMLButtonElement>(null);
  /** Full page: where the page's Undo message is drawn, over the video (app/interaction/dialogs/cover.ts). */
  const over = useRef<HTMLDivElement>(null);
  /** The tool frame's width and the window's size, for videoLayout. */
  const [space, setSpace] = useState({ frame: 0, width: 0, height: 0 });
  const frame = useRef<HTMLIFrameElement>(null);
  const applied = useRef(0);
  const requestedPlay = useRef(false);
  const can = VIDEO_CAPABILITIES[video.source.provider];
  const markerKey = videoMarkerKey(video.source);
  const [markers, setMarkers] = useState<readonly Marker[]>(() =>
    loadMarkers(markerKey),
  );
  const latest = useRef(onState);
  latest.current = onState;
  /** The player's latest state, so marker changes can be told to the tool without waiting for it. */
  const playback = useRef<VideoPlayback>({
    provider: video.source.provider,
    loaded: false,
    playing: false,
    time: 0,
    duration: 0,
    rate: 1,
    start: video.start ?? 0,
    end: video.end ?? null,
    loop: video.loop ?? false,
    gap: video.gap ?? 0,
    passes: 0,
  });
  const marks = useRef(markers);
  const keyNow = useRef(markerKey);
  keyNow.current = markerKey;
  marks.current = markers;
  const tell = () =>
    latest.current?.({ ...playback.current, markers: [...marks.current] });

  function changeMarkers(
    change: (current: readonly Marker[]) => readonly Marker[],
  ) {
    const next = updateMarkers(markerKey, change);
    if (sameMarkers(next, marks.current)) return;
    marks.current = next;
    setMarkers(next);
  }

  // Before the musician loads it, the tool hears that it isn't loaded yet; and whenever markers change.
  useEffect(() => {
    tell();
  }, [video, markers]);

  useEffect(() => {
    if (!player) return;
    function listen(event: MessageEvent) {
      if (
        event.source !== frame.current?.contentWindow ||
        event.origin !== SANDBOX_ORIGIN
      )
        return;
      // Escape pressed in the player page (its controls had focus) leaves full page too.
      if (VideoPlayerKeySchema.safeParse(event.data).success) {
        setFullPage(false);
        return;
      }
      const parsed = VideoPlayerStateSchema.safeParse(event.data);
      if (
        parsed.success &&
        parsed.data.state.provider === video.source.provider
      ) {
        playback.current = parsed.data.state;
        tell();
        if (
          loadImmediately &&
          parsed.data.state.loaded &&
          !requestedPlay.current
        ) {
          requestedPlay.current = true;
          send({ action: "play" });
        }
      }
    }
    window.addEventListener("message", listen);
    return () => window.removeEventListener("message", listen);
  }, [player, video.source.provider, loadImmediately]);

  const send = (command: { action: "hello" } | VideoPlayerControl) =>
    frame.current?.contentWindow?.postMessage(
      { type: "lab-video-command", command },
      SANDBOX_ORIGIN,
    );

  const tellCompact = (compact: boolean) =>
    frame.current?.contentWindow?.postMessage(
      { type: "lab-video-compact", compact },
      SANDBOX_ORIGIN,
    );

  /** Loop between two markers (or times): one batched setting, then go to the start. */
  function loopBetween(
    from: string | number,
    to: string | number | null,
    list: readonly Marker[],
    play: boolean,
  ) {
    const duration = playback.current.duration;
    const passage = markerLoop(list, from, to, duration || 86_400);
    if (!passage || !player) return;
    const toEnd = duration
      ? passage.end >= duration - 0.05
      : passage.end >= 86_400;
    send({
      action: "set",
      settings: {
        start: passage.start,
        end: toEnd ? null : passage.end,
        loop: true,
      },
    });
    send({ action: "seek", time: passage.start });
    if (play) send({ action: "play" });
  }

  // Commands from the tool. Markers are kept here (even before the player loads); player commands
  // sent before the player's page is asked for are dropped.
  useEffect(() => {
    for (const { id, command } of takeNewCommands(commands, applied.current)) {
      applied.current = id;
      switch (command.action) {
        case "marker-add":
        case "marker-remove":
        case "marker-rename":
          changeMarkers((current) =>
            applyMarkerControl(
              current,
              command,
              playback.current.duration || Infinity,
            ),
          );
          break;
        case "loop-between":
          loopBetween(command.from, command.to, marks.current, false);
          break;
        case "set": {
          const { markers: replace, ...settings } = command.settings;
          if (replace !== undefined)
            changeMarkers(() =>
              tidyMarkers(replace, playback.current.duration || Infinity),
            );
          if (player && Object.keys(settings).length)
            send({ action: "set", settings });
          break;
        }
        default:
          if (player) send(command);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- run each command once, when it arrives or the player loads
  }, [commands, player]);

  // The frame's width decides whether the video fits beside the tool (VideoPanel sits inside it).
  useEffect(() => {
    const host = section.current?.parentElement;
    if (!host) return;
    const measure = () =>
      setSpace({
        frame: host.clientWidth,
        width: window.innerWidth,
        height: window.innerHeight,
      });
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(host);
    window.addEventListener("resize", measure);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, []);

  // Full page: the panel covers the window (the app's own cover, not the browser's full screen, which
  // would show only YouTube's player); Escape or Exit full page leaves it.
  useEffect(() => {
    if (!fullPage) return;
    const html = document.documentElement;
    const before = html.style.overflow;
    html.style.overflow = "hidden";
    const uncover = over.current ? coverPage(over.current) : null;
    exitButton.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      // The page's own Escape (a lab.view full page around the tool, the dialog a saved video plays in)
      // waits for the next press.
      event.stopImmediatePropagation();
      event.preventDefault();
      setFullPage(false);
    };
    window.addEventListener("keydown", onKey, true);
    return () => {
      uncover?.();
      html.style.overflow = before;
      window.removeEventListener("keydown", onKey, true);
      // eslint-disable-next-line react-hooks/exhaustive-deps -- read late on purpose: focus the button that is on screen after leaving full page
      fullPageButton.current?.focus();
    };
  }, [fullPage]);

  const layout = videoLayout({
    frame: fullPage ? space.width : space.frame,
    viewport: space.height,
    window: space.width,
    size,
    portrait,
    fullPage,
  });
  useEffect(() => {
    if (!player) return;
    frame.current?.contentWindow?.postMessage(
      { type: "lab-video-compact", compact: layout.compact },
      SANDBOX_ORIGIN,
    );
  }, [player, layout.compact]);
  const dimensions = {
    "--video-panel-width": `${layout.panelWidth}px`,
    "--youtube-width": `${layout.playerWidth}px`,
    "--youtube-height": `${layout.playerHeight}px`,
  } as CSSProperties;
  const measured = Boolean(player) && space.frame > 0;
  return (
    <section
      ref={section}
      className={styles["youtube-panel"]}
      style={measured ? dimensions : undefined}
      aria-label={t("{name} practice video", { name })}
      data-testid="video-panel"
      data-layout={
        !player
          ? undefined
          : fullPage
            ? "full-page"
            : layout.side
              ? "side"
              : "stacked"
      }
      role={fullPage ? "dialog" : undefined}
      aria-modal={fullPage || undefined}
    >
      {/* First and without a box, so the panel's own layout doesn't see it. */}
      {fullPage && <div ref={over} style={{ display: "contents" }} />}
      {fullPage && (
        <div className={styles["youtube-full-bar"]}>
          <span className={styles["youtube-full-title"]}>
            {t("{name} practice video", { name })}
          </span>
          <button
            ref={exitButton}
            type="button"
            onClick={() => setFullPage(false)}
            data-testid="video-full-page-exit"
          >
            {t("Exit full page")}
          </button>
        </div>
      )}
      <div className={styles["youtube-actions"]} hidden={fullPage}>
        {!player && (
          <>
            <span>
              {t("Loading this player connects to {name}.", { name })}
            </span>
            <button
              type="button"
              onClick={() => setPlayer(playerUrl(video, theme))}
            >
              {t("Load {name} video", { name })}
            </button>
          </>
        )}
        {player && (
          <label className={styles["youtube-size"]}>
            {t("Player size")}
            <input
              type="range"
              min={0}
              max={100}
              step={1}
              value={size}
              onChange={(event) => setSize(event.currentTarget.valueAsNumber)}
            />
          </label>
        )}
        {player && (
          <button
            ref={fullPageButton}
            type="button"
            onClick={() => setFullPage(true)}
            data-testid="video-full-page"
            title={t(
              "Show the video across the whole window, with its practice controls under it",
            )}
          >
            {t("Full page")}
          </button>
        )}
        {onClose && (
          <button type="button" autoFocus={loadImmediately} onClick={onClose}>
            {t("Dismiss video")}
          </button>
        )}
      </div>
      {player && (
        <iframe
          ref={frame}
          className={styles["youtube-player"]}
          src={player}
          loading={embed ? "lazy" : undefined}
          title={t("{name} practice video", { name })}
          sandbox="allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox"
          referrerPolicy="strict-origin"
          allow="autoplay; encrypted-media; fullscreen; picture-in-picture"
          allowFullScreen
          onLoad={() => {
            send({ action: "hello" });
            tellCompact(layout.compact);
          }}
        />
      )}
      {(can.state || markers.length > 0) && (
        <MarkerList
          markers={markers}
          canAdd={Boolean(player) && can.state}
          canJump={Boolean(player) && can.control}
          canLoop={Boolean(player) && can.loop}
          onAdd={() =>
            changeMarkers((current) =>
              applyMarkerControl(
                current,
                {
                  action: "marker-add",
                  marker: {
                    id: newMarkerId(),
                    time: playback.current.time,
                    name: t("Marker {number}", {
                      number: current.length + 1,
                    }),
                  },
                },
                playback.current.duration || Infinity,
              ),
            )
          }
          onJump={(m) => send({ action: "seek", time: m.time })}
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
            const key = markerKey;
            showUndo({
              message: t('Removed the marker "{name}".', { name: m.name }),
              onUndo: () => {
                const next = restoreMarker(key, m);
                if (key === keyNow.current) setMarkers(next);
              },
            });
          }}
        />
      )}
    </section>
  );
}
