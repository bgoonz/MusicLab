import { describe, expect, it } from "vitest";
import { checkPublishable } from "./publish-check";
import { lintToolHtml } from "./lint";

const rules = (html: string) => checkPublishable({ html }).map((problem) => problem.rule);

describe("checks before publishing", () => {
  it("passes an ordinary tool", () => {
    expect(rules(`<input type="number" id="bpm"><button>Start</button><script>lab.clock.start();</script>`)).toEqual([]);
  });

  it("refuses tools that ask for credentials or contact details", () => {
    for (const html of [
      `<input type="password">`,
      `<input type=email>`,
      `<input TYPE='tel'>`,
      `<script>box.type = "password";</script>`,
      `<script>box.setAttribute("type", "password");</script>`,
      `<input autocomplete="current-password">`,
      `<input autocomplete="cc-number">`,
      `<input autocomplete="one-time-code">`,
    ]) expect(rules(html), html).toContain("credentials");
  });

  it("refuses tools that change their page's address", () => {
    for (const html of [
      `<script>location.href = "https://example.com/?" + data;</script>`,
      `<script>window.location = url;</script>`,
      `<script>document.location.assign(url);</script>`,
      `<script>location.replace(url)</script>`,
      `<script>top.location.search = q;</script>`,
      `<meta http-equiv="refresh" content="0;url=https://example.com">`,
      `<base href="https://example.com/">`,
    ]) expect(rules(html), html).toContain("navigation");
  });

  it("allows reading the address and comparing it", () => {
    expect(rules(`<script>const here = location.hash; if (location.href === "x") {}</script>`)).toEqual([]);
  });

  it("includes the generator's lint rules", () => {
    expect(rules(`<script>fetch("https://example.com")</script>`)).toContain("network");
    expect(lintToolHtml(`<script>location.href = "x"</script>`).map((p) => p.rule)).toContain("navigation");
  });
});
