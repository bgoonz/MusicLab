import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { expect, test, type Locator, type Page } from "@playwright/test";
import { songChordDemo } from "../../../../scripts/sounds/scores/song-chord-demo";
import {
  consolePanel,
  mockYouTubePlayer,
  openCode,
  runTool,
  status,
  toolFile,
  toolFrame,
} from "../../helpers";

// Loop a Passage (templates/video-loop-practice.html): Online video and My recording, two modes behind a
// switch at the top (Video Loop Practice and Transcribe by Ear until 12 December 2026, template reduction
// round 3). Gathered here from the friction pass on the media templates (6 December 2026), the Transcribe by
// Ear merge (6 December 2026) and template reduction round 3 (test trim, 20 December 2026).

// A press on Open opens the file chooser at once (lab.media.offer, Song Studio 2). Intercepting it keeps
// headless Chromium from cancelling it, which would close the player before the test sets its file.
test.beforeEach(({ page }) => {
  page.on("filechooser", () => {});
});

/** Opens Loop a Passage in the workshop and waits for it to run. */
async function open(page: Page) {
  await page.goto("/templates/video-loop-practice/edit");
  await expect(status(page)).toHaveText("running", { timeout: 20_000 });
  return toolFrame(page);
}

/** At 1280x800, the window the friction pass (6 December 2026) checked the first screen in. */
async function openTemplate(page: Page) {
  await page.setViewportSize({ width: 1280, height: 800 });
  return open(page);
}

/** The mode switch's button for `mode`. */
const modeButton = (page: Page, mode: string) =>
  toolFrame(page).locator(`[data-switch="${mode}"]`);

async function choose(page: Page, mode: string) {
  await modeButton(page, mode).press("Enter");
  await expect(modeButton(page, mode)).toHaveAttribute("aria-pressed", "true");
}

/** Loop a Passage in My recording (Transcribe by Ear until 12 December 2026, template reduction round 3). */
async function openRecording(page: Page, frame: ReturnType<typeof toolFrame>) {
  await choose(page, "recording");
  return frame;
}

async function noErrors(page: Page) {
  await openCode(page);
  await expect(consolePanel(page).locator("li.error")).toHaveCount(0);
}

/** The tool's own frame, for calling lab.* directly. */
const toolRealm = (page: Page) =>
  page.frames().find((f) => f.url().includes("/run.html"))!;

// The 4-second A4 test signal the microphone tests use (made by playwright.config.ts).
const wav = () =>
  readFileSync(
    fileURLToPath(
      new URL("../../../../.cache/test-audio/a4-bursts.wav", import.meta.url),
    ),
  );

/** My recording with the test signal open as `name`, in the app's media panel. */
async function openFile(page: Page, name: string) {
  const frame = await openRecording(page, await open(page));
  await frame.getByRole("button", { name: "Open a recording" }).click();
  const panel = page.getByTestId("media-panel");
  await page
    .getByTestId("media-panel-file")
    .setInputFiles({ name, mimeType: "audio/wav", buffer: wav() });
  await expect(frame.locator("#file")).toHaveText(name);
  return { frame, panel };
}

/**
 * Load the offered video in the app's player. A link typed or pasted right after a key press or click in
 * the tool loads by itself (no Load button, Bryan 10 December), so press Load only when it's there.
 */
async function loadVideo(page: Page, name: string) {
  const load = page.getByRole("button", { name: `Load ${name} video` });
  const player = page.locator(`iframe[title="${name} practice video"]`);
  await expect(load.or(player)).toBeVisible();
  if (await load.isVisible()) await load.click();
  await expect(player).toBeVisible();
}

/** True when the element sits inside the window, without scrolling. */
async function aboveTheFold(target: Locator) {
  await expect(target).toBeVisible();
  // boundingBox() is relative to the main page, also for elements in frames.
  const box = await target.boundingBox();
  expect(box).not.toBeNull();
  expect(box!.y + box!.height).toBeLessThanOrEqual(800);
}

/**
 * Wait until the tool's frame stops moving. It grows as cards open or the speed ladder appears, and
 * Playwright only checks that a button is still inside its own frame, so a click made while the frame
 * moves on the page can land beside it.
 */
async function steady(page: Page) {
  let last = "";
  await expect
    .poll(
      async () => {
        const box = JSON.stringify(
          await page.locator('iframe[data-testid="tool-iframe"]').boundingBox(),
        );
        const same = box === last;
        last = box;
        return same;
      },
      { intervals: [150] },
    )
    .toBe(true);
}

// Like the real player: only "[tea-sdk]ready" on load, and nothing obeyed until the person presses
// play inside it, which sends onPlayerReady. (Copied from media.spec.ts.)
const TIKTOK_PLAYER = `<!doctype html><p>Mock TikTok player</p><button id="tap">Play</button><script>
  window.calls = []; let time = 0; let ready = false;
  const send = (type, value) => parent.postMessage({ type, value, "x-tiktok-player": true }, "*");
  document.getElementById("tap").onclick = () => {
    if (!ready) { ready = true; send("onPlayerReady"); }
    send("onStateChange", 1);
  };
  addEventListener("message", (event) => {
    const data = event.data;
    if (!data || !data["x-tiktok-player"]) return;
    calls.push([data.type, data.value]);
    if (!ready) return;
    if (data.type === "play") send("onStateChange", 1);
    if (data.type === "pause") send("onStateChange", 2);
    if (data.type === "seekTo") { time = data.value; send("onCurrentTime", { currentTime: time, duration: 30 }); }
  });
  window.setTime = (seconds) => { time = seconds; send("onCurrentTime", { currentTime: time, duration: 30 }); };
  parent.postMessage("[tea-sdk]ready", "*");
</script>`;

