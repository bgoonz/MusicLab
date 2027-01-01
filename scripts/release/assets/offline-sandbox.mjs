// The copy of the sandbox inside the iOS and Android apps (docs/plans/phone-apps/mobile-offline.md). build-prod.mjs
// native builds the sandbox into apps/sandbox/dist-offline and this copies what the apps need into
// apps/web/dist-native/offline-sandbox, with the headers each app's native code sends.
import {
  copyFileSync,
  mkdirSync,
  readdirSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { dirname, join, relative, sep } from "node:path";
import {
  offlineSandboxHeaders,
  shipsOffline,
} from "../../../apps/sandbox/headers.mjs";

/** @param {string} dir @returns {string[]} */
function walk(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    return entry.isDirectory() ? walk(path) : [path];
  });
}

/**
 * @param {{ from: string, to: string, origins: Record<string, string>, appOrigins: string[] }} options
 *   `origins` is deploy.json's offlineSandboxOrigins: one origin per platform.
 * @returns {{ files: number, bytes: number }}
 */
export function copyOfflineSandbox({ from, to, origins, appOrigins }) {
  rmSync(to, { recursive: true, force: true });
  let files = 0;
  let bytes = 0;
  for (const file of walk(from)) {
    const path = relative(from, file).split(sep).join("/");
    if (!shipsOffline(path)) continue;
    const target = join(to, path);
    mkdirSync(dirname(target), { recursive: true });
    copyFileSync(file, target);
    files += 1;
    bytes += statSync(file).size;
  }
  for (const [platform, sandboxOrigin] of Object.entries(origins)) {
    if (platform.startsWith("$")) continue;
    writeFileSync(
      join(to, `headers-${platform}.json`),
      JSON.stringify(offlineSandboxHeaders({ sandboxOrigin, appOrigins })),
    );
  }
  return { files, bytes };
}
