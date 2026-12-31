/**
 * Draws the test set: npx tsx tests/bench/lesson-pictures/draw.ts [name ...]
 * One picture for each page of pages.ts, and the right answer beside it with the place of every block measured in
 * the drawing. Asks nobody anything. Without Playwright's own browser: CHROMIUM=/path/to/chromium.
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "@playwright/test";
import { PAGES, type Item, type PageSpec, type Written } from "./pages";

const HERE = import.meta.dirname;
const OUT = join(HERE, "pictures");
const WIDTH = 1200;
const HEIGHT = 1600;
const QUALITY = 55;

const fontFace = (family: string, file: string) =>
  `@font-face{font-family:"${family}";src:url(data:font/woff2;base64,${readFileSync(file).toString("base64")})}`;
const font = (name: string) =>
  join(HERE, "fonts", `${name}-latin-400-normal.woff2`);
const FONTS = [
  fontFace("Patrick Hand", font("patrick-hand")),
  fontFace("Caveat", font("caveat")),
  fontFace("Kalam", font("kalam")),
  // The handwritten fonts have no ♭, ♯ or ø; this one (OFL too) does.
  fontFace(
    "Petaluma Script",
    join(
      HERE,
      "../../../node_modules/@vexflow-fonts/petalumascript/petalumascript.woff2",
    ),
  ),
].join("");

/** The same uneven hand every time a page is drawn. */
let seed = 1;
const random = () => {
  seed = (seed * 48271) % 2147483647;
  return seed / 2147483647;
};
let steady = false;
const wobble = (size: number) =>
  steady ? 0 : ((random() - 0.5) * 2 * size).toFixed(1);

const escape = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");
const letters = (s: string) =>
  [...s]
    .map((c) =>
      c === " "
        ? " "
        : `<i style="transform:rotate(${wobble(2.5)}deg) translateY(${wobble(1.5)}px)">${escape(c)}</i>`,
    )
    .join("");
const scribble = `<svg class="scribble" viewBox="0 0 100 40" preserveAspectRatio="none"><path d="M0 22L98 14L4 28L100 20L10 12L94 30"/></svg>`;
const word = (s: string) => `<span class="word">${letters(s)}</span>`;
/** Words, with ~~these~~ crossed out. */
const words = (s: string) =>
  s
    .split(/(~~.+?~~)/)
    .filter(Boolean)
    .map((part) =>
      part.startsWith("~~")
        ? `<span class="part">${letters(part.slice(2, -2))}${scribble}</span>`
        : part
            .split(" ")
            .map((w) => (w ? word(w) : ""))
            .join(" "),
    )
    .join("");
const part = (html: string, on: boolean) =>
  on ? `<span class="part smudge">${html}</span>` : html;

const line = (x1: number, y1: number, x2: number, y2: number, w = 3) =>
  `<path stroke-width="${w}" d="M${x1} ${y1}L${x2} ${y2}"/>`;
const label = (x: number, y: number, s: string, size: number, more = "") =>
  `<text x="${x}" y="${y}" font-size="${size}" text-anchor="middle" ${more}>${s}</text>`;
const smudged = 'filter="url(#smudge)"';

function gridHtml(block: Written & { kind: "grid" }, smudge?: number) {
  const { frets } = block;
  const used = frets.filter((f): f is number => !!f);
  const first = Math.max(...used) > 5 || Math.min(...used) > 2;
  const from = first ? Math.min(...used) : 1;
  const [gap, step, top, left] = [34, 46, 50, 60];
  const right = left + gap * (frets.length - 1);
  let s = "";
  for (let i = 0; i <= 4; i++)
    s += line(left, top + i * step, right, top + i * step, i || first ? 3 : 8);
  frets.forEach((fret, i) => {
    const cx = left + i * gap;
    s += line(cx, top, cx, top + 4 * step);
    const more = i === smudge ? smudged : "";
    if (!fret) s += label(cx, top - 12, fret === 0 ? "o" : "x", 32, more);
    else
      s += `<circle cx="${cx}" cy="${top + (fret - from + 0.5) * step}" r="12" fill="currentColor" ${more}/>`;
    // A smudge leaves a trace of the other reading too.
    if (i === smudge) s += label(cx, top - 12, "o", 32, more);
  });
  if (first) s += label(left - 34, top + step * 0.7, String(from), 34);
  return `<div class="name">${words(block.name ?? "")}</div><svg width="${right + 24}" height="${top + 4 * step + 8}">${s}</svg>`;
}

