// Renders apps/worker/src/picture-style.ts: a sheet of the site's own drawings (apps/web/src/art), which the
// Worker sends with each tool picture so it comes back in the same style (apps/worker/src/picture.ts).
// Run it after changing how the drawings look:  npx tsx scripts/picture-style-sheet.mjs
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";
import * as tools from "../apps/web/src/art/tools.ts";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
// The marigold ones only: the violet and peach tints would teach it other colours.
const SHOWN = [
  "metronome",
  "tuner",
  "chords",
  "earTrainer",
  "fretboard",
  "keyboard",
  "singBack",
  "tradeFours",
  "staffWriter",
];
const css = readFileSync(join(root, "apps/web/src/art/art.css"), "utf8");
const cells = SHOWN.map((name) => {
  const drawing = tools[name];
  if (!drawing) throw new Error(`No drawing called ${name}`);
  const tint = drawing.tint ? ` art-${drawing.tint}` : "";
  return `<svg class="art${tint}" viewBox="0 0 ${drawing.width} ${drawing.height}">${drawing.svg}</svg>`;
});
const html = `<!doctype html><style>${css}
body{margin:0;width:900px;height:600px;display:grid;grid-template-columns:repeat(3,1fr);gap:20px;padding:20px;box-sizing:border-box;background:#fffdf8;font-family:Arial}
svg{width:100%;height:100%}</style>${cells.join("")}`;

const browser = await chromium.launch({ args: ["--mute-audio"] });
try {
  const page = await browser.newPage({ viewport: { width: 900, height: 600 } });
  await page.setContent(html);
  const jpeg = await page.screenshot({ type: "jpeg", quality: 82 });
  writeFileSync(
    join(root, "apps/worker/src/picture-style.ts"),
    `/** A sheet of the site's drawings, the style every tool picture is asked to match. Made by scripts/picture-style-sheet.mjs. */
// prettier-ignore
export const STYLE_SHEET = "data:image/jpeg;base64,${jpeg.toString("base64")}";
`,
  );
  if (process.argv[2]) writeFileSync(process.argv[2], jpeg);
  console.log(`picture-style.ts: ${Math.round(jpeg.length / 1024)} KB picture`);
} finally {
  await browser.close();
}
