import { expect, type Locator, type Page } from "@playwright/test";

export function toolFile(
  id: string,
  html: string,
  extra: Record<string, unknown> = {},
) {
  const manifest = {
    id,
    version: 1,
    sdkVersion: "0",
    title: id,
    description: "",
    category: "Theory",
    ...extra,
  };
  return `<script type="application/lab-manifest">${JSON.stringify(manifest)}</script>\n${html}`;
}

export const status = (page: Page) => page.getByTestId("status");
export const consolePanel = (page: Page) => page.getByTestId("console");
export const toolFrame = (page: Page) =>
  page.frameLocator('iframe[data-testid="tool-iframe"]');

/**
 * Whether this dev server has Firebase (accounts and the shared community). A worktree without
 * apps/web/.env.local runs fully local: no sign-in, and the community lives on the device.
 */
export async function hasAccounts(page: Page) {
  return page.evaluate(async () => {
    const path = "/src/services/firebase.ts";
    const firebase = (await import(/* @vite-ignore */ path)) as {
      firebaseConfig(): unknown;
    };
    return firebase.firebaseConfig() !== null;
  });
}

/** Paste a tool file into a fresh workshop and run it (this also saves it as one of your tools). */
export async function runTool(
  page: Page,
  source: string,
  expectedStatus = "running",
) {
  await page.goto("/new?code");
  await openCode(page);
  await page.getByTestId("source").fill(source);
  await page.getByTestId("run").click();
  await expect(status(page)).toHaveText(expectedStatus);
}

/** The Workshop hides its code editor and console until asked; open them. */
export async function openCode(page: Page) {
  const toggle = page.getByTestId("show-code");
  if ((await toggle.getAttribute("aria-expanded")) !== "true")
    await toggle.click();
}

/**
 * A drill left within its first second counts as skipped, so wait until the current drill has
 * counted more than a second. The timer shows whole seconds left (rounded down), so two ticks
 * down from any reading is always more than a second in.
 */
export async function practiceOverASecond(page: Page) {
  const timer = page.getByTestId("drill-timer");
  const secondsLeft = async () => {
    const [minutes, seconds] = (await timer.textContent())!
      .split(":")
      .map(Number);
    return minutes! * 60 + seconds!;
  };
  const first = await secondsLeft();
  await expect
    .poll(secondsLeft, { timeout: 5_000 })
    .toBeLessThanOrEqual(first - 2);
}

/**
 * Moves a page's clock (Date.now() with window.__skewMs added) on by `minutes`, one at a time as they would pass:
 * free play counts nothing for a jump, which is a device that slept. The event has it look at the clock.
 */
export async function passMinutes(page: Page, minutes: number) {
  await page.evaluate((count) => {
    const skewed = window as unknown as { __skewMs: number };
    for (let i = 0; i < count; i += 1) {
      skewed.__skewMs += 60_000;
      document.dispatchEvent(new Event("visibilitychange"));
    }
  }, minutes);
}

/** The sidebar's beta pages and their Settings → Beta features names. */
const BETA_PAGES: Record<string, string> = {
  Calendar: "calendar",
  Lessons: "lessons",
  "YouTube library": "videos",
  "Live lessons": "live",
};

/**
 * Opens a page from the sidebar, opening More first when the link sits under it (Calendar, Lessons, …).
 * A beta page is turned on first (as a guest, in this browser's saved settings), since More lists only those.
 */
export async function openFromSidebar(page: Page, name: string) {
  const beta = BETA_PAGES[name];
  if (beta) {
    const turnedOn = await page.evaluate((feature) => {
      const settings = JSON.parse(
        localStorage.getItem("practice-lab:settings") ?? "{}",
      ) as { betaFeatures?: string[] };
      if (settings.betaFeatures?.includes(feature)) return false;
      localStorage.setItem(
        "practice-lab:settings",
        JSON.stringify({
          ...settings,
          betaFeatures: [...(settings.betaFeatures ?? []), feature],
        }),
      );
      return true;
    }, beta);
    if (turnedOn) {
      // The reload closes the phone menu; open it again if the test had it open.
      const menu = page.getByTestId("menu-button");
      const menuWasOpen = (await menu.getAttribute("aria-expanded")) === "true";
      await page.reload();
      if (menuWasOpen) await menu.click();
    }
  }
  const more = page.getByTestId("all-pages-button");
  if ((await more.getAttribute("aria-expanded")) !== "true") await more.click();
  await page.getByRole("link", { name, exact: true }).first().click();
}

