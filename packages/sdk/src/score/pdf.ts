/**
 * lab.pdf: a printable PDF a tool can hand the musician with lab.export (staff paper, a worksheet, a
 * progress report). The sandbox can't print or download, so a tool draws the pages here and saves the
 * bytes as { type: "pdf" }.
 *
 * A small, dependency-free writer: Letter or A4 pages, lines, shapes, SVG path data, text in the
 * standard Helvetica fonts, and whole SVG drawings (notation as abcjs renders it). Coordinates are
 * points (1/72 inch) from the top-left corner, y down, like SVG and canvas. Content streams are not
 * compressed, and the file has nothing that acts when opened (no scripts, links or forms), so it
 * passes lab.export's PDF check.
 */

export type PdfPageSize = "letter" | "a4";

export interface PdfOptions {
  /** "letter" (8.5 × 11 in, the default) or "a4". */
  size?: PdfPageSize;
  /** Wider than tall. */
  landscape?: boolean;
  /** The document title PDF viewers show. */
  title?: string;
}

export interface PdfLineOptions {
  /** Line width in points (default 1). */
  width?: number;
  /** "#rgb", "#rrggbb" or a name such as "black" or "gray" (default black). */
  color?: string;
}

export interface PdfShapeOptions {
  /** Fill colour. With neither fill nor stroke, the shape is outlined in black. */
  fill?: string;
  /** Outline colour. */
  stroke?: string;
  /** Outline width in points (default 1). */
  width?: number;
}

export interface PdfTextOptions {
  /** Font size in points (default 12). */
  size?: number;
  bold?: boolean;
  /** Where x is: the text's left end (default), centre or right end. */
  align?: "left" | "center" | "right";
  color?: string;
}

export interface PdfSvgOptions {
  x: number;
  y: number;
  /** The drawing is scaled to this width in points; its height follows from the viewBox. */
  width: number;
}

const PAGE_SIZES: Record<PdfPageSize, readonly [number, number]> = {
  letter: [612, 792],
  a4: [595.28, 841.89],
};

// ---------------------------------------------------------------------------------------------------
// Numbers, colours and text encoding

/** A number for the content stream: at most 3 decimals, never an exponent or "-0". */
function num(value: number): string {
  if (!Number.isFinite(value)) return "0";
  const rounded =
    Math.round(Math.max(-1e9, Math.min(1e9, value)) * 1000) / 1000;
  return rounded === 0 ? "0" : String(rounded);
}

function finite(value: unknown, what: string): number {
  if (typeof value !== "number" || !Number.isFinite(value))
    throw new TypeError(`lab.pdf: ${what} must be a number.`);
  return value;
}

type Rgb = readonly [number, number, number];
const BLACK: Rgb = [0, 0, 0];

const NAMED_COLORS: Record<string, Rgb> = {
  black: [0, 0, 0],
  white: [1, 1, 1],
  gray: [0.5, 0.5, 0.5],
  grey: [0.5, 0.5, 0.5],
  lightgray: [0.827, 0.827, 0.827],
  lightgrey: [0.827, 0.827, 0.827],
  darkgray: [0.663, 0.663, 0.663],
  darkgrey: [0.663, 0.663, 0.663],
  silver: [0.753, 0.753, 0.753],
  red: [1, 0, 0],
  green: [0, 0.502, 0],
  blue: [0, 0, 1],
  orange: [1, 0.647, 0],
  yellow: [1, 1, 0],
  purple: [0.502, 0, 0.502],
  navy: [0, 0, 0.502],
  teal: [0, 0.502, 0.502],
  brown: [0.647, 0.165, 0.165],
};

/** An RGB colour, null for "none", or undefined when the value isn't a colour this writer knows. */
function parseColor(value: string): Rgb | null | undefined {
  const text = value.trim().toLowerCase();
  if (text === "none" || text === "transparent") return null;
  if (text in NAMED_COLORS) return NAMED_COLORS[text];
  let match = /^#([0-9a-f])([0-9a-f])([0-9a-f])$/.exec(text);
  if (match)
    return [1, 2, 3].map(
      (i) => parseInt(match![i]! + match![i]!, 16) / 255,
    ) as unknown as Rgb;
  match = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/.exec(text);
  if (match)
    return [1, 2, 3].map(
      (i) => parseInt(match![i]!, 16) / 255,
    ) as unknown as Rgb;
  match =
    /^rgba?\(\s*([\d.]+%?)\s*[,\s]\s*([\d.]+%?)\s*[,\s]\s*([\d.]+%?)\s*(?:[,/]\s*[\d.]+%?\s*)?\)$/.exec(
      text,
    );
  if (match) {
    return [1, 2, 3].map((i) => {
      const part = match![i]!;
      const channel = part.endsWith("%")
        ? parseFloat(part) / 100
        : parseFloat(part) / 255;
      return Math.max(0, Math.min(1, channel));
    }) as unknown as Rgb;
  }
  return undefined;
}

/** A colour a tool passed: missing means the fallback, and an unknown one is a mistake worth saying. */
function optionColor(
  value: string | undefined,
  fallback: Rgb | null,
): Rgb | null {
  if (value === undefined) return fallback;
  if (typeof value !== "string")
    throw new TypeError(
      'lab.pdf: colours are strings such as "#333" or "black".',
    );
  const color = parseColor(value);
  if (color === undefined)
    throw new TypeError(
      `lab.pdf: unknown colour "${value.slice(0, 40)}". Use "#rgb", "#rrggbb" or a name such as "black".`,
    );
  return color;
}

const rgb = (color: Rgb) => color.map(num).join(" ");

/** Unicode characters in WinAnsiEncoding's 0x80–0x9F range, by their code there. */
const WIN_ANSI_HIGH: Record<string, number> = {
  "€": 0x80,
  "‚": 0x82,
  ƒ: 0x83,
  "„": 0x84,
  "…": 0x85,
  "†": 0x86,
  "‡": 0x87,
  ˆ: 0x88,
  "‰": 0x89,
  Š: 0x8a,
  "‹": 0x8b,
  Œ: 0x8c,
  Ž: 0x8e,
  "‘": 0x91,
  "’": 0x92,
  "“": 0x93,
  "”": 0x94,
  "•": 0x95,
  "–": 0x96,
  "—": 0x97,
  "˜": 0x98,
  "™": 0x99,
  š: 0x9a,
  "›": 0x9b,
  œ: 0x9c,
  ž: 0x9e,
  Ÿ: 0x9f,
};