// ---------- The two modes (template reduction round 3, docs/plans/template-reduction-3.md) ----------

test.describe("Loop a Passage (Video Loop Practice and Transcribe by Ear until 12 December 2026)", () => {
  test("both are one press away, switching back and forth leaves no errors, and each mode's player is on screen only in that mode", async ({
    page,
  }) => {
    await mockYouTubePlayer(page);
    const frame = await open(page);
    await expect(modeButton(page, "video")).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await expect(
      frame.getByRole("button", { name: "Search YouTube" }),
    ).toBeVisible();
    await choose(page, "recording");
    await expect(
      frame.getByRole("button", { name: "Open a recording" }),
    ).toBeVisible();
    await expect(frame.locator("#search-go")).toHaveCount(0);
    await choose(page, "video");
    await expect(frame.locator("#open")).toHaveCount(0);
    await expect(
      frame.getByRole("button", { name: "Search YouTube" }),
    ).toBeVisible();

    await noErrors(page);

    // Each mode's player is on screen only in that mode.
    await frame.getByLabel("Video link").fill("https://youtu.be/M7lc1UVf-VE");
    await expect(page.getByTestId("video-panel")).toBeVisible();

    // My recording: the video panel goes, and the media panel comes when a recording is opened.
    await choose(page, "recording");
    await expect(page.getByTestId("video-panel")).toHaveCount(0);
    await frame.getByRole("button", { name: "Open a recording" }).click();
    const panel = page.getByTestId("media-panel");
    await page.getByTestId("media-panel-file").setInputFiles({
      name: "solo.wav",
      mimeType: "audio/wav",
      buffer: wav(),
    });
    await expect(frame.locator("#file")).toHaveText("solo.wav");

    // Back to the video: the recording's panel goes, and the saved link puts the video back.
    await choose(page, "video");
    await expect(panel).toHaveCount(0);
    await expect(page.getByTestId("video-panel")).toBeVisible();
    await expect(frame.getByLabel("Video link")).toHaveValue(
      "https://youtu.be/M7lc1UVf-VE",
    );
    // Until 20 December 2026 this round logged a ResizeObserver loop error.
    await noErrors(page);
  });

  test("Transcribe by Ear's saved settings come into My recording; the video's stay its own", async ({
    page,
  }) => {
    await page.goto("/");
    await page.evaluate(() => {
      localStorage.setItem(
        "practice-lab:progress:transcribe-helper",
        JSON.stringify({ trainer: true, to: 120, step: 10, files: {} }),
      );
      // What Video Loop Practice saved before the merge stays the video's.
      localStorage.setItem(
        "practice-lab:progress:video-loop-practice",
        JSON.stringify({ goal: 25, passages: [] }),
      );
    });
    const frame = await open(page);
    await expect(frame.locator("#goal")).toHaveValue("25");
    await choose(page, "recording");
    await expect(frame.locator("#trainer")).toBeChecked();
    await expect(frame.locator("#to")).toHaveValue("120");
    await expect(frame.locator("#step")).toHaveValue("10");
  });
});

// ---------- Online video (Video Loop Practice until 12 December 2026) ----------

// The friction pass (6 December 2026): one obvious first action, and nothing that can't do anything yet.
test("Video Loop Practice: the first screen is the link and Search YouTube, reps wait for a video; a pasted YouTube link shows the video, and the passage set under it is kept", async ({
  page,
}) => {
  await mockYouTubePlayer(page);
  const frame = await openTemplate(page);
  await aboveTheFold(frame.getByLabel("Video link"));
  await aboveTheFold(frame.getByRole("button", { name: "Search YouTube" }));
  // No Load or Show button: a pasted link loads by itself.
  await expect(frame.getByRole("button", { name: "Show video" })).toHaveCount(
    0,
  );
  await expect(frame.locator("#advanced")).not.toHaveAttribute("open", "");
  await expect(frame.getByLabel("Start (s)")).toBeHidden();
  await expect(frame.getByRole("button", { name: "Play passage" })).toHaveCount(
    0,
  );
  await expect(
    frame.getByRole("button", { name: "Use these times" }),
  ).toHaveCount(0);
  await expect(
    frame.getByRole("button", { name: "Clean rep (+1)" }),
  ).toBeDisabled();
  await expect(frame.locator("#why")).toHaveText("Load a video to count reps.");
  await expect(
    frame.getByRole("button", { name: "Reset count" }),
  ).toBeDisabled();

  // A plain YouTube link (users of the retired YouTube Passage Practice land here) loads by itself: no
  // Show video or Load press (video-paste-load.spec.ts checks the paste and the privacy rule).
  await frame.getByLabel("Video link").fill("https://youtu.be/M7lc1UVf-VE");
  await expect(frame.locator("#site")).toContainText("YouTube");
  await loadVideo(page, "YouTube");
  const player = page.frameLocator('iframe[title="YouTube practice video"]');
  await expect(player.getByLabel("Start (s)")).toBeVisible();
  await expect(
    frame.getByRole("button", { name: "Clean rep (+1)" }),
  ).toBeEnabled();
  await expect(frame.locator("#why")).toBeHidden();
  await expect(frame.locator("#message")).toContainText(
    "controls under the video",
  );

  // The player's own passage controls are the ones to use; the tool keeps what they set.
  await player.getByLabel("Start (s)").fill("4");
  await player.getByLabel("End (s)").fill("11");
  // By keyboard: a mouse click aimed while the player panel is still settling can land beside it.
  await player.getByRole("button", { name: "Play passage" }).press("Enter");
  await expect
    .poll(() =>
      toolRealm(page).evaluate("[lab.video.state.start, lab.video.state.end]"),
    )
    .toEqual([4, 11]);
  await expect(frame.locator("#start")).toHaveValue("4");
  await expect(frame.locator("#end")).toHaveValue("11");
  await expect
    .poll(() =>
      toolRealm(page).evaluate(
        // Loop a Passage keeps each mode in its own slot (round 3).
        "lab.load().then((s) => [s?.slots?.video?.link, s?.slots?.video?.start, s?.slots?.video?.end])",
      ),
    )
    .toEqual(["https://youtu.be/M7lc1UVf-VE", 4, 11]);

  await frame.getByRole("button", { name: "Clean rep (+1)" }).click();
  await expect(frame.locator("#reps")).toHaveText("1 / 10");
  await frame.getByRole("button", { name: "Reset count" }).click();
  await expect(frame.locator("#reps")).toHaveText("0 / 10");
});

