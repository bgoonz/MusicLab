import { devices, expect, test } from "@playwright/test";
import { runTool, toolFile, toolFrame } from "./helpers";

// Template reduction round 2 on a phone (docs/plans/template-reduction-2.md): a merged tool still fits one
// screen (phone-fit.spec.ts checks every template), and every mode is reachable.
const { defaultBrowserType: _, ...iPhone } = devices["iPhone 15 Pro"];
test.use({ ...iPhone, browserName: "webkit", launchOptions: {} });

test("Fretboard Shapes on a phone: Find notes is in the Settings panel beside What to practise", async ({
  page,
}) => {
  await page.goto("/templates/fretboard-shapes");
  const frame = toolFrame(page);
  await expect(frame.locator("lab-fretboard .lab-fret.active")).toHaveCount(2, {
    timeout: 15_000,
  });
  // Not on the screen: Shapes has no height to spare on a phone.
  await expect(frame.locator(".tool-bar")).toBeHidden();
  const panelButton = page.getByTestId("tool-panel");
  await panelButton.click();
  const panel = frame.getByRole("dialog", { name: "Settings" });
  await expect(panel.getByRole("button", { name: "Find notes" })).toBeVisible();
  await expect(panel.getByRole("button", { name: "Shapes" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await panel.getByRole("button", { name: "Find notes" }).click();
  await panel.getByRole("button", { name: "Done" }).click();
  // Find notes has the height: its switch is on screen, to go back.
  await expect(frame.locator("#feedback")).toHaveText("What note is this?");
  await expect(frame.locator('[data-switch="finder"]')).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(frame.locator('[data-switch="shapes"]')).toBeInViewport();
  await frame.locator('[data-switch="shapes"]').click();
  await expect(frame.locator("lab-fretboard .lab-fret.active")).toHaveCount(2);
  await expect(frame.locator(".tool-bar")).toBeHidden();
});

test("Play It as Written on a phone: Tunes and Wait for me are in the Settings panel", async ({
  page,
}) => {
  await page.goto("/templates/sight-reading-listen");
  const frame = toolFrame(page);
  await expect(frame.locator("#score svg").first()).toBeVisible({
    timeout: 15_000,
  });
  // Not on the screen: both modes fill a phone screen.
  await expect(frame.locator(".play-bar")).toBeHidden();
  await page.getByTestId("tool-panel").click();
  const panel = frame.getByRole("dialog", { name: "Settings" });
  await expect(panel.getByRole("button", { name: "Tunes" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await panel.getByRole("button", { name: "Wait for me" }).click();
  await panel.getByRole("button", { name: "Done" }).click();
  await expect(frame.locator("#go")).toHaveText("Start");
  await expect(frame.locator("#phase")).toHaveText(
    /^\d+ steps, each waiting for you\.$/,
  );
  await expect(frame.locator(".play-bar")).toBeHidden();
  // And back, from the panel again.
  await page.getByTestId("tool-panel").click();
  await expect(
    panel.getByRole("button", { name: "Wait for me" }),
  ).toHaveAttribute("aria-pressed", "true");
  await panel.getByRole("button", { name: "Tunes" }).click();
  await panel.getByRole("button", { name: "Done" }).click();
  await expect(frame.locator("#start")).toHaveText("Start");
});

/** A tool that draws its settings again with innerHTML each time Redraw is pressed, as AI-built tools often do. */
const REDRAWN = toolFile(
  "panel-redraw-sample",
  `<div id="host"></div><button class="lab-primary" id="redraw">Redraw</button>` +
    `<script>` +
    `const host = document.getElementById("host"); let times = 0;` +
    `function draw() { times += 1; host.innerHTML = '<div class="lab-settings" data-lab-settings><label><span class="lab-label">Speed</span><select id="speed"><option>Drawn ' + times + ' times</option></select></label></div>'; }` +
    `draw(); document.getElementById("redraw").addEventListener("click", draw);` +
    `</script>`,
  { title: "Panel Redraw Sample", description: "Draws its settings again." },
);

test("a tool that draws its settings again has one copy of them in the Settings panel", async ({
  page,
}) => {
  await runTool(page, REDRAWN);
  await page.goto("/t/panel-redraw-sample");
  const panelButton = page.getByTestId("tool-panel");
  // The first drawing is in the panel before the tool draws again.
  await expect(panelButton).toHaveAccessibleName("Settings", {
    timeout: 15_000,
  });
  const frame = toolFrame(page);
  await frame.getByRole("button", { name: "Redraw" }).click();
  await frame.getByRole("button", { name: "Redraw" }).click();
  await panelButton.click();
  const panel = frame.getByRole("dialog", { name: "Settings" });
  await expect(panel.getByLabel("Speed")).toHaveCount(1);
  await expect(panel.getByLabel("Speed")).toContainText("Drawn 3 times");
  await expect(frame.locator("#speed")).toHaveCount(1);
});
