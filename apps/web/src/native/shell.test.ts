import { describe, expect, it, vi } from "vitest";

// The Capacitor plugins only matter inside the app; leavesApp is plain URL logic.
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
const { appPathFor, leavesApp } = await import("./shell");

describe("links in the app", () => {
  it("keeps the app's own pages in the app", () => {
    expect(leavesApp("/community", "capacitor://localhost")).toBe(false);
    expect(leavesApp("https://localhost/templates", "https://localhost")).toBe(
      false,
    );
  });

  it("opens other sites, and the website itself, in the browser sheet", () => {
    expect(
      leavesApp(
        "https://practicelabmusic.com/live/abc",
        "capacitor://localhost",
      ),
    ).toBe(true);
    expect(
      leavesApp("https://www.youtube.com/watch?v=x", "https://localhost"),
    ).toBe(true);
  });

  it("leaves mail and other non-web links to the system", () => {
    expect(leavesApp("mailto:hello@example.com", "capacitor://localhost")).toBe(
      false,
    );
  });
});

describe("links that open the app", () => {
  it("opens the website's pages in the app, keeping the query and hash", () => {
    expect(appPathFor("https://practicelabmusic.com/community/abc")).toBe(
      "/community/abc",
    );
    expect(
      appPathFor("https://www.practicelabmusic.com/practice/x?tempo=90#top"),
    ).toBe("/practice/x?tempo=90#top");
    expect(appPathFor("https://practicelabmusic.com")).toBe("/");
  });

  it("ignores anything else", () => {
    expect(appPathFor("https://example.com/community/abc")).toBeNull();
    expect(appPathFor("http://practicelabmusic.com/community/abc")).toBeNull();
    expect(appPathFor("file:///private/var/song.mid")).toBeNull();
    expect(appPathFor("not a url")).toBeNull();
  });
});
