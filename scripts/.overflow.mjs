// Temporary: find text and boxes that spill out of their containers or the screen.
import { chromium } from "@playwright/test";
import { join } from "node:path";
const base = "http://localhost:5173";
const longTool = process.argv[2];
const widths = (process.argv[3] ?? "1440,1024,820,390").split(",").map(Number);
const browser = await chromium.launch();
const pages = [
  "/", "/templates", "/calendar", "/calendar#month", "/calendar#agenda", "/new", "/templates/gap-click-ramp", "/templates/gap-click-ramp/edit",
  "/practice/youtube-passage-practice", "/practice/interval-ear-training", "/lessons", "/lessons/new", "/community", "/settings",
  "/guides", "/about", "/terms", "/privacy", "/feedback", "/live", "ROUTINE", "ROUTINE/play", "TOOL", "TOOL/edit",
];
const report = {};
for (const width of widths) {
  const context = await browser.newContext({ viewport: { width, height: 900 } });
  const page = await context.newPage();
  await page.goto(base + "/");
  for (const file of [longTool, join(process.cwd(), "templates/gap-click-ramp.html"), join(process.cwd(), "templates/chord-quality-ear.html")]) {
    await page.getByTestId("import-file").setInputFiles(file);
    await page.waitForTimeout(700);
    await page.goto(base + "/");
  }
  await page.goto(base + "/calendar");
  await page.getByTestId("starter-routine").click();
  await page.waitForURL(/\/play$/);
  const routine = new URL(page.url()).pathname.replace(/\/play$/, "");
  const tool = "/t/supercalifragilistic-arpeggio-abc123";
  await page.goto(base + "/calendar");
  if (width < 700) await page.getByRole("button", { name: "Week", exact: true }).click();
  const now = new Date();
  const day = new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  await page.getByTestId(`add-${day}`).click();
  await page.getByRole("menuitem").first().click();
  await page.waitForTimeout(400);
  for (const raw of pages) {
    const path = raw.replace("ROUTINE", routine).replace("TOOL", tool);
    const [p, view] = path.split("#");
    await page.goto(base + p);
    await page.waitForLoadState("networkidle", { timeout: 4000 }).catch(() => {});
    if (view === "month") await page.getByTestId("month-view").click();
    if (view === "agenda") await page.getByTestId("agenda-view").click();
    await page.waitForTimeout(700);
    const issues = await page.evaluate(() => {
      const vw = document.documentElement.clientWidth;
      const out = [];
      const name = (el) => {
        const cls = [...el.classList].slice(0, 2).map((x) => x.replace(/^_?(.*?)_[\w-]{5,}$/, "$1")).join(".");
        const tid = el.getAttribute("data-testid");
        const text = (el.innerText || el.value || "").trim().replace(/\s+/g, " ").slice(0, 50);
        return `${el.tagName.toLowerCase()}${cls ? "." + cls : ""}${tid ? `[${tid}]` : ""} "${text}"`;
      };
      if (document.documentElement.scrollWidth > vw + 1) out.push(`PAGE scrolls sideways by ${document.documentElement.scrollWidth - vw}px`);
      const clipped = (el) => { for (let e = el; e; e = e.parentElement) { const cs = getComputedStyle(e); if (cs.position === "absolute" && cs.clip !== "auto") return true; if (e.classList.contains("sr-only")) return true; } return false; };
      for (const el of document.querySelectorAll(".app-main *, aside *, nav *")) {
        const cs = getComputedStyle(el);
        if (cs.display === "none" || cs.visibility === "hidden" || el.closest("svg") || el.tagName === "OPTION") continue;
        const r = el.getBoundingClientRect();
        if (!r.width || !r.height) continue;
        if (clipped(el)) continue;
        if (r.right > vw + 1) out.push(`off screen right by ${Math.round(r.right - vw)}px: ${name(el)}`);
        if (cs.overflowX === "visible" && el.scrollWidth > el.clientWidth + 2 && el.clientWidth > 0 && !["INPUT", "TEXTAREA", "SELECT", "IFRAME"].includes(el.tagName))
          out.push(`spills ${el.scrollWidth - el.clientWidth}px past its box: ${name(el)}`);
      }
      return [...new Set(out)];
    });
    if (issues.length) report[`${width} ${raw}`] = issues;
  }
  await context.close();
}
await browser.close();
for (const [k, v] of Object.entries(report)) { console.log(`\n== ${k}`); for (const i of v.slice(0, 12)) console.log("  " + i); if (v.length > 12) console.log(`  …and ${v.length - 12} more`); }
console.log("\nchecked", widths.join(","), "px;", Object.keys(report).length, "page/width combos with issues");
