import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { expect, test, type Page } from "@playwright/test";
import { songChordDemo } from "../../../../scripts/sounds/scores/song-chord-demo";
import { runTool, status, toolFile, toolFrame } from "../../helpers";

// A press on Open opens the file chooser at once (lab.media.offer, Song Studio 2). Intercepting it keeps
// headless Chromium from cancelling it, which would close the player before the test sets its file.
test.beforeEach(({ page }) => {
  page.on("filechooser", () => {});
});

// lab.video (TikTok, Facebook, Instagram embeds) and lab.media (the musician's own files). The
// sites are replaced with small fakes that speak each site's documented embed protocol.

async function openTemplate(page: Page, file: string) {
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

// Song Chord Map's chart, merged into Transcribe by Ear on 10 December 2026.
test("Transcribe by Ear finds the chords in a progression, follows a seek, and shifts the chart with the music", async ({
  page,
}) => {
  test.setTimeout(150_000);
  const frame = await openRecording(page);
  await frame.getByRole("button", { name: "Open a recording" }).press("Enter");
  await page.getByTestId("media-panel-file").setInputFiles({
    name: "chorus.wav",
    mimeType: "audio/wav",
    buffer: songChordDemo(),
  });
  // The frame resizes as the file opens, so press the button from the keyboard.
  const find = frame.getByRole("button", { name: "Find the chords" });
  await expect(find).toBeEnabled();
  await find.press("Enter");
  await expect(find).toBeEnabled({ timeout: 120_000 });
  await expect(frame.locator("#chord-status")).toContainText("play to follow");
  const changes = frame.locator("#changes button");
  await expect(changes).toHaveText([/^C0:/, /^Am0:/, /^F0:/, /^G0:/]);
  await changes.nth(1).press("Enter");
  await expect(changes.nth(1)).toHaveAttribute("aria-current", "true");
  await toolRealm(page).evaluate("lab.media.setTranspose(2)");
  await expect(changes).toHaveText([/^D0:/, /^Bm0:/, /^G0:/, /^A0:/]);
  // Another passage of the same recording keeps the chart: its times are the recording's.
  await toolRealm(page).evaluate("lab.media.setRange(4, 6)");
  await expect
    .poll(() => toolRealm(page).evaluate("lab.media.state.start"))
    .toBe(4);
  await expect(changes).toHaveText([/^D0:/, /^Bm0:/, /^G0:/, /^A0:/]);
});

test("Song Chord Map's old address opens Loop a Passage, and its redirect opens My recording, with an old routine's settings", async ({
  page,
}) => {
  const frame = await openTemplate(page, "song-chord-map");
  await expect(frame.locator('[data-switch="recording"]')).toBeVisible();
  // Where /practice/song-chord-map and /practice/transcribe-music-by-ear redirect (firebase.json): My
  // recording, Transcribe by Ear until 12 December 2026; here with an old routine's target (from
  // merge-round-3.spec.ts, template reduction round 3).
  await page.goto(
    `/practice/loop-tiktok-instagram-video?settings=${Buffer.from('{"source":"recording","to":90}').toString("base64url")}`,
  );
  await expect(
    toolFrame(page).getByRole("button", { name: "Open a recording" }),
  ).toBeVisible({ timeout: 20_000 });
  await expect(toolFrame(page).locator("#find-chords")).toBeAttached();
  await expect(toolFrame(page).locator("#to")).toHaveValue("90");
  expect(await toolRealm(page).evaluate("lab.settings.values.source")).toBe(
    "recording",
  );
});

test("Transcribe by Ear guesses the notes in the open recording (Basic Pitch, in the app)", async ({
  page,
}) => {
  // The model runs on the CPU here, slowly when many browsers share it.
  test.setTimeout(150_000);
  const frame = await openRecording(page);
  await frame.getByRole("button", { name: "Open a recording" }).click();
  const wav = fileURLToPath(
    new URL("../../../../.cache/test-audio/a4-bursts.wav", import.meta.url),
  );
  await page.getByTestId("media-panel-file").setInputFiles({
    name: "solo.wav",
    mimeType: "audio/wav",
    buffer: readFileSync(wav),
  });
  await expect(frame.locator("#file")).toHaveText("solo.wav");
  await frame.getByRole("button", { name: "Guess the notes" }).press("Enter");
  await expect(frame.locator("#guess-main")).toContainText("A4", {
    timeout: 120_000,
  });
  await expect(frame.locator("#guess-detail")).toContainText(
    "lit on the keyboard",
  );
  await frame.getByRole("button", { name: "Add to my notes" }).press("Enter");
  await expect(frame.locator("#notes")).toHaveValue(/A4/);
  // Asked directly, with a range in the file's seconds.
  const notes = await toolRealm(page).evaluate(
    "lab.media.transcribe({ from: 0, to: 1 }).then((t) => t.notes.every((n) => n.time < 1.1))",
  );
  expect(notes).toBe(true);
});

test("video markers are kept per video, set before loading, and loop through the site's player", async ({
  page,
}) => {
  await page.route("https://www.tiktok.com/player/v1/**", (route) =>
    route.fulfill({ contentType: "text/html", body: TIKTOK_PLAYER }),
  );
  const link = "https://www.tiktok.com/@scout2015/video/6718335390845095173";
  let frame = await openTemplate(page, "video-loop-practice");
  // Offered without typing in the tool, so the app waits for its Load button (a pasted link would load
  // straight away).
  await toolRealm(page).evaluate(`lab.video.show(${JSON.stringify(link)})`);
  const panel = page.getByTestId("video-panel");
  await expect(
    page.getByRole("button", { name: "Load TikTok video" }),
  ).toBeVisible();

  // Markers can be set up before the musician loads the player (one batched request).
  await toolRealm(page).evaluate(
    'lab.video.set({ markers: [{ time: 10, name: "Chorus" }, { time: 2, name: "Riff" }] })',
  );
  const markers = panel.getByTestId("markers");
  await expect(
    markers.getByRole("button", { name: /^Jump to Riff/ }),
  ).toBeDisabled();
  await expect
    .poll(() =>
      toolRealm(page).evaluate("lab.video.markers.map((m) => m.name)"),
    )
    .toEqual(["Riff", "Chorus"]);

  await page.getByRole("button", { name: "Load TikTok video" }).click();
  const player = page.frameLocator('iframe[title="TikTok practice video"]');
  // By keyboard: two frames deep, a mouse click can land beside the button (docs/gotchas/testing.md).
  await player
    .frameLocator('iframe[title="TikTok video"]')
    .getByRole("button", { name: "Play" })
    .press("Enter");
  await expect(player.locator("#status")).toHaveText("");
  const tiktok = page
    .frames()
    .find((f) => f.url().startsWith("https://www.tiktok.com/player/v1/"))!;

  // The panel's Loop: Riff to Chorus, then play from Riff.
  await markers.getByRole("button", { name: "Loop Riff to Chorus" }).click();
  await expect(player.getByLabel("Start (s)")).toHaveValue("2");
  await expect(player.getByLabel("End (s)")).toHaveValue("10");
  await expect
    .poll(() =>
      tiktok.evaluate(
        "window.calls.filter(([type]) => type === 'seekTo').map(([, v]) => v)",
      ),
    )
    .toContain(2);
  await expect
    .poll(() =>
      toolRealm(page).evaluate(
        "[lab.video.state.start, lab.video.state.end, lab.video.state.loop]",
      ),
    )
    .toEqual([2, 10, true]);

  // The tool's named loop from the last marker runs to the end of the video.
  await toolRealm(page).evaluate('lab.video.loopBetween("Chorus")');
  await expect(player.getByLabel("Start (s)")).toHaveValue("10");
  await expect(player.getByLabel("End (s)")).toHaveValue("");

  // Adding in the panel marks where the video is.
  await tiktok.evaluate("window.setTime(5)");
  await expect
    .poll(() => toolRealm(page).evaluate("lab.video.state.time"))
    .toBe(5);
  await markers.getByRole("button", { name: "Add marker" }).click();
  await expect
    .poll(() =>
      toolRealm(page).evaluate(
        "lab.video.markers.map((m) => [m.name, m.time])",
      ),
    )
    .toEqual([
      ["Riff", 2],
      ["Marker 3", 5],
      ["Chorus", 10],
    ]);
  await toolRealm(page).evaluate(
    'lab.video.renameMarker("Marker 3", "Bridge")',
  );
  await expect(
    markers.getByRole("button", { name: /^Jump to Bridge/ }),
  ).toBeVisible();

  // The same video, opened again later, still has them.
  frame = await openTemplate(page, "video-loop-practice");
  await frame.getByLabel("Video link").fill(link);
  await expect
    .poll(() =>
      toolRealm(page).evaluate("lab.video.markers.map((m) => m.name)"),
    )
    .toEqual(["Riff", "Bridge", "Chorus"]);
});

test('<lab-lanes source="media"> follows the musician\'s file and seeks it on a tap', async ({
  page,
}) => {
  await runTool(
    page,
    toolFile(
      "lanes-media",
      `
    <button id="open">Open a file</button>
    <lab-lanes id="ln" source="media" seconds="4"></lab-lanes>
    <script>
      document.getElementById("ln").show([{ name: "Chords", items: [0, 1, 2, 3].map((t) => ({ time: t, text: "Bar " + (t + 1) })) }]);
      document.getElementById("open").onclick = () => lab.media.offer({ prompt: "Open the song" });
    </script>`,
      { permissions: ["media"] },
    ),
  );
  const frame = toolFrame(page);
  await frame.getByRole("button", { name: "Open a file" }).click();
  const wav = fileURLToPath(
    new URL("../../../../.cache/test-audio/a4-bursts.wav", import.meta.url),
  );
  await page.getByTestId("media-panel-file").setInputFiles({
    name: "song.wav",
    mimeType: "audio/wav",
    buffer: readFileSync(wav),
  });
  await expect
    .poll(() => toolRealm(page).evaluate("lab.media.state.loaded"))
    .toBe(true);
  await expect(frame.locator('lab-lanes [aria-current="true"]')).toHaveText(
    "Bar 1",
  );
  // Playing moves the playhead through the bars.
  await toolRealm(page).evaluate("lab.media.play()");
  await expect(frame.locator('lab-lanes [aria-current="true"]')).toHaveText(
    /Bar [23]/,
    { timeout: 5_000 },
  );
  await toolRealm(page).evaluate("lab.media.pause()");
  // Tapping a bar seeks the player there.
  await frame.getByRole("button", { name: "Bar 2, at 0:01" }).click();
  await expect
    .poll(() => toolRealm(page).evaluate("lab.media.state.time"))
    .toBeCloseTo(1, 1);
  await expect(frame.locator('lab-lanes [aria-current="true"]')).toHaveText(
    "Bar 2",
  );
});
