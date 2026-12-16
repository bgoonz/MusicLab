import { describe, expect, it } from "vitest";
import { parentOrigin, postToParent } from "./parent-origin";

const allowed = new Set([
  "https://practicelabmusic.com",
  "https://dev.web.app",
  "capacitor://localhost",
]);

function target(refuse: string[] = []) {
  const sent: string[] = [];
  return {
    sent,
    postMessage(_message: unknown, origin: string) {
      if (refuse.includes(origin)) throw new SyntaxError("can't parse");
      sent.push(origin);
    },
  };
}

describe("saying ready to the parent (S-7)", () => {
  it("posts only to the parent's origin when the browser names an allowed one", () => {
    const window = target();
    postToParent({}, allowed, window, ["https://practicelabmusic.com"]);
    expect(window.sent).toEqual(["https://practicelabmusic.com"]);
  });

  it("tries each allowed origin when the parent's isn't known or isn't allowed", () => {
    expect(parentOrigin(allowed, undefined)).toBeNull();
    expect(parentOrigin(allowed, ["https://evil.example"])).toBeNull();
    const window = target();
    postToParent({}, allowed, window, []);
    expect(window.sent).toEqual([...allowed]);
  });

  it("falls back to the others when the browser can't post to the parent's origin (the iOS app)", () => {
    const window = target(["capacitor://localhost"]);
    postToParent({}, allowed, window, ["capacitor://localhost"]);
    expect(window.sent).toEqual([
      "https://practicelabmusic.com",
      "https://dev.web.app",
    ]);
  });
});
