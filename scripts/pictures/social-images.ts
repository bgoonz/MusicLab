/**
 * Draws the site icons and the home-page share image into apps/web/public, where the build copies
 * them to the site root. Run it again after changing the home page title or the icon:
 *   npm run social-images
 *
 * - favicon.svg, favicon.ico (48 px), apple-touch-icon.png (180), icon-192.png, icon-512.png
 * - social/home.png (the fallback share image for terms, privacy and the app shell)
 *
 * Public-page JPGs are committed separately. `template-images.ts` captures each practice tool for
 * its card and share image. The illustrated JPGs for home, About, Guides, Templates, and Community
 * use their own assets.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "@playwright/test";
import { HOME_TITLE } from "../../apps/web/src/library/practice-pages/seo.ts";

const PUBLIC = join(import.meta.dirname, "../..", "apps", "web", "public");
/** The marigold highlight from global.css (--highlight). */
const HIGHLIGHT = "#ffc24b";

/** The metronome from the sidebar logo (app/frame/Sidebar.tsx), with slightly heavier lines so it reads at 16 px. */
const iconSvg = (rounded = true) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 34 34"><rect width="34" height="34"${rounded ? ' rx="9"' : ""} fill="#16181D"/><path d="M11 26 L15.5 8 H18.5 L23 26 Z" fill="none" stroke="${HIGHLIGHT}" stroke-width="2.4" stroke-linejoin="round"/><path d="M17 22 L22 12" stroke="#F4F4F0" stroke-width="2.4" stroke-linecap="round"/><circle cx="22" cy="12" r="2" fill="#F4F4F0"/></svg>\n`;
const ICON_SVG = iconSvg();

const escape = (text: string) =>
  text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

function card(title: string, kicker: string) {
  return `<!doctype html><html><head><meta charset="utf-8"><style>
    * { margin: 0; box-sizing: border-box; }
    body { width: 1200px; height: 630px; background: #16181d; color: #f4f4f0; font-family: -apple-system, "Segoe UI", Helvetica, Arial, sans-serif;
      display: flex; flex-direction: column; justify-content: space-between; padding: 72px 80px; position: relative; overflow: hidden; }
    body::after { content: ""; position: absolute; right: -140px; bottom: -140px; width: 520px; height: 520px; border-radius: 50%;
      background: radial-gradient(circle, rgba(255,194,75,.28), rgba(255,194,75,0) 70%); }
    .brand { display: flex; align-items: center; gap: 20px; font-size: 34px; font-weight: 650; letter-spacing: -.01em; }
    .brand svg { width: 64px; height: 64px; }
    .kicker { color: ${HIGHLIGHT}; font-size: 28px; font-weight: 600; margin-bottom: 20px; }
    h1 { font-size: ${title.length > 42 ? 64 : 76}px; line-height: 1.08; letter-spacing: -.02em; max-width: 1000px; }
    .foot { color: #c9cbd1; font-size: 28px; }
  </style></head><body>
    <div class="brand">${ICON_SVG}Practice Lab</div>
    <div><p class="kicker">${escape(kicker)}</p><h1>${escape(title)}</h1></div>
    <p class="foot">Free music practice tools · no account needed</p>
  </body></html>`;
}

/** iOS rounds the apple-touch-icon itself, so that one is drawn square. */
const iconPage = (size: number, rounded = true) =>
  `<!doctype html><html><head><style>*{margin:0}body{width:${size}px;height:${size}px;background:transparent}svg{width:${size}px;height:${size}px;display:block}</style></head><body>${iconSvg(rounded)}</body></html>`;

/** A .ico file holding one PNG image (supported by every current browser). */
function ico(png: Buffer, size: number) {
  const header = Buffer.alloc(22);
  header.writeUInt16LE(0, 0); // reserved
  header.writeUInt16LE(1, 2); // icon
  header.writeUInt16LE(1, 4); // one image
  header.writeUInt8(size, 6);
  header.writeUInt8(size, 7);
  header.writeUInt16LE(1, 10); // colour planes
  header.writeUInt16LE(32, 12); // bits per pixel
  header.writeUInt32LE(png.length, 14);
  header.writeUInt32LE(22, 18); // offset of the image
  return Buffer.concat([header, png]);
}

mkdirSync(join(PUBLIC, "social"), { recursive: true });
writeFileSync(join(PUBLIC, "favicon.svg"), ICON_SVG);

const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  for (const [name, size] of [
    ["apple-touch-icon.png", 180],
    ["icon-192.png", 192],
    ["icon-512.png", 512],
    ["favicon-48.png", 48],
  ] as const) {
    await page.setViewportSize({ width: size, height: size });
    await page.setContent(iconPage(size, name !== "apple-touch-icon.png"));
    const png = await page.screenshot({
      omitBackground: name !== "apple-touch-icon.png",
    });
    if (name === "favicon-48.png")
      writeFileSync(join(PUBLIC, "favicon.ico"), ico(png, 48));
    else writeFileSync(join(PUBLIC, name), png);
  }

  await page.setViewportSize({ width: 1200, height: 630 });
  const cards = [
    {
      file: "home",
      title: HOME_TITLE.replace(/^Practice Lab – /, ""),
      kicker: "Ear training · rhythm · timing · reading",
    },
  ];
  for (const c of cards) {
    await page.setContent(card(c.title, c.kicker));
    writeFileSync(
      join(PUBLIC, "social", `${c.file}.png`),
      await page.screenshot({ type: "png" }),
    );
  }
  console.log(
    `Wrote icons and ${cards.length} share images to apps/web/public`,
  );
} finally {
  await browser.close();
}
