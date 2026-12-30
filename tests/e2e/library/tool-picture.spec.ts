import {
  expect,
  test,
  type Locator,
  type Page,
  type Route,
} from "@playwright/test";
import { writeFileSync } from "node:fs";
import { status, toolFrame } from "../helpers";

// A tool built with AI keeps a screenshot of itself (what Sunburst draws from), and its cards show one
// style: the tool's drawing once there is one, its category's until then.
// Generation is mocked at /api/generate, like generate.spec.ts; the community stays on this device.

const manifest = {
  id: "ignored",
  version: 1,
  sdkVersion: "0",
  title: "Colour Pads",
  description: "Generated in a test.",
  category: "Rhythm",
};
const body = `<style>body{font-family:system-ui;margin:0;padding:24px;background:#16324f;color:#fff}
.pads{display:grid;grid-template-columns:repeat(4,1fr);gap:12px}.pad{height:90px;border-radius:14px}
.pad:nth-child(1){background:#e4572e}.pad:nth-child(2){background:#f3a712}.pad:nth-child(3){background:#29335c}.pad:nth-child(4){background:#a8c686}
h1::before{content:"♪ "}</style>
<h1 id="ok">Colour Pads</h1><p>Tap a pad on the beat.</p><div class="pads"><div class="pad"></div><div class="pad"></div><div class="pad"></div><div class="pad"></div></div>
<canvas id="c" width="300" height="60"></canvas><script>const x=document.getElementById("c").getContext("2d");x.fillStyle="#ffffff";x.fillRect(0,20,300,20);</script>`;

async function mockServer(page: Page) {
  await page.route("**/api/status", (route) =>
    route.fulfill({
      json: {
        configured: true,
        defaultModel: "anthropic/claude-haiku-5.5",
        defaultEffort: "low",
      },
    }),
  );
  await page.route("**/api/models", (route) =>
    route.fulfill({
      json: [
        {
          id: "anthropic/claude-haiku-5.5",
          name: "Claude Haiku 5.5",
          inputPrice: 0.1,
          outputPrice: 0.5,
          contextLength: 1_000_000,
          recommended: true,
        },
      ],
    }),
  );
  await page.route("**/api/generate", async (route: Route) => {
    const tool = {
      manifest: { ...manifest, id: "colour-pads-abc123", permissions: [] },
      html: body,
    };
    const lines = [
      {
        type: "tool",
        tool,
        summary: "Here it is.",
        usage: {
          model: "anthropic/claude-haiku-5.5",
          promptTokens: 10,
          completionTokens: 10,
          cachedTokens: 0,
          cost: 0.01,
        },
      },
    ];
    await route.fulfill({
      contentType: "application/x-ndjson",
      body: lines.map((l) => JSON.stringify(l)).join("\n") + "\n",
    });
  });
}

/** Reads the one saved tool, after putting `fields` on it when given. */
const savedTool = (page: Page, fields?: Record<string, string | undefined>) =>
  page.evaluate(async (change) => {
    const db: IDBDatabase = await new Promise((resolve, reject) => {
      const open = indexedDB.open("practice-lab");
      open.onsuccess = () => resolve(open.result);
      open.onerror = () => reject(open.error);
    });
    const store = db.transaction("tools", "readwrite").objectStore("tools");
    const [tool]: { thumbnail?: { image: string } }[] = await new Promise(
      (resolve) => {
        const all = store.getAll();
        all.onsuccess = () => resolve(all.result);
      },
    );
    if (change)
      await new Promise((resolve) => {
        store.put({ ...tool, ...change }).onsuccess = resolve;
      });
    db.close();
    return tool;
  }, fields);

/** The drawing is inside its tile, not cut off by it. */
async function expectWhole(drawing: Locator) {
  const { above, below } = await drawing.evaluate((element) => {
    const inner = element.getBoundingClientRect();
    const tile = element.closest(".art-box")!.getBoundingClientRect();
    return {
      above: tile.top - inner.top,
      below: inner.bottom - tile.bottom,
    };
  });
  expect(above).toBeLessThanOrEqual(1);
  expect(below).toBeLessThanOrEqual(1);
}

test("a tool built with AI keeps its screenshot, and its cards show a drawing", async ({
  page,
}, testInfo) => {
  await page.addInitScript(() =>
    localStorage.setItem("practice-lab:community", "device"),
  );
  await mockServer(page);
  await page.goto("/new?code");
  await page.getByTestId("ai-prompt").fill("colour pads");
  await page.getByTestId("ai-create").click();
  await expect(toolFrame(page).locator("#ok")).toContainText("Colour Pads", {
    timeout: 15_000,
  });
  await expect(status(page)).toHaveText("running");

  // The screenshot is taken a moment after the tool starts.
  let src = "";
  await expect
    .poll(async () => (src = (await savedTool(page))?.thumbnail?.image ?? ""), {
      timeout: 15_000,
    })
    .toMatch(/^data:image\/jpeg;base64,/);
  expect(src.length).toBeGreaterThan(2_000);
  writeFileSync(
    testInfo.outputPath("thumbnail.jpg"),
    Buffer.from(src.split(",")[1]!, "base64"),
  );

  // Never the screenshot on a card: the category's drawing, then the tool's own.
  await page.goto("/tools");
  const art = page.getByTestId("tool-card").locator("svg.art");
  await expect(art).toBeVisible();
  await expectWhole(art);
  await expect(page.getByTestId("card-picture")).toHaveCount(0);
  await savedTool(page, { drawing: src });
  await page.reload();
  await expect(page.getByTestId("card-picture")).toHaveAttribute("src", src);
  await expectWhole(page.getByTestId("card-picture"));

  await page.getByTestId("card-menu").click();
  await page.getByTestId("card-publish").click();
  // The tool page's one Publish form (U2).
  await page.getByTestId("confirm-publish").click();
  await expect(page.getByTestId("publish-panel")).toContainText("Published");
  await page.goto("/tools");
  await expect(page.getByTestId("tool-card")).toContainText("Published");
  // One picture a tool: without one of its own, the card shows the one in Community.
  await savedTool(page, { drawing: undefined });
  await page.reload();
  await expect(page.getByTestId("card-picture")).toHaveAttribute("src", src);
  await page.goto("/community");
  await expect(page.getByTestId("community-picture")).toHaveAttribute(
    "src",
    src,
  );
  await expectWhole(page.getByTestId("community-picture"));
});
