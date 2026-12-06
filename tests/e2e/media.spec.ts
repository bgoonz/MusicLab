import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { expect, test, type Page } from "@playwright/test";
import { songChordDemo } from "../../scripts/song-chord-demo";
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

test("Song Chord Map hears a progression, follows a seek, and shifts the chart with the music", async ({ page }) => {
  test.setTimeout(150_000);
  const frame = await openTemplate(page, "song-chord-map");
  await frame.getByRole("button", { name: "Open a recording" }).click();
  await page.getByTestId("media-panel-file").setInputFiles({ name: "chorus.wav", mimeType: "audio/wav", buffer: songChordDemo() });
  // The frame resizes as the file opens, so press the button from the keyboard.
  await expect(frame.locator("#find")).toBeEnabled();
  await frame.getByRole("button", { name: "Find chords" }).press("Enter");
  await expect(frame.locator("#find")).toBeEnabled({ timeout: 120_000 });
  await expect(frame.locator("#status")).toContainText("Play to follow");
  const changes = frame.locator("#changes button");
  await expect(changes).toHaveText([/^C0:/, /^Am0:/, /^F0:/, /^G0:/]);
  await changes.nth(1).click();
  await expect(changes.nth(1)).toHaveAttribute("aria-current", "true");
  await toolRealm(page).evaluate("lab.media.setTranspose(2)");
  await expect(changes).toHaveText([/^D0:/, /^Bm0:/, /^G0:/, /^A0:/]);
  await toolRealm(page).evaluate("lab.media.setRange(4, 6)");
  await expect(changes).toHaveCount(0);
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
  await expect(frame.locator("#status")).toContainText("Looping Phrase 1 at 75%");
  await expect(panel.getByLabel("Speed")).toHaveValue("0.75");
  // The phrase runs from its marker to the end of the file (there's no next marker).
  await expect.poll(() => toolRealm(page).evaluate("[lab.media.state.start, lab.media.state.loop]")).toEqual([1.2, true]);
});

test("Transcribe by Ear guesses the notes in the open recording (Basic Pitch, in the app)", async ({ page }) => {
  // The model runs on the CPU here, slowly when many browsers share it.
  test.setTimeout(150_000);
  const frame = await openTemplate(page, "transcribe-helper");
  await frame.getByRole("button", { name: "Open a recording" }).click();
  const panel = page.getByTestId("media-panel");
  const wav = fileURLToPath(new URL("../../.cache/test-audio/a4-bursts.wav", import.meta.url));
  await panel.getByTestId("media-panel-file").setInputFiles({ name: "solo.wav", mimeType: "audio/wav", buffer: readFileSync(wav) });
  await expect(frame.locator("#file")).toHaveText("solo.wav");
  await frame.getByRole("button", { name: "Guess the notes" }).press("Enter");
  await expect(frame.locator("#guess-main")).toContainText("A4", { timeout: 120_000 });
  await expect(frame.locator("#guess-detail")).toContainText("lit on the keyboard");
  await frame.getByRole("button", { name: "Add to my notes" }).press("Enter");
  await expect(frame.locator("#notes")).toHaveValue(/A4/);
  // Asked directly, with a range in the file's seconds.
  const notes = await toolRealm(page).evaluate("lab.media.transcribe({ from: 0, to: 1 }).then((t) => t.notes.every((n) => n.time < 1.1))");
  expect(notes).toBe(true);
});

test("markers belong to the recording: a tool adds them, the panel shows, renames and loops them, and another tool sees them", async ({ page }) => {
  const wav = readFileSync(fileURLToPath(new URL("../../.cache/test-audio/a4-bursts.wav", import.meta.url)));
  const frame = await openTemplate(page, "transcribe-helper");
  await frame.getByRole("button", { name: "Open a recording" }).click();
  const panel = page.getByTestId("media-panel");
  await panel.getByTestId("media-panel-file").setInputFiles({ name: "tune.wav", mimeType: "audio/wav", buffer: wav });
  await expect(frame.locator("#file")).toHaveText("tune.wav");
  const markers = panel.getByTestId("markers");
  await expect(markers).toContainText("Mark the intro");

  await toolRealm(page).evaluate("lab.media.seek(1)");
  await frame.getByRole("button", { name: "Add marker" }).click();
  await toolRealm(page).evaluate('lab.media.addMarker("Ending", 3)');
  await expect(panel.getByTestId("marker-tick")).toHaveCount(2);
  await expect(markers.getByRole("button", { name: /^Jump to Phrase 1 at 0:01\.0/ })).toBeVisible();
  await expect(frame.locator("#markers li")).toHaveCount(2);

  // Renamed in the panel; the tool hears it.
  await markers.getByRole("button", { name: "Rename Phrase 1" }).click();
  await markers.getByLabel("New name for Phrase 1").fill("Head");
  await markers.getByLabel("New name for Phrase 1").press("Enter");
  await expect(frame.getByLabel("Name of phrase 1")).toHaveValue("Head");

  // The panel's Loop button loops from one marker to the next.
  await markers.getByRole("button", { name: "Loop Head to Ending" }).click();
  await expect(panel).toContainText("0:01.0 – 0:03.0");
  await expect.poll(() => toolRealm(page).evaluate("[lab.media.state.start, lab.media.state.end, lab.media.state.loop]")).toEqual([1, 3, true]);
  await toolRealm(page).evaluate("lab.media.pause()");
  // A tool's named loop, by marker name, to the end of the file.
  await toolRealm(page).evaluate('lab.media.loopBetween("ending")');
  await expect.poll(() => toolRealm(page).evaluate("lab.media.state.start")).toBe(3);
  await expect.poll(() => toolRealm(page).evaluate("lab.media.state.end - lab.media.state.duration")).toBeCloseTo(0, 2);
  // Jumping goes to the marker.
  await markers.getByRole("button", { name: /^Jump to Head/ }).click();
  await expect.poll(() => toolRealm(page).evaluate("lab.media.state.time")).toBeCloseTo(1, 1);

  // Another tool opening the same file finds the markers there.
  const other = await openTemplate(page, "media-speed-trainer");
  await other.getByRole("button", { name: "Open a file" }).click();
  await page.getByTestId("media-panel").getByTestId("media-panel-file").setInputFiles({ name: "tune.wav", mimeType: "audio/wav", buffer: wav });
  await expect.poll(() => toolRealm(page).evaluate("lab.media.markers.map((m) => [m.name, m.time])")).toEqual([["Head", 1], ["Ending", 3]]);
  // One batched request replaces them all; removing works by name.
  await toolRealm(page).evaluate('lab.media.set({ markers: [{ time: 0.5, name: "Count-in" }, { time: 2, name: "B" }] })');
  await expect(page.getByTestId("marker-tick")).toHaveCount(2);
  await toolRealm(page).evaluate('lab.media.removeMarker("B")');
  await expect.poll(() => toolRealm(page).evaluate("lab.media.markers.map((m) => m.name)")).toEqual(["Count-in"]);
  // A different file has its own (none).
  await page.getByTestId("media-panel").getByTestId("media-panel-file").setInputFiles({ name: "other.wav", mimeType: "audio/wav", buffer: wav });
  await expect.poll(() => toolRealm(page).evaluate("lab.media.state.name")).toBe("other.wav");
  await expect.poll(() => toolRealm(page).evaluate("lab.media.markers.length")).toBe(0);
});

