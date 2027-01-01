import { expect, test, type Page } from "@playwright/test";
import { runTool, toolFile, toolFrame } from "../../helpers";

/** What the tool in the page's sandbox sees through lab.settings. */
async function labSettings(page: Page) {
  const frame = page.frames().find((f) => f.url().includes("/run"));
  if (!frame) return null;
  return frame
    .evaluate(() => {
      const lab = (
        window as unknown as {
          lab?: {
            settings: { preset: boolean; values: Record<string, unknown> };
          };
        }
      ).lab;
      return lab
        ? {
            preset: lab.settings.preset,
            bpm: lab.settings.values.bpm,
            subdivide: lab.settings.values.subdivide,
          }
        : null;
    })
    .catch(() => null);
}

test("a link with settings opens the tool with them, and you can switch back to your own", async ({
  page,
  context,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/practice/metronome-with-silent-bars");
  await expect
    .poll(() => labSettings(page), { timeout: 15_000 })
    .toMatchObject({ preset: false, bpm: 70 });
  await expect(page.getByTestId("shared-settings-notice")).toHaveCount(0);

  // Share, "Choose settings for the link", choose them in the routine editor's form, then copy the link (U2).
  await page.getByTestId("tool-share").click();
  const panel = page.getByTestId("share-panel");
  await expect(panel).toBeVisible();
  await panel.getByTestId("share-with-settings").check();
  await panel.getByLabel("Starting tempo (BPM)").fill("132");
  await panel.getByLabel("Subdivide each beat").selectOption("2");
  await panel.getByTestId("copy-share-link").click();
  await expect(panel.getByTestId("share-status")).toHaveText("Link copied");
  const link = await page.evaluate(() => navigator.clipboard.readText());
  const url = new URL(link);
  expect(url.pathname).toBe("/practice/metronome-with-silent-bars");
  // Only what differs from the defaults, so the link stays short.
  expect(
    JSON.parse(
      Buffer.from(url.searchParams.get("settings")!, "base64url").toString(),
    ),
  ).toEqual({ bpm: 132, subdivide: "2" });
  expect(link.length).toBeLessThan(120);

  // Opening it passes the values to the tool as a routine does.
  await page.goto(`${url.pathname}${url.search}`);
  await expect(page.getByTestId("shared-settings-notice")).toContainText(
    "Opened with shared settings",
  );
  await expect
    .poll(() => labSettings(page), { timeout: 15_000 })
    .toMatchObject({ preset: true, bpm: 132, subdivide: "2" });
  // The switch starts on, with the link's settings.
  await page.getByTestId("tool-share").click();
  await expect(page.getByTestId("share-with-settings")).toBeChecked();
  await expect(
    page.getByTestId("share-panel").getByLabel("Starting tempo (BPM)"),
  ).toHaveValue("132");
  await page.keyboard.press("Escape");

  // "Use my own settings" reloads the tool without them.
  await page.getByTestId("use-own-settings").click();
  await expect(page.getByTestId("shared-settings-notice")).toHaveCount(0);
  expect(new URL(page.url()).searchParams.has("settings")).toBe(false);
  await expect
    .poll(() => labSettings(page), { timeout: 15_000 })
    .toMatchObject({ preset: false, bpm: 70 });
});

test("bad or stale settings in a link are ignored silently", async ({
  page,
}) => {
  const encode = (value: unknown) =>
    Buffer.from(JSON.stringify(value)).toString("base64url");
  for (const settings of [
    "not-a-link!",
    encode({ tempo: 300 }),
    encode([1, 2]),
  ]) {
    await page.goto(`/templates/gap-click-ramp?settings=${settings}`);
    await expect
      .poll(() => labSettings(page), { timeout: 15_000 })
      .toMatchObject({ preset: false, bpm: 70 });
    await expect(page.getByTestId("shared-settings-notice")).toHaveCount(0);
  }
  // Out-of-range values are clamped like a routine's; wrong ones fall back to the default.
  await page.goto(
    `/templates/gap-click-ramp?settings=${encode({ bpm: 999, subdivide: "7" })}`,
  );
  await expect(page.getByTestId("shared-settings-notice")).toBeVisible();
  await expect
    .poll(() => labSettings(page), { timeout: 15_000 })
    .toMatchObject({ preset: true, bpm: 220, subdivide: "1" });
});

test("a community tool's page makes the link too; a tool without settings shows no control", async ({
  page,
  context,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  // The community is kept on this device here, so the test never touches the shared catalog.
  await page.addInitScript(() =>
    localStorage.setItem("practice-lab:community", "device"),
  );
  const settings = [
    {
      key: "clef",
      label: "Clef",
      type: "select",
      default: "treble",
      options: ["treble", "bass"],
    },
    {
      key: "count",
      label: "Questions",
      type: "number",
      default: 10,
      min: 5,
      max: 50,
    },
  ];
  const show = `<p id="v"></p><script>document.getElementById("v").textContent = JSON.stringify({ preset: lab.settings.preset, ...lab.settings.values });</script>`;
  await runTool(
    page,
    toolFile("clef-quiz-abc123", show, {
      title: "Clef Quiz",
      description: "Name notes.",
      settings,
    }),
  );
  await page.goto("/t/clef-quiz-abc123");
  // Your own tool's link opens only for you; the panel says so.
  await page.getByTestId("tool-share").click();
  await expect(page.getByTestId("share-panel")).toContainText(
    "opens it only for you",
  );
  await page.keyboard.press("Escape");
  await page.getByTestId("publish").click();
  await page.getByTestId("publish-name").fill("Sam");
  await page.getByTestId("confirm-publish").click();
  await expect(page.getByTestId("publish-panel")).toContainText(
    "Published (version 1)",
  );

  await page.goto("/community");
  await page.getByTestId("community-list").getByRole("link").first().click();
  await expect(page.getByTestId("community-title")).toHaveText("Clef Quiz");
  await page.getByTestId("tool-share").click();
  const panel = page.getByTestId("share-panel");
  await panel.getByTestId("share-with-settings").check();
  await panel.getByLabel("Clef").selectOption("bass");
  await panel.getByTestId("copy-share-link").click();
  await expect(panel.getByTestId("share-status")).toHaveText("Link copied");
  const url = new URL(
    await page.evaluate(() => navigator.clipboard.readText()),
  );
  expect(url.pathname).toMatch(/^\/community\//);
  await page.goto(`${url.pathname}${url.search}`);
  await expect(page.getByTestId("shared-settings-notice")).toBeVisible();
  await expect(toolFrame(page).locator("#v")).toHaveText(
    JSON.stringify({ preset: true, clef: "bass", count: 10 }),
    { timeout: 15_000 },
  );

  await runTool(
    page,
    toolFile("plain-abc123", `<p>plain</p>`, { title: "Plain" }),
  );
  await page.goto("/t/plain-abc123");
  await expect(page.getByTestId("tool-title")).toHaveText("Plain");
  // Share is still there, without the switch.
  await page.getByTestId("tool-share").click();
  await expect(page.getByTestId("share-panel")).toBeVisible();
  await expect(page.getByTestId("share-with-settings")).toHaveCount(0);
});
