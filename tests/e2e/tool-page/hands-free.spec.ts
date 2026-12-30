import {
  expect,
  firefox,
  test,
  webkit,
  type Frame,
  type Page,
} from "@playwright/test";
import type {} from "../../../packages/sdk/src/index"; // window.lab typing
import { FIREFOX_MUTE, MUTE_SCRIPT } from "../../mute";
import { toolFrame } from "../helpers";
import { APP_ORIGIN } from "../origins";

/**
 * Hands-free (pass 3 H2, packages/sdk/src/timing/remote.ts and ui/keys-overlay.ts): a headset's, remote's or the
 * lock screen's Play and Pause reach the daily-five tools through the browser's Media Session, and "?" lists
 * every key a tool offers. The browser's media keys can't be pressed from a test, so each frame records the
 * handlers the SDK registers and the test calls them, as the browser would. Nothing is heard (tests/mute.ts).
 */

/** In every frame, keep the Media Session action handlers where the test can call them. */
async function recordHandlers(page: Page) {
  await page.addInitScript(() => {
    if (typeof MediaSession === "undefined") return;
    const handlers: Record<string, (() => void) | null> = {};
    Object.assign(window, { mediaHandlers: handlers });
    // On the prototype: WebKit ignores a method set on navigator.mediaSession itself.
    const set = MediaSession.prototype.setActionHandler;
    MediaSession.prototype.setActionHandler = function (action, handler) {
      handlers[action] = handler as (() => void) | null;
      set.call(this, action, handler);
    };
  });
}

const sandboxOf = (page: Page): Frame =>
  page
    .frames()
    .find((f) => f !== page.mainFrame() && f.url().includes("/run"))!;

/** Press a media button, as the browser would call the tool frame's handler. */
const press = (frame: Frame, action: "play" | "pause" | "stop") =>
  frame.evaluate((name) => {
    const handlers = (
      window as unknown as { mediaHandlers: Record<string, () => void> }
    ).mediaHandlers;
    handlers[name]!();
  }, action);

const sessionState = (frame: Frame) =>
  frame.evaluate(() => ({
    title: (navigator.mediaSession.metadata as MediaMetadata | null)?.title,
    state: navigator.mediaSession.playbackState,
    playing: window.lab.remote.playing,
    silence: (
      document.querySelector(
        "audio[data-lab-remote]",
      ) as HTMLAudioElement | null
    )?.paused,
  }));

