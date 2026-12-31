// Keeps the hashed files (/assets/*) of the sandbox's last two deployments in the new one.
//
// Why (16 December): just after `node scripts/deploy.mjs sandbox`, Cloudflare Pages answers some requests
// from the previous deployment and some from the new one for several seconds (scripts/release/assets/warm-sandbox.mjs
// logged "/deploy-meta.json (an older deployment, ok after 6.4 s); /assets/loop-CfVy08eS.js (404, ok
// after 8.7 s)"). A run page from the old deployment then asks the new one for a script it no longer has:
// a 404, the tool never says ready, and the app shows "This tool couldn't start". A tool opened before the
// deploy that loads a chunk later meets the same 404. Carrying the old files forward means every run page
// still being served finds its scripts. (The other direction, a new run page answered by an edge machine
// that still has the old deployment, is covered by the app retrying a frame that loaded but never said
// ready: apps/web/src/sandbox/controller.ts.)
//
// How: every deploy publishes deploy-assets.json, the files each of the last KEEP_DEPLOYS deployments built,
// newest first. The next deploy reads it from the live sandbox, downloads the files of the older entries
// that its own build lacks into dist-prod/assets, and publishes the list again with itself on top, so the
// oldest drops out and the set stays bounded. Before the first deploy with the list there is none: then the
// live deployment's files are found by following its pages' references (scripts/release/assets/carry-live-assets.mjs).
// Hashed names never collide with different content, and Wrangler uploads only files it doesn't have by
// hash, so carried files cost a download here and no upload. A failure is reported and never fails the deploy.
import { readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { carryLiveAssets } from "./carry-live-assets.mjs";

/** The list the live sandbox serves, next to deploy-meta.json. */
export const MANIFEST = "deploy-assets.json";
/** This deployment and the two before it. */
export const KEEP_DEPLOYS = 3;
/** The sandbox's entry pages (Pages serves run.html at /run). */
export const SANDBOX_PAGES = [
  "/run",
  "/score",
  "/youtube",
  "/tiktok",
  "/facebook",
  "/instagram",
];
const MAX_FILES = 3000;
/** A plain file name inside assets/: nothing that could leave the folder. */
const SAFE_NAME = /^[A-Za-z0-9_][A-Za-z0-9_.-]*$/;

/**
 * The files a build put in assets/, without source maps (nothing loads them, and they're the bulk).
 * @param {string} assetsDir
 * @returns {string[]}
 */
export function builtAssets(assetsDir) {
  return readdirSync(assetsDir)
    .filter((name) => SAFE_NAME.test(name) && !name.endsWith(".map"))
    .sort();
}

/**
 * The live list's deployments, or null when it isn't a list this script wrote. Unsafe names are dropped.
 * @param {unknown} json
 * @returns {{ commit: string, deployedAt?: string, files: string[] }[] | null}
 */
export function parseManifest(json) {
  const deploys = /** @type {{ deploys?: unknown }} */ (json ?? {}).deploys;
  if (!Array.isArray(deploys)) return null;
  const parsed = [];
  for (const entry of deploys) {
    if (
      !entry ||
      typeof entry.commit !== "string" ||
      !Array.isArray(entry.files)
    )
      return null;
    parsed.push({
      commit: entry.commit,
      ...(typeof entry.deployedAt === "string"
        ? { deployedAt: entry.deployedAt }
        : {}),
      files: entry.files.filter(
        (name) => typeof name === "string" && SAFE_NAME.test(name),
      ),
    });
  }
  return parsed;
}

/**
 * The older deployments whose files this one keeps: at most KEEP_DEPLOYS - 1, without an entry for this
 * same commit (a redeploy builds the same files).
 * @param {{ commit: string, files: string[] }[]} previous newest first
 * @param {string} commit
 * @param {number} keep
 */
export function olderToKeep(previous, commit, keep = KEEP_DEPLOYS) {
  return previous
    .filter((entry) => entry.commit !== commit)
    .slice(0, Math.max(0, keep - 1));
}

/**
 * Downloads the files of the sandbox's previous deployments into `dist`/assets and writes `dist`/MANIFEST.
 * Never throws for a network problem: the new list then names only this deployment's files.
 * @param {{ origin: string, dist: string, commit: string, deployedAt?: string, keep?: number,
 *   fetchImpl?: typeof fetch, timeoutMs?: number }} options
 * @returns {Promise<string>} a one-line report for the deploy log
 */
export async function carrySandboxAssets({
  origin,
  dist,
  commit,
  deployedAt = new Date().toISOString(),
  keep = KEEP_DEPLOYS,
  fetchImpl = fetch,
  timeoutMs = 120_000,
}) {
  const base = String(origin).replace(/\/$/, "");
  const assetsDir = join(dist, "assets");
  const built = builtAssets(assetsDir);
  const deadline = Date.now() + timeoutMs;
  /** @type {{ commit: string, deployedAt?: string, files: string[] }[]} */
  let older = [];
  let report;
  try {
    const response = await fetchImpl(`${base}/${MANIFEST}`, {
      cache: "no-store",
      signal: AbortSignal.timeout(20_000),
    });
    const previous = response.ok
      ? parseManifest(await response.json().catch(() => null))
      : null;
    if (previous) {
      older = olderToKeep(previous, commit, keep);
      report = await download({ base, assetsDir, older, fetchImpl, deadline });
    } else if (keep > 1) {
      // No list yet (the first deploy with it): keep what the live pages use, found by following them.
      const before = new Set(builtAssets(assetsDir));
      report = await carryLiveAssets({
        site: base,
        assetsDir,
        pages: SANDBOX_PAGES,
        fetchImpl,
        timeoutMs: Math.max(1, deadline - Date.now()),
      });
      const carried = builtAssets(assetsDir).filter(
        (name) => !before.has(name),
      );
      older = [{ commit: await liveCommit(base, fetchImpl), files: carried }];
    }
  } catch (error) {
    report = `Previous sandbox files not kept (a tool open across the deploy may need Restart tool): ${error instanceof Error ? error.message : error}`;
  }
  // The list names only files this deployment really serves (a download may have failed or stopped).
  const served = new Set(builtAssets(assetsDir));
  const manifest = {
    deploys: [
      { commit, deployedAt, files: built },
      ...older.map((entry) => ({
        ...entry,
        files: entry.files.filter((name) => served.has(name)),
      })),
    ],
  };
  writeFileSync(join(dist, MANIFEST), JSON.stringify(manifest));
  return report ?? "No previous sandbox files to keep.";
}

/** The live deployment's commit from its marker, for the list; "live" when it can't be read. */
async function liveCommit(base, fetchImpl) {
  try {
    const response = await fetchImpl(`${base}/deploy-meta.json`, {
      cache: "no-store",
      signal: AbortSignal.timeout(20_000),
    });
    const { commit } = response.ok ? await response.json() : {};
    return typeof commit === "string" ? commit : "live";
  } catch {
    return "live";
  }
}

/** Downloads the older deployments' files the new build lacks. */
async function download({ base, assetsDir, older, fetchImpl, deadline }) {
  const have = new Set(builtAssets(assetsDir));
  let carried = 0;
  let present = 0;
  let failed = 0;
  let asked = 0;
  for (const name of new Set(older.flatMap((entry) => entry.files))) {
    if (have.has(name)) {
      present += 1;
      continue;
    }
    asked += 1;
    if (asked > MAX_FILES)
      throw new Error(`more than ${MAX_FILES} files listed; stopped`);
    if (Date.now() > deadline) throw new Error("took too long");
    try {
      const response = await fetchImpl(`${base}/assets/${name}`, {
        signal: AbortSignal.timeout(20_000),
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      writeFileSync(
        join(assetsDir, name),
        Buffer.from(await response.arrayBuffer()),
      );
      have.add(name);
      carried += 1;
    } catch {
      failed += 1;
    }
  }
  return `Kept ${carried} file${carried === 1 ? "" : "s"} of the sandbox's last ${older.length} deployment${older.length === 1 ? "" : "s"} (${present} unchanged${failed ? `, ${failed} not found` : ""}), so run pages from either side of the rollout find their scripts.`;
}
