import type { Drawing } from "./Art";

/** Shapes the drawings share. */

/** Three short rays, as if the thing just made a sound. */
export const rays = (x: number, y: number, turn = 0, size = 1) =>
  `<path class="t" transform="translate(${x} ${y}) rotate(${turn}) scale(${size})" d="M-11 2l-6-8M0-1v-10M11 2l6-8"/>`;

/** An eighth note (its head at x, y), in the given fill and line classes. */
export const note = (x: number, y: number, fill = "i", line = "l", size = 1) =>
  `<g transform="translate(${x} ${y}) scale(${size})"><ellipse class="${fill}" rx="5.5" ry="4.2" transform="rotate(-20)"/><path class="${line}" d="M5-1v-21c1 5 8 6 7 13"/></g>`;

/** Two beamed eighth notes. */
export const beamed = (
  x: number,
  y: number,
  fill = "i",
  line = "l",
  size = 1,
) =>
  `<g transform="translate(${x} ${y}) scale(${size})"><ellipse class="${fill}" rx="5.5" ry="4.2" transform="rotate(-20)"/><ellipse class="${fill}" rx="5.5" ry="4.2" transform="translate(20-3) rotate(-20)"/><path class="${line}" d="M5-1v-21l20-3v21"/></g>`;

/** Sound bars centred on y, one per height. */
export const bars = (
  x: number,
  y: number,
  heights: readonly number[],
  cls = "t",
  step = 6,
) =>
  `<path class="${cls}" style="stroke-width:3" d="${heights
    .map((h, i) => `M${x + i * step} ${y - h / 2}v${h}`)
    .join("")}"/>`;

/** Staff lines, 6 apart. */
export const staff = (
  x: number,
  y: number,
  width: number,
  cls = "s",
  gap = 6,
) =>
  `<path class="${cls}" style="stroke-width:1.5" d="${[0, 1, 2, 3, 4]
    .map((n) => `M${x} ${y + n * gap}h${width}`)
    .join("")}"/>`;

/** A play triangle centred on x, y. */
export const play = (x: number, y: number, r: number, cls = "d") =>
  `<path class="${cls}" d="M${x - r * 0.7} ${y - r}l${r * 1.8} ${r}l${-r * 1.8} ${r}z"/>`;

export const BLOB =
  '<path class="b" d="M14 58C6 30 34 8 64 14s42-12 68 4 20 52-2 66-108 12-116-26z"/>';
export const BLOB_2 =
  '<path class="b" d="M20 30C34 4 70 14 96 10s52 6 52 38-22 42-52 42-62 8-76-12-10-32 0-48z"/>';

/** A tool card's drawing: 160 × 100. */
export const card = (svg: string, tint?: Drawing["tint"]): Drawing => ({
  svg,
  width: 160,
  height: 100,
  ...(tint ? { tint } : {}),
});
