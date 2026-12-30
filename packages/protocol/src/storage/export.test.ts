import { describe, expect, it } from "vitest";
import {
  EXPORT_MAX_BYTES,
  exportFileName,
  formatFileSize,
  prepareExport,
} from "./export";
import { SandboxToHostSchema } from "../messages";

const ascii = (text: string) =>
  new Uint8Array([...text].map((char) => char.charCodeAt(0)));
const midi = () => {
  const data = new Uint8Array(22);
  data.set(ascii("MThd"));
  return data;
};
/** A tiny one-page PDF, with extra dictionary entries spliced into its page. */
const pdf = (extra = "") =>
  ascii(
    `%PDF-1.4\n1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj\n2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj\n3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792]${extra} >> endobj\ntrailer << /Root 1 0 R >>\n%%EOF\n`,
  );
const wav = () => {
  const data = new Uint8Array(44);
  data.set(ascii("RIFF"));
  data.set(ascii("WAVE"), 8);
  return data;
};

describe("exportFileName", () => {
  it("keeps a plain name and adds the type's extension once", () => {
    expect(exportFileName("Groove 3", "midi")).toBe("Groove 3.mid");
    expect(exportFileName("Groove 3.mid", "midi")).toBe("Groove 3.mid");
    expect(exportFileName("Groove 3.MIDI", "midi")).toBe("Groove 3.mid");
    expect(exportFileName("log.csv", "csv")).toBe("log.csv");
  });

  it("never lets a tool choose another extension", () => {
    expect(exportFileName("song.exe", "midi")).toBe("song.exe.mid");
    expect(exportFileName("page.html", "svg")).toBe("page.html.svg");
  });

  it("removes folders, reserved and invisible characters", () => {
    expect(exportFileName("../../etc/passwd", "txt")).toBe("etc-passwd.txt");
    expect(exportFileName("C:\\Users\\me\\a<b>|c?.txt", "txt")).toBe(
      "C-Users-me-a-b-c-.txt",
    );
    expect(exportFileName("evil\u202Egpj.exe", "png")).toBe("evilgpj.exe.png");
    expect(exportFileName("tab\tand\nnewline", "txt")).toBe(
      "tabandnewline.txt",
    );
    expect(exportFileName("  .hidden  ", "txt")).toBe("hidden.txt");
  });

  it("gives empty and reserved names something safe", () => {
    expect(exportFileName("", "wav")).toBe("Practice Lab export.wav");
    expect(exportFileName("...", "wav")).toBe("Practice Lab export.wav");
    expect(exportFileName("CON", "txt")).toBe("CON file.txt");
    expect(exportFileName("nul.mid", "midi")).toBe("nul file.mid");
  });

  it("cuts long names", () => {
    const name = exportFileName("a".repeat(300), "abc");
    expect(name).toBe(`${"a".repeat(80)}.abc`);
  });
});

