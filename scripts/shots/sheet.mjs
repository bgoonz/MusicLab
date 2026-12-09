// node sheet.mjs <dir> <outdir> [cropDeskH=900] : one sheet per page, first screen of each view side by side.
import { chromium } from "@playwright/test";
import { readdirSync, mkdirSync, writeFileSync } from "node:fs";
const [dir, out, deskH = "900"] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const names = [
  ...new Set(
    readdirSync(dir)
      .filter((f) => f.endsWith(".png"))
      .map((f) => f.replace(/-(desk|phone)(-dark)?\.png$/, "")),
  ),
];
const b = await chromium.launch();
const p = await b.newPage({
  viewport: { width: 1700, height: 600 },
  deviceScaleFactor: 1,
});
for (const n of names) {
  const cell = (v, w, h, scale) =>
    `<div style="width:${w * scale}px;height:${h * scale}px;overflow:hidden;border:1px solid #888"><img src="./${n}-${v}.png" style="width:${w * scale}px"></div>`;
  const html = `<body style="margin:0;padding:8px;background:#777;display:flex;gap:8px;align-items:flex-start;font:12px sans-serif">
   ${cell("desk", 1440, +deskH, 0.42)}${cell("desk-dark", 1440, +deskH, 0.42)}${cell("phone", 780, 1688, 0.22)}${cell("phone-dark", 780, 1688, 0.22)}</body>`;
  writeFileSync(`${dir}/_sheet.html`, html);
  await p.goto(`file://${dir}/_sheet.html`);
  await p.waitForTimeout(300);
  await p.screenshot({ path: `${out}/${n}.png`, fullPage: true });
}
await b.close();
