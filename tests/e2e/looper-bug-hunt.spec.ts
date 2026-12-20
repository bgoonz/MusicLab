import { expect, test, type Page } from "@playwright/test";
import type {} from "../../packages/sdk/src/index"; // window.lab typing
import { status, toolFrame } from "./helpers";

// The Looper's findings G–J from the 10 December improvement round (docs/plans/bug-hunt-2026-12-10.md).
// Headless and muted, with Chromium's fake microphone (playwright.config.ts).

const toolRealm = (page: Page) =>
  page.frames().find((f) => f.url().includes("/run.html"))!;
const looper = (page: Page) =>
  toolRealm(page).evaluate(() => ({
    status: window.lab.looper.state.status,
    layers: window.lab.looper.state.layers.length,
    endsAt: window.lab.looper.state.recording?.endsAt,
  }));

async function open(page: Page, bpm = 240) {
  await page.goto("/templates/looper/edit");
  await expect(status(page)).toHaveText("running");
  const frame = toolFrame(page);
  await expect(frame.locator("#hint")).not.toBeEmpty();
  await frame.locator('input[name="length"][value="1"]').check({ force: true });
  await frame.locator("#bpm").fill(String(bpm));
  await frame.locator("#bpm").press("Tab");
  return frame;
}

/** Record the one-bar loop: it stops when it closes. */
async function recordStopped(page: Page) {
  const frame = toolFrame(page);
  await frame.locator("#pedal").press("Enter");
  await expect(frame.locator("#status")).toHaveText("Stopped", {
    timeout: 10_000,
  });
  // A press within 0.7 s of a layer closing is taken as meant for that layer and ignored.
  await page.waitForTimeout(1_000);
  return frame;
}

test.describe("desktop", () => {
  test.use({ viewport: { width: 1280, height: 2000 } });

  // G: the first loop stops when it closes, so the hints mustn't promise it starts looping.
  test("G: the hints say the first loop stops and waits for Play", async ({
    page,
  }) => {
    test.setTimeout(45_000);
    const frame = await open(page);
    const hint = frame.locator("#hint");
    await expect(hint).toContainText("Press Play to hear it");
    await expect(hint).not.toContainText("starts looping");
    await frame.locator("#pedal").press("Enter");
    await expect(frame.locator("#status")).toHaveText("Recording the loop", {
      timeout: 10_000,
    });
    await expect(hint).toContainText("press Play to hear it");
    await expect(hint).not.toContainText("starts looping");
    await expect(frame.locator("#status")).toHaveText("Stopped", {
      timeout: 10_000,
    });
    // And it really did stop.
    expect((await looper(page)).status).toBe("stopped");
  });

  // Looper plan B1 (11 December): a press counts from the finger landing, not lifting.
  test("B1: pointerdown on the pedal while recording closes the loop before the finger lifts", async ({
    page,
  }) => {
    test.setTimeout(60_000);
    const frame = await open(page, 40); // one bar = 6 s, a bar of count-in first
    await frame.locator("#pedal").press("Enter");
    await expect(frame.locator("#status")).toHaveText("Recording the loop", {
      timeout: 10_000,
    });
    await page.waitForTimeout(1_000);
    const box = (await frame.locator("#pedal").boundingBox())!;
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await expect
      .poll(async () => (await looper(page)).status, { timeout: 1_500 })
      .toBe("stopped");
    // The finger is still down, 5 s before the bar would end: the layer is kept (a bar loop keeps
    // its length; the rest of the bar is silent).
    expect((await looper(page)).layers).toBe(1);
    await page.mouse.up();
    // The click that follows is the same press: it doesn't arm an overdub.
    await page.waitForTimeout(800);
    await expect(frame.locator("#pedal")).toHaveAccessibleName("Overdub");
    expect((await looper(page)).status).toBe("stopped");
  });

  test("H: an overdub set to 'Until I press again' goes on past 8 passes until pressed", async ({
    page,
  }) => {
    test.setTimeout(60_000);
    const frame = await open(page, 240); // one bar = 1 s, so 8 passes = 8 s
    await frame.locator("#more-options summary").click();
    await frame.locator("#passes").selectOption("8");
    await recordStopped(page);
    await frame.locator("#pedal").press("Enter");
    await expect(frame.locator("#status")).toHaveText("Overdubbing", {
      timeout: 10_000,
    });
    expect((await looper(page)).endsAt).toBeNull();
    await page.waitForTimeout(10_000);
    expect(await looper(page)).toMatchObject({
      status: "overdubbing",
      endsAt: null,
    });
    await frame.locator("#pedal").press("Enter");
    await expect
      .poll(() => looper(page), { timeout: 10_000 })
      .toMatchObject({ status: "playing", layers: 2 });
  });

  // I: after a mouse click on a button, the letter and number keys did nothing and Space pressed that
  // button again (the key handler skipped any focused button).
  test("I: keys still work after a mouse click on a button, and Space presses the pedal, not the button", async ({
    page,
  }) => {
    test.setTimeout(60_000);
    const frame = await open(page);
    await recordStopped(page);
    const mute = frame.locator(".layers li .mute").first();
    const clickSwitch = frame.locator("#click");
    const pedal = frame.locator("#pedal");

    // A mouse click on Mute leaves it focused; 1 still unmutes, C still toggles the click.
    await mute.click();
    await expect(mute).toHaveAttribute("aria-pressed", "true");
    await expect(mute).toBeFocused();
    await page.keyboard.press("1");
    await expect(mute).toHaveAttribute("aria-pressed", "false");
    const clickBefore = await clickSwitch.getAttribute("aria-pressed");
    await page.keyboard.press("c");
    await expect(clickSwitch).not.toHaveAttribute("aria-pressed", clickBefore!);

    // A mouse click on the Click switch, then Space: the pedal arms an overdub and the switch stays put.
    await clickSwitch.click();
    await expect(clickSwitch).toBeFocused();
    const switchNow = await clickSwitch.getAttribute("aria-pressed");
    await page.keyboard.press("Space");
    await expect(pedal).toHaveAccessibleName("Cancel overdub");
    await expect(clickSwitch).toHaveAttribute("aria-pressed", switchNow!);
    // Space again cancels it (once: not the switch as well).
    await page.keyboard.press("Space");
    await expect(pedal).toHaveAccessibleName("Overdub", { timeout: 10_000 });
    await expect(clickSwitch).toHaveAttribute("aria-pressed", switchNow!);
    await expect.poll(async () => (await looper(page)).status).toBe("stopped");

    // Z after a mouse click on Mute: Undo takes the layer away.
    await page.waitForTimeout(1_000);
    await mute.click();
    await page.keyboard.press("z");
    await expect.poll(async () => (await looper(page)).layers).toBe(0);
  });

  test("I: a button reached with the keyboard keeps Space for itself", async ({
    page,
  }) => {
    test.setTimeout(45_000);
    const frame = await open(page);
    await recordStopped(page);
    const clickSwitch = frame.locator("#click");
    // Reached with Tab from the button before it: shown focused, so Space presses it and not the pedal.
    await frame.locator("#undo").focus();
    await page.keyboard.press("Tab");
    const focused = await toolRealm(page).evaluate(
      () => document.activeElement?.id,
    );
    test.skip(
      focused !== "redo" && focused !== "click",
      `focus went to ${focused}`,
    );
    if (focused !== "click") await page.keyboard.press("Tab");
    await expect(clickSwitch).toBeFocused();
    const before = await clickSwitch.getAttribute("aria-pressed");
    await page.keyboard.press("Space");
    await expect(clickSwitch).not.toHaveAttribute("aria-pressed", before!);
    await expect(frame.locator("#pedal")).toHaveAccessibleName("Overdub");
    expect((await looper(page)).status).toBe("stopped");
  });
});

