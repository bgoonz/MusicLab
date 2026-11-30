/**
 * Draws the site icons and the share-preview images (1200×630) into apps/web/public, where the build
 * copies them to the site root. Run it again after changing a practice page's title or skills:
 *   npm run social-images
 *
 * - favicon.svg, favicon.ico (48 px), apple-touch-icon.png (180), icon-192.png, icon-512.png
 * - social/home.png and social/{slug}.png for each practice page (og:image / twitter:image)
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "@playwright/test";
import { HOME_TITLE, PRACTICE_PAGES, SKILL_NAMES } from "../apps/web/src/library/seo.ts";

const PUBLIC = join(import.meta.dirname, "..", "apps", "web", "public");
const ACCENT = "#e4572e";

const ICON_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="8" fill="${ACCENT}"/><text x="16" y="23" font-size="20" font-family="Georgia, 'Times New Roman', serif" text-anchor="middle" fill="#fff">♪</text></svg>\n`;

const escape = (text: string) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

function card(title: string, kicker: string) {
  return `<!doctype html><html><head><meta charset="utf-8"><style>
    * { margin: 0; box-sizing: border-box; }
    body { width: 1200px; height: 630px; background: #121110; color: #f4efe7; font-family: -apple-system, "Segoe UI", Helvetica, Arial, sans-serif;
      display: flex; flex-direction: column; justify-content: space-between; padding: 72px 80px; position: relative; overflow: hidden; }
    body::after { content: ""; position: absolute; right: -140px; bottom: -140px; width: 520px; height: 520px; border-radius: 50%;
      background: radial-gradient(circle, rgba(228,87,46,.35), rgba(228,87,46,0) 70%); }
    .brand { display: flex; align-items: center; gap: 20px; font-size: 34px; font-weight: 650; letter-spacing: -.01em; }
    .brand svg { width: 64px; height: 64px; }
    .kicker { color: #ff7a52; font-size: 28px; font-weight: 600; margin-bottom: 20px; }
    h1 { font-size: ${title.length > 42 ? 64 : 76}px; line-height: 1.08; letter-spacing: -.02em; max-width: 1000px; }
    .foot { color: #a39b8f; font-size: 28px; }
  </style></head><body>
    <div class="brand">${ICON_SVG}Practice Lab</div>
    <div><p class="kicker">${escape(kicker)}</p><h1>${escape(title)}</h1></div>
    <p class="foot">Free music practice tools · no account needed</p>
  </body></html>`;
}

const iconPage = (size: number) =>
  `<!doctype html><html><head><style>*{margin:0}body{width:${size}px;height:${size}px;background:transparent}svg{width:${size}px;height:${size}px;display:block}</style></head><body>${ICON_SVG}</body></html>`;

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
  for (const [name, size] of [["apple-touch-icon.png", 180], ["icon-192.png", 192], ["icon-512.png", 512], ["favicon-48.png", 48]] as const) {
    await page.setViewportSize({ width: size, height: size });
    await page.setContent(iconPage(size));
    const png = await page.screenshot({ omitBackground: name !== "apple-touch-icon.png" });
    if (name === "favicon-48.png") writeFileSync(join(PUBLIC, "favicon.ico"), ico(png, 48));
    else writeFileSync(join(PUBLIC, name), png);
  }

  await page.setViewportSize({ width: 1200, height: 630 });
  const cards = [
    { file: "home", title: HOME_TITLE.replace(/^Practice Lab – /, ""), kicker: "Ear training · rhythm · timing · reading" },
    ...PRACTICE_PAGES.map((p) => ({ file: p.slug, title: p.title, kicker: p.skills.map((s) => SKILL_NAMES[s]).join(" · ") })),
  ];
  for (const c of cards) {
    await page.setContent(card(c.title, c.kicker));
    writeFileSync(join(PUBLIC, "social", `${c.file}.png`), await page.screenshot({ type: "png" }));
  }
  console.log(`Wrote icons and ${cards.length} share images to apps/web/public`);
} finally {
  await browser.close();
}
