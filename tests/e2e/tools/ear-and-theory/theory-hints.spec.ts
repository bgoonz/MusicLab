import { expect, test, type FrameLocator, type Page } from "@playwright/test";
import { toolFrame } from "../../helpers";

/**
 * Theory quizzes: after a wrong answer, a line (lab.theory.hint) says what separates the pick from the
 * right answer. It sits after the quiz's last control, so when it appears no button moves (the app's
 * "buttons don't move" rule), and on a phone the answers and Next stay on the first screen.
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

/**
 * How far each quiz control moves when the hint line is filled with `text` (or, with no text, emptied
 * from what it shows now): the largest shift in px, and which control. Settings and folded cards are
 * left out; they come after the quiz and may move.
 */
async function hintShift(frame: FrameLocator, text?: string) {
  return frame.locator("body").evaluate(async (body, text) => {
    const hint = document.getElementById("pairHint")!;
    const controls = [
      ...body.querySelectorAll<HTMLElement>(
        "button, lab-keyboard, lab-fretboard, lab-staff-input",
      ),
    ].filter(
      (el) =>
        el.getClientRects().length > 0 &&
        !el.closest("details, .lab-settings, [data-lab-settings], #pairHint"),
    );
    const frame = () => new Promise((r) => requestAnimationFrame(() => r(0)));
    const measure = () =>
      controls.map((el) => {
        const r = el.getBoundingClientRect();
        return [r.left, r.top] as const;
      });
    const shown = hint.textContent;
    if (text === undefined) {
      const withHint = measure();
      hint.textContent = "";
      await frame();
      const without = measure();
      hint.textContent = shown;
      return worst(withHint, without);
    }
    hint.textContent = "";
    await frame();
    const without = measure();
    hint.textContent = text;
    await frame();
    const withHint = measure();
    hint.textContent = shown;
    return worst(withHint, without);
    function worst(
      a: (readonly [number, number])[],
      b: (readonly [number, number])[],
    ) {
      let px = 0;
      let which = "";
      a.forEach(([x, y], i) => {
        const d = Math.max(Math.abs(x - b[i]![0]), Math.abs(y - b[i]![1]));
        if (d > px) {
          px = d;
          const el = controls[i]!;
          which = `${el.tagName.toLowerCase()}#${el.id} "${el.textContent?.trim().slice(0, 20)}"`;
        }
      });
      return { px: Math.round(px * 10) / 10, which, controls: controls.length };
    }
  }, text);
}

const ALL = [
  "interval-ear",
  // The Ear Trainer's modes (separate tools until 11 December 2026).
  "interval-ear:chords",
  "interval-ear:scales",
  "interval-ear:progressions",
  // spaced-repetition-quiz left the Library on 12 December 2026 (round 3), so it has no page to open here;
  // its kept copy (an AI example) is tested in the workshop by friction-reading and templates.spec.
  // Fretboard Shapes' Find notes (Fretboard Finder until 11 December 2026).
  "fretboard-shapes:finder",
  "note-reader",
  // Key Signatures in Write (Key Signature Writer until 10 December 2026).
  "key-signature-reader:write",
  // Note Reader's other modes (Interval Reader and Chord Reader until 10 December 2026).
  "note-reader:intervals",
  "note-reader:chords",
  // The Staff Reader's Scales (Scale Reader until 11 December 2026).
  "note-reader:scales",
  "key-signature-reader",
];
/**
 * Presses one of a merged tool's mode buttons and waits for that mode. On a phone a mode may keep the switch
 * in the Settings panel (Fretboard Shapes): its copy there is pressed instead. The readers' modes show their
 * question at once; the Ear Trainer's wait for Start.
 */
async function chooseRead(frame: FrameLocator, read: string) {
  const button = frame.locator(
    `#read-switch button[data-read="${read}"], #task-switch button[data-task="${read}"], [data-switch="${read}"]`,
  );
  if (await button.isVisible()) await button.press("Enter");
  else
    await frame
      .locator(`[data-switch-to="${read}"]`)
      .first()
      .evaluate((copy) => (copy as HTMLElement).click());
  await expect(button).toHaveAttribute("aria-pressed", "true");
  if (
    !["chords", "scales", "progressions"].includes(read) ||
    (await frame.locator("#hear-switch").count()) === 0
  )
    await expect(frame.locator("#feedback")).not.toHaveText("");
}

// A long hint: two lines at phone width.
const LONG_HINT =
  "The root is F♯, not B♭. Only the 3rd differs: minor has a minor 3rd, major a major 3rd.";

for (const width of [375, 1280]) {
  for (const entry of ALL) {
    const [file, read] = entry.split(":");
    test(`${entry}: no control moves when the hint line appears (${width}px)`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: width === 375 ? 812 : 900 });
      await page.goto(`/templates/${file}`);
      const frame = toolFrame(page);
      // A merged tool's first mode may have no hint line: choose the mode first.
      await expect(
        frame.locator(read ? '[id$="-switch"]' : "#pairHint"),
      ).toBeAttached({ timeout: 15_000 });
      if (read) await chooseRead(frame, read);
      await expect(frame.locator("#pairHint")).toBeAttached();
      // Start a question where the quiz has a Start (or Play): its answers are then on screen.
      for (const selector of [
        "#start.lab-primary:visible",
        "#next.lab-primary:visible",
        "#start > button:visible",
      ]) {
        const button = frame.locator(selector);
        if ((await button.count()) && (await button.isEnabled())) {
          await button.press("Enter");
          break;
        }
      }
      await page.waitForTimeout(400);
      const shift = await hintShift(frame, LONG_HINT);
      expect(shift.controls, "controls measured").toBeGreaterThan(0);
      expect(shift.px, `moved: ${shift.which}`).toBeLessThanOrEqual(3);
    });
  }
}

const QUIZZES: {
  file: string;
  /** Note Reader's mode to press first. */
  read?: string;
  /** Start a question (if the quiz needs a button for it). */
  start?: (frame: FrameLocator) => Promise<void>;
  /** Pick an answer; the hint shows if it was wrong. */
  pick: (frame: FrameLocator, attempt: number) => Promise<void>;
  /** Go on to the next question. */
  next: (frame: FrameLocator) => Promise<void>;
}[] = [
  {
    file: "interval-ear",
    // Start asks the first question; after an answer, Next asks the next one.
    start: async (frame) => {
      const next = frame.locator("#next");
      const button = (await next.isVisible())
        ? next
        : frame.locator("#start > button");
      await expect(button).toBeEnabled();
      await button.press("Enter");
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
    file: "note-reader",
    read: "chords",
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
  test(`${quiz.file}${quiz.read ? `:${quiz.read}` : ""}: a wrong answer gets a hint line that fits a phone`, async ({
    page,
  }, info) => {
    await page.setViewportSize(PHONE);
    await page.goto(`/templates/${quiz.file}`);
    const frame = toolFrame(page);
    await expect(frame.locator("#feedback")).toBeAttached({ timeout: 15_000 });
    if (quiz.read) await chooseRead(frame, quiz.read);
    const hint = frame.locator("#pairHint");
    await expect(hint).toBeHidden();
    let shown = false;
    for (let attempt = 0; attempt < 12 && !shown; attempt++) {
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
        // Nothing moved for it.
        const shift = await hintShift(frame);
        expect(shift.px, `moved: ${shift.which}`).toBeLessThanOrEqual(3);
        // The next question clears it.
        await quiz.next(frame);
        await quiz.start?.(frame);
        await expect(hint).toBeHidden();
      } else await quiz.next(frame);
    }
    expect(shown).toBe(true);
  });
}