test.describe("headset and lock-screen Play and Stop (Media Session)", () => {
  test.beforeEach(async ({ page }) => recordHandlers(page));

  test("the metronome starts and stops from the media buttons", async ({
    page,
  }) => {
    await page.goto("/practice/online-metronome");
    const view = toolFrame(page);
    await expect(view.getByRole("button", { name: "Play" })).toBeVisible();
    const frame = sandboxOf(page);
    expect(await frame.evaluate(() => window.lab.remote.active)).toBe(true);
    expect((await sessionState(frame)).title).toBe("Standard Metronome");

    await press(frame, "play");
    await expect
      .poll(() => frame.evaluate(() => window.lab.clock.running))
      .toBe(true);
    await expect(view.getByRole("button", { name: "Stop" })).toBeVisible();
    await expect
      .poll(() => sessionState(frame))
      .toMatchObject({ state: "playing", playing: true, silence: false });

    await press(frame, "pause");
    await expect
      .poll(() => frame.evaluate(() => window.lab.clock.running))
      .toBe(false);
    await expect(view.getByRole("button", { name: "Play" })).toBeVisible();
    await expect
      .poll(() => sessionState(frame))
      .toMatchObject({ state: "paused", playing: false, silence: true });

    // Stop when already stopped starts nothing.
    await press(frame, "stop");
    await page.waitForTimeout(300);
    expect(await frame.evaluate(() => window.lab.clock.running)).toBe(false);
  });

  test("Chord Play-Along plays and stops from the media buttons", async ({
    page,
  }) => {
    await page.goto("/practice/chord-progression-play-along");
    const view = toolFrame(page);
    await expect(view.getByRole("button", { name: "Play" })).toBeVisible();
    const frame = sandboxOf(page);
    await press(frame, "play");
    await expect
      .poll(() => frame.evaluate(() => window.lab.clock.running))
      .toBe(true);
    await expect
      .poll(() => sessionState(frame))
      .toMatchObject({ state: "playing" });
    await press(frame, "pause");
    await expect
      .poll(() => frame.evaluate(() => window.lab.clock.running))
      .toBe(false);
    await expect(view.getByRole("button", { name: "Play" })).toBeVisible();
  });

  test("the drone starts and stops from the media buttons", async ({
    page,
  }) => {
    await page.goto(
      "/practice/chromatic-tuner?settings=eyJ0b29sIjoiZHJvbmUifQ",
    );
    const view = toolFrame(page);
    await expect(
      view.getByRole("button", { name: "Start drone" }),
    ).toBeVisible();
    const frame = sandboxOf(page);
    await press(frame, "play");
    await expect(
      view.getByRole("button", { name: "Stop drone" }),
    ).toBeVisible();
    await expect
      .poll(() => sessionState(frame))
      .toMatchObject({ state: "playing", playing: true });
    await press(frame, "pause");
    await expect(
      view.getByRole("button", { name: "Start drone" }),
    ).toBeVisible();
    await expect
      .poll(() => sessionState(frame), { timeout: 6_000 })
      .toMatchObject({ state: "paused", playing: false });
  });

  test("Looper media controls keep the click with the loop and list the pedal keys", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 2000 });
    await page.goto("/templates/looper/edit");
    const view = toolFrame(page);
    await expect(view.locator("#hint")).not.toBeEmpty();
    await view
      .locator('input[name="length"][value="1"]')
      .check({ force: true });
    await view.locator("#bpm").fill("240");
    await view.locator("#bpm").press("Tab");
    await view.locator("#pedal").press("Enter");
    await expect(view.locator("#status")).toHaveText("Stopped", {
      timeout: 10000,
    });
    const frame = sandboxOf(page);
    const transport = () =>
      frame.evaluate(() => ({
        loop: window.lab.looper.state.status,
        click: window.lab.clock.running,
      }));
    await press(frame, "play");
    await expect.poll(transport).toEqual({ loop: "playing", click: true });
    await press(frame, "pause");
    await expect.poll(transport).toEqual({ loop: "stopped", click: false });
    await press(frame, "play");
    await expect.poll(transport).toEqual({ loop: "playing", click: true });
    await press(frame, "stop");
    await expect.poll(transport).toEqual({ loop: "stopped", click: false });
    const lines = await frame.evaluate(() => window.lab.keys.list());
    expect(lines.find((l) => l.keys.includes("Space"))?.label).toMatch(
      /pedal/i,
    );
    expect(lines.flatMap((l) => l.keys)).toEqual(
      expect.arrayContaining(["Enter", "Z", "Shift+Z", "T", "C", "1", "8"]),
    );
  });

  test("a tool's own Play and Pause replace the built-in ones", async ({
    page,
  }) => {
    await page.goto("/practice/online-metronome");
    await expect(
      toolFrame(page).getByRole("button", { name: "Play" }),
    ).toBeVisible();
    const frame = sandboxOf(page);
    await frame.evaluate(() => {
      const calls: string[] = [];
      Object.assign(window, { remoteCalls: calls });
      window.lab.remote.handle({
        play: () => calls.push("play"),
        pause: () => calls.push("pause"),
      });
    });
    await press(frame, "play");
    await press(frame, "pause");
    expect(await frame.evaluate("window.remoteCalls")).toEqual([
      "play",
      "pause",
    ]);
    expect(await frame.evaluate(() => window.lab.clock.running)).toBe(false);
  });
});

