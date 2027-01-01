import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test, type Page, type Route } from "@playwright/test";
import { MUTE_SCRIPT } from "../mute";
import {
  FAKE_CAPACITOR_SCRIPT,
  IPHONE_BODY_TEXT,
  textSizeScript,
  type NativeCall,
} from "./fake-capacitor";

/**
 * The iPhone app's own build (playwright.app.config.ts): the layout only the app has, the parts it leaves
 * out, and the native features that are web code (the version check, the version line). Fails when the
 * tab bar is removed, when a page slides under it, or when a way into the AI builder appears.
 */
const VERSIONS_URL = "https://practicelabmusic.com/app-versions.json";
const STORE = "https://apps.apple.com/app/practice-lab-music/id123456789";

type Versions = { status: number; body: string } | "fail";

/**
 * Answers the version file as `versions` says, and keeps every other site off the network. The sign-in
 * choice that opens by itself at the first launch is skipped unless `firstLaunch`. `timeout`: how long
 * the app may take to draw (the expect default unless given). `commit`: don't wait for the page's load
 * event, which waits for the page code main.tsx preloads. `versionsHeld`: the version file is answered
 * only once it settles. `textSize`: the phone's text size, as iOS's body size in px (17 is the default;
 * APP_TEXT_SIZE runs the whole file at another).
 */
async function open(
  page: Page,
  path: string,
  versions: Versions = "fail",
  {
    firstLaunch = false,
    timeout,
    commit = false,
    versionsHeld,
    textSize = Number(process.env.APP_TEXT_SIZE ?? IPHONE_BODY_TEXT),
  }: {
    firstLaunch?: boolean;
    timeout?: number;
    commit?: boolean;
    versionsHeld?: Promise<void>;
    textSize?: number;
  } = {},
) {
  await page.addInitScript(MUTE_SCRIPT);
  await page.addInitScript(FAKE_CAPACITOR_SCRIPT);
  await page.addInitScript(textSizeScript(textSize));
  if (!firstLaunch)
    await page.addInitScript(() =>
      localStorage.setItem("practice-lab:sign-in-offered", "e2e"),
    );
  let asked = 0;
  await page.context().route(
    (url) => url.hostname !== "localhost" && url.hostname !== "127.0.0.1",
    async (route: Route) => {
      if (route.request().url() === VERSIONS_URL) {
        asked += 1;
        await versionsHeld;
        if (versions === "fail") return route.abort("internetdisconnected");
        return route.fulfill({
          status: versions.status,
          contentType: "application/json",
          headers: { "access-control-allow-origin": "*" },
          body: versions.body,
        });
      }
      return route.abort("blockedbyclient");
    },
  );
  await page.goto(path, commit ? { waitUntil: "commit" } : {});
  // Wider than 960px (an iPad held sideways) the app has the sidebar, not the tab bar.
  const wide = (page.viewportSize()?.width ?? 0) > 960;
  await expect(
    page
      .getByTestId(wide ? "app-header" : "tab-bar")
      .or(page.getByTestId("app-update-required"))
      .first(),
  ).toBeVisible({ timeout });
  return { asked: () => asked };
}

const file = (ios: object) => ({
  status: 200,
  body: JSON.stringify({ ios, android: { minimum: "1.0", latest: "1.0" } }),
});

/** The share of a box's pixels on screen that are near white (each channel 240 or more), read from a screenshot. */
async function whiteShare(
  page: Page,
  box: { x: number; y: number; width: number; height: number },
) {
  const png = (await page.screenshot({ clip: box })).toString("base64");
  return page.evaluate(async (data) => {
    const image = new Image();
    image.src = `data:image/png;base64,${data}`;
    await image.decode();
    const canvas = document.createElement("canvas");
    canvas.width = image.width;
    canvas.height = image.height;
    const context = canvas.getContext("2d")!;
    context.drawImage(image, 0, 0);
    const pixels = context.getImageData(0, 0, image.width, image.height).data;
    let white = 0;
    for (let i = 0; i < pixels.length; i += 4)
      if (pixels[i]! >= 240 && pixels[i + 1]! >= 240 && pixels[i + 2]! >= 240)
        white += 1;
    return white / (pixels.length / 4);
  }, png);
}

const nativeCalls = (page: Page) =>
  page.evaluate(
    () => (window as unknown as { __nativeCalls: NativeCall[] }).__nativeCalls,
  );

