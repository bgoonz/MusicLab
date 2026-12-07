import { expect, test } from "@playwright/test";
import { runTool, toolFile, toolFrame } from "./helpers";

// Third batch from the UX research of 7 December 2026 (ux-research/RANKED.md, sections B, C and E).

test("the listening sign shows how loud the microphone hears you", async ({ page }) => {
  await runTool(page, toolFile("mic-level", `<button id="go">Listen</button><script>document.getElementById("go").onclick = () => lab.mic.start();</script>`, { permissions: ["microphone"] }));
  await toolFrame(page).locator("#go").click();
  const sign = page.getByTestId("listening");
  await expect(sign).toBeVisible();
  const meter = sign.getByTestId("mic-level");
  await expect(meter).toBeVisible();
  // The test microphone plays bursts of A4: the bar moves.
  await expect.poll(() => meter.locator("span").evaluate((bar) => Number((bar as HTMLElement).style.getPropertyValue("--level") || 0)), { timeout: 8000 }).toBeGreaterThan(0.05);
});
