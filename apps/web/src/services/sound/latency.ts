import { clampLatencyMs } from "@practice-lab/sdk/calibration";

/**
 * (How late each output plays is kept per output in output-device.ts; sandbox/sound-check/sound-check.ts measures both.)
 *
 * This device's microphone latency: the delay between a sound and the microphone hearing it that
 * the browser doesn't already report. It belongs to the device (speakers, microphone, sound card),
 * not to the account, so it lives in localStorage and every tool on this device gets it.
 */
export interface DeviceLatency {
  latencyMs: number;
  /** "measured" by the sound check, or "manual" when the musician typed or nudged it. */
  source: "measured" | "manual";
  /** For measured values: how much the chirps varied, in ms. */
  spreadMs?: number;
  /** ISO time it was set. */
  at: string;
}

const KEY = "practice-lab:mic-latency";
const listeners = new Set<(latency: DeviceLatency | null) => void>();
/** A value the browser wouldn't keep (storage full or blocked): it lasts until the page closes. */
let unsaved: DeviceLatency | null = null;

export function loadLatency(): DeviceLatency | null {
  if (unsaved) return unsaved;
  try {
    const raw = JSON.parse(
      localStorage.getItem(KEY) ?? "null",
    ) as Partial<DeviceLatency> | null;
    if (!raw || typeof raw !== "object" || typeof raw.latencyMs !== "number")
      return null;
    return {
      latencyMs: clampLatencyMs(raw.latencyMs),
      source: raw.source === "measured" ? "measured" : "manual",
      ...(typeof raw.spreadMs === "number" ? { spreadMs: raw.spreadMs } : {}),
      at: typeof raw.at === "string" ? raw.at : new Date(0).toISOString(),
    };
  } catch {
    return null;
  }
}

export function saveLatency(
  latency: Omit<DeviceLatency, "at" | "latencyMs"> & { latencyMs: number },
): DeviceLatency {
  const stored: DeviceLatency = {
    ...latency,
    latencyMs: clampLatencyMs(latency.latencyMs),
    at: new Date().toISOString(),
  };
  try {
    localStorage.setItem(KEY, JSON.stringify(stored));
    unsaved = null;
  } catch {
    unsaved = stored;
  }
  for (const listener of listeners) listener(stored);
  return stored;
}

/** Called when this page changes the stored latency. Returns an unsubscribe function. */
export function onLatencyChange(
  listener: (latency: DeviceLatency | null) => void,
) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
