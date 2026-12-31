/**
 * Sweeps the live site's public pages for Content-Security-Policy violations, in muted headless Chromium,
 * WebKit and Firefox, signed out. It must report none: the policy is enforced, so a violation is something
 * the site can't do.
 *
 *   scripts/heavy.sh npx tsx scripts/checks/csp-sweep.ts                       # the live policy
 *   scripts/heavy.sh npx tsx scripts/checks/csp-sweep.ts --policy firebase.json # this checkout's policy on live pages
 *   … --browser webkit --page /pricing
 *
 * --policy swaps the policy header on each page the site serves for the one in that firebase.json, so a
 * new list is tried on the real pages before it is deployed. Each frame reports `securitypolicyviolation`
 * events; the sandbox's own (enforced) policy is counted apart, since tool code may break its rules.
 *
 * It only reads: analytics hits (Google Analytics, Cloudflare), Firestore writes, Worker and form posts are
 * aborted before they leave this computer. The browser has already checked them against the policy by then.
 * Exits 1 when the app's policy reports a violation.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  chromium,
  firefox,
  webkit,
  type BrowserType,
  type Route,
} from "@playwright/test";
import { CHROMIUM_MUTE, FIREFOX_MUTE, MUTE_SCRIPT } from "../../tests/mute";
import { DAILY_FIVE } from "../daily-five";

const root = join(import.meta.dirname, "../..");
const config = JSON.parse(readFileSync(join(root, "deploy.json"), "utf8"));
const site = String(process.env.CSP_SWEEP_SITE || config.siteUrl);
const sandbox = new URL(config.sandboxOrigin).host;

const PAGES = [
  "/",
  "/templates",
  "/community",
  "/community/exaxuqhknt-keyboard-ear-trainer-994a3f",
  "/tools",
  "/new",
  "/settings",
  "/pricing",
  "/about",
  "/guides",
  "/guides/build-a-tool",
  "/feedback",
  "/privacy",
  "/terms",
  "/live",
  "/this-page-does-not-exist",
  ...DAILY_FIVE.map((page) => page.path),
];

const BROWSERS: Record<string, { type: BrowserType; launch: object }> = {
  chromium: { type: chromium, launch: { args: [CHROMIUM_MUTE] } },
  webkit: { type: webkit, launch: {} },
  firefox: { type: firefox, launch: { firefoxUserPrefs: FIREFOX_MUTE } },
};

const args = process.argv.slice(2);
const values = (name: string) =>
  args.flatMap((arg, i) =>
    arg === name && args[i + 1] ? args[i + 1]!.split(",") : [],
  );

/** The policy's header, enforced or (before it was) report-only. */
const POLICY_HEADERS = [
  "content-security-policy",
  "content-security-policy-report-only",
];

/** The policy from a firebase.json, or undefined to leave the live header alone. */
function candidatePolicy(): string | undefined {
  const [file] = values("--policy");
  if (!file) return undefined;
  const hosting = JSON.parse(readFileSync(file, "utf8")).hosting as {
    headers: { source: string; headers: { key: string; value: string }[] }[];
  };
  const value = hosting.headers
    .flatMap((rule) => rule.headers)
    .find((h) => POLICY_HEADERS.includes(h.key.toLowerCase()))?.value;
  if (!value) throw new Error(`${file} has no Content-Security-Policy`);
  return value;
}

/** Requests that would count a visit or write something: refused here, after the policy has judged them. */
export function writes(url: URL, method: string): boolean {
  const host = url.hostname;
  if (/(^|\.)(google-analytics\.com|doubleclick\.net)$/.test(host)) return true;
  if (/(^|\.)analytics\.google\.com$/.test(host)) return true;
  if (/\/g\/collect/.test(url.pathname)) return true;
  if (
    host === "cloudflareinsights.com" ||
    host.endsWith(".cloudflareinsights.com")
  )
    return true;
  if (url.pathname.startsWith("/cdn-cgi/rum")) return true;
  if (host === "firestore.googleapis.com" && url.pathname.includes("/Write/"))
    return true;
  if (host === "formspree.io") return true;
  if (host.endsWith(".workers.dev") && method !== "GET") return true;
  return false;
}

