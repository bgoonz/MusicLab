/**
 * An image model's SVG, reduced to plain drawing data (what a tool keeps as its `drawing`):
 *
 *   engraving1;<width> <height>;<i|g|p><path data>;…
 *
 * `i` is ink, `g` marigold and `p` paper: the app gives them the theme's colours. Only path commands and numbers are
 * kept, so a stored picture can't carry a script, a link or a label. Anything unfamiliar gives null, and the card
 * keeps its category's drawing. The app reads it back with apps/web/src/art/engraving.ts, which checks it again.
 */
export const ENGRAVING_MAX_CHARS = 120_000;

const INKS = {
  i: [22, 24, 30],
  g: [255, 184, 60],
  p: [255, 254, 250],
} as const;
type Ink = keyof typeof INKS;
/** The drawing's longest side, and the room left around it, in the kept units. */
const SIZE = 640;
const EDGE = 8;

function colour(fill: string): number[] | null {
  const hex = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(fill);
  if (hex) return hex.slice(1).map((v) => parseInt(v, 16));
  const rgb = /^rgba?\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)/.exec(fill);
  return rgb ? rgb.slice(1).map(Number) : null;
}

const distance = (a: readonly number[], b: readonly number[]) =>
  a.reduce((sum, v, i) => sum + (v - b[i]!) ** 2, 0);
const nearest = (c: number[]): Ink =>
  (Object.keys(INKS) as Ink[]).reduce((best, key) =>
    distance(INKS[key], c) < distance(INKS[best], c) ? key : best,
  );

const attribute = (tag: string, name: string) =>
  new RegExp(`\\s${name}="([^"]*)"`).exec(tag)?.[1];

/** A shape may come with a gradient between two near-identical colours: the average stands for it. */
function gradientsOf(svg: string): Map<string, number[]> {
  const found = new Map<string, number[]>();
  for (const [, tag, body] of svg.matchAll(
    /<(?:linear|radial)Gradient\b([^>]*)>([\s\S]*?)<\/(?:linear|radial)Gradient>/g,
  )) {
    const id = attribute(tag!, "id");
    const stops = [
      ...body!.matchAll(/stop-color[=:]\s*"?(#[0-9a-f]{6}|rgba?\([^)]*\))/gi),
    ]
      .map((m) => colour(m[1]!))
      .filter((c) => c !== null);
    if (id && stops.length)
      found.set(
        id,
        [0, 1, 2].map(
          (i) => stops.reduce((sum, c) => sum + c[i]!, 0) / stops.length,
        ),
      );
  }
  return found;
}

interface Shape {
  ink: Ink;
  commands: { command: string; points: number[] }[];
  box: [number, number, number, number];
}

/** One path's shape, or null when it uses anything but M, L, C and Z with plain numbers. */
function shapeOf(d: string, ink: Ink, tx: number, ty: number): Shape | null {
  if (!/^\s*M[MLCZz\d\s.,e-]*$/.test(d)) return null;
  const box: Shape["box"] = [Infinity, Infinity, -Infinity, -Infinity];
  const commands: Shape["commands"] = [];
  for (const [, command, rest] of d.matchAll(/([MLCZz])([^MLCZz]*)/g)) {
    const points = (rest!.match(/-?(?:\d+\.?\d*|\.\d+)(?:e-?\d+)?/g) ?? []).map(
      Number,
    );
    const each = command === "C" ? 6 : 2;
    if (/z/i.test(command!) ? points.length : !points.length) return null;
    if (points.length % each || !points.every(Number.isFinite)) return null;
    for (let i = 0; i < points.length; i += 2) {
      const x = (points[i]! += tx);
      const y = (points[i + 1]! += ty);
      if (x < box[0]) box[0] = x;
      if (y < box[1]) box[1] = y;
      if (x > box[2]) box[2] = x;
      if (y > box[3]) box[3] = y;
    }
    commands.push({ command: command!.toUpperCase(), points });
  }
  return { ink, commands, box };
}

export function engravingFrom(svg: string): string | null {
  const page =
    /<svg\b[^>]*\sviewBox="0 0 (\d{2,5}(?:\.\d+)?) (\d{2,5}(?:\.\d+)?)"/.exec(
      svg,
    );
  if (!page) return null;
  const [pageWidth, pageHeight] = [Number(page[1]), Number(page[2])];
  const gradients = gradientsOf(svg);
  const shapes: Shape[] = [];
  for (const [tag] of svg.matchAll(/<path\b[^>]*>/g)) {
    const d = attribute(tag, "d");
    const fill = attribute(tag, "fill") ?? "";
    const c =
      gradients.get(/^url\(#([^)]+)\)$/.exec(fill)?.[1] ?? "") ?? colour(fill);
    const transform = attribute(tag, "transform");
    const move =
      transform === undefined
        ? ["", "0", "0"]
        : /^translate\(\s*(-?[\d.]+)[\s,]+(-?[\d.]+)\s*\)$/.exec(transform);
    if (!d || !c || !move) return null;
    const shape = shapeOf(d, nearest(c), Number(move[1]), Number(move[2]));
    if (!shape) return null;
    const [x0, y0, x1, y1] = shape.box;
    // The sheet of paper behind the drawing: the card is the paper.
    if (
      shape.ink === "p" &&
      x1 - x0 > pageWidth * 0.97 &&
      y1 - y0 > pageHeight * 0.97
    )
      continue;
    shapes.push(shape);
  }
  // A drawing has ink in it: a blank sheet or a flat block of colour isn't one.
  if (!shapes.some((shape) => shape.ink === "i")) return null;
  const left = Math.min(...shapes.map((s) => s.box[0]));
  const top = Math.min(...shapes.map((s) => s.box[1]));
  const wide = Math.max(...shapes.map((s) => s.box[2])) - left;
  const high = Math.max(...shapes.map((s) => s.box[3])) - top;
  if (!(wide > 0 && high > 0)) return null;
  const scale = (SIZE - 2 * EDGE) / Math.max(wide, high);
  const at = (v: number, i: number) =>
    Math.round(((v - (i % 2 ? top : left)) * scale + EDGE) * 10) / 10;
  const parts: string[] = [];
  let last: Ink | null = null;
  for (const shape of shapes) {
    const path = shape.commands
      .map(({ command, points }) => command + points.map(at).join(" "))
      .join("");
    if (shape.ink === last) parts[parts.length - 1] += path;
    else parts.push(shape.ink + path);
    last = shape.ink;
  }
  const side = (v: number) => Math.ceil(v * scale + 2 * EDGE);
  const text = `engraving1;${side(wide)} ${side(high)};${parts.join(";")}`;
  return text.length <= ENGRAVING_MAX_CHARS ? text : null;
}
