import { expect, test, type Locator, type Page } from "@playwright/test";
import { consolePanel, openCode, status, toolFrame } from "../../helpers";

/**
 * Opens a template, waits for its first question, and gives the tool frame and the sandbox frame (for its state).
 * `read` presses one of the reader's mode buttons first (Intervals, Scales, Chords).
 */
async function open(page: Page, id: string, read?: string) {
  await page.goto(`/templates/${id}/edit`);
  await expect(status(page)).toHaveText("running");
  const frame = toolFrame(page);
  await expect(frame.locator("#feedback, #prompt").first()).not.toHaveText("");
  if (read) {
    const button = frame.locator(`#read-switch button[data-read="${read}"]`);
    await button.press("Enter");
    await expect(button).toHaveAttribute("aria-pressed", "true");
    await expect(frame.locator("#feedback")).not.toHaveText("");
  }
  // The frame behind the tool's iframe (the page may hold other sandbox frames).
  const sandbox = (await (await page
    .locator('iframe[data-testid="tool-iframe"]')
    .elementHandle())!.contentFrame())!;
  await expect.poll(() => sandbox.evaluate("Boolean(current)")).toBe(true);
  await settled(page);
  return { frame, sandbox };
}

/**
 * Waits until the app has stopped resizing the tool's frame. The staff draws after the first question,
 * the frame grows to fit it, and a click aimed before that lands where the button used to be.
 */
async function settled(page: Page) {
  const height = () =>
    page
      .locator('iframe[data-testid="tool-iframe"]')
      .evaluate((el) => el.getBoundingClientRect().height);
  let last = -1;
  await expect
    .poll(
      async () => {
        const now = await height();
        const steady = now === last;
        last = now;
        return steady;
      },
      { intervals: [250] },
    )
    .toBe(true);
}

/** Answers with a button the way a keyboard does (focus, Enter), so a frame that moves can't make it miss. */
const press = (button: Locator) => button.press("Enter");

async function noConsoleErrors(page: Page) {
  await openCode(page);
  await expect(consolePanel(page).locator("li.error, li.warn")).toHaveCount(0);
}

test("note reader, intervals: the right interval is marked right and counted", async ({
  page,
}) => {
  const { frame, sandbox } = await open(page, "note-reader", "intervals");
  const id = (await sandbox.evaluate("current.interval.id")) as string;
  await press(frame.locator(`#rowSingle button[data-value="${id}"]`));
  await expect(frame.locator("#feedback")).toHaveText(
    /^Right: .+ is an? .+\.$/,
  );
  await expect(frame.locator("#score")).toHaveText("1 / 1");
  await press(frame.locator("#next"));
  await expect(frame.locator("#score")).toHaveText("1 / 1");
  await noConsoleErrors(page);
});

test("note reader, chords: root and quality; a wrong root says how to find it", async ({
  page,
}) => {
  const { frame, sandbox } = await open(page, "note-reader", "chords");
  const [root, symbol] = (await sandbox.evaluate(
    "[current.root, current.type.symbol]",
  )) as [string, string];
  await press(frame.locator(`#rowRoot button[data-value="${root}"]`));
  await press(frame.locator(`#rowQuality button[data-value="${symbol}"]`));
  await expect(frame.locator("#feedback")).toHaveText(/^Right: /);
  await press(frame.locator("#next"));
  const wrong = (await sandbox.evaluate(
    "current.root === 'C' ? 'D' : 'C'",
  )) as string;
  await press(frame.locator(`#rowRoot button[data-value="${wrong}"]`));
  await press(frame.locator("#rowQuality button").first());
  await expect(frame.locator("#feedback")).toHaveText(/^It's /);
  await expect(frame.locator("#rowRoot button.lab-correct")).toHaveCount(1);
  await noConsoleErrors(page);
});

test("staff reader: the four modes are on screen, and each shows its own question", async ({
  page,
}) => {
  await page.goto("/templates/note-reader/edit");
  await expect(status(page)).toHaveText("running");
  const frame = toolFrame(page);
  const buttons = frame.locator("#read-switch button");
  await expect(buttons).toHaveText(["Notes", "Intervals", "Scales", "Chords"]);
  await expect(buttons.first()).toHaveAttribute("aria-pressed", "true");
  await expect(frame.locator("lab-keyboard")).toBeVisible();
  await buttons.nth(1).press("Enter");
  await expect(buttons.nth(1)).toHaveAttribute("aria-pressed", "true");
  await expect(buttons.first()).toHaveAttribute("aria-pressed", "false");
  await expect(frame.locator("#rowSingle button").first()).toBeVisible();
  await expect(frame.locator("lab-keyboard")).toHaveCount(0);
  // Scales (Scale Reader until 11 December 2026).
  await buttons.nth(2).press("Enter");
  await expect(frame.locator("#rowType button").first()).toBeVisible();
  await expect(frame.locator("#rowSingle")).toHaveCount(0);
  await buttons.nth(3).press("Enter");
  await expect(frame.locator("#rowRoot button").first()).toBeVisible();
  await expect(frame.locator("#rowType")).toHaveCount(0);
  await buttons.first().press("Enter");
  await expect(frame.locator("lab-keyboard")).toBeVisible();
  await expect(frame.locator("#rowRoot")).toHaveCount(0);
  await noConsoleErrors(page);
});

test("note reader: the mode buttons fit one row on a phone", async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/templates/note-reader/edit");
  await expect(status(page)).toHaveText("running");
  const frame = toolFrame(page);
  const buttons = frame.locator("#read-switch button");
  await expect(buttons.first()).toBeVisible();
  const tops = await buttons.evaluateAll((els) =>
    els.map((el) => Math.round(el.getBoundingClientRect().top)),
  );
  expect(new Set(tops).size).toBe(1);
  const fits = await frame
    .locator("#read-switch")
    .evaluate((el) => el.scrollWidth <= el.clientWidth + 1);
  expect(fits).toBe(true);
});

