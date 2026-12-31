// Check the homepage's JavaScript against its budget: a synthetic Firebase-configured Vite production
// build is served from disk at a made-up HTTPS origin, nothing contacts any service, and every script the
// page loads (including what loads when idle) is counted in Brotli bytes. Exits 1 over the budget
// (300 KiB, docs/plans/code/performance-next.md), so it can sit in a check; --report-only prints and exits 0.
//
// It reads the build `npm run speed:ready` leaves in apps/web/dist-e2e-speed (a stand-in Firebase config,
// its own folder, so the apps/web/dist that deploys is never replaced). Without that build, make it:
//   WEB_OUT_DIR=dist-e2e-speed VITE_FIREBASE_API_KEY=x VITE_FIREBASE_PROJECT_ID=x VITE_FIREBASE_APP_ID=x \
//     scripts/heavy.sh npm run build -w @practice-lab/web
//   node scripts/checks/speed/measure-home-js.mjs [--report-only] [--budget-kib 300] [--dist <folder>]
import { readFile, stat } from "node:fs/promises";
import { resolve, sep } from "node:path";
import { brotliCompressSync } from "node:zlib";
import { CHROMIUM_MUTE } from "../../../tests/mute.ts";
import { chromium } from "@playwright/test";
import { HOME_JS_BUDGET_KIB, judgeHomeJs } from "./speed-budget.mjs";

const args = process.argv.slice(2);
const reportOnly = args.includes("--report-only");
const budgetFlag = args.indexOf("--budget-kib");
const budgetKiB =
  budgetFlag >= 0 ? Number(args[budgetFlag + 1]) : HOME_JS_BUDGET_KIB;
if (!Number.isFinite(budgetKiB) || budgetKiB <= 0) {
  console.error("--budget-kib needs a number.");
  process.exit(2);
}

const distFlag = args.indexOf("--dist");
const dist = resolve(
  distFlag >= 0 ? (args[distFlag + 1] ?? "") : "apps/web/dist-e2e-speed",
);
if (!(await stat(resolve(dist, "index.html")).catch(() => null))) {
  console.error(`No build in ${dist}. Build first (see the top of this file).`);
  process.exit(2);
}
const origin = "https://test.invalid";
const browser = await chromium.launch({ args: [CHROMIUM_MUTE] });
let judged;
let entry = null;
try {
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    serviceWorkers: "block",
  });
  const scripts = new Set();
  await page.route("**/*", async (route) => {
    const url = new URL(route.request().url());
    if (url.origin !== origin) return route.abort();
    const file = resolve(
      dist,
      "." +
        (url.pathname === "/"
          ? "/index.html"
          : decodeURIComponent(url.pathname)),
    );
    if (
      !file.startsWith(dist + sep) ||
      !(await stat(file).catch(() => null))?.isFile()
    )
      return route.abort();
    if (file.endsWith(".js")) scripts.add(file);
    await route.fulfill({ path: file });
  });
  await page.goto(origin + "/?utm_source=test");
  await page.getByRole("heading", { level: 1 }).first().waitFor();
  await page.waitForTimeout(8000); // Includes the three-second idle callback timeout.
  // The entry chunk is the module script the page's own HTML names.
  const html = await readFile(resolve(dist, "index.html"), "utf8");
  entry =
    html.match(/<script[^>]*type="module"[^>]*src="([^"]+)"/)?.[1] ?? null;
  const measured = [];
  for (const file of scripts)
    measured.push({
      file: file.slice(dist.length),
      bytes: brotliCompressSync(await readFile(file)).length,
    });
  judged = judgeHomeJs(measured, budgetKiB);
  for (const script of measured)
    console.log(
      script.bytes,
      script.file,
      script.file === entry ? "(entry)" : "",
    );
} finally {
  await browser.close();
}
console.log(
  judged.bytes,
  "Brotli bytes,",
  judged.kib.toFixed(1),
  "KiB (everything the homepage loads, idle loads included)",
);
const entryBytes = entry
  ? judged.largest.find((script) => script.file === entry)?.bytes
  : undefined;
if (entryBytes !== undefined)
  console.log(`entry chunk alone: ${(entryBytes / 1024).toFixed(1)} KiB`);
if (judged.ok) {
  console.log(
    `PASS: ${judged.kib.toFixed(1)} KiB is within the ${budgetKiB} KiB budget.`,
  );
} else {
  console.log(
    `${reportOnly ? "OVER" : "FAIL"}: ${judged.kib.toFixed(1)} KiB is ${judged.overKiB.toFixed(1)} KiB over the ${budgetKiB} KiB budget.`,
  );
  if (!reportOnly) process.exitCode = 1;
}
