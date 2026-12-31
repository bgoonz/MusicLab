import { expect, test, type Page } from "@playwright/test";
import { toolFrame } from "../helpers";

// E-2 (Bryan, 16 December): a finished build whose save fails is kept and the save tried again, not
// thrown away. Generation is mocked at the network boundary (/api/*): no model, nothing spent. The
// device refuses to save tools while `__refuseToolSaves` is set (IndexedDB's put throws, as when full).

const tool = {
  manifest: {
    id: "tap-trainer-e2",
    version: 1,
    sdkVersion: "0",
    title: "Tap Trainer",
    description: "Generated in a test.",
    category: "Rhythm",
    instructions: "Tap along.",
    permissions: [],
  },
  html: `<p id="ok">Tap Trainer works</p>`,
};

async function mockServer(page: Page) {
  let builds = 0;
  await page.route("**/api/status", (route) =>
    route.fulfill({
      json: {
        configured: true,
        defaultModel: "anthropic/claude-opus-5.5",
        defaultEffort: "medium",
      },
    }),
  );
  await page.route("**/api/models", (route) =>
    route.fulfill({
      json: [
        {
          id: "anthropic/claude-opus-5.5",
          name: "Anthropic: Claude Opus 5.5",
          inputPrice: 4,
          outputPrice: 20,
          contextLength: 1_000_000,
          recommended: true,
        },
      ],
    }),
  );
  await page.route("**/api/generate", (route) => {
    builds += 1;
    return route.fulfill({
      contentType: "application/x-ndjson",
      body:
        [
          { type: "status", message: "Designing your tool…" },
          { type: "tool", tool, summary: "Here is Tap Trainer." },
        ]
          .map((line) => JSON.stringify(line))
          .join("\n") + "\n",
    });
  });
  await page.addInitScript(() => {
    const w = window as unknown as { __refuseToolSaves?: boolean };
    w.__refuseToolSaves = sessionStorage.getItem("refuse-tool-saves") === "1";
    for (const method of ["put", "add"] as const) {
      const real = IDBObjectStore.prototype[method];
      IDBObjectStore.prototype[method] = function (
        this: IDBObjectStore,
        ...args: Parameters<IDBObjectStore["put"]>
      ) {
        if (w.__refuseToolSaves && this.name === "versions")
          throw new DOMException("The device is full.", "QuotaExceededError");
        return real.apply(this, args);
      };
    }
  });
  return () => builds;
}

test("a build whose save fails is kept, survives a reload, and Save again saves it", async ({
  page,
}) => {
  const builds = await mockServer(page);
  await page.goto("/new?code");
  await page.evaluate(() => sessionStorage.setItem("refuse-tool-saves", "1"));
  await page.reload();
  await page.getByTestId("ai-prompt").fill("a tapping game");
  await page.getByTestId("ai-create").click();

  // Three tries over about four seconds, then the build waits for Save again.
  const kept = page.getByTestId("ai-unsaved");
  await expect(kept).toContainText("couldn't be saved", { timeout: 15_000 });
  expect(builds()).toBe(1);

  // Still offered after a reload: it's kept on this device.
  await page.reload();
  await expect(kept).toContainText("couldn't be saved");

  await page.evaluate(() => {
    sessionStorage.removeItem("refuse-tool-saves");
    (window as unknown as { __refuseToolSaves?: boolean }).__refuseToolSaves =
      false;
  });
  await page.getByTestId("ai-save-again").click();
  await expect(toolFrame(page).locator("#ok")).toHaveText("Tap Trainer works", {
    timeout: 15_000,
  });
  await expect(kept).toHaveCount(0);
  // Saved without building again, and nothing is offered any more.
  expect(builds()).toBe(1);
  await page.reload();
  await expect(kept).toHaveCount(0);
});

test("Discard asks first, then forgets the kept build", async ({ page }) => {
  await mockServer(page);
  await page.goto("/new?code");
  await page.evaluate(() => sessionStorage.setItem("refuse-tool-saves", "1"));
  await page.reload();
  await page.getByTestId("ai-prompt").fill("a tapping game");
  await page.getByTestId("ai-create").click();
  const kept = page.getByTestId("ai-unsaved");
  await expect(kept).toBeVisible({ timeout: 15_000 });
  await kept.getByRole("button", { name: "Discard" }).click();
  await kept.getByTestId("ai-unsaved-discard").click();
  await expect(kept).toHaveCount(0);
  await page.reload();
  await expect(kept).toHaveCount(0);
});
