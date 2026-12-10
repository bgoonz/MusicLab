import { expect, test, type FrameLocator, type Page } from "@playwright/test";
import { toolFrame } from "./helpers";

/**
 * Theory quizzes: after a wrong answer, the line under the feedback (lab.theory.hint) says what separates
 * the pick from the right answer, and on a phone it doesn't push the answers or Next off the screen.
 * Buttons are pressed by keyboard: the frame can move under a mouse click while the tool resizes.
 */

const PHONE = { width: 375, height: 812 };

/** The lowest visible answer button or Next, in page coordinates. */
async function lowestControl(page: Page, frame: FrameLocator) {
  const handle = await page.locator("iframe").first().boundingBox();
  const bottoms = await frame
    .locator(".lab-choices > button:visible, #next:visible, #start:visible")
    .evaluateAll((buttons) =>
      buttons.map((b) => b.getBoundingClientRect().bottom),
    );
  return (handle?.y ?? 0) + Math.max(...bottoms);
}

const QUIZZES: {
  file: string;
  /** Start a question (if the quiz needs a button for it). */
  start?: (frame: FrameLocator) => Promise<void>;
  /** Pick an answer; the hint shows if it was wrong. */
  pick: (frame: FrameLocator, attempt: number) => Promise<void>;
  /** Go on to the next question. */
  next: (frame: FrameLocator) => Promise<void>;
}[] = [
  {
    file: "interval-ear",
    start: async (frame) => {
      const start = frame.locator("#start");
      await expect(start).toBeEnabled();
      await start.press("Enter");
    },
    pick: async (frame, attempt) => {
      const choice = frame
        .locator("#choices > button:visible")
        .nth(attempt % 2);
      await expect(choice).toBeEnabled();
      await choice.press("Enter");
    },
    next: async () => {},
  },
  {
    file: "roman-numeral-decoder",
    pick: async (frame, attempt) => {
      const choice = frame.locator("#answers > button").nth(attempt % 2);
      await expect(choice).toBeEnabled();
      await choice.press("Enter");
    },
    next: async (frame) => {
      const next = frame.locator("#next");
      if (await next.isVisible()) await next.press("Enter");
    },
  },
  {
    file: "chord-reader",
    pick: async (frame, attempt) => {
      for (const row of ["#rowRoot", "#rowQuality", "#rowInversion"]) {
        const buttons = frame.locator(`${row}:visible .lab-choices > button`);
        if (!(await buttons.count())) continue;
        const choice = buttons.nth(attempt % 2);
        await expect(choice).toBeEnabled();
        await choice.press("Enter");
      }
    },
    next: async (frame) => {
      const next = frame.locator("#next");
      if (await next.isVisible()) await next.press("Enter");
    },
  },
];

for (const quiz of QUIZZES) {
  test(`${quiz.file}: a wrong answer gets a hint line that fits a phone`, async ({
    page,
  }, info) => {
    await page.setViewportSize(PHONE);
    await page.goto(`/templates/${quiz.file}`);
    const frame = toolFrame(page);
    await expect(frame.locator("#feedback")).toBeAttached({ timeout: 15_000 });
    const hint = frame.locator("#pairHint");
    await expect(hint).toBeHidden();
    let shown = false;
    for (let attempt = 0; attempt < 6 && !shown; attempt++) {
      await quiz.start?.(frame);
      const before = await lowestControl(page, frame);
      await quiz.pick(frame, attempt);
      await expect(frame.locator("#feedback")).not.toHaveText("");
      if (await frame.locator(".lab-wrong").count()) {
        await expect(hint).toBeVisible();
        await expect(hint).not.toHaveText("");
        shown = true;
        // Next (or Start) is whole on the screen once the frame has grown to fit.
        await expect(
          frame.locator("#next:visible, #start:visible").first(),
        ).toBeInViewport({ ratio: 1 });
        const after = await lowestControl(page, frame);
        await page.screenshot({
          path: info.outputPath(`${quiz.file}-hint-375.png`),
          fullPage: false,
        });
        // The hint adds at most its own lines, and the answers and Next stay on the first screen
        // when they were there before it.
        if (before <= PHONE.height)
          expect(after).toBeLessThanOrEqual(PHONE.height);
        console.log(
          `${quiz.file}: "${await hint.textContent()}" lowest control ${Math.round(before)} → ${Math.round(after)} of ${PHONE.height}`,
        );
        // The next question clears it.
        await quiz.next(frame);
        await quiz.start?.(frame);
        await expect(hint).toBeHidden();
      } else await quiz.next(frame);
    }
    expect(shown).toBe(true);
  });
}