describe("prepareExport", () => {
  it("accepts each type with the right kind of data", () => {
    const cases: [string, string | Uint8Array, string][] = [
      ["midi", midi(), "audio/midi"],
      ["wav", wav(), "audio/wav"],
      [
        "png",
        new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0]),
        "image/png",
      ],
      ["csv", "date,minutes\n2026-12-03,20\n", "text/csv"],
      ["txt", "Practised scales", "text/plain"],
      ["abc", "X:1\nK:C\nCDEF|", "text/vnd.abc"],
      [
        "musicxml",
        '<?xml version="1.0"?><score-partwise/>',
        "application/vnd.recordare.musicxml+xml",
      ],
      [
        "svg",
        '<svg xmlns="http://www.w3.org/2000/svg"><circle r="4"/></svg>',
        "image/svg+xml",
      ],
      ["txt", ascii("bytes are fine for text too"), "text/plain"],
      ["pdf", pdf(), "application/pdf"],
    ];
    for (const [type, data, mime] of cases) {
      const result = prepareExport({ name: "Groove 3", type, data });
      expect(result.ok, type).toBe(true);
      if (result.ok) {
        expect(result.file.mime).toBe(mime);
        expect(result.file.bytes.byteLength).toBeGreaterThan(0);
      }
    }
  });

  it("refuses unknown types and malformed requests", () => {
    expect(prepareExport({ name: "x", type: "exe", data: "MZ" })).toEqual({
      ok: false,
      error: expect.stringMatching(/can't save "exe" files/),
    });
    expect(prepareExport({ name: "x", type: "txt" })).toEqual({
      ok: false,
      error: expect.stringMatching(/needs \{ name, type, data \}/),
    });
    expect(prepareExport({ name: "x", type: "txt", data: [1, 2, 3] }).ok).toBe(
      false,
    );
    expect(prepareExport(null).ok).toBe(false);
  });

  it("checks binary formats by their signature", () => {
    expect(prepareExport({ name: "x", type: "midi", data: wav() })).toEqual({
      ok: false,
      error: expect.stringMatching(/isn't a MIDI file/),
    });
    expect(prepareExport({ name: "x", type: "wav", data: midi() })).toEqual({
      ok: false,
      error: expect.stringMatching(/isn't a WAV file/),
    });
    expect(
      prepareExport({ name: "x", type: "png", data: ascii("GIF89a") }),
    ).toEqual({ ok: false, error: expect.stringMatching(/isn't a PNG/) });
    expect(prepareExport({ name: "x", type: "midi", data: "MThd" })).toEqual({
      ok: false,
      error: expect.stringMatching(/must be bytes/),
    });
  });

  it("refuses empty, oversized and non-UTF-8 files", () => {
    expect(prepareExport({ name: "x", type: "txt", data: "" })).toEqual({
      ok: false,
      error: "The file is empty.",
    });
    expect(
      prepareExport({
        name: "x",
        type: "wav",
        data: new Uint8Array(EXPORT_MAX_BYTES + 1),
      }),
    ).toEqual({ ok: false, error: expect.stringMatching(/too large/) });
    expect(
      prepareExport({
        name: "x",
        type: "txt",
        data: "é".repeat(EXPORT_MAX_BYTES / 2 + 1),
      }),
    ).toEqual({ ok: false, error: expect.stringMatching(/too large/) });
    expect(
      prepareExport({
        name: "x",
        type: "csv",
        data: new Uint8Array([0xff, 0xfe, 0x00]),
      }),
    ).toEqual({ ok: false, error: expect.stringMatching(/UTF-8/) });
  });

  it("refuses SVG that could run code when opened", () => {
    for (const svg of [
      "<svg><script>alert(1)</script></svg>",
      '<svg onload="alert(1)"></svg>',
      '<svg><a href="javascript:alert(1)">x</a></svg>',
      "<svg><foreignObject><iframe/></foreignObject></svg>",
      // A namespace prefix, character references, a tab in the scheme, a DTD entity.
      '<svg xmlns:s="http://www.w3.org/2000/svg"><s:script>alert(1)</s:script></svg>',
      "<svg:svg><svg:foreignObject><iframe/></svg:foreignObject></svg:svg>",
      '<svg><a href="&#106;avascript:alert(1)">x</a></svg>',
      '<svg><a href="javascript&#x3A;alert(1)">x</a></svg>',
      '<svg><a href="java\tscript:alert(1)">x</a></svg>',
      '<!DOCTYPE svg [<!ENTITY j "javascript:">]><svg><a href="&j;alert(1)">x</a></svg>',
    ])
      expect(prepareExport({ name: "x", type: "svg", data: svg }).ok, svg).toBe(
        false,
      );
  });

  it("still saves an ordinary SVG with character references", () => {
    expect(
      prepareExport({
        name: "x",
        type: "svg",
        data: '<svg><text x="1" y="2">&#169; Scale &#x266F; &amp; script notes</text></svg>',
      }).ok,
    ).toBe(true);
  });

  it("checks a PDF's header and ending", () => {
    expect(
      prepareExport({ name: "x", type: "pdf", data: ascii("hello %%EOF") }),
    ).toEqual({
      ok: false,
      error: expect.stringMatching(/isn't a PDF document/),
    });
    expect(
      prepareExport({ name: "x", type: "pdf", data: pdf().slice(0, 40) }),
    ).toEqual({ ok: false, error: expect.stringMatching(/incomplete/) });
    expect(
      prepareExport({
        name: "x",
        type: "pdf",
        data: ascii("%PDF-1.4\n%%EOF  \r\n\n"),
      }).ok,
    ).toBe(true);
    expect(
      prepareExport({ name: "x", type: "pdf", data: "%PDF-1.4\n%%EOF" }),
    ).toEqual({ ok: false, error: expect.stringMatching(/must be bytes/) });
    const saved = prepareExport({
      name: "Staff paper",
      type: "pdf",
      data: pdf(),
    });
    expect(saved.ok && saved.file.name).toBe("Staff paper.pdf");
  });

  it("refuses PDFs that could act when opened", () => {
    for (const name of [
      "JavaScript",
      "JS",
      "Launch",
      "OpenAction",
      "AA",
      "URI",
      "SubmitForm",
      "ImportData",
      "GoToR",
      "GoToE",
      "RichMedia",
      "EmbeddedFile",
      "EmbeddedFiles",
      "XFA",
      "AcroForm",
      "Encrypt",
      "ObjStm",
      "XRefStm",
    ]) {
      const result = prepareExport({
        name: "x",
        type: "pdf",
        data: pdf(` /${name} (x)`),
      });
      expect(result, name).toEqual({
        ok: false,
        error: `PDF documents can't contain scripts, links, forms, attachments or encryption (found /${name}).`,
      });
      // Ended by any delimiter or whitespace, NUL included.
      expect(
        prepareExport({ name: "x", type: "pdf", data: pdf(` /${name}\u0000`) })
          .ok,
        name,
      ).toBe(false);
      expect(
        prepareExport({ name: "x", type: "pdf", data: pdf(`<</${name}<<>>>>`) })
          .ok,
        name,
      ).toBe(false);
    }
    // Longer names that only start the same way are other names.
    expect(
      prepareExport({
        name: "x",
        type: "pdf",
        data: pdf(" /JSX 1 /AAA 2 /URIs 3"),
      }).ok,
    ).toBe(true);
  });

  it("refuses PDF names written with # escapes", () => {
    for (const name of ["J#61vaScript", "#4A#53", "Launc#68", "Type#20x"]) {
      expect(
        prepareExport({ name: "x", type: "pdf", data: pdf(` /${name} 1`) }),
        name,
      ).toEqual({ ok: false, error: expect.stringMatching(/# escapes/) });
    }
  });

  it("names the file safely", () => {
    const result = prepareExport({
      name: "../Groove 3.exe",
      type: "midi",
      data: midi(),
    });
    expect(result.ok && result.file.name).toBe("Groove 3.exe.mid");
  });
});

describe("file.export request", () => {
  it("is a request method the host accepts", () => {
    const parsed = SandboxToHostSchema.safeParse({
      type: "request",
      id: 1,
      method: "file.export",
      params: { name: "a", type: "midi", data: midi() },
    });
    expect(parsed.success).toBe(true);
  });
});

describe("formatFileSize", () => {
  it("says sizes in plain units", () => {
    expect(formatFileSize(120)).toBe("120 bytes");
    expect(formatFileSize(34_200)).toBe("34 KB");
    expect(formatFileSize(1_234_567)).toBe("1.2 MB");
  });
});
