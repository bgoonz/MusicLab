// The website's build must carry none of the app-only native code (vite.config.ts leaves native/shell.ts
// and friends out of it). build-prod.mjs checks the built files after the website's build and stops a
// deploy that would ship them. Today: the haptics plugin (phone app plan M9, services/sound/haptics.ts) and the
// home-screen shortcuts plugin (M13, native/shortcuts.ts), which only the app's shell may load.
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

/** Capacitor plugins registered by name (`registerPlugin("Haptics", …)`) that only the app may load. */
export const APP_ONLY_PLUGINS = ["Haptics", "HomeShortcuts"];

/**
 * The built JavaScript files under `dir` that register an app-only plugin, with the plugin's name.
 * @param {string} dir
 * @returns {{ file: string, plugin: string }[]}
 */
export function appOnlyCodeIn(dir) {
  /** @type {{ file: string, plugin: string }[]} */
  const found = [];
  for (const entry of readdirSync(dir, {
    recursive: true,
    withFileTypes: true,
  })) {
    if (!entry.isFile() || !entry.name.endsWith(".js")) continue;
    const file = join(entry.parentPath, entry.name);
    const text = readFileSync(file, "utf8");
    for (const plugin of APP_ONLY_PLUGINS)
      if (new RegExp(`["'\`]${plugin}["'\`]`).test(text))
        found.push({ file, plugin });
  }
  return found;
}
