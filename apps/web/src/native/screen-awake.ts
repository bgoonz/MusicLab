/**
 * ScreenAwakePlugin on iOS and Android. The app's page
 * holds off Auto-Lock while a tool sounds or listens, and sandbox/tool-view/wake-lock.ts decides when.
 * The web Screen Wake Lock API works in a web view only from iOS 18.4, and the app supports iOS 16, so
 * below 18.4 the phone used to dim and lock mid-practice. Only the app's shell loads this (IS_NATIVE),
 * so the website never ships the plugin.
 */
import { registerPlugin } from "@capacitor/core";
import type { NativeScreenAwake } from "../sandbox/tool-view/wake-lock";

export interface ScreenAwakePlugin {
  setAwake(options: { on: boolean }): Promise<void>;
}

const ScreenAwake = registerPlugin<ScreenAwakePlugin>("ScreenAwake");

/** The sandbox/tool-view/wake-lock.ts switch, on top of the plugin (or a stand-in, for tests). */
export function nativeScreenAwake(
  plugin: ScreenAwakePlugin = ScreenAwake,
): NativeScreenAwake {
  return { set: (on) => plugin.setAwake({ on }) };
}
