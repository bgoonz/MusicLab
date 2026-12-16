import { describe, expect, it } from "vitest";
import {
  sandboxPage,
  chooseSandboxOrigin,
  currentPlatform,
  forgetLiveSandboxFailure,
  forgetLiveSandboxFailureWhenOnline,
  liveSandboxFailedThisSession,
  offlineSandboxOrigin,
  rememberLiveSandboxFailed,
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

// M-7 of professionalization pass 3: each tool waited 8 s for the live sandbox, every visit.
describe("a live sandbox that didn't start", () => {
  it("is remembered for the session, so the next tool goes straight to the copy", () => {
    forgetLiveSandboxFailure();
    expect(liveSandboxFailedThisSession()).toBe(false);
    rememberLiveSandboxFailed();
    expect(liveSandboxFailedThisSession()).toBe(true);
    expect(
      chooseSandboxOrigin({
        live: "https://live.example",
        offline: "plsandbox://sandbox",
        online: true,
        liveFailed: liveSandboxFailedThisSession(),
      }),
    ).toBe("plsandbox://sandbox");
    forgetLiveSandboxFailure();
  });

  it("is forgotten when the device comes back online", () => {
    const target = new EventTarget();
    forgetLiveSandboxFailureWhenOnline(target);
    rememberLiveSandboxFailed();
    target.dispatchEvent(new Event("offline"));
    expect(liveSandboxFailedThisSession()).toBe(true);
    target.dispatchEvent(new Event("online"));
    expect(liveSandboxFailedThisSession()).toBe(false);
  });
});

describe("the page a tool runs on (S-8)", () => {
  it("asks the live sandbox for /run, saving the redirect from run.html", () => {
    expect(sandboxPage("https://practice-lab-sandbox.pages.dev", null)).toBe(
      "/run",
    );
  });

  it("keeps run.html for the apps' bundled copies and the local sandbox", () => {
    expect(sandboxPage("plsandbox://sandbox", "plsandbox://sandbox")).toBe(
      "/run.html",
    );
    expect(
      sandboxPage(
        "https://offline-sandbox.practicelabmusic.com",
        "https://offline-sandbox.practicelabmusic.com",
      ),
    ).toBe("/run.html");
    expect(sandboxPage("http://127.0.0.1:5174", null)).toBe("/run.html");
  });
});
