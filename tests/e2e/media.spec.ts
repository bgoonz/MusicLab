import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { expect, test, type Page } from "@playwright/test";
import { runTool, status, toolFile, toolFrame } from "./helpers";

// lab.video (TikTok, Facebook, Instagram embeds) and lab.media (the musician's own files). The
// sites are replaced with small fakes that speak each site's documented embed protocol.

async function openTemplate(page: Page, file: string) {
  await page.goto(`/templates/${file}/edit`);
  await expect(status(page)).toHaveText("running");
  return toolFrame(page);
}

/** The tool's own frame, for calling lab.* directly. */
const toolRealm = (page: Page) => page.frames().find((f) => f.url().includes("/run.html"))!;

// Like the real player (checked 2 December 2026): only "[tea-sdk]ready" on load, and nothing obeyed
// until the person presses play inside it, which sends onPlayerReady.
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

test("a TikTok video loops a passage the tool sets and counts passes", async ({ page }) => {
  const requests: string[] = [];
  await page.route("https://www.tiktok.com/player/v1/**", async (route) => {
    requests.push(route.request().url());
    await route.fulfill({ contentType: "text/html", body: TIKTOK_PLAYER });
  });
  const frame = await openTemplate(page, "video-loop-practice");
  await frame.getByLabel("Video link").fill("https://vm.tiktok.com/ZMabc/");
  await frame.getByRole("button", { name: "Show video" }).click();
  await expect(frame.locator("#message")).toContainText("short link");

  await frame.getByLabel("Video link").fill("https://www.tiktok.com/@scout2015/video/6718335390845095173");
  await expect(frame.locator("#site")).toContainText("TikTok");
  await expect(frame.locator("#site")).toContainText("no speed");
  await frame.getByLabel("Start (s)").fill("3");
  await frame.getByLabel("End (s)").fill("7");
  await frame.getByLabel("Pause between repeats (s)").fill("0");
  await frame.getByRole("button", { name: "Show video" }).click();

  // Nothing connects to TikTok until the musician loads it.
  const load = page.getByRole("button", { name: "Load TikTok video" });
  await expect(load).toBeVisible();
  expect(requests).toEqual([]);
  await load.click();
  const player = page.frameLocator('iframe[title="TikTok practice video"]');
  await expect(player.frameLocator('iframe[title="TikTok video"]').getByText("Mock TikTok player")).toBeVisible();
  expect(requests[0]).toMatch(/^https:\/\/www\.tiktok\.com\/player\/v1\/6718335390845095173\?/);
  await expect(player.getByLabel("Start (s)")).toHaveValue("3");
  await expect(player.getByLabel("End (s)")).toHaveValue("7");

  // TikTok obeys nothing until the musician presses play inside its player once; the page says so.
  await expect(player.locator("#status")).toContainText("Press ▶ in the TikTok player once");
  const tiktokFrame = player.frameLocator('iframe[title="TikTok video"]');
  await tiktokFrame.getByRole("button", { name: "Play" }).click();
  await expect(player.locator("#status")).toHaveText("");
  await expect(player.locator("#rate-label")).toBeHidden();

  // From then on the tool drives the player: Play passage seeks to the start.
  await frame.getByRole("button", { name: "Play passage" }).click();
  const tiktok = page.frames().find((f) => f.url().startsWith("https://www.tiktok.com/player/v1/"))!;
  await expect.poll(() => tiktok.evaluate("window.calls.map(([type]) => type)")).toContain("play");
  await expect.poll(() => tiktok.evaluate("window.calls.filter(([type]) => type === 'seekTo').map(([, v]) => v)")).toContain(3);

  // Reaching the end finishes a pass, which the tool hears and counts.
  await tiktok.evaluate("window.setTime(7.1)");
  await expect(frame.locator("#passes")).toHaveText("Passes heard: 1", { timeout: 4_000 });
  await expect(player.locator("#passes")).toHaveText("1 pass");
  await frame.getByRole("button", { name: "Clean rep (+1)" }).click();
  await expect(frame.locator("#reps")).toHaveText("1 / 10");
});

