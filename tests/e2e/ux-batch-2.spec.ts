import { expect, test } from "@playwright/test";
import { runTool, toolFile, toolFrame } from "./helpers";

// Second batch from the UX research of 7 December 2026 (ux-research/RANKED.md, section A).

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

for (const slug of [
  "metronome-with-silent-bars",
  "rhythm-reading-practice",
  "jam-tracks-all-12-keys",
  "polyrhythm-trainer",
]) {
  test(`a tempo typed into ${slug} is still there after a reload`, async ({
    page,
  }) => {
    await page.goto(`/practice/${slug}`);
    const number = toolFrame(page)
      .locator("lab-tempo .lab-tempo-number")
      .first();
    await expect(number).toBeVisible();
    await expect(number).not.toHaveValue("97");
    await number.fill("97");
    await number.press("Enter");
    await expect(number).toHaveValue("97");
    await page.waitForTimeout(1200);
    await page.reload();
    await expect(
      toolFrame(page).locator("lab-tempo .lab-tempo-number").first(),
    ).toHaveValue("97");
  });
}

// On a phone, the buttons under the thumb stay put when a session starts and after an answer.
const phoneCases: {
  slug: string;
  start: string;
  keep: string[];
  answer?: string;
}[] = [
  {
    slug: "music-theory-flashcards",
    start: "#start",
    keep: ["#start", "#choices"],
    answer: "#choices button",
  },
  {
    slug: "functional-ear-training",
    start: "#start",
    keep: ["#start", "#replay", "#choices"],
    answer: "#choices button",
  },
  {
    slug: "sing-back-intervals-melodies",
    start: "#next",
    keep: ["#replay", "#skip", "#prompt"],
  },
];
for (const { slug, start, keep, answer } of phoneCases) {
  test(`at phone width, ${slug} keeps its buttons in place after Start`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`/practice/${slug}`);
    const frame = toolFrame(page);
    await expect(frame.locator(start)).toBeEnabled();
    // Inside the tool (the app's own bar may add a line for the listening sign, above the tool), within 3 px.
    const iframe = page.locator('iframe[data-testid="tool-iframe"]');
    const ys = async () => {
      const top = (await iframe.boundingBox())!.y;
      return Promise.all(
        keep.map(async (s) => (await frame.locator(s).boundingBox())!.y - top),
      );
    };
    const still = (now: number[], then: number[]) =>
      now.forEach((y, i) =>
        expect(Math.abs(y - then[i]!), `${keep[i]} moved`).toBeLessThanOrEqual(
          3,
        ),
      );
    const before = await ys();
    await frame.locator(start).press("Enter");
    await expect(
      frame.locator("#replay, #choices button:not(.placeholder)").first(),
    ).toBeVisible();
    await page.waitForTimeout(1500);
    still(await ys(), before);
    if (answer) {
      await frame.locator(answer).first().press("Enter");
      await page.waitForTimeout(800);
      still(await ys(), before);
    }
  });
}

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

test("Space on a practice page starts the tool instead of scrolling, and K stops it", async ({
  page,
}) => {
  await page.goto("/practice/metronome-with-silent-bars");
  const play = toolFrame(page).locator("lab-play-button button");
  await expect(play).toHaveAttribute("data-playing", "false");
  await page.evaluate(() =>
    (document.activeElement as HTMLElement | null)?.blur(),
  );
  const scrolled = await page.evaluate(() => window.scrollY);
  await page.keyboard.press("Space");
  await expect(play).toHaveAttribute("data-playing", "true");
  expect(await page.evaluate(() => window.scrollY)).toBe(scrolled);
  // While it runs, this tool taps the beat with Space: its own use of the key wins.
  await page.keyboard.press("Space");
  await page.waitForTimeout(300);
  await expect(play).toHaveAttribute("data-playing", "true");
  await page.keyboard.press("k");
  await expect(play).toHaveAttribute("data-playing", "false");
});

test("an ear quiz answers with number keys pressed on the page", async ({
  page,
}) => {
  await page.goto("/practice/interval-ear-training");
  const frame = toolFrame(page);
  await expect(frame.locator("#start")).toBeVisible();
  await page.evaluate(() =>
    (document.activeElement as HTMLElement | null)?.blur(),
  );
  await page.keyboard.press("Space");
  await expect(frame.locator("#replay")).toBeVisible();
  await expect(frame.locator("#choices button").first()).toBeEnabled();
  await page.keyboard.press("1");
  await expect(frame.locator("#feedback")).toHaveText(/^(Correct!|That was)/);
});
