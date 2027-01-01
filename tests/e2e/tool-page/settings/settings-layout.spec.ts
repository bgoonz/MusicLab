import { expect, test, type FrameLocator, type Page } from "@playwright/test";
import { runTool, toolFile, toolFrame } from "../../helpers";

/**
 * Settings on a computer (Bryan, 12 December 2026: the Looper's Advanced "is a mess"). In a `.lab-settings`
 * grid a checkbox's box and words share a line, a hint goes under the words (not beside them as a column of
 * one or two words a line), a field with a hint takes its own row so its neighbours don't sink, and fields
 * in a row keep their controls level. On a phone the same settings are in the Settings panel.
 */
const SAMPLE = toolFile(
  "settings-layout-sample",
  `<div class="lab-settings" style="--lab-settings-min: 150px">` +
    `<label id="hinted"><input type="checkbox" /> Count in one bar <span class="lab-muted">(before the first loop and each overdub, and again after a long pause)</span></label>` +
    `<label id="plain" class="lab-row" style="gap: 8px"><input type="checkbox" /> I'll play it (click only)</label>` +
    `<label id="short"><input type="checkbox" /> Swing</label>` +
    `<label id="speed"><span class="lab-label">Speed</span><select><option>Slow</option></select></label>` +
    `<label id="key"><span class="lab-label">Key</span><select><option>C major</option></select></label>` +
    `<label id="sound"><span class="lab-label">Sound</span><select><option>Piano</option></select></label>` +
    `<label id="unbleed"><span class="lab-label">Take the loop out</span><select><option>Always</option></select>` +
    `<span class="lab-muted">The speaker's sound reaches the microphone; this takes it back out when it can tell it from your playing.</span></label>` +
    `</div><p>Settings layout sample.</p>`,
  { title: "Settings Layout Sample", description: "A settings grid." },
);

type Box = { top: number; bottom: number; left: number; right: number };

/** Where a checkbox label's box, its words (first line) and its hint are. */
function checkbox(frame: FrameLocator, selector: string) {
  return frame.locator(selector).evaluate((label) => {
    const rect = (r: DOMRect) => ({
      top: r.top,
      bottom: r.bottom,
      left: r.left,
      right: r.right,
    });
    const words = [...label.childNodes].find(
      (node) => node.nodeType === Node.TEXT_NODE && node.textContent!.trim(),
    )!;
    const range = document.createRange();
    range.selectNodeContents(words);
    const hint = label.querySelector(".lab-muted");
    return {
      box: rect(label.querySelector("input")!.getBoundingClientRect()),
      firstLine: rect(range.getClientRects()[0]!),
      hint: hint ? rect(hint.getBoundingClientRect()) : null,
    };
  });
}

const middle = (box: Box) => (box.top + box.bottom) / 2;

function expectOnOneLine(box: Box, firstLine: Box) {
  expect(middle(box), "the box sits on its words' first line").toBeGreaterThan(
    firstLine.top,
  );
  expect(middle(box)).toBeLessThan(firstLine.bottom);
  expect(firstLine.left, "the words follow the box").toBeGreaterThan(box.right);
}

/** The words start beside the box, not on a line of their own under it. */
function expectBeside(box: Box, firstLine: Box) {
  expect(firstLine.left, "the words follow the box").toBeGreaterThan(box.right);
  expect(firstLine.top, "the words start beside the box").toBeLessThan(
    box.bottom,
  );
}

function expectHintUnder(
  { box, firstLine, hint }: { box: Box; firstLine: Box; hint: Box | null },
  minWidth: number,
) {
  expect(hint).not.toBeNull();
  expect(hint!.top, "the hint is under the words").toBeGreaterThanOrEqual(
    firstLine.bottom - 1,
  );
  expect(hint!.left, "the hint lines up with the words").toBeGreaterThan(
    box.right,
  );
  expect(
    hint!.right - hint!.left,
    "the hint has room, not a word or two a line",
  ).toBeGreaterThan(minWidth);
}