test("a Facebook video plays through Facebook's SDK and starts at the passage", async ({ page }) => {
  await page.route("https://connect.facebook.net/en_US/sdk.js", (route) => route.fulfill({ contentType: "application/javascript", body: `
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
  ` }));
  const frame = await openTemplate(page, "video-loop-practice");
  await frame.getByLabel("Video link").fill("https://www.facebook.com/somepage/videos/10153231379946729/");
  await frame.getByLabel("Start (s)").fill("12");
  await frame.getByRole("button", { name: "Show video" }).click();
  await page.getByRole("button", { name: "Load Facebook video" }).click();
  const player = page.frameLocator('iframe[title="Facebook practice video"]');
  await expect(player.getByText("Mock Facebook player")).toBeVisible();
  const facebook = page.frames().find((f) => f.url().includes("/facebook.html"))!;
  expect(await facebook.evaluate("window.fbHref")).toBe("https://www.facebook.com/somepage/videos/10153231379946729/");
  await expect.poll(() => facebook.evaluate("window.fbCalls")).toEqual([["seek", 12]]);
  await frame.getByRole("button", { name: "Play passage" }).click();
  await expect.poll(() => facebook.evaluate("window.fbCalls.map(([name]) => name)")).toContain("play");
});

test("an Instagram reel is only shown, and the tool says so", async ({ page }) => {
  const requests: string[] = [];
  await page.route("https://www.instagram.com/**", async (route) => {
    requests.push(route.request().url());
    await route.fulfill({ contentType: "text/html", body: "<p>Mock Instagram post</p>" });
  });
  const frame = await openTemplate(page, "video-loop-practice");
  await frame.getByLabel("Video link").fill("https://www.instagram.com/reel/C1a2B3c4D5e/?igsh=x");
  await frame.getByRole("button", { name: "Show video" }).click();
  await expect(frame.locator("#message")).toContainText("doesn't let tools loop");
  await expect(frame.getByRole("button", { name: "Play passage" })).toBeDisabled();
  await page.getByRole("button", { name: "Load Instagram video" }).click();
  const player = page.frameLocator('iframe[title="Instagram practice video"]');
  await expect(player.frameLocator('iframe[title="Instagram video"]').getByText("Mock Instagram post")).toBeVisible();
  expect(requests).toEqual(["https://www.instagram.com/reel/C1a2B3c4D5e/embed/"]);
  await expect(player.locator("#status")).toContainText("Use the post's own controls");
});

test("the musician's own file plays in the app's player and the speed trainer speeds up each pass", async ({ page }) => {
  const frame = await openTemplate(page, "media-speed-trainer");
  await frame.getByRole("button", { name: "Open a file" }).click();
  const panel = page.getByTestId("media-panel");
  await expect(panel).toContainText("Open the song, lesson or video you're practicing");
  // The 4-second A4 test signal the microphone tests use.
  const wav = fileURLToPath(new URL("../../.cache/test-audio/a4-bursts.wav", import.meta.url));
  await panel.getByTestId("media-panel-file").setInputFiles({ name: "lick.wav", mimeType: "audio/wav", buffer: readFileSync(wav) });
  await expect(frame.locator("#file")).toHaveText("lick.wav · audio");
  await expect(panel.getByRole("slider", { name: "Position" })).toBeVisible();
  // Peaks reached the tool, so it can draw its own waveform.
  await expect.poll(() => toolRealm(page).evaluate("lab.media.peaks.length")).toBeGreaterThan(100);

  await frame.getByLabel("Transpose (semitones)").fill("-2");
  await frame.getByLabel("Transpose (semitones)").dispatchEvent("change");
  await expect(panel.getByLabel("Transpose")).toHaveValue("-2");
  await frame.locator("#focus").selectOption("low");
  await expect(panel.getByLabel("Hear")).toHaveValue("low");

  await toolRealm(page).evaluate("lab.media.setRange(0, 0.6)");
  await frame.getByLabel("Pause between passes (s)").fill("0");
  await frame.getByRole("button", { name: "Start training" }).click();
  await expect(frame.locator("#status")).toHaveText(/Training from 60% to 100%/);
  await expect(panel).toContainText("Speed trainer: 60% → 100%, +5% a pass");
  await expect(frame.locator("#speed")).toHaveText("60%");
  // Each pass (0.6 s of audio at 60–70%) finishes in about a second and raises the speed by 5%.
  await expect(frame.locator("#speed")).toHaveText(/6[5-9]%|7\d%/, { timeout: 6_000 });
  await expect.poll(() => toolRealm(page).evaluate("lab.media.state.passes"), { timeout: 6_000 }).toBeGreaterThan(0);
  await expect(frame.locator("#best")).toHaveText(/\d+%/);
  await frame.getByRole("button", { name: "Stop" }).click();
  await expect(panel).not.toContainText("Speed trainer");
});

