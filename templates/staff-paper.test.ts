import { describe, expect, it } from "vitest";
import { createPdf } from "../packages/sdk/src/score/pdf";
import { cutScript, runScript } from "./cut-script";

const FILE = "staff-paper.html";

describe("Staff Paper: the title", () => {
  const unprintable = runScript(
    `${cutScript(FILE, "const PRINTS =")} ${cutScript(FILE, "const unprintable =")} return unprintable;`,
    {},
  ) as (title: string) => string;

  it("says which letters the PDF can't print, each once", () => {
    expect(unprintable("Γάμμα")).toBe("Γάμα");
    expect(unprintable("Études, week 3 – “B♭ major”")).toBe("");
    expect(unprintable("Cafe\u0301")).toBe(""); // an accent typed on its own
    expect(unprintable("音階 Scales 音")).toBe("音階");
  });
  it("agrees with the PDF, which prints them as ?", () => {
    const prints = (char: string) => {
      const doc = createPdf();
      doc.text(10, 20, char);
      return !new TextDecoder("latin1").decode(doc.bytes()).includes("(?)");
    };
    for (const char of "Aé€Žž♯♭♮𝄪𝄫ŁőαЖ語")
      expect(unprintable(char) === "", char).toBe(prints(char));
  });

  const title = (text: string) => {
    const metrics = createPdf();
    const { markup } = runScript(
      `${["const f =", "const escapeXml =", "function pageMarkup("]
        .map((head) => cutScript(FILE, head))
        .join("\n")} return pageMarkup(o, { ink: "black" });`,
      {
        o: { title: text, size: "medium", bars: "0" },
        metrics,
        MARGIN: { side: 40, top: 42, bottom: 42 },
        layout: () => ({
          W: 612,
          H: 792,
          sys: { parts: [] },
          header: { title: 60 },
          systems: [],
        }),
      },
    );
    const size = Number(/font-size="([\d.]+)"/.exec(markup)![1]);
    return { size, width: metrics.textWidth(text, { size, bold: true }) };
  };
  it("gets smaller until it fits between the margins", () => {
    expect(title("Theory homework").size).toBe(18);
    const long = title(
      "Major and harmonic minor scales, two octaves ".repeat(2).slice(0, 80),
    );
    expect(long.size).toBeLessThan(18);
    expect(long.width).toBeLessThanOrEqual(532.5);
    expect(long.width).toBeGreaterThan(525);
  });
});
