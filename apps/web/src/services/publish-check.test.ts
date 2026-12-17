import { describe, expect, it } from "vitest";
import { toolText } from "./publish-check";

describe("toolText", () => {
  it("keeps what a person sees and the outside links, not code", () => {
    const html = `<style>.a{color:red}</style><h1>Interval &amp; chord trainer</h1><!-- hidden --><p>Press <b>Start</b></p>
      <a href="https://example.com/more">More</a><script>const secret = "not text";</script><SCRIPT>const hidden = "also hidden";</SCRIPT ><img src="data:x">`;
    const text = toolText(html);
    expect(text).toContain("Interval & chord trainer Press Start More");
    expect(text).toContain("https://example.com/more");
    expect(text).not.toContain("secret");
    expect(text).not.toContain("hidden");
    expect(text).not.toContain("color:red");
    expect(text).not.toContain("hidden");
  });
});