test.describe("the app's own build", () => {
  test("the tab bar is the navigation and lights the right tab", async ({
    page,
  }) => {
    await open(page, "/");
    await expect(page.locator("html")).toHaveClass(/native-app/);
    await expect(page.locator("html")).toHaveClass(/native-ios/);
    // No menu button on a phone: the tabs are the whole navigation.
    await expect(
      page.locator("[aria-controls='main-menu']").filter({ visible: true }),
    ).toHaveCount(0);
    await expect(page.getByTestId("tab-library")).toHaveAttribute(
      "aria-current",
      "page",
    );
    await page.getByTestId("tab-templates").tap();
    await expect(page).toHaveURL(/\/templates$/);
    await expect(page.getByTestId("tab-templates")).toHaveAttribute(
      "aria-current",
      "page",
    );
    await expect(page.getByTestId("tab-library")).not.toHaveAttribute(
      "aria-current",
      /.+/,
    );
    await page.getByTestId("tab-settings").tap();
    await expect(page).toHaveURL(/\/settings$/);
    await expect(page.getByTestId("tab-settings")).toHaveAttribute(
      "aria-current",
      "page",
    );
    // A page under a tab keeps that tab lit.
    await page.getByRole("link", { name: "Privacy policy" }).tap();
    await expect(page).toHaveURL(/\/privacy$/);
    await expect(page.getByTestId("tab-settings")).toHaveAttribute(
      "aria-current",
      "true",
    );
  });

  test("the lit tab goes back to its first page, then to the top", async ({
    page,
  }) => {
    await open(page, "/settings");
    await page.getByRole("link", { name: "Privacy policy" }).tap();
    await expect(page).toHaveURL(/\/privacy$/);
    // Another tab opens at its first page, and so does this one on the way back: one history, no per-tab pages.
    await page.getByTestId("tab-library").tap();
    await expect(page).toHaveURL(/\/$/);
    await page.getByTestId("tab-settings").tap();
    await expect(page).toHaveURL(/\/settings$/);
    await page.getByRole("link", { name: "Privacy policy" }).tap();
    await expect(page).toHaveURL(/\/privacy$/);
    // On a page under it, the lit tab goes to the tab's first page, as an ordinary step the back swipe undoes.
    await page.getByTestId("tab-settings").tap();
    await expect(page).toHaveURL(/\/settings$/);
    await expect(page.getByTestId("tab-settings")).toHaveAttribute(
      "aria-current",
      "page",
    );
    await page.goBack();
    await expect(page).toHaveURL(/\/privacy$/);
    await page.goForward();
    await expect(page).toHaveURL(/\/settings$/);

    // On its first page, the lit tab scrolls to the top, smoothly, and goes nowhere.
    const scrollDown = () =>
      page.evaluate(() => {
        window.scrollTo(0, document.documentElement.scrollHeight);
        return { y: window.scrollY, entries: history.length };
      });
    const before = await scrollDown();
    expect(before.y, "Settings is long enough to scroll").toBeGreaterThan(100);
    await page.getByTestId("tab-settings").tap();
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
    await expect(page).toHaveURL(/\/settings$/);
    expect(await page.evaluate(() => history.length)).toBe(before.entries);

    // With reduced motion it jumps there at once.
    await page.emulateMedia({ reducedMotion: "reduce" });
    expect((await scrollDown()).y).toBeGreaterThan(100);
    await page.getByTestId("tab-settings").tap();
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
  });

  test("a slow sandbox shows the tool's title in the dark theme, never a white box", async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme: "dark" });
    // A slow network: the sandbox's page arrives (empty, with no colour scheme of its own) but its code, on
    // 127.0.0.1 (the app is on localhost), is held back until the checks below are done (6 seconds at most).
    let release = () => {};
    const held = new Promise<void>((resolve) => (release = resolve));
    await page.route(
      (url) =>
        url.hostname === "127.0.0.1" && url.pathname.startsWith("/assets/"),
      async (route) => {
        await Promise.race([held, page.waitForTimeout(6_000)]);
        await route.continue();
      },
    );
    await open(page, "/templates/standard-metronome");
    const iframe = page.getByTestId("tool-iframe");
    const placeholder = page.getByTestId("tool-placeholder");
    await expect(placeholder).toBeVisible();
    const title = (await iframe.getAttribute("title"))!;
    await expect(placeholder).toHaveAttribute("data-title", title);
    // The name is drawn by CSS, from data-title.
    expect(
      await placeholder.evaluate(
        (element) => getComputedStyle(element, "::before").content,
      ),
    ).toBe(JSON.stringify(title));
    const box = (await iframe.boundingBox())!;
    expect(await placeholder.boundingBox()).toEqual(box);
    expect(await whiteShare(page, box)).toBe(0);
    release();
    await expect(placeholder).toHaveCount(0, { timeout: 15_000 });
    const after = (await iframe.boundingBox())!;
    expect([after.x, after.y, after.width]).toEqual([box.x, box.y, box.width]);
  });

  test("a page whose code is slow to arrive shows a placeholder, not an empty screen", async ({
    page,
  }) => {
    // Moving between pages keeps the old page until the new one's code is here (React Router's
    // transitions), so this shows only when the app opens on a page and its code takes longer than
    // main.tsx's 4 seconds: the app then draws, and the page waits in its placeholder. The page's code
    // is held until the placeholder has been seen, however long a loaded machine takes to get there,
    // and the test gets room for that. It failed once under load with a 12-second hold: the page's load
    // event waits for that code, so opening it waited out the hold and raced the placeholder away.
    test.setTimeout(90_000);
    let release = () => {};
    const held = new Promise<void>((resolve) => (release = resolve));
    await page.route(
      (url) =>
        url.hostname === "localhost" &&
        /^\/assets\/CommunityPage-[^.]+\.js$/.test(url.pathname),
      async (route) => {
        await held;
        await route.continue();
      },
    );
    await open(page, "/community", "fail", { timeout: 30_000, commit: true });
    const placeholder = page.getByTestId("page-placeholder");
    await expect(placeholder).toBeVisible({ timeout: 30_000 });
    await expect(placeholder).toContainText("Loading page…");
    release();
    await expect(placeholder).toHaveCount(0);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  });

  test("leaving while page code is still downloading goes to the new page, never a reload of the old one", async ({
    page,
  }) => {
    // WebKit gives up the page's downloads as soon as a full page load starts, which used to look like a
    // deploy: the reload beat the new page (app/chunk-recovery.ts). The page's code never arrives here, and
    // the new page is slow enough for a reload to win.
    let asked = () => {};
    const downloading = new Promise<void>((resolve) => (asked = resolve));
    await page.route(
      (url) =>
        url.hostname === "localhost" &&
        /^\/assets\/SettingsPage-[^.]+\.js$/.test(url.pathname),
      () => asked(),
    );
    await page.route("**/practice/online-metronome", async (route) => {
      await new Promise((resolve) => setTimeout(resolve, 1_000));
      await route.continue();
    });
    await open(page, "/");
    await page.getByTestId("tab-settings").tap();
    await downloading;
    await page.goto("/practice/online-metronome");
    await expect(page).toHaveURL(/\/practice\/online-metronome$/);
    expect(
      await page.evaluate(() =>
        sessionStorage.getItem("practice-lab:reloaded-for-chunk"),
      ),
    ).toBeNull();
  });

  test("a call stops the playing tool and says why; headphones going away don't", async ({
    page,
  }) => {
    await open(page, "/templates/standard-metronome");
    const view = page.frameLocator('iframe[data-testid="tool-iframe"]');
    const play = view.getByRole("button", { name: "Play" });
    const stop = view.getByRole("button", { name: "Stop" });
    const note = page.getByTestId("tool-interrupted");
    /** The native side's AudioSession event (fake-capacitor.ts); answers how many listeners heard it. */
    const native = (eventName: string, data: object) =>
      page.evaluate(
        ([name, payload]) =>
          (
            window as unknown as {
              __nativeEvent: (p: string, e: string, d: unknown) => number;
            }
          ).__nativeEvent("AudioSession", name as string, payload),
        [eventName, data] as const,
      );
    await expect(play).toBeVisible({ timeout: 20_000 });
    await play.press("Enter");
    await expect(stop).toBeVisible();

    // Headphones out: the sound plays on (decision 2), with no note.
    expect(
      await native("routeChange", {
        reason: "oldDeviceUnavailable",
        outputs: "Speaker",
      }),
    ).toBe(1);
    // The late notice of a trip to the background isn't a call either.
    expect(await native("interruption", { type: "began", reason: 1 })).toBe(1);
    // Nor iOS answering the app's own session change (the phone's microphone with AirPods in, 1.0.2
    // (42)), or a route that went away.
    await native("interruption", { type: "began", sinceChangeMs: 400 });
    await native("interruption", { type: "began", reason: 4 });
    await page.waitForTimeout(500);
    await expect(stop).toBeVisible();
    await expect(note).toHaveCount(0);

    // A call: the tool stops, through its own Stop, and the app says why.
    await native("interruption", { type: "began", wasSuspended: false });
    await expect(note).toContainText("a call, Siri or an alarm");
    await expect(play).toBeVisible();
    // The call ends: nothing starts by itself.
    await native("interruption", { type: "ended" });
    await page.waitForTimeout(1_000);
    await expect(play).toBeVisible();
    await expect
      .poll(() =>
        page
          .frames()
          .find((frame) => frame.url().includes("/run.html"))!
          .evaluate(
            () =>
              (window as unknown as { lab: { clock: { running: boolean } } })
                .lab.clock.running,
          ),
      )
      .toBe(false);
    // Play works the first time, and the note goes.
    await play.press("Enter");
    await expect(stop).toBeVisible();
    await expect(note).toHaveCount(0);

    // Closed by hand, and not shown for a tool that had stopped already.
    await native("interruption", { type: "began" });
    await expect(note).toBeVisible();
    await note.getByRole("button", { name: "Close" }).tap();
    await expect(note).toHaveCount(0);
    await page.waitForTimeout(2_000);
    await native("interruption", { type: "began" });
    await page.waitForTimeout(500);
    await expect(note).toHaveCount(0);
  });

  // Phone app plan M12. The lock screen can't be reached here: leaving the screen is the page's
  // visibilitychange, and the lock screen's Pause is WebKit suspending the tool's audio context.
  test("a tool plays on in the background, and the lock screen's Pause stops it", async ({
    page,
  }) => {
    // Every context that plays, so the test can suspend them as WebKit does (all frames).
    await page.addInitScript(() => {
      const contexts = new Set<BaseAudioContext>();
      (window as unknown as { __contexts: typeof contexts }).__contexts =
        contexts;
      const connect = AudioNode.prototype.connect as (
        ...args: unknown[]
      ) => unknown;
      AudioNode.prototype.connect = function (
        this: AudioNode,
        ...args: unknown[]
      ) {
        if (args[0] instanceof AudioDestinationNode)
          contexts.add(args[0].context);
        return connect.apply(this, args);
      } as typeof AudioNode.prototype.connect;
    });
    await open(page, "/templates/standard-metronome");
    const iframe = page.locator('iframe[data-testid="tool-iframe"]');
    const view = page.frameLocator('iframe[data-testid="tool-iframe"]');
    const play = view.getByRole("button", { name: "Play" });
    const stop = view.getByRole("button", { name: "Stop" });
    const note = page.getByTestId("tool-interrupted");
    await expect(play).toBeVisible({ timeout: 20_000 });
    // The frame may set its audio session (WebKit reads it only where the microphone policy allows).
    expect(await iframe.getAttribute("allow")).toContain("microphone");
    const frame = () =>
      page.frames().find((one) => one.url().includes("/run.html"))!;
    // The lock screen names the tool.
    expect(
      await frame().evaluate(() => navigator.mediaSession?.metadata?.title),
    ).toBe("Standard Metronome");
    /** The app leaves the screen (hidden) or comes back, in the app page and the tool's frame. */
    const screen = async (state: "hidden" | "visible") => {
      const script = (value: string) => {
        Object.defineProperty(document, "visibilityState", {
          configurable: true,
          get: () => value,
        });
        Object.defineProperty(document, "hidden", {
          configurable: true,
          get: () => value === "hidden",
        });
        document.dispatchEvent(new Event("visibilitychange"));
      };
      await page.evaluate(script, state);
      await frame().evaluate(script, state);
    };
    /** WebKit suspends the tool's sound, as the lock screen's Pause or headphones going away do. */
    const suspend = () =>
      frame().evaluate(async () => {
        const contexts = (
          window as unknown as { __contexts: Set<AudioContext> }
        ).__contexts;
        for (const context of contexts)
          if (context.state === "running") await context.suspend();
        return contexts.size;
      });
    const running = () =>
      frame().evaluate(
        () =>
          (window as unknown as { lab: { clock: { running: boolean } } }).lab
            .clock.running,
      );

    await play.press("Enter");
    await expect(stop).toBeVisible();
    // Screen on: a suspend is resumed, as before.
    expect(await suspend()).toBeGreaterThan(0);
    await page.waitForTimeout(1_000);
    await expect(stop).toBeVisible();
    expect(await running()).toBe(true);

    // Locked: it plays on, with no note.
    await screen("hidden");
    await page.waitForTimeout(1_000);
    expect(await running()).toBe(true);
    await expect(note).toHaveCount(0);
    // Headphones go away while locked: iOS pauses the sound, and it plays on from the speaker.
    await page.evaluate(() =>
      (
        window as unknown as {
          __nativeEvent: (p: string, e: string, d: unknown) => number;
        }
      ).__nativeEvent("AudioSession", "routeChange", {
        reason: "oldDeviceUnavailable",
        outputs: "Speaker",
      }),
    );
    await suspend();
    await page.waitForTimeout(1_500);
    expect(await running()).toBe(true);
    // The lock screen's Pause: the tool stops, through its own Stop.
    await page.waitForTimeout(1_500);
    await suspend();
    await expect.poll(running).toBe(false);
    await expect(play).toBeVisible();
    await expect(note).toHaveCount(0);

    // Back: nothing plays by itself, and Play works the first time, once.
    await screen("visible");
    await page.waitForTimeout(1_000);
    expect(await running()).toBe(false);
    await play.press("Enter");
    await expect(stop).toBeVisible();
    expect(await running()).toBe(true);
    await stop.press("Enter");
    await expect(play).toBeVisible();
  });

  test("page content ends above the tab bar", async ({ page }) => {
    for (const path of ["/settings", "/templates", "/"]) {
      await open(page, path);
      await page.waitForLoadState("networkidle");
      const gap = await page.evaluate(() => {
        window.scrollTo(0, document.documentElement.scrollHeight);
        const bar = document
          .querySelector("[data-testid='tab-bar']")!
          .getBoundingClientRect();
        // The last thing on the page with a size: the bottom of what someone can read or tap.
        const main = document.querySelector("main")!;
        const items = [...main.querySelectorAll("*")].filter((element) => {
          const box = element.getBoundingClientRect();
          return box.width > 0 && box.height > 0;
        });
        const bottom = Math.max(
          ...items.map((element) => element.getBoundingClientRect().bottom),
        );
        return { bottom, barTop: bar.top, barBottom: bar.bottom };
      });
      expect(gap.barBottom, path).toBeGreaterThan(gap.barTop);
      expect(
        gap.bottom,
        `${path}: content under the tab bar`,
      ).toBeLessThanOrEqual(gap.barTop + 0.5);
    }
  });

  // U2 (one tool page): the bar's ⋯ and the row under the tool both open "About this tool", whose sheet
  // has the words the website shows under the tool and the same commands as ⋯.
  test("About this tool opens as a sheet, from the row and from ⋯", async ({
    page,
  }) => {
    await open(page, "/practice/online-metronome");
    await expect(page.getByTestId("practice-title")).toHaveText(
      "Standard Metronome",
    );
    await page.getByTestId("tool-about").click();
    const sheet = page.getByTestId("tool-about-sheet");
    await expect(sheet).toBeVisible();
    await expect(sheet.getByTestId("how-to")).toBeVisible();
    await expect(sheet.getByTestId("export-tool")).toBeVisible();
    await sheet.getByTestId("tool-about-close").click();
    await expect(sheet).toBeHidden();
    await page.getByTestId("tool-menu").click();
    await page.getByTestId("menu-about").click();
    await expect(sheet).toBeVisible();
  });

  test("no way into the AI builder", async ({ page }) => {
    for (const path of [
      "/",
      "/templates",
      "/settings",
      "/practice/online-metronome",
    ]) {
      await open(page, path);
      await page.waitForLoadState("networkidle");
      await expect(
        page.locator("a[href='/new'], a[href$='/edit'], a[href^='/workshop']"),
        path,
      ).toHaveCount(0);
      await expect(
        page.getByText(/build with ai|build a tool|ask the ai|edit with ai/i),
        path,
      ).toHaveCount(0);
    }
    // Typed in by hand (an old link): the app says it's on the website.
    await open(page, "/new?code");
    await expect(
      page.getByRole("heading", { name: "On the website" }),
    ).toBeVisible();
    await expect(page.locator("textarea")).toHaveCount(0);
  });

  // M-1 of professionalization pass 3 (App Review 3.1.1): the app sells and promotes no credits.
  test("no offer of credits: the promotion and the reward forms aren't in the app", async ({
    page,
  }) => {
    // The reward form's link (from a promotion, or an announcement pointing at it) opens the plain form.
    await open(page, "/feedback?reward");
    await expect(
      page.getByRole("heading", { name: "Send feedback" }),
    ).toBeVisible();
    await expect(page.getByText(/credits/i)).toHaveCount(0);
    // The promotion banner and both reward forms are left out of the app's build altogether.
    const assets = join(
      import.meta.dirname,
      "../../apps/web/dist-e2e-app/assets",
    );
    const code = readdirSync(assets)
      .filter((name) => name.endsWith(".js"))
      .map((name) => readFileSync(join(assets, name), "utf8"))
      .join("\n");
    expect(code).toContain("Send feedback");
    for (const text of [
      '"promotion-link"',
      "Share your feedback",
      "for paid AI",
      "add your $5 of credits",
    ])
      expect(code, text).not.toContain(text);
  });

  // M-6: a file crosses the bridge in pieces, never as one message. Since My files (docs/plans/product/my-files.md)
  // it goes into the app's own folder, Backups, and the toast offers Share and Show.
  test("Export my data goes into My files in pieces, and the toast opens it", async ({
    page,
  }) => {
    await open(page, "/settings");
    await page.getByTestId("export-all").click();
    await expect
      .poll(async () =>
        (await nativeCalls(page))
          .filter((call) => call.plugin === "FileLibrary")
          .map((call) => call.method),
      )
      .toEqual(["begin", "append", "finish"]);
    const calls = (await nativeCalls(page)).filter(
      (call) => call.plugin === "FileLibrary",
    );
    expect(calls[0]!.options).toMatchObject({
      path: ["Backups"],
      name: expect.stringMatching(/^practice-lab-.*\.json$/),
    });
    expect(calls[1]!.options).toMatchObject({ id: "e2e-lib-0" });
    expect(calls[2]!.options).toEqual({ id: "e2e-lib-0" });
    // Nothing opened the share sheet by itself.
    expect(
      (await nativeCalls(page)).some((call) => call.plugin === "SaveFile"),
    ).toBe(false);

    const toast = page.getByTestId("saved-toast");
    await expect(toast).toContainText("Saved to My files");
    await toast.getByRole("button", { name: "Share" }).click();
    await expect
      .poll(async () =>
        (await nativeCalls(page)).some(
          (call) => call.plugin === "FileLibrary" && call.method === "share",
        ),
      )
      .toBe(true);
    await expect(toast).toBeVisible();
    await toast.getByRole("button", { name: "Show" }).click();
    await expect(page).toHaveURL(/\/files\?in=Backups&file=/);
    await expect(page.getByTestId("file-row")).toHaveCount(1);
    // In the app, a file is shared, not downloaded, and the page says where else it is.
    await expect(page.getByTestId("file-share")).toBeVisible();
    await expect(page.getByTestId("file-download")).toHaveCount(0);
    await expect(page.getByTestId("my-files")).toContainText("Files app");
    await expect(page.getByTestId("tab-my-files")).toHaveAttribute(
      "aria-current",
      "page",
    );
  });

  // Each of My files' folders on a phone (20 December): a file of every kind goes through the app's own
  // file library into its folder, and the website's folder cards never show.
  test("My files sorts a file of each kind into its folder in the app", async ({
    page,
  }) => {
    await open(page, "/files");
    await expect(page.getByTestId("choose-folder-card")).toHaveCount(0);
    await expect(page.getByTestId("choose-again-card")).toHaveCount(0);
    const files = [
      ["Take.wav", "audio/wav", "Recordings"],
      ["Song.mid", "audio/midi", "Sheet music & MIDI"],
      ["Notes.txt", "text/plain", "Notes & data"],
      ["my-tool.html", "text/html", "Tools"],
      ["practice-lab-2026-12-20.json", "application/json", "Backups"],
      ["practice.ics", "text/calendar", "Calendar"],
    ] as const;
    await page.getByTestId("add-files-input").setInputFiles(
      files.map(([name, mimeType]) => ({
        name,
        mimeType,
        buffer: Buffer.from("x"),
      })),
    );
    await expect
      .poll(async () =>
        (await nativeCalls(page))
          .filter(
            (call) => call.plugin === "FileLibrary" && call.method === "begin",
          )
          .map((call) => (call.options as { path: string[] }).path.join("/")),
      )
      .toEqual(files.map(([, , folder]) => folder));
    for (const [, , folder] of files)
      await expect(page.getByTestId("folder-list")).toContainText(folder);
  });

  // My files has a tab of its own (Bryan, 30 December), and still a row on Library and one in Settings.
  test("the tab, Library and Settings lead to My files", async ({ page }) => {
    await open(page, "/");
    await expect(page.getByTestId("tab-bar").locator("a")).toHaveText([
      "Library",
      "Community",
      "Templates",
      "My files",
      "Settings",
    ]);
    await page.getByTestId("tab-my-files").tap();
    await expect(page).toHaveURL(/\/files$/);
    // A tab's own page is a starting point: no way back beside the tabs.
    await expect(page.getByTestId("page-back")).toHaveCount(0);
    await page.getByTestId("tab-library").tap();
    const row = page.getByTestId("library-my-files");
    await expect(row).toContainText("My files");
    await row.click();
    await expect(page).toHaveURL(/\/files$/);
    await expect(page.getByText("Nothing saved yet")).toBeVisible();
    await expect(page.getByTestId("tab-my-files")).toHaveAttribute(
      "aria-current",
      "page",
    );
    await page.getByTestId("tab-settings").click();
    await page.getByTestId("settings-my-files").click();
    await expect(page).toHaveURL(/\/files$/);
  });

  // Five tabs on the narrowest phone, in the languages with the longest names, at iOS's default and largest text.
  for (const [language, labels] of Object.entries({
    de: ["Bibliothek", "Community", "Vorlagen", "Dateien", "Einstellungen"],
    pt: ["Biblioteca", "Comunidade", "Modelos", "Arquivos", "Configurações"],
    fr: ["Bibliothèque", "Communauté", "Modèles", "Fichiers", "Réglages"],
  }))
    test(`the tabs' names stay whole at 320 px: ${language}`, async ({
      page,
    }) => {
      await page.setViewportSize({ width: 320, height: 568 });
      await page.addInitScript((choice) => {
        Object.defineProperty(navigator, "languages", { value: [choice] });
      }, language);
      for (const textSize of [IPHONE_BODY_TEXT, 53]) {
        await open(page, "/files", "fail", { textSize });
        const tabs = page.getByTestId("tab-bar").locator("a");
        await expect(tabs).toHaveText(labels);
        const boxes = await tabs.locator("span").evaluateAll((spans) =>
          spans.map((span) => {
            const { left, right, height } = span.getBoundingClientRect();
            const size = parseFloat(getComputedStyle(span).fontSize);
            return { left, right, size, lines: height / size };
          }),
        );
        let end = 0;
        for (const { left, right, size, lines } of boxes) {
          expect(
            left,
            `at ${textSize} pt: beside the one before`,
          ).toBeGreaterThan(end + 4);
          expect(lines).toBeLessThan(2);
          expect(size).toBeGreaterThan(10);
          end = right;
        }
        expect(end).toBeLessThanOrEqual(320);
      }
    });

  // My files with Google Drive or Dropbox needs an account (docs/plans/product/my-files-sync.md, step 3): a guest's My files
  // is as it was, and neither the Worker nor the phone is asked anything.
  test("a guest's My files says nothing of Google Drive or Dropbox", async ({
    page,
  }) => {
    const asked: string[] = [];
    page.on("request", (request) => {
      if (request.url().includes("/cloud/")) asked.push(request.url());
    });
    await open(page, "/files");
    await expect(page.getByText("Nothing saved yet")).toBeVisible();
    await expect(page.getByTestId("drive-bar")).toHaveCount(0);
    await expect(page.getByTestId("connect-drive")).toHaveCount(0);
    await expect(page.getByTestId("connect-dropbox")).toHaveCount(0);
    expect(asked).toEqual([]);
    expect(
      (await nativeCalls(page)).filter(
        ({ plugin, method }) => plugin === "CloudSync" && method === "signIn",
      ),
    ).toEqual([]);
  });

  // U4 (docs/plans/intuitive-app.md): the app's Library starts practice too. The daily five lead, the
  // metronome bright; no builder; routines show to everyone, in the app too (Bryan, 17 December).
  test("Library leads with the daily five, one press from the metronome", async ({
    page,
  }) => {
    await open(page, "/");
    const cards = page.getByTestId("daily-card");
    await expect(cards).toHaveCount(5);
    await expect(cards.first()).toHaveClass(/bright/);
    await expect(cards.first()).toBeInViewport();
    await expect(page.getByTestId("hero-prompt")).toHaveCount(0);
    await expect(page.getByTestId("home-routines")).toBeVisible();
    await expect(page.getByTestId("library-my-files")).toBeVisible();
    await cards.first().click();
    await expect(page).toHaveURL(/\/practice\/online-metronome$/);
    await expect(
      page
        .frameLocator('iframe[data-testid="tool-iframe"]')
        .getByRole("button", { name: "Play" }),
    ).toBeVisible({ timeout: 20_000 });
    // Back on Library, the metronome waits under Continue.
    await page.getByTestId("tab-library").click();
    await expect(page.getByTestId("continue-card").first()).toContainText(
      "Standard Metronome",
    );
  });

  test("Settings shows the installed version and build", async ({ page }) => {
    await open(page, "/settings");
    await expect(page.getByTestId("app-version")).toHaveText(
      "Practice Lab Music 1.0 (57)",
    );
    const calls = await nativeCalls(page);
    expect(
      calls.some((call) => call.plugin === "App" && call.method === "getInfo"),
    ).toBe(true);
  });
});

