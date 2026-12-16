/**
 * One daily-five page, checked in one browser: a fresh signed-out context that can only read, opened cold,
 * timed until its first action is ready, then played and stopped.
 */
import type { Browser, Frame, Page } from "@playwright/test";
import { MUTE_SCRIPT } from "../../tests/mute";
import { readyAt, type DailyPage } from "../daily-five";
import { drive, firstLine, type Outcome } from "./drive";
import { LISTEN_SCRIPT, MIC_SCRIPT, SILENCE_SCRIPT } from "./init";
import { allowRequest, type Targets } from "./policy";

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
  const origin = new URL(sandbox).origin;
  const deadline = Date.now() + timeout;
  for (;;) {
    const frame = tab
      .frames()
      .find((f) => f !== tab.mainFrame() && f.url().startsWith(`${origin}/`));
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
    await context.route("**/*", (route) =>
      allowRequest(
        { url: route.request().url(), method: route.request().method() },
        targets,
        { youtube },
      )
        ? route.continue()
        : route.abort("blockedbyclient"),
    );
    // WebKit has no mute switch (tests/mute.ts); the others are muted by how they are launched.
    if (browserName === "webkit") {
      await context.addInitScript(MUTE_SCRIPT);
      await context.addInitScript(SILENCE_SCRIPT);
    }
    await context.addInitScript(LISTEN_SCRIPT);
    await context.addInitScript(MIC_SCRIPT);
    const tab = await context.newPage();
    tab.on("pageerror", (error) => errors.push(firstLine(error)));
    tab.on("requestfailed", (request) => {
      const reason = request.failure()?.errorText ?? "failed";
      if (reason !== "net::ERR_BLOCKED_BY_CLIENT")
        failedRequests.push(`${reason} ${request.url().slice(0, 120)}`);
    });
    tab.on("response", (response) => {
      if (response.status() >= 400)
        failedRequests.push(
          `${response.status()} ${response.url().slice(0, 120)}`,
        );
    });
    shownOnFailure = () => describeShown(tab, targets.sandbox);
    await options.prepare?.(tab);
    await tab.goto(new URL(page.path, targets.site).href, {
      waitUntil: "commit",
      timeout: readyTimeout,
    });
    const frame = await toolFrame(tab, targets.sandbox, readyTimeout);
    const ready = await readyAt(frame, page.ready, readyTimeout);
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
    const app = (
      await tab.evaluate(() => document.querySelector("main")?.innerText ?? "")
    )
      .replace(/\s+/g, " ")
      .slice(0, 120);
    const frame = tab
      .frames()
      .find((f) => f.url().startsWith(new URL(sandbox).origin));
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
