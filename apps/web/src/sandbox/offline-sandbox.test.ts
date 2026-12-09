import { describe, expect, it } from "vitest";
import {
  chooseSandboxOrigin,
  currentPlatform,
  offlineSandboxOrigin,
} from "./offline-sandbox";

const ORIGINS = JSON.stringify({
  $comment: "ignored",
  ios: "plsandbox://sandbox",
  android: "https://offline-sandbox.practicelabmusic.com",
});

describe("the sandbox inside the apps", () => {
  it("finds this platform's copy", () => {
    expect(offlineSandboxOrigin(ORIGINS, "ios")).toBe("plsandbox://sandbox");
    expect(offlineSandboxOrigin(ORIGINS, "android")).toBe(
      "https://offline-sandbox.practicelabmusic.com",
    );
    expect(offlineSandboxOrigin(ORIGINS, "web")).toBeNull();
    expect(offlineSandboxOrigin(undefined, "ios")).toBeNull();
    expect(offlineSandboxOrigin("not json", "ios")).toBeNull();
  });

  it("knows the platform from Capacitor's global", () => {
    expect(currentPlatform({})).toBe("web");
    expect(currentPlatform({ Capacitor: { getPlatform: () => "ios" } })).toBe(
      "ios",
    );
    expect(
      currentPlatform({ Capacitor: { getPlatform: () => "android" } }),
    ).toBe("android");
    expect(currentPlatform({ Capacitor: { getPlatform: () => "web" } })).toBe(
      "web",
    );
  });

  it("uses the live sandbox online and the copy offline", () => {
    const base = {
      live: "https://live.example",
      offline: "plsandbox://sandbox",
    };
    expect(
      chooseSandboxOrigin({ ...base, online: true, liveFailed: false }),
    ).toBe("https://live.example");
    expect(
      chooseSandboxOrigin({ ...base, online: false, liveFailed: false }),
    ).toBe("plsandbox://sandbox");
    expect(
      chooseSandboxOrigin({ ...base, online: true, liveFailed: true }),
    ).toBe("plsandbox://sandbox");
  });

  it("leaves the website on the live sandbox", () => {
    expect(
      chooseSandboxOrigin({
        live: "https://live.example",
        offline: null,
        online: false,
        liveFailed: true,
      }),
    ).toBe("https://live.example");
  });
});