/** Music signs the Helvetica fonts don't have, written the way a chord chart would. */
const MUSIC_SIGNS: Record<string, string> = {
  "♯": "#",
  "♭": "b",
  "♮": "n",
  "𝄪": "x",
  "𝄫": "bb",
};

/** Text as WinAnsiEncoding codes: music signs spelled out, anything else outside WinAnsi as "?". */
function encodeText(text: string): number[] {
  const codes: number[] = [];
  // Joined first: a file name from a Mac has "é" as an e and an accent of its own.
  for (const char of String(text)
    .normalize("NFC")
    .replace(/[\t\r\n]+/g, " ")) {
    const spelled = MUSIC_SIGNS[char];
    if (spelled) {
      for (const letter of spelled) codes.push(letter.charCodeAt(0));
      continue;
    }
    const code = char.codePointAt(0)!;
    if ((code >= 0x20 && code <= 0x7e) || (code >= 0xa0 && code <= 0xff))
      codes.push(code);
    else codes.push(WIN_ANSI_HIGH[char] ?? 0x3f);
  }
  return codes;
}

/**
 * A PDF string literal: printable ASCII as it is, everything else as an octal escape. "(", ")" and "\"
 * are escaped as PDF needs, and "#" and "/" too, so text never looks like a PDF name to a checker.
 */
function pdfString(codes: number[]): string {
  let out = "(";
  for (const code of codes) {
    if (code < 0x20 || code > 0x7e || code === 0x23 || code === 0x2f)
      out += `\\${code.toString(8).padStart(3, "0")}`;
    else if (code === 0x28 || code === 0x29 || code === 0x5c)
      out += `\\${String.fromCharCode(code)}`;
    else out += String.fromCharCode(code);
  }
  return `${out})`;
}

/** Any text as a UTF-16 hex string (for the title, which isn't limited to WinAnsi). */
function pdfUtf16(text: string): string {
  let hex = "FEFF";
  for (let i = 0; i < text.length; i++)
    hex += text.charCodeAt(i).toString(16).padStart(4, "0").toUpperCase();
  return `<${hex}>`;
}

// ---------------------------------------------------------------------------------------------------
// Helvetica metrics (the standard AFM widths, in 1/1000 of the font size)

const ASCII_WIDTHS = {
  // Codes 32–126.
  regular: [
    278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278,
    278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 278, 278, 584, 584,
    584, 556, 1015, 667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667, 556,
    833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 278,
    278, 278, 469, 556, 333, 556, 556, 500, 556, 556, 278, 556, 556, 222, 222,
    500, 222, 833, 556, 556, 556, 556, 333, 500, 278, 556, 500, 722, 500, 500,
    500, 334, 260, 334, 584,
  ],
  bold: [
    278, 333, 474, 556, 556, 889, 722, 238, 333, 333, 389, 584, 278, 333, 278,
    278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 333, 333, 584, 584,
    584, 611, 975, 722, 722, 722, 722, 667, 611, 778, 722, 278, 556, 722, 611,
    833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 333,
    278, 333, 584, 556, 333, 556, 611, 556, 611, 556, 333, 611, 611, 278, 278,
    556, 278, 889, 611, 611, 611, 611, 389, 556, 333, 611, 556, 778, 556, 556,
    500, 389, 280, 389, 584,
  ],
};

/** Codes 128–255 whose width isn't their base letter's: [regular, bold]. */
const HIGH_WIDTHS: Record<number, readonly [number, number]> = {
  0x80: [556, 556],
  0x82: [222, 278],
  0x83: [556, 556],
  0x84: [333, 500],
  0x85: [1000, 1000],
  0x86: [556, 556],
  0x87: [556, 556],
  0x88: [333, 333],
  0x89: [1000, 1000],
  0x8a: [667, 667],
  0x8b: [333, 333],
  0x8c: [1000, 1000],
  0x8e: [611, 611],
  0x91: [222, 278],
  0x92: [222, 278],
  0x93: [333, 500],
  0x94: [333, 500],
  0x95: [350, 350],
  0x96: [556, 556],
  0x97: [1000, 1000],
  0x98: [333, 333],
  0x99: [1000, 1000],
  0x9a: [500, 556],
  0x9b: [333, 333],
  0x9c: [944, 944],
  0x9e: [500, 500],
  0x9f: [667, 667],
  0xa0: [278, 278],
  0xa1: [333, 333],
  0xa2: [556, 556],
  0xa3: [556, 556],
  0xa4: [556, 556],
  0xa5: [556, 556],
  0xa6: [260, 280],
  0xa7: [556, 556],
  0xa8: [333, 333],
  0xa9: [737, 737],
  0xaa: [370, 370],
  0xab: [556, 556],
  0xac: [584, 584],
  0xad: [333, 333],
  0xae: [737, 737],
  0xaf: [333, 333],
  0xb0: [400, 400],
  0xb1: [584, 584],
  0xb2: [333, 333],
  0xb3: [333, 333],
  0xb4: [333, 333],
  0xb5: [556, 611],
  0xb6: [537, 556],
  0xb7: [278, 278],
  0xb8: [333, 333],
  0xb9: [333, 333],
  0xba: [365, 365],
  0xbb: [556, 556],
  0xbc: [834, 834],
  0xbd: [834, 834],
  0xbe: [834, 834],
  0xbf: [611, 611],
  0xc6: [1000, 1000],
  0xd0: [722, 722],
  0xd7: [584, 584],
  0xd8: [778, 778],
  0xde: [667, 667],
  0xdf: [611, 611],
  0xe6: [889, 889],
  0xf0: [556, 611],
  0xf7: [584, 584],
  0xf8: [611, 611],
  0xfe: [556, 611],
};

function charWidth(code: number, bold: boolean): number {
  const table = bold ? ASCII_WIDTHS.bold : ASCII_WIDTHS.regular;
  if (code >= 32 && code <= 126) return table[code - 32]!;
  const high = HIGH_WIDTHS[code];
  if (high) return high[bold ? 1 : 0];
  // Accented letters (À, é, ñ…) are as wide as their base letter.
  const base = String.fromCharCode(code).normalize("NFD").charCodeAt(0);
  if (base >= 32 && base <= 126) return table[base - 32]!;
  return 556;
}

