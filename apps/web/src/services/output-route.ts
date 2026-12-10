/**
 * Where the sound comes out: the speaker (the microphone hears it, so a looper's overdubs record the
 * loop again), headphones of any kind (wired, Bluetooth, an interface's output), or unknown.
 *
 * In the iPhone app the native session names the route (AudioSessionPlugin.describe(): `outputs`, the
 * AVAudioSession port types). In a browser only Chromium names the default output, after the
 * microphone was allowed; Safari and Firefox don't, so the answer there is "unknown" and no tip shows.
 */
import { describeAudioSession } from "./audio-session";

export type OutputRoute = "speaker" | "headphones" | "unknown";

/** AVAudioSession port types: the built-in speaker and the earpiece both reach the microphone. */
const NATIVE_SPEAKER = new Set(["Speaker", "Receiver"]);

/** `outputs` from the native session: port types joined by ", ". */
export function routeFromNative(outputs: unknown): OutputRoute {
  if (typeof outputs !== "string" || !outputs.trim()) return "unknown";
  const ports = outputs.split(",").map((port) => port.trim());
  return ports.every((port) => NATIVE_SPEAKER.has(port))
    ? "speaker"
    : "headphones";
}

/** A browser's name for the default output ("Default - MacBook Pro Speakers (Built-in)"). */
export function routeFromLabel(label: string): OutputRoute {
  if (/head(phone|set)|ear(phone|bud|pod)|airpods|buds|bluetooth/i.test(label))
    return "headphones";
  if (/speaker/i.test(label)) return "speaker";
  return "unknown";
}

/** The route now. Never throws: anything it can't tell is "unknown". */
export async function currentOutputRoute(): Promise<OutputRoute> {
  try {
    const session = await describeAudioSession();
    if ("outputs" in session) return routeFromNative(session.outputs);
  } catch {
    /* fall back to the browser's own list */
  }
  try {
    const devices =
      (await globalThis.navigator?.mediaDevices?.enumerateDevices?.()) ?? [];
    const outputs = devices.filter((device) => device.kind === "audiooutput");
    const chosen =
      outputs.find((device) => device.deviceId === "default") ?? outputs[0];
    return chosen?.label ? routeFromLabel(chosen.label) : "unknown";
  } catch {
    return "unknown";
  }
}
