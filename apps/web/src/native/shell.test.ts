import { describe, expect, it, vi } from "vitest";

// The Capacitor plugins only matter inside the app; leavesApp is plain URL logic.
vi.mock("@capacitor/core", () => ({
  Capacitor: {},
  SystemBars: {},
  SystemBarsStyle: {},
}));
vi.mock("@capacitor/app", () => ({ App: {} }));
vi.mock("@capacitor/browser", () => ({ Browser: {} }));
vi.mock("@capacitor/haptics", () => ({ Haptics: {}, ImpactStyle: {} }));
vi.mock("@capacitor/splash-screen", () => ({ SplashScreen: {} }));
const { leavesApp } = await import("./shell");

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