/** The screen stays on natively while a tool sounds (M2, ScreenAwakePlugin.swift), and is let go at Stop. */
test("a sounding tool keeps the screen on natively, and Stop lets it sleep", async ({
  page,
}) => {
  await open(page, "/templates/standard-metronome");
  const view = page.frameLocator('iframe[data-testid="tool-iframe"]');
  const play = view.getByRole("button", { name: "Play" });
  const stop = view.getByRole("button", { name: "Stop" });
  const awake = async () =>
    (await nativeCalls(page))
      .filter((call) => call.plugin === "ScreenAwake")
      .map((call) => `${call.method} ${JSON.stringify(call.options)}`);
  await expect(play).toBeVisible({ timeout: 20_000 });
  const on = 'setAwake {"on":true}';
  const off = 'setAwake {"on":false}';
  /** The calls from the first "on" (the tool's start may say "off" first, at any moment). */
  const since = async () => {
    const calls = await awake();
    return calls.includes(on) ? calls.slice(calls.indexOf(on)) : [];
  };
  // Nothing sounds yet: the screen may sleep as usual.
  expect(await since()).toEqual([]);
  await play.press("Enter");
  await expect(stop).toBeVisible();
  await expect.poll(since).toEqual([on]);
  await stop.press("Enter");
  await expect(play).toBeVisible();
  await expect.poll(since).toEqual([on, off]);
});

