/**
 * Home-screen shortcuts in the iPhone app (phone app plan M13): a long press on the app's icon offers
 * Metronome, Tuner and the last tool opened.
 *
 * - Metronome and Tuner are fixed, in Info.plist (`UIApplicationShortcutItems`), each with the page it
 *   opens. apps/mobile/ios-project.test.ts checks those pages are the ones below.
 * - The last tool is set here: each tool opened (services/tools/recent.ts's rememberOpened, the same moment the
 *   Library's Continue hears of it) goes to HomeShortcutsPlugin.swift, which sets the app's one dynamic
 *   shortcut. Metronome and Tuner are left out of it, since they have their own. Signing out or deleting
 *   the account takes it away (services/sign-in/firebase-auth.ts), so a private tool's name doesn't stay behind.
 * - Choosing a shortcut opens its page the way a link to the website does: Swift hands
 *   `https://practicelabmusic.com<path>` to Capacitor as a universal link, and native/shell.ts's
 *   `appUrlOpen` and `getLaunchUrl()` send the path to React Router. No second way in.
 *
 * Only the app's shell loads this (IS_NATIVE), so the website never ships the plugin; vite.config.ts and
 * scripts/release/website-bundle.mjs keep it out.
 */
import { registerPlugin } from "@capacitor/core";
import { templatePath } from "../library/practice-pages/practice-routes";
import type { OpenedListener } from "../services/tools/recent";

export interface HomeShortcutsPlugin {
  setLastTool(options: { path: string; title: string }): Promise<void>;
  /** Takes the last-tool shortcut away (sign-out, account deleted). */
  clearLastTool(): Promise<void>;
}

const HomeShortcuts = registerPlugin<HomeShortcutsPlugin>("HomeShortcuts");

/** The fixed shortcuts' templates and the pages they open (the same pages as in Info.plist). */
export const FIXED_SHORTCUTS = {
  metronome: {
    file: "standard-metronome",
    path: templatePath("standard-metronome"),
  },
  tuner: { file: "chromatic-tuner", path: templatePath("chromatic-tuner") },
} as const;

/** A tool's own page: /practice/{slug}, /templates/{file} or /t/{id}. */
const TOOL_PAGE = /^\/(practice|templates|t)\/[A-Za-z0-9._~%-]+$/;
const MAX_TITLE = 60;

/**
 * The shortcut for a tool just opened, or null when it gets none: a path that isn't a tool's own page, or
 * Metronome or Tuner (by either of their pages), which have shortcuts of their own.
 */
export function lastToolShortcut(
  path: string,
  title: string,
): { path: string; title: string } | null {
  if (!TOOL_PAGE.test(path)) return null;
  for (const fixed of Object.values(FIXED_SHORTCUTS))
    if (path === fixed.path || path === `/templates/${fixed.file}`) return null;
  const name = title.trim().replace(/\s+/g, " ");
  return {
    path,
    title: name ? Array.from(name).slice(0, MAX_TITLE).join("") : "Last tool",
  };
}

/**
 * services/tools/recent.ts's listener, on top of the plugin (or a stand-in, for tests): each tool opened sets the
 * shortcut; signing out or deleting the account takes it away. Never throws.
 */
export function nativeLastTool(
  plugin: HomeShortcutsPlugin = HomeShortcuts,
): OpenedListener {
  let sent = "";
  return {
    opened(path, title) {
      const shortcut = lastToolShortcut(path, title);
      if (!shortcut) return;
      const key = `${shortcut.path}\0${shortcut.title}`;
      if (key === sent) return;
      sent = key;
      void plugin.setLastTool(shortcut).catch(() => {
        sent = "";
      });
    },
    forget() {
      sent = "";
      // A build without the method answers with an error: nothing to take away there.
      void Promise.resolve()
        .then(() => plugin.clearLastTool())
        .catch(() => {});
    },
  };
}
