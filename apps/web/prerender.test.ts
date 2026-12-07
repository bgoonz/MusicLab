import { describe, expect, it } from "vitest";
import { fillShell } from "./prerender.ts";

describe("fillShell", () => {
  it("puts community text in the page literally, even with $& $` $' patterns (bug hunt)", () => {
    const shell = `<head><!-- page-meta --><title>x</title><!-- /page-meta --></head><body><div id="root"></div></body>`;
    const meta = /<!-- page-meta -->[\s\S]*?<!-- \/page-meta -->/;
    const head = "<title>Price $& $` $' $$ $1 | Practice Lab community</title>";
    const root = "<h1>Tool $& and $` and $' and $$</h1>";
    expect(fillShell(shell, meta, head, root)).toBe(`<head>${head}</head><body><div id="root">${root}</div></body>`);
  });
});