/**
 * Home-screen shortcuts (phone app M13, HomeShortcutsPlugin.swift). iOS hands a shortcut to the app as a
 * link to the website, which Capacitor gives the page as getLaunchUrl() on a cold start and as an
 * "appUrlOpen" event while the app runs (native/shell.ts). The last tool opened is sent to the plugin.
 */
test.describe("home-screen shortcuts", () => {
  const SITE = "https://practicelabmusic.com";
  const shortcut = (page: Page, path: string) =>
    page.evaluate(
      (url) =>
        (
          window as unknown as {
            __nativeEvent: (p: string, e: string, d: unknown) => number;
          }
        ).__nativeEvent("App", "appUrlOpen", { url }),
      `${SITE}${path}`,
    );
  const lastTools = async (page: Page) =>
    (await nativeCalls(page))
      .filter((call) => call.plugin === "HomeShortcuts")
      .map((call) => `${call.method} ${JSON.stringify(call.options)}`);
  const title = (page: Page) => page.getByTestId("practice-title").first();

  test("Metronome on a cold start opens a metronome ready to play", async ({
    page,
  }) => {
    await page.addInitScript((url) => {
      (window as unknown as { __fakeLaunchUrl: string }).__fakeLaunchUrl = url;
    }, `${SITE}/practice/online-metronome`);
    await open(page, "/");
    await expect(page).toHaveURL(/\/practice\/online-metronome$/);
    await expect(title(page)).toHaveText("Standard Metronome");
    const view = page.frameLocator('iframe[data-testid="tool-iframe"]');
    await expect(view.getByRole("button", { name: "Play" })).toBeVisible({
      timeout: 20_000,
    });
    // Capacitor also sends the same link as an event once the page listens: no second step in the history.
    const entries = await page.evaluate(() => history.length);
    expect(await shortcut(page, "/practice/online-metronome")).toBe(1);
    await expect(page).toHaveURL(/\/practice\/online-metronome$/);
    expect(await page.evaluate(() => history.length)).toBe(entries);
    // Metronome has a shortcut of its own, so it is never the "last tool".
    expect(await lastTools(page)).toEqual([]);
  });

  test("in a running app, Tuner and the last tool open their pages, and the last tool is kept", async ({
    page,
  }) => {
    await open(page, "/settings");
    expect(await shortcut(page, "/practice/chromatic-tuner")).toBe(1);
    await expect(page).toHaveURL(/\/practice\/chromatic-tuner$/);
    await expect(title(page)).toHaveText("Tuner and Drone");
    expect(await lastTools(page)).toEqual([]);

    // Opening another tool makes it the last tool.
    await shortcut(page, "/practice/online-drum-machine");
    await expect(title(page)).toHaveText("Groove Pads");
    const last = `setLastTool ${JSON.stringify({ path: "/practice/online-drum-machine", title: "Groove Pads" })}`;
    await expect.poll(() => lastTools(page)).toEqual([last]);

    // The last tool's shortcut, chosen from another page, opens it again.
    await page.getByTestId("tab-library").tap();
    await expect(page).toHaveURL(/\/$/);
    await shortcut(page, "/practice/online-drum-machine");
    await expect(page).toHaveURL(/\/practice\/online-drum-machine$/);
    await expect(title(page)).toHaveText("Groove Pads");
    // Told once: the same tool again changes nothing.
    expect(await lastTools(page)).toEqual([last]);
  });

  /**
   * Capacitor keeps the link that opened the app as the launch URL while the app runs, and the page asks
   * for it again after a reload (the update banner's Reload, the version gate). The fake does the same:
   * `e2e:launch` in sessionStorage stands for Capacitor's updated launch URL after a shortcut in a running app.
   */
  test("a reload stays on the page you went to, not the shortcut's", async ({
    page,
  }) => {
    await page.addInitScript((url) => {
      (window as unknown as { __fakeLaunchUrl: string }).__fakeLaunchUrl =
        sessionStorage.getItem("e2e:launch") ?? url;
    }, `${SITE}/practice/online-metronome`);
    const reloadAndSettle = async () => {
      await page.reload();
      await expect(page.getByTestId("tab-bar")).toBeVisible();
      // The page has asked for the launch link and had its answer.
      await expect
        .poll(async () =>
          (await nativeCalls(page)).some(
            (call) => call.plugin === "App" && call.method === "getLaunchUrl",
          ),
        )
        .toBe(true);
      await page.evaluate(
        () => new Promise((resolve) => setTimeout(resolve, 500)),
      );
    };

    // Opened from the Metronome shortcut, then to Library, then a reload: still Library.
    await open(page, "/");
    await expect(page).toHaveURL(/\/practice\/online-metronome$/);
    await page.getByTestId("tab-library").tap();
    await expect(page).toHaveURL(/\/$/);
    await reloadAndSettle();
    await expect(page).toHaveURL(/\/$/);

    // Tuner chosen while the app runs becomes Capacitor's launch URL; the same goes for it.
    await page.evaluate(
      (url) => sessionStorage.setItem("e2e:launch", url),
      `${SITE}/practice/chromatic-tuner`,
    );
    await shortcut(page, "/practice/chromatic-tuner");
    await expect(page).toHaveURL(/\/practice\/chromatic-tuner$/);
    await page.getByTestId("tab-settings").tap();
    await expect(page).toHaveURL(/\/settings$/);
    await reloadAndSettle();
    await expect(page).toHaveURL(/\/settings$/);

    // A shortcut chosen again still opens its page.
    await shortcut(page, "/practice/chromatic-tuner");
    await expect(page).toHaveURL(/\/practice\/chromatic-tuner$/);
  });
});

