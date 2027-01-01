/**
 * One daily-five page, checked in one browser: a fresh signed-out context that can only read, opened cold,
 * timed until its first action is ready, then played and stopped.
 */
import type { Browser, Frame, Page } from "@playwright/test";
import { MUTE_SCRIPT } from "../../tests/mute";
import { readyAt, type DailyPage } from "../daily-five";
import { drive, firstLine, type Outcome } from "./drive";
import { LISTEN_SCRIPT, MIC_SCRIPT, SILENCE_SCRIPT } from "./init";
import { allowRequest, isToolFrame, type Targets } from "./policy";

export type BrowserName = "chromium" | "webkit" | "firefox";

export interface PageResult {
  id: DailyPage["id"];
  name: string;
  ok: boolean;
  /** Milliseconds from opening the page until Play (or Start, Record…) was enabled. */
  readyMs: number | null;
  /** What was done, or why it failed. */
  detail: string;
  peak?: number;
  note?: string;
  /** Passed, but Play and Stop couldn't be checked. */
  unchecked?: boolean;
  /** It failed once and passed on the second try. */
  retried?: boolean;
}

export interface CheckOptions {
  targets: Targets;
  browserName: BrowserName;
  /** For tests: add routes or scripts to the tab before it opens the page. */
  prepare?: (tab: Page) => Promise<void>;
  readyTimeout?: number;
}

async function toolFrame(
  tab: Page,
  sandbox: string,
  timeout: number,
): Promise<Frame> {
  const deadline = Date.now() + timeout;
  for (;;) {
    const frame = tab
      .frames()
      .find((f) => f !== tab.mainFrame() && isToolFrame(f, sandbox));
    if (frame) return frame;
    if (Date.now() > deadline) throw new Error("the tool frame never appeared");
    await tab.waitForTimeout(25);
  }
}

