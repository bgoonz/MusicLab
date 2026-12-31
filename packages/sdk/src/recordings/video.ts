import {
  VIDEO_CAPABILITIES,
  VIDEO_PROVIDER_NAMES,
  VideoControlSchema,
  VideoOptionsSchema,
  VideoSchema,
  readVideoLink,
  type InputEvent,
  type RequestMethod,
  type VideoCapabilities,
  type VideoControl,
  type VideoOptions,
  type VideoProvider,
  type VideoSource,
  type VideoState,
} from "@practice-lab/protocol";
import {
  freezeMarkers,
  markerMethods,
  readMarkerList,
  type MarkerInput,
} from "./markers";
import { tell } from "../listeners";

/**
 * lab.video.show options: the passage, repeat, speed and gap, and `load: true` to load the player
 * straight away for a link the musician has just pasted or typed (no "Load … video" press).
 */
export type VideoShowOptions = VideoOptions & { load?: boolean };
export type { VideoOptions };

/** What lab.video.read() returns for a link. */
export type VideoLinkInfo =
  | {
      ok: true;
      provider: VideoProvider;
      name: string;
      capabilities: VideoCapabilities;
      source: VideoSource;
    }
  | { ok: false; error: string };

const NONE: VideoState = {
  provider: "youtube",
  loaded: false,
  playing: false,
  time: 0,
  duration: 0,
  rate: 1,
  start: 0,
  end: null,
  loop: false,
  gap: 0,
  passes: 0,
  markers: [],
};

/**
 * lab.video: a YouTube, TikTok, Facebook or Instagram video shown by that site's own player in the
 * app. Nothing is downloaded. The tool offers a video, controls it as far as the site allows, and
 * hears where it is. Needs "video" in the manifest permissions.
 */
export function createVideo(
  allowed: boolean,
  request: (method: RequestMethod, params?: unknown) => Promise<unknown>,
  onInput: (listener: (event: InputEvent) => void) => void,
) {
  let state: VideoState = NONE;
  let offered: VideoProvider | null = null;
  const listeners = new Set<(state: VideoState) => void>();
  if (allowed) {
    onInput((event) => {
      if (event.kind !== "video") return;
      state = Object.freeze({
        ...event.state,
        markers: freezeMarkers(event.state.markers) as VideoState["markers"],
      });
      tell(listeners, state);
    });
  }

  function check() {
    if (!allowed)
      throw new Error(
        'This tool needs "video" in its manifest permissions to use lab.video.',
      );
  }
  async function control(command: VideoControl) {
    check();
    const parsed = VideoControlSchema.safeParse(command);
    if (!parsed.success)
      throw new RangeError(
        "Times are seconds from 0 to 86400, the rate is 0.25 to 2 and the gap 0 to 10 seconds.",
      );
    await request("video.control", parsed.data);
  }
  const markers = markerMethods(
    check,
    (command) => request("video.control", command).then(() => {}),
    () => state,
  );

  function read(link: string): VideoLinkInfo {
    const result = readVideoLink(link);
    if (!result.ok) return result;
    const { provider } = result.source;
    return Object.freeze({
      ok: true as const,
      provider,
      name: VIDEO_PROVIDER_NAMES[provider],
      capabilities: VIDEO_CAPABILITIES[provider],
      source: result.source,
    });
  }

  return Object.freeze({
    /** Check a link without showing anything: which site, and what its player allows. */
    read,
    /** What each site's player allows: control, loop, rate, state. */
    capabilities: VIDEO_CAPABILITIES,
    /**
     * Offer a video. The app shows it once the musician chooses to load it (that connects to the
     * site); with `load: true`, right after the musician pasted or typed the link in the tool, the app
     * loads it at once. Throws a TypeError with a plain-language reason when the link can't be used.
     */
    async show(
      link: string,
      options: VideoShowOptions = {},
    ): Promise<VideoLinkInfo & { ok: true; loading: boolean }> {
      check();
      const info = read(link);
      if (!info.ok) throw new TypeError(info.error);
      const { load, ...passage } = options ?? {};
      const checked = VideoOptionsSchema.safeParse(passage);
      const video = VideoSchema.safeParse({
        ...(checked.success ? checked.data : passage),
        source: info.source,
      });
      if (!checked.success || !video.success) {
        throw new RangeError(
          "Use seconds from 0 to 86400 with end after start, a rate from 0.25 to 2 and a gap of 0 to 10 seconds.",
        );
      }
      // The app answers true when it loads the player now (load: true, right after typing or a press).
      const loading =
        (await request("video.player", {
          action: "show",
          video: video.data,
          ...(load === true ? { load: true } : {}),
        })) === true;
      offered = info.provider;
      state = Object.freeze({
        ...NONE,
        provider: info.provider,
        start: video.data.start ?? 0,
        end: video.data.end ?? null,
        loop: video.data.loop ?? false,
        gap: video.data.gap ?? 0,
      });
      return Object.freeze({ ...info, loading });
    },
    /** Remove the video. */
    async hide(): Promise<void> {
      check();
      offered = null;
      await request("video.player", { action: "hide" });
    },
    play: () => control({ action: "play" }),
    pause: () => control({ action: "pause" }),
    seek: (time: number) => control({ action: "seek", time }),
    /** Loop (or play) from start to end in seconds; end null plays to the end of the video. */
    setRange: (start: number, end: number | null) =>
      control({ action: "range", start, end }),
    setLoop: (loop: boolean) => control({ action: "loop", loop }),
    /** Speed 0.25–2 (YouTube only, rounded to a speed it offers). */
    setRate: (rate: number) => control({ action: "rate", rate }),
    /** Seconds to wait before each repeat (0–10). */
    setGap: (gap: number) => control({ action: "gap", gap }),
    /** Change several settings in one go: any of start, end (null = to the end), loop, rate, gap and markers (replaces them all). */
    set: async (settings: {
      start?: number;
      end?: number | null;
      loop?: boolean;
      rate?: number;
      gap?: number;
      markers?: readonly MarkerInput[];
    }) => {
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
    /** The player's latest state. `loaded` is false until the musician loads it. */
    get state(): VideoState {
      return state;
    },
    /** The site of the video currently offered, or null. */
    get provider(): VideoProvider | null {
      return offered;
    },
    /** Markers on this video ({ id, time, name }), in time order. Saved per video on this device, not per tool. */
    get markers(): VideoState["markers"] {
      return state.markers;
    },
    ...markers,
    /** Hear every change: loaded, play or pause, the position (a few times a second), range, passes. */
    onChange(listener: (state: VideoState) => void): () => void {
      check();
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  });
}
