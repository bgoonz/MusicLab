import { readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { PART_NAMES, partsNamedIn } from "./source";

const parts = (script: string) =>
  [...partsNamedIn(`<div></div><script>${script}</script>`)].sort();
const ALL = [...PART_NAMES].sort();

describe("the parts of lab a tool names", () => {
  it("finds each way of naming one", () => {
    expect(parts(`lab.sound.click(); lab.clock.start();`)).toEqual([]);
    expect(parts(`lab.pdf({ size: "a4" })`)).toEqual(["pdf"]);
    expect(parts(`lab?.pdf?.()`)).toEqual(["pdf"]);
    expect(parts(`lab\n  .pdf()`)).toEqual(["pdf"]);
    expect(parts(`window.lab.pdf()`)).toEqual(["pdf"]);
    expect(parts(`lab["pdf"]()`)).toEqual(["pdf"]);
    expect(parts(`const { clock, pdf } = lab;`)).toEqual(["pdf"]);
    expect(parts(`const { pdf: make } = lab;`)).toEqual(["pdf"]);
    expect(parts(`const { charts = null, sound } = lab;`)).toEqual(["charts"]);
    expect(parts(`const l = lab; l.pdf()`)).toEqual(["pdf"]);
    expect(parts(`const { theory: { hint } } = lab;`)).toEqual([
      "hint",
      "theory",
    ]);
  });

  it("finds what a part is made of, and the part it hangs from", () => {
    expect(parts(`lab.theory.Note.midi("C4")`)).toEqual(["theory"]);
    expect(parts(`lab.theory.hint.interval("M3", "m3")`)).toEqual([
      "hint",
      "theory",
    ]);
    expect(parts(`lab.notation.toMidi([])`)).toEqual(["notation", "song"]);
    expect(parts(`lab.parts.create("drums")`)).toEqual(["band"]);
    expect(parts(`const p = lab.parts; p.create("drums")`)).toEqual(["band"]);
    expect(parts(`const { arrange } = lab.music`)).toEqual(["band"]);
    // The tool's own words.
    expect(parts(`parts.push("hint"); el.className = "hint"`)).toEqual([]);
  });

  it("finds the elements, and what they draw with", () => {
    expect([...partsNamedIn(`<lab-staff notes="C4"></lab-staff>`)]).toEqual(
      expect.arrayContaining(["lab-staff", "notation"]),
    );
    expect(parts(`document.createElement("lab-keyboard")`)).toEqual([
      "lab-keyboard",
    ]);
    const made = parts("document.createElement(`lab-${kind}`)");
    expect(made).toEqual(
      expect.arrayContaining(ALL.filter((name) => name.startsWith("lab-"))),
    );
  });

  it("loads everything when a name can't be read off the source", () => {
    expect(parts(`lab[name]()`)).toEqual(ALL);
    expect(parts(`lab?.[name]`)).toEqual(ALL);
    expect(parts(`lab.notation["to" + kind]()`)).toEqual(ALL);
    expect(parts("lab.theory[`${kind}Chart`]")).toEqual(ALL);
    expect(parts(`window["l" + "ab"].pdf`)).toEqual(ALL);
    expect(parts(`const l = lab; l["p" + "df"]()`)).toEqual(ALL);
    expect(parts("play(lab); f[`p${x}`]()")).toEqual(ALL);
    // A key into a part that is loaded whole hides nothing.
    expect(parts(`lab.patterns.grooves[name]`)).toEqual(["patterns"]);
    expect(parts(`lab.settings.values[key]`)).toEqual([]);
  });

  it("follows a merged tool's own lab, which copies the real one key by key", () => {
    const merged = `const realLab = lab; function mode(lab) { lab.voicings.guitar("C"); }
      for (const key of ["mic", "pdf"]) scoped[key] = tracked(realLab[key]);`;
    expect(parts(merged)).toEqual(["pdf", "voicings"]);
  });

  it("keeps the daily tools light", () => {
    const root = fileURLToPath(new URL("../../../templates/", import.meta.url));
    const of = (file: string) =>
      partsNamedIn(readFileSync(`${root}${file}.html`, "utf8"));
    expect([...of("standard-metronome")]).toEqual([]);
    // Writing one of our own tools so that it needs every part would slow its first visit.
    for (const file of readdirSync(root).filter((f) => f.endsWith(".html")))
      expect(of(file.replace(".html", "")).size, file).toBeLessThan(
        PART_NAMES.length,
      );
  });
});
