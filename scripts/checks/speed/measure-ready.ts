/**
 * Time to ready for the daily-five pages: how long after a musician opens the page until the tool's Play
 * (or Start) button is enabled, on a slowed phone: a Pixel 7 screen, 4x slower processor and Lighthouse's
 * "Slow 4G" network (1.6 Mbps, 150 ms), cold cache, a new browser context for every run. The plan's
 * goal is 2.5 seconds, its budget a little less (docs/plans/product/professional-tool.md, the bar's "Speed" row); the median of the runs
 * is compared with it and the script exits 1 when a page passes it (--report-only: print and exit 0).
 *
 * What is measured: production builds of the app and the sandbox, served from this machine with Brotli
 * (as the host sends them), the app built with a stand-in Firebase config and every other host refused,
 * so no service is contacted. Third-party scripts a real visit also loads (reCAPTCHA, Google Analytics)
 * are not in it: real visits are slower than these numbers. Chromium is launched muted (tests/mute.ts) and
 * with site isolation off, the way Chrome on a phone runs a cross-origin frame in the page's own process,
 * so the throttling covers the tool frame too.
 *
 *   scripts/heavy.sh npx tsx scripts/checks/speed/measure-ready.ts [--runs 3] [--page <path-part>] [--no-build] [--report-only]
 *
 * --warm first opens the same page in a separate tab in the same context, then measures a
 * repeat visit with the HTTP cache intact. --trace lists local resources by completion time.
 * --safari takes away what the head start needs, so the page starts as it does in Safari.
 * --transfer-only checks bytes through readiness independently of the longer-term time goal.
 *
 * The build step makes the two production builds into their own folders (the app into
 * apps/web/dist-e2e-speed, the sandbox into apps/sandbox/dist-e2e-speed), so it never replaces the
 * apps/web/dist that deploys and other checks use. Ports: SPEED_APP_PORT (5455) and SPEED_SANDBOX_PORT (5456).
 */
import { chromium, devices, type Browser } from "@playwright/test";
import { CHROMIUM_MUTE } from "../../../tests/mute";
import { READY_BUDGET_MS, judgeReady, judgeTransfer } from "./speed-budget.mjs";
import { DAILY_FIVE, readyAt, type DailyPage } from "../../daily-five";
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
    safari = false,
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
  // As Safari, which can't move a running frame: no head start (apps/web/head-start.js).
  if (safari)
    await context.addInitScript("delete Element.prototype.moveBefore");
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
        rate: PHONE_PROFILE.cpuRate,
      });
    }
    await tab.goto(APP_ORIGIN + page.path, { waitUntil: "commit" });
    const frame = await toolFrame(tab, 30_000);
    const ready = await readyAt(frame, page.ready, 30_000);
    const transferBytes = transferred;
    // A tool can play before the app is there (apps/web/head-start.js): the app must still come, and take it over.
    await tab.waitForFunction(
      () => {
        const box = document.querySelector(
          '[data-testid="tool-iframe"]',
        )?.parentElement;
        return Boolean(
          box && Object.keys(box).some((key) => key.startsWith("__react")),
        );
      },
      undefined,
      { timeout: 30_000 },
    );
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
  const safari = args.includes("--safari");
  const inspect = args.includes("--inspect");
  // For comparison only: the same load with no slowdown (the verdict is then meaningless).
  const throttle = !args.includes("--no-throttle");
  if (!args.includes("--no-build")) build();
  await checkBuilt();
  const servers = await startServers();
  const browser = await chromium.launch({
    args: [
      CHROMIUM_MUTE,
      "--autoplay-policy=no-user-gesture-required",
      "--disable-site-isolation-trials",
      "--disable-features=IsolateOrigins,site-per-process",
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
      for (let i = 0; i < runs; i += 1)
        results.push(
          await oneRun(browser, page, {
            inspect,
            throttle,
            warm,
            trace,
            safari,
          }),
        );
      const transfer = judgeTransfer(
        results,
        warm ? "warm" : safari ? "safari" : "first",
      );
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
      `\nTime to ready on a slowed phone (Pixel 7, ${PHONE_PROFILE.cpuRate}x CPU, Slow 4G, ${warm ? "warm" : "cold"} cache${safari ? ", started as in Safari" : ""}), median of ${runs}:`,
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
    for (const server of servers) server.close();
  }
}

await main();
