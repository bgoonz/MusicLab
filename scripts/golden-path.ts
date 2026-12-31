/**
 * The golden path after a deploy (professional tool plan, task 0.6): each daily-five page on the live site,
 * opened cold by a signed-out, muted, headless browser, timed until Play is ready, played, heard, stopped.
 *
 *   npm run golden-path
 *   npm run golden-path -- --browser chromium --page looper
 *
 * scripts/deploy.mjs runs it after an app or sandbox deploy (--after <part>); a failure is reported and rolls
 * nothing back. It only reads: see golden-path/policy.ts. The microphone is a tone made in the page, so no
 * input is opened. In WebKit, which can't be muted as a whole, the video page is opened but no video is
 * loaded. Exits 1 when a page fails or the run is stopped, 2 when nothing could be checked. The report in
 * .cache/golden-path is written after every page, and the run stops itself after 10 minutes.
 *
 * `npm run golden-path` waits its turn behind other heavy runs (scripts/heavy.sh).
 *
 * GOLDEN_PATH_SITE and GOLDEN_PATH_SANDBOX point it somewhere else (local builds).
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import {
  chromium,
  firefox,
  webkit,
  type Browser,
  type BrowserType,
} from "@playwright/test";
import { CHROMIUM_MUTE, FIREFOX_MUTE } from "../tests/mute";
import { DAILY_FIVE } from "./daily-five";
import { fetchLive, git, markerUrl } from "./release/deploy-guard.mjs";
import { checkPageTwice, type BrowserName } from "./golden-path/check";
import {
  markdown,
  passed,
  resultLine,
  summary,
  type BrowserRun,
  type Run,
} from "./golden-path/report";

const root = join(import.meta.dirname, "..");
const folder = join(root, ".cache/golden-path");
/** Under after-deploy.mjs's own limit, so the run ends by its own hand, with a report. */
const DEADLINE_MS = Number(process.env.GOLDEN_PATH_DEADLINE_MS) || 10 * 60_000;
const config = JSON.parse(readFileSync(join(root, "deploy.json"), "utf8"));
const targets = {
  site: String(process.env.GOLDEN_PATH_SITE || config.siteUrl),
  sandbox: String(process.env.GOLDEN_PATH_SANDBOX || config.sandboxOrigin),
};

const BROWSERS: Record<BrowserName, { type: BrowserType; launch: object }> = {
  chromium: {
    type: chromium,
    launch: {
      args: [CHROMIUM_MUTE, "--autoplay-policy=no-user-gesture-required"],
    },
  },
  webkit: { type: webkit, launch: {} },
  firefox: {
    type: firefox,
    launch: {
      firefoxUserPrefs: {
        ...FIREFOX_MUTE,
        "media.autoplay.default": 0,
        "media.autoplay.block-webaudio": false,
      },
    },
  },
};

function values(args: string[], name: string): string[] {
  return args.flatMap((arg, i) =>
    arg === name && args[i + 1] ? args[i + 1]!.split(",") : [],
  );
}

/**
 * The commit each live marker names. Just after a deploy the new files can take a few seconds to reach the
 * host's edge, so with --after it waits (a minute at most) until that part names this checkout's commit.
 */
async function liveCommit(part: "app" | "sandbox", after: string | undefined) {
  const url = markerUrl(part, {
    siteUrl: targets.site,
    sandboxOrigin: targets.sandbox,
  });
  if (!url) return "unknown";
  const head = after === part ? git(root, ["rev-parse", "HEAD"]) : null;
  const deadline = Date.now() + 60_000;
  for (;;) {
    const { commit } = await fetchLive(url);
    // A marker may hold a short id (the app's does), so a prefix match counts.
    if (!head || (commit && head.startsWith(commit))) return commit?.slice(0, 7) ?? "unknown";
    if (Date.now() > deadline) {
      console.warn(
        `The live ${part} still names ${commit?.slice(0, 7) ?? "no commit"}, not ${head.slice(0, 7)}; checking what is there.`,
      );
      return commit?.slice(0, 7) ?? "unknown";
    }
    await new Promise((resolve) => setTimeout(resolve, 3000));
  }
}

function writeReport(run: Run) {
  mkdirSync(folder, { recursive: true });
  const report = markdown(run);
  writeFileSync(join(folder, "latest.md"), report);
  writeFileSync(
    join(folder, `${run.when.replace(/[^0-9]+/g, "-")}.md`),
    report,
  );
}

/**
 * Past the deadline, or when told to stop: says what was checked and ends. Leaving the process closes any
 * browser still open (Playwright kills them on exit), so nothing waits on a page that hangs.
 */
function stop(run: Run, why: string): never {
  run.unfinished = why;
  writeReport(run);
  console.log(`\n${summary(run)}\nReport: .cache/golden-path/latest.md`);
  process.exit(run.browsers.some((b) => b.results.length) ? 1 : 2);
}

async function main() {
  const args = process.argv.slice(2);
  const after = values(args, "--after")[0];
  const wantedBrowsers = values(args, "--browser");
  const wantedPages = values(args, "--page");
  const names = (Object.keys(BROWSERS) as BrowserName[]).filter(
    (name) => !wantedBrowsers.length || wantedBrowsers.includes(name),
  );
  const pages = DAILY_FIVE.filter(
    (page) => !wantedPages.length || wantedPages.includes(page.id),
  );
  if (!names.length || !pages.length) {
    console.error(
      `Nothing to check. Browsers: ${Object.keys(BROWSERS).join(", ")}. Pages: ${DAILY_FIVE.map((p) => p.id).join(", ")}.`,
    );
    process.exit(2);
  }

  const run: Run = {
    site: targets.site,
    app: await liveCommit("app", after),
    sandbox: await liveCommit("sandbox", after),
    when: `${new Date().toISOString().slice(0, 16).replace("T", " ")} UTC`,
    unfinished: "still running",
    browsers: [],
  };
  const minutes = Math.round((DEADLINE_MS / 60_000) * 10) / 10;
  const deadline = setTimeout(
    () => stop(run, `stopped after ${minutes} minutes`),
    DEADLINE_MS,
  );
  process.on("SIGTERM", () => stop(run, "the run was told to stop"));
  writeReport(run);
  console.log(
    `\nGolden path on ${run.site} (app ${run.app}, sandbox ${run.sandbox})`,
  );
  for (const name of names) {
    const entry: BrowserRun = { browser: name, results: [] };
    run.browsers.push(entry);
    let browser: Browser;
    try {
      browser = await BROWSERS[name].type.launch(BROWSERS[name].launch);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      if (!/Executable doesn't exist/i.test(message)) throw error;
      entry.skipped = `Playwright's ${name} is not installed (npx playwright install ${name}).`;
      console.log(`\n${name}: not run. ${entry.skipped}`);
      continue;
    }
    console.log(`\n${name} ${browser.version()}`);
    try {
      for (const page of pages) {
        const result = await checkPageTwice(browser, page, {
          targets,
          browserName: name,
        });
        entry.results.push(result);
        console.log(resultLine(result));
        writeReport(run);
      }
    } finally {
      await browser.close();
    }
  }

  clearTimeout(deadline);
  delete run.unfinished;
  writeReport(run);
  console.log(`\n${summary(run)}\nReport: .cache/golden-path/latest.md`);
  if (run.browsers.every((b) => b.skipped)) process.exit(2);
  if (!passed(run)) process.exitCode = 1;
}

await main();