// Replaces media.spec.ts "a TikTok video loops a passage the tool sets and counts passes": the passage
// now sits under Advanced and the player's own Play passage plays it.
test("a TikTok video loops a passage the tool sets and counts passes", async ({
  page,
}) => {
  const requests: string[] = [];
  await page.route("https://www.tiktok.com/player/v1/**", async (route) => {
    requests.push(route.request().url());
    await route.fulfill({ contentType: "text/html", body: TIKTOK_PLAYER });
  });
  const frame = await openTemplate(page);
  await frame.getByLabel("Video link").fill("https://vm.tiktok.com/ZMabc/");
  await expect(frame.locator("#message")).toContainText("short link");

  await frame.locator("#advanced summary").press("Enter");
  await frame.getByLabel("Start (s)").fill("3");
  await frame.getByLabel("End (s)").fill("7");
  await frame.getByLabel("Pause between repeats (s)").fill("0");
  await frame
    .getByLabel("Video link")
    .fill("https://www.tiktok.com/@scout2015/video/6718335390845095173");
  await expect(frame.locator("#site")).toContainText("TikTok");
  await expect(frame.locator("#site")).toContainText("no speed");

  // The link loads by itself (or, without a press in the tool just before, with the app's Load button).
  await loadVideo(page, "TikTok");
  const player = page.frameLocator('iframe[title="TikTok practice video"]');
  await expect(
    player
      .frameLocator('iframe[title="TikTok video"]')
      .getByText("Mock TikTok player"),
  ).toBeVisible();
  expect(requests[0]).toMatch(
    /^https:\/\/www\.tiktok\.com\/player\/v1\/6718335390845095173\?/,
  );
  await expect(player.getByLabel("Start (s)")).toHaveValue("3");
  await expect(player.getByLabel("End (s)")).toHaveValue("7");

  // TikTok obeys nothing until the musician presses play inside its player once; until then reps wait.
  await expect(player.locator("#status")).toContainText(
    "Press ▶ in the TikTok player once",
  );
  await expect(
    frame.getByRole("button", { name: "Clean rep (+1)" }),
  ).toBeDisabled();
  const tiktokFrame = player.frameLocator('iframe[title="TikTok video"]');
  // By keyboard: two frames deep, a mouse click aimed while the player is still settling can land
  // beside the button, and then no click reaches it at all.
  await tiktokFrame.getByRole("button", { name: "Play" }).press("Enter");
  await expect(player.locator("#status")).toHaveText("");
  await expect(player.locator("#rate-label")).toBeHidden();
  await expect(
    frame.getByRole("button", { name: "Clean rep (+1)" }),
  ).toBeEnabled();

  // The player's Play passage seeks to the start (by keyboard, as above).
  await player.getByRole("button", { name: "Play passage" }).press("Enter");
  await expect
    .poll(() =>
      page
        .frames()
        .some((f) => f.url().startsWith("https://www.tiktok.com/player/v1/")),
    )
    .toBe(true);
  const tiktok = page
    .frames()
    .find((f) => f.url().startsWith("https://www.tiktok.com/player/v1/"))!;
  await expect
    .poll(() => tiktok.evaluate("window.calls.map(([type]) => type)"))
    .toContain("play");
  await expect
    .poll(() =>
      tiktok.evaluate(
        "window.calls.filter(([type]) => type === 'seekTo').map(([, v]) => v)",
      ),
    )
    .toContain(3);

  // Reaching the end finishes a pass, which the tool hears and counts.
  await tiktok.evaluate("window.setTime(7.1)");
  await expect(frame.locator("#passes")).toHaveText("Passes heard: 1", {
    timeout: 4_000,
  });
  await expect(player.locator("#passes")).toHaveText("1 pass");
  await frame.getByRole("button", { name: "Clean rep (+1)" }).press("Enter");
  await expect(frame.locator("#reps")).toHaveText("1 / 10");
});

