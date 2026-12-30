import {
  clampOutputOffsetMs,
  OUTPUT_KINDS,
  outputDelay,
  type OutputKind,
} from "@practice-lab/sdk/calibration";
import { msg } from "../../i18n";
import type { Output } from "@practice-lab/protocol";
import { describeAudioSession } from "./audio-session";
import { onPhoneSound } from "./phone-sound";

/**
 * Which speakers or headphones the sound is coming out of, and the timing offset measured for each.
 *
 * Every output is late by a different amount: a phone's speaker and wired headphones by a few tens of
 * milliseconds, Bluetooth headphones often by 150 to 250, each pair its own. The app's sound check
 * measures it once, by itself (sandbox/sound-check/sound-check.ts), and this file keeps one result per output on
 * this device (localStorage: it belongs to the hardware, not the account, and never leaves the device).
 *
 * How well outputs can be told apart depends on where the app runs:
 * - the iPhone app asks iOS for the audio route: the kind for certain, and the device's name from
 *   builds that report it;
 * - Chrome, Edge and Firefox name the default output once the page may see device names (after the
 *   microphone has been allowed); the kind is read from the name;
 * - Safari, and any browser before that permission, names nothing: the musician says what they are
 *   listening on when they measure, one slot per kind, and a change of devices can only be asked about.
 */

export interface OutputDevice {
  /** Where its measurement is kept. */
  key: string;
  kind: OutputKind;
  /** The device's name, when the browser or the phone gives one. */
  label?: string;
  /** The phone's own figure for this route's delay (ms), a starting guess where the browser has none. */
  guessMs?: number;
  /** Whether the app can see which output this is (else it is what the musician last said). */
  identified: boolean;
}

export interface OutputOffset {
  offsetMs: number;
  /**
   * From the automatic sound check: the whole delay, the microphone's own part included (ms). `offsetMs` is
   * this less the microphone's part, worked out again when that is measured on a speaker.
   */
  totalMs?: number;
  /** The sound check listened through a microphone that isn't the headphones' own (see `usable`). */
  phoneMic?: boolean;
  /** How much the measurement varied (median absolute deviation, ms). */
  spreadMs: number;
  taps: number;
  kind: OutputKind;
  label?: string;
  /** ISO time it was measured. */
  at: string;
}

/** How the app's notices and settings name each kind of output (no device name known). */
export const OUTPUT_KIND_PHRASES: Record<OutputKind, string> = {
  speaker: msg("this device's speaker"),
  wired: msg("wired headphones"),
  bluetooth: msg("Bluetooth headphones"),
  unknown: msg("these speakers or headphones"),
};

/** Why listeners are being told: the output changed for certain, may have, or a measurement was saved. */
export type OutputChange = "device" | "maybe-device" | "offset";

const OFFSETS_KEY = "practice-lab:output-offsets";
const CHOSEN_KEY = "practice-lab:output-kind";
/** Stored outputs are few (a handful of headphones); the oldest go first past this. */
const MAX_STORED = 24;

const isKind = (value: unknown): value is OutputKind =>
  OUTPUT_KINDS.includes(value as OutputKind);

function storage(): Storage | null {
  try {
    return typeof localStorage === "undefined" ? null : localStorage;
  } catch {
    return null;
  }
}

// ---------- telling outputs apart ----------

/** The kind of output a device name suggests. Names are the browser's or the system's, in any language. */
export function kindFromLabel(label: string): OutputKind {
  const name = label.toLowerCase();
  if (
    /bluetooth|airpods|\bbuds\b|earbuds|beats|bose|jabra|sony w[hf]-|hands-free|wireless/.test(
      name,
    )
  )
    return "bluetooth";
  if (/headphone|headset|earphone|external|usb|line out|jack/.test(name))
    return "wired";
  if (/speaker|built-in|internal|macbook|imac|realtek|display audio/.test(name))
    return "speaker";
  return "unknown";
}

/** iOS's name for an output port (AVAudioSession.Port) as a kind. */
export function kindFromPort(port: string): OutputKind {
  if (/bluetooth/i.test(port)) return "bluetooth";
  if (/^(speaker|receiver)$/i.test(port)) return "speaker";
  if (/headphones|headset|usbaudio|lineout/i.test(port)) return "wired";
  return "unknown";
}

