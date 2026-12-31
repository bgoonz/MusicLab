import { describe, expect, it, vi } from "vitest";
import { createPdf } from "../packages/sdk/src/score/pdf";
import { cutScript, runScript, standIn } from "./cut-script";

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

it("Staff Paper: a saved page is told in words, never as a score", async () => {
  let save = async () => {};
  let sent = {};
  const button = {
    addEventListener: (_: string, press: typeof save) => (save = press),
  };
  runScript(cutScript(FILE, '$("save").addEventListener("click"'), {
    $: (id: string) => (id === "save" ? button : {}),
    options: () => ({ title: "", paper: "staff", page: "a4", pages: 2 }),
    PAPER_NAMES: { staff: "staff" },
    pageMarkup: () => ({ markup: "" }),
    lab: {
      pdf: () => standIn(),
      export: async () => ({ saved: true, name: "Staff paper.pdf" }),
      result: (result: object) => (sent = result),
    },
  });
  await save();
  expect(sent).toEqual({ summary: "Saved 2 pages of staff paper" });
});

it("Staff Paper: a change made before last time's paper came stays, and the rest of that paper too", async () => {
  const shown: Record<string, unknown> = { paper: "staff", title: "" };
  const save = vi.fn();
  let arrive = async (_: unknown) => {};
  const persist = runScript(
    `${["const persist =", "let opened =", "lab.load().then("].map((head) => cutScript(FILE, head)).join("\n")} return persist;`,
    {
      window: { clearTimeout: () => {} },
      navigator: { language: "en-US" },
      lab: {
        settings: { values: { paper: "staff", title: "" }, preset: false },
        load: () => ({ then: (run: typeof arrive) => (arrive = run) }),
        save,
      },
      options: () => ({ ...shown }),
      applyStart: (start: object) => Object.assign(shown, start),
    },
  ) as () => void;
  shown.title = "Scales";
  persist();
  expect(save).not.toHaveBeenCalled();
  await arrive({ paper: "tab", title: "Old" });
  expect(save).toHaveBeenCalledExactlyOnceWith({
    paper: "tab",
    title: "Scales",
  });
});
