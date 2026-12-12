/**
 * Keeping the screen on in the iPhone app (apps/mobile/ios/App/App/ScreenAwakePlugin.swift): the app's page
 * tells iOS to hold off Auto-Lock while a tool sounds or listens, and sandbox/wake-lock.ts decides when.
 * The web Screen Wake Lock API works in a web view only from iOS 18.4, and the app supports iOS 16, so
 * below 18.4 the phone used to dim and lock mid-practice. Only the app's shell loads this (IS_NATIVE),
 * so the website never ships the plugin.
 */
import { registerPlugin } from "@capacitor/core";
import type { NativeScreenAwake } from "../sandbox/wake-lock";

export interface ScreenAwakePlugin {
  setAwake(options: { on: boolean }): Promise<void>;
}

const ScreenAwake = registerPlugin<ScreenAwakePlugin>("ScreenAwake");

/** The sandbox/wake-lock.ts switch, on top of the plugin (or a stand-in, for tests). */
export function nativeScreenAwake(
  plugin: ScreenAwakePlugin = ScreenAwake,
): NativeScreenAwake {
  return { set: (on) => plugin.setAwake({ on }) };
}