/**
 * Held sideways, the phone's sides by the Dynamic Island aren't safe (phone app M10). The top bar and the
 * tab bar run to the screen's edges and keep their content clear; the page is inset. Headless WebKit has
 * no safe areas, so the test sets the app's own --safe-left/right (global.css) to an iPhone's 59 pt.
 */
test("held sideways, the top bar runs to the edges past the Dynamic Island", async ({
  page,
}) => {
  await page.setViewportSize({ width: 844, height: 390 });
  await open(page, "/settings");
  await page.evaluate(() => {
    const root = document.documentElement.style;
    root.setProperty("--safe-left", "59px");
    root.setProperty("--safe-right", "59px");
  });
  const box = async (selector: string) =>
    (await page.locator(selector).first().boundingBox())!;
  for (const bar of ['[data-testid="app-header"]', '[data-testid="tab-bar"]']) {
    const { x, width } = await box(bar);
    expect([bar, x, x + width]).toEqual([bar, 0, 844]);
  }
  // The bars' content, and the page, stay out of the unsafe sides.
  const brand = await box('[data-testid="app-header"] a');
  expect(brand.x).toBeGreaterThanOrEqual(59);
  const tabs = page.getByTestId("tab-bar").locator("a");
  const first = (await tabs.first().boundingBox())!;
  const last = (await tabs.last().boundingBox())!;
  expect(first.x).toBeGreaterThanOrEqual(59);
  expect(last.x + last.width).toBeLessThanOrEqual(844 - 59);
  const main = await box("main");
  expect(main.x).toBeGreaterThanOrEqual(59);
  expect(main.x + main.width).toBeLessThanOrEqual(844 - 59);
});

