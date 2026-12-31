/**
 * The chart's drawing: one list of operations per page that both the SVG preview and the PDF are
 * painted from, so they match exactly and stay vector. Coordinates are points from the page's top-left,
 * y down. Glyphs are outlines defined once (an SVG <path> in <defs>, a PDF form XObject) and placed
 * by a matrix.
 */
import { createPdf, type PdfPageSize } from "../../score/pdf";
import { Q, type Run, type Shape } from "./chart-font";

export type Op =
  | {
      kind: "glyph";
      shape: Shape;
      /** Shape units (Q font units, y up) to page points. */
      m: [number, number, number, number, number, number];
    }
  | { kind: "line"; x1: number; y1: number; x2: number; y2: number; w: number }
  | { kind: "fill"; d: string }
  | { kind: "stroke"; d: string; w: number };

/** Numbers for SVG and path data: two decimals at most, never "-0". */
export function n2(v: number): string {
  const r = Math.round(v * 100) / 100;
  return r === 0 ? "0" : String(r);
}

export class Sheet {
  readonly pages: Op[][] = [[]];
  constructor(
    readonly width: number,
    readonly height: number,
  ) {}

  private get ops() {
    return this.pages[this.pages.length - 1]!;
  }

  newPage() {
    this.pages.push([]);
  }

  /** A run of glyphs with its origin (baseline left) at x, y; `size` is points to the em. */
  run(run: Run, x: number, y: number, size: number) {
    const k = size / 1000;
    for (const g of run.glyphs)
      this.glyph(g.shape, x + g.x * k, y - g.y * k, size * g.scale);
  }

  /** One glyph with its origin at x, y (points), `size` points to the em. */
  glyph(shape: Shape, x: number, y: number, size: number) {
    const s = (size / 1000) * Q;
    this.ops.push({ kind: "glyph", shape, m: [s, 0, 0, -s, x, y] });
  }

  line(x1: number, y1: number, x2: number, y2: number, w: number) {
    this.ops.push({ kind: "line", x1, y1, x2, y2, w });
  }

  /** A filled polygon through the points. */
  polygon(points: [number, number][]) {
    const d = `M${points.map(([x, y]) => `${n2(x)} ${n2(y)}`).join("L")}Z`;
    this.ops.push({ kind: "fill", d });
  }

  fill(d: string) {
    this.ops.push({ kind: "fill", d });
  }

  stroke(d: string, w: number) {
    this.ops.push({ kind: "stroke", d, w });
  }

  rect(x: number, y: number, w: number, h: number, lineWidth: number) {
    this.stroke(`M${n2(x)} ${n2(y)}h${n2(w)}v${n2(h)}h${n2(-w)}Z`, lineWidth);
  }
}

const escapeXml = (s: string) =>
  s.replace(
    /[<>&"']/g,
    (c) =>
      ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;", "'": "&#39;" })[
        c
      ]!,
  );

/** One page as a standalone SVG document. */
export function pageSvg(sheet: Sheet, page: number, title: string): string {
  const ops = sheet.pages[page];
  if (!ops)
    throw new RangeError(
      `No page ${page}; the chart has ${sheet.pages.length}.`,
    );
  const ids = new Map<Shape, string>();
  const defs: string[] = [];
  const body: string[] = [];
  for (const op of ops) {
    if (op.kind === "glyph") {
      let id = ids.get(op.shape);
      if (!id) {
        id = `g${ids.size}`;
        ids.set(op.shape, id);
        defs.push(`<path id="${id}" d="${op.shape.d}"/>`);
      }
      body.push(
        `<use href="#${id}" transform="matrix(${op.m.map((v, i) => (i < 4 ? String(Math.round(v * 1e5) / 1e5) : n2(v))).join(" ")})"/>`,
      );
    } else if (op.kind === "line")
      body.push(
        `<path d="M${n2(op.x1)} ${n2(op.y1)}L${n2(op.x2)} ${n2(op.y2)}" stroke="#000" fill="none" stroke-width="${n2(op.w)}"/>`,
      );
    else if (op.kind === "fill") body.push(`<path d="${op.d}"/>`);
    else
      body.push(
        `<path d="${op.d}" stroke="#000" fill="none" stroke-width="${n2(op.w)}"/>`,
      );
  }
  const w = n2(sheet.width);
  const h = n2(sheet.height);
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">` +
    `<title>${escapeXml(title)}</title>` +
    `<defs>${defs.join("")}</defs>` +
    `<rect width="${w}" height="${h}" fill="#fff"/>` +
    `<g fill="#000">` +
    body.join("") +
    `</g></svg>`
  );
}

/** Every page as one PDF; each glyph outline is stored once. */
export function sheetPdf(
  sheet: Sheet,
  size: PdfPageSize,
  title: string,
): Uint8Array {
  const pdf = createPdf({ size, title });
  const ids = new Map<Shape, number>();
  sheet.pages.forEach((ops, i) => {
    if (i) pdf.page();
    for (const op of ops) {
      if (op.kind === "glyph") {
        let id = ids.get(op.shape);
        if (id === undefined) {
          id = pdf.defineShape(op.shape.d);
          ids.set(op.shape, id);
        }
        pdf.useShape(id, op.m);
      } else if (op.kind === "line")
        pdf.line(op.x1, op.y1, op.x2, op.y2, { width: op.w });
      else if (op.kind === "fill") pdf.path(op.d, { fill: "#000" });
      else pdf.path(op.d, { stroke: "#000", width: op.w });
    }
  });
  return pdf.bytes();
}
