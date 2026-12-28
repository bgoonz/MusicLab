/**
 * Time to ready for the daily-five pages: how long after a musician opens the page until the tool's Play
 * (or Start) button is enabled, on a slowed phone: a Pixel 7 screen, 4x slower processor and Lighthouse's
 * "Slow 4G" network (1.6 Mbps, 150 ms), cold cache, a new browser context for every run. The plan's
 * budget is 2.5 seconds (docs/plans/professional-tool.md, the bar's "Speed" row); the median of the runs
 * is compared with it and the script exits 1 when a page passes it (--report-only: print and exit 0).
 *
 * What is measured: production builds of the app and the sandbox, served from this machine with Brotli
 * (as the host sends them), the app built with a stand-in Firebase config and every other host refused,
 * so no service is contacted. Third-party scripts a real visit also loads (reCAPTCHA, Google Analytics)
 * are not in it: real visits are slower than these numbers. Chromium is launched muted (tests/mute.ts) and
 * with site isolation off, the way Chrome on a phone runs a cross-origin frame in the page's own process,
 * so the throttling covers the tool frame too.
 *
 *   scripts/heavy.sh npx tsx scripts/measure-ready.ts [--runs 3] [--page <path-part>] [--no-build] [--report-only]
 *
 * --warm first opens the same page in a separate tab in the same context, then measures a
 * repeat visit with the HTTP cache intact. --trace lists local resources by completion time.
 * --against <folder> also measures an earlier build, turn about with this one, so both meet the same load on
 * the machine: the folder holds copies of the two built folders, named web and sandbox. Only this build is judged.
 *
 * --transfer-only checks bytes through readiness independently of the longer-term time goal.
 *
 * The build step makes the two production builds into their own folders (the app into
 * apps/web/dist-e2e-speed, the sandbox into apps/sandbox/dist-e2e-speed), so it never replaces the
 * apps/web/dist that deploys and other checks use. Ports: SPEED_APP_PORT (5455) and SPEED_SANDBOX_PORT (5456).
 */
import type { Server } from "node:http";
import { chromium, devices, type Browser } from "@playwright/test";
import { CHROMIUM_MUTE } from "../tests/mute";
import { join, resolve } from "node:path";
import {
  READY_BUDGET_MS,
  judgeReady,
  judgeTransfer,
  median,
} from "./speed-budget.mjs";
import { DAILY_FIVE, readyAt, type DailyPage } from "./daily-five";
import {
  APP_ORIGIN,
  PHONE_PROFILE,
  build,
  checkBuilt,
  startServers,
  toolFrame,
} from "./speed-serve";

/** One cold load of a page on the slowed phone; milliseconds until the tool's action is enabled, or null. */
async function oneRun(
  browser: Browser,
  page: DailyPage,
  {
    inspect = false,
    throttle = true,
    warm = false,
    trace = false,
    cpuRate = PHONE_PROFILE.cpuRate as number,
  } = {},
): Promise<{
  readyMs: number | null;
  fcpMs: number | null;
  transferBytes: number;
}> {
  const context = await browser.newContext({
    ...devices["Pixel 7"],
    serviceWorkers: "block",
  });
  try {
    if (warm) {
      const first = await context.newPage();
      await first.goto(APP_ORIGIN + page.path);
      if (
        (await readyAt(await toolFrame(first, 30_000), page.ready, 30_000)) ===
        null
      )
        throw new Error("Could not warm " + page.name);
      await first.close();
    }
    const tab = await context.newPage();
    const cdp = await context.newCDPSession(tab);
    await cdp.send("Network.enable");
    const resources = new Map<string, string>();
    const start = Date.now();
    if (trace)
      cdp.on("Network.responseReceived", ({ requestId, response }) => {
        resources.set(requestId, new URL(response.url).pathname);
      });
    let transferred = 0;
    cdp.on("Network.loadingFinished", (event) => {
      if (trace)
        console.log(
          Date.now() - start,
          event.encodedDataLength,
          resources.get(event.requestId),
        );
      transferred += event.encodedDataLength;
    });
    if (throttle) {
      await cdp.send("Network.emulateNetworkConditions", {
        offline: false,
        latency: PHONE_PROFILE.latencyMs,
        downloadThroughput: PHONE_PROFILE.downloadBytesPerSecond,
        uploadThroughput: PHONE_PROFILE.uploadBytesPerSecond,
      });
      await cdp.send("Emulation.setCPUThrottlingRate", {
        rate: cpuRate,
      });
    }
    await tab.goto(APP_ORIGIN + page.path, { waitUntil: "commit" });
    const frame = await toolFrame(tab, 30_000);
    const ready = await readyAt(frame, page.ready, 30_000);
    const transferBytes = transferred;
    if (inspect) {
      await tab.waitForTimeout(1500);
      console.log(
        page.name,
        await frame.evaluate(() =>
          [...document.querySelectorAll("button")].map(
            (b) =>
              `${(b.getAttribute("aria-label") ?? b.textContent ?? "").trim().slice(0, 30)}#${b.id}${b.disabled ? " (disabled)" : ""}${b.getBoundingClientRect().width ? "" : " (hidden)"}`,
          ),
        ),
      );
    }
    const origin = await tab.evaluate(() => performance.timeOrigin);
    const fcp = await tab.evaluate(
      () =>
        performance.getEntriesByName("first-contentful-paint")[0]?.startTime ??
        null,
    );
    return {
      readyMs: ready === null ? null : Math.round(ready - origin),
      fcpMs: fcp === null ? null : Math.round(fcp),
      transferBytes,
    };
  } finally {
    await context.close();
  }
}

