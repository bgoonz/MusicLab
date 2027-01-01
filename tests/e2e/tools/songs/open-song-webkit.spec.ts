import { expect, test, webkit, chromium, type Browser } from "@playwright/test";
import { APP_ORIGIN } from "../../origins";
import { CHROMIUM_MUTE } from "../../../mute";
import { toolFrame } from "../../helpers";

// One press on Open a song opens the file chooser in Safari too, and no "Open a song you have" box shows
// (Bryan, 29 December). Safari opens a chooser only from the task that carries the press. Playwright's own
// WebKit reports a chooser before WebKit checks that, so the test asks what the check asks: did click() run
// in the task of the tool's message? A real click, not a key: the press must also leave focus in the tool.

/** A second of a quiet tone as a WAV. */
function tone() {
  const rate = 8000;
  const wav = Buffer.alloc(44 + rate * 2);
  wav.write("RIFF", 0);
  wav.writeUInt32LE(36 + rate * 2, 4);
  wav.write("WAVEfmt ", 8);
  wav.writeUInt32LE(16, 16);
  wav.writeUInt16LE(1, 20);
  wav.writeUInt16LE(1, 22);
  wav.writeUInt32LE(rate, 24);
  wav.writeUInt32LE(rate * 2, 28);
  wav.writeUInt16LE(2, 32);
  wav.writeUInt16LE(16, 34);
  wav.write("data", 36);
  wav.writeUInt32LE(rate * 2, 40);
  for (let i = 0; i < rate; i++)
    wav.writeInt16LE(Math.round(Math.sin(i / 8) * 3000), 44 + i * 2);
  return wav;
}

type Asked = { inMessage: boolean };
// `webkit.launch(` written out: that is how the suite and GitHub's run know a WebKit spec (scripts/checks/browser/e2e-workers.mjs).
// Its empty `args` keep the suite's Chromium flags out: WebKit doesn't start with them.
const engines: [string, () => Promise<Browser>][] = [
  ["WebKit", () => webkit.launch({ args: [] })],
  ["Chromium", () => chromium.launch({ args: [CHROMIUM_MUTE] })],
];

for (const [name, launch] of engines)
  test(`one click opens the chooser in the message's own task, with no box (${name})`, async () => {
    const browser = await launch();
    try {
      const page = await browser.newPage();
      await page.addInitScript(() => {
        const w = window as unknown as { asked: Asked[] };
        w.asked = [];
        let inMessage = false;
        // First on the window, so it runs before the app's own listener; the app's runs in the same task,
        // and a microtask would run between the two, so the flag is cleared by a task of its own.
        const { port1, port2 } = new MessageChannel();
        port1.onmessage = () => (inMessage = false);
        window.addEventListener("message", (event) => {
          if ((event.data as { method?: string })?.method !== "media.player")
            return;
          inMessage = true;
          port2.postMessage(0);
        });
        const click = HTMLInputElement.prototype.click;
        HTMLInputElement.prototype.click = function () {
          if (this.type === "file") w.asked.push({ inMessage });
          click.call(this);
        };
      });
      await page.goto(`${APP_ORIGIN}/templates/song-studio/edit`);
      const open = toolFrame(page).getByRole("button", { name: "Open a song" });
      await expect(open).toBeVisible({ timeout: 20_000 });
      await open.scrollIntoViewIfNeeded();
      await page.waitForTimeout(500);
      const chooser = page.waitForEvent("filechooser");
      await open.click({ delay: 80 });
      const files = await chooser;
      expect(
        await page.evaluate(
          () => (window as unknown as { asked: Asked[] }).asked,
        ),
      ).toEqual([{ inMessage: true }]);
      const panel = page.getByTestId("media-panel");
      await expect(panel).toHaveCount(0);
      // Cancelled: the tool as it was, and the next press asks again.
      await page.waitForTimeout(300);
      await files
        .element()
        .evaluate((input) => input.dispatchEvent(new Event("cancel")));
      await expect(panel).toHaveCount(0);
      const again = page.waitForEvent("filechooser");
      await open.click({ delay: 80 });
      await (
        await again
      ).setFiles({ name: "tone.wav", mimeType: "audio/wav", buffer: tone() });
      await expect(panel).toHaveCount(1);
      // With a song open the player's own chooser answers, in the message's task as well.
      const tool = toolFrame(page);
      // Pressed the instant the song shows, WebKit's next news of the song can put it back: press again then.
      await expect(tool.locator("#file")).toHaveText("tone");
      await expect(async () => {
        await tool.locator("#another").press("Enter", { timeout: 1_000 });
        await expect(open).toBeVisible({ timeout: 1_000 });
      }).toPass();
      const third = page.waitForEvent("filechooser");
      await open.click({ delay: 80 });
      await third;
      expect(
        await page.evaluate(
          () => (window as unknown as { asked: Asked[] }).asked,
        ),
      ).toEqual([
        { inMessage: true },
        { inMessage: true },
        { inMessage: true },
      ]);
    } finally {
      await browser.close();
    }
  });