// Replaces media.spec.ts "a Facebook video plays through Facebook's SDK and starts at the passage".
test("a Facebook video plays through Facebook's SDK and starts at the passage", async ({
  page,
}) => {
  await page.route("https://connect.facebook.net/en_US/sdk.js", (route) =>
    route.fulfill({
      contentType: "application/javascript",
      body: `
    window.fbCalls = [];
    const listeners = {};
    const instance = {
      time: 0,
      play() { fbCalls.push(["play"]); (listeners.startedPlaying || []).forEach((f) => f()); },
      pause() { fbCalls.push(["pause"]); (listeners.paused || []).forEach((f) => f()); },
      seek(s) { this.time = s; fbCalls.push(["seek", s]); },
      getCurrentPosition() { return this.time; },
      getDuration() { return 60; },
      subscribe(name, fn) { (listeners[name] ||= []).push(fn); return { release() {} }; },
    };
    window.mockFacebook = instance;
    window.FB = {
      init() {
        const el = document.querySelector(".fb-video");
        window.fbHref = el.dataset.href;
        el.textContent = "Mock Facebook player";
        queueMicrotask(() => readyHandlers.forEach((f) => f({ type: "video", id: el.id, instance })));
      },
      Event: { subscribe(name, fn) { if (name === "xfbml.ready") readyHandlers.push(fn); } },
    };
    const readyHandlers = [];
    window.fbAsyncInit();
  `,
    }),
  );
  const frame = await openTemplate(page);
  await frame.locator("#advanced summary").press("Enter");
  await frame.getByLabel("Start (s)").fill("12");
  await frame
    .getByLabel("Video link")
    .fill("https://www.facebook.com/somepage/videos/10153231379946729/");
  await loadVideo(page, "Facebook");
  const player = page.frameLocator('iframe[title="Facebook practice video"]');
  await expect(player.getByText("Mock Facebook player")).toBeVisible();
  const facebook = page
    .frames()
    .find((f) => f.url().includes("/facebook.html"))!;
  expect(await facebook.evaluate("window.fbHref")).toBe(
    "https://www.facebook.com/somepage/videos/10153231379946729/",
  );
  await expect
    .poll(() => facebook.evaluate("window.fbCalls"))
    .toEqual([["seek", 12]]);
  // By keyboard, as above.
  await player.getByRole("button", { name: "Play passage" }).press("Enter");
  await expect
    .poll(() => facebook.evaluate("window.fbCalls.map(([name]) => name)"))
    .toContain("play");
});

// Replaces media.spec.ts "an Instagram reel is only shown, and the tool says so" (the tool has no Play passage now).
test("an Instagram reel is only shown, and the tool says so", async ({
  page,
}) => {
  const requests: string[] = [];
  await page.route("https://www.instagram.com/**", async (route) => {
    requests.push(route.request().url());
    await route.fulfill({
      contentType: "text/html",
      body: "<p>Mock Instagram post</p>",
    });
  });
  const frame = await openTemplate(page);
  await frame
    .getByLabel("Video link")
    .fill("https://www.instagram.com/reel/C1a2B3c4D5e/?igsh=x");
  await loadVideo(page, "Instagram");
  await expect(frame.locator("#message")).toContainText("own controls");
  const player = page.frameLocator('iframe[title="Instagram practice video"]');
  await expect(
    player
      .frameLocator('iframe[title="Instagram video"]')
      .getByText("Mock Instagram post"),
  ).toBeVisible();
  expect(requests).toEqual([
    "https://www.instagram.com/reel/C1a2B3c4D5e/embed/",
  ]);
  await expect(player.locator("#status")).toContainText(
    "Use the post's own controls",
  );
  // Counting by hand works once it's shown.
  await expect(
    frame.getByRole("button", { name: "Clean rep (+1)" }),
  ).toBeEnabled();
});

// The YouTube Riff & Solo Looper's features (9 December): Find a video, the speed ladder, Space and
// Undo, and saved passages.

test("Video Loop Practice: Search YouTube opens the search in one press; TikTok and the kind are under Advanced", async ({
  page,
  context,
}) => {
  await context.route("https://www.youtube.com/results**", (route) =>
    route.fulfill({ contentType: "text/html", body: "<p>Results</p>" }),
  );
  await context.route("https://www.tiktok.com/search**", (route) =>
    route.fulfill({ contentType: "text/html", body: "<p>Results</p>" }),
  );
  const frame = await openTemplate(page);
  await expect(
    frame.getByRole("button", { name: "Make search link" }),
  ).toHaveCount(0);
  await frame
    .getByLabel("Find a video: song, artist or technique")
    .fill("Superstition riff");
  await steady(page);
  let opened = context.waitForEvent("page");
  await frame.getByRole("button", { name: "Search YouTube" }).click();
  await expect(await opened).toHaveURL(
    "https://www.youtube.com/results?search_query=Superstition+riff+lesson",
  );
  await expect(frame.locator("#message")).toContainText("YouTube is open");
  // Nothing to copy when it opened.
  await expect(frame.getByLabel("Search link")).toBeHidden();

  await frame.locator("#advanced summary").press("Enter");
  await frame.getByLabel("Search on").selectOption("tiktok");
  await frame.getByLabel("Looking for").selectOption("slow");
  await steady(page);
  opened = context.waitForEvent("page");
  // Enter in the search box searches too.
  await frame
    .getByLabel("Find a video: song, artist or technique")
    .press("Enter");
  await expect(await opened).toHaveURL(
    "https://www.tiktok.com/search?q=Superstition+riff+slow+tutorial",
  );
  await expect(
    frame.getByRole("button", { name: "Search TikTok" }),
  ).toBeVisible();

  // A search pasted as the video link says what it is instead of failing.
  await frame
    .getByLabel("Video link")
    .fill("https://www.youtube.com/results?search_query=blues+riff");
  await expect(frame.locator("#message")).toContainText(
    "That's a YouTube search, not a video",
  );
});

