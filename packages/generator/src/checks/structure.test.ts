import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { extractToolFile } from "./extract";
import { manifestSpan, scriptBlocks, scriptType } from "./html-scan";
import { scanScript, structureProblems } from "./structure";

const TEMPLATES = fileURLToPath(
  new URL("../../../../templates/", import.meta.url),
);
const templates = readdirSync(TEMPLATES)
  .filter((file) => file.endsWith(".html"))
  .map((file) => ({ file, html: readFileSync(TEMPLATES + file, "utf8") }));

const inlineScripts = (html: string) =>
  scriptBlocks(html)
    .filter((block) => scriptType(block.attrs) !== "application/lab-manifest")
    .map((block) => block.body);

describe("structureProblems", () => {
  it("finds nothing wrong in any template (no false alarms)", () => {
    // The folder was read (28 templates after template reduction round 2, 11 December 2026).
    expect(templates.length).toBeGreaterThan(20);
    const flagged = templates.flatMap(({ file, html }) =>
      structureProblems(html).map((problem) => `${file}: ${problem}`),
    );
    expect(flagged).toEqual([]);
  });

  it("catches a file cut off inside a script", () => {
    for (const { file, html } of templates) {
      const start = html.search(/<script>(?!\s*\{)/);
      if (start < 0) continue;
      const cut = html.slice(0, start + Math.floor((html.length - start) / 2));
      if (/<\/script>[^]*$/.test(cut.slice(start))) continue; // the cut fell after the script closed
      expect(structureProblems(cut), file).toEqual([
        expect.stringContaining("cut off before </script>"),
      ]);
    }
  });

  it("catches script that was cut short but closed (unbalanced brackets)", () => {
    let checked = 0;
    for (const { file, html } of templates) {
      for (const script of inlineScripts(html)) {
        if (script.length < 400) continue;
        for (const fraction of [0.3, 0.5, 0.7]) {
          const cut = script.slice(0, Math.floor(script.length * fraction));
          const scan = scanScript(cut);
          // Cut mid-file, something must be left open (a bracket, string, comment, …) unless
          // the cut happens to land between top-level statements.
          if (!scan.open.length && !scan.unterminated && !scan.stray) continue;
          checked++;
          const problems = structureProblems(`<p>x</p><script>${cut}</script>`);
          expect(problems, `${file} at ${fraction}`).toHaveLength(1);
        }
      }
    }
    expect(checked).toBeGreaterThan(50);
  });

  it("reads strings, templates with ${}, comments and regexes without counting their brackets", () => {
    const source = [
      "const a = \"( [ {\"; const b = '}';",
      'const c = `x ${[1, 2].map((n) => `${n}{`).join("")} )`;',
      "// a comment with ( and {",
      "/* block { */ const d = /[)}\\]/]+/g.test(a) ? 1 / 2 : 3;",
      "function f() { return /}/.source; }",
    ].join("\n");
    expect(scanScript(source)).toEqual({ open: [] });
  });

  it("tells a regular expression from a division (10-11)", () => {
    for (const source of [
      'if (a) go(); else return /["(]/.test(s)',
      'const a = b\nreturn /["(]/.test(s)',
      "const p = i++ / 4; go(p / 2)",
      "const p = i-- / 4; const s = '('",
      "if (ok) /[(]/.test(s)",
      "while (more(1)) /[(]/.exec(s)",
      "const x = (a + b) / 2; const y = f(a) / g(b)",
      "const a = fade.in / 2; go(a)",
      "const a = list[0].of / 2",
      "const a = this.in / 2, b = s?.do / 3; const c = '('",
      "if (k in /[(]/.exec(s)) go()",
    ])
      expect(scanScript(source), source).toEqual({ open: [] });
    // Real mistakes beside them are still found.
    expect(scanScript("const p = i++ / 4; go(p").open).toHaveLength(1);
    expect(scanScript("if (ok) /[(]/.test(s))").stray).toBeDefined();
  });

  it("names a stray closing bracket and its line", () => {
    expect(
      structureProblems("<script>\nif (x) {\n  go();\n}}\n</script>"),
    ).toEqual([expect.stringContaining('line 4 has a "}"')]);
  });

  it("reports unclosed strings, templates and comments", () => {
    expect(scanScript("const s = 'abc\n").unterminated).toBe("string");
    expect(scanScript("const s = `abc ${x}").unterminated).toBe("template");
    expect(scanScript("/* never closed").unterminated).toBe("comment");
  });

  it("skips the manifest, JSON data and external scripts", () => {
    expect(
      structureProblems(
        '<script type="application/lab-manifest">{"a":[</script><script type="application/json">{{{</script><script src="x.js"></script>',
      ),
    ).toEqual([]);
  });
});

describe("a tool with a Turkish İ in it, which is longer in small letters", () => {
  const manifest = `<script type="application/lab-manifest">{"id":"ritim","version":1,"sdkVersion":"0","title":"RİTİM","description":"İİİİ","category":"Rhythm"}</script>`;
  const html = `<p>İSTANBUL RİTİM</p>${manifest}<p>İİİ</p><script>lab.sound.click();</script>`;

  it("is read where it is", () => {
    expect(scriptBlocks(html).map((s) => s.body)).toEqual([
      expect.stringMatching(/^{.*}$/),
      "lab.sound.click();",
    ]);
    const span = manifestSpan(html)!;
    expect(html.slice(span.start, span.end)).toBe(manifest);
    expect(scriptType(`data-x="İİ" type="module"`)).toBe("module");
  });

  it("comes out of an AI answer whole", () => {
    const file = extractToolFile(`İşte RİTİM:\n\`\`\`html\n${html}\n\`\`\``);
    expect(JSON.stringify(file)).toContain("lab.sound.click();</script>");
  });
});
