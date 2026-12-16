import { describe, expect, it } from "vitest";
import { isAppleMobile, midiUnsupportedText } from "./midi-support";

const IPHONE =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/131.0 Mobile/15E148 Safari/604.1";
const MAC =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.2 Safari/605.1.15";

describe("MIDI where the browser has none (E-13)", () => {
  it("knows an iPhone, and an iPad that says it's a Mac", () => {
    expect(isAppleMobile({ userAgent: IPHONE, maxTouchPoints: 5 })).toBe(true);
    expect(isAppleMobile({ userAgent: MAC, maxTouchPoints: 5 })).toBe(true);
    expect(isAppleMobile({ userAgent: MAC, maxTouchPoints: 0 })).toBe(false);
  });

  it("never sends an iPhone or iPad to Chrome on the same device", () => {
    for (const text of [
      midiUnsupportedText(false, true),
      midiUnsupportedText(true, false),
    ]) {
      expect(text).toMatch(/iPhone or iPad/);
      expect(text).toMatch(/on a computer/);
      expect(text).not.toMatch(/Try Chrome/);
    }
  });

  it("tells a desktop browser without MIDI where it works", () => {
    expect(midiUnsupportedText(false, false)).toBe(
      "This browser can't connect to MIDI keyboards. Open this page in Chrome or Edge to use one.",
    );
  });
});