/** Taps you can feel (M9, services/sound/haptics.ts): a switch and a failed action each give one, nothing else. */
test.describe("taps you can feel", () => {
  const haptics = async (page: Page) =>
    (await nativeCalls(page))
      .filter((call) => call.plugin === "Haptics")
      .map((call) => {
        const options = call.options as {
          type?: string;
          style?: string;
        } | null;
        return [call.method, options?.type ?? options?.style]
          .filter(Boolean)
          .join(" ");
      });

  test("a switch gives one tick, and an action that fails one error tap", async ({
    page,
  }) => {
    await open(page, "/settings");
    await expect(page.getByTestId("pref-page-tips")).toBeVisible();
    expect(await haptics(page)).toEqual([]);

    // A switch: one selection tick (iOS's generator is started, ticked and let go).
    await page.getByTestId("pref-page-tips").tap();
    await expect
      .poll(() => haptics(page))
      .toEqual(["selectionStart", "selectionChanged", "selectionEnd"]);

    // An action that fails: importing a file that isn't an export shows an error, and one error tap.
    const chooser = page.waitForEvent("filechooser");
    await page.getByRole("button", { name: "Import file" }).tap();
    await (
      await chooser
    ).setFiles({
      name: "not-an-export.json",
      mimeType: "application/json",
      buffer: Buffer.from("{ this is not an export"),
    });
    await expect(page.getByTestId("settings-status")).toHaveAttribute(
      "role",
      "alert",
    );
    await expect
      .poll(() => haptics(page))
      .toEqual([
        "selectionStart",
        "selectionChanged",
        "selectionEnd",
        "notification ERROR",
      ]);
    // Nothing more comes on its own.
    await page.waitForTimeout(500);
    expect((await haptics(page)).length).toBe(4);
  });
});

/**
 * The phone's text size (M8, global.css): the app's text follows it, capped, and nothing breaks at the
 * default, the largest standard size and the largest accessibility size. Sizes are iOS's body text size.
 */
test.describe("your text size", () => {
  const SIZES = [
    { name: "the default size", body: 17, text: 15, tab: 11 },
    {
      name: "the largest standard size",
      body: 23,
      text: (15 * 23) / 17,
      tab: (11 * 23) / 17,
    },
    // Capped: page text at twice its size, the bars at 1.35 times.
    {
      name: "the largest accessibility size",
      body: 53,
      text: 30,
      tab: 11 * 1.35,
    },
  ];
  const PAGES = [
    "/",
    "/community",
    "/templates",
    "/settings",
    "/templates/standard-metronome",
  ];

  for (const size of SIZES)
    test(`every page reads at ${size.name}`, async ({ page }) => {
      test.setTimeout(90_000);
      for (const path of PAGES) {
        await open(page, path, "fail", { textSize: size.body });
        await page.waitForLoadState("networkidle");
        if (path.startsWith("/templates/"))
          await expect(page.getByTestId("tool-bar")).toBeVisible();
        const layout = await page.evaluate(() => {
          const fontPx = (element: Element) =>
            parseFloat(getComputedStyle(element).fontSize);
          const width = document.documentElement.clientWidth;
          // Inside a closed <details>: laid out by WebKit but not shown.
          const hidden = (element: Element) => {
            const details = element.closest("details:not([open])");
            return Boolean(details && !element.closest("summary"));
          };
          const scrolls = (element: Element) => {
            for (
              let at: Element | null = element.parentElement;
              at;
              at = at.parentElement
            )
              if (/auto|scroll/.test(getComputedStyle(at).overflowX))
                return true;
            return false;
          };
          // A control past the right edge, outside anything that scrolls sideways.
          const offScreen = [
            ...document.querySelectorAll(
              "button, a[href], input, select, [role='button']",
            ),
          ]
            .filter((element) => {
              const box = element.getBoundingClientRect();
              return (
                box.width > 0 &&
                box.height > 0 &&
                box.right > width + 1 &&
                !scrolls(element) &&
                !hidden(element)
              );
            })
            .map((element) => element.outerHTML.slice(0, 120));
          // A control too short for its own text: a fixed height that doesn't grow with it.
          const cut = [
            ...document.querySelectorAll("main :is(button, select, input, a)"),
          ]
            .filter((element) => {
              const box = element.getBoundingClientRect();
              if (box.width === 0 || box.height === 0 || hidden(element))
                return false;
              const style = getComputedStyle(element);
              const line =
                parseFloat(style.lineHeight) || fontPx(element) * 1.2;
              const inner =
                box.height -
                parseFloat(style.paddingTop) -
                parseFloat(style.paddingBottom) -
                parseFloat(style.borderTopWidth) -
                parseFloat(style.borderBottomWidth);
              const text = (element as HTMLElement).innerText ?? "";
              const hasText =
                element.tagName === "SELECT" ||
                (element.tagName === "INPUT" &&
                  !/checkbox|radio|range|color|file/.test(
                    (element as HTMLInputElement).type,
                  )) ||
                text.trim().length > 0;
              return (
                hasText && inner + 1 < Math.min(line, fontPx(element) * 1.15)
              );
            })
            .map((element) => element.outerHTML.slice(0, 120));
          const tabs = [
            ...document.querySelectorAll("[data-testid='tab-bar'] a"),
          ].map((tab) => {
            const label = tab.querySelector("span")!;
            const box = tab.getBoundingClientRect();
            const text = label.getBoundingClientRect();
            return {
              label: label.textContent,
              size: fontPx(label),
              inside:
                text.left >= box.left - 0.5 && text.right <= box.right + 0.5,
              oneLine: text.height < fontPx(label) * 2,
            };
          });
          const bar = document
            .querySelector("[data-testid='tab-bar']")!
            .getBoundingClientRect();
          const header = document
            .querySelector("[data-testid='app-header']")!
            .getBoundingClientRect();
          const toolBar = document.querySelector("[data-testid='tool-bar']");
          window.scrollTo(0, document.documentElement.scrollHeight);
          const main = document.querySelector("main")!;
          const bottom = Math.max(
            ...[...main.querySelectorAll("*")]
              .filter((element) => !hidden(element))
              .map((element) => element.getBoundingClientRect())
              .filter((box) => box.width > 0 && box.height > 0)
              .map((box) => box.bottom),
          );
          return {
            text: fontPx(document.body),
            sideways: document.documentElement.scrollWidth - width,
            offScreen,
            cut,
            tabs,
            barTop: bar.top,
            barHeight: bar.height,
            keptFree: parseFloat(getComputedStyle(document.body).paddingBottom),
            headerHeight: header.height,
            toolBarHeight: toolBar ? toolBar.getBoundingClientRect().height : 0,
            bottom,
          };
        });
        const where = `${path} at ${size.body} pt`;
        expect(layout.text, `${where}: body text`).toBeCloseTo(size.text, 1);
        expect(
          layout.sideways,
          `${where}: scrolls sideways`,
        ).toBeLessThanOrEqual(0);
        expect(layout.offScreen, `${where}: controls off screen`).toEqual([]);
        expect(layout.cut, `${where}: controls cutting their text`).toEqual([]);
        for (const tab of layout.tabs) {
          expect(tab.size, `${where}: ${tab.label} tab`).toBeCloseTo(
            size.tab,
            1,
          );
          expect(tab.inside, `${where}: ${tab.label} tab's label fits`).toBe(
            true,
          );
          expect(
            tab.oneLine,
            `${where}: ${tab.label} tab's label on one line`,
          ).toBe(true);
        }
        // The top bar and the tool's bar keep one row of buttons (44px ones, with room for the capped text).
        expect(layout.headerHeight, `${where}: top bar`).toBeLessThan(110);
        if (path.startsWith("/templates/"))
          expect(layout.toolBarHeight, `${where}: tool bar`).toBeLessThan(80);
        // The room the page keeps below it grows with the tab bar (2px short at every size, as before M8).
        expect(
          layout.barHeight - layout.keptFree,
          `${where}: room kept for the tab bar`,
        ).toBeLessThanOrEqual(2.5);
        expect(
          layout.bottom,
          `${where}: content under the tab bar`,
        ).toBeLessThanOrEqual(layout.barTop + 0.5);
      }
    });
});