test("the transcribing template marks a phrase and loops it slowed down", async ({ page }) => {
  const frame = await openTemplate(page, "transcribe-helper");
  await frame.getByRole("button", { name: "Open a recording" }).click();
  const panel = page.getByTestId("media-panel");
  const wav = fileURLToPath(new URL("../../.cache/test-audio/a4-bursts.wav", import.meta.url));
  await panel.getByTestId("media-panel-file").setInputFiles({ name: "solo.wav", mimeType: "audio/wav", buffer: readFileSync(wav) });
  await expect(frame.locator("#file")).toHaveText("solo.wav");
  await toolRealm(page).evaluate("lab.media.seek(1.2)");
  await frame.getByRole("button", { name: "Add marker" }).click();
  await expect(frame.locator("#markers li")).toHaveCount(1);
  await frame.locator("#markers button.phrase").first().click();
  await expect(frame.locator("#status")).toContainText("Looping phrase 1 at 75%");
  await expect(panel.getByLabel("Speed")).toHaveValue("0.75");
});

test("<lab-lanes source=\"media\"> follows the musician's file and seeks it on a tap", async ({ page }) => {
  await runTool(page, toolFile("lanes-media", `
    <button id="open">Open a file</button>
    <lab-lanes id="ln" source="media" seconds="4"></lab-lanes>
    <script>
      document.getElementById("ln").show([{ name: "Chords", items: [0, 1, 2, 3].map((t) => ({ time: t, text: "Bar " + (t + 1) })) }]);
      document.getElementById("open").onclick = () => lab.media.offer({ prompt: "Open the song" });
    </script>`, { permissions: ["media"] }));
  const frame = toolFrame(page);
  await frame.getByRole("button", { name: "Open a file" }).click();
  const panel = page.getByTestId("media-panel");
  const wav = fileURLToPath(new URL("../../.cache/test-audio/a4-bursts.wav", import.meta.url));
  await panel.getByTestId("media-panel-file").setInputFiles({ name: "song.wav", mimeType: "audio/wav", buffer: readFileSync(wav) });
  await expect.poll(() => toolRealm(page).evaluate("lab.media.state.loaded")).toBe(true);
  await expect(frame.locator('lab-lanes [aria-current="true"]')).toHaveText("Bar 1");
  // Playing moves the playhead through the bars.
  await toolRealm(page).evaluate("lab.media.play()");
  await expect(frame.locator('lab-lanes [aria-current="true"]')).toHaveText(/Bar [23]/, { timeout: 5_000 });
  await toolRealm(page).evaluate("lab.media.pause()");
  // Tapping a bar seeks the player there.
  await frame.getByRole("button", { name: "Bar 2, at 0:01" }).click();
  await expect.poll(() => toolRealm(page).evaluate("lab.media.state.time")).toBeCloseTo(1, 1);
  await expect(frame.locator('lab-lanes [aria-current="true"]')).toHaveText("Bar 2");
});
