/**
 * The iPhone app's AVAudioSession (apps/mobile/ios/App/App/AudioSessionPlugin.swift). The app plays
 * through the silent switch (playback, mixing with other apps) and, while a microphone is open on the
 * page, switches to play-and-record in measurement mode (no voice processing, speaker by default,
 * Bluetooth A2DP allowed), so the metronome and the microphone work at the same time. The web page
 * decides when: services/sound/audio-session.ts counts the open microphones and calls setCapturing.
 * Where the plugin is missing (Android for now) every call quietly does nothing.
 */
import { registerPlugin, type PluginListenerHandle } from "@capacitor/core";
import type { NativeAudioSession } from "../services/sound/audio-session";
import type { PhoneSoundEvent } from "../services/sound/phone-sound";

export interface AudioSessionPlugin {
  setCapturing(options: { capturing: boolean }): Promise<void>;
  describe(): Promise<Record<string, unknown>>;
  /** A call, Siri or an alarm took the sound, or gave it back (builds from M7 on; older ones never send it). */
  addListener(
    eventName: "interruption",
    listener: (data: Record<string, unknown>) => void,
  ): Promise<PluginListenerHandle>;
  /** Headphones or Bluetooth went away or came. */
  addListener(
    eventName: "routeChange",
    listener: (data: Record<string, unknown>) => void,
  ): Promise<PluginListenerHandle>;
}

const AudioSession = registerPlugin<AudioSessionPlugin>("AudioSession");

const missing = (error: unknown) =>
  (error as { code?: string } | null)?.code === "UNIMPLEMENTED";

/** The services/sound/audio-session.ts hook, on top of the plugin (or a stand-in, for tests). */
export function nativeAudioSession(
  plugin: Pick<AudioSessionPlugin, "setCapturing" | "describe"> = AudioSession,
): NativeAudioSession {
  return {
    async setCapturing(on) {
      try {
        await plugin.setCapturing({ capturing: on });
      } catch (error) {
        if (!missing(error)) throw error;
      }
    },
    async describe() {
      try {
        return await plugin.describe();
      } catch (error) {
        if (missing(error)) return { native: "no audio session plugin" };
        throw error;
      }
    },
  };
}

/** AVAudioSession.InterruptionReason.appWasSuspended: the notice is only a late word of a trip to the background. */
const APP_WAS_SUSPENDED = 1;
/** AVAudioSession.InterruptionReason.routeDisconnected (iOS 17): a route went away, not a call. */
const ROUTE_DISCONNECTED = 4;

/** The plugin's "interruption" event for the page, or null when it makes no sense. */
export function interruptionEvent(
  data: Record<string, unknown> | null | undefined,
): PhoneSoundEvent | null {
  const type = data?.type;
  if (type !== "began" && type !== "ended") return null;
  const since = data?.sinceChangeMs;
  return {
    kind: "interruption",
    began: type === "began",
    suspended:
      data?.wasSuspended === true || data?.reason === APP_WAS_SUSPENDED,
    ...(data?.reason === ROUTE_DISCONNECTED ? { routeGone: true } : {}),
    // How long ago the app's session last changed for a reason of its own or the route's (builds after
    // 1.0.2 (42); AudioSessionPlugin.swift noteSessionChange).
    ...(typeof since === "number" && Number.isFinite(since) && since >= 0
      ? { sinceChangeMs: since }
      : {}),
  };
}

/** The plugin's "routeChange" event for the page, or null for a change the page doesn't care about. */
export function routeEvent(
  data: Record<string, unknown> | null | undefined,
): PhoneSoundEvent | null {
  if (data?.reason === "oldDeviceUnavailable")
    return { kind: "route", lost: true };
  if (data?.reason === "newDeviceAvailable")
    return { kind: "route", lost: false };
  return null;
}

/** Pass what the phone does to the sound to the page (services/sound/phone-sound.ts). */
export function listenForPhoneSound(
  report: (event: PhoneSoundEvent) => void,
  plugin: Pick<AudioSessionPlugin, "addListener"> = AudioSession,
) {
  const pass =
    (read: typeof interruptionEvent) => (data: Record<string, unknown>) => {
      const event = read(data);
      if (event) report(event);
    };
  void plugin
    .addListener("interruption", pass(interruptionEvent))
    .catch(() => {});
  void plugin.addListener("routeChange", pass(routeEvent)).catch(() => {});
}