/**
 * The iPad (phone app M15). The app's page decides by width, not by device: up to 960px wide (an iPad mini or
 * Air upright, and Split View or Slide Over) it is the phone layout with the tab bar; wider, the sidebar.
 * An iPad crosses that line while the app runs (turning it, resizing a split), so both directions are
 * checked. Headless WebKit has no safe areas: the test sets the app's own --safe-top and --safe-bottom
 * (global.css) to an iPad's status bar and home indicator.
 */
test.describe("iPad", () => {
  const IPADS = [
    { name: "iPad mini", width: 744, height: 1133 },
    { name: "iPad Air 11-inch", width: 820, height: 1180 },
    { name: "iPad Pro 13-inch", width: 1032, height: 1376 },
  ];
  const SIZES = [
    ...IPADS.flatMap((ipad) => [
      { ...ipad, name: `${ipad.name} upright` },
      {
        name: `${ipad.name} sideways`,
        width: ipad.height,
        height: ipad.width,
      },
    ]),
    // Split View and Slide Over beside another app on an iPad Air held sideways.
    ...[320, 375, 507, 678].map((width) => ({
      name: `split ${width}`,
      width,
      height: 820,
    })),
  ];

  /** Which navigation shows, and whether anything runs off the side. */
  const layout = (page: Page) =>
    page.evaluate(() => {
      const shown = (selector: string) => {
        const el = document.querySelector(selector);
        if (!el) return false;
        const box = el.getBoundingClientRect();
        const style = getComputedStyle(el);
        return (
          box.width > 0 &&
          box.height > 0 &&
          style.display !== "none" &&
          style.visibility !== "hidden"
        );
      };
      const frame = document
        .querySelector('iframe[data-testid="tool-iframe"]')
        ?.getBoundingClientRect();
      return {
        tabBar: shown('[data-testid="tab-bar"]'),
        sidebar: shown("#main-menu"),
        overflow: document.documentElement.scrollWidth - innerWidth,
        frame: frame
          ? { left: frame.left, right: frame.right, height: frame.height }
          : null,
        bodyBottom: parseFloat(getComputedStyle(document.body).paddingBottom),
      };
    });

  const expectLayout = async (page: Page, width: number, where: string) => {
    const wide = width > 960;
    const now = await layout(page);
    expect(now.tabBar, `${where}: tab bar`).toBe(!wide);
    expect(now.sidebar, `${where}: sidebar`).toBe(wide);
    expect(now.overflow, `${where}: runs off the side`).toBeLessThanOrEqual(0);
    // The page keeps room for the tab bar only while there is one.
    if (wide) expect(now.bodyBottom, where).toBe(0);
    else expect(now.bodyBottom, where).toBeGreaterThanOrEqual(60);
    return now;
  };

  for (const size of SIZES)
    test(`${size.name} (${size.width}×${size.height}) has one navigation and a whole tool`, async ({
      page,
    }) => {
      await page.setViewportSize({ width: size.width, height: size.height });
      await open(page, "/");
      await expectLayout(page, size.width, `${size.name}, Library`);
      await page.goto("/practice/online-metronome");
      await expect(
        page
          .frameLocator('iframe[data-testid="tool-iframe"]')
          .getByRole("button", { name: "Play" }),
      ).toBeVisible({ timeout: 20_000 });
      const tool = await expectLayout(
        page,
        size.width,
        `${size.name}, Metronome`,
      );
      // The tool fills the page's width, inside the screen, and is tall enough to use.
      expect(tool.frame).not.toBeNull();
      expect(tool.frame!.left).toBeGreaterThanOrEqual(0);
      expect(tool.frame!.right).toBeLessThanOrEqual(size.width);
      expect(tool.frame!.right - tool.frame!.left).toBeGreaterThan(
        (size.width > 960 ? size.width - 236 : size.width) * 0.85,
      );
      expect(tool.frame!.height).toBeGreaterThan(300);
    });

  test("turning the iPad and resizing a split cross the phone/tablet line cleanly, both ways", async ({
    page,
  }) => {
    const steps = [
      [1180, 820],
      [820, 1180],
      [1180, 820],
      [678, 820],
      [961, 820],
      [960, 820],
      [507, 820],
      [1180, 820],
    ] as const;
    for (const path of ["/settings", "/practice/online-metronome"]) {
      await page.setViewportSize({ width: 1180, height: 820 });
      if (path === "/settings") await open(page, path);
      else await page.goto(path);
      for (const [width, height] of steps) {
        await page.setViewportSize({ width, height });
        const where = `${path} at ${width}×${height}`;
        await expect
          .poll(async () => (await layout(page)).tabBar, where)
          .toBe(width <= 960);
        await expectLayout(page, width, where);
        // Share and ? stay on the screen, in the top bar when there is one.
        const actions = await page.locator(".page-actions").boundingBox();
        expect(actions, where).not.toBeNull();
        expect(actions!.x + actions!.width, where).toBeLessThanOrEqual(width);
        if (width <= 960) {
          const bar = await page.getByTestId("app-header").boundingBox();
          expect(actions!.y, where).toBeLessThan(bar!.y + bar!.height);
        }
      }
    }
  });

  test("sideways with the sidebar, the page keeps clear of the status bar and the home indicator", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1180, height: 820 });
    await page.addInitScript(() => {
      if (window.top !== window) return;
      const pin = () => {
        document.documentElement.style.setProperty("--safe-top", "24px");
        document.documentElement.style.setProperty("--safe-bottom", "20px");
      };
      if (document.documentElement) pin();
      else document.addEventListener("DOMContentLoaded", pin);
    });
    await open(page, "/practice/online-metronome");
    await expect(
      page
        .frameLocator('iframe[data-testid="tool-iframe"]')
        .getByRole("button", { name: "Play" }),
    ).toBeVisible({ timeout: 20_000 });
    const boxes = await page.evaluate(() => {
      const strip = getComputedStyle(document.body, "::before");
      const box = (el: Element | null) => el?.getBoundingClientRect() ?? null;
      const menu = document.querySelector("#main-menu");
      return {
        strip: {
          height: strip.height,
          position: strip.position,
          background: strip.backgroundColor,
          pageBackground: getComputedStyle(document.documentElement)
            .backgroundColor,
        },
        actions: box(document.querySelector(".page-actions")),
        frame: box(document.querySelector('iframe[data-testid="tool-iframe"]')),
        sidebarEnd: box(menu?.lastElementChild ?? null),
        sidebar: box(document.querySelector('[data-testid="app-header"]')),
      };
    });
    // A strip of the page's own colour under the status bar, so nothing scrolls under the clock.
    expect(boxes.strip.position).toBe("fixed");
    expect(boxes.strip.height).toBe("24px");
    expect(boxes.strip.background).toBe(boxes.strip.pageBackground);
    // Share and ? sit below the status bar and above the tool, not on its Full screen button.
    expect(boxes.actions!.y).toBeGreaterThanOrEqual(24);
    expect(boxes.actions!.y + boxes.actions!.height).toBeLessThanOrEqual(
      boxes.frame!.y + 1,
    );
    // The sidebar's last line (Sign in) ends above the home indicator.
    expect(boxes.sidebarEnd!.y + boxes.sidebarEnd!.height).toBeLessThanOrEqual(
      820 - 20,
    );
    // The page's lines stop at a readable length.
    await page.goto("/settings");
    await expect(page.getByRole("heading", { name: "Settings" })).toBeVisible();
    const tooWide = await page.evaluate(() =>
      [...document.querySelectorAll("main p")]
        .filter((p) => {
          const probe = document.createElement("span");
          probe.style.cssText =
            "position:absolute;visibility:hidden;width:75ch;font:inherit";
          p.append(probe);
          const limit = probe.getBoundingClientRect().width;
          probe.remove();
          return p.getBoundingClientRect().width > limit + 1;
        })
        .map((p) => p.textContent?.slice(0, 40)),
    );
    expect(tooWide).toEqual([]);
  });

  test("a keyboard that takes no space (a hardware keyboard's bar, a floating one) leaves the tab bar", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 820, height: 1180 });
    await open(page, "/settings");
    const keyboard = (event: string, data: unknown) =>
      page.evaluate(
        ([e, d]) =>
          (
            window as unknown as {
              __nativeEvent: (p: string, e: string, d: unknown) => number;
            }
          ).__nativeEvent("Keyboard", e as string, d),
        [event, data] as const,
      );
    const tabBar = page.getByTestId("tab-bar");
    expect(await keyboard("keyboardWillShow", { keyboardHeight: 0 })).toBe(1);
    await expect(tabBar).toBeVisible();
    await keyboard("keyboardWillShow", { keyboardHeight: 320 });
    await expect(tabBar).toBeHidden();
    await keyboard("keyboardWillHide", {});
    await expect(tabBar).toBeVisible();
  });
});