test("Video Loop Practice: on YouTube the speed ladder climbs after clean reps; Space counts and Undo takes one back", async ({
  page,
}) => {
  await mockYouTubePlayer(page);
  const frame = await openTemplate(page);
  await frame.locator("#advanced summary").press("Enter");
  await frame.getByLabel("Starting speed (YouTube)").selectOption("0.75");
  await frame.getByLabel("Clean reps per speed step").fill("2");
  await frame.getByLabel("Clean reps per speed step").press("Tab");
  await frame.getByLabel("Video link").fill("https://youtu.be/M7lc1UVf-VE");
  await loadVideo(page, "YouTube");
  await expect(frame.locator("#ladder")).toHaveText("0.75×0.85×1×");
  await expect
    .poll(() => toolRealm(page).evaluate("lab.video.state.rate"))
    .toBe(0.75);

  const clean = frame.getByRole("button", { name: "Clean rep (+1)" });
  // By key: a click right after Playwright scrolls to a button can go to the page around the tool.
  await clean.press("Enter");
  await expect(frame.locator("#reps")).toHaveText("1 / 10");
  // Space counts a clean rep when nothing is being typed.
  await frame.locator("#reps").click();
  await page.keyboard.press("Space");
  await expect(frame.locator("#reps")).toHaveText("2 / 10");
  await expect(frame.locator("#speed-line")).toContainText("at 0.85×");
  await expect
    .poll(() => toolRealm(page).evaluate("lab.video.state.rate"))
    .not.toBe(0.75);

  await clean.press("Enter");
  await expect(frame.locator("#reps")).toHaveText("3 / 10");
  await frame.getByRole("button", { name: "Undo" }).press("Enter");
  await expect(frame.locator("#reps")).toHaveText("2 / 10");
  await expect(frame.getByRole("button", { name: "Undo" })).toBeDisabled();
});

// The key mapping and the in-field rule are unit-tested (templates/video-loop-practice.test.ts); this is the wiring.
test("Loop a Passage (Online video): [ and ] set the passage start and end where the video is", async ({
  page,
}) => {
  await mockYouTubePlayer(page);
  const frame = await openTemplate(page);
  await frame.getByLabel("Video link").fill("https://youtu.be/M7lc1UVf-VE");
  await loadVideo(page, "YouTube");
  await expect(
    frame.getByRole("button", { name: "Clean rep (+1)" }),
  ).toBeEnabled();
  await expect(frame.locator("#keys")).toContainText("[ and ]");
  await toolRealm(page).evaluate("lab.video.seek(30)");
  await expect
    .poll(() => toolRealm(page).evaluate("lab.video.state.time"))
    .toBe(30);
  await frame.locator("#reps").click();
  await page.keyboard.press("[");
  await toolRealm(page).evaluate("lab.video.seek(42.5)");
  await expect
    .poll(() => toolRealm(page).evaluate("lab.video.state.time"))
    .toBe(42.5);
  await page.keyboard.press("]");
  await expect
    .poll(() =>
      toolRealm(page).evaluate("[lab.video.state.start, lab.video.state.end]"),
    )
    .toEqual([30, 42.5]);
  await expect(frame.locator("#start")).toHaveValue("30");
  await expect(frame.locator("#end")).toHaveValue("42.5");
  // Not while typing in a field.
  await frame.getByLabel("Video link").press("[");
  await expect(frame.locator("#start")).toHaveValue("30");
});

test("Video Loop Practice: a saved passage comes back next time and opens in one click", async ({
  page,
}) => {
  await mockYouTubePlayer(page);
  let frame = await openTemplate(page);
  await frame.locator("#advanced summary").press("Enter");
  await frame.getByLabel("Start (s)").fill("65");
  await frame.getByLabel("End (s)").fill("72.5");
  await frame.getByLabel("Video link").fill("https://youtu.be/M7lc1UVf-VE");
  // The video loads by itself and the page moves as its panel appears: let it settle before clicking.
  await loadVideo(page, "YouTube");
  await frame.locator("#saved-card summary").press("Enter");
  await frame.getByLabel("Passage name").fill("Solo, bars 9–12");
  await steady(page);
  await frame.getByRole("button", { name: "Save passage" }).click();
  await expect(frame.locator("#saved")).toContainText(
    "Solo, bars 9–12 · 1:05.0–1:12.5",
  );
  await expect
    .poll(() =>
      toolRealm(page).evaluate(
        "lab.load().then((s) => s?.slots?.video?.passages?.length)",
      ),
    )
    .toBe(1);

  // Next time, on another video: the saved one is a click away.
  frame = await openTemplate(page);
  await frame
    .getByLabel("Video link")
    .fill("https://www.tiktok.com/@scout2015/video/6718335390845095173");
  await loadVideo(page, "TikTok");
  await frame.locator("#saved-card summary").press("Enter");
  await expect(frame.locator("#saved-card summary")).toHaveText(
    "Saved passages (1)",
  );
  await steady(page);
  await frame.getByRole("button", { name: "Open Solo, bars 9–12" }).click();
  await expect(frame.getByLabel("Video link")).toHaveValue(
    "https://youtu.be/M7lc1UVf-VE",
  );
  await expect(frame.getByLabel("Start (s)")).toHaveValue("65");
  // Opening it is the musician's choice of video: it loads with no Load press.
  await expect(
    page.locator('iframe[title="YouTube practice video"]'),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Load YouTube video" }),
  ).toHaveCount(0);
});

