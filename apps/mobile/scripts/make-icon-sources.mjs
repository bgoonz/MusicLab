// Draws the app icon and splash sources in apps/mobile/assets from the site's logo (apps/web/public/favicon.svg),
// for `pnpm exec capacitor-assets generate` to turn into every iOS and Android size. Run from apps/mobile:
//   node scripts/make-icon-sources.mjs && pnpm exec capacitor-assets generate
import { mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const BG = "#16181D";
// The logo's metronome, from favicon.svg, in its 34×34 box (centred on 17,17).
const glyph = `
  <path fill="none" stroke="#ffc24b" stroke-linejoin="round" stroke-width="2.4" d="M11 26 L15.5 8 H18.5 L23 26 Z"/>
  <path stroke="#F4F4F0" stroke-linecap="round" stroke-width="2.4" d="M17 22 L22 12"/>
  <circle cx="22" cy="12" r="2" fill="#F4F4F0"/>`;

/** A square of `size` px with the glyph scaled to `fraction` of it, on `bg` (or transparent). */
function svg(size, fraction, bg) {
  const scale = (size * fraction) / 20; // the glyph is about 20 units tall with its strokes
  const offset = size / 2 - 17 * scale;
  return Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}">
    ${bg ? `<rect width="${size}" height="${size}" fill="${bg}"/>` : ""}
    <g transform="translate(${offset} ${offset}) scale(${scale})">${glyph}</g></svg>`);
}

const out = new URL("../assets/", import.meta.url);
await mkdir(out, { recursive: true });
const write = (name, buffer) =>
  sharp(buffer)
    .png()
    .toFile(fileURLToPath(new URL(name, out)));
await write("icon-only.png", svg(1024, 0.62, BG));
// Android's adaptive icon: the launcher crops to a circle or squircle inside the middle 66%.
await write("icon-foreground.png", svg(1024, 0.42, null));
await write(
  "icon-background.png",
  Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024"><rect width="1024" height="1024" fill="${BG}"/></svg>`,
  ),
);
await write("splash.png", svg(2732, 0.16, BG));
await write("splash-dark.png", svg(2732, 0.16, BG));
console.log("wrote apps/mobile/assets");
