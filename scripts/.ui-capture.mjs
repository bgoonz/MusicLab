// Temporary: full-page screenshots of the main pages for a before/after comparison.
import { chromium } from "@playwright/test";
import { mkdirSync } from "node:fs";
import { join } from "node:path";

const out = process.argv[2];
const base = "http://localhost:5173";
const templates = join(process.cwd(), "templates");
mkdirSync(out, { recursive: true });

const browser = await chromium.launch();
async function run(scheme, width, height, suffix, pages) {
  const context = await browser.newContext({ viewport: { width, height }, colorScheme: scheme, deviceScaleFactor: 1 });
  const page = await context.newPage();
  // Seed: two tools in the library, a routine planned today.
  await page.goto(base + "/");
  for (const file of ["gap-click-ramp.html", "chord-quality-ear.html"]) {
    await page.getByTestId("import-file").setInputFiles(join(templates, file));
    await page.waitForTimeout(800);
    await page.goto(base + "/");
  }
  await page.goto(base + "/calendar");
  await page.getByTestId("starter-routine").click();
  await page.waitForURL(/\/play$/);
  await page.goto(base + "/calendar");
  if (width < 700) await page.getByRole("button", { name: "Week", exact: true }).click();
  const now = new Date();
  const day = new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  await page.getByTestId(`add-${day}`).click();
  await page.getByRole("menuitem").first().click();
  await page.waitForTimeout(500);
  // Hide page tips so the pages are compared as they are.
  for (const [name, path, act] of pages) {
    await page.goto(base + path);
    await page.waitForLoadState("networkidle", { timeout: 4000 }).catch(() => {});
    if (act) await act(page);
    await page.waitForTimeout(900);
    await page.screenshot({ path: join(out, `${name}${suffix}.png`), fullPage: true });
    console.log("saved", name + suffix);
  }
  await context.close();
}

const all = [
  ["01-library", "/"],
  ["02-calendar-week", "/calendar"],
  ["03-calendar-month", "/calendar", async (p) => { await p.getByTestId("month-view").click(); }],
  ["04-workshop-new", "/new"],
  ["05-tool-template", "/templates/gap-click-ramp"],
  ["06-practice-page", "/practice/youtube-passage-practice"],
  ["07-lessons", "/lessons"],
  ["08-lesson-new", "/lessons/new"],
  ["09-community", "/community"],
  ["10-settings", "/settings"],
  ["11-guides", "/guides"],
  ["12-about", "/about"],
  ["13-live", "/live"],
  ["14-templates", "/templates"],
];
const which = process.argv[3] ?? "all";
const only = process.argv[4] ? process.argv[4].split(",") : null;
const pick = (list) => (only ? list.filter(([n]) => only.includes(n)) : list);
if (which === "all" || which === "light") await run("light", 1440, 900, "", pick(all));
if (which === "all" || which === "dark") await run("dark", 1440, 900, "-dark", pick(all).filter(([n]) => ["01-library", "02-calendar-week", "05-tool-template", "14-templates"].includes(n)));
if (which === "all" || which === "mobile") await run("light", 390, 844, "-mobile", pick(all).filter(([n]) => ["01-library", "02-calendar-week", "14-templates"].includes(n)));
await browser.close();
