import { describe, expect, it } from "vitest";
import { opensPopupsOnlyOnClick } from "./auth";

describe("which browsers get the sign-in popup set up before the click", () => {
  const ua = {
    androidChrome: "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36",
    iphoneSafari: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1",
    iphoneChrome: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/131.0.6778.73 Mobile/15E148 Safari/604.1",
    macSafari: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15",
    macChrome: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
    windowsEdge: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0",
    firefox: "Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:133.0) Gecko/20100101 Firefox/133.0",
  };

  it("phones and Safari (which block a popup opened long after the tap)", () => {
    expect(opensPopupsOnlyOnClick(ua.androidChrome)).toBe(true);
    expect(opensPopupsOnlyOnClick(ua.iphoneSafari)).toBe(true);
    expect(opensPopupsOnlyOnClick(ua.iphoneChrome)).toBe(true);
    expect(opensPopupsOnlyOnClick(ua.macSafari)).toBe(true);
  });

  it("not desktop Chrome, Edge or Firefox", () => {
    expect(opensPopupsOnlyOnClick(ua.macChrome)).toBe(false);
    expect(opensPopupsOnlyOnClick(ua.windowsEdge)).toBe(false);
    expect(opensPopupsOnlyOnClick(ua.firefox)).toBe(false);
  });
});
