import { describe, expect, it } from "vitest";
import { prepareExport } from "@practice-lab/protocol";
import { createPdf } from "./pdf";

const latin1 = (bytes: Uint8Array) => String.fromCharCode(...bytes);
/** The first page's content stream, one operator line per entry. */
const content = (bytes: Uint8Array, page = 0) => {
  const streams = [
    ...latin1(bytes).matchAll(/stream\n([\s\S]*?)endstream/g),
  ].map((match) => match[1]!);
  return streams[page]!.trimEnd().split("\n");
};

describe("createPdf: file structure", () => {
  it("writes a header, objects, a cross-reference table that matches them, and a trailer", () => {
    const doc = createPdf({ title: "Staff paper ♯" });
    doc.line(36, 100, 576, 100);
    doc.page();
    doc.text(36, 72, "Page two");
    doc.page();
    expect(doc.pageCount).toBe(3);
    const bytes = doc.bytes();
    const text = latin1(bytes);

    expect(text.startsWith("%PDF-1.4\n%")).toBe(true);
    expect([...bytes.slice(10, 14)].every((byte) => byte >= 128)).toBe(true);
    expect(text.endsWith("%%EOF\n")).toBe(true);

    const startxref = Number(/startxref\n(\d+)\n%%EOF\n$/.exec(text)![1]);
    expect(text.slice(startxref, startxref + 5)).toBe("xref\n");
    const [, first, count] = /^xref\n(\d+) (\d+)\n/.exec(
      text.slice(startxref),
    )!;
    expect(Number(first)).toBe(0);
    const entries = text
      .slice(startxref)
      .split("\n")
      .slice(2, 2 + Number(count));
    expect(entries[0]).toBe("0000000000 65535 f ");
    entries.slice(1).forEach((entry, index) => {
      expect(entry).toMatch(/^\d{10} 00000 n $/);
      const offset = Number(entry.slice(0, 10));
      expect(text.slice(offset, offset + `${index + 1} 0 obj`.length)).toBe(
        `${index + 1} 0 obj`,
      );
    });
    expect(text).toContain(`/Size ${count}`);

    expect(text.match(/\/Type \/Page\b(?!s)/g)).toHaveLength(3);
    expect(text).toMatch(/\/Count 3\b/);
    expect(text).toContain("/MediaBox [0 0 612 792]");
    for (const match of text.matchAll(/<< \/Length (\d+) >>\nstream\n/g)) {
      const start = match.index! + match[0].length;
      expect(
        text.slice(start + Number(match[1]), start + Number(match[1]) + 9),
      ).toBe("endstream");
    }
    // The title is UTF-16 (hex), so it keeps any character.
    expect(text).toContain(
      "/Title <FEFF005300740061006600660020007000610070006500720020266F>",
    );
  });

  it("sizes pages for Letter, A4 and landscape", () => {
    expect([createPdf().width, createPdf().height]).toEqual([612, 792]);
    const a4 = createPdf({ size: "a4", landscape: true });
    expect([a4.width, a4.height]).toEqual([841.89, 595.28]);
    expect(latin1(a4.bytes())).toContain("/MediaBox [0 0 841.89 595.28]");
    expect(content(a4.bytes())[0]).toBe("1 0 0 -1 0 595.28 cm");
    expect(() => createPdf({ size: "legal" as "a4" })).toThrow(/letter/);
  });
});

