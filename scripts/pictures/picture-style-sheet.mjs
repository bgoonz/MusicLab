// Renders apps/worker/src/pictures/picture-style.ts: eight of the site's own engravings (apps/web/src/art/engraved), which
// the Worker sends with each tool picture so it comes back in the same style (apps/worker/src/pictures/picture.ts).
// Run it after changing how the engravings look:  npx tsx scripts/pictures/picture-style-sheet.mjs
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";
import sharp from "sharp";

const root = join(dirname(fileURLToPath(import.meta.url)), "../..");
const SHOWN = [
  "chromatic-tuner",
  "fretboard-shapes",
  "groove-pads",
  "interval-ear",
  "keyboard-shapes",
  "looper",
  "standard-metronome",
  "video-loop-practice",
];

const browser = await chromium.launch({ args: ["--mute-audio"] });
try {
  const page = await browser.newPage({
    viewport: { width: 1200, height: 800 },
  });
  const pictures = [];
  for (const name of SHOWN) {
    const svg = readFileSync(
      join(root, `apps/web/src/art/engraved/${name}.svg`),
      "utf8",
    );
    await page.setContent(`<!doctype html><style>
:root{--art-ink:#1d1f25;--art-gold:#ffc24b;--art-cut:#fffefa}body{margin:0;background:#fffefa}
svg{position:absolute;left:60px;top:62px;width:1080px;height:675px}</style>${svg}`);
    // Few colours, so eight pictures stay small in the Worker.
    const png = await sharp(await page.screenshot())
      .png({ palette: true, colours: 16, compressionLevel: 9 })
      .toBuffer();
    pictures.push(png.toString("base64"));
  }
  writeFileSync(
    join(root, "apps/worker/src/pictures/picture-style.ts"),
    `/** Eight of the site's engravings, the style every tool picture is asked to match. Made by scripts/pictures/picture-style-sheet.mjs. */
// prettier-ignore
export const STYLE_PICTURES: readonly string[] = [
${pictures.map((picture) => `  "data:image/png;base64,${picture}",`).join("\n")}
];
`,
  );
  console.log(
    `picture-style.ts: ${Math.round(pictures.join("").length / 1024)} KB`,
  );
} finally {
  await browser.close();
}