const TAB_WORD = /^(\d+|x)@(\d)([a-z]*)$/;
function tabHtml(block: Written & { kind: "tab" }, smudge?: number) {
  const all = block.notes.split(" ");
  const [gap, step, top] = [30, 74, 40];
  const end = 60 + all.length * step;
  let s = "";
  for (let i = 0; i < 6; i++)
    s += line(20, top + i * gap, end, top + i * gap, 2);
  s += line(20, top, 20, top + 5 * gap) + line(end, top, end, top + 5 * gap);
  all.forEach((w, i) => {
    const cx = 60 + i * step;
    if (w === "|") return void (s += line(cx, top, cx, top + 5 * gap));
    for (const note of w.split("+")) {
      const [, fret, string, how = ""] = TAB_WORD.exec(note)!;
      const y = top + (Number(string) - 1) * gap;
      const more = i === smudge ? smudged : "";
      s += `<rect class="gap" x="${cx - 14 * fret!.length}" y="${y - 12}" width="${28 * fret!.length}" height="24"/>`;
      s += label(cx, y + 11, fret!, 34, `class="digit" ${more}`);
      if (/[hp]/.test(how))
        s +=
          `<path stroke-width="2.5" d="M${cx + 10} ${y - 14}Q${cx + step / 2} ${y - 32} ${cx + step - 10} ${y - 14}"/>` +
          label(cx + step / 2, top - 14, how.includes("h") ? "h" : "p", 26);
      if (how.includes("b"))
        s += `<path stroke-width="2.5" d="M${cx + 16} ${y}Q${cx + 34} ${y} ${cx + 34} ${y - 34}l-7 10m7 -10l7 10"/>`;
      if (how.includes("v"))
        s += `<path stroke-width="2.5" d="M${cx + 16} ${y - 14}q6 -10 12 0t12 0t12 0"/>`;
    }
  });
  return `${block.label ? `<div>${words(block.label)}</div>` : ""}<svg width="${end + 10}" height="${top + 5 * gap + 16}">${s}</svg>`;
}

function scaleHtml(block: Written & { kind: "scale" }) {
  const marks = block.notes.split(" ").map((w) => w.split("@").map(Number));
  const frets = marks.map(([fret]) => fret!);
  const from = Math.min(...frets);
  const count = Math.max(...frets) - from + 1;
  const [gap, step, top, left] = [38, 130, 20, 30];
  let s = "";
  for (let i = 0; i < 6; i++)
    s += line(left, top + i * gap, left + count * step, top + i * gap);
  for (let i = 0; i <= count; i++) {
    s += line(left + i * step, top, left + i * step, top + 5 * gap);
    if (i < count)
      s += label(
        left + (i + 0.5) * step,
        top + 5 * gap + 44,
        `${from + i}`,
        34,
      );
  }
  for (const [fret, string] of marks)
    s += `<circle cx="${left + (fret! - from + 0.5) * step}" cy="${top + (string! - 1) * gap}" r="13" fill="currentColor"/>`;
  return `<div>${words(block.name ?? "")}</div><svg width="${left + count * step + 20}" height="${top + 5 * gap + 60}">${s}</svg>`;
}