describe("createPdf: drawing", () => {
  it("draws lines, rectangles and circles with their options", () => {
    const doc = createPdf();
    doc.line(10, 20, 30, 40, { width: 0.5, color: "#336699" });
    doc.rect(1, 2, 3, 4, { fill: "#f80" });
    doc.rect(1, 2, 3, 4);
    doc.circle(50, 50, 10, { fill: "white", stroke: "gray", width: 2 });
    const ops = content(doc.bytes()).slice(1);
    expect(ops.slice(0, 6)).toEqual([
      "q",
      "0.2 0.4 0.6 RG",
      "0.5 w",
      "10 20 m",
      "30 40 l",
      "S",
    ]);
    expect(ops.slice(7, 12)).toEqual([
      "q",
      "1 0.533 0 rg",
      "1 2 3 4 re",
      "f",
      "Q",
    ]);
    expect(ops.slice(12, 18)).toEqual([
      "q",
      "0 0 0 RG",
      "1 w",
      "1 2 3 4 re",
      "S",
      "Q",
    ]);
    expect(ops.slice(18, 22)).toEqual([
      "q",
      "1 1 1 rg",
      "0.5 0.5 0.5 RG",
      "2 w",
    ]);
    expect(ops[22]).toBe("60 50 m");
    expect(ops.filter((op) => op.endsWith(" c")).length).toBe(4);
    expect(ops.at(-2)).toBe("B");
  });

  it("refuses unknown colours and bad numbers in plain words", () => {
    const doc = createPdf();
    expect(() => doc.line(0, 0, 1, 1, { color: "chartreuse-ish" })).toThrow(
      /unknown colour "chartreuse-ish"/,
    );
    expect(() => doc.rect(0, Number.NaN, 1, 1)).toThrow(/y must be a number/);
    expect(() => doc.path("M0 0 L 5")).toThrow(/isn't valid SVG path data/);
    expect(() => doc.text(0, 0, "x", { align: "middle" as "center" })).toThrow(
      /align/,
    );
  });

  it("turns SVG path data into PDF operators, absolute and relative", () => {
    const doc = createPdf();
    doc.path(
      "M10 10 L20 10 H30 V20 C30 25 35 30 40 30 S50 35 50 40 Q55 45 60 40 T70 40 Z m5 5 l1 1 1 1z",
      { fill: "black" },
    );
    const ops = content(doc.bytes()).slice(3, -2);
    expect(ops).toEqual([
      "10 10 m",
      "20 10 l",
      "30 10 l",
      "30 20 l",
      "30 25 35 30 40 30 c",
      "45 30 50 35 50 40 c",
      "53.333 43.333 56.667 43.333 60 40 c",
      "63.333 36.667 66.667 36.667 70 40 c",
      "h",
      "15 15 m",
      "16 16 l",
      "17 17 l",
      "h",
    ]);
  });

  it("approximates arcs with cubic curves", () => {
    const doc = createPdf();
    doc.path("M0 0 A10 10 0 0 1 20 0 a5 5 0 1 0 10 0", { stroke: "black" });
    const curves = content(doc.bytes()).filter((op) => op.endsWith(" c"));
    expect(curves).toHaveLength(4);
    expect(curves[0]!.split(" ").slice(-3)).toEqual(["10", "-10", "c"]);
    expect(curves[1]!.split(" ").slice(-3)).toEqual(["20", "0", "c"]);
    expect(curves[3]!.split(" ").slice(-3)).toEqual(["30", "0", "c"]);
  });
});

describe("createPdf: text", () => {
  it("escapes PDF string characters and spells music signs", () => {
    const doc = createPdf();
    doc.text(10, 20, "(a)\\b C♯/D♭ G♮ é 中");
    const ops = content(doc.bytes());
    expect(ops).toContain("/F1 12 Tf");
    expect(ops).toContain("1 0 0 -1 10 20 Tm");
    expect(ops).toContain("(\\(a\\)\\\\b C\\043\\057Db Gn \\351 ?) Tj");
    const text = latin1(doc.bytes());
    expect(text).not.toContain("#");
  });

  it("writes an accent typed apart from its letter as one letter", () => {
    const written = (title: string) => {
      const doc = createPdf();
      doc.text(36, 72, title);
      return content(doc.bytes());
    };
    expect(written("Cafe\u0301 mu\u0308de")).toEqual(written("Café müde"));
    expect(written("Cafe\u0301").join()).not.toContain("?");
  });

  it("measures with Helvetica's widths, so alignment works", () => {
    const doc = createPdf();
    expect(doc.textWidth("Hello", { size: 10 })).toBeCloseTo(22.78, 5);
    expect(doc.textWidth("Hello", { size: 10, bold: true })).toBeCloseTo(
      (722 + 556 + 278 + 278 + 611) / 100,
      5,
    );
    expect(doc.textWidth("Ré")).toBeCloseTo(((722 + 556) * 12) / 1000, 5);
    doc.text(100, 50, "Hello", { size: 10, align: "center" });
    doc.text(100, 70, "Hello", {
      size: 10,
      align: "right",
      bold: true,
      color: "red",
    });
    const ops = content(doc.bytes());
    expect(ops).toContain("1 0 0 -1 88.61 50 Tm");
    expect(ops).toContain("1 0 0 -1 75.55 70 Tm");
    expect(ops).toContain("/F2 10 Tf");
    expect(ops).toContain("1 0 0 rg");
  });
});

describe("createPdf: SVG", () => {
  it("draws a transformed group and relative path data at the given place and width", () => {
    const doc = createPdf();
    const size = doc.svg(
      `<?xml version="1.0"?><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 50" width="300" height="150">
        <!-- a comment -->
        <g transform="translate(10 5) scale(2)"><path d="m1 2 l3 4 h5 v-2 c1 1 2 2 3 3 s1 1 2 2 q1 1 2 2 t1 1 z" fill="#f00"/></g>
      </svg>`,
      { x: 50, y: 100, width: 200 },
    );
    expect(size).toEqual({ width: 200, height: 100 });
    const ops = content(doc.bytes()).slice(1);
    expect(ops).toEqual([
      "q",
      "2 0 0 2 50 100 cm",
      "q",
      "2 0 0 2 10 5 cm",
      "q",
      "1 0 0 rg",
      "1 2 m",
      "4 6 l",
      "9 6 l",
      "9 4 l",
      "10 5 11 6 12 7 c",
      "13 8 13 8 14 9 c",
      "14.667 9.667 15.333 10.333 16 11 c",
      "16.667 11.667 17 12 17 12 c",
      "h",
      "f",
      "Q",
      "Q",
      "Q",
    ]);
  });

  it("reads colours as abcjs writes them: currentColor, none, style and inheritance", () => {
    const doc = createPdf();
    doc.svg(
      `<svg viewBox="10 20 100 100">
        <g fill="currentColor" stroke="#00f">
          <rect x="1" y="2" width="3" height="4" stroke="none"/>
          <line x1="0" y1="0" x2="5" y2="0" style="stroke: #0f0; stroke-width: 2px"/>
          <circle cx="5" cy="5" r="1" fill="none"/>
          <ellipse cx="5" cy="5" rx="2" ry="1" style="display:none"/>
          <polygon points="0,0 1,0 1,1"/>
          <polyline points="0 0 2 2" fill="none" stroke="rgb(255, 0, 0)"/>
        </g>
      </svg>`,
      { x: 0, y: 0, width: 100 },
    );
    const ops = content(doc.bytes()).slice(1);
    expect(ops.slice(0, 2)).toEqual(["q", "1 0 0 1 -10 -20 cm"]);
    expect(ops.slice(2, 6)).toEqual(["q", "0 0 0 rg", "1 2 3 4 re", "f"]);
    // A line is never filled.
    expect(ops.slice(7, 14)).toEqual([
      "q",
      "0 1 0 RG",
      "2 w",
      "0 0 m",
      "5 0 l",
      "S",
      "Q",
    ]);
    expect(ops.slice(14, 17)).toEqual(["q", "0 0 1 RG", "1 w"]);
    expect(
      ops
        .slice(17)
        .filter((op) => op === "S" || op === "B" || op === "f")
        .slice(0, 3),
    ).toEqual(["S", "B", "S"]);
    expect(ops).toContain("1 0 0 RG");
    expect(ops.join("\n")).not.toMatch(/ 1 m\n[^\n]*2 1 /); // the hidden ellipse isn't drawn
    expect(ops.filter((op) => op.endsWith(" c"))).toHaveLength(4);
  });

  it("draws text and tspans with their font size, weight and anchor", () => {
    const doc = createPdf();
    doc.svg(
      `<svg width="200" height="100"><text x="100" y="20" font-size="16" text-anchor="middle" font-weight="bold" fill="currentColor"><tspan x="100" dy="10">Title &amp; more</tspan></text>
       <text x="10" y="80" style="font-size: 10px">Q=<tspan font-weight="bold">120</tspan></text></svg>`,
      { x: 0, y: 0, width: 100 },
    );
    const ops = content(doc.bytes());
    expect(ops).toContain("q");
    expect(ops).toContain("0.5 0 0 0.5 0 0 cm");
    expect(ops).toContain("/F2 16 Tf");
    expect(ops).toContain("(Title & more) Tj");
    const width = createPdf().textWidth("Title & more", {
      size: 16,
      bold: true,
    });
    expect(ops).toContain(
      `1 0 0 -1 ${Math.round((100 - width / 2) * 1000) / 1000} 30 Tm`,
    );
    expect(ops).toContain("(Q=) Tj");
    expect(ops).toContain(
      `1 0 0 -1 ${Math.round((10 + createPdf().textWidth("Q=", { size: 10 })) * 1000) / 1000} 80 Tm`,
    );
  });

  it("takes an element as well as markup", () => {
    // A minimal stand-in for a DOM element, as the page would hand over abcjs's <svg>.
    const element = (
      localName: string,
      attrs: Record<string, string>,
      children: unknown[] = [],
    ) => ({
      localName,
      nodeName: localName,
      nodeType: 1,
      attributes: Object.entries(attrs).map(([name, value]) => ({
        name,
        value,
      })),
      childNodes: children,
      getAttribute: (name: string) => attrs[name] ?? null,
    });
    const svg = element("svg", { viewBox: "0 0 10 10" }, [
      element("path", { d: "M0 0 L10 10", stroke: "black", fill: "none" }),
    ]);
    const doc = createPdf();
    doc.svg(svg as unknown as SVGElement, { x: 0, y: 0, width: 20 });
    expect(content(doc.bytes())).toEqual([
      "1 0 0 -1 0 792 cm",
      "q",
      "2 0 0 2 0 0 cm",
      "q",
      "0 0 0 RG",
      "1 w",
      "0 0 m",
      "10 10 l",
      "S",
      "Q",
      "Q",
    ]);
    expect(() => doc.svg("<div/>", { x: 0, y: 0, width: 10 })).toThrow(/<svg>/);
  });
});

describe("createPdf: saving", () => {
  it("passes lab.export's PDF check", () => {
    const doc = createPdf({ title: "Worksheet #1 /JS (a)" });
    doc.text(36, 72, "Name: ________  C#/Db  /JavaScript /AA", {
      size: 14,
      bold: true,
    });
    doc.path("M10 10 l5 5", { stroke: "#123" });
    doc.svg(
      '<svg viewBox="0 0 10 10"><path d="M0 0h10" stroke="#000"/></svg>',
      { x: 36, y: 100, width: 100 },
    );
    const result = prepareExport({
      name: "Worksheet",
      type: "pdf",
      data: doc.bytes(),
    });
    expect(result.ok).toBe(true);
    expect(result.ok && result.file.name).toBe("Worksheet.pdf");
  });
});
