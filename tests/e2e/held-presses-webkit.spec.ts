import {
  devices,
  expect,
  test,
  type Locator,
  type Page,
} from "@playwright/test";
import { songChordDemo } from "../../scripts/song-chord-demo";
import { runTool, toolFile, toolFrame } from "./helpers";

// WebKit sends no click when the text or icon pressed on is replaced before the button is let go, so a tool
// that writes a button again while it plays loses presses in Safari (29 December 2026; Loop a Passage's Stop
// never worked). A finger or a mouse holds a button for about 150 ms; a plain click() holds it for none and
// passes. Every press here is held until the change it must survive has happened.
const { defaultBrowserType: _, ...desktop } = devices["Desktop Safari"];
test.use({ ...desktop, browserName: "webkit", launchOptions: {} });

const realm = (page: Page) =>
  page.frames().find((frame) => frame.url().includes("/run"))!;

/** Press the middle of `target`, where its words are, and let go once `changed` holds. */
async function pressUntil(
  page: Page,
  target: Locator,
  changed: () => Promise<void>,
) {
  await target.hover();
  await page.mouse.down();
  await changed();
  await page.mouse.up();
}

test("Loop a Passage: Play and Stop answer a held press while the recording plays", async ({
  page,
}) => {
  // Keeps the browser from cancelling the chooser before the file is set.
  page.on("filechooser", () => {});
  await page.goto("/templates/video-loop-practice");
  const view = toolFrame(page);
  await view.locator('[data-switch="recording"]').press("Enter");
  await view.getByRole("button", { name: "Open a recording" }).press("Enter");
  await page
    .getByTestId("media-panel")
    .getByTestId("media-panel-file")
    .setInputFiles({
      name: "chorus.wav",
      mimeType: "audio/wav",
      buffer: songChordDemo(),
    });
  await expect(view.locator("#file")).toHaveText("chorus.wav");
  const play = view.locator("#play button");
  const time = () =>
    realm(page).evaluate("lab.media.state.time") as Promise<number>;
  for (let i = 0; i < 2; i++) {
    await play.click({ delay: 150 });
    await expect(play).toHaveAttribute("data-playing", "true");
    // The player tells the tool where it is about ten times a second: hold on through several of those.
    await expect.poll(time).toBeGreaterThan(0.2);
    const from = await time();
    await pressUntil(page, play, () =>
      expect.poll(time).toBeGreaterThan(from + 0.3),
    );
    await expect(play).toHaveAttribute("data-playing", "false");
  }
});

test("Stop and the beat dots answer a press held across a count-in's beat", async ({
  page,
}) => {
  await runTool(
    page,
    toolFile(
      "held-count-in",
      `<lab-beats id="dots" clock editable beats="4"></lab-beats>
<lab-play-button id="p" clock count-in="2"></lab-play-button>
<script>lab.clock.bpm = 90;</script>`,
    ),
  );
  const view = toolFrame(page);
  const play = view.locator("#p button");
  const count = view.locator("#p .lab-play-count");
  await play.click({ delay: 150 });
  // The dot is pressed on its number, which goes with the next beat.
  const second = view.locator('#dots [data-beat="1"]');
  await expect(second).toHaveText("2");
  await pressUntil(page, second, () => expect(second).toHaveText(""));
  await expect(second).toHaveAttribute("aria-label", "Beat 2, accent");
  await expect(count).toHaveText("4");
  await pressUntil(page, play, () => expect(count).toHaveText("1"));
  await expect(play).toHaveAttribute("data-playing", "false");
});

test("the Tuner's Play answers a press held while the note it names changes", async ({
  page,
}) => {
  // WebKit has no fake microphone: one that plays A3 and B3 in turn, in the app's page only.
  await page.addInitScript(() => {
    if (window.top !== window) return;
    const tune = async () => {
      const context = new AudioContext();
      const tone = context.createOscillator();
      const level = context.createGain();
      level.gain.value = 0.2;
      const out = context.createMediaStreamDestination();
      let high = false;
      setInterval(() => {
        high = !high;
        tone.frequency.value = high ? 246.94 : 220;
      }, 700);
      tone.connect(level).connect(out);
      tone.start();
      await context.resume();
      return out.stream;
    };
    Object.defineProperty(MediaDevices.prototype, "getUserMedia", {
      value: tune,
      configurable: true,
    });
  });
  await page.goto("/templates/chromatic-tuner");
  const view = toolFrame(page);
  // With the long-tone timer on, Play names the note being heard.
  await view.locator("#hold").check();
  await view.locator("#listen").click({ delay: 150 });
  const play = view.locator("#play");
  await expect(play).toHaveText(/3$/);
  await realm(page).evaluate(() => {
    const w = window as unknown as { __clicks: number };
    w.__clicks = 0;
    document.querySelector("#play")!.addEventListener("click", () => {
      w.__clicks += 1;
    });
  });
  await pressUntil(page, play, async () => {
    const named = (await play.textContent())!; // read with the button down
    await expect(play).not.toHaveText(named);
  });
  expect(await realm(page).evaluate("window.__clicks")).toBe(1);
  // Listening ends on a held press too.
  await view.locator("#listen").click({ delay: 150 });
  await expect(view.locator("#listen")).toHaveText("Start listening");
});

test("Chord Play-Along: a bar answers a press held while the chart moves to the next key", async ({
  page,
}) => {
  await page.goto("/templates/chord-play-along");
  const view = toolFrame(page);
  await expect(view.locator("#grid .cell").first()).toBeVisible();
  await view.locator("#keys").evaluate((select: HTMLSelectElement) => {
    select.value = "2";
    select.dispatchEvent(new Event("change", { bubbles: true }));
  });
  await view.locator("#grid .cell").first().scrollIntoViewIfNeeded();
  await realm(page).evaluate(
    "lab.clock.bpm = 220; void lab.clock.start({ countIn: 0 })",
  );
  const chord = view.locator("#grid [data-chord]").first();
  const written = (await chord.textContent())!;
  await pressUntil(page, chord, () => expect(chord).not.toHaveText(written));
  // The press picks that chord for the picker, which marks it.
  await expect(chord).toHaveClass(/picked/);
  // Stop puts the written key back, with no bar left lit.
  await view.locator("lab-play-button button").click({ delay: 150 });
  await expect(chord).toHaveText(written);
  await expect(view.locator("#grid .current, #grid .next")).toHaveCount(0);
});
