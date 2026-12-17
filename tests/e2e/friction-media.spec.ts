import { expect, test, type Locator, type Page } from "@playwright/test";
import { songChordDemo } from "../../scripts/song-chord-demo";
import { mockYouTubePlayer, status, toolFrame } from "./helpers";

// A press on Open opens the file chooser at once (lab.media.offer, Song Studio 2). Intercepting it keeps
// headless Chromium from cancelling it, which would close the player before the test sets its file.
test.beforeEach(({ page }) => {
  page.on("filechooser", () => {});
});

// The friction pass on the media templates (6 December 2026): Score Player, Video Loop Practice and
// Song Chord Map (now Transcribe by Ear's Find the chords) each show one obvious first action, and nothing
// that can't do anything yet.

async function openTemplate(page: Page, file: string) {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto(`/templates/${file}/edit`);
  await expect(status(page)).toHaveText("running");
  return toolFrame(page);
}

/** Loop a Passage in My recording (Transcribe by Ear until 12 December 2026, template reduction round 3). */
async function openRecording(page: Page) {
  const frame = await openTemplate(page, "video-loop-practice");
  const mode = frame.locator('[data-switch="recording"]');
  await mode.press("Enter");
  await expect(mode).toHaveAttribute("aria-pressed", "true");
  return frame;
}

/** The tool's own frame, for calling lab.* directly. */
const toolRealm = (page: Page) =>
  page.frames().find((f) => f.url().includes("/run.html"))!;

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

// ---------- Score Player ----------

test("Score Player: Try a sample score plays without a file of your own", async ({
  page,
}) => {
  const frame = await openTemplate(page, "score-player");
  const sample = frame.getByRole("button", { name: "Try a sample score" });
  await aboveTheFold(sample);
  await expect(
    frame.getByRole("button", { name: "Open a score" }),
  ).toBeVisible();

  await sample.press("Enter");
  const sheet = frame.locator("lab-sheet");
  await expect(sheet.locator("svg").first()).toBeVisible({ timeout: 20_000 });
  await expect(frame.locator("#note")).toContainText(
    "Ode to Joy (sample): 8 bars, 2 parts",
  );
  await expect(sample).toBeHidden();
  // Two staves: the line under the score says a click shows one alone.
  await expect(frame.locator("#staveHint")).toHaveText(
    "Click a stave to show just that one. Every part still plays.",
  );
  // Two parts, so either can be muted.
  await expect(
    sheet.locator('[aria-label="Parts that play"] input'),
  ).toHaveCount(2);

  await sheet.getByRole("button", { name: "Play" }).press("Enter");
  await expect(sheet).toHaveAttribute("playing", "");
  await sheet.getByRole("button", { name: "Stop" }).press("Enter");
  await expect(sheet).not.toHaveAttribute("playing", "");
  // The sample isn't kept as the musician's own score.
  expect(
    await toolRealm(page).evaluate(
      "lab.memory('scores').list().then((items) => items.length)",
    ),
  ).toBe(0);
  await expect(frame.locator("#library")).toBeHidden();
});

test("Score Player: no sideways scrolling on a phone before a score is open", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/templates/score-player/edit");
  await expect(status(page)).toHaveText("running");
  const frame = toolFrame(page);
  await expect(
    frame.getByRole("button", { name: "Try a sample score" }),
  ).toBeVisible();
  expect(
    await frame
      .locator("html")
      .evaluate((html) => html.scrollWidth <= innerWidth),
  ).toBe(true);
});

// ---------- Video Loop Practice ----------

test("Video Loop Practice: the first screen is the link and Search YouTube; reps wait for a video", async ({
  page,
}) => {
  const frame = await openTemplate(page, "video-loop-practice");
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
});

test("Video Loop Practice: a pasted YouTube link shows the video, and the passage set under it is kept", async ({
  page,
}) => {
  await mockYouTubePlayer(page);
  const frame = await openTemplate(page, "video-loop-practice");
  await expect(
    frame.getByRole("button", { name: "Clean rep (+1)" }),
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
  const frame = await openTemplate(page, "video-loop-practice");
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
  const frame = await openTemplate(page, "video-loop-practice");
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
  const frame = await openTemplate(page, "video-loop-practice");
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
  const frame = await openTemplate(page, "video-loop-practice");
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
  const frame = await openTemplate(page, "video-loop-practice");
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
  await steady(page);
  await clean.click();
  await expect(frame.locator("#reps")).toHaveText("1 / 10");
  // Space counts a clean rep when nothing is being typed.
  await frame.locator("#reps").click();
  await page.keyboard.press("Space");
  await expect(frame.locator("#reps")).toHaveText("2 / 10");
  await expect(frame.locator("#speed-line")).toContainText("at 0.85×");
  await expect
    .poll(() => toolRealm(page).evaluate("lab.video.state.rate"))
    .not.toBe(0.75);

  await steady(page);
  await clean.click();
  await expect(frame.locator("#reps")).toHaveText("3 / 10");
  await frame.getByRole("button", { name: "Undo" }).click();
  await expect(frame.locator("#reps")).toHaveText("2 / 10");
  await expect(frame.getByRole("button", { name: "Undo" })).toBeDisabled();
});

test("Loop a Passage (Online video): [ and ] set the passage start and end where the video is", async ({
  page,
}) => {
  await mockYouTubePlayer(page);
  const frame = await openTemplate(page, "video-loop-practice");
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
  let frame = await openTemplate(page, "video-loop-practice");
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
  frame = await openTemplate(page, "video-loop-practice");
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

// ---------- Find the chords (Song Chord Map, merged into Transcribe by Ear on 10 December 2026) ----------

test("Transcribe by Ear: Record yourself and Open a recording come first, then Find the chords once a file is open", async ({
  page,
}) => {
  const frame = await openRecording(page);
  const open = frame.getByRole("button", { name: "Open a recording" });
  await aboveTheFold(open);
  // Play it, get the chords (Task 11): recording yourself leads, opening a file sits beside it.
  const record = frame.getByRole("button", { name: "Record yourself" });
  await aboveTheFold(record);
  await expect(record).toHaveClass(/lab-primary/);
  await expect(
    frame.getByRole("button", { name: "Find the chords" }),
  ).toBeHidden();

  await open.press("Enter");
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
});