test.describe("the version check", () => {
  test("shows nothing when the file says this version is current", async ({
    page,
  }) => {
    const versions = await open(
      page,
      "/",
      file({ minimum: "1.0", latest: "1.0" }),
    );
    await expect.poll(versions.asked).toBeGreaterThan(0);
    await page.waitForTimeout(500);
    await expect(page.getByTestId("app-update-note")).toHaveCount(0);
    await expect(page.getByTestId("app-update-required")).toHaveCount(0);
  });

  test("shows a note below latest that stays dismissed for that version", async ({
    page,
  }) => {
    await open(
      page,
      "/",
      file({ minimum: "1.0", latest: "1.0.1", url: STORE }),
    );
    const note = page.getByTestId("app-update-note");
    await expect(note).toBeVisible();
    await expect(note).toContainText("1.0.1");
    await expect(page.getByTestId("tab-bar")).toBeVisible();
    await page.getByTestId("app-update-note-open").tap();
    await expect
      .poll(async () =>
        (await nativeCalls(page)).some(
          (call) =>
            call.plugin === "OpenLink" &&
            (call.options as { url?: string } | null)?.url === STORE,
        ),
      )
      .toBe(true);
    await page.getByTestId("app-update-note-dismiss").tap();
    await expect(note).toHaveCount(0);
    await page.reload();
    await expect(page.getByTestId("tab-bar")).toBeVisible();
    await page.waitForTimeout(1500);
    await expect(note).toHaveCount(0);
  });

  test("covers the app below minimum, the first-launch sign-in choice too", async ({
    page,
  }) => {
    // The answer waits until the sign-in choice is open: its modal <dialog> makes everything else inert,
    // so the update screen can only take the focus once the dialog is gone.
    let answer = () => {};
    const versionsHeld = new Promise<void>((resolve) => (answer = resolve));
    await open(
      page,
      "/",
      file({ minimum: "1.0.1", latest: "1.0.1", url: STORE }),
      { firstLaunch: true, versionsHeld },
    );
    await expect(page.getByTestId("sign-in-chooser")).toBeVisible();
    answer();
    const screen = page.getByRole("dialog", { name: "Update Practice Lab" });
    await expect(screen).toBeVisible();
    await expect(page.getByTestId("app-update-required")).toBeVisible();
    // The app behind it is gone, tab bar included, and the heading has the focus.
    await expect(page.getByTestId("tab-bar")).toHaveCount(0);
    await expect(page.getByTestId("sign-in-chooser")).toHaveCount(0);
    await expect(page.locator("#app-update-title")).toBeFocused();
    await expect(page.getByTestId("app-update-open-store")).toHaveText(
      "Open the App Store",
    );
  });

  test("below minimum with no store link, says where to update", async ({
    page,
  }) => {
    await open(
      page,
      "/",
      file({ minimum: "2.0", latest: "2.0", url: "https://evil.example/" }),
    );
    await expect(page.getByTestId("app-update-required")).toContainText(
      "Open the App Store on this phone",
    );
    await expect(page.getByTestId("app-update-open-store")).toHaveCount(0);
  });

  test("shows nothing when the check fails", async ({ page }) => {
    for (const versions of [
      "fail" as const,
      { status: 404, body: "<!doctype html><title>Not found</title>" },
      { status: 200, body: "<!doctype html><p>not json" },
      {
        status: 200,
        body: JSON.stringify({ ios: { minimum: "3.0", latest: "2.0" } }),
      },
    ]) {
      const check = await open(page, "/", versions);
      await expect.poll(check.asked).toBeGreaterThan(0);
      await page.waitForTimeout(500);
      await expect(page.getByTestId("app-update-required")).toHaveCount(0);
      await expect(page.getByTestId("app-update-note")).toHaveCount(0);
      await expect(page.getByTestId("tab-bar")).toBeVisible();
      await page.context().unrouteAll({ behavior: "ignoreErrors" });
    }
  });
});