function staffHtml() {
  let s = "";
  for (let i = 0; i < 5; i++) s += line(10, 50 + i * 18, 780, 50 + i * 18, 2);
  s += `<path stroke-width="4" d="M42 104c-22-6-14-36 6-30s14 42-10 38-28-40-2-60 22-44 10-34-8 40 0 78 2 36-10 30"/>`;
  s += line(420, 50, 420, 122) + line(780, 50, 780, 122);
  [5, 3, 4, 6, 2, 4, 1].forEach((at, i) => {
    const cx = 120 + i * 88 + (i > 3 ? 20 : 0);
    const cy = 50 + at * 9 * 1.6;
    s += `<ellipse cx="${cx}" cy="${cy}" rx="12" ry="9" fill="currentColor" transform="rotate(-20 ${cx} ${cy})"/>`;
    s += line(cx + 11, cy, cx + 11, cy - 58);
  });
  return `<svg width="800" height="180">${s}</svg>`;
}

function chordsHtml(bars: string[], smudge?: number) {
  const rows: string[] = [];
  for (let i = 0; i < bars.length; i += 4)
    rows.push(
      `<div class="bars">${bars
        .slice(i, i + 4)
        .map((bar, j) => `<b>${part(words(bar), i + j === smudge)}</b>`)
        .join("")}</div>`,
    );
  return rows.join("");
}

function itemHtml(item: Item, index: number) {
  const block = item.drawn ?? item.right!;
  const inner =
    block.kind === "list"
      ? block.items.map((s) => `<div>- ${words(s)}</div>`).join("")
      : block.kind === "chords"
        ? chordsHtml(block.bars, item.smudge)
        : block.kind === "grid"
          ? gridHtml(block, item.smudge)
          : block.kind === "tab"
            ? tabHtml(block, item.smudge)
            : block.kind === "scale"
              ? scaleHtml(block)
              : block.kind === "crop"
                ? staffHtml()
                : words(block.text);
  return `<div class="item ${block.kind}" data-item="${index}">${inner}${item.crossed ? scribble : ""}</div>`;
}

const PAPERS = {
  plain: "#f6f3ea",
  screen: "#ffffff",
  lined: "repeating-linear-gradient(#f8f6ef 0 58px,#b9cbe0 58px 60px) 0 40px",
  squared:
    "repeating-linear-gradient(#0000 0 38px,#c9d6e0 38px 40px),repeating-linear-gradient(90deg,#f8f7f2 0 38px,#c9d6e0 38px 40px)",
};

function pageHtml(page: PageSpec) {
  const { look } = page;
  const rows: string[] = [];
  page.items.forEach((item, i) => {
    const html = itemHtml(item, i);
    if (item.beside && rows.length) rows.push(rows.pop()! + html);
    else rows.push(html);
  });
  const typed = look.font === "typed";
  const hand = typed ? "" : "filter:url(#hand);";
  // A photograph shows the table around a page that isn't straight.
  const straight = !look.turn && !look.lean;
  const place = straight
    ? "inset:0"
    : `left:90px;top:120px;width:1020px;height:1360px;transform:perspective(2600px) rotateX(${look.lean ?? 0}deg) rotateZ(${look.turn ?? 0}deg)`;
  const family = typed
    ? "Inter,'Liberation Sans',sans-serif"
    : `"${look.font}","Petaluma Script"`;
  return `<!doctype html><meta charset="utf-8"><style>${FONTS}
*{box-sizing:border-box;margin:0}
body{width:${WIDTH}px;height:${HEIGHT}px;overflow:hidden;background:#6d5a48;position:relative}
.paper{position:absolute;${place};background:${PAPERS[look.paper]};${look.blur ? `filter:blur(${look.blur}px);` : ""}}
.ink{position:absolute;inset:0;padding:70px 70px;color:${look.ink ?? "#2b2b30"};${hand}font:${typed ? 38 : look.font === "Caveat" ? 62 : 50}px/1.2 ${family}}
.ink{left:0;width:${WIDTH}px;${straight ? "" : "zoom:.85;"}}
.row{display:flex;gap:44px;margin-bottom:${typed ? 30 : 42}px;align-items:flex-end}
.item{position:relative;width:max-content;max-width:1060px}
.typed .item{background:#e9eef6;border-radius:26px;padding:18px 28px}
.heading{font-size:1.25em;border-bottom:4px solid}
.bars{display:flex;margin:10px 0}.bars b{font-weight:400;border-right:4px solid;padding:0 26px;min-width:235px;white-space:nowrap}
.bars b:first-child{border-left:4px solid}
.grid{text-align:center}i{font-style:normal;display:inline-block}.word{white-space:nowrap}
svg{display:block;fill:none;stroke:currentColor;stroke-linecap:round;overflow:visible}
svg text{fill:currentColor;stroke:none;font-family:inherit}.gap{fill:#f6f3ea;stroke:none}
.part{position:relative;display:inline-block}.smudge{filter:url(#smudge)}
.scribble{position:absolute;inset:0;width:100%;height:100%}.scribble path{stroke-width:4;vector-effect:non-scaling-stroke}
.shade{position:absolute;inset:0;background:linear-gradient(115deg,#0008,#0000 55%),radial-gradient(circle at 80% 90%,#0006,#0000 45%)}
</style><svg width="0" height="0" style="position:absolute"><filter id="hand"><feTurbulence baseFrequency=".018" numOctaves="2" seed="${page.name.length}"/><feDisplacementMap in="SourceGraphic" scale="7"/></filter>
<filter id="smudge" x="-60%" y="-60%" width="220%" height="220%"><feMorphology operator="dilate" radius="4"/><feGaussianBlur stdDeviation="9 5"/></filter></svg>
<div class="paper"><div class="ink ${typed ? "typed" : ""}">${rows.map((r) => `<div class="row">${r}</div>`).join("")}</div></div>
${look.shadow ? '<div class="shade"></div>' : ""}`;
}

