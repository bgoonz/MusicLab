import { describe, expect, it, vi } from "vitest";

const openUrl = vi.fn();
vi.mock("@capacitor/app-launcher", () => ({ AppLauncher: { openUrl } }));
const { APP_SETTINGS_URL, openAppSettings } = await import("./app-settings");

describe("opening the app's page in iOS Settings", () => {
  it("opens UIApplication.openSettingsURLString", async () => {
    openUrl.mockResolvedValueOnce({ completed: true });
    expect(await openAppSettings()).toBe(true);
    expect(openUrl).toHaveBeenCalledWith({ url: "app-settings:" });
    expect(APP_SETTINGS_URL).toBe("app-settings:");
  });

  it("answers false instead of throwing when it can't", async () => {
    openUrl.mockRejectedValueOnce(new Error("no"));
    expect(await openAppSettings()).toBe(false);
    openUrl.mockResolvedValueOnce({ completed: false });
    expect(await openAppSettings()).toBe(false);
  });
});
