/**
 * The installed app's own version and build (MARKETING_VERSION and CURRENT_PROJECT_VERSION in Xcode),
 * for the version check (app/banners/NativeVersionGate.tsx). Only the app's build loads this (IS_NATIVE), so the
 * website never ships the plugin. Resolves null when the app can't say, which the callers treat as
 * "no news".
 */
import { App } from "@capacitor/app";
import { Capacitor } from "@capacitor/core";
import type { AppPlatform } from "../app/banners/app-versions";

export interface AppInfo {
  name: string;
  version: string;
  build: string;
  platform: AppPlatform;
}

export interface AppInfoDeps {
  getInfo: () => Promise<{ name: string; version: string; build: string }>;
  platform: () => string;
}

const defaults: AppInfoDeps = {
  getInfo: () => App.getInfo(),
  platform: () => Capacitor.getPlatform(),
};

let cached: Promise<AppInfo | null> | null = null;

/** Asked once per page load: the installed app doesn't change while it runs. */
export function appInfo(deps: AppInfoDeps = defaults): Promise<AppInfo | null> {
  if (deps !== defaults) return readAppInfo(deps);
  cached ??= readAppInfo(deps);
  return cached;
}

async function readAppInfo(deps: AppInfoDeps): Promise<AppInfo | null> {
  try {
    const platform = deps.platform();
    if (platform !== "ios" && platform !== "android") return null;
    const info = await deps.getInfo();
    if (typeof info?.version !== "string" || !info.version) return null;
    return {
      name: typeof info.name === "string" ? info.name : "",
      version: info.version,
      build: typeof info.build === "string" ? info.build : "",
      platform,
    };
  } catch {
    return null;
  }
}