const wanted = process.argv.slice(2);
const pages = PAGES.filter((p) => !wanted.length || wanted.includes(p.name));
mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({
  args: ["--mute-audio"],
  executablePath: process.env.CHROMIUM || undefined,
});
try {
  await Promise.all(
    pages.map(async (page) => {
      // Nothing waits between here and the drawing, so pages drawn at once don't share these.
      seed = page.name.length * 7919;
      steady = page.look.font === "typed";
      const html = pageHtml(page);
      const width = Math.round(WIDTH * (1 - (page.look.cutRight ?? 0) / 1000));
      const tab = await browser.newPage({
        viewport: { width, height: HEIGHT },
      });
      await tab.setContent(html);
      await tab.evaluate(() => document.fonts.ready);
      const boxes = await tab.$$eval("[data-item]", (all) =>
        all.map((el) => {
          const { left, top, right, bottom } = el.getBoundingClientRect();
          return [left, top, right, bottom];
        }),
      );
      const thousandths = (v: number, size: number) =>
        Math.round((Math.min(size, Math.max(0, v)) / size) * 1000);
      const blocks = page.items.flatMap((item, i) => {
        if (!item.right) return [];
        const [l, t, r, b] = boxes[i]!;
        const [x, y] = [thousandths(l!, width), thousandths(t!, HEIGHT)];
        const at = [
          x,
          y,
          thousandths(r!, width) - x,
          thousandths(b!, HEIGHT) - y,
        ];
        if (b! > HEIGHT || (r! > width && !page.look.cutRight))
          throw new Error(`${page.name}: item ${i} doesn't fit on the page`);
        return [{ picture: 1, at, sure: true, doubt: null, ...item.right }];
      });
      const answer = {
        about: page.about,
        reading: {
          title: page.title,
          lessonDate: page.lessonDate ?? null,
          blocks,
        },
        mustNot: page.mustNot ?? [],
      };
      await tab.screenshot({
        path: join(OUT, `${page.name}.jpg`),
        type: "jpeg",
        quality: QUALITY,
      });
      writeFileSync(
        join(OUT, `${page.name}.json`),
        // One place on one line.
        JSON.stringify(answer, null, 2).replace(
          /\[\s+([-\d.,\s]+?)\s+\]/g,
          (_, n: string) => `[${n.replace(/\s+/g, " ")}]`,
        ) + "\n",
      );
      await tab.close();
      console.log(`drew ${page.name}`);
    }),
  );
} finally {
  await browser.close();
}