// A state phone-fit.spec.ts's sweep doesn't reach: the Saved card open and a search typed.
test("Video Loop Practice fits a phone: the search row and the count card don't scroll sideways", async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/templates/video-loop-practice/edit");
  await expect(status(page)).toHaveText("running");
  const frame = toolFrame(page);
  await frame
    .getByLabel("Find a video: song, artist or technique")
    .fill("Hotel California solo");
  await expect(
    frame.getByRole("button", { name: "Search YouTube" }),
  ).toBeVisible();
  await frame.locator("#saved-card summary").press("Enter");
  await expect(
    frame.getByRole("button", { name: "Save passage" }),
  ).toBeVisible();
  expect(
    await frame
      .locator("html")
      .evaluate((html) => html.scrollWidth <= html.clientWidth),
  ).toBe(true);
});

// ---------- My recording (Transcribe by Ear until 12 December 2026; it held the Speed Trainer for Your
// Recordings from 6 December 2026, and Song Chord Map's Find the chords from 10 December 2026) ----------

test("My recording: Record yourself and Open a recording come first, and the practice controls and Find the chords show only once a recording is open", async ({
  page,
}) => {
  const frame = await openRecording(page, await openTemplate(page));
  const open = frame.getByRole("button", { name: "Open a recording" });
  await aboveTheFold(open);
  // Play it, get the chords (Task 11): recording yourself leads, opening a file sits beside it.
  const record = frame.getByRole("button", { name: "Record yourself" });
  await aboveTheFold(record);
  await expect(record).toHaveClass(/lab-primary/);
  await expect(
    frame.getByRole("button", { name: "Find the chords" }),
  ).toBeHidden();
  for (const hidden of [
    "#work",
    "#find",
    "#advanced",
    "lab-keyboard",
    "#notes",
  ])
    await expect(frame.locator(hidden)).toBeHidden();
  await expect(frame.getByRole("button", { name: "Play" })).toBeHidden();

  await open.press("Enter");
  const panel = page.getByTestId("media-panel");
  await page.getByTestId("media-panel-file").setInputFiles({
    name: "chorus.wav",
    mimeType: "audio/wav",
    buffer: songChordDemo(),
  });
  await expect(
    frame.getByRole("button", { name: "Find the chords" }),
  ).toBeEnabled();
  await expect(frame.locator("#file")).toHaveText("chorus.wav");
  // Nothing found yet: no empty chart, lane or status line.
  await expect(frame.locator("#timeline")).toBeHidden();
  await expect(frame.locator("#changes")).toBeHidden();
  await expect(frame.locator("#chart")).toBeHidden();

  await expect(open).toBeHidden();
  await expect(frame.getByRole("button", { name: "Play" })).toBeVisible();
  await expect(frame.getByLabel("Speed up each pass")).not.toBeChecked();
  await expect(frame.locator("#speed")).toHaveText("75%");
  await expect(frame.locator("#advanced")).toBeVisible();
  await expect(frame.locator("#advanced")).not.toHaveAttribute("open");
  await expect(frame.getByLabel("Speed up to (%)")).toBeHidden();
  // The player above has Speed, Transpose and Hear; the tool doesn't repeat them.
  for (const label of ["Transpose", "Hear", "Mirror"])
    await expect(frame.getByLabel(label, { exact: true })).toHaveCount(0);
  await expect(frame.getByRole("combobox")).toHaveCount(0);
  await expect(panel.getByLabel("Speed")).toHaveValue("0.75");

  // Play becomes Stop, and Stop stops it.
  await frame.getByRole("button", { name: "Play" }).click();
  await expect(frame.getByRole("button", { name: "Stop" })).toBeVisible();
  await expect
    .poll(() => toolRealm(page).evaluate("lab.media.state.playing"))
    .toBe(true);
  await frame.getByRole("button", { name: "Stop" }).click();
  await expect(frame.getByRole("button", { name: "Play" })).toBeVisible();
  await expect
    .poll(() => toolRealm(page).evaluate("lab.media.state.playing"))
    .toBe(false);
});

// Adapted from media.spec.ts "the transcribing template marks a phrase and loops it slowed down".
test("the transcribing template marks a phrase and loops it slowed down", async ({
  page,
}) => {
  const { frame, panel } = await openFile(page, "solo.wav");
  await toolRealm(page).evaluate("lab.media.seek(1.2)");
  await expect
    .poll(() => toolRealm(page).evaluate("lab.media.state.time"))
    .toBe(1.2);
  // By keyboard: the page scrolls to these, and a click can land on the frame's old picture (docs/gotchas/testing.md).
  await frame.getByRole("button", { name: "Add marker" }).press("Enter");
  await expect(frame.locator("#markers li")).toHaveCount(1);
  await frame.locator("#markers button.phrase").first().press("Enter");
  await expect(frame.locator("#status")).toContainText(
    "Looping Phrase 1 at 75%",
  );
  await expect(frame.locator("#markers button.phrase").first()).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(panel.getByLabel("Speed")).toHaveValue("0.75");
  // The phrase runs from its marker to the end of the file (there's no next marker).
  await expect
    .poll(() =>
      toolRealm(page).evaluate("[lab.media.state.start, lab.media.state.loop]"),
    )
    .toEqual([1.2, true]);
  await expect(frame.getByRole("button", { name: "Stop" })).toBeVisible();
});

