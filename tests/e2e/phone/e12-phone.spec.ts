import { devices, expect, test, type Page } from "@playwright/test";
import { MUTE_SCRIPT } from "../../mute";
import { runTool, toolFile, toolFrame } from "../helpers";

// The phone changes Bryan approved on 20 December 2026 (docs/human-tasks.md, E12), in WebKit at phone size.
// The build panel and the Workshop's order are in ai-progress-phone.spec.ts; Rhythm Reading's takes in
// rhythm-reading.spec.ts.
const { defaultBrowserType: _, ...iPhone } = devices["iPhone 13"];
test.use({ ...iPhone, browserName: "webkit", launchOptions: {} });

test.beforeEach(async ({ page }) => {
  await page.addInitScript(MUTE_SCRIPT);
});

/** The page inside the tool frame. */
const inTool = <T>(page: Page, run: () => T) =>
  toolFrame(page).locator("body").evaluate(run);

test("Templates starts with the ones opened last, newest first", async ({
  page,
}) => {
  await page.goto("/templates");
  await expect(page.getByTestId("all-templates")).toBeVisible();
  await expect(page.getByTestId("recent-templates")).toHaveCount(0);
  for (const id of ["groove-pads", "trade-fours"]) {
    await page.goto(`/templates/${id}`);
    await expect(toolFrame(page).locator("body")).toBeVisible();
  }
  await page.goto("/templates");
  const strip = page.getByTestId("recent-templates");
  await expect(strip.getByRole("link").locator("strong")).toHaveText([
    /Trade Fours/,
    /Groove Pads/,
  ]);
  // Searching shows only what matches, so the strip steps aside.
  await page.getByRole("searchbox").first().fill("metronome");
  await expect(strip).toHaveCount(0);
});

/** A few published tools, kept on this device: a rated one with a long category and name, and two plain ones. */
async function seedCommunity(page: Page) {
  await page.addInitScript(() =>
    localStorage.setItem("practice-lab:community", "device"),
  );
  await page.goto("/community");
  await page.evaluate(async () => {
    const path = "/src/services/community/community.ts";
    const { DeviceCommunity } = (await import(
      /* @vite-ignore */ path
    )) as typeof import("../../../apps/web/src/services/community/community");
    const store = new DeviceCommunity();
    const titles = [
      "Swing Eighths Drill",
      "Bow Speed",
      "Neapolitan and Augmented Sixth Chord Recognition",
    ];
    for (const [i, title] of titles.entries()) {
      const toolId = `tool-${i}-abc123`;
      const id = `someone-${i}_${toolId}`;
      const category = i === 2 ? "Ear training" : "Rhythm";
      const description = "Practice it slowly, then a little faster.";
      await store.publish({
        id,
        ownerId: `someone-${i}`,
        ownerName: "Maximiliana Featherstonehaugh",
        toolId,
        version: 1,
        title,
        description,
        category,
        tool: {
          manifest: {
            id: toolId,
            version: 1,
            sdkVersion: "0",
            title,
            description,
            category,
            permissions: [],
          },
          html: `<p id="ok">${title}</p>`,
        },
      });
      if (i === 2)
        await store.saveReview({
          toolKey: `community:${id}`,
          uid: "a",
          name: "Kim",
          rating: 10,
          text: "",
        });
    }
  });
  await page.reload();
}

