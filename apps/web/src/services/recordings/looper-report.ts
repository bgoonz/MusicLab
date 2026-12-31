/**
 * The Looper sound report: what the phone's sound did in the last few recordings, for Bryan to share when a
 * layer or a count-in comes out wrong (Settings › Timing measurements). Built after two faults with AirPods
 * that no Simulator or test could show (28 December 2026, docs/log/songs-and-sound/2026-12-28-looper-airpods.md).
 *
 * For each recording: which microphone was asked for and which one answered, the sample rates, the delays the
 * browser and the phone report, each route change, and when each count was due, should have been heard and was
 * drawn. Never sound, and never a name: devices are written as "built-in", "headphones" or "other" (a
 * headphone's name is often a person's). Kept on this device, the last NOTES lines.
 */
import { onCaptureChange, describeAudioSession } from "../sound/audio-session";
import { currentOutput, outputForTool } from "../sound/output-device";
import { micKind } from "../sound/phone-mic";
import { onPhoneSound } from "../sound/phone-sound";

const KEY = "practice-lab:looper-report";
const NOTES = 160;

interface Note {
  at: string;
  what: string;
  data: Record<string, unknown>;
}

function load(): Note[] {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? "[]") as unknown;
    return Array.isArray(raw) ? (raw as Note[]) : [];
  } catch {
    return [];
  }
}

/** Add a line. Never throws: the report must not get in a recording's way. */
export function noteLooper(what: string, data: Record<string, unknown>) {
  try {
    const notes = [...load(), { at: new Date().toISOString(), what, data }];
    localStorage.setItem(KEY, JSON.stringify(notes.slice(-NOTES)));
  } catch {
    /* no storage here */
  }
}

export const hasLooperReport = () => load().length > 0;

/** The report as text, one line for each note. */
export function looperReportText(app = ""): string {
  const agent = globalThis.navigator?.userAgent ?? "";
  return [
    "Practice Lab: Looper sound report",
    [app, agent].filter(Boolean).join(" · "),
    ...load().map(
      (note) => `${note.at} ${note.what} ${JSON.stringify(note.data)}`,
    ),
  ].join("\n");
}

/** The phone's session as the app sees it, without the names of devices. (WebKit records in a session of its own.) */
async function phoneSide(): Promise<Record<string, unknown>> {
  const details = await describeAudioSession().catch(() => ({}));
  const { outputNames: _name, ...rest } = details as Record<string, unknown>;
  return rest;
}

const ms = (seconds: number | undefined) =>
  seconds === undefined ? null : Math.round(seconds * 10_000) / 10;

/** The browser's side: the context's clock against the page's, and the delays it reports. */
const browserSide = (context: AudioContext) => ({
  rate: context.sampleRate,
  state: context.state,
  baseMs: ms(context.baseLatency),
  outputMs: ms(context.outputLatency),
  audioMs: ms(context.currentTime),
  pageMs: Math.round(performance.now()),
});

const trackSide = (track: MediaStreamTrack) => {
  const { sampleRate, latency, channelCount, echoCancellation } =
    track.getSettings() as MediaTrackSettings & { latency?: number };
  return {
    mic: micKind(track.label),
    muted: track.muted,
    sampleRate,
    latency,
    channelCount,
    echoCancellation,
  };
};

/** How long after opening to look again: a route settles, and a track is renamed, within a second or so. */
const LATER_MS = 1_500;

/**
 * Follow one opened microphone until the returned function is called. `asked`: the constraints it was opened
 * with; `listed`: the inputs as the browser listed them just before.
 */
export function followMic(
  context: AudioContext,
  track: MediaStreamTrack | undefined,
  asked: MediaTrackConstraints | undefined,
  listed: readonly Pick<MediaDeviceInfo, "kind" | "label" | "deviceId">[],
  delayMs: number,
): () => void {
  const inputs = listed.filter((device) => device.kind === "audioinput");
  const exact = (asked?.deviceId as { exact?: string } | undefined)?.exact;
  const wanted = inputs.find((device) => device.deviceId === exact);
  const look = (what: string, extra: Record<string, unknown> = {}) => {
    try {
      const now = {
        ...extra,
        ...(track ? trackSide(track) : {}),
        browser: browserSide(context),
        tool: outputForTool(),
        output: currentOutput().kind,
      };
      void phoneSide().then((phone) => noteLooper(what, { ...now, phone }));
    } catch {
      /* the report is a nicety */
    }
  };
  look("mic open", {
    listed: inputs.map((device) => micKind(device.label)),
    asked: exact ? (wanted ? micKind(wanted.label) : "by id") : "default",
    layerDelayMs: Math.round(delayMs),
  });
  const later = setTimeout(() => look("mic later"), LATER_MS);
  const renamed = () => look("mic changed");
  track?.addEventListener?.("configurationchange", renamed);
  const offRoute = onPhoneSound((event) => look("phone", { event }));
  const offCapture = onCaptureChange((on) => noteLooper("listening", { on }));
  return () => {
    clearTimeout(later);
    track?.removeEventListener?.("configurationchange", renamed);
    offRoute();
    offCapture();
    look("mic close");
  };
}