// The second half adapted from media.spec.ts "the musician's own file plays in the app's player and the speed
// trainer speeds up each pass".
test("My recording from the keyboard: [ ] set the loop, arrows and , . move, M marks, 1 loops a phrase, - slows, the − + nudges fine-tune the ends; the file plays in the app's player and speeds up each pass", async ({
  page,
}) => {
  test.setTimeout(60_000);
  const { frame, panel } = await openFile(page, "keys.wav");
  const media = (expr: string) => toolRealm(page).evaluate(expr);
  await media("lab.media.seek(1)");
  await expect.poll(() => media("lab.media.state.time")).toBe(1);
  // Keys pressed on a button (not a field) reach the page; a click aimed while the player panel is
  // still settling can land beside the tool, so the key goes to the focused Play button instead.
  const key = (name: string) =>
    frame.getByRole("button", { name: /^(Play|Stop)$/ }).press(name);
  await key("[");
  await expect.poll(() => media("lab.media.state.start")).toBe(1);
  await expect(frame.locator("#loop-start")).toHaveText("0:01.00");
  await key("ArrowRight");
  await expect.poll(() => media("lab.media.state.time")).toBe(3);
  await key(",");
  await expect
    .poll(() => media("Math.round(lab.media.state.time * 10) / 10"))
    .toBe(2.9);
  await key("]");
  await expect
    .poll(() => media("[lab.media.state.start, lab.media.state.end]"))
    .toEqual([1, 2.9]);
  await expect(frame.locator("#loop-end")).toHaveText("0:02.90");

  // The nudges: 0.05 s a press.
  await frame.getByRole("button", { name: "Loop start later" }).click();
  await expect.poll(() => media("lab.media.state.start")).toBe(1.05);
  await frame.getByRole("button", { name: "Loop end earlier" }).click();
  await expect.poll(() => media("lab.media.state.end")).toBe(2.85);
  await expect(frame.locator("#loop-start")).toHaveText("0:01.05");
  await expect(frame.locator("#loop-end")).toHaveText("0:02.85");
  for (const name of [
    "Loop start earlier",
    "Loop start later",
    "Loop end earlier",
    "Loop end later",
  ])
    await expect(
      frame.getByRole("button", { name, exact: true }),
    ).toBeVisible();

  // - slows by 5%.
  await key("-");
  await expect(frame.locator("#speed")).toHaveText("70%");
  await key("=");
  await expect(frame.locator("#speed")).toHaveText("75%");

  // The speed changes above also save. Start the marker setup in a fresh one-second
  // request window so the test's own seek doesn't take the eleventh slot.
  await page.waitForTimeout(1_001);
  // M adds a marker at the playhead; 1 loops that phrase and plays it.
  await media("lab.media.seek(2)");
  await expect.poll(() => media("lab.media.state.time")).toBe(2);
  // The app answers ten requests a second (each speed change also saves), so M may need a second press.
  await expect(async () => {
    await key("m");
    await expect(frame.locator("#markers li")).toHaveCount(1, {
      timeout: 1_000,
    });
  }).toPass();
  await expect(async () => {
    await key("1");
    await expect
      .poll(() => media("[lab.media.state.start, lab.media.state.playing]"), {
        timeout: 1_000,
      })
      .toEqual([2, true]);
  }).toPass();
  await expect(frame.locator("#markers button.phrase").first()).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(frame.getByRole("button", { name: "Stop" })).toBeVisible();
  await frame.getByRole("button", { name: "Stop" }).click();
  await expect(frame.getByRole("button", { name: "Play" })).toBeVisible();

  // Not while typing: [ in the notes is just text.
  await frame.locator("#notes").fill("A");
  await frame.locator("#notes").press("[");
  await expect(frame.locator("#notes")).toHaveValue("A[");
  await expect.poll(() => media("lab.media.state.start")).toBe(2);

  // The file plays in the app's player, and the speed trainer speeds up each pass.
  await expect(panel.getByRole("slider", { name: "Position" })).toBeVisible();
  // Peaks reached the tool, so it can draw its own waveform.
  await expect
    .poll(() => toolRealm(page).evaluate("lab.media.peaks.length"))
    .toBeGreaterThan(100);

  // Start slower than the default, in the player above.
  await panel.getByLabel("Speed").selectOption("0.6");
  await expect(frame.locator("#speed")).toHaveText("60%");
  await toolRealm(page).evaluate(
    "lab.media.set({ start: 0, end: 0.6, gap: 0 })",
  );
  await frame.getByLabel("Speed up each pass").check();
  await frame.getByRole("button", { name: "Play" }).click();
  await expect(frame.locator("#status")).toHaveText(
    /Speeding up from 60% to 100%/,
  );
  await expect(panel).toContainText("Speed trainer: 60% → 100%, +5% a pass");
  // Each pass (0.6 s of audio at 60–70%) finishes in about a second and raises the speed by 5%.
  await expect(frame.locator("#speed")).toHaveText(/6[5-9]%|7\d%/, {
    timeout: 6_000,
  });
  await expect
    .poll(() => toolRealm(page).evaluate("lab.media.state.passes"), {
      timeout: 6_000,
    })
    .toBeGreaterThan(0);
  await expect(frame.locator("#best")).toHaveText(/\d+%/);
  await frame.getByRole("button", { name: "Stop" }).click();
  await expect(panel).not.toContainText("Speed trainer");
  // Back at the start speed for the next run up.
  await expect(frame.locator("#speed")).toHaveText("60%");
  await expect(panel.getByLabel("Speed")).toHaveValue("0.6");

  // The target and step are under Advanced.
  await frame.locator("#advanced summary").press("Enter");
  await frame.getByLabel("Speed up to (%)").fill("80");
  await frame.getByLabel("Speed-up per pass (%)").fill("10");
  await frame.getByLabel("Speed-up per pass (%)").dispatchEvent("change");
  // By keyboard: Advanced has just opened and the frame is still growing, so a click can land beside Play.
  await frame.getByRole("button", { name: "Play" }).press("Enter");
  await expect(panel).toContainText("Speed trainer: 60% → 80%, +10% a pass");
  await frame.getByRole("button", { name: "Stop" }).click();
});