test("video markers are kept per video, set before loading, and loop through the site's player", async ({ page }) => {
  await page.route("https://www.tiktok.com/player/v1/**", (route) => route.fulfill({ contentType: "text/html", body: TIKTOK_PLAYER }));
  const link = "https://www.tiktok.com/@scout2015/video/6718335390845095173";
  let frame = await openTemplate(page, "video-loop-practice");
  await frame.getByLabel("Video link").fill(link);
  await frame.getByRole("button", { name: "Show video" }).click();
  const panel = page.getByTestId("video-panel");
  await expect(page.getByRole("button", { name: "Load TikTok video" })).toBeVisible();

  // Markers can be set up before the musician loads the player (one batched request).
  await toolRealm(page).evaluate('lab.video.set({ markers: [{ time: 10, name: "Chorus" }, { time: 2, name: "Riff" }] })');
  const markers = panel.getByTestId("markers");
  await expect(markers.getByRole("button", { name: /^Jump to Riff/ })).toBeDisabled();
  await expect.poll(() => toolRealm(page).evaluate("lab.video.markers.map((m) => m.name)")).toEqual(["Riff", "Chorus"]);

  await page.getByRole("button", { name: "Load TikTok video" }).click();
  const player = page.frameLocator('iframe[title="TikTok practice video"]');
  await player.frameLocator('iframe[title="TikTok video"]').getByRole("button", { name: "Play" }).click();
  await expect(player.locator("#status")).toHaveText("");
  const tiktok = page.frames().find((f) => f.url().startsWith("https://www.tiktok.com/player/v1/"))!;

  // The panel's Loop: Riff to Chorus, then play from Riff.
  await markers.getByRole("button", { name: "Loop Riff to Chorus" }).click();
  await expect(player.getByLabel("Start (s)")).toHaveValue("2");
  await expect(player.getByLabel("End (s)")).toHaveValue("10");
  await expect.poll(() => tiktok.evaluate("window.calls.filter(([type]) => type === 'seekTo').map(([, v]) => v)")).toContain(2);
  await expect.poll(() => toolRealm(page).evaluate("[lab.video.state.start, lab.video.state.end, lab.video.state.loop]")).toEqual([2, 10, true]);

  // The tool's named loop from the last marker runs to the end of the video.
  await toolRealm(page).evaluate('lab.video.loopBetween("Chorus")');
  await expect(player.getByLabel("Start (s)")).toHaveValue("10");
  await expect(player.getByLabel("End (s)")).toHaveValue("");

  // Adding in the panel marks where the video is.
  await tiktok.evaluate("window.setTime(5)");
  await expect.poll(() => toolRealm(page).evaluate("lab.video.state.time")).toBe(5);
  await markers.getByRole("button", { name: "Add marker" }).click();
  await expect.poll(() => toolRealm(page).evaluate("lab.video.markers.map((m) => [m.name, m.time])")).toEqual([["Riff", 2], ["Marker 3", 5], ["Chorus", 10]]);
  await toolRealm(page).evaluate('lab.video.renameMarker("Marker 3", "Bridge")');
  await expect(markers.getByRole("button", { name: /^Jump to Bridge/ })).toBeVisible();

  // The same video, opened again later, still has them.
  frame = await openTemplate(page, "video-loop-practice");
  await frame.getByLabel("Video link").fill(link);
  await frame.getByRole("button", { name: "Show video" }).click();
  await expect.poll(() => toolRealm(page).evaluate("lab.video.markers.map((m) => m.name)")).toEqual(["Riff", "Bridge", "Chorus"]);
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