test.describe('"?" lists the keys', () => {
  test("on the metronome: Start/Stop, then Escape closes it", async ({
    page,
  }) => {
    await page.goto("/practice/online-metronome");
    const view = toolFrame(page);
    const play = view.getByRole("button", { name: "Play" });
    await expect(play).toBeVisible();
    // Pressed in the tool.
    await view.locator("body").click({ position: { x: 2, y: 2 } });
    await page.keyboard.press("?");
    const list = view.getByRole("dialog", { name: "Keyboard keys" });
    await expect(list).toBeVisible();
    await expect(
      list.getByRole("row", { name: /Start or stop/ }),
    ).toContainText("K");
    await expect(
      list.getByRole("row", { name: /Start or stop/ }),
    ).toContainText("Space");
    await expect(list.getByRole("row", { name: /this list/ })).toBeVisible();
    // Keys pressed in the list don't reach the tool: Space doesn't start it.
    await page.keyboard.press(" ");
    expect(await sandboxOf(page).evaluate(() => window.lab.clock.running)).toBe(
      false,
    );
    await page.keyboard.press("Escape");
    await expect(list).toBeHidden();
    // "?" again opens it, and "?" closes it.
    await page.keyboard.press("?");
    await expect(list).toBeVisible();
    await page.keyboard.press("?");
    await expect(list).toBeHidden();
    // Opened again before the Escape's close event arrives (a busy Mac, or a quick hand), it stays open.
    await page.keyboard.press("?");
    await expect(list).toBeVisible();
    const open = await sandboxOf(page).evaluate(async () => {
      document.querySelector<HTMLDialogElement>(".lab-keys-dialog")!.close();
      window.lab.keys.show();
      await new Promise((resolve) => setTimeout(resolve, 100));
      return document.querySelector<HTMLDialogElement>(".lab-keys-dialog")
        ?.open;
    });
    expect(open).toBe(true);
  });

  test("pressed on the app's page around the tool, it opens the tool's list", async ({
    page,
  }) => {
    await page.goto("/practice/online-metronome");
    const view = toolFrame(page);
    await expect(view.getByRole("button", { name: "Play" })).toBeVisible();
    await page.evaluate(() => (document.activeElement as HTMLElement)?.blur());
    await page.keyboard.press("?");
    await expect(
      view.getByRole("dialog", { name: "Keyboard keys" }),
    ).toBeVisible();
  });

  test("a tool's own keys are listed, and replace the built-in line for that key", async ({
    page,
  }) => {
    await page.goto("/practice/online-metronome");
    const view = toolFrame(page);
    await expect(view.getByRole("button", { name: "Play" })).toBeVisible();
    const frame = sandboxOf(page);
    await frame.evaluate(() => {
      window.lab.keys.add("t", "Tap the tempo");
      window.lab.keys.add(" ", "Count a clean rep");
    });
    const lines = await frame.evaluate(() => window.lab.keys.list());
    expect(lines).toContainEqual({ keys: ["T"], label: "Tap the tempo" });
    expect(lines).toContainEqual({
      keys: ["Space"],
      label: "Count a clean rep",
    });
    // Space is the tool's now; K still starts and stops.
    expect(
      lines.find((line) => line.label.startsWith("Start or stop"))?.keys,
    ).toEqual(["K"]);
    await frame.evaluate(() => window.lab.keys.show());
    const list = view.getByRole("dialog", { name: "Keyboard keys" });
    await expect(
      list.getByRole("row", { name: /Tap the tempo/ }),
    ).toBeVisible();
    await list.getByRole("button", { name: "Close" }).click();
    await expect(list).toBeHidden();
  });

  test("Loop a Passage lists its Clean rep key from aria-keyshortcuts", async ({
    page,
  }) => {
    await page.goto("/practice/loop-tiktok-instagram-video");
    const view = toolFrame(page);
    await expect(
      view.getByRole("button", { name: "Search YouTube" }),
    ).toBeVisible();
    const frame = sandboxOf(page);
    // Clean rep shows once a video is loaded; shown here directly so the list can be read.
    await frame.evaluate(() => {
      const clean = document.getElementById("clean")!;
      for (let el: HTMLElement | null = clean; el; el = el.parentElement)
        el.hidden = false;
    });
    const lines = await frame.evaluate(() => window.lab.keys.list());
    const clean = lines.find((line) => /Clean rep/.test(line.label));
    expect(clean?.keys).toEqual(["Space"]);
    expect(lines.at(-1)).toEqual({
      keys: ["?"],
      label: "Show or hide this list",
    });
  });
});

