import { readFileSync } from "node:fs";
import { parseToolFile } from "@practice-lab/protocol";
import { BASE_CSS } from "@practice-lab/sdk/styles";
import { describe, expect, it } from "vitest";
import { standaloneToolDocument } from "./standalone-document";

const pageCss = readFileSync(new URL("../../global.css", import.meta.url), "utf8");

const tool = parseToolFile(
  `<script type="application/lab-manifest">{"id":"demo-tool","version":1,"sdkVersion":"0","title":"Demo & Co","description":"A demo.","category":"Metronome"}</script><button id="go">Start</button>\n<script>document.querySelector("#go").textContent = lab.tool.title;</script>`,
);

describe("exported tool file", () => {
  const html = standaloneToolDocument(tool, "window.__player = true;", {
    page: pageCss,
    sdk: BASE_CSS,
  });

  it("includes the site page styles and the SDK styles", () => {
    expect(html).toContain('id="lab-page"');
    expect(html).toContain("--bg:");
    expect(html).toContain(BASE_CSS.slice(0, 40));
    expect(html).toContain('id="lab-base"');
    expect(html).toContain("border-radius: 20px");
  });

  it("imports back as the original tool", () => {
    expect(parseToolFile(html)).toEqual(tool);
    expect(html).toContain("Demo &amp; Co");
  });
});