const RECORD = `(() => {
  document.addEventListener("securitypolicyviolation", (e) => {
    console.log("CSP-SWEEP " + JSON.stringify({
      frame: location.origin === "null" ? "sandbox" : location.origin,
      directive: e.effectiveDirective || e.violatedDirective,
      blocked: String(e.blockedURI).slice(0, 120),
      disposition: e.disposition,
    }));
  });
})();`;

interface Violation {
  browser: string;
  page: string;
  frame: string;
  directive: string;
  blocked: string;
  disposition: string;
}

async function main() {
  const policy = candidatePolicy();
  const pages = values("--page").length ? values("--page") : PAGES;
  const browsers = values("--browser").length
    ? values("--browser")
    : Object.keys(BROWSERS);
  const found: Violation[] = [];

  for (const name of browsers) {
    const kind = BROWSERS[name];
    if (!kind) throw new Error(`unknown browser ${name}`);
    const browser = await kind.type.launch(kind.launch);
    for (const path of pages) {
      const context = await browser.newContext();
      await context.addInitScript(MUTE_SCRIPT);
      await context.addInitScript(RECORD);
      await context.route("**/*", async (route: Route) => {
        const request = route.request();
        const url = new URL(request.url());
        if (writes(url, request.method())) return route.abort();
        if (
          policy &&
          request.isNavigationRequest() &&
          url.origin === new URL(site).origin
        ) {
          const response = await route.fetch();
          const headers = { ...response.headers() };
          for (const name of POLICY_HEADERS)
            if (headers[name]) headers[name] = policy;
          return route.fulfill({ response, headers });
        }
        return route.continue();
      });
      const page = await context.newPage();
      page.on("console", (message) => {
        const text = message.text();
        if (!text.startsWith("CSP-SWEEP ")) return;
        const v = JSON.parse(text.slice("CSP-SWEEP ".length));
        found.push({ browser: name, page: path, ...v });
      });
      try {
        await page.goto(new URL(path, site).toString(), {
          waitUntil: "load",
          timeout: 30_000,
        });
        await page.waitForTimeout(4_000);
        await page.mouse.wheel(0, 20_000);
        await page.waitForTimeout(2_000);
      } catch (error) {
        console.log(
          `${name} ${path}: ${(error as Error).message.split("\n")[0]}`,
        );
      }
      await context.close();
      process.stdout.write(".");
    }
    await browser.close();
  }
  console.log("");

  const isApp = (v: Violation) =>
    v.frame !== "sandbox" && !v.frame.includes(sandbox);
  const app = found.filter(isApp);
  const tools = found.filter((v) => !isApp(v));
  const group = (list: Violation[]) => {
    const seen = new Map<string, Set<string>>();
    for (const v of list) {
      const key = `${v.disposition} ${v.directive} ${v.blocked.replace(/[?#].*/, "")} (${v.frame})`;
      if (!seen.has(key)) seen.set(key, new Set());
      seen.get(key)!.add(`${v.browser} ${v.page}`);
    }
    for (const [key, where] of seen)
      console.log(
        `  ${key}\n    ${[...where].slice(0, 6).join(", ")}${where.size > 6 ? ` … ${where.size} in all` : ""}`,
      );
  };
  console.log(
    `Policy: ${policy ? "candidate from --policy" : "live"}; ${pages.length} pages × ${browsers.join(", ")}`,
  );
  console.log(`App policy violations: ${app.length}`);
  group(app);
  console.log(`Sandbox (enforced, tool code) violations: ${tools.length}`);
  group(tools);
  process.exitCode = app.length ? 1 : 0;
}

await main();
