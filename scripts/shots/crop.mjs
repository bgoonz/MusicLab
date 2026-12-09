// node crop.mjs <src.png> <out.png> <x> <y> <w> <h>  (in image pixels)
import { chromium } from "@playwright/test";
import { writeFileSync } from "node:fs";
import { dirname, basename } from "node:path";
const [src, out, x, y, w, h] = process.argv.slice(2);
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: +w, height: +h } });
const html = `${dirname(src)}/_crop.html`;
writeFileSync(
  html,
  `<body style="margin:0;overflow:hidden"><img src="./${basename(src)}" style="position:absolute;left:${-x}px;top:${-y}px">`,
);
await p.goto(`file://${html}`);
await p.waitForTimeout(200);
await p.screenshot({ path: out });
await b.close();