async function main() {
  const args = process.argv.slice(2);
  const flag = (name: string) => {
    const at = args.indexOf(name);
    return at >= 0 ? args[at + 1] : undefined;
  };
  const runs = Number(flag("--runs") ?? 3);
  if (!Number.isSafeInteger(runs) || runs < 1)
    throw new Error("--runs needs a positive integer");
  const only = flag("--page");
  const pages = DAILY_FIVE.filter((p) => !only || p.path.includes(only));
  if (!pages.length) throw new Error("No practice page matches " + only);
  const transferOnly = args.includes("--transfer-only");
  const reportOnly = args.includes("--report-only");
  const warm = args.includes("--warm");
  const trace = args.includes("--trace");
  const inspect = args.includes("--inspect");
  // For comparison only: the same load with no slowdown (the verdict is then meaningless).
  const throttle = !args.includes("--no-throttle");
  // A busy or slow computer is already slower than the profile assumes: --cpu 1 slows only the network.
  const cpuRate = Number(flag("--cpu") ?? PHONE_PROFILE.cpuRate);
  if (!(cpuRate >= 1)) throw new Error("--cpu needs a number from 1 up");
  if (!args.includes("--no-build")) build();
  await checkBuilt();
  const against = flag("--against");
  const earlier = against
    ? ([
        resolve(join(against, "web")),
        resolve(join(against, "sandbox")),
      ] as const)
    : null;
  let servers: Server[] = [];
  const stop = async () => {
    for (const server of servers) {
      server.closeAllConnections();
      await new Promise((done) => server.close(done));
    }
    servers = [];
  };
  if (!earlier) servers = await startServers();
  const browser = await chromium.launch({
    args: [
      CHROMIUM_MUTE,
      "--autoplay-policy=no-user-gesture-required",
      "--disable-site-isolation-trials",
      "--disable-features=IsolateOrigins,site-per-process",
      // As in the Chrome people have (off in Playwright's build): the cache is kept apart per site, and a
      // frame with an opaque origin, like the tool's, gets none. Without it repeat visits look far too fast.
      "--enable-features=SplitCacheByNetworkIsolationKey",
      // Nothing outside this machine: Firebase's stand-in config and fonts fail at once.
      "--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1",
    ],
  });
  try {
    let transferOk = true;
    const measured: {
      page: string;
      runs: (number | null)[];
      fcp: (number | null)[];
    }[] = [];
    for (const page of pages) {
      const results = [];
      const before = [];
      for (let i = 0; i < runs; i += 1) {
        if (earlier) {
          await stop();
          servers = await startServers(...earlier);
          before.push(
            await oneRun(browser, page, { throttle, warm, cpuRate }),
          );
          await stop();
          servers = await startServers();
        }
        results.push(
          await oneRun(browser, page, {
            inspect,
            throttle,
            warm,
            trace,
            cpuRate,
          }),
        );
      }
      if (earlier)
        console.log(
          `${page.name.padEnd(22)} earlier build: median ${Math.round(median(before.map((r) => r.readyMs ?? 30_000)))} ms (${before.map((r) => r.readyMs ?? "never").join(", ")}); ${before.map((r) => Math.round(r.transferBytes / 1024)).join(", ")} KiB`,
        );
      const transfer = judgeTransfer(results, warm);
      if (!transfer.ok) {
        transferOk = false;
        console.log(
          `OVER: ${page.name} never ready or exceeded ${transfer.limitKiB} KiB through readiness.`,
        );
      }
      measured.push({
        page: page.name,
        runs: results.map((r) => r.readyMs),
        fcp: results.map((r) => r.fcpMs),
      });
      console.log(
        `${page.name.padEnd(22)} ready ${results.map((r) => (r.readyMs === null ? "never" : `${r.readyMs} ms`)).join(", ")}   (first paint ${results.map((r) => r.fcpMs ?? "-").join(", ")} ms; ${results.map((r) => Math.round(r.transferBytes / 1024)).join(", ")} KiB transferred)`,
      );
    }
    const verdict = judgeReady(measured, READY_BUDGET_MS);
    console.log(
      `\nTime to ready on a slowed phone (Pixel 7, ${cpuRate}x CPU, Slow 4G, ${warm ? "warm" : "cold"} cache), median of ${runs}:`,
    );
    for (const result of verdict.results)
      console.log(
        `${result.ok ? "ok  " : "OVER"}  ${result.page.padEnd(22)} ${result.medianMs == null ? "never ready" : `${Math.round(result.medianMs)} ms`}   worst ${result.worstMs ?? "-"} ms`,
      );
    console.log(
      verdict.ok
        ? `PASS: every page is ready within ${READY_BUDGET_MS} ms.`
        : `${reportOnly || transferOnly ? "OVER" : "FAIL"}: a page passes the ${READY_BUDGET_MS} ms budget.`,
    );
    if (transferOnly)
      console.log(
        transferOk
          ? "PASS: ready within the transfer limit."
          : "OVER: startup transfer limit.",
      );
    if (!reportOnly && !(transferOnly ? transferOk : verdict.ok))
      process.exitCode = 1;
  } finally {
    await browser.close();
    await stop();
  }
}

await main();
