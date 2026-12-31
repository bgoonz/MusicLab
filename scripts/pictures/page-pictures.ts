/**
 * Draws the share pictures of pages that have a drawing but no painted picture: the page's own drawing
 * (art/), its title and the site's name, 1200 × 630, into apps/web/public/social. Run it again after
 * changing one of these titles or drawings:
 *   npx tsx scripts/pictures/page-pictures.ts
 * Only link previews and search ask for these files; no page shows them.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "@playwright/test";
import { accuracyScene } from "../../apps/web/src/art/pages.ts";
import { pricingScene } from "../../apps/web/src/art/scenes.ts";
import { PAGE_ART, SITE_NAME } from "../../apps/web/src/library/practice-pages/site-meta.ts";

const WEB = join(import.meta.dirname, "../..", "apps", "web");
const css = readFileSync(join(WEB, "src/art/art.css"), "utf8");
const font = readFileSync(
  join(
    WEB,
    "node_modules/@fontsource/space-grotesk/files/space-grotesk-latin-700-normal.woff2",
  ),
).toString("base64");

const PICTURES = [
  {
    file: PAGE_ART.accuracy,
    title: "How accurate Practice Lab is",
    drawing: accuracyScene,
  },
  {
    file: PAGE_ART.pricing,
    title: "Practicing is free",
    drawing: pricingScene,
  },
];

const browser = await chromium.launch();
try {
  const page = await browser.newPage({
    viewport: { width: 1200, height: 630 },
  });
  for (const { file, title, drawing } of PICTURES) {
    await page.setContent(`<!doctype html><style>
      @font-face { font-family: Title; src: url(data:font/woff2;base64,${font}); font-weight: 700; }
      ${css}
      * { margin: 0; box-sizing: border-box; }
      body { width: 1200px; height: 630px; background: #f9f7f2; color: #1d1f25; font-family: Title;
        display: grid; grid-template-columns: 480px 1fr; align-items: center; gap: 50px; padding: 60px; }
      h1 { font-size: 72px; line-height: 1.06; letter-spacing: -.03em; text-wrap: balance; }
      p { font-size: 28px; font-weight: 700; margin-top: 32px; color: #55585f; }
      .art { display: block !important; width: 100%; height: auto; }
    </style><div><h1>${title}</h1><p>${SITE_NAME}</p></div>
    <svg class="art" viewBox="0 0 ${drawing.width} ${drawing.height}">${drawing.svg}</svg>`);
    await page.evaluate("document.fonts.ready");
    await page.screenshot({
      path: join(WEB, "public", file),
      type: "jpeg",
      quality: 86,
    });
    console.log(`Drew ${file}`);
  }
} finally {
  await browser.close();
}