for (const width of [360, 390, 430])
  test(`Community cards stand two across at ${width} px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await seedCommunity(page);
    const cards = page.getByTestId("community-card");
    await expect(cards.nth(1)).toBeVisible();
    const [a, b] = [
      (await cards.nth(0).boundingBox())!,
      (await cards.nth(1).boundingBox())!,
    ];
    expect(Math.abs(a.y - b.y)).toBeLessThan(2);
    expect(b.x).toBeGreaterThan(a.x + a.width);
    // The rating never runs into the category.
    const rated = cards.filter({ hasText: "10.0" });
    const [category, score] = [
      (await rated.getByText("Ear training").boundingBox())!,
      (await rated.getByText("10.0").boundingBox())!,
    ];
    expect(
      score.y >= category.y + category.height ||
        score.x >= category.x + category.width,
    ).toBe(true);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth - innerWidth,
      ),
    ).toBeLessThanOrEqual(0);
  });

test("a slider's track is coloured up to its handle, also when the tool moves it", async ({
  page,
}) => {
  await page.goto("/templates/groove-pads");
  await expect(toolFrame(page).locator("lab-play-button button")).toBeVisible();
  const fill = await inTool(page, () => {
    const slider = document.createElement("input");
    slider.type = "range";
    slider.min = "0";
    slider.max = "200";
    slider.value = "50";
    document.body.append(slider);
    const read = () => slider.style.getPropertyValue("--lab-fill");
    return new Promise<string[]>((resolve) =>
      requestAnimationFrame(() => {
        const first = read();
        slider.value = "100";
        resolve([first, read()]);
      }),
    );
  });
  expect(fill.map(Number)).toEqual([0.25, 0.5]);
});

test("Key Signatures' writing staff is large on a touch screen and never changes size", async ({
  page,
}) => {
  await page.goto("/templates/key-signature-reader");
  const tool = toolFrame(page);
  await expect(tool.locator("lab-play-button, #staff").first()).toBeVisible();
  await inTool(page, () =>
    document
      .querySelector<HTMLElement>(
        '#task-switch [data-task="write"], #read-switch [data-read="write"], [data-switch="write"]',
      )!
      .click(),
  );
  const staff = tool.locator("lab-staff-input .lab-staff-input-staff");
  await expect(staff.locator("svg")).toBeVisible();
  /** Where the staff's top and bottom lines are, and the box around them. */
  const measure = () =>
    staff.evaluate((box) => {
      const lines = box.querySelector(".abcjs-staff")!.getBoundingClientRect();
      const outer = box.getBoundingClientRect();
      return [lines.top - outer.top, lines.height, outer.height].map(
        Math.round,
      );
    });
  const empty = await measure();
  // Four spaces between five lines: a line and the space next to it are at least 7 px apart.
  expect(empty[1]).toBeGreaterThanOrEqual(56);
  await staff.focus();
  for (const letter of ["f", "c", "g", "d", "a", "e", "b"]) {
    await page.keyboard.press(letter);
    await expect(staff).toHaveAttribute("aria-label", /Key signature/);
    await page.waitForTimeout(150);
    expect(await measure(), `after ${letter}`).toEqual(empty);
  }
});

test("adding a Community tool: a double press makes one copy, and a failure is said on the card", async ({
  page,
}) => {
  await seedCommunity(page);
  const card = page
    .getByTestId("community-card")
    .filter({ hasText: "Bow Speed" });
  const add = card.getByTestId("card-add");
  await expect(add).toBeVisible();
  // The device's storage refuses the first save.
  await page.evaluate(() => {
    const put = IDBObjectStore.prototype.put;
    const add = IDBObjectStore.prototype.add;
    const refuse = () => {
      throw new DOMException("full", "QuotaExceededError");
    };
    IDBObjectStore.prototype.put = refuse;
    IDBObjectStore.prototype.add = refuse;
    Object.assign(window, {
      __storageBack: () =>
        Object.assign(IDBObjectStore.prototype, { put, add }),
    });
  });
  await add.tap();
  await expect(card.getByRole("alert")).toContainText(
    "Couldn't add it to your library.",
  );
  await page.evaluate(() =>
    (window as unknown as { __storageBack: () => void }).__storageBack(),
  );
  await add.evaluate((button: HTMLElement) => {
    button.click();
    button.click();
  });
  await expect(page).toHaveURL(/\/t\/bow-speed-/);
  await page.goto("/tools");
  await expect(
    page.getByRole("link", { name: /Bow Speed/ }).first(),
  ).toBeVisible();
  const copies = await page.evaluate(async () => {
    const names = (await indexedDB.databases()).map((d) => d.name!);
    let count = 0;
    for (const name of names.filter((n) => !n.includes("community"))) {
      const db = await new Promise<IDBDatabase>((resolve, reject) => {
        const open = indexedDB.open(name);
        open.onsuccess = () => resolve(open.result);
        open.onerror = () => reject(open.error);
      });
      if (db.objectStoreNames.contains("tools"))
        count += await new Promise<number>((resolve) => {
          const all = db.transaction("tools").objectStore("tools").getAll();
          all.onsuccess = () =>
            resolve(
              (all.result as { title?: string }[]).filter(
                (r) => r.title === "Bow Speed",
              ).length,
            );
        });
      db.close();
    }
    return count;
  });
  expect(copies).toBe(1);
});

/** The device's storage refuses every delete until `__deleteBack()`. */
const refuseDeletes = (page: Page) =>
  page.evaluate(() => {
    const real = IDBObjectStore.prototype.delete;
    IDBObjectStore.prototype.delete = () => {
      throw new DOMException("no", "UnknownError");
    };
    Object.assign(window, {
      __deleteBack: () => (IDBObjectStore.prototype.delete = real),
    });
  });
const deleteBack = (page: Page) =>
  page.evaluate(() => {
    (window as unknown as { __deleteBack: () => void }).__deleteBack();
  });

test("a failed Unpublish says so once, in its own words", async ({ page }) => {
  await page.addInitScript(() =>
    localStorage.setItem("practice-lab:community", "device"),
  );
  await runTool(
    page,
    toolFile("bow-speed-abc123", `<p id="ok">Bow</p>`, { title: "Bow Speed" }),
  );
  await page.goto("/t/bow-speed-abc123");
  await page.getByTestId("publish").click();
  await page.getByTestId("publish-name").fill("Sam");
  await page.getByTestId("confirm-publish").click();
  const panel = page.getByTestId("publish-panel");
  await expect(panel).toContainText("Published (version 1) as Sam");
  await refuseDeletes(page);
  await panel.getByRole("button", { name: "Unpublish" }).click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Unpublish" })
    .click();
  await expect(panel.getByRole("alert")).toHaveText(
    /^Couldn't unpublish it\. /,
  );
  await expect(panel).not.toContainText("Couldn't publish");
});

test("a review that can't be deleted stays, with the reason; the next press deletes it", async ({
  page,
}) => {
  await page.addInitScript(() =>
    localStorage.setItem("practice-lab:community", "device"),
  );
  await page.goto("/practice/interval-ear-training");
  const ratings = page.getByTestId("ratings");
  await page.getByRole("radio", { name: "9 out of 10" }).click();
  await page.getByTestId("review-text").fill("Helps my ear.");
  await page.getByTestId("save-review").click();
  await expect(page.getByTestId("reviews")).toContainText("Helps my ear.");
  await refuseDeletes(page);
  const remove = ratings.getByRole("button", { name: "Delete my review" });
  await remove.click();
  await expect(ratings.getByRole("alert")).toContainText(
    "Couldn't delete your review.",
  );
  await expect(page.getByTestId("reviews")).toContainText("Helps my ear.");
  await deleteBack(page);
  await remove.click();
  await expect(ratings).not.toContainText("Helps my ear.");
});

for (const width of [360, 393])
  test(`Rhythm Reading keeps one phone screen's height through its takes at ${width} px`, async ({
    page,
  }) => {
    test.setTimeout(60_000);
    await page.setViewportSize({ width, height: 659 });
    await page.goto("/templates/rhythm-reading");
    const tool = toolFrame(page);
    const play = tool.locator("lab-play-button button");
    await expect(play).toBeVisible();
    const sandbox = page.frames().find((f) => f.url().includes("/run"))!;
    await sandbox.evaluate("lab.clock.bpm = 140");
    /** The tool's height, and where the pad stands in it. */
    const layout = () =>
      sandbox.evaluate(() =>
        [
          document.querySelector(".rhythm")!.getBoundingClientRect().height,
          document.querySelector("#pad")!.getBoundingClientRect().top,
        ].map(Math.round),
      );
    const before = await layout();
    for (const offset of [0.01, 0.06]) {
      await play.press("Enter");
      await expect(tool.locator("#phase")).toHaveText(/Your turn: bar 1/, {
        timeout: 15_000,
      });
      // The first note may come after a rest.
      await expect
        .poll(() => sandbox.evaluate("expected.length"), { intervals: [20] })
        .toBeGreaterThan(0);
      await sandbox.evaluate(`tap(expected[0].time + ${offset})`);
      expect(await layout()).toEqual(before);
      await expect(tool.locator("#replay")).toBeVisible({ timeout: 15_000 });
      expect(await layout()).toEqual(before);
    }
    // Take 1 opens from its cell in the figures row, without scrolling the row away.
    await tool.locator("#earlier > summary").tap();
    await expect(tool.locator("#takes li").first()).toContainText("Take 1");
    expect((await layout())[1]).toBe(before[1]);
    await tool.locator("#earlier > summary").tap();
    expect(await layout()).toEqual(before);
  });