test("scale reader: tonic by letter keys, type by number key", async ({
  page,
}) => {
  // The Staff Reader's Scales (Scale Reader until 11 December 2026).
  const { frame, sandbox } = await open(page, "note-reader", "scales");
  const [tonic, scale] = (await sandbox.evaluate(
    "[current.tonic, current.type.scale]",
  )) as [string, string];
  const index = await frame
    .locator("#rowType button")
    .evaluateAll(
      (buttons, scale) =>
        buttons.findIndex((b) => (b as HTMLElement).dataset.value === scale),
      scale,
    );
  await frame.locator("#staff").click();
  await page.keyboard.press(tonic[0]!.toLowerCase());
  if (tonic[1] === "#") await page.keyboard.press("#");
  if (tonic[1] === "b") await page.keyboard.press("-");
  await page.keyboard.press(String(index + 1));
  await expect(frame.locator("#feedback")).toHaveText(/^Right: /);
  await noConsoleErrors(page);
});

test("key signature reader: names the key, and explains a miss", async ({
  page,
}) => {
  const { frame, sandbox } = await open(page, "key-signature-reader");
  await frame.locator("#modes").selectOption("pair");
  await expect(frame.locator("#prompt")).toHaveText(
    "Which major and minor keys?",
  );
  // The minor row makes the tool taller and the app resizes its frame: let it settle.
  await settled(page);
  const [major, minor] = (await sandbox.evaluate(
    "[current.signature.major, current.signature.minor]",
  )) as [string, string];
  await press(frame.locator(`#rowMajor button[data-value="${major}"]`));
  await press(frame.locator(`#rowMinor button[data-value="${minor}"]`));
  await expect(frame.locator("#feedback")).toHaveText(
    /^Right: .+ major and .+ minor\.$/,
  );
  await press(frame.locator("#next"));
  await frame.locator("#modes").selectOption("major");
  await expect(frame.locator("#rowMinor")).toBeHidden();
  const wrong = (await sandbox.evaluate(
    "current.signature.major === 'B' ? 'C' : 'B'",
  )) as string;
  await press(frame.locator(`#rowMajor button[data-value="${wrong}"]`));
  await expect(frame.locator("#feedback")).toHaveText(/^It's .+ major\. /);
  await expect(frame.locator("#hear")).toBeVisible();
  await noConsoleErrors(page);
});

// E♯ has no button: the letter alone isn't what was typed, so it isn't graded, but Enter takes it (bug hunt, 30 December).
for (const [entry, before] of [
  ["key-signature-reader", null],
  ["note-reader:scales", "#rowType button"],
  ["note-reader:chords", "#rowQuality button"],
] as const)
  test(`${entry}: after a sign that makes no name on the buttons, Enter checks the letter typed`, async ({
    page,
  }) => {
    const [id, read] = entry.split(":");
    const { frame } = await open(page, id!, read);
    // The other half of the answer first, so the letter is the last thing it waits for.
    if (before) await press(frame.locator(before).first());
    else await frame.locator("#modes").selectOption("major");
    await settled(page);
    await frame.locator("#staff").click();
    await page.keyboard.press("e");
    await page.keyboard.press("#");
    // Longer than the wait for a sign.
    await page.waitForTimeout(900);
    await expect(frame.locator("#feedback")).not.toHaveText(/^(Right: |It's )/);
    await page.keyboard.press("Enter");
    await expect(frame.locator("#feedback")).toHaveText(/^(Right: |It's )/);
  });

// note-reader:scales is the Staff Reader's Scales (Scale Reader until 11 December 2026).
for (const entry of ["note-reader:scales", "key-signature-reader"])
  // It used to lock them (batch 9: nothing half-applies).
  test(`${entry}: a new choice in a challenge ends it`, async ({ page }) => {
    const [id, read] = entry.split(":") as [string, string | undefined];
    const { frame } = await open(page, id, read);
    await press(frame.locator("#challenge"));
    await expect(frame.locator("#challenge")).toHaveText("Stop challenge");
    await expect(frame.locator("#challengeStats")).toBeVisible();
    await press(frame.locator("#challenge"));
    await expect(frame.locator("#challenge")).toHaveText("Challenge");
    await press(frame.locator("#challenge"));
    await expect(frame.locator("#challenge")).toHaveText("Stop challenge");
    await frame.locator("#clef").selectOption("bass");
    await expect(frame.locator("#challenge")).toHaveText("Challenge");
    await expect(frame.locator("#practiceStats")).toBeVisible();
    await expect(frame.locator("#staff")).toHaveAttribute("clef", "bass");
  });

// ---- Key Signatures: Read and Write (Key Signature Writer until 10 December 2026) ---------------------

const sandboxFrame = (page: Page) =>
  page.frames().find((f) => f.url().includes("/run"))!;

/** Key Signatures in the workshop, in Write. */
async function openWriter(page: Page) {
  await page.goto("/templates/key-signature-reader/edit");
  await expect(status(page)).toHaveText("running");
  const frame = toolFrame(page);
  const write = frame.getByRole("button", { name: "Write the signature" });
  await write.press("Enter");
  await expect(write).toHaveAttribute("aria-pressed", "true");
  return frame;
}

test("key signatures: Name the key and Write the signature are both on screen, each with its own question, and Write's first screen shows Check without scrolling", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/templates/key-signature-reader");
  const frame = toolFrame(page);
  const read = frame.getByRole("button", { name: "Name the key" });
  const write = frame.getByRole("button", { name: "Write the signature" });
  await expect(read).toBeVisible({ timeout: 15_000 });
  await expect(write).toBeVisible();
  await expect(read).toHaveAttribute("aria-pressed", "true");
  await expect(frame.locator(".staff-card")).toBeVisible();
  await expect(frame.locator("lab-staff-input")).toHaveCount(0);
  await write.press("Enter");
  await expect(write).toHaveAttribute("aria-pressed", "true");
  await expect(frame.locator("lab-staff-input")).toBeVisible();
  await expect(frame.locator("#prompt")).toHaveText(/ (major|minor)$/);
  await read.press("Enter");
  await expect(frame.locator("lab-staff-input")).toHaveCount(0);
  await expect(frame.locator(".staff-card")).toBeVisible();

  // Write's first screen.
  const button = frame.locator('#task-switch button[data-task="write"]');
  await button.press("Enter");
  await expect(button).toHaveAttribute("aria-pressed", "true");
  const check = frame.locator("#check");
  await expect(check).toBeVisible({ timeout: 15_000 });
  const box = (await check.boundingBox())!;
  expect(box.y + box.height).toBeLessThanOrEqual(800);
  // No Advanced section open by default (it keeps its few settings in view).
  await expect(frame.locator("details#advanced[open]")).toHaveCount(0);
  // Only one filled button on arrival.
  await expect(frame.locator("button.lab-primary:visible")).toHaveCount(1);
});

test("the key signature writer asks for signs when Check is pressed on an empty staff, and counts an empty staff right for a key with no sharps or flats", async ({
  page,
}) => {
  const frame = await openWriter(page);
  await expect(frame.locator("#prompt")).not.toHaveText("…");
  const prompt = await frame.locator("#prompt").textContent();
  await frame.getByRole("button", { name: "Check" }).press("Enter");
  await expect(frame.locator("#feedback")).toHaveText(
    "Add sharps or flats first.",
  );
  // Not graded, answer not shown: same key, streak untouched, Check still there.
  await expect(frame.locator("#prompt")).toHaveText(prompt!);
  await expect(frame.locator("#streak")).toHaveText("0");
  await expect(frame.getByRole("button", { name: "Next key" })).toBeHidden();
  await expect(frame.getByRole("button", { name: "Check" })).toBeEnabled();
  expect(
    await sandboxFrame(page).evaluate(`document.getElementById("entry").value`),
  ).toBe("");
  // The settings sit below the question and its buttons; the shortcut text isn't shown.
  const checkBox = (await frame.locator("#check").boundingBox())!;
  const clefBox = (await frame.locator("#clef").boundingBox())!;
  expect(clefBox.y).toBeGreaterThan(checkBox.y);
  expect(
    (await frame.locator("#entry .lab-staff-input-help").boundingBox())
      ?.height ?? 0,
  ).toBeLessThanOrEqual(1);

  // A key with no sharps or flats: the empty staff is right.
  await sandboxFrame(page).evaluate(
    `current = { tonic: "C", minor: false, kind: "sharps", count: 0 }`,
  );
  await frame.getByRole("button", { name: "Check" }).press("Enter");
  await expect(frame.locator("#feedback")).toHaveText(
    "Right: C major has no sharps or flats.",
  );
  await expect(frame.locator("#streak")).toHaveText("1");
});
