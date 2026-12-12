import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@capacitor/core", () => ({
  Capacitor: {},
  SystemBars: {},
  SystemBarsStyle: {},
  registerPlugin: () => ({}),
}));
vi.mock("@capacitor/app", () => ({ App: {} }));
vi.mock("@capacitor/browser", () => ({ Browser: {} }));
vi.mock("@capacitor/app-launcher", () => ({ AppLauncher: {} }));
vi.mock("@capacitor/haptics", () => ({
  Haptics: {},
  ImpactStyle: {},
  NotificationType: {},
}));
vi.mock("@capacitor/keyboard", () => ({ Keyboard: {}, KeyboardStyle: {} }));
vi.mock("@capacitor/splash-screen", () => ({ SplashScreen: {} }));

const { FIXED_SHORTCUTS, lastToolShortcut, nativeLastTool } =
  await import("./shortcuts");
const { appPathFor } = await import("./shell");
const { rememberOpened, setOpenedListener } =
  await import("../services/recent");

describe("the home-screen shortcut to the last tool (M13)", () => {
  afterEach(() => setOpenedListener(null));

  it("is a tool's own page with its title", () => {
    expect(lastToolShortcut("/practice/online-looper-pedal", "Looper")).toEqual(
      { path: "/practice/online-looper-pedal", title: "Looper" },
    );
    expect(lastToolShortcut("/templates/groove-pads", "Groove Pads")).toEqual({
      path: "/templates/groove-pads",
      title: "Groove Pads",
    });
    expect(lastToolShortcut("/t/abc123XYZ", "My scales")).toEqual({
      path: "/t/abc123XYZ",
      title: "My scales",
    });
  });

  it("leaves out Metronome and Tuner, by either page: they have shortcuts of their own", () => {
    for (const path of [
      "/practice/online-metronome",
      "/templates/standard-metronome",
      "/practice/chromatic-tuner",
      "/templates/chromatic-tuner",
    ])
      expect(lastToolShortcut(path, "x"), path).toBeNull();
  });

  it("leaves out any page that isn't a tool's own", () => {
    for (const path of [
      "/",
      "/community",
      "/routines/abc/play",
      "/t/abc/edit",
      "/practice/",
      "//evil.example/x",
      "/t/a b",
      "/practice/x?tempo=90",
      "https://practicelabmusic.com/t/abc",
    ])
      expect(lastToolShortcut(path, "x"), path).toBeNull();
  });

  it("tidies the title: one line, at most 60 characters, never empty", () => {
    expect(lastToolShortcut("/t/a", "  Two\n  lines ")?.title).toBe(
      "Two lines",
    );
    expect(lastToolShortcut("/t/a", "x".repeat(80))?.title).toHaveLength(60);
    expect(lastToolShortcut("/t/a", "   ")?.title).toBe("Last tool");
  });

  it("tells the plugin once per change, and never throws when it fails", async () => {
    const setLastTool = vi.fn(async () => {});
    const report = nativeLastTool({ setLastTool });
    report("/t/a", "A");
    report("/t/a", "A");
    report("/practice/online-metronome", "Metronome");
    report("/t/b", "B");
    report("/t/a", "A");
    expect(setLastTool.mock.calls).toEqual([
      [{ path: "/t/a", title: "A" }],
      [{ path: "/t/b", title: "B" }],
      [{ path: "/t/a", title: "A" }],
    ]);
    const failing = vi.fn(async () => {
      throw new Error("no plugin");
    });
    const retry = nativeLastTool({ setLastTool: failing });
    retry("/t/a", "A");
    await Promise.resolve();
    await Promise.resolve();
    // A failed call is tried again next time.
    retry("/t/a", "A");
    expect(failing).toHaveBeenCalledTimes(2);
  });

  it("hears every tool the Library's Continue hears of", () => {
    const heard: string[] = [];
    setOpenedListener((path, title) => heard.push(`${path} ${title}`));
    rememberOpened("u1", "/practice/online-looper-pedal", "Looper");
    rememberOpened("u1", "/t/abc", "My scales");
    expect(heard).toEqual([
      "/practice/online-looper-pedal Looper",
      "/t/abc My scales",
    ]);
  });

  it("a listener that throws never stops a tool from being remembered", () => {
    setOpenedListener(() => {
      throw new Error("boom");
    });
    expect(() => rememberOpened("u2", "/t/x", "X")).not.toThrow();
  });
});

describe("the page a home-screen shortcut opens (M13)", () => {
  it("Metronome is the Standard Metronome's practice page, Tuner the Chromatic Tuner's", () => {
    expect(FIXED_SHORTCUTS.metronome.path).toBe("/practice/online-metronome");
    expect(FIXED_SHORTCUTS.tuner.path).toBe("/practice/chromatic-tuner");
  });

  // HomeShortcutsPlugin.swift hands Capacitor https://practicelabmusic.com<path>, as a universal link.
  it("arrives as a link to the website and opens that path in the app", () => {
    for (const path of [
      FIXED_SHORTCUTS.metronome.path,
      FIXED_SHORTCUTS.tuner.path,
      "/t/abc123",
      "/templates/groove-pads",
    ])
      expect(appPathFor(`https://practicelabmusic.com${path}`)).toBe(path);
  });
});
