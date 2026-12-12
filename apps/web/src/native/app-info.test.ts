import { describe, expect, it, vi } from "vitest";

vi.mock("@capacitor/core", () => ({ Capacitor: {} }));
vi.mock("@capacitor/app", () => ({ App: {} }));
const { appInfo } = await import("./app-info");

describe("the installed app's version", () => {
  it("reads the version, build and platform", async () => {
    expect(
      await appInfo({
        getInfo: async () => ({
          name: "Practice Lab Music",
          version: "1.0",
          build: "29",
        }),
        platform: () => "ios",
      }),
    ).toEqual({
      name: "Practice Lab Music",
      version: "1.0",
      build: "29",
      platform: "ios",
    });
  });

  it("is null on the web, without a version, or when the plugin fails", async () => {
    const getInfo = vi.fn(async () => ({
      name: "",
      version: "1.0",
      build: "",
    }));
    expect(await appInfo({ getInfo, platform: () => "web" })).toBeNull();
    expect(getInfo).not.toHaveBeenCalled();
    expect(
      await appInfo({
        getInfo: async () => ({ name: "", version: "", build: "" }),
        platform: () => "android",
      }),
    ).toBeNull();
    expect(
      await appInfo({
        getInfo: () => Promise.reject(new Error("UNIMPLEMENTED")),
        platform: () => "ios",
      }),
    ).toBeNull();
    expect(
      await appInfo({
        getInfo: async () => ({ name: "", version: "1.0", build: "" }),
        platform: () => {
          throw new Error("no bridge");
        },
      }),
    ).toBeNull();
  });
});
