// node compare.mjs <shotsDir> <outDir>: per page and view, before | after, first screen.
import { chromium } from "@playwright/test";
import { readdirSync, mkdirSync, writeFileSync } from "node:fs";
const [root, out] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const files = readdirSync(`${root}/after`).filter((f) => f.endsWith(".png"));
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 1200, height: 400 } });
for (const f of files) {
  const phone = f.includes("phone");
  const [w, h, sc] = phone ? [780, 1688, 0.4] : [1440, 900, 0.5];
  const cell = (d, label) =>
    `<figure style="margin:0"><figcaption style="font:600 14px system-ui;color:#fff;padding:4px 0">${label}</figcaption><div style="width:${w * sc}px;height:${h * sc}px;overflow:hidden;border-radius:6px"><img src="./${d}/${f}" style="width:${w * sc}px;display:block"></div></figure>`;
  writeFileSync(
    `${root}/_cmp.html`,
    `<body style="margin:0;padding:12px;background:#2a2a2a;display:flex;gap:16px">${cell("before", "Before")}${cell("after", "After")}</body>`,
  );
  await p.goto(`file://${root}/_cmp.html`);
  await p.waitForTimeout(150);
  await p.screenshot({ path: `${out}/${f}`, fullPage: true });
}
await b.close();
