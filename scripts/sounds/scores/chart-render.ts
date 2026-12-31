/**
 * Renders the printed chart (packages/sdk/src/song/chart/chart.ts) for the test songs to look at: each page's
 * SVG to a PNG through headless, muted Chromium, plus the PDF beside it, in .cache/chart/.
 *   npx tsx scripts/sounds/scores/chart-render.ts [name...]
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "@playwright/test";
import {
  songChart,
  type SongChartOptions,
} from "../../../packages/sdk/src/song/chart/chart";
import {
  amazingGrace,
  greensleeves,
  longTune,
  saints,
  synthetic,
} from "../../../packages/sdk/src/song/chart/chart-fixtures";
import type { SongScore } from "../../../packages/sdk/src/song/types";
import { CHROMIUM_MUTE } from "../../../tests/mute";

const OUT = join(import.meta.dirname, "../../..", ".cache", "chart");

const CASES: [string, () => SongScore, SongChartOptions][] = [
  [
    "saints-lead",
    saints,
    { view: "lead", composer: "Traditional", style: "Medium Swing" },
  ],
  [
    "saints-chart",
    saints,
    { view: "chart", composer: "Traditional", style: "Medium Swing" },
  ],
  [
    "greensleeves-lead",
    greensleeves,
    { view: "lead", composer: "Traditional", style: "Slow Waltz" },
  ],
  [
    "grace-lead",
    amazingGrace,
    { view: "lead", composer: "John Newton", style: "Hymn" },
  ],
  [
    "lantern-lead",
    () => synthetic(),
    { view: "lead", composer: "Practice Lab", style: "Medium Up Swing" },
  ],
  [
    "lantern-chart",
    () => synthetic(),
    { view: "chart", composer: "Practice Lab", style: "Medium Up Swing" },
  ],
  [
    "lantern-cb-lead",
    () => synthetic(-2),
    {
      view: "lead",
      composer: "Practice Lab",
      keyFifths: -7,
      transpose: "C♭ major (seven flats)",
    },
  ],
  [
    "lantern-text-chart",
    () => synthetic(),
    { view: "chart", chordStyle: "text", size: "a4", composer: "Practice Lab" },
  ],
  [
    "long-chart",
    () => longTune(100),
    { view: "chart", composer: "Practice Lab", style: "Up Blues" },
  ],
  [
    "long-lead",
    () => longTune(100),
    { view: "lead", composer: "Practice Lab", style: "Up Blues" },
  ],
  [
    "title-wrap",
    () => ({
      ...amazingGrace(),
      title:
        "Ő Ünnepélyes Ének a Hajnali Csillagról és a Messzi Tengerről (Ławka)",
    }),
    { view: "chart", composer: "Zoë Brontë-Øster", style: "Rubato" },
  ],
];

const only = process.argv.slice(2);
mkdirSync(join(OUT, "halves"), { recursive: true });
const browser = await chromium.launch({ args: [CHROMIUM_MUTE] });
const page = await browser.newPage({ deviceScaleFactor: 2 });
for (const [name, make, options] of CASES) {
  if (only.length && !only.some((o) => name.includes(o))) continue;
  const t0 = performance.now();
  const chart = songChart(make(), options);
  const ms = performance.now() - t0;
  const pdf = chart.pdf();
  writeFileSync(join(OUT, `${name}.pdf`), pdf);
  for (let p = 0; p < chart.pages; p++) {
    const svg = chart.svg(p);
    writeFileSync(join(OUT, `${name}-${p + 1}.svg`), svg);
    await page.setViewportSize({
      width: Math.round(chart.width),
      height: Math.round(chart.height),
    });
    await page.setContent(`<html><body style="margin:0">${svg}</body></html>`);
    await page.screenshot({ path: join(OUT, `${name}-${p + 1}.png`) });
    // Halves at full resolution, to read the details.
    const half = Math.round(chart.height / 2);
    for (const [part, y] of [
      ["top", 0],
      ["bottom", half],
    ] as const)
      await page.screenshot({
        path: join(OUT, "halves", `${name}-${p + 1}-${part}.png`),
        clip: { x: 0, y, width: Math.round(chart.width), height: half },
      });
  }
  console.log(
    `${name}: ${chart.pages} page(s), ${ms.toFixed(1)} ms, PDF ${(pdf.length / 1024).toFixed(0)} KB${chart.missing.length ? `, missing ${chart.missing.join("")}` : ""}`,
  );
}
await browser.close();
