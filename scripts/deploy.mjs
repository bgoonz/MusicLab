// Builds and publishes the live site from deploy.json:
//   node scripts/deploy.mjs app       the app on Firebase Hosting (needs `firebase login`), then tells
//                                     IndexNow which sitemap pages changed (scripts/release/indexnow-changes.mjs)
//   node scripts/deploy.mjs sandbox   the sandbox and sounds on Cloudflare Pages (needs `pnpm exec wrangler login`)
//   node scripts/deploy.mjs worker    the free-builds API on Cloudflare Workers (needs `pnpm exec wrangler login`)
//   node scripts/deploy.mjs rules     the Firestore security rules and indexes (needs `firebase login`)
// Before a sandbox upload it keeps the last two deployments' hashed files (scripts/release/assets/carry-sandbox-assets.mjs).
// After a sandbox deploy it first waits until the live sandbox serves the new deployment's files
// (scripts/release/assets/warm-sandbox.mjs). After an app or sandbox deploy the golden-path check opens the daily-five pages on the live site in
// headless, muted browsers (scripts/golden-path.ts). It only reports: a failure changes nothing. It adds a
// few minutes; GOLDEN_PATH=0 skips it.
// The app and rules deploys first compile the security rules (a dry run that releases nothing) and stop
// if they don't compile, since a broken rules file once went unnoticed for a whole merge.
//
// Before building, a preflight (scripts/release/deploy-guard.mjs) refuses a deploy that would drop live work:
// the folder must be clean, the part's live commit must be in HEAD, and HEAD must be on main. One deploy
// of a part at a time on this computer (a lock in the git common dir). Options:
//   --check                 run only the preflight (`all` checks every part); deploys nothing
//   --rollback "<reason>"   a deliberate rollback: skip the live-ancestry and on-main checks
//   --allow-unknown-live    go ahead when the live marker can't be read (a part's first deploy with one)
//   --who "<label>"         who is deploying, shown to anyone who hits the lock
// The rollback row first, in the main checkout (scripts/release/rollback-row.mjs reads the live commits for you):
//   node scripts/deploy.mjs row <part[,part...]> "<what goes out>" [--notes "<…>"]
// Several parts at once, in order, with one golden-path check after the last (scripts/release/deploy-release.mjs):
//   node scripts/deploy.mjs release <part,part...> [--who "<label>"]
import { execSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { hostname } from "node:os";
import { isAbsolute, join } from "node:path";
import { carryLiveAssets, liveAssetsDir } from "./release/assets/carry-live-assets.mjs";
import { carrySandboxAssets } from "./release/assets/carry-sandbox-assets.mjs";
import {
  changedUrls,
  fetchSitemap,
  indexNowKey,
  notifyIndexNow,
} from "./release/indexnow-changes.mjs";
import {
  acquireLock,
  describeLock,
  evaluate,
  fetchLive,
  git,
  gitFacts,
  lockPath,
  markerUrl,
  parseArgs,
  readLock,
  releaseLock,
} from "./release/deploy-guard.mjs";
import { runRelease } from "./release/deploy-release.mjs";
import { partIsLive } from "./release/landing/land-pending.mjs";
import { sharedDir } from "./machine/shared-dir.mjs";
import { checkAfterDeploy } from "./golden-path/after-deploy.mjs";
import { writeRollbackRow } from "./release/rollback-row.mjs";
import { warmSandbox } from "./release/assets/warm-sandbox.mjs";
import { useReleaseTools } from "./machine/windows.mjs";
import { readSettingsCount } from "./release/worker-settings.mjs";

const root = join(import.meta.dirname, "..");
useReleaseTools(root);
const config = JSON.parse(readFileSync(join(root, "deploy.json"), "utf8"));
if (process.argv[2] === "row")
  process.exit(await writeRollbackRow(process.argv.slice(3), root, config));
if (process.argv[2] === "release")
  process.exit(runRelease(process.argv.slice(3), { root }));
const args = parseArgs(process.argv.slice(2));
if (args.error) {
  console.error(
    `${args.error}\nUsage: node scripts/deploy.mjs app|rules|sandbox|worker [--check] [--rollback "<reason>"] [--allow-unknown-live] [--who "<label>"]\n       node scripts/deploy.mjs release <part,part...> [--who "<label>"]\n       node scripts/deploy.mjs row <part[,part...]> "<what goes out>" [--notes "<…>"]`,
  );
  process.exit(1);
}
const which = args.part;

// The names end up in shell commands, so accept only what the providers allow: lowercase letters,
// digits and dashes.
const NAME = /^[a-z0-9][a-z0-9-]{0,62}$/;
for (const key of ["firebaseProject", "pagesProject"]) {
  if (!NAME.test(String(config[key] ?? ""))) {
    console.error(
      `deploy.json: "${key}" must be lowercase letters, digits and dashes.`,
    );
    process.exit(1);
  }
}
const run = (command, cwd = root) => {
  console.log(`\n> ${command}`);
  execSync(command, { cwd, stdio: "inherit" });
};

const commonDir = (() => {
  const dir = git(root, ["rev-parse", "--git-common-dir"]);
  return isAbsolute(dir) ? dir : join(root, dir);
})();

/** Runs the preflight for one part and prints what it found. Returns whether the deploy may go ahead. */
async function preflight(part) {
  const url = markerUrl(part, config);
  const live =
    part === "rules"
      ? undefined
      : url
        ? await fetchLive(url)
        : { commit: null, error: "no URL in deploy.json" };
  let fetched = false;
  const facts = gitFacts(root, live?.commit ?? null, {
    fetch: () => {
      fetched = true;
      console.log("Live commit not found here; running git fetch.");
      try {
        execSync("git fetch --quiet", { cwd: root, stdio: "inherit" });
      } catch {
        // offline: evaluate() reports the unknown commit
      }
    },
  });
  const result = evaluate({
    part,
    ...facts,
    ...(live ? { live } : {}),
    rollback: args.rollback,
    allowUnknownLive: args.allowUnknownLive,
  });
  // Cloudflare refuses a Worker with too many settings, and by then the database changes are out.
  if (part === "worker") {
    const settings = readSettingsCount(root);
    if (settings.ok) result.notes.push(settings.text);
    else {
      result.ok = false;
      result.errors.push(
        `${settings.text}. Move fixed ones from wrangler.toml to apps/worker/src/settings.ts`,
      );
    }
  }
  const lock = readLock(lockPath(commonDir, part));
  console.log(
    `\n[${part}] HEAD ${facts.head.slice(0, 7)}${live ? `, live ${live.commit ?? "unknown"}${live.deployedAt ? ` (deployed ${live.deployedAt})` : ""}` : ""}${fetched ? " (after git fetch)" : ""}`,
  );
  for (const note of result.notes) console.log(`  ok: ${note}`);
  for (const warning of result.warnings) console.warn(`  !!! ${warning}`);
  for (const error of result.errors) console.error(`  REFUSED: ${error}`);
  if (lock.state === "held")
    console.log(`  lock: held by ${describeLock(lock.info)}`);
  else if (lock.state === "stale")
    console.log("  lock: stale (its process is gone); a deploy takes it over");
  else console.log("  lock: free");
  return result.ok;
}

if (args.check) {
  const parts =
    which === "all" ? ["app", "sandbox", "worker", "rules"] : [which];
  let ok = true;
  for (const part of parts) ok = (await preflight(part)) && ok;
  console.log(
    ok
      ? "\nPreflight passed; nothing deployed (--check)."
      : "\nPreflight refused; nothing deployed (--check).",
  );
  process.exit(ok ? 0 : 1);
}

// The lock first, so two deploys of one part can't both pass the preflight and race.
const path = lockPath(commonDir, which);
const head = git(root, ["rev-parse", "HEAD"]);
const lock = acquireLock(path, {
  pid: process.pid,
  part: which,
  commit: head,
  startedAt: new Date().toISOString(),
  who: args.who || `${hostname()}`,
  cwd: root,
});
if (!lock.ok) {
  console.error(
    `Another ${which} deploy is running on this computer: ${describeLock(lock.holder)}. Wait for it to finish, then deploy from main again (it may have changed what's live).`,
  );
  process.exit(1);
}
if (lock.tookOver)
  console.warn(
    `Took over a stale ${which} deploy lock (${describeLock(lock.tookOver)}).`,
  );
process.on("exit", () => releaseLock(path, process.pid));
// Ctrl-C or a kill: leave through process.exit so the lock is released.
process.on("SIGINT", () => process.exit(130));
process.on("SIGTERM", () => process.exit(143));
process.on("SIGHUP", () => process.exit(129));

try {
  if (!(await preflight(which))) {
    console.error(`\nNot deploying ${which}. See docs/rules.md, "Deploying".`);
    process.exit(1);
  }

  const checkRules = () =>
    run(
      `pnpm exec firebase deploy --only firestore:rules --dry-run --project ${config.firebaseProject}`,
    );

  if (which === "app") {
    checkRules();
    const site = String(config.siteUrl).replace(/\/$/, "");
    // The sitemap as it was live before this deploy, to tell IndexNow only what changed.
    const liveSitemap = await fetchSitemap(site);
    run("node scripts/build-prod.mjs app");
    // Tabs opened before this deploy keep finding their page code (scripts/release/assets/carry-live-assets.mjs).
    try {
      console.log(
        await carryLiveAssets({ site, assetsDir: liveAssetsDir(root) }),
      );
    } catch (error) {
      console.warn(
        `Live files not kept (open tabs will reload instead): ${error instanceof Error ? error.message : error}`,
      );
    }
    run(
      `pnpm exec firebase deploy --only hosting --project ${config.firebaseProject}`,
    );
    // The app is live by now, so a problem here is reported, never a failed deploy.
    try {
      const built = readFileSync(
        join(root, "apps/web/dist/sitemap.xml"),
        "utf8",
      );
      console.log(
        await notifyIndexNow({
          site,
          key: indexNowKey(root),
          urls: changedUrls(liveSitemap, built, site),
        }),
      );
    } catch (error) {
      console.warn(
        `IndexNow skipped: ${error instanceof Error ? error.message : error}`,
      );
    }
  } else if (which === "rules") {
    checkRules();
    run(
      `pnpm exec firebase deploy --only firestore:rules,firestore:indexes --project ${config.firebaseProject}`,
    );
  } else if (which === "sandbox") {
    run("node scripts/build-prod.mjs sandbox");
    const deployedAt = new Date().toISOString();
    // The live marker the next deploy's preflight reads (the app writes its own in build-prod.mjs).
    writeFileSync(
      join(root, "apps/sandbox/dist-prod/deploy-meta.json"),
      JSON.stringify({ deployedAt, commit: head }),
    );
    // The last two deployments' scripts stay served, so a run page from either side of Cloudflare's
    // rollout finds its files (scripts/release/assets/carry-sandbox-assets.mjs). It never fails the deploy.
    try {
      console.log(
        await carrySandboxAssets({
          origin: config.sandboxOrigin,
          dist: join(root, "apps/sandbox/dist-prod"),
          commit: head,
          deployedAt,
        }),
      );
    } catch (error) {
      console.warn(
        `Previous sandbox files not kept: ${error instanceof Error ? error.message : error}`,
      );
    }
    // Wrangler refuses to run from a workspace root, so it runs in the sandbox app's folder.
    // --commit-dirty: wrangler counts untracked files (a linked node_modules, the copied .env.local);
    // the preflight has already refused uncommitted changes to tracked files.
    run(
      `pnpm exec wrangler pages deploy dist-prod --project-name ${config.pagesProject} --branch main --commit-hash ${head} --commit-dirty=true`,
      join(root, "apps/sandbox"),
    );
  } else if (which === "worker") {
    // Database changes first, then the code that uses them. wrangler.toml runs the Vite build.
    run(
      "pnpm exec wrangler d1 migrations apply practice-lab-free --remote",
      join(root, "apps/worker"),
    );
    // DEPLOY_COMMIT is the live marker GET /deploy-meta serves.
    run(
      `pnpm exec wrangler deploy --var DEPLOY_COMMIT:${head}`,
      join(root, "apps/worker"),
    );
  }
} catch (error) {
  console.error(
    `\nDeploy of ${which} failed: ${error instanceof Error ? error.message : error}`,
  );
  process.exit(1);
}
// `npm run land` need not deploy this part again. A note only: the deploy itself is done.
try {
  partIsLive(sharedDir(root), which, (commit) => {
    try {
      git(root, ["merge-base", "--is-ancestor", commit, head]);
      return true;
    } catch {
      return false;
    }
  });
} catch (error) {
  console.warn(
    `Couldn't note that ${which} is live (the next landing deploys it again): ${error instanceof Error ? error.message : error}`,
  );
}
// Deployed: free the lock before the check, which takes minutes, so the next deploy needn't wait on it.
releaseLock(path, process.pid);
// A new sandbox deployment takes a while to reach every edge machine (scripts/release/assets/warm-sandbox.mjs): wait for
// it, so the golden path checks the tools rather than the rollout. Only reports; it never fails the deploy.
if (which === "sandbox") {
  try {
    await warmSandbox({
      origin: config.sandboxOrigin,
      dist: join(root, "apps/sandbox/dist-prod"),
      commit: head,
    });
  } catch (error) {
    console.warn(
      `Sandbox warm-up skipped: ${error instanceof Error ? error.message : error}`,
    );
  }
}
checkAfterDeploy(which, { root });
