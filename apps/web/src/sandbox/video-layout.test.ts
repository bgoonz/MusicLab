import { describe, expect, it } from "vitest";
import { TOOL_MIN_WIDTH, controlsHeight, videoLayout } from "./video-layout";

describe("videoLayout", () => {
  it("puts the video beside the tool only while the tool keeps its minimum width", () => {
    for (const frame of [990, 1200, 1440]) {
      for (let size = 0; size <= 100; size += 5) {
        const layout = videoLayout({ frame, viewport: 1000, size });
        if (layout.side)
          expect(frame - layout.panelWidth).toBeGreaterThanOrEqual(
            TOOL_MIN_WIDTH,
          );
      }
      expect(videoLayout({ frame, viewport: 1000, size: 100 }).side).toBe(
        false,
      );
    }
    expect(videoLayout({ frame: 990, viewport: 1000, size: 35 }).side).toBe(
      true,
    );
  });

  it("always stacks on a phone, across its width, with the passage row collapsed", () => {
    const layout = videoLayout({ frame: 359, viewport: 812, size: 35 });
    expect(layout.side).toBe(false);
    expect(layout.compact).toBe(true);
    expect(layout.playerWidth).toBeGreaterThanOrEqual(320);
    expect(layout.playerHeight).toBeLessThan(520);
    const wide = videoLayout({ frame: 1200, viewport: 1000, size: 35 });
    expect(wide.compact).toBe(false);
    const full = videoLayout({
      frame: 375,
      viewport: 812,
      size: 0,
      fullPage: true,
    });
    expect(full.compact).toBe(false);
  });

  it("keeps Start and end open for a narrow tool on a computer (a dialog, a narrow frame)", () => {
    const desk = { frame: 600, viewport: 900, size: 35 };
    expect(videoLayout({ ...desk, window: 1280 }).compact).toBe(false);
    expect(videoLayout({ ...desk, window: 700 }).compact).toBe(true);
  });

  it("keeps a 16:9 video plus its controls, within the window's height", () => {
    const layout = videoLayout({ frame: 990, viewport: 1000, size: 100 });
    expect(layout.playerHeight).toBe(
      Math.round(
        (layout.playerWidth * 9) / 16 + controlsHeight(layout.playerWidth),
      ),
    );
    const short = videoLayout({ frame: 1400, viewport: 700, size: 100 });
    expect(short.playerHeight).toBeLessThanOrEqual(700 - 120);
  });

  it("full page takes the window's width, or the height left under its bar", () => {
    const wide = videoLayout({
      frame: 1670,
      viewport: 1000,
      size: 0,
      fullPage: true,
    });
    expect(wide.side).toBe(false);
    expect(wide.playerHeight).toBeLessThanOrEqual(1000 - 56 - 24 - 40);
    const phone = videoLayout({
      frame: 375,
      viewport: 812,
      size: 0,
      fullPage: true,
    });
    expect(phone.playerWidth).toBe(375 - 16);
  });

  it("keeps a portrait video narrow", () => {
    const layout = videoLayout({
      frame: 1200,
      viewport: 1000,
      size: 100,
      portrait: true,
    });
    expect(layout.playerWidth).toBeLessThanOrEqual(420);
  });
});
