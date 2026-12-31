// Keeps the live app's hashed files (apps/web/dist/assets) served for one more deploy.
//
// Firebase Hosting replaces every file on a deploy, so a tab opened before it asks for page code that
// no longer exists. The app recovers by reloading (apps/web/src/app/chunk-recovery.ts), but a tab that
// still finds its old chunks doesn't need to: scripts/deploy.mjs calls carryLiveAssets after the build,
// before uploading, and it copies every hashed file the live app uses that the new build lacks into
// dist/assets.
//
// The files come from the live site, not from this computer's last build: deploys run from more than one
// computer, so a local copy may not be what's live. Only the live deploy's files are carried (they're
// found by following its pages' references), so the files of the deploy before that drop out: at most
// two deploys are ever served. Hashed names never collide with different content, so an old chunk can't
// be mixed into the new app. Firebase uploads only files it doesn't have by hash, so carried files cost a
// download here and no upload. A failure is reported and never fails the deploy.
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

/** The pages whose scripts and styles are the app's entry points (firebase.json serves these). */
export const SEED_PAGES = ["/", "/app.html", "/shell.html", "/404.html"];
const MAX_FILES = 1500;
const ASSET =
  /[A-Za-z0-9_.-]+\.(?:js|css|woff2?|ttf|wasm|svg|png|jpe?g|webp|gif|json)/;

/** The hashed files a page or an asset refers to, as names inside assets/. */
export function assetRefs(text) {
  const names = new Set();
  // Absolute or root-relative (HTML, CSS url(), Vite's preload lists: "assets/x.js").
  for (const [, name] of String(text).matchAll(
    new RegExp(`(?:^|[^A-Za-z0-9_.-])/?assets/(${ASSET.source})`, "g"),
  ))
    names.add(name);
  // A chunk's imports of its neighbours: "./x.js".
  for (const [, name] of String(text).matchAll(
    new RegExp(`["'\`]\\./(${ASSET.source})["'\`]`, "g"),
  ))
    names.add(name);
  return names;
}

/**
 * Downloads the live app's hashed files missing from `assetsDir`. Returns a one-line report.
 * `pages` are the entry pages to follow (the sandbox passes its own); `fetchImpl` is injectable for tests.
 */
export async function carryLiveAssets({
  site,
  assetsDir,
  pages: seedPages = SEED_PAGES,
  fetchImpl = fetch,
  timeoutMs = 120_000,
}) {
  const origin = String(site).replace(/\/$/, "");
  const deadline = Date.now() + timeoutMs;
  const get = async (path) => {
    if (Date.now() > deadline) throw new Error("took too long");
    const response = await fetchImpl(`${origin}${path}`, {
      signal: AbortSignal.timeout(20_000),
    });
    if (!response.ok) throw new Error(`${path}: HTTP ${response.status}`);
    return response;
  };

  const queue = [];
  const seen = new Set();
  const add = (names) => {
    for (const name of names)
      if (!seen.has(name)) {
        seen.add(name);
        queue.push(name);
      }
  };
  let pages = 0;
  for (const page of seedPages) {
    try {
      add(assetRefs(await (await get(page)).text()));
      pages += 1;
    } catch {
      // A page this site doesn't have; the others still name the entry.
    }
  }
  if (pages === 0) throw new Error(`couldn't read any page of ${origin}`);

  mkdirSync(assetsDir, { recursive: true });
  let carried = 0;
  let present = 0;
  let failed = 0;
  while (queue.length) {
    if (seen.size > MAX_FILES)
      throw new Error(`more than ${MAX_FILES} files referenced; stopped`);
    const name = queue.shift();
    const here = join(assetsDir, name);
    const scan = /\.(?:js|css)$/.test(name);
    if (existsSync(here)) {
      // Same name, same content: the new build has it, and its references are its own.
      present += 1;
      continue;
    }
    let body;
    try {
      body = Buffer.from(await (await get(`/assets/${name}`)).arrayBuffer());
    } catch (error) {
      if (String(error?.message ?? error) === "took too long") throw error;
      failed += 1;
      continue;
    }
    writeFileSync(here, body);
    carried += 1;
    if (scan) add(assetRefs(body.toString("utf8")));
  }
  return `Kept ${carried} file${carried === 1 ? "" : "s"} of the live deploy (${present} unchanged${failed ? `, ${failed} not found` : ""}), so open tabs keep loading.`;
}

export function liveAssetsDir(root) {
  return join(root, "apps/web/dist/assets");
}
