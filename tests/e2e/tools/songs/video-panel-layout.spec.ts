import { expect, test, type Page } from "@playwright/test";
import { mockYouTubePlayer, runTool, toolFile, toolFrame } from "../../helpers";

// The app's video panel (VideoPanel.tsx, video-layout.ts) beside or above a tool that offers YouTube
// videos, and its full page mode. Bryan's looper (9 December) got squeezed to a 130px strip with the
// video at its largest, its Reset and Full screen floating in the gap.

const TOOL_MIN = 360;

/** A tall tool, like the YouTube Riff & Solo Looper: many settings under each other. */
const TALL_TOOL = toolFile(
  "video-layout-tool",
  `<div class="lab-stack">
  <button id="show">Show video</button>
  ${Array.from({ length: 12 }, (_, i) => `<div class="lab-card"><span class="lab-label">Setting ${i + 1}</span><input aria-label="Setting ${i + 1}" style="width: 100%" /></div>`).join("\n")}
</div>
<script>document.getElementById("show").onclick = () => lab.youtube.show("dQw4w9WgXcQ", { loop: true });</script>`,
  {
    title: "Video layout tool",
    category: "Play-along",
    permissions: ["youtube"],
  },
);

async function openWithVideo(page: Page) {
  await mockYouTubePlayer(page);
  await runTool(page, TALL_TOOL);
  await page.goto("/t/video-layout-tool");
  await toolFrame(page).getByRole("button", { name: "Show video" }).click();
  await page.getByRole("button", { name: "Load YouTube video" }).click();
  await expect(page.getByTestId("video-panel")).toHaveAttribute(
    "data-layout",
    /side|stacked/,
  );
}

async function setPlayerSize(page: Page, size: number) {
  await page
    .getByLabel("Player size")
    .evaluate((input: HTMLInputElement, value) => {
      Object.getOwnPropertyDescriptor(
        HTMLInputElement.prototype,
        "value",
      )!.set!.call(input, String(value));
      input.dispatchEvent(new Event("input", { bubbles: true }));
    }, size);
}

const box = async (page: Page, selector: string) =>
  (await page.locator(selector).first().boundingBox())!;

for (const width of [1280, 1440, 1670, 375, 430]) {
  test(`at ${width}px the tool keeps a usable width and its bar at every player size`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: width < 700 ? 820 : 1000 });
    await openWithVideo(page);
    const panel = page.getByTestId("video-panel");
    for (const size of [0, 35, 70, 100]) {
      await setPlayerSize(page, size);
      const frame = await box(page, '[data-testid="tool-frame"]');
      const tool = await box(page, 'iframe[data-testid="tool-iframe"]');
      const video = await box(page, '[data-testid="video-panel"]');
      const reset = await box(
        page,
        '[data-testid="tool-frame"] button:has-text("Reset")',
      );
      const layout = await panel.getAttribute("data-layout");
      // The tool never gets squeezed: at least TOOL_MIN, or the whole frame where the frame is narrower.
      expect(tool.width, `${layout} at size ${size}`).toBeGreaterThanOrEqual(
        Math.min(TOOL_MIN, frame.width - 2),
      );
      // Reset (the tool's own bar) sits right above the tool, over its own column.
      expect(reset.y + reset.height).toBeLessThanOrEqual(tool.y + 1);
      expect(tool.y - (reset.y + reset.height)).toBeLessThan(24);
      expect(reset.x).toBeGreaterThanOrEqual(tool.x - 1);
      expect(reset.x + reset.width).toBeLessThanOrEqual(
        tool.x + tool.width + 1,
      );
      if (layout === "side")
        expect(video.x + video.width).toBeLessThanOrEqual(tool.x + 1);
      else expect(video.y + video.height).toBeLessThanOrEqual(reset.y + 1);
    }
    // At its largest the video goes above the tool, across the frame.
    expect(await panel.getAttribute("data-layout")).toBe("stacked");
    const frame = await box(page, '[data-testid="tool-frame"]');
    const player = await box(page, 'iframe[title="YouTube practice video"]');
    expect(player.width).toBeGreaterThan(
      Math.min(
        frame.width - 40,
        ((width < 700 ? 820 : 1000) - 120 - 136) * (16 / 9) - 2,
      ),
    );
  });
}

test("the default size puts the video beside the tool on a desktop, above it on a phone", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await openWithVideo(page);
  await expect(page.getByTestId("video-panel")).toHaveAttribute(
    "data-layout",
    "side",
  );
  // The video stays in view while the tall tool scrolls past it.
  await page.mouse.move(800, 500);
  await page.mouse.wheel(0, 700);
  await expect
    .poll(async () => (await box(page, '[data-testid="video-panel"]')).y)
    .toBeLessThan(10);
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.getByTestId("video-panel")).toHaveAttribute(
    "data-layout",
    "stacked",
  );
});

for (const viewport of [
  { width: 1670, height: 1000 },
  { width: 375, height: 812 },
]) {
  test(`full page shows the video with its practice controls under it (${viewport.width}px)`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport);
    await openWithVideo(page);
    const panel = page.getByTestId("video-panel");
    const player = page.frameLocator('iframe[title="YouTube practice video"]');

    await page.getByRole("button", { name: "Full page" }).click();
    await expect(panel).toHaveAttribute("data-layout", "full-page");
    await expect(page.getByTestId("video-full-page-exit")).toBeFocused();
    const cover = await box(page, '[data-testid="video-panel"]');
    expect(cover).toEqual({
      x: 0,
      y: 0,
      width: viewport.width,
      height: viewport.height,
    });
    // The video takes the width (or the height left by the controls), and the controls are on screen.
    const frame = await box(page, 'iframe[title="YouTube practice video"]');
    expect(frame.width).toBeGreaterThan(
      viewport.width < 700 ? viewport.width - 24 : 1000,
    );
    for (const name of ["Play passage", "Mark start", "Mark end"])
      await expect(player.getByRole("button", { name })).toBeInViewport({
        ratio: 1,
      });
    await expect(player.getByLabel("Repeat")).toBeInViewport();
    await expect(player.getByLabel("Gap (s)")).toBeInViewport();
    await expect(
      panel.getByRole("button", { name: "Add marker" }),
    ).toBeInViewport();

    // Escape on the page leaves it, and focus goes back to the Full page button.
    await page.keyboard.press("Escape");
    await expect(panel).toHaveAttribute("data-layout", /side|stacked/);
    await expect(page.getByRole("button", { name: "Full page" })).toBeFocused();

    // Escape pressed in the player's own controls (another origin) leaves it too.
    await page.getByRole("button", { name: "Full page" }).click();
    await player.getByLabel("Start (s)").focus();
    await page.keyboard.press("Escape");
    await expect(panel).toHaveAttribute("data-layout", /side|stacked/);

    // And the visible button.
    await page.getByRole("button", { name: "Full page" }).click();
    await page.getByTestId("video-full-page-exit").click();
    await expect(panel).toHaveAttribute("data-layout", /side|stacked/);
    await expect(page.getByTestId("tool-iframe")).toBeVisible();
  });
}