/** Safari's and Firefox's engines, launched here muted (tests/mute.ts), as the golden-path check does. */
for (const engine of ["webkit", "firefox"] as const) {
  test(`in ${engine}: the media buttons start and stop the metronome, and "?" lists the keys`, async () => {
    test.setTimeout(60_000);
    const browser =
      engine === "webkit"
        ? await webkit.launch()
        : await firefox.launch({ firefoxUserPrefs: FIREFOX_MUTE });
    try {
      const context = await browser.newContext({ baseURL: APP_ORIGIN });
      const page = await context.newPage();
      if (engine === "webkit") await page.addInitScript(MUTE_SCRIPT);
      await recordHandlers(page);
      await page.goto("/practice/online-metronome");
      const view = toolFrame(page);
      await expect(view.getByRole("button", { name: "Play" })).toBeVisible({
        timeout: 20_000,
      });
      const frame = sandboxOf(page);
      expect(await frame.evaluate(() => window.lab.remote.active)).toBe(true);
      // A first press of the musician's own, which a browser wants before any sound.
      await view.getByRole("button", { name: "Play" }).click();
      await expect(view.getByRole("button", { name: "Stop" })).toBeVisible();
      await press(frame, "pause");
      await expect(view.getByRole("button", { name: "Play" })).toBeVisible();
      await press(frame, "play");
      await expect(view.getByRole("button", { name: "Stop" })).toBeVisible();
      await expect
        .poll(() => sessionState(frame))
        .toMatchObject({ state: "playing", playing: true });
      await press(frame, "pause");
      await expect(view.getByRole("button", { name: "Play" })).toBeVisible();

      await view.locator("body").click({ position: { x: 2, y: 2 } });
      await page.keyboard.press("?");
      const list = view.getByRole("dialog", { name: "Keyboard keys" });
      await expect(list).toBeVisible();
      await expect(
        list.getByRole("row", { name: /Start or stop/ }),
      ).toContainText("Space");
      await page.keyboard.press("Escape");
      await expect(list).toBeHidden();
    } finally {
      await browser.close();
    }
  });
}

// Until 30 December 2026 the link did nothing in Firefox: the focus stayed on it. Here because this file opens Firefox.
test("in firefox: Skip to the tool, by keyboard, puts the keyboard in the tool", async () => {
  test.setTimeout(60_000);
  const browser = await firefox.launch({ firefoxUserPrefs: FIREFOX_MUTE });
  try {
    const context = await browser.newContext({ baseURL: APP_ORIGIN });
    const page = await context.newPage();
    await page.goto("/practice/online-metronome");
    const view = toolFrame(page);
    await expect(view.getByRole("button", { name: "Play" })).toBeVisible({
      timeout: 20_000,
    });
    const link = page.getByTestId("skip-link");
    // The page may still be drawing: Tab from its top until the link has the focus.
    await expect(async () => {
      await page.evaluate(() =>
        (document.activeElement as HTMLElement | null)?.blur(),
      );
      await page.keyboard.press("Tab");
      await expect(link).toBeFocused({ timeout: 500 });
    }).toPass({ timeout: 10_000 });
    await expect(link).toHaveText("Skip to the tool");
    await page.keyboard.press("Enter");
    await expect(page.getByTestId("tool-iframe")).toBeFocused();
    // The next key goes to the tool.
    await page.keyboard.press("?");
    await expect(
      view.getByRole("dialog", { name: "Keyboard keys" }),
    ).toBeVisible();
  } finally {
    await browser.close();
  }
});