async function openSample(page: Page) {
  await runTool(page, SAMPLE);
  await page.goto("/t/settings-layout-sample");
  const frame = toolFrame(page);
  await expect(frame.getByText("Settings layout sample.")).toBeVisible({
    timeout: 15_000,
  });
  return frame;
}

test.describe("on a computer", () => {
  test.use({ viewport: { width: 1280, height: 900 } });

  test("a checkbox's hint goes under its words, and fields in a row stay level", async ({
    page,
  }) => {
    const frame = await openSample(page);
    const hinted = await checkbox(frame, "#hinted");
    expectOnOneLine(hinted.box, hinted.firstLine);
    expectHintUnder(hinted, 300);

    // A checkbox label that is also a .lab-row keeps its words beside the box in a narrow column.
    const plain = await checkbox(frame, "#plain");
    expectBeside(plain.box, plain.firstLine);

    // Fields that share a row have their controls level, a one-line checkbox too: a tall cell doesn't push
    // its neighbours down.
    const cells = await frame
      .locator(".lab-settings > label")
      .evaluateAll((labels) =>
        labels.map((label) => {
          const cell = label.getBoundingClientRect();
          const control = label.querySelector("select, input")!;
          const r = control.getBoundingClientRect();
          return {
            id: label.id,
            top: cell.top,
            bottom: cell.bottom,
            control: (r.top + r.bottom) / 2,
            select: control.tagName === "SELECT",
          };
        }),
      );
    for (const a of cells.filter((cell) => cell.select))
      for (const b of cells.filter((c) => c.select || c.id === "short")) {
        const sameRow = a.top < b.bottom - 4 && b.top < a.bottom - 4;
        if (a === b || !sameRow) continue;
        expect(
          Math.abs(a.control - b.control),
          `${a.id} and ${b.id} share a row, so their controls are level`,
        ).toBeLessThanOrEqual(3);
      }
  });

  test("the Looper's Advanced: hints under their words, Measure beside its line with the note below", async ({
    page,
  }) => {
    await page.goto("/templates/looper");
    const frame = toolFrame(page);
    const advanced = frame.locator("#more-options");
    await expect(advanced).toBeVisible({ timeout: 20_000 });
    await advanced.evaluate((details) => {
      (details as HTMLDetailsElement).open = true;
    });
    for (const id of ["#countIn", "#headphones", "#trim"]) {
      const label = `label:has(> ${id})`;
      await expect(frame.locator(label)).toBeVisible();
      const found = await checkbox(frame, label);
      expectOnOneLine(found.box, found.firstLine);
      expectHintUnder(found, 300);
    }
    const timing = (await frame.locator("#timing").boundingBox())!;
    const measure = (await frame.locator("#measure").boundingBox())!;
    const note = (await frame
      .locator(".overdub-timing > .lab-muted")
      .boundingBox())!;
    expect(
      measure.y + measure.height / 2,
      "Measure is on the timing line",
    ).toBeGreaterThan(timing.y);
    expect(measure.y + measure.height / 2).toBeLessThan(
      timing.y + timing.height,
    );
    expect(note.y, "the note is under the button").toBeGreaterThanOrEqual(
      measure.y + measure.height - 1,
    );
    expect(
      Math.abs(note.x - timing.x),
      "the note starts the line",
    ).toBeLessThan(2);
  });
});

test.describe("on a phone", () => {
  test.use({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  });

  test("in the Settings panel a checkbox's hint is under its words", async ({
    page,
  }) => {
    const frame = await openSample(page);
    await page.getByTestId("tool-panel").click();
    const panel = frame.getByRole("dialog", { name: "Settings" });
    await expect(panel.locator("#hinted")).toBeVisible();
    const hinted = await checkbox(frame, ".lab-panel #hinted");
    expectOnOneLine(hinted.box, hinted.firstLine);
    expectHintUnder(hinted, 200);
    // A tap target at least 40px tall, as before.
    expect(
      (await panel.locator("#plain").boundingBox())!.height,
    ).toBeGreaterThanOrEqual(40);
  });
});
