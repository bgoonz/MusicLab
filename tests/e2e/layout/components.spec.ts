import { expect, test } from "@playwright/test";
import { runTool, toolFile, toolFrame } from "../helpers";

// The SDK's shared parts (lab-tempo, lab-play-button, lab-pads, lab-beats, lab-tab, lab-fretboard and the
// keyboard shortcuts), each on a small synthetic tool. From the UX research of 7 December 2026
// (ux-research/RANKED.md, sections A, B, C and E).

test("<lab-tempo>: type a tempo, hold + to repeat, and tap tempo counts on press", async ({
  page,
}) => {
  await runTool(
    page,
    toolFile(
      "tempo-quick",
      `<lab-tempo id="t" value="100" min="40" max="240"></lab-tempo>`,
    ),
  );
  const frame = toolFrame(page);
  const number = frame.locator("#t .lab-tempo-number");
  await expect(number).toHaveValue("100");
  // Typed: takes effect on Enter, clamped to the range; Escape puts the value back.
  await number.fill("132");
  await number.press("Enter");
  await expect(number).toHaveValue("132");
  await number.fill("999");
  await number.press("Enter");
  await expect(number).toHaveValue("240");
  await number.fill("55");
  await number.press("Escape");
  await expect(number).toHaveValue("240");
  // A click on − steps once; a held + keeps going.
  await frame.getByRole("button", { name: "Slower" }).click();
  await expect(number).toHaveValue("239");
  await number.fill("100");
  await number.press("Enter");
  const faster = frame.getByRole("button", { name: "Faster" });
  await faster.hover();
  await page.mouse.down();
  await page.waitForTimeout(1200);
  await page.mouse.up();
  expect(Number(await number.inputValue())).toBeGreaterThan(105);
  // Tap tempo: presses 500 ms apart read as 120 from the third.
  const tap = frame.getByRole("button", { name: "Tap tempo" });
  await number.fill("80");
  await number.press("Enter");
  await tap.hover();
  for (let i = 0; i < 4; i++) {
    await page.mouse.down();
    await page.mouse.up();
    if (i < 3) await page.waitForTimeout(500);
  }
  expect(Math.abs(Number(await number.inputValue()) - 120)).toBeLessThanOrEqual(
    10,
  );
});

test("<lab-play-button> says Play or Stop without a pressed state; pads keep focus and name accents", async ({
  page,
}) => {
  await runTool(
    page,
    toolFile(
      "play-pads",
      `<lab-play-button id="p"></lab-play-button><lab-pads id="pads" rows="Snare" steps="4"></lab-pads>`,
    ),
  );
  const frame = toolFrame(page);
  const play = frame.locator("#p button");
  await expect(play).toHaveAttribute("aria-label", "Play");
  await expect(play).not.toHaveAttribute("aria-pressed", /.*/);
  const pad = frame.getByRole("button", { name: "Snare step 1" });
  await pad.focus();
  await page.keyboard.press("Space");
  await page.keyboard.press("Space");
  const accent = frame.getByRole("button", { name: "Snare step 1, accent" });
  await expect(accent).toBeFocused();
  await expect(accent).toHaveAttribute("aria-pressed", "true");
});

test("<lab-pads> moves the playhead across uneven rows and clears it on demand", async ({
  page,
}) => {
  await runTool(
    page,
    toolFile(
      "pad-playhead",
      '<lab-pads id="pads" rows="Kick,Snare"></lab-pads>',
    ),
  );
  const pads = toolFrame(page).locator("#pads");
  const lit = pads.locator(".lab-pad.now");
  await pads.evaluate((element) => {
    const grid = element as HTMLElement & {
      value: number[][];
      highlight(step: number): void;
    };
    grid.value = [[0, 0], [0]];
    grid.highlight(0);
  });
  await expect(lit).toHaveCount(2);
  await pads.evaluate((element) =>
    (element as HTMLElement & { highlight(step: number): void }).highlight(1),
  );
  await expect(lit).toHaveCount(1);
  await expect(lit).toHaveAttribute("data-step", "1");
  await pads.evaluate((element) =>
    (element as HTMLElement & { clear(): void }).clear(),
  );
  await expect(lit).toHaveCount(0);
});

test("the count-in shows on the play button and the beat dots, then gives way to Stop", async ({
  page,
}) => {
  await runTool(
    page,
    toolFile(
      "count-in-show",
      `
<lab-beats id="dots" clock beats="4"></lab-beats>
<lab-play-button id="p" clock count-in="1"></lab-play-button>
<script>lab.clock.bpm = 60;</script>`,
    ),
  );
  const frame = toolFrame(page);
  const play = frame.locator("#p button");
  await play.press("Enter");
  await expect(play).toHaveAttribute("data-playing", "true");
  // One bar of 4 at 60 BPM: the count runs 1 2 3 4, a second apart.
  await expect(frame.locator("#p .lab-play-count")).toHaveText("2", {
    timeout: 4000,
  });
  await expect(frame.locator("#dots")).toHaveClass(/counting/);
  await expect(frame.locator("#dots .lab-beat.on")).toHaveText(/^[1-4]$/);
  // After the count-in: the Stop icon again, and plain dots.
  await expect(frame.locator("#p .lab-play-count")).toHaveCount(0, {
    timeout: 6000,
  });
  await expect(play).toHaveAttribute("aria-label", "Stop");
  await expect(frame.locator("#dots")).not.toHaveClass(/counting/);
  await expect(frame.locator("#dots .lab-beat.on")).toHaveText("");
  await play.press("Enter");
  await expect(play).toHaveAttribute("data-playing", "false");
});

