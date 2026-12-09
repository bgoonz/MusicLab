// node pairs.mjs <shotsDir> <outDir>: one image per page, Before row over After row, four views (first screen each).
import { chromium } from "@playwright/test";
import { readdirSync, mkdirSync, writeFileSync } from "node:fs";
const [root, out] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const names = [
  ...new Set(
    readdirSync(`${root}/after`)
      .filter((f) => f.endsWith(".png"))
      .map((f) => f.replace(/-(desk|phone)(-dark)?\.png$/, "")),
  ),
];
const views = [
  ["desk", 1440, 900, 0.36],
  ["desk-dark", 1440, 900, 0.36],
  ["phone", 780, 1688, 0.192],
  ["phone-dark", 780, 1688, 0.192],
];
const b = await chromium.launch();
const p = await b.newPage({
  viewport: { width: 1600, height: 400 },
  deviceScaleFactor: 1.5,
});
for (const n of names) {
  const row = (d) =>
    `<div style="display:flex;gap:10px;align-items:flex-start"><div style="writing-mode:vertical-rl;transform:rotate(180deg);font:700 13px system-ui;color:#fff;letter-spacing:.1em">${d.toUpperCase()}</div>${views.map(([v, w, h, s]) => `<div style="width:${w * s}px;height:${h * s}px;overflow:hidden;border-radius:6px;background:#444"><img src="./${d}/${n}-${v}.png" style="width:${w * s}px;display:block"></div>`).join("")}</div>`;
  writeFileSync(
    `${root}/_pair.html`,
    `<body style="margin:0;padding:12px;background:#262626;display:grid;gap:12px;width:max-content"><div style="font:600 16px system-ui;color:#fff">${n} · desktop light, desktop dark, phone light, phone dark</div>${row("before")}${row("after")}</body>`,
  );
  await p.goto(`file://${root}/_pair.html`);
  await p.waitForTimeout(200);
  await p.screenshot({
    path: `${out}/${n}.jpg`,
    type: "jpeg",
    quality: 82,
    fullPage: true,
  });
}
await b.close();
