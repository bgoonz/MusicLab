import { chromium } from "@playwright/test";
import { join } from "node:path";
const b = await chromium.launch();
for (const [w, h] of [[1440, 900], [390, 844]]) {
  const p = await b.newPage({ viewport: { width: w, height: h } });
  await p.goto("http://localhost:5173/");
  const files = ["/private/tmp/claude-501/-Users-bryan--claude-spares-spare-ny7o4R/7a2ecd65-bcb1-4fd3-85f2-0da4fcaaa611/scratchpad/long-tool.html", ...["gap-click-ramp", "chord-quality-ear", "practice-timer", "interval-ear", "scale-ear"].map((f) => join(process.cwd(), "templates", f + ".html"))];
  for (const f of files) { await p.getByTestId("import-file").setInputFiles(f).catch(() => {}); await p.waitForTimeout(600); await p.goto("http://localhost:5173/"); }
  await p.waitForTimeout(800);
  await p.screenshot({ path: "/private/tmp/claude-501/-Users-bryan--claude-spares-spare-ny7o4R/7a2ecd65-bcb1-4fd3-85f2-0da4fcaaa611/scratchpad/new-library-" + w + ".png", fullPage: true });
  await p.goto("http://localhost:5173/templates"); await p.waitForTimeout(800);
  await p.screenshot({ path: "/private/tmp/claude-501/-Users-bryan--claude-spares-spare-ny7o4R/7a2ecd65-bcb1-4fd3-85f2-0da4fcaaa611/scratchpad/new-templates-" + w + ".png", fullPage: true });
  await p.goto("http://localhost:5173/"); await p.getByTestId("library-search").fill("ear"); await p.waitForTimeout(500);
  await p.locator("aside[aria-labelledby=mine-title]").screenshot({ path: "/private/tmp/claude-501/-Users-bryan--claude-spares-spare-ny7o4R/7a2ecd65-bcb1-4fd3-85f2-0da4fcaaa611/scratchpad/new-search-" + w + ".png" });
}
await b.close();
