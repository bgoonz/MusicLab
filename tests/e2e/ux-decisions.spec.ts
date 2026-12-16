import { expect, test } from "@playwright/test";
import { toolFrame } from "./helpers";

// Bryan's UX decisions of 7 December 2026 (docs/plans/ux-decisions-2026-12-07.md).

test("on a phone, the listening sign sits in the tool bar, never over the tool: pressing Start moves nothing", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  // Long Tones: Intonation Map was here until it was merged into Intonation Drone (10 December 2026).
  await page.goto("/practice/chromatic-tuner");
  const frame = toolFrame(page);
  const start = frame.getByRole("button", {
    name: "Start listening",
    exact: true,
  });
  await expect(start).toBeVisible({ timeout: 15_000 });
  const iframe = page.locator('iframe[data-testid="tool-iframe"]');
  const bar = page.getByTestId("tool-bar");
  const buttonX = async () =>
    Promise.all(
      ["tool-reset", "tool-full-screen"].map(
        async (id) => (await page.getByTestId(id).boundingBox())!.x,
      ),
    );
  const before = {
    iframe: (await iframe.boundingBox())!.y,
    bar: (await bar.boundingBox())!.height,
    start: (await start.boundingBox())!.y,
    buttons: await buttonX(),
  };

  await start.click();
  const sign = page.getByTestId("listening");
  await expect(sign).toBeVisible();
  await expect(sign.getByRole("button", { name: "Stop mic" })).toBeVisible();
  // The bar keeps its one row and the tool doesn't move down.
  expect(
    Math.abs((await bar.boundingBox())!.height - before.bar),
  ).toBeLessThanOrEqual(1);
  expect(
    Math.abs((await iframe.boundingBox())!.y - before.iframe),
  ).toBeLessThanOrEqual(1);
  expect(
    Math.abs(
      (await frame
        .getByRole("button", { name: "Stop listening", exact: true })
        .boundingBox())!.y - before.start,
    ),
  ).toBeLessThanOrEqual(3);
  // In the bar's row (Bryan, 10 December 2026: "This listening shouldn't obstruct the tool"): inside the
  // bar, above the tool, left of Reset and Full screen, which stay where they were; its words stay for
  // screen readers.
  const box = (await sign.boundingBox())!;
  const barBox = (await bar.boundingBox())!;
  expect(box.y).toBeGreaterThanOrEqual(barBox.y - 1);
  expect(box.y + box.height).toBeLessThanOrEqual(barBox.y + barBox.height + 1);
  expect(box.y + box.height).toBeLessThanOrEqual(
    (await iframe.boundingBox())!.y + 1,
  );
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(
    (await page.getByTestId("tool-reset").boundingBox())!.x,
  );
  expect(await buttonX()).toEqual(before.buttons);
  await expect(sign).toContainText("Listening to the microphone");

  await sign.getByRole("button", { name: "Stop mic" }).click();
  await expect(sign).toBeHidden();
});

test("a practice page names the tool by its short name; the search title stays in <title>", async ({
  page,
}) => {
  // Tuner and Drone (Intonation Drone joined the Chromatic Tuner on 12 December 2026).
  await page.goto("/practice/chromatic-tuner");
  await expect(page.getByTestId("practice-title")).toHaveText(
    "Tuner and Drone",
  );
  await expect(page).toHaveTitle(/^Chromatic Tuner and Drone · /);
  await expect(page.locator('meta[name="description"]')).toHaveAttribute(
    "content",
    /.+/,
  );
});

test("signed out, a scored run on a public page asks to sign in to keep the score, and Not now puts it away", async ({
  page,
}) => {
  await page.goto("/practice/interval-ear-training");
  const frame = toolFrame(page);
  await expect(frame.locator("#start")).toBeVisible({ timeout: 15_000 });
  // The Sign in button shows only where accounts are set up (Firebase in .env.local).
  const accounts = await page.getByTestId("sign-in").first().isVisible();
  const iframe = page.locator('iframe[data-testid="tool-iframe"]');
  const top = (await iframe.boundingBox())!.y;
  await frame.locator("#start").click();
  await frame.getByRole("button", { name: "perfect 5th" }).click();
  const ask = page.getByTestId("keep-score");
  if (!accounts) {
    // Without accounts there's nothing to sign in to, so nothing is asked.
    await page.waitForTimeout(3_000);
    await expect(ask).toHaveCount(0);
    return;
  }
  await expect(ask).toContainText("Sign in to keep your score.", {
    timeout: 6_000,
  });
  // It floats: the tool hasn't moved, and it's still playable.
  expect(Math.abs((await iframe.boundingBox())!.y - top)).toBeLessThanOrEqual(
    1,
  );
  await ask.getByRole("button", { name: "Not now" }).click();
  await expect(ask).toBeHidden();
  // Not asked again on this visit.
  await frame.locator("#start").click();
  await frame.getByRole("button", { name: "perfect 5th" }).click();
  await page.waitForTimeout(3_000);
  await expect(ask).toHaveCount(0);
});