// Adapted from media.spec.ts "markers belong to the recording: a tool adds them, the panel shows, renames and loops them,
// and another tool sees them" (the tool no longer renames: the player above does; the other tool is a small media tool of its own,
// since Song Chord Map was merged into Transcribe by Ear on 10 December 2026).
test("markers belong to the recording: a tool adds them, the panel shows, renames and loops them, and another tool sees them", async ({
  page,
}) => {
  const { frame, panel } = await openFile(page, "tune.wav");
  const markers = panel.getByTestId("markers");
  await expect(markers).toContainText("Mark the intro");

  await toolRealm(page).evaluate("lab.media.seek(1)");
  await expect
    .poll(() => toolRealm(page).evaluate("lab.media.state.time"))
    .toBe(1);
  await frame.getByRole("button", { name: "Add marker" }).press("Enter");
  await toolRealm(page).evaluate('lab.media.addMarker("Ending", 3)');
  await expect(panel.getByTestId("marker-tick")).toHaveCount(2);
  await expect(
    markers.getByRole("button", { name: /^Jump to Phrase 1 at 0:01\.0/ }),
  ).toBeVisible();
  await expect(frame.locator("#markers li")).toHaveCount(2);

  // Renamed in the panel; the tool hears it.
  await markers.getByRole("button", { name: "Rename Phrase 1" }).click();
  await markers.getByLabel("New name for Phrase 1").fill("Head");
  await markers.getByLabel("New name for Phrase 1").press("Enter");
  await expect(frame.locator("#markers button.phrase").first()).toContainText(
    "Head",
  );

  // The panel's Loop button loops from one marker to the next.
  await markers.getByRole("button", { name: "Loop Head to Ending" }).click();
  await expect(panel).toContainText("0:01.0 – 0:03.0");
  await expect
    .poll(() =>
      toolRealm(page).evaluate(
        "[lab.media.state.start, lab.media.state.end, lab.media.state.loop]",
      ),
    )
    .toEqual([1, 3, true]);
  await toolRealm(page).evaluate("lab.media.pause()");
  // A tool's named loop, by marker name, to the end of the file.
  await toolRealm(page).evaluate('lab.media.loopBetween("ending")');
  await expect
    .poll(() => toolRealm(page).evaluate("lab.media.state.start"))
    .toBe(3);
  await expect
    .poll(() =>
      toolRealm(page).evaluate(
        "lab.media.state.end - lab.media.state.duration",
      ),
    )
    .toBeCloseTo(0, 2);
  // Jumping goes to the marker.
  await markers.getByRole("button", { name: /^Jump to Head/ }).click();
  await expect
    .poll(() => toolRealm(page).evaluate("lab.media.state.time"))
    .toBeCloseTo(1, 1);

  // Another tool opening the same file finds the markers there.
  await runTool(
    page,
    toolFile(
      "other-media-tool",
      `<button id="open">Open a recording</button><script>document.getElementById("open").onclick = () => lab.media.offer({ prompt: "Open", kind: "any" });</script>`,
      { permissions: ["media"] },
    ),
  );
  await toolFrame(page)
    .getByRole("button", { name: "Open a recording" })
    .press("Enter");
  await page
    .getByTestId("media-panel-file")
    .setInputFiles({ name: "tune.wav", mimeType: "audio/wav", buffer: wav() });
  await expect
    .poll(() =>
      toolRealm(page).evaluate(
        "lab.media.markers.map((m) => [m.name, m.time])",
      ),
    )
    .toEqual([
      ["Head", 1],
      ["Ending", 3],
    ]);
  // One batched request replaces them all; removing works by name.
  await toolRealm(page).evaluate(
    'lab.media.set({ markers: [{ time: 0.5, name: "Count-in" }, { time: 2, name: "B" }] })',
  );
  await expect(page.getByTestId("marker-tick")).toHaveCount(2);
  await toolRealm(page).evaluate('lab.media.removeMarker("B")');
  await expect
    .poll(() =>
      toolRealm(page).evaluate("lab.media.markers.map((m) => m.name)"),
    )
    .toEqual(["Count-in"]);
  // A different file has its own (none).
  await page
    .getByTestId("media-panel-file")
    .setInputFiles({ name: "other.wav", mimeType: "audio/wav", buffer: wav() });
  await expect
    .poll(() => toolRealm(page).evaluate("lab.media.state.name"))
    .toBe("other.wav");
  await expect
    .poll(() => toolRealm(page).evaluate("lab.media.markers.length"))
    .toBe(0);
});