export async function checkPage(
  browser: Browser,
  page: DailyPage,
  options: CheckOptions,
): Promise<PageResult> {
  const { targets, browserName, readyTimeout = 30_000 } = options;
  const context = await browser.newContext({
    serviceWorkers: "block",
    viewport: { width: 1280, height: 900 },
  });
  let readyMs: number | null = null;
  const errors: string[] = [];
  // What went wrong on the way, for a page that never became ready (a cold deploy, 16 Dec): failed or
  // refused requests, and what the page and the tool showed when it gave up.
  const failedRequests: string[] = [];
  let shownOnFailure: () => Promise<string> = async () => "";
  try {
    // YouTube's player sets its own volume and WebKit can't be muted as a whole, so the video is never
    // loaded there: a test run must not be able to make a sound.
    const unplayable = page.id === "video-loop" && browserName === "webkit";
    const youtube = page.id === "video-loop" && !unplayable;
    // Requests this check refuses itself (policy.ts) are left out of what went wrong: each browser names
    // the refusal differently ("net::ERR_BLOCKED_BY_CLIENT.Inspector", "Blocked by Web Inspector"), and
    // they used to fill the report's three places, hiding the request that did fail.
    const refused = new Set<string>();
    await context.route("**/*", (route) => {
      const request = route.request();
      if (
        allowRequest(
          { url: request.url(), method: request.method() },
          targets,
          {
            youtube,
          },
        )
      )
        return route.continue();
      refused.add(request.url());
      return route.abort("blockedbyclient");
    });
    // WebKit has no mute switch (tests/mute.ts); the others are muted by how they are launched.
    if (browserName === "webkit") {
      await context.addInitScript(MUTE_SCRIPT);
      await context.addInitScript(SILENCE_SCRIPT);
    }
    await context.addInitScript(LISTEN_SCRIPT);
    await context.addInitScript(MIC_SCRIPT);
    const tab = await context.newPage();
    tab.on("pageerror", (error) => errors.push(firstLine(error)));
    // The sandbox's own requests first: a tool frame that never starts is usually one of them.
    const sandboxOrigin = new URL(targets.sandbox).origin;
    const noteFailed = (url: string, what: string) => {
      const line = `${what} ${url.slice(0, 120)}`;
      if (url.startsWith(`${sandboxOrigin}/`)) failedRequests.unshift(line);
      else failedRequests.push(line);
    };
    tab.on("requestfailed", (request) => {
      if (refused.has(request.url())) return;
      noteFailed(request.url(), request.failure()?.errorText ?? "failed");
    });
    tab.on("response", (response) => {
      if (response.status() >= 400)
        noteFailed(response.url(), String(response.status()));
    });
    shownOnFailure = () => describeShown(tab, targets.sandbox);
    await options.prepare?.(tab);
    await tab.goto(new URL(page.path, targets.site).href, {
      waitUntil: "commit",
      timeout: readyTimeout,
    });
    // The app may start the tool again in a frame of its own (apps/web/head-start.js): follow it there.
    const deadline = Date.now() + readyTimeout;
    let frame: Frame;
    let ready: number | null;
    do {
      const left = Math.max(1, deadline - Date.now());
      frame = await toolFrame(tab, targets.sandbox, left).catch(
        async (error: unknown) => {
          throw new Error(`${firstLine(error)}${await shownOnFailure()}`);
        },
      );
      ready = await readyAt(
        frame,
        page.ready,
        Math.max(1, deadline - Date.now()),
      );
    } while (ready === null && frame.isDetached() && Date.now() < deadline);
    if (ready === null)
      throw new Error(
        `${page.ready.source} was never ready to press${await shownOnFailure()}`,
      );
    readyMs = Math.round(
      ready - (await tab.evaluate(() => performance.timeOrigin)),
    );
    const outcome: Outcome = unplayable
      ? {
          did: "opened the page; the video isn't loaded in WebKit, which can't be muted",
          unchecked: true,
        }
      : await drive(page.id, tab, frame);
    return {
      id: page.id,
      name: page.name,
      ok: true,
      readyMs,
      detail: outcome.did,
      ...(outcome.peak === undefined ? {} : { peak: outcome.peak }),
      ...(outcome.note ? { note: outcome.note } : {}),
      ...(outcome.unchecked ? { unchecked: true } : {}),
    };
  } catch (error) {
    return {
      id: page.id,
      name: page.name,
      ok: false,
      readyMs,
      detail:
        firstLine(error) +
        (errors.length ? ` (page error: ${errors[0]})` : "") +
        (failedRequests.length
          ? ` (requests: ${failedRequests.slice(0, 3).join("; ")})`
          : ""),
    };
  } finally {
    await context.close();
  }
}

/** A page that fails is tried once more, so one slow request doesn't raise a false alarm. */
export async function checkPageTwice(
  browser: Browser,
  page: DailyPage,
  options: CheckOptions,
): Promise<PageResult> {
  const first = await checkPage(browser, page, options);
  if (first.ok) return first;
  const second = await checkPage(browser, page, options);
  return second.ok ? { ...second, retried: true, note: first.detail } : second;
}

/**
 * What the page showed when it gave up: the app's own message, if any, and the tool frame's buttons.
 * Best effort and short; empty if the page can't be read.
 */
async function describeShown(tab: Page, sandbox: string): Promise<string> {
  try {
    // The app's own message when the tool was stopped ("This tool couldn't start"), else the page's text.
    const app = (
      await tab.evaluate(
        () =>
          document.querySelector<HTMLElement>("main [role=alert]")?.innerText ??
          document.querySelector("main")?.innerText ??
          "",
      )
    )
      .replace(/\s+/g, " ")
      .slice(0, 120);
    const frame = tab.frames().find((f) => isToolFrame(f, sandbox));
    const buttons = frame
      ? await frame.evaluate(() =>
          [...document.querySelectorAll("button")]
            .map((b) =>
              (b.getAttribute("aria-label") || b.textContent || "").trim(),
            )
            .filter(Boolean)
            .slice(0, 6)
            .join(", "),
        )
      : "no tool frame";
    return ` [page: "${app}"; tool buttons: ${buttons || "none"}]`;
  } catch {
    return "";
  }
}