/** The iPhone app's route (AudioSessionPlugin.swift `describe`), or null on the website. */
export function outputFromRoute(
  details: Record<string, unknown>,
): OutputDevice | null {
  if (typeof details.outputs !== "string" || !details.outputs) return null;
  const port = details.outputs.split(",")[0]!.trim();
  const name =
    typeof details.outputNames === "string"
      ? details.outputNames.split(",")[0]!.trim().slice(0, 100)
      : "";
  const kind = kindFromPort(port);
  const latency = details.outputLatencyMs;
  return {
    key: `ios:${port}:${name}`,
    kind,
    // The phone's own speaker needs no name; headphones do.
    ...(name && kind !== "speaker" ? { label: name } : {}),
    ...(typeof latency === "number" && latency >= 0 && latency <= 500
      ? { guessMs: Math.round(latency) }
      : {}),
    identified: true,
  };
}

/** The browser's default output, from enumerateDevices, or null when it names none. */
export function outputFromDevices(
  devices: readonly Pick<MediaDeviceInfo, "kind" | "label" | "deviceId">[],
): OutputDevice | null {
  const outputs = devices.filter(
    (device) => device.kind === "audiooutput" && device.label,
  );
  if (!outputs.length) return null;
  // Chrome lists the system's choice as "Default - <name>"; Firefox lists it first.
  const chosen =
    outputs.find((device) => device.deviceId === "default") ?? outputs[0]!;
  const label = chosen.label
    .replace(/^default\s*[-–:]\s*/i, "")
    .trim()
    .slice(0, 100);
  if (!label) return null;
  return {
    key: `web:${label}`,
    kind: kindFromLabel(label),
    label,
    identified: true,
  };
}

/** Where nothing names the output: the kind the musician last said, one slot per kind. */
function chosenOutput(): OutputDevice {
  const chosen = storage()?.getItem(CHOSEN_KEY);
  const kind = isKind(chosen) ? chosen : "unknown";
  return { key: `chosen:${kind}`, kind, identified: false };
}

// ---------- stored measurements ----------

/**
 * A sound check of Bluetooth headphones in the iPhone app from before 28 December 2026 opened the default
 * microphone, which with AirPods in could be the AirPods' own: iOS then plays through the hands-free
 * profile, whose delay isn't the full-quality one tools play with. Those are not used; it checks again.
 */
const usable = (key: string, entry: Partial<OutputOffset>) =>
  !(
    key.startsWith("ios:") &&
    entry.kind === "bluetooth" &&
    typeof entry.totalMs === "number" &&
    entry.phoneMic !== true
  );

function loadAll(): Record<string, OutputOffset> {
  try {
    const raw = JSON.parse(storage()?.getItem(OFFSETS_KEY) ?? "{}") as unknown;
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
    const all: Record<string, OutputOffset> = {};
    for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
      const entry = value as Partial<OutputOffset> | null;
      const offsetMs = clampOutputOffsetMs(entry?.offsetMs);
      if (!entry || offsetMs === null || !usable(key, entry)) continue;
      all[key] = {
        offsetMs,
        ...(typeof entry.totalMs === "number" ? { totalMs: entry.totalMs } : {}),
        ...(entry.phoneMic === true ? { phoneMic: true } : {}),
        spreadMs: typeof entry.spreadMs === "number" ? entry.spreadMs : 0,
        taps: typeof entry.taps === "number" ? entry.taps : 0,
        kind: isKind(entry.kind) ? entry.kind : "unknown",
        ...(typeof entry.label === "string" ? { label: entry.label } : {}),
        at: typeof entry.at === "string" ? entry.at : new Date(0).toISOString(),
      };
    }
    return all;
  } catch {
    return {};
  }
}

/** The measurement kept for an output, or null. */
export function loadOutputOffset(key: string): OutputOffset | null {
  return loadAll()[key] ?? null;
}

/** Every stored measurement, newest first (the settings page lists them). */
export function listOutputOffsets(): (OutputOffset & { key: string })[] {
  return Object.entries(loadAll())
    .map(([key, value]) => ({ key, ...value }))
    .sort((a, b) => b.at.localeCompare(a.at));
}

function storeAll(all: Record<string, OutputOffset>) {
  const kept = Object.entries(all)
    .sort(([, a], [, b]) => b.at.localeCompare(a.at))
    .slice(0, MAX_STORED);
  try {
    storage()?.setItem(OFFSETS_KEY, JSON.stringify(Object.fromEntries(kept)));
  } catch {
    /* a full or blocked store: the tool that measured still uses its result */
  }
}

/**
 * The microphone's own delay was measured on a speaker: take it off the headphones' measurements that
 * were made before it was known.
 */