function codesWidth(codes: number[], size: number, bold: boolean): number {
  let total = 0;
  for (const code of codes) total += charWidth(code, bold);
  return (total * size) / 1000;
}

// ---------------------------------------------------------------------------------------------------
// Paths: SVG path data to PDF path operators

class PathScanner {
  at = 0;
  constructor(private readonly text: string) {}
  private skip() {
    while (this.at < this.text.length && /[\s,]/.test(this.text[this.at]!))
      this.at++;
  }
  done() {
    this.skip();
    return this.at >= this.text.length;
  }
  command(): string | null {
    this.skip();
    const char = this.text[this.at];
    if (char && /[A-Za-z]/.test(char)) {
      this.at++;
      return char;
    }
    return null;
  }
  hasNumber() {
    this.skip();
    return /[-+.\d]/.test(this.text[this.at] ?? "");
  }
  number(): number {
    this.skip();
    const pattern = /[-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?/y;
    pattern.lastIndex = this.at;
    const match = pattern.exec(this.text);
    if (!match) throw new Error("bad number");
    this.at = pattern.lastIndex;
    return Number(match[0]);
  }
  /** Arc flags may be written without separators ("a5 5 0 011 1"). */
  flag(): boolean {
    this.skip();
    const char = this.text[this.at];
    if (char !== "0" && char !== "1") throw new Error("bad flag");
    this.at++;
    return char === "1";
  }
}

type Cubic = [number, number, number, number, number, number];

/** An elliptical arc as cubic curves (the SVG spec's endpoint-to-centre conversion). */
function arcToCubics(
  x1: number,
  y1: number,
  rxIn: number,
  ryIn: number,
  angle: number,
  large: boolean,
  sweep: boolean,
  x2: number,
  y2: number,
): Cubic[] {
  if (x1 === x2 && y1 === y2) return [];
  let rx = Math.abs(rxIn);
  let ry = Math.abs(ryIn);
  if (rx === 0 || ry === 0) return [[x1, y1, x2, y2, x2, y2]];
  const phi = (angle * Math.PI) / 180;
  const cos = Math.cos(phi);
  const sin = Math.sin(phi);
  const dx = (x1 - x2) / 2;
  const dy = (y1 - y2) / 2;
  const x1p = cos * dx + sin * dy;
  const y1p = -sin * dx + cos * dy;
  const lambda = (x1p * x1p) / (rx * rx) + (y1p * y1p) / (ry * ry);
  if (lambda > 1) {
    rx *= Math.sqrt(lambda);
    ry *= Math.sqrt(lambda);
  }
  const numerator =
    rx * rx * ry * ry - rx * rx * y1p * y1p - ry * ry * x1p * x1p;
  const denominator = rx * rx * y1p * y1p + ry * ry * x1p * x1p;
  const coef =
    (large !== sweep ? 1 : -1) *
    Math.sqrt(Math.max(0, numerator / denominator));
  const cxp = (coef * rx * y1p) / ry;
  const cyp = (-coef * ry * x1p) / rx;
  const cx = cos * cxp - sin * cyp + (x1 + x2) / 2;
  const cy = sin * cxp + cos * cyp + (y1 + y2) / 2;
  const angleBetween = (ux: number, uy: number, vx: number, vy: number) => {
    const dot = ux * vx + uy * vy;
    const len = Math.hypot(ux, uy) * Math.hypot(vx, vy);
    const value = Math.acos(Math.max(-1, Math.min(1, dot / len)));
    return ux * vy - uy * vx < 0 ? -value : value;
  };
  const ux = (x1p - cxp) / rx;
  const uy = (y1p - cyp) / ry;
  const theta1 = angleBetween(1, 0, ux, uy);
  let delta = angleBetween(ux, uy, (-x1p - cxp) / rx, (-y1p - cyp) / ry);
  if (!sweep && delta > 0) delta -= 2 * Math.PI;
  if (sweep && delta < 0) delta += 2 * Math.PI;
  const segments = Math.max(
    1,
    Math.ceil(Math.abs(delta) / (Math.PI / 2) - 1e-9),
  );
  const step = delta / segments;
  const t = (4 / 3) * Math.tan(step / 4);
  const map = (u: number, v: number): [number, number] => [
    cx + rx * u * cos - ry * v * sin,
    cy + rx * u * sin + ry * v * cos,
  ];
  const curves: Cubic[] = [];
  for (let i = 0; i < segments; i++) {
    const a1 = theta1 + i * step;
    const a2 = a1 + step;
    const c1 = map(
      Math.cos(a1) - t * Math.sin(a1),
      Math.sin(a1) + t * Math.cos(a1),
    );
    const c2 = map(
      Math.cos(a2) + t * Math.sin(a2),
      Math.sin(a2) - t * Math.cos(a2),
    );
    const end =
      i === segments - 1
        ? ([x2, y2] as [number, number])
        : map(Math.cos(a2), Math.sin(a2));
    curves.push([...c1, ...c2, ...end]);
  }
  return curves;
}

/**
 * SVG path data as PDF path operators (m, l, c, h). Lenient mode draws up to the first error, as
 * browsers do; strict mode throws so a tool's typo shows up.
 */
function pathOperators(d: string, strict: boolean): string[] {
  const ops: string[] = [];
  const scan = new PathScanner(String(d));
  let x = 0,
    y = 0,
    startX = 0,
    startY = 0;
  let cubicX = 0,
    cubicY = 0,
    quadX = 0,
    quadY = 0;
  let previous = "";
  const line = (nx: number, ny: number) => {
    ops.push(`${num(nx)} ${num(ny)} l`);
    x = nx;
    y = ny;
  };
  const cubic = (c: Cubic) => {
    ops.push(`${c.map(num).join(" ")} c`);
    [cubicX, cubicY, x, y] = [c[2], c[3], c[4], c[5]];
  };
  try {
    let command = scan.command();
    if (command !== "M" && command !== "m") {
      if (scan.done()) return ops;
      throw new Error("must start with M");
    }
    while (command) {
      const relative = command === command.toLowerCase();
      const upper = command.toUpperCase();
      const repeat = () => scan.hasNumber();
      let first = true;
      do {
        // Coordinates are relative to the point before each segment, so the origin moves as we go.
        const bx = relative ? x : 0;
        const by = relative ? y : 0;
        switch (upper) {
          case "M": {
            const nx = scan.number() + bx;
            const ny = scan.number() + by;
            if (first) {
              ops.push(`${num(nx)} ${num(ny)} m`);
              x = startX = nx;
              y = startY = ny;
            } else line(nx, ny);
            break;
          }
          case "L":
            line(scan.number() + bx, scan.number() + by);
            break;
          case "H":
            line(scan.number() + bx, y);
            break;
          case "V":
            line(x, scan.number() + by);
            break;
          case "C": {
            const c = [
              scan.number() + bx,
              scan.number() + by,
              scan.number() + bx,
              scan.number() + by,
              scan.number() + bx,
              scan.number() + by,
            ] as Cubic;
            cubic(c);
            break;
          }
          case "S": {
            const reflect = previous === "C" || previous === "S";
            const c1x = reflect ? 2 * x - cubicX : x;
            const c1y = reflect ? 2 * y - cubicY : y;
            cubic([
              c1x,
              c1y,
              scan.number() + bx,
              scan.number() + by,
              scan.number() + bx,
              scan.number() + by,
            ]);
            break;
          }
          case "Q":
          case "T": {
            let qx: number, qy: number;
            if (upper === "Q") {
              qx = scan.number() + bx;
              qy = scan.number() + by;
            } else {
              const reflect = previous === "Q" || previous === "T";
              qx = reflect ? 2 * x - quadX : x;
              qy = reflect ? 2 * y - quadY : y;
            }
            const ex = scan.number() + bx;
            const ey = scan.number() + by;
            cubic([
              x + (2 / 3) * (qx - x),
              y + (2 / 3) * (qy - y),
              ex + (2 / 3) * (qx - ex),
              ey + (2 / 3) * (qy - ey),
              ex,
              ey,
            ]);
            quadX = qx;
            quadY = qy;
            break;
          }
          case "A": {
            const rx = scan.number(),
              ry = scan.number(),
              rotation = scan.number();
            const large = scan.flag(),
              sweep = scan.flag();
            const ex = scan.number() + bx,
              ey = scan.number() + by;
            const curves = arcToCubics(
              x,
              y,
              rx,
              ry,
              rotation,
              large,
              sweep,
              ex,
              ey,
            );
            for (const c of curves) cubic(c);
            x = ex;
            y = ey;
            break;
          }
          case "Z":
            ops.push("h");
            x = startX;
            y = startY;
            break;
          default:
            throw new Error(`unknown command ${command}`);
        }
        previous = upper;
        first = false;
      } while (upper !== "Z" && repeat());
      if (upper === "Z" && scan.hasNumber()) throw new Error("numbers after Z");
      command = scan.command();
      if (!command && !scan.done()) throw new Error("unexpected text");
    }
  } catch (error) {
    if (strict)
      throw new TypeError(
        `lab.pdf: the path data isn't valid SVG path data (${(error as Error).message}).`,
      );
  }
  return ops;
}

/** An ellipse as four cubic curves. */
function ellipseOperators(
  cx: number,
  cy: number,
  rx: number,
  ry: number,
): string[] {
  const k = 0.5522847498;
  const p = (values: number[]) => values.map(num).join(" ");
  return [
    `${p([cx + rx, cy])} m`,
    `${p([cx + rx, cy + k * ry, cx + k * rx, cy + ry, cx, cy + ry])} c`,
    `${p([cx - k * rx, cy + ry, cx - rx, cy + k * ry, cx - rx, cy])} c`,
    `${p([cx - rx, cy - k * ry, cx - k * rx, cy - ry, cx, cy - ry])} c`,
    `${p([cx + k * rx, cy - ry, cx + rx, cy - k * ry, cx + rx, cy])} c`,
    "h",
  ];
}

/** A path filled and/or stroked, in its own graphics state. */
function paintOperators(
  path: string[],
  fill: Rgb | null,
  stroke: Rgb | null,
  width: number,
  evenOdd = false,
): string[] {
  if (path.length === 0 || (!fill && !stroke)) return [];
  const op =
    fill && stroke
      ? evenOdd
        ? "B*"
        : "B"
      : fill
        ? evenOdd
          ? "f*"
          : "f"
        : "S";
  return [
    "q",
    ...(fill ? [`${rgb(fill)} rg`] : []),
    ...(stroke ? [`${rgb(stroke)} RG`, `${num(width)} w`] : []),
    ...path,
    op,
    "Q",
  ];
}

function textOperators(
  codes: number[],
  x: number,
  y: number,
  size: number,
  bold: boolean,
  align: "left" | "center" | "right",
  color: Rgb,
): string[] {
  if (codes.length === 0) return [];
  const width = codesWidth(codes, size, bold);
  const left =
    align === "center" ? x - width / 2 : align === "right" ? x - width : x;
  // The page is flipped (y down), so the text matrix flips the letters back upright.
  return [
    "q",
    `${rgb(color)} rg`,
    "BT",
    `/${bold ? "F2" : "F1"} ${num(size)} Tf`,
    `1 0 0 -1 ${num(left)} ${num(y)} Tm`,
    `${pdfString(codes)} Tj`,
    "ET",
    "Q",
  ];
}

// ---------------------------------------------------------------------------------------------------
// SVG drawings

interface SvgNode {
  name: string;
  attrs: Record<string, string>;
  children: (SvgNode | string)[];
}

const XML_ENTITIES: Record<string, string> = {
  lt: "<",
  gt: ">",
  amp: "&",
  quot: '"',
  apos: "'",
  nbsp: " ",
};
function decodeEntities(text: string): string {
  return text.replace(
    /&(#x[0-9a-f]+|#\d+|[a-z]+);/gi,
    (whole, entity: string) => {
      if (entity[0] === "#") {
        const code =
          entity[1] === "x" || entity[1] === "X"
            ? parseInt(entity.slice(2), 16)
            : parseInt(entity.slice(1), 10);
        return Number.isFinite(code) && code <= 0x10ffff
          ? String.fromCodePoint(code)
          : "";
      }
      return XML_ENTITIES[entity.toLowerCase()] ?? whole;
    },
  );
}

/** A small XML reader, enough for SVG markup (no DOM needed, so it works anywhere). */
function parseSvgMarkup(markup: string): SvgNode | null {
  const root: SvgNode = { name: "#root", attrs: {}, children: [] };
  const stack: SvgNode[] = [root];
  const token =
    /<!--[\s\S]*?-->|<!\[CDATA\[([\s\S]*?)\]\]>|<![^>]*>|<\?[\s\S]*?\?>|<\/\s*([^\s>]+)\s*>|<([^\s/>!?]+)((?:\s+[^\s=/>]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+))?)*)\s*(\/?)>|([^<]+)/g;
  const attribute = /([^\s=/>]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g;
  for (const match of markup.matchAll(token)) {
    const top = stack[stack.length - 1]!;
    if (match[1] !== undefined) top.children.push(match[1]);
    else if (match[2] !== undefined) {
      const name = match[2].replace(/^.*:/, "");
      const index = stack.map((node) => node.name).lastIndexOf(name);
      if (index > 0) stack.length = index;
    } else if (match[3] !== undefined) {
      const attrs: Record<string, string> = {};
      for (const a of (match[4] ?? "").matchAll(attribute))
        attrs[a[1]!] = decodeEntities(a[2] ?? a[3] ?? a[4] ?? "");
      const node: SvgNode = {
        name: match[3].replace(/^.*:/, ""),
        attrs,
        children: [],
      };
      top.children.push(node);
      if (!match[5]) stack.push(node);
    } else if (match[6] !== undefined)
      top.children.push(decodeEntities(match[6]));
  }
  const find = (node: SvgNode): SvgNode | null => {
    for (const child of node.children) {
      if (typeof child === "string") continue;
      if (child.name === "svg") return child;
      const inner = find(child);
      if (inner) return inner;
    }
    return null;
  };
  return find(root);
}

/** An element from the page (abcjs's rendered <svg>) as the same tree. */
function svgNodeFromElement(element: Element): SvgNode {
  const attrs: Record<string, string> = {};
  for (const attr of Array.from(element.attributes))
    attrs[attr.name] = attr.value;
  const children: (SvgNode | string)[] = [];
  for (const child of Array.from(element.childNodes)) {
    if (child.nodeType === 1)
      children.push(svgNodeFromElement(child as Element));
    else if (child.nodeType === 3 || child.nodeType === 4)
      children.push(child.nodeValue ?? "");
  }
  return {
    name: (element.localName || element.nodeName).replace(/^.*:/, ""),
    attrs,
    children,
  };
}

type Matrix = [number, number, number, number, number, number];

function multiply(m: Matrix, n: Matrix): Matrix {
  return [
    m[0] * n[0] + m[2] * n[1],
    m[1] * n[0] + m[3] * n[1],
    m[0] * n[2] + m[2] * n[3],
    m[1] * n[2] + m[3] * n[3],
    m[0] * n[4] + m[2] * n[5] + m[4],
    m[1] * n[4] + m[3] * n[5] + m[5],
  ];
}

/** An SVG transform attribute ("translate(10 20) scale(2)") as one matrix. */
function parseTransform(text: string): Matrix | null {
  let matrix: Matrix = [1, 0, 0, 1, 0, 0];
  let any = false;
  for (const match of text.matchAll(
    /(matrix|translate|scale|rotate|skewX|skewY)\s*\(([^)]*)\)/g,
  )) {
    const v = (
      match[2]!.match(/[-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?/g) ?? []
    ).map(Number);
    let next: Matrix;
    switch (match[1]) {
      case "matrix":
        if (v.length < 6) continue;
        next = v.slice(0, 6) as Matrix;
        break;
      case "translate":
        next = [1, 0, 0, 1, v[0] ?? 0, v[1] ?? 0];
        break;
      case "scale":
        next = [v[0] ?? 1, 0, 0, v[1] ?? v[0] ?? 1, 0, 0];
        break;
      case "rotate": {
        const a = ((v[0] ?? 0) * Math.PI) / 180;
        const [cx, cy] = [v[1] ?? 0, v[2] ?? 0];
        next = multiply(
          multiply(
            [1, 0, 0, 1, cx, cy],
            [Math.cos(a), Math.sin(a), -Math.sin(a), Math.cos(a), 0, 0],
          ),
          [1, 0, 0, 1, -cx, -cy],
        );
        break;
      }
      case "skewX":
        next = [1, 0, Math.tan(((v[0] ?? 0) * Math.PI) / 180), 1, 0, 0];
        break;
      default:
        next = [1, Math.tan(((v[0] ?? 0) * Math.PI) / 180), 0, 1, 0, 0];
    }
    matrix = multiply(matrix, next);
    any = true;
  }
  return any ? matrix : null;
}

/** Properties that children inherit, as SVG text. */
interface SvgInherited {
  fill: string;
  stroke: string;
  "stroke-width": string;
  color: string;
  "font-size": string;
  "font-weight": string;
  "text-anchor": string;
  "fill-rule": string;
  "dominant-baseline": string;
  visibility: string;
  "fill-opacity": string;
  "stroke-opacity": string;
}
const INHERITED_KEYS = [
  "fill",
  "stroke",
  "stroke-width",
  "color",
  "font-size",
  "font-weight",
  "text-anchor",
  "fill-rule",
  "dominant-baseline",
  "visibility",
  "fill-opacity",
  "stroke-opacity",
] as const;

/** An element's attributes with its style="" declarations on top. */
function declaredProperties(node: SvgNode): Record<string, string> {
  const props: Record<string, string> = { ...node.attrs };
  for (const declaration of (node.attrs.style ?? "").split(";")) {
    const colon = declaration.indexOf(":");
    if (colon < 0) continue;
    props[declaration.slice(0, colon).trim().toLowerCase()] = declaration
      .slice(colon + 1)
      .replace(/!important/i, "")
      .trim();
  }
  return props;
}

const length = (
  value: string | undefined,
  fallback = 0,
  fontSize = 16,
): number => {
  if (value === undefined) return fallback;
  const parsed = parseFloat(value);
  if (!Number.isFinite(parsed)) return fallback;
  if (/em\s*$/.test(value)) return parsed * fontSize;
  if (/pt\s*$/.test(value)) return (parsed * 4) / 3;
  return parsed;
};
const numberList = (value: string | undefined) =>
  (value?.match(/[-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?/g) ?? []).map(
    Number,
  );

class SvgPainter {
  constructor(private readonly out: string[]) {}

  private color(value: string, style: SvgInherited): Rgb | null {
    if (value.trim().toLowerCase() === "currentcolor")
      return parseColor(style.color) ?? BLACK;
    if (/^url\(/i.test(value.trim())) return BLACK;
    const parsed = parseColor(value);
    return parsed === undefined ? BLACK : parsed;
  }

  node(node: SvgNode, parent: SvgInherited) {
    const props = declaredProperties(node);
    if (props.display === "none") return;
    if (
      [
        "defs",
        "style",
        "title",
        "desc",
        "metadata",
        "script",
        "clipPath",
        "mask",
        "symbol",
        "marker",
        "pattern",
        "linearGradient",
        "radialGradient",
        "filter",
        "foreignObject",
      ].includes(node.name)
    )
      return;
    const style = { ...parent };
    for (const key of INHERITED_KEYS) {
      const value = props[key];
      if (value !== undefined && value !== "inherit")
        style[key] =
          key === "font-size"
            ? String(length(value, 16, length(parent["font-size"], 16)))
            : value;
    }
    if (props.opacity !== undefined && parseFloat(props.opacity) === 0) return;
    const transform = props.transform ? parseTransform(props.transform) : null;
    const nested =
      node.name === "svg" && (props.x !== undefined || props.y !== undefined)
        ? ([1, 0, 0, 1, length(props.x), length(props.y)] as Matrix)
        : null;
    const matrix =
      transform && nested ? multiply(nested, transform) : (transform ?? nested);
    if (matrix) this.out.push("q", `${matrix.map(num).join(" ")} cm`);
    this.shape(node, props, style);
    if (matrix) this.out.push("Q");
  }

  private shape(
    node: SvgNode,
    props: Record<string, string>,
    style: SvgInherited,
  ) {
    const hidden =
      style.visibility === "hidden" || style.visibility === "collapse";
    const children = () => {
      for (const child of node.children)
        if (typeof child !== "string") this.node(child, style);
    };
    let path: string[] | null = null;
    let fillable = true;
    switch (node.name) {
      case "svg":
      case "g":
      case "a":
      case "switch":
        children();
        return;
      case "path":
        path = pathOperators(props.d ?? "", false);
        break;
      case "line":
        fillable = false;
        path = [
          `${num(length(props.x1))} ${num(length(props.y1))} m`,
          `${num(length(props.x2))} ${num(length(props.y2))} l`,
        ];
        break;
      case "rect": {
        const [x, y, w, h] = [
          length(props.x),
          length(props.y),
          length(props.width),
          length(props.height),
        ];
        if (w <= 0 || h <= 0) return;
        let rx =
          props.rx !== undefined
            ? length(props.rx)
            : props.ry !== undefined
              ? length(props.ry)
              : 0;
        let ry = props.ry !== undefined ? length(props.ry) : rx;
        rx = Math.min(rx, w / 2);
        ry = Math.min(ry, h / 2);
        path =
          rx > 0 && ry > 0
            ? pathOperators(
                `M${x + rx} ${y}H${x + w - rx}A${rx} ${ry} 0 0 1 ${x + w} ${y + ry}V${y + h - ry}A${rx} ${ry} 0 0 1 ${x + w - rx} ${y + h}H${x + rx}A${rx} ${ry} 0 0 1 ${x} ${y + h - ry}V${y + ry}A${rx} ${ry} 0 0 1 ${x + rx} ${y}Z`,
                false,
              )
            : [`${num(x)} ${num(y)} ${num(w)} ${num(h)} re`];
        break;
      }
      case "circle": {
        const r = length(props.r);
        if (r <= 0) return;
        path = ellipseOperators(length(props.cx), length(props.cy), r, r);
        break;
      }
      case "ellipse": {
        const [rx, ry] = [length(props.rx), length(props.ry)];
        if (rx <= 0 || ry <= 0) return;
        path = ellipseOperators(length(props.cx), length(props.cy), rx, ry);
        break;
      }
      case "polygon":
      case "polyline": {
        const v = numberList(props.points);
        if (v.length < 4) return;
        path = [`${num(v[0]!)} ${num(v[1]!)} m`];
        for (let i = 2; i + 1 < v.length; i += 2)
          path.push(`${num(v[i]!)} ${num(v[i + 1]!)} l`);
        if (node.name === "polygon") path.push("h");
        break;
      }
      case "text":
        if (!hidden) this.text(node, props, style);
        return;
      default:
        return;
    }
    if (hidden || !path) return;
    const fill =
      fillable && parseFloat(style["fill-opacity"]) !== 0
        ? this.color(style.fill, style)
        : null;
    const stroke =
      parseFloat(style["stroke-opacity"]) !== 0
        ? this.color(style.stroke, style)
        : null;
    const width = length(style["stroke-width"], 1);
    this.out.push(
      ...paintOperators(
        path,
        fill,
        width > 0 ? stroke : null,
        width,
        style["fill-rule"] === "evenodd",
      ),
    );
  }

  /** <text> and its <tspan>s, one run of text at a time. */
  private text(
    node: SvgNode,
    props: Record<string, string>,
    style: SvgInherited,
  ) {
    const position = {
      x: numberList(props.x)[0] ?? 0,
      y: numberList(props.y)[0] ?? 0,
    };
    const runs: { text: string; x: number; y: number; style: SvgInherited }[] =
      [];
    const walk = (
      element: SvgNode,
      elementProps: Record<string, string>,
      elementStyle: SvgInherited,
      top: boolean,
    ) => {
      const size = length(elementStyle["font-size"], 16);
      if (!top) {
        const x = numberList(elementProps.x)[0];
        const y = numberList(elementProps.y)[0];
        if (x !== undefined) position.x = x;
        if (y !== undefined) position.y = y;
      }
      position.x += length(elementProps.dx?.split(/[\s,]+/)[0], 0, size);
      position.y += length(elementProps.dy?.split(/[\s,]+/)[0], 0, size);
      for (const child of element.children) {
        if (typeof child === "string") {
          const text = child.replace(/\s+/g, " ");
          if (!text.trim()) continue;
          runs.push({
            text,
            x: position.x,
            y: position.y,
            style: elementStyle,
          });
          position.x += codesWidth(
            encodeText(text),
            size,
            /bold|[6-9]00/.test(elementStyle["font-weight"]),
          );
        } else if (child.name === "tspan" || child.name === "a") {
          const childProps = declaredProperties(child);
          if (childProps.display === "none") continue;
          const childStyle = { ...elementStyle };
          for (const key of INHERITED_KEYS) {
            const value = childProps[key];
            if (value !== undefined && value !== "inherit")
              childStyle[key] =
                key === "font-size" ? String(length(value, size, size)) : value;
          }
          walk(child, childProps, childStyle, false);
        }
      }
    };
    walk(node, props, style, true);
    if (runs.length === 0) return;
    runs[0]!.text = runs[0]!.text.trimStart();
    runs[runs.length - 1]!.text = runs[runs.length - 1]!.text.trimEnd();
    for (const run of runs) {
      if (
        run.style.visibility === "hidden" ||
        parseFloat(run.style["fill-opacity"]) === 0
      )
        continue;
      const color = this.color(run.style.fill, run.style);
      if (!color) continue;
      const size = length(run.style["font-size"], 16);
      const anchor = run.style["text-anchor"];
      const baseline = run.style["dominant-baseline"];
      const shift = /middle|central/.test(baseline)
        ? 0.35 * size
        : /hanging|text-before-edge/.test(baseline)
          ? 0.8 * size
          : 0;
      const align =
        anchor === "middle" ? "center" : anchor === "end" ? "right" : "left";
      this.out.push(
        ...textOperators(
          encodeText(run.text),
          run.x,
          run.y + shift,
          size,
          /bold|[6-9]00/.test(run.style["font-weight"]),
          align,
          color,
        ),
      );
    }
  }
}

const DEFAULT_SVG_STYLE: SvgInherited = {
  fill: "black",
  stroke: "none",
  "stroke-width": "1",
  color: "black",
  "font-size": "16",
  "font-weight": "normal",
  "text-anchor": "start",
  "fill-rule": "nonzero",
  "dominant-baseline": "auto",
  visibility: "visible",
  "fill-opacity": "1",
  "stroke-opacity": "1",
};

// ---------------------------------------------------------------------------------------------------
// The document

export interface PdfDocument {
  /** Page width in points (612 for Letter portrait, 595.28 for A4). */
  readonly width: number;
  /** Page height in points (792 for Letter portrait, 841.89 for A4). */
  readonly height: number;
  /** How many pages there are so far. */
  readonly pageCount: number;
  /** Start a new page; drawing goes there from now on. The first page already exists. */
  page(): PdfDocument;
  line(
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    options?: PdfLineOptions,
  ): PdfDocument;
  rect(
    x: number,
    y: number,
    width: number,
    height: number,
    options?: PdfShapeOptions,
  ): PdfDocument;
  circle(
    x: number,
    y: number,
    r: number,
    options?: PdfShapeOptions,
  ): PdfDocument;
  /** SVG path data ("M10 10 h50 v20 Z"), in points from the page's top-left. */
  path(d: string, options?: PdfShapeOptions): PdfDocument;
  /** Text with its baseline at y. Helvetica (or Helvetica-Bold); ♯ ♭ ♮ print as # b n. */
  text(
    x: number,
    y: number,
    text: string,
    options?: PdfTextOptions,
  ): PdfDocument;
  /** How wide text would be, in points. */
  textWidth(text: string, options?: { size?: number; bold?: boolean }): number;
  /** Draw an SVG (an element or markup) with its top-left at x, y, scaled to width. Returns its size on the page. */
  svg(
    source: SVGElement | string,
    options: PdfSvgOptions,
  ): { width: number; height: number };
  /**
   * Define a shape once (SVG path data in its own units, filled with the non-zero rule) to draw many
   * times with useShape: a music glyph or a letter. The file holds its outline once. Returns its id.
   */
  defineShape(d: string): number;
  /** Draw a defined shape through the matrix [a, b, c, d, e, f] (shape units to page points), filled. */
  useShape(
    id: number,
    matrix: readonly [number, number, number, number, number, number],
    options?: { fill?: string },
  ): PdfDocument;
  /** The finished file, for lab.export({ name, type: "pdf", data }). */
  bytes(): Uint8Array;
}

/** A new PDF document with one empty page. */
export function createPdf(options: PdfOptions = {}): PdfDocument {
  const size = options.size ?? "letter";
  if (!(size in PAGE_SIZES))
    throw new TypeError('lab.pdf: size is "letter" or "a4".');
  const [shortSide, longSide] = PAGE_SIZES[size];
  const width = options.landscape ? longSide : shortSide;
  const height = options.landscape ? shortSide : longSide;
  const title =
    options.title === undefined
      ? undefined
      : String(options.title).slice(0, 500);
  // Each page's operators; every page starts by flipping the y axis so (0, 0) is the top-left corner.
  const pages: string[][] = [];
  const flip = `1 0 0 -1 0 ${num(height)} cm`;
  const addPage = () => pages.push([flip]);
  addPage();
  const current = () => pages[pages.length - 1]!;
  // Defined shapes: each a form XObject's operators.
  const shapes: string[] = [];

  const shape = (path: string[], opts: PdfShapeOptions | undefined) => {
    const fill = optionColor(opts?.fill, null);
    const stroke = optionColor(
      opts?.stroke,
      opts?.fill === undefined ? BLACK : null,
    );
    const lineWidth =
      opts?.width === undefined ? 1 : finite(opts.width, "width");
    current().push(
      ...paintOperators(path, fill, lineWidth > 0 ? stroke : null, lineWidth),
    );
  };

  const doc: PdfDocument = {
    width,
    height,
    get pageCount() {
      return pages.length;
    },
    page() {
      addPage();
      return doc;
    },
    line(x1, y1, x2, y2, opts = {}) {
      const color = optionColor(opts.color, BLACK);
      const lineWidth =
        opts.width === undefined ? 1 : finite(opts.width, "width");
      const path = [
        `${num(finite(x1, "x1"))} ${num(finite(y1, "y1"))} m`,
        `${num(finite(x2, "x2"))} ${num(finite(y2, "y2"))} l`,
      ];
      current().push(
        ...paintOperators(path, null, lineWidth > 0 ? color : null, lineWidth),
      );
      return doc;
    },
    rect(x, y, w, h, opts) {
      shape(
        [
          `${num(finite(x, "x"))} ${num(finite(y, "y"))} ${num(finite(w, "width"))} ${num(finite(h, "height"))} re`,
        ],
        opts,
      );
      return doc;
    },
    circle(x, y, r, opts) {
      const radius = finite(r, "r");
      if (radius > 0)
        shape(
          ellipseOperators(finite(x, "x"), finite(y, "y"), radius, radius),
          opts,
        );
      return doc;
    },
    path(d, opts) {
      if (typeof d !== "string")
        throw new TypeError(
          'lab.pdf: path data must be a string such as "M10 10 L50 10".',
        );
      shape(pathOperators(d, true), opts);
      return doc;
    },
    text(x, y, text, opts = {}) {
      const fontSize = opts.size === undefined ? 12 : finite(opts.size, "size");
      const align = opts.align ?? "left";
      if (!["left", "center", "right"].includes(align))
        throw new TypeError('lab.pdf: align is "left", "center" or "right".');
      const color = optionColor(opts.color, BLACK);
      if (color && fontSize > 0)
        current().push(
          ...textOperators(
            encodeText(String(text ?? "")),
            finite(x, "x"),
            finite(y, "y"),
            fontSize,
            !!opts.bold,
            align,
            color,
          ),
        );
      return doc;
    },
    textWidth(text, opts = {}) {
      return codesWidth(
        encodeText(String(text ?? "")),
        opts.size ?? 12,
        !!opts.bold,
      );
    },
    svg(source, opts) {
      const root =
        typeof source === "string"
          ? parseSvgMarkup(source)
          : source && typeof (source as Element).getAttribute === "function"
            ? svgNodeFromElement(source as Element)
            : null;
      if (!root || root.name !== "svg")
        throw new TypeError(
          "lab.pdf: svg() needs an <svg> element or SVG markup.",
        );
      const x = finite(opts?.x, "x");
      const y = finite(opts?.y, "y");
      const targetWidth = finite(opts?.width, "width");
      const box = numberList(root.attrs.viewBox ?? root.attrs.viewbox);
      const [vx, vy, vw, vh] =
        box.length === 4 && box[2]! > 0 && box[3]! > 0
          ? (box as [number, number, number, number])
          : [0, 0, length(root.attrs.width), length(root.attrs.height)];
      if (!(vw > 0))
        throw new TypeError("lab.pdf: the SVG needs a viewBox or a width.");
      const scale = targetWidth / vw;
      const drawnHeight = (vh > 0 ? vh : 0) * scale;
      const ops: string[] = [];
      const painter = new SvgPainter(ops);
      // The root's own x/y and transform don't apply; its viewBox maps onto the box we were given.
      const { transform: _transform, x: _x, y: _y, ...rootAttrs } = root.attrs;
      const rootNode: SvgNode = {
        name: "g",
        attrs: rootAttrs,
        children: root.children,
      };
      painter.node(rootNode, DEFAULT_SVG_STYLE);
      if (ops.length)
        current().push(
          "q",
          `${num(scale)} 0 0 ${num(scale)} ${num(x - vx * scale)} ${num(y - vy * scale)} cm`,
          ...ops,
          "Q",
        );
      return { width: targetWidth, height: drawnHeight };
    },
    defineShape(d) {
      if (typeof d !== "string")
        throw new TypeError(
          'lab.pdf: shape data must be a string such as "M10 10 L50 10".',
        );
      shapes.push(`${pathOperators(d, true).join("\n")}\nf`);
      return shapes.length - 1;
    },
    useShape(id, matrix, opts = {}) {
      if (!Number.isInteger(id) || id < 0 || id >= shapes.length)
        throw new RangeError("lab.pdf: no shape has that id.");
      const m = matrix.map((v, i) => num(finite(v, `matrix[${i}]`)));
      const color = optionColor(opts.fill, BLACK);
      if (color)
        current().push(
          "q",
          `${rgb(color)} rg`,
          `${m.join(" ")} cm`,
          `/S${id} Do`,
          "Q",
        );
      return doc;
    },
    bytes() {
      return writePdf(pages, width, height, title, shapes);
    },
  };
  return doc;
}

/** The file: header, objects, cross-reference table and trailer. */
function writePdf(
  pages: string[][],
  width: number,
  height: number,
  title: string | undefined,
  shapes: string[] = [],
): Uint8Array {
  // Latin-1 text throughout, so each character is one byte and string lengths are byte offsets.
  let out = "%PDF-1.4\n%âãÏÓ\n";
  const offsets: number[] = [];
  const object = (id: number, body: string) => {
    offsets[id] = out.length;
    out += `${id} 0 obj\n${body}\nendobj\n`;
  };
  const firstPage = 7;
  const kids = pages.map((_, i) => `${firstPage + 2 * i} 0 R`).join(" ");
  object(1, "<< /Type /Catalog /Pages 2 0 R >>");
  object(2, `<< /Type /Pages /Kids [${kids}] /Count ${pages.length} >>`);
  object(
    3,
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>",
  );
  object(
    4,
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>",
  );
  const firstShape = firstPage + 2 * pages.length;
  const xObjects = shapes.length
    ? ` /XObject << ${shapes.map((_, i) => `/S${i} ${firstShape + i} 0 R`).join(" ")} >>`
    : "";
  object(
    5,
    `<< /Font << /F1 3 0 R /F2 4 0 R >>${xObjects} /ProcSet [/PDF /Text] >>`,
  );
  object(
    6,
    `<< /Producer (Practice Lab)${title ? ` /Title ${pdfUtf16(title)}` : ""} >>`,
  );
  pages.forEach((ops, i) => {
    const id = firstPage + 2 * i;
    const content = `${ops.join("\n")}\n`;
    object(
      id,
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${num(width)} ${num(height)}] /Resources 5 0 R /Contents ${id + 1} 0 R >>`,
    );
    object(
      id + 1,
      `<< /Length ${content.length} >>\nstream\n${content}endstream`,
    );
  });
  shapes.forEach((ops, i) => {
    const content = `${ops}\n`;
    object(
      firstShape + i,
      `<< /Type /XObject /Subtype /Form /BBox [-100000 -100000 100000 100000] /Length ${content.length} >>\nstream\n${content}endstream`,
    );
  });
  const size = firstShape + shapes.length;
  const xref = out.length;
  out += `xref\n0 ${size}\n0000000000 65535 f \n`;
  for (let id = 1; id < size; id++)
    out += `${String(offsets[id]).padStart(10, "0")} 00000 n \n`;
  out += `trailer\n<< /Size ${size} /Root 1 0 R /Info 6 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  const bytes = new Uint8Array(out.length);
  for (let i = 0; i < out.length; i++) bytes[i] = out.charCodeAt(i);
  return bytes;
}
