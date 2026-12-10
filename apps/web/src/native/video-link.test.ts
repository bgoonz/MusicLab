import { beforeEach, describe, expect, it, vi } from "vitest";

const openUrl = vi.fn();
const openSheet = vi.fn();
vi.mock("@capacitor/app-launcher", () => ({ AppLauncher: { openUrl } }));
vi.mock("@capacitor/browser", () => ({ Browser: { open: openSheet } }));
const { openVideoLink } = await import("./video-link");

const url = "https://www.youtube.com/watch?v=M7lc1UVf-VE";

describe("video links in the app", () => {
  beforeEach(() => vi.resetAllMocks());

  it("hands the link to the system", async () => {
    openUrl.mockResolvedValue({ completed: true });
    await openVideoLink(url);
    expect(openUrl).toHaveBeenCalledWith({ url });
    expect(openSheet).not.toHaveBeenCalled();
  });

  it("uses the browser sheet when the system can't open it", async () => {
    openUrl.mockResolvedValueOnce({ completed: false });
    openUrl.mockRejectedValueOnce(new Error("not available"));
    await openVideoLink(url);
    await openVideoLink(url);
    expect(openSheet).toHaveBeenCalledTimes(2);
    expect(openSheet).toHaveBeenCalledWith({
      url,
      presentationStyle: "popover",
    });
  });
});

describe("the iOS app's own OpenLink plugin", () => {
  const deps = (opened: "app" | "browser" | "none" | Error) => {
    const open = vi.fn(async () => {
      if (opened instanceof Error) throw opened;
      return { opened };
    });
    const appLauncher = { openUrl: vi.fn(async () => ({ completed: true })) };
    const browser = { open: vi.fn(async () => {}) };
    return { openLink: { open }, appLauncher, browser, open };
  };

  // Bryan, 10 December: so iOS shows "◀ Practice Lab" in the YouTube app.
  it("hands the link to iOS itself, and nothing else runs", async () => {
    const d = deps("app");
    expect(await openVideoLink(url, d)).toBe("app");
    expect(d.open).toHaveBeenCalledWith({ url });
    expect(d.appLauncher.openUrl).not.toHaveBeenCalled();
    expect(d.browser.open).not.toHaveBeenCalled();
  });

  it("counts Safari as opened (no YouTube app)", async () => {
    const d = deps("browser");
    expect(await openVideoLink(url, d)).toBe("browser");
    expect(d.appLauncher.openUrl).not.toHaveBeenCalled();
  });

  it("falls back to App Launcher when the plugin fails or opens nothing", async () => {
    for (const result of ["none", new Error("UNIMPLEMENTED")] as const) {
      const d = deps(result);
      expect(await openVideoLink(url, d)).toBe("app");
      expect(d.appLauncher.openUrl).toHaveBeenCalledWith({ url });
      expect(d.browser.open).not.toHaveBeenCalled();
    }
  });

  it("uses App Launcher where there's no plugin (Android)", async () => {
    const d = { ...deps("app"), openLink: null };
    expect(await openVideoLink(url, d)).toBe("app");
    expect(d.open).not.toHaveBeenCalled();
    expect(d.appLauncher.openUrl).toHaveBeenCalledWith({ url });
  });
});
