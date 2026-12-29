// node row.mjs <out.png> <height> <picture...>: pictures side by side at one height, each under its file name.
// "a.png|Before" labels one by hand.
import { chromium } from "@playwright/test";
import { readFileSync } from "node:fs";
import { basename } from "node:path";
const [out, height, ...files] = process.argv.slice(2);
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 400, height: 300 } });
const cells = files.map((f) => {
  const [path, label = basename(f, ".png")] = f.split("|");
  return `<figure style="margin:0"><figcaption style="padding:0 0 6px;color:#222">${label}</figcaption><img style="height:${height}px;border:1px solid #888;border-radius:8px" src="data:image/png;base64,${readFileSync(path).toString("base64")}"></figure>`;
});
await p.setContent(
  `<body style="margin:0;background:#d9d9d9"><div id="row" style="display:inline-flex;gap:14px;padding:14px;font:600 15px system-ui;align-items:flex-start">${cells.join("")}</div></body>`,
);
await p.waitForFunction(() => [...document.images].every((i) => i.complete));
await p.locator("#row").screenshot({ path: out });
await b.close();