export function rebaseOutputOffsets(microphoneMs: number) {
  const all = loadAll();
  let moved = false;
  for (const entry of Object.values(all)) {
    if (entry.totalMs === undefined) continue;
    const offsetMs = clampOutputOffsetMs(entry.totalMs - microphoneMs);
    if (offsetMs === null || offsetMs === entry.offsetMs) continue;
    entry.offsetMs = offsetMs;
    moved = true;
  }
  if (!moved) return;
  storeAll(all);
  tell("offset");
}

/** Forget one output's measurement (or all of them): tools go back to the browser's own figure. */
export function forgetOutputOffset(key?: string) {
  const all = key ? loadAll() : {};
  if (key) delete all[key];
  storeAll(all);
  tell("offset");
}

// ---------- the output in use ----------

let current: OutputDevice = chosenOutput();
let watching = false;
/** Whether the first look at the output (when watching starts) has finished. */
let settled = false;
let settle: () => void = () => {};
let settledPromise = new Promise<void>((resolve) => {
  settle = resolve;
});
const listeners = new Set<(change: OutputChange) => void>();

function tell(change: OutputChange) {
  for (const listener of [...listeners]) {
    try {
      listener(change);
    } catch {
      /* one listener can't stop the others */
    }
  }
}

/**
 * Whether the first look at the output has finished. Changes heard before it are only that first look
 * (the page opening), not the musician changing speakers or headphones.
 */
export function isOutputSettled() {
  return settled;
}

/** Resolves once the first look at the output has finished. */
export function whenOutputSettled(): Promise<void> {
  return settledPromise;
}

/** The output in use, as far as the app can tell right now. */
export function currentOutput(): OutputDevice {
  return current;
}

/**
 * The output in use and its stored measurement, as a tool is told (protocol `Output`): the kind and the
 * numbers, never the device's name, which is often a person's and stays in the app.
 */
export function outputForTool(): Output {
  const stored = loadOutputOffset(current.key);
  return {
    kind: current.kind,
    ...(stored ? { offsetMs: stored.offsetMs } : {}),
    ...(current.guessMs !== undefined ? { guessMs: current.guessMs } : {}),
  };
}

/**
 * With headphones, how much later (seconds) a recording hears what was played than the stored
 * microphone latency allows for: the headphones' output delay less what the browser reports
 * (`reportedSeconds`, already counted) and less the speaker's own unreported delay, which the
 * microphone measurement (`micLatencySeconds`, made on the speaker) already holds. The headphones' delay is
 * their measurement (lab.timing), else worked out from the browser's and the phone's figures by the same
 * rule as the count-in's numbers (the SDK's `outputDelay`). 0 on a speaker or an output of unknown kind,
 * except where the browser still reports Bluetooth headphones that are gone: then less than 0.
 *
 * A looper layer recorded on the phone's microphone while the loop plays in AirPods was late by the
 * AirPods' delay, 0.15–0.25 s (Bryan, 18 December): this is what moves it back.
 */
export function headphoneDelay(
  reportedSeconds: number,
  micLatencySeconds: number,
  output: OutputDevice = current,
  offsets: (OutputOffset & { key: string })[] = listOutputOffsets(),
): number {
  const reported =
    Number.isFinite(reportedSeconds) && reportedSeconds > 0
      ? reportedSeconds
      : 0;
  const believed = outputDelay({
    kind: output.kind,
    browser: reported,
    phone: (output.guessMs ?? 0) / 1000,
  });
  if (output.kind !== "wired" && output.kind !== "bluetooth")
    return Math.min(0, reported > 0 ? believed - reported : 0);
  const mine = offsets.find((entry) => entry.key === output.key);
  const heard = mine ? mine.offsetMs / 1000 : believed;
  // The newest speaker tap measurement on this device: its unreported part is in the microphone's latency.
  // The sound check's (with `totalMs`) is the browser's own figure, and its headphones already leave the
  // microphone's part out.
  const speaker = offsets.find(
    (entry) => entry.kind === "speaker" && entry.totalMs === undefined,
  );
  const inMicLatency = speaker
    ? Math.max(
        0,
        Math.min(
          Number.isFinite(micLatencySeconds) ? micLatencySeconds : 0,
          speaker.offsetMs / 1000 - reported,
        ),
      )
    : 0;
  const extra = heard - reported - inMicLatency;
  return Number.isFinite(extra) ? Math.max(0, Math.min(0.5, extra)) : 0;
}