/** Stub the YouTube provider while exercising the real sandbox player and its controls. */
export async function mockYouTubePlayer(page: Page) {
  const requests: string[] = [];
  await page.route("https://www.youtube.com/iframe_api", async (route) => {
    await route.fulfill({
      contentType: "application/javascript",
      body: `
      window.playerCalls = [];
      window.YT = { Player: class {
        constructor(iframe, { events }) {
          this.events = events;
          this.time = 0;
          this.rate = 1;
          window.mockPlayer = this;
          queueMicrotask(() => events.onReady({ target: this }));
        }
        cueVideoById(video) {
          this.time = video.startSeconds;
          window.playerCalls.push(["cue", video]);
          this.events.onStateChange({ target: this, data: 5 });
        }
        getCurrentTime() { return this.time; }
        getDuration() { return 180; }
        getAvailablePlaybackRates() { return [0.75, 1, 1.25]; }
        getPlaybackRate() { return this.rate; }
        setPlaybackRate(rate) {
          this.rate = rate;
          this.events.onPlaybackRateChange({ target: this, data: rate });
        }
        seekTo(seconds) { this.time = seconds; window.playerCalls.push(["seek", seconds]); }
        playVideo() { this.events.onStateChange({ target: this, data: 1 }); }
        pauseVideo() { this.events.onStateChange({ target: this, data: 2 }); }
      } };
      window.onYouTubeIframeAPIReady();
    `,
    });
  });
  await page.route("https://www.youtube-nocookie.com/**", async (route) => {
    requests.push(route.request().url());
    await route.fulfill({
      contentType: "text/html",
      body: "<p>Mock YouTube player</p>",
    });
  });
  return requests;
}

/**
 * A command in a tool page's ⋯ menu (tool/ToolPageLayout.tsx, U2): open ⋯, then press the command.
 * Commands not in the bar (Add to your tools, Publish, Export, Report, Block, Delete…) live there.
 */
export async function fromMenu(page: Page, testId: string) {
  await page.getByTestId("tool-menu").click();
  await page.getByTestId("tool-menu-list").getByTestId(testId).click();
}

/** The commands in a tool page's ⋯ menu, by test id, left closed again. */
export async function menuCommand(page: Page, testId: string) {
  await page.getByTestId("tool-menu").click();
  return page.getByTestId("tool-menu-list").getByTestId(testId);
}

/** Chord Play-Along: opens Type on the chord picker and types the chords (the picker is what's shown first). */
export async function typeChords(
  frame: ReturnType<typeof toolFrame>,
  text: string,
) {
  const type = frame.locator("#type");
  if ((await type.getAttribute("aria-pressed")) !== "true")
    await type.press("Enter");
  await frame.locator("#progression").fill(text);
}

/** Waits until the page has stood still for a quarter of a second: a scroll or a glide is over. */
export async function pageStill(page: Page) {
  await page.evaluate(async () => {
    for (let still = 0, at = scrollY; still < 15; ) {
      await new Promise(requestAnimationFrame);
      still = scrollY === at ? still + 1 : 0;
      at = scrollY;
    }
  });
}

/**
 * A press in a tool's or a score's frame after the page may have moved: in view first, the page still, then down as
 * long as a finger. Playwright's own click scrolls and presses at once, and for some milliseconds after a frame moved
 * Chrome can give the press to the page around it, so the tool never hears of it (docs/gotchas/testing.md).
 */
export async function press(target: Locator) {
  await target.scrollIntoViewIfNeeded();
  await pageStill(target.page());
  await target.click({ delay: 80 });
}
