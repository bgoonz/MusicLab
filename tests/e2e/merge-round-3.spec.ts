import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { expect, test, type Page } from "@playwright/test";
import {
  consolePanel,
  mockYouTubePlayer,
  openCode,
  status,
  toolFrame,
} from "./helpers";

// A press on Open opens the file chooser at once (lab.media.offer, Song Studio 2). Intercepting it keeps
// headless Chromium from cancelling it, which would close the player before the test sets its file.
test.beforeEach(({ page }) => {
  page.on("filechooser", () => {});
});

// Template reduction round 3 (docs/plans/template-reduction-3.md): tools merged into one, each old tool a
// mode behind a switch at the top, as in round 2. For each merge: every mode is one press away, switching
// leaves no errors and nothing of the other mode on screen, an old tool's saved progress comes into its
// mode, and the old public address opens the right mode.

/** Opens a template in the workshop and waits for it to run. */
async function open(page: Page, file: string) {
  await page.goto(`/templates/${file}/edit`);
  await expect(status(page)).toHaveText("running", { timeout: 20_000 });
  return toolFrame(page);
}

/** The mode switch's button for `mode`. */
const modeButton = (page: Page, mode: string) =>
  toolFrame(page).locator(`[data-switch="${mode}"]`);

async function choose(page: Page, mode: string) {
  await modeButton(page, mode).press("Enter");
  await expect(modeButton(page, mode)).toHaveAttribute("aria-pressed", "true");
}

/** Settings as a shared link carries them (tool/settings-link.ts), the way the old addresses redirect. */
const settingsParam = (values: Record<string, unknown>) =>
  Buffer.from(JSON.stringify(values))
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");

async function noErrors(page: Page) {
  await openCode(page);
  await expect(consolePanel(page).locator("li.error")).toHaveCount(0);
}

/** The tool's own frame, for calling lab.* directly. */
const toolRealm = (page: Page) =>
  page.frames().find((f) => f.url().includes("/run.html"))!;

// A test recording the microphone tests use (made by playwright.config.ts).
const wav = () =>
  readFileSync(
    fileURLToPath(
      new URL("../../.cache/test-audio/a4-bursts.wav", import.meta.url),
    ),
  );

