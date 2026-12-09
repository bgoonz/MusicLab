import { test } from "@playwright/test";
import { appendFileSync, mkdirSync } from "node:fs";
const OUT = process.env.OUT ?? ".cache/shots/out";
mkdirSync(OUT, { recursive: true });
const PAGES: [string, string][] = [
  ["library", "/"],
  ["community", "/community"],
  ["templates", "/templates"],
  ["practice", "/practice/interval-ear-training"],
  ["editor", "/templates/gap-click-ramp/edit"],
  ["settings", "/settings"],
  ["pricing", "/pricing"],
  ["about", "/about"],
  ["guides", "/guides"],
  ["lessons", "/lessons"],
  ["calendar", "/calendar"],
  ["videos", "/videos"],
  ["admin", "/dev/admin"],
  ["grids", "/dev/grids"],
  ["notfound", "/nope-404"],
];
const VIEWS = [
  {
    name: "desk",
    width: 1440,
    height: 900,
    scheme: "light" as const,
    mobile: false,
  },
  {
    name: "desk-dark",
    width: 1440,
    height: 900,
    scheme: "dark" as const,
    mobile: false,
  },
  {
    name: "phone",
    width: 390,
    height: 844,
    scheme: "light" as const,
    mobile: true,
  },
  {
    name: "phone-dark",
    width: 390,
    height: 844,
    scheme: "dark" as const,
    mobile: true,
  },
];
const only = process.env.ONLY?.split(",");
for (const [name, path] of PAGES) {
  if (only && !only.includes(name)) continue;
  for (const v of VIEWS) {
    test(`${name}-${v.name}`, async ({ browser }) => {
      const ctx = await browser.newContext({
        viewport: { width: v.width, height: v.height },
        colorScheme: v.scheme,
        deviceScaleFactor: v.mobile ? 2 : 1,
        hasTouch: v.mobile,
      });
      const page = await ctx.newPage();
      await page.goto(path);
      await page.waitForLoadState("networkidle").catch(() => {});
      await page.waitForTimeout(2500);
      const over = await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth,
      );
      if (v.mobile && over > 0)
        appendFileSync(`${OUT}/overflow.txt`, `${name} ${v.name} +${over}px\n`);
      await page.screenshot({
        path: `${OUT}/${name}-${v.name}.png`,
        fullPage: true,
      });
      await ctx.close();
    });
  }
}