test("keys: K and Space press the main button, 1–9 the visible answers", async ({
  page,
}) => {
  await runTool(
    page,
    toolFile(
      "keys",
      `
<p id="said">-</p>
<div class="lab-choices"><button>Alpha</button><button hidden>Hidden</button><button>Beta</button></div>
<button class="lab-primary" id="go">Go</button>
<script>
  const said = document.getElementById("said");
  document.querySelectorAll("button").forEach((b) => b.addEventListener("click", () => { said.textContent = b.textContent; }));
</script>`,
    ),
  );
  const frame = toolFrame(page);
  const said = frame.locator("#said");
  // With a mouse, each visible answer shows its key (the hidden one is skipped in the count).
  const badge = (name: string) =>
    frame
      .getByRole("button", { name, exact: true })
      .evaluate((b) => getComputedStyle(b, "::after").content);
  expect(await badge("Beta")).toBe("counter(lab-choice)");
  await said.click();
  await page.keyboard.press("2");
  await expect(said).toHaveText("Beta");
  await page.keyboard.press("1");
  await expect(said).toHaveText("Alpha");
  await page.keyboard.press("3");
  await expect(said).toHaveText("Alpha");
  await page.keyboard.press("k");
  await expect(said).toHaveText("Go");
  await said.click();
  await page.keyboard.press("1");
  await page.keyboard.press("Space");
  await expect(said).toHaveText("Go");
});

test("<lab-tab> and <lab-fretboard> act on a finger's tap, not on a swipe across them", async ({
  page,
}) => {
  await runTool(
    page,
    toolFile(
      "tap-not-swipe",
      `
    <lab-tab id="t" notes="0@6 3@6 5@6 3@6 | 0@5 2@5 3@5 2@5"></lab-tab>
    <lab-fretboard id="f" frets="5"></lab-fretboard>
    <output id="log"></output>
    <script>
      const log = [];
      document.getElementById("t").addEventListener("pick", (e) => { log.push("pick " + e.detail.bar); document.getElementById("log").textContent = log.join(","); });
      document.getElementById("f").addEventListener("note", (e) => { log.push("note"); document.getElementById("log").textContent = log.join(","); });
    </script>`,
    ),
  );
  const sandbox = page.frames().find((f) => f.url().includes("/run"))!;
  await expect(toolFrame(page).locator("#t svg")).toBeVisible();
  // A finger that moves 40 px is a scroll; one that lifts where it landed is a tap.
  const touch = (selector: string, dx: number) =>
    sandbox.evaluate(
      ([selector, dx]) => {
        const el = document.querySelector(selector as string)!;
        const target = (el.querySelector(".lab-fret") ??
          el.querySelector("svg")) as Element;
        const box = target.getBoundingClientRect();
        const at = (x: number) => ({
          pointerId: 7,
          pointerType: "touch",
          isPrimary: true,
          bubbles: true,
          clientX: x,
          clientY: box.top + box.height / 2,
        });
        target.dispatchEvent(
          new PointerEvent("pointerdown", at(box.left + 10)),
        );
        target.dispatchEvent(
          new PointerEvent("pointerup", at(box.left + 10 + (dx as number))),
        );
      },
      [selector, dx] as const,
    );
  await touch("#t", 40);
  await touch("#f", 40);
  await expect(toolFrame(page).locator("#log")).toHaveText("");
  await touch("#t", 2);
  await touch("#f", 2);
  await expect(toolFrame(page).locator("#log")).toHaveText("pick 0,note");
});

test("on a phone the neck pans only when the next note would be out of view", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  // Reduced motion: the neck jumps instead of gliding, so positions can be read at once.
  await page.emulateMedia({ reducedMotion: "reduce" });
  await runTool(
    page,
    toolFile(
      "neck-pan",
      `<lab-fretboard id="neck" frets="12"></lab-fretboard>`,
    ),
  );
  const neck = toolFrame(page).locator("#neck");
  await expect(neck.locator(".lab-fret").first()).toBeVisible();
  const at = (fret: number) =>
    neck.evaluate((el, f) => {
      (el as HTMLElement & { clear(): void; mark(p: object): void }).clear();
      (el as HTMLElement & { mark(p: object): void }).mark({
        string: 1,
        fret: f,
      });
    }, fret);
  const left = () => neck.evaluate((el) => el.scrollLeft);
  await at(3);
  await page.waitForTimeout(400);
  expect(await left()).toBe(0);
  await at(11);
  await expect.poll(left).toBeGreaterThan(100);
  await page.waitForTimeout(500);
  const settled = await left();
  // Frets near the last one are already in view: the neck stays where it is.
  await at(10);
  await page.waitForTimeout(400);
  await at(9);
  await page.waitForTimeout(400);
  expect(await left()).toBe(settled);
});