/**
 * A named output whose name doesn't say what it is ("USB Audio Device"): once measured, it is the kind
 * the musician said it was.
 */
function withStoredKind(device: OutputDevice): OutputDevice {
  if (device.kind !== "unknown") return device;
  const kind = loadOutputOffset(device.key)?.kind;
  return kind && kind !== "unknown" ? { ...device, kind } : device;
}

async function detect(): Promise<OutputDevice> {
  try {
    const route = outputFromRoute(await describeAudioSession());
    if (route) return route;
  } catch {
    /* not the app, or the plugin is busy */
  }
  try {
    const devices = await navigator.mediaDevices?.enumerateDevices?.();
    const named = devices ? outputFromDevices(devices) : null;
    if (named) return named;
  } catch {
    /* no device list here */
  }
  return chosenOutput();
}

/**
 * Look again at which output is in use. `hint` says a device was plugged in or removed: where outputs
 * can't be told apart that is all the app knows, and listeners hear "maybe-device".
 */
export async function refreshOutput(hint = false): Promise<OutputDevice> {
  const before = current;
  const found = withStoredKind(await detect());
  current = found;
  if (found.key !== before.key) tell("device");
  else if (hint && !found.identified) tell("maybe-device");
  else if (found.guessMs !== before.guessMs) tell("offset");
  return found;
}

/**
 * Keep a measurement a tool made, for the output in use. Where the app can't see the output, `kind` is
 * what the musician said they were listening on, and becomes the slot used from now on.
 */
export function saveOutputOffset(measurement: {
  offsetMs: number;
  totalMs?: number;
  phoneMic?: boolean;
  spreadMs: number;
  taps: number;
  kind: OutputKind;
}): OutputOffset | null {
  const offsetMs = clampOutputOffsetMs(measurement.offsetMs);
  if (offsetMs === null) return null;
  if (!current.identified && isKind(measurement.kind)) {
    try {
      storage()?.setItem(CHOSEN_KEY, measurement.kind);
    } catch {
      /* remembered for this visit only */
    }
    current = chosenOutput();
    if (current.kind !== measurement.kind)
      current = {
        key: `chosen:${measurement.kind}`,
        kind: measurement.kind,
        identified: false,
      };
  }
  if (current.kind === "unknown" && isKind(measurement.kind))
    current = { ...current, kind: measurement.kind };
  const stored: OutputOffset = {
    offsetMs,
    ...(measurement.totalMs === undefined
      ? {}
      : { totalMs: Math.round(measurement.totalMs) }),
    ...(measurement.phoneMic ? { phoneMic: true } : {}),
    spreadMs: Math.max(0, Math.round(measurement.spreadMs * 10) / 10),
    taps: Math.max(0, Math.round(measurement.taps)),
    kind: current.kind === "unknown" ? measurement.kind : current.kind,
    ...(current.label ? { label: current.label } : {}),
    at: new Date().toISOString(),
  };
  storeAll({ ...loadAll(), [current.key]: stored });
  tell("offset");
  return stored;
}

/** The musician says what they are listening on (only where the app can't see it). */
export function chooseOutputKind(kind: OutputKind) {
  if (current.identified || !isKind(kind)) return;
  try {
    storage()?.setItem(CHOSEN_KEY, kind);
  } catch {
    /* remembered for this visit only */
  }
  const before = current.key;
  current = { key: `chosen:${kind}`, kind, identified: false };
  if (current.key !== before) tell("device");
}

/**
 * Hear when the output or its measurement changes. The first listener starts the watching: one look
 * now, and another whenever the browser or the phone says devices changed. Returns an unsubscribe function.
 */
export function onOutputChange(listener: (change: OutputChange) => void) {
  listeners.add(listener);
  if (!watching) {
    watching = true;
    void refreshOutput()
      .catch(() => undefined)
      .finally(() => {
        settled = true;
        settle();
      });
    try {
      navigator.mediaDevices?.addEventListener?.("devicechange", () => {
        void refreshOutput(true).catch(() => undefined);
      });
    } catch {
      /* no device events here */
    }
    // The iPhone app: headphones or Bluetooth came or went.
    onPhoneSound((event) => {
      if (event.kind === "route")
        void refreshOutput(true).catch(() => undefined);
    });
  }
  return () => {
    listeners.delete(listener);
  };
}

/** Tests only. */
export function resetOutputForTests() {
  current = chosenOutput();
  listeners.clear();
  watching = false;
  settled = false;
  settledPromise = new Promise<void>((resolve) => {
    settle = resolve;
  });
}
