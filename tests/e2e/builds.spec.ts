import { expect, test, type Page, type Route } from "@playwright/test";
import { toolFrame } from "./helpers";

// New tool builds run above the routes: they keep going when you leave the Workshop, are saved
// once, and are kept in a History on /new. Generation is mocked at /api/generate.

const MANIFEST = { version: 1, sdkVersion: "0", title: "Tap Trainer", description: "Generated in a test.", category: "Rhythm", instructions: "Tap along with the beat." };
const TOOL = { manifest: { ...MANIFEST, id: "tap-trainer-abc123", permissions: [] }, html: `<p id="ok">Tap Trainer works</p><script>lab.clock.bpm = 96;</script>` };

type Reply = "ok" | "fail";

/** Mock the API. Each generate request waits for `release(reply)` before answering. */
async function mockServer(page: Page) {
  const bodies: Record<string, unknown>[] = [];
  const waiting: ((reply: Reply) => void)[] = [];
  await page.route("**/api/status", (route) => route.fulfill({ json: { configured: true, defaultModel: "anthropic/claude-opus-5.5", defaultEffort: "high" } }));
  await page.route("**/api/models", (route) => route.fulfill({ json: [] }));
  await page.route("**/api/generate", async (route: Route) => {
    bodies.push(route.request().postDataJSON() as Record<string, unknown>);
    const reply = await new Promise<Reply>((resolve) => waiting.push(resolve));
    try {
      if (reply === "fail") {
        await route.fulfill({ status: 503, json: { error: "The model is overloaded." } });
        return;
      }
      const lines = [
        { type: "status", message: "Designing your tool…" },
        { type: "tool", tool: TOOL, summary: "Here is Tap Trainer.", usage: { model: "anthropic/claude-opus-5.5", promptTokens: 100, completionTokens: 50, cachedTokens: 0 } },
      ];
      await route.fulfill({ contentType: "application/x-ndjson", body: lines.map((l) => JSON.stringify(l)).join("\n") + "\n" });
    } catch {
      // The page was reloaded while the request waited.
    }
  });
  const release = async (reply: Reply = "ok") => {
    await expect.poll(() => waiting.length).toBeGreaterThan(0);
    waiting.shift()!(reply);
  };
  return { bodies, release };
}

/** Tools and versions saved on this device (the guest's IndexedDB). */
function savedCounts(page: Page) {
  return page.evaluate(() => new Promise<{ tools: number; versions: number }>((resolve, reject) => {
    const open = indexedDB.open("practice-lab");
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const tx = open.result.transaction(["tools", "versions"]);
      const tools = tx.objectStore("tools").count();
      const versions = tx.objectStore("versions").count();
      tx.oncomplete = () => resolve({ tools: tools.result, versions: versions.result });
    };
  }));
}

/** Go to another page from the nav, and wait until it is the current page (the Workshop has let go). */
async function nav(page: Page, name: string) {
  const link = page.locator(".app-nav").getByRole("link", { name, exact: true });
  await link.click();
  await expect(link).toHaveAttribute("aria-current", "page");
}

async function startBuild(page: Page, prompt: string) {
  await page.getByTestId("ai-prompt").fill(prompt);
  await page.getByTestId("ai-create").click();
}

test("a build keeps going when you leave the Workshop, is saved once, and a notice opens it", async ({ page }) => {
  const api = await mockServer(page);
  await page.goto("/new");
  await startBuild(page, "a tapping game");
  const entry = page.getByTestId("build-entry");
  await expect(entry).toHaveCount(1);
  await expect(entry.getByTestId("build-status")).toHaveText("Building");

  // Leave for several pages while it builds.
  await nav(page, "Calendar");
  await nav(page, "Lessons");
  await nav(page, "Library");
  await api.release();

  const notice = page.getByTestId("build-notice");
  await expect(notice).toContainText("Your new tool Tap Trainer is ready.");
  expect(await savedCounts(page)).toEqual({ tools: 1, versions: 1 });
  await notice.getByTestId("build-notice-open").click();
  await expect(page).toHaveURL(/\/t\/tap-trainer-abc123\/edit$/);
  await expect(toolFrame(page).locator("#ok")).toHaveText("Tap Trainer works");
  await expect(page.getByTestId("build-notice")).toHaveCount(0);

  // It's in the History after a reload, and opens its tool; the prompt can be used again.
  await page.goto("/new");
  await page.reload();
  await expect(entry.getByTestId("build-status")).toHaveText("Built");
  await expect(entry).toContainText("Tap Trainer");
  await entry.getByTestId("build-reuse").click();
  await expect(page.getByTestId("ai-prompt")).toHaveValue("a tapping game");
  await entry.getByTestId("build-open").click();
  await expect(page).toHaveURL(/\/t\/tap-trainer-abc123\/edit$/);
  await expect(toolFrame(page).locator("#ok")).toHaveText("Tap Trainer works");
  expect(api.bodies).toHaveLength(1);
  expect(await savedCounts(page)).toEqual({ tools: 1, versions: 1 });
});

test("coming back to /new follows a build that's still running", async ({ page }) => {
  const api = await mockServer(page);
  await page.goto("/new");
  await startBuild(page, "a tapping game");
  await nav(page, "Calendar");
  await nav(page, "New tool");
  await expect(page.getByTestId("ai-status")).toContainText(/Starting|Designing/);
  await api.release();
  // Back on the page that started it, the Workshop shows the tool instead of a notice.
  await expect(page).toHaveURL(/\/t\/tap-trainer-abc123\/edit$/);
  await expect(toolFrame(page).locator("#ok")).toHaveText("Tap Trainer works");
  await expect(page.getByTestId("build-notice")).toHaveCount(0);
  expect(await savedCounts(page)).toEqual({ tools: 1, versions: 1 });
});

test("failed and interrupted builds stay in History and restore their prompt without building", async ({ page }) => {
  const api = await mockServer(page);
  await page.goto("/new");

  // Fails while you're elsewhere: a notice says so.
  await startBuild(page, "a tapping game");
  await nav(page, "Calendar");
  await api.release("fail");
  await expect(page.getByTestId("build-notice")).toContainText("Couldn't build \"a tapping game\": The model is overloaded.");

  // Interrupted by a reload: canceled.
  await nav(page, "New tool");
  await startBuild(page, "a drum groove");
  await expect(page.getByTestId("build-entry").first().getByTestId("build-status")).toHaveText("Building");
  await page.reload();

  const entries = page.getByTestId("build-entry");
  await expect(entries).toHaveCount(2);
  await expect(entries.nth(0)).toContainText("a drum groove");
  await expect(entries.nth(0).getByTestId("build-status")).toHaveText("Canceled");
  await expect(entries.nth(1).getByTestId("build-status")).toHaveText("Failed");
  await expect(entries.nth(1)).toContainText("The model is overloaded.");

  await entries.nth(1).getByTestId("build-restore").click();
  await expect(page.getByTestId("ai-prompt")).toHaveValue("a tapping game");
  await page.waitForTimeout(500);
  expect(api.bodies).toHaveLength(2);

  // Removing an entry leaves the rest.
  await entries.nth(0).getByTestId("build-remove").click();
  await expect(entries).toHaveCount(1);
  await expect(entries.nth(0)).toContainText("a tapping game");
  expect(await savedCounts(page)).toEqual({ tools: 0, versions: 0 });
});
