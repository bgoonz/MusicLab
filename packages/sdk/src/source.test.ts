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

  it("reads past comments, and leaves strings that look like them alone", () => {
    expect(
      parts(`const { clock, // the beat
        notation } = lab; notation.staff([]);`),
    ).toEqual(["notation"]);
    expect(parts(`const { clock, /* the beat, */ pdf } = lab;`)).toEqual([
      "pdf",
    ]);
    expect(parts(`const { /* all of it */ pdf } = lab;`)).toEqual(["pdf"]);
    expect(parts(`lab /* the tool's */ . /* its */ pdf()`)).toEqual(["pdf"]);
    expect(parts(`lab. // printed\n pdf()`)).toEqual(["pdf"]);
    expect(
      parts(`const { a = "http://x.test/", b = '/*', pdf, c = "*/" } = lab;`),
    ).toEqual(["pdf"]);
    expect(parts("const { a = `//${lab.pdf()}`, charts } = lab;")).toEqual([
      "charts",
      "pdf",
    ]);
    expect(parts(`const re = /[/"']\\/\\/*/; lab.pdf();`)).toEqual(["pdf"]);
    expect(parts(`const half = a / 2; lab.pdf(); // "half`)).toEqual(["pdf"]);
    expect(parts(`lab /* c */ [name]()`)).toEqual(ALL);
    // Never closed: something was misread, so everything.
    expect(parts("lab.pdf(); /* and then")).toEqual(ALL);
    expect(parts("lab.pdf(); const t = `never closed")).toEqual(ALL);
  });

  it.each([
    ["a copy", `const L = { ...lab }; for (const k of wanted) L[k]();`],
    ["a copy with more", `const L = { extra: 1, ...lab }; L[k]();`],
    ["an assigned copy", `const L = Object.assign({}, lab); L[k]();`],
    ["another name", `const L = lab; const k = "p" + "df"; L[k]();`],
    ["another name's other name", `const L = lab; const M = L; M?.[k]?.();`],
    ["a function that gives it", `const api = () => lab; api()[k]();`],
    [
      "a function's parameter",
      `function run(x, api) { api[k](); } run(1, lab);`,
    ],
    ["an arrow's parameter", `const run = (api) => api[k](); run(lab);`],
    ["a rest parameter", `function run(...all) { all[0][k](); } run(lab);`],
    ["a property", `tool.api = lab; tool.api[k]();`],
    ["an array", `const [api] = [lab]; api[k]();`],
    ["a returned value", `function api() { return lab; } api()[k]();`],
    ["a function that isn't here", `connect(lab); made[k]();`],
    ["reading its names", `for (const n of Object.keys(lab)) use(found[n]);`],
    [
      "a key set again",
      `const L = lab; for (let k of ["mic"]) { k = other; L[k](); }`,
    ],
  ])("loads everything for lab under %s, indexed by a key", (_what, script) => {
    expect(parts(script)).toEqual(ALL);
  });

  it("loads everything when lab is read whole or by a name worked out", () => {
    for (const code of [
      "Reflect.get(lab, name).draw()",
      "const mine = lab; Reflect.get(mine, name)",
      "Object.values(lab).forEach((part) => part.go())",
      "Object.entries(window.lab).map(([, part]) => part)",
      "const { sound, ...rest } = lab; use(rest)",
      "const { [name]: part } = lab; part.go()",
      "with (lab) { go() }",
    ])
      expect(partsNamedIn(`<script>${code}</script>`).size, code).toBe(
        PART_NAMES.length,
      );
    // The parts themselves, or another object, hide nothing.
    for (const code of [
      "Object.values(lab.patterns.grooves)",
      "const { a, ...rest } = saved",
      "Object.entries(labels)",
    ])
      expect(partsNamedIn(`<script>${code}</script>`).size, code).toBeLessThan(
        3,
      );
  });

  it("stays light where lab goes nowhere", () => {
    expect(parts(`if (typeof lab !== "undefined") cells[i] = 1;`)).toEqual([]);
    expect(parts(`const L = lab; L.sound.click(); cells[i + 1] = 0;`)).toEqual(
      [],
    );
    expect(parts(`const { sound } = lab; notes[i]();`)).toEqual([]);
    expect(
      parts(`// give lab to someone\nnotes[i] = "a lab of its own";`),
    ).toEqual([]);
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
