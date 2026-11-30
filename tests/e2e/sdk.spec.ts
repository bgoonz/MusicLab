import { expect, test } from "@playwright/test";
import { runTool, toolFile, toolFrame } from "./helpers";

// SDK features that need a real browser and the real sandbox, checked through a tool.

test("seeded random repeats an exercise exactly, inside a tool", async ({ page }) => {
  await runTool(page, toolFile("seeded", `
    <output id="out"></output>
    <script>
      const a = lab.random.seeded("week-49");
      const b = lab.random.seeded("week-49");
      const notes = ["C4", "D4", "E4", "F4", "G4", "A4", "B4"];
      const one = Array.from({ length: 12 }, () => a.pick(notes)).join(" ");
      const two = Array.from({ length: 12 }, () => b.pick(notes)).join(" ");
      document.getElementById("out").textContent = (one === two ? "same" : "different") + " " + /^[a-z2-9]{6}$/.test(lab.random.makeSeed());
    </script>`));
  await expect(toolFrame(page).locator("#out")).toHaveText("same true");
});

test("performance matching judges a passage bar by bar, inside a tool", async ({ page }) => {
  await runTool(page, toolFile("performance", `
    <output id="out"></output>
    <script>
      const expected = [0, 0.5, 1, 1.5].map((time, i) => ({ time, bar: Math.floor(i / 2) }));
      const result = lab.score.performance(expected, [0.01, 0.44, 1.08], { latency: 0 });
      document.getElementById("out").textContent = result.events.map((e) => e.verdict).join(",") + " | " + result.bars.map((b) => b.bar + ":" + b.missed).join(",");
    </script>`));
  await expect(toolFrame(page).locator("#out")).toHaveText("on time,early,late,missed | 0:0,1:1");
});