test.describe("Loop a Passage (Video Loop Practice and Transcribe by Ear until 12 December 2026)", () => {
  test("both are one press away, and switching back and forth leaves no errors", async ({
    page,
  }) => {
    const frame = await open(page, "video-loop-practice");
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
  });

  test("each mode's player is on screen only in that mode", async ({
    page,
  }) => {
    await mockYouTubePlayer(page);
    const frame = await open(page, "video-loop-practice");
    await frame.getByLabel("Video link").fill("https://youtu.be/M7lc1UVf-VE");
    await expect(page.getByTestId("video-panel")).toBeVisible();

    // My recording: the video panel goes, and the media panel comes when a recording is opened.
    await choose(page, "recording");
    await expect(page.getByTestId("video-panel")).toHaveCount(0);
    await frame.getByRole("button", { name: "Open a recording" }).click();
    const panel = page.getByTestId("media-panel");
    await panel
      .getByTestId("media-panel-file")
      .setInputFiles({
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
    const frame = await open(page, "video-loop-practice");
    await expect(frame.locator("#goal")).toHaveValue("25");
    await choose(page, "recording");
    await expect(frame.locator("#trainer")).toBeChecked();
    await expect(frame.locator("#to")).toHaveValue("120");
    await expect(frame.locator("#step")).toHaveValue("10");
  });

  test("the old address opens My recording, with an old routine's settings", async ({
    page,
  }) => {
    // Where /practice/transcribe-music-by-ear now redirects (firebase.json), with an old routine's target.
    await page.goto(
      `/practice/loop-tiktok-instagram-video?settings=${settingsParam({ source: "recording", to: 90 })}`,
    );
    await expect(modeButton(page, "recording")).toHaveAttribute(
      "aria-pressed",
      "true",
      { timeout: 20_000 },
    );
    const frame = toolFrame(page);
    await expect(
      frame.getByRole("button", { name: "Open a recording" }),
    ).toBeVisible();
    await expect(frame.locator("#to")).toHaveValue("90");
    expect(await toolRealm(page).evaluate("lab.settings.values.source")).toBe(
      "recording",
    );
  });
});

test.describe("Tuner and Drone (Chromatic Tuner and Intonation Drone until 12 December 2026)", () => {
  const sandbox = (page: Page) =>
    page.frames().find((f) => f.url().includes("/run"))!;

  test("both are one press away, and switching back and forth leaves no errors", async ({
    page,
  }) => {
    const frame = await open(page, "chromatic-tuner");
    await expect(modeButton(page, "tuner")).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await expect(
      frame.getByRole("button", { name: "Start listening" }),
    ).toBeVisible();
    await choose(page, "drone");
    await expect(
      frame.getByRole("button", { name: "Start drone" }),
    ).toBeVisible();
    await expect(frame.locator("#listen")).toHaveCount(0);
    await choose(page, "tuner");
    await expect(frame.locator("#orb")).toHaveCount(0);
    await expect(
      frame.getByRole("button", { name: "Start listening" }),
    ).toBeVisible();
    await noErrors(page);
  });

  test("leaving the Drone while it plays stops it", async ({ page }) => {
    const frame = await open(page, "chromatic-tuner");
    await choose(page, "drone");
    // Count each drone voice's stop (lab.sound is mutable; lab itself is frozen).
    await sandbox(page).evaluate(`
      window.__stopped = 0;
      const real = lab.sound.drone.bind(lab.sound);
      lab.sound.drone = (...args) => new Proxy(real(...args), {
        get: (voice, key) =>
          key === "stop"
            ? (...more) => (window.__stopped++, voice.stop(...more))
            : typeof voice[key] === "function" ? voice[key].bind(voice) : voice[key],
      });`);
    await frame.getByRole("button", { name: "Start drone" }).press("Enter");
    await expect.poll(() => sandbox(page).evaluate("drones.length")).toBe(1);
    await choose(page, "tuner");
    expect(await sandbox(page).evaluate("window.__stopped")).toBe(1);
    await choose(page, "drone");
    expect(await sandbox(page).evaluate("drones.length")).toBe(0);
    await expect(
      frame.getByRole("button", { name: "Start drone" }),
    ).toBeVisible();
  });

  test("it opens on the Tuner, whichever was used last; a link or routine opens the Drone", async ({
    page,
  }) => {
    await open(page, "chromatic-tuner");
    await choose(page, "drone");
    // Opened again with nothing naming a mode (the popup in other tools, the iPhone's Tuner shortcut).
    await open(page, "chromatic-tuner");
    await expect(modeButton(page, "tuner")).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    // Where /practice/tuning-drone-intonation now redirects (firebase.json), with an old routine's note.
    await page.goto(
      `/practice/chromatic-tuner?settings=${settingsParam({ tool: "drone", root: "D" })}`,
    );
    await expect(modeButton(page, "drone")).toHaveAttribute(
      "aria-pressed",
      "true",
      { timeout: 20_000 },
    );
    await expect(toolFrame(page).locator("#root")).toHaveValue("D");
  });

  test("Intonation Drone's saved settings come into the Drone; the tuner's stay its own", async ({
    page,
  }) => {
    await page.goto("/");
    await page.evaluate(() => {
      localStorage.setItem(
        "practice-lab:progress:intonation-drone",
        JSON.stringify({ root: "Eb", octave: "2", hold: 12, wave: "triangle" }),
      );
      localStorage.setItem(
        "practice-lab:progress:chromatic-tuner",
        JSON.stringify({ instrument: "violin", best: 7.5 }),
      );
    });
    const frame = await open(page, "chromatic-tuner");
    await expect(frame.getByLabel("Instrument")).toHaveValue("violin");
    await choose(page, "drone");
    await expect(frame.locator("#root")).toHaveValue("Eb");
    await expect(frame.locator("#octave")).toHaveValue("2");
  });

  test("the tuner popup in another tool opens the Tuner", async ({ page }) => {
    await open(page, "chromatic-tuner");
    await choose(page, "drone");
    // Trade Fours hears the instrument, so its bar offers the tuner (sandbox/tuner-offer.ts).
    await open(page, "trade-fours");
    await page.getByTestId("open-tuner").click();
    const dialog = page.getByTestId("tuner-dialog");
    await expect(dialog).toBeVisible();
    const tuner = dialog.frameLocator("iframe").first();
    await expect(
      tuner.getByRole("button", { name: "Start listening" }),
    ).toBeVisible({ timeout: 20_000 });
  });
});

test.describe("Chord Play-Along's chord shapes (Chord Voicing Lab until 12 December 2026)", () => {
  test("off by default, on from Advanced, and an arrow's shape stays while the band plays", async ({
    page,
  }) => {
    const frame = await open(page, "chord-play-along");
    await expect(frame.locator("#shape-card")).toBeHidden();
    await frame.locator("#advanced summary").press("Enter");
    await frame.locator("#shapes").selectOption("guitar");
    await expect(frame.locator("#shape-card")).toBeVisible();
    // The default C G Am F: one card a chord.
    await expect(frame.locator(".shape-chip strong")).toHaveText([
      "C",
      "G",
      "Am",
      "F",
    ]);
    await frame.locator(".shape-chip").nth(1).press("Enter");
    await frame.locator("#shape-next").press("Enter");
    const picked = await frame
      .locator(".shape-chip .shape")
      .nth(1)
      .textContent();
    await expect(frame.locator("#shape-which")).toHaveText(/^2 of \d+$/);
    await frame.locator("lab-play-button button").press("Enter");
    await expect(frame.locator(".shape-chip.playing")).toHaveCount(1, {
      timeout: 6_000,
    });
    await expect(frame.locator(".shape-chip .shape").nth(1)).toHaveText(
      picked!,
    );
    await frame.locator("lab-play-button button").press("Enter");
    await noErrors(page);
  });

  test("the old address opens it with the shapes on, as Voicing Lab did", async ({
    page,
  }) => {
    // Where /practice/chord-voicings-guitar-ukulele-piano now redirects (firebase.json).
    await page.goto(
      `/practice/chord-progression-play-along?settings=${settingsParam({ shapes: "guitar", progression: "Dm7 G7 Cmaj7 A7", bpm: 70 })}`,
    );
    const frame = toolFrame(page);
    await expect(frame.locator("#shape-card")).toBeVisible({ timeout: 20_000 });
    await expect(frame.locator(".shape-chip strong")).toHaveText([
      "Dm7",
      "G7",
      "Cmaj7",
      "A7",
    ]);
    await expect(frame.locator("#shape-movement")).toContainText(
      "semitones in total",
    );
  });

  test("the shapes follow the key when it goes through the keys", async ({
    page,
  }) => {
    await page.goto(
      `/practice/chord-progression-play-along?settings=${settingsParam({ shapes: "keyboard", progression: "C", keys: "5", bpm: 240 })}`,
    );
    const frame = toolFrame(page);
    await expect(frame.locator(".shape-chip strong")).toHaveText(["C"], {
      timeout: 20_000,
    });
    await frame.locator("lab-play-button button").press("Enter");
    // Up a 4th each time: after the first pass the band, and the shape, are in F.
    await expect(frame.locator("#shape-name")).toHaveText("F", {
      timeout: 15_000,
    });
    await frame.locator("lab-play-button button").press("Enter");
  });
});
