/**
 * The iPhone app's AVAudioSession (apps/mobile/ios/App/App/AudioSessionPlugin.swift). The app plays
 * through the silent switch (playback, mixing with other apps) and, while a microphone is open on the
 * page, switches to play-and-record in measurement mode (no voice processing, speaker by default,
 * Bluetooth A2DP allowed), so the metronome and the microphone work at the same time. The web page
 * decides when: services/audio-session.ts counts the open microphones and calls setCapturing.
 * Where the plugin is missing (Android for now) every call quietly does nothing.
 */
import { registerPlugin } from "@capacitor/core";
import type { NativeAudioSession } from "../services/audio-session";

export interface AudioSessionPlugin {
  setCapturing(options: { capturing: boolean }): Promise<void>;
  describe(): Promise<Record<string, unknown>>;
}

const AudioSession = registerPlugin<AudioSessionPlugin>("AudioSession");

const missing = (error: unknown) =>
  (error as { code?: string } | null)?.code === "UNIMPLEMENTED";

/** The services/audio-session.ts hook, on top of the plugin (or a stand-in, for tests). */
export function nativeAudioSession(
  plugin: AudioSessionPlugin = AudioSession,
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
