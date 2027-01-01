import { expect, test } from "@playwright/test";
import { pageStill, status, toolFrame } from "../helpers";

// A key on <lab-keyboard sound> plays at the press. It used to start at Tone.now(), which is Tone's
// 0.1 s look-ahead later: on top of the speakers' own delay, a player heard a slow key.
test("a pressed key sounds at the press, not 0.1 s later", async ({ page }) => {
  // In every frame: how far ahead of the audio clock each sound is asked to start.
  await page.addInitScript(() => {
    const w = window as unknown as { __leads: number[]; __presses: number };
    w.__leads = [];
    w.__presses = 0;
    addEventListener("pointerdown", () => (w.__presses += 1), true);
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
  // A click right after the scroll to the keys can miss the tool's frame (docs/gotchas/testing.md): scroll first.
  await key.scrollIntoViewIfNeeded();
  await pageStill(page);
  // The first press starts the audio engine (and its always-on sources); the second is measured.
  await key.click();
  await page.waitForTimeout(500);
  await sandbox.evaluate("window.__leads.length = window.__presses = 0");
  await key.click();
  // The press arrived, so silence after it is the tool's.
  await expect.poll(() => sandbox.evaluate("window.__presses")).toBe(1);
  await expect
    .poll(() => sandbox.evaluate("window.__leads.length") as Promise<number>)
    .toBeGreaterThan(0);
  const leads = (await sandbox.evaluate("window.__leads")) as number[];
  expect(Math.max(...leads)).toBeLessThan(0.05);
});
