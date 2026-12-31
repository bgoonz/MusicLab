import { expect, test } from "@playwright/test";
import { status, toolFrame } from "../helpers";

// A key on <lab-keyboard sound> plays at the press. It used to start at Tone.now(), which is Tone's
// 0.1 s look-ahead later: on top of the speakers' own delay, a player heard a slow key.
test("a pressed key sounds at the press, not 0.1 s later", async ({ page }) => {
  // In every frame: how far ahead of the audio clock each sound is asked to start.
  await page.addInitScript(() => {
    const w = window as unknown as { __leads: number[] };
    w.__leads = [];
    // A buffer source (a sampled note) has its own start(when, offset, duration).
    for (const Node of [AudioScheduledSourceNode, AudioBufferSourceNode]) {
      const proto = Node.prototype as unknown as {
        start(this: AudioNode, when?: number, ...rest: unknown[]): void;
      };
      if (!Object.prototype.hasOwnProperty.call(proto, "start")) continue;
      const start = proto.start;
      proto.start = function (when = 0, ...rest) {
        w.__leads.push(when - this.context.currentTime);
        return start.call(this, when, ...rest);
      };
    }
  });
  await page.goto("/templates/practice-randomizer/edit");
  await expect(status(page)).toHaveText("running");
  const sandbox = page.frames().find((f) => f.url().includes("/run"))!;
  const key = toolFrame(page).locator('lab-keyboard .lab-key[data-midi="60"]');
  // The first press starts the audio engine (and its always-on sources); the second is measured.
  await key.click();
  await page.waitForTimeout(500);
  await sandbox.evaluate("window.__leads.length = 0");
  await key.click();
  await expect
    .poll(() => sandbox.evaluate("window.__leads.length") as Promise<number>)
    .toBeGreaterThan(0);
  const leads = (await sandbox.evaluate("window.__leads")) as number[];
  expect(Math.max(...leads)).toBeLessThan(0.05);
});
