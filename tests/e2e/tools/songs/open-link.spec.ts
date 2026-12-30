import { expect, test, type Page } from "@playwright/test";
import { runTool, toolFile, toolFrame } from "../../helpers";

// lab.openLink: tools can't open windows (their frame has no allow-popups), so the app opens a video
// site's search in a new tab for them, only for those links and only right after a press in the tool.

const SEARCH = "https://www.youtube.com/results?search_query=blues+riff";

const TOOL = toolFile(
  "open-link-tool",
  `<button id="open">Search YouTube</button><p id="out"></p>
<script>
  document.getElementById("open").onclick = async () => {
    document.getElementById("out").textContent = String(await lab.openLink(${JSON.stringify(SEARCH)}));
  };
</script>`,
  { permissions: ["youtube"] },
);

const toolRealm = (page: Page) =>
  page.frames().find((f) => f.url().includes("/run.html"))!;

test("a press in the tool opens a YouTube search in a new tab, with no handle on the app", async ({
  page,
  context,
}) => {
  await context.route("https://www.youtube.com/results**", (route) =>
    route.fulfill({ contentType: "text/html", body: "<p>Results</p>" }),
  );
  await runTool(page, TOOL);
  const opened = context.waitForEvent("page");
  await toolFrame(page).getByRole("button", { name: "Search YouTube" }).click();
  const tab = await opened;
  await expect(tab).toHaveURL(SEARCH);
  expect(await tab.evaluate(() => window.opener)).toBeNull();
  await expect(toolFrame(page).locator("#out")).toHaveText("true");
});

test("without a press, or for other sites, nothing opens", async ({
  page,
  context,
}) => {
  await runTool(page, TOOL);
  // A fresh visit: the tool hasn't been pressed.
  await page.goto("/t/open-link-tool");
  await expect(
    toolFrame(page).getByRole("button", { name: "Search YouTube" }),
  ).toBeVisible();
  let tabs = 0;
  context.on("page", () => tabs++);
  expect(
    await toolRealm(page).evaluate(`lab.openLink(${JSON.stringify(SEARCH)})`),
  ).toBe(false);
  const refused = await toolRealm(page).evaluate(
    `lab.openLink("https://example.com/").then(() => "opened", (error) => error.message)`,
  );
  expect(refused).toContain("only a YouTube, TikTok or Instagram search");
  expect(tabs).toBe(0);
});
