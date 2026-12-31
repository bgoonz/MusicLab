/** The Looper's two clean-ups: the app's own, and the one it replaced on 29 December 2026 (read out of Git). */
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { registerHooks } from "node:module";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { HOME } from "./files.mjs";

const APP = new URL("../../../apps/web/src/sandbox/looper/", import.meta.url);
// The app's files leave ".ts" off their imports, which Node needs.
registerHooks({
  resolve: (name, context, next) =>
    next(/^\.\/looper-[a-z]+$/.test(name) && context.parentURL?.startsWith(APP.href) ? `${name}.ts` : name, context),
});
const dsp = await import(new URL("looper-dsp.ts", APP));
const { findLoop, followed, fitEcho } = await import(new URL("looper-bleed.ts", APP));
export const now = { findLoop, followed, fitEcho, dsp };

const REPLACED = "8ee63198";
const copy = join(HOME, `looper-dsp-${REPLACED}.ts`);
if (!existsSync(copy)) {
  mkdirSync(HOME, { recursive: true });
  const at = `${REPLACED}:apps/web/src/sandbox/looper-dsp.ts`;
  writeFileSync(copy, execFileSync("git", ["show", at], { cwd: fileURLToPath(APP), maxBuffer: 1e7 }));
}
export const before = await import(pathToFileURL(copy));