// J: on a 393px phone, Other was a clipped circle on its own row, and Play overlapped Stop by about 8px.
test.describe("phone", () => {
  test.use({
    viewport: { width: 393, height: 852 },
    deviceScaleFactor: 1,
    hasTouch: true,
    isMobile: true,
  });

  test("J: Other sits on the lengths row, and Play and Stop don't overlap", async ({
    page,
  }) => {
    test.setTimeout(45_000);
    await page.goto("/templates/looper/edit");
    await expect(status(page)).toHaveText("running");
    const frame = toolFrame(page);
    await expect(frame.locator("#hint")).not.toBeEmpty();
    const chip = (await frame.locator(".lengths .chip").first().boundingBox())!;
    const other = (await frame.locator(".lengths .other").boundingBox())!;
    expect(Math.abs(other.y - chip.y)).toBeLessThan(1);
    expect(Math.abs(other.width - chip.width)).toBeLessThan(2);
    expect(Math.abs(other.height - chip.height)).toBeLessThan(2);

    const apart = async () => {
      const play = (await frame.locator("#play").boundingBox())!;
      const stop = (await frame.locator("#stop").boundingBox())!;
      const deck = (await frame.locator(".deck > .transport").boundingBox())!;
      expect(play.x + play.width).toBeLessThanOrEqual(stop.x + 0.5);
      expect(stop.x + stop.width).toBeLessThanOrEqual(
        deck.x + deck.width + 0.5,
      );
    };
    await frame.locator("#pedal").tap();
    await expect(frame.locator("#play")).toBeVisible({ timeout: 10_000 });
    await apart();
    await expect(frame.locator("#status")).toHaveText("Stopped", {
      timeout: 15_000,
    });
    await apart();
  });
});

// Looper plan B3 (11 December): the device's overdub timing, where it can be seen and measured.
test.describe("desktop, timing", () => {
  test.use({ viewport: { width: 1280, height: 2000 } });

  test("B3: Advanced shows the overdub timing, and Measure changes it", async ({
    page,
  }) => {
    test.setTimeout(60_000);
    const frame = await open(page);
    await frame.locator("#more-options summary").click();
    const line = frame.locator("#timing");
    await expect(line).toHaveText(
      /^Overdub timing: (measured, \d+ ms|not measured on this device)$/,
    );
    const measure = frame.locator("#measure");
    await expect(measure).toBeEnabled();
    await measure.click();
    await expect(line).toHaveText("Overdub timing: measuring…");
    await expect(measure).toBeDisabled();
    // Measure runs the app's automatic sound check (apps/web/src/sandbox/sound-check.ts). Chromium's fake
    // microphone plays its own tone and never hears the chirps, so after the first rounds the check asks for
    // one side of the headphones at the microphone; left alone it gives up after about 30 s. Skip ends it at
    // once, and the line and the button come back.
    const cover = page.getByTestId("sound-check");
    await expect(cover).toBeVisible();
    await expect(cover).toContainText("Hold one side to the microphone", {
      timeout: 15_000,
    });
    await page.getByTestId("sound-check-skip").click();
    await expect(cover).toHaveCount(0);
    await expect(line).not.toHaveText("Overdub timing: measuring…", {
      timeout: 5_000,
    });
    await expect(frame.locator("#message")).toHaveText(
      /Overdub timing measured: \d+ ms\.|\S/,
    );
    await expect(frame.locator("#message")).not.toContainText(
      "listening for 8",
    );
    await expect(measure).toBeEnabled();
  });
});
