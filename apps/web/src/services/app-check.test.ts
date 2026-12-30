import type { FirebaseApp } from "firebase/app";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const sdk = vi.hoisted(() => ({
  initializeAppCheck: vi.fn(),
  getLimitedUseToken: vi.fn(),
  loads: 0,
}));

vi.mock("firebase/app-check", () => {
  sdk.loads++;
  return {
    initializeAppCheck: (...args: unknown[]) => sdk.initializeAppCheck(...args),
    getLimitedUseToken: (...args: unknown[]) => sdk.getLimitedUseToken(...args),
    ReCaptchaEnterpriseProvider: class {
      constructor(readonly siteKey: string) {}
    },
  };
});

const app = { name: "[DEFAULT]" } as unknown as FirebaseApp;
const instance = { id: "app-check" };
const HEADER = { "X-Firebase-AppCheck": "token-1" };

/** A fresh copy of the module (it keeps the started instance), with Firebase set up. */
async function appCheck(withApp = true) {
  vi.resetModules();
  const module = await import("./app-check");
  if (withApp) module.setAppCheckApp(async () => app);
  return module;
}

describe("App Check on demand", () => {
  beforeEach(() => {
    vi.stubEnv("VITE_APP_CHECK_SITE_KEY", "site-key");
    sdk.initializeAppCheck.mockReset().mockReturnValue(instance);
    sdk.getLimitedUseToken.mockReset().mockResolvedValue({ token: "token-1" });
    sdk.loads = 0;
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.useRealTimers();
  });

  it("loads nothing at startup: no SDK, no reCAPTCHA, until a request needs a token", async () => {
    await appCheck();
    expect(sdk.loads).toBe(0);
    expect(sdk.initializeAppCheck).not.toHaveBeenCalled();
  });

  it("starts once for every caller at the same time, and each request gets the header", async () => {
    const { appCheckHeaders } = await appCheck();
    const results = await Promise.all([
      appCheckHeaders(),
      appCheckHeaders(),
      appCheckHeaders(),
    ]);
    expect(results).toEqual([HEADER, HEADER, HEADER]);
    expect(sdk.initializeAppCheck).toHaveBeenCalledTimes(1);
    const [calledApp, options] = sdk.initializeAppCheck.mock.calls[0]!;
    expect(calledApp).toBe(app);
    expect(options).toMatchObject({
      provider: { siteKey: "site-key" },
      isTokenAutoRefreshEnabled: false,
    });
    expect(await appCheckHeaders()).toEqual(HEADER);
    expect(sdk.initializeAppCheck).toHaveBeenCalledTimes(1);
  });

  it("gives every request its own limited-use token, never one used before (E1)", async () => {
    let n = 0;
    sdk.getLimitedUseToken.mockImplementation(async () => ({
      token: `token-${++n}`,
    }));
    const { appCheckHeaders } = await appCheck();
    expect(await appCheckHeaders()).toEqual({
      "X-Firebase-AppCheck": "token-1",
    });
    expect(await appCheckHeaders()).toEqual({
      "X-Firebase-AppCheck": "token-2",
    });
    expect(sdk.getLimitedUseToken).toHaveBeenCalledWith(instance);
  });

  it("retries a start that failed, within the same request", async () => {
    sdk.initializeAppCheck.mockImplementationOnce(() => {
      throw new Error("reCAPTCHA blocked");
    });
    const { appCheckHeaders } = await appCheck();
    expect(await appCheckHeaders()).toEqual(HEADER);
    expect(sdk.initializeAppCheck).toHaveBeenCalledTimes(2);
  });

  it("retries a token that failed (a passing network error)", async () => {
    sdk.getLimitedUseToken.mockRejectedValueOnce(new Error("fetch failed"));
    const { appCheckHeaders } = await appCheck();
    expect(await appCheckHeaders()).toEqual(HEADER);
    expect(sdk.getLimitedUseToken).toHaveBeenCalledTimes(2);
  });

  it("after a failed retry sends no header (the Worker then asks to reload), and the next request starts again", async () => {
    sdk.initializeAppCheck.mockImplementation(() => {
      throw new Error("offline");
    });
    const { appCheckHeaders } = await appCheck();
    expect(await appCheckHeaders()).toEqual({});
    expect(sdk.initializeAppCheck).toHaveBeenCalledTimes(2);
    sdk.initializeAppCheck.mockReset().mockReturnValue(instance);
    expect(await appCheckHeaders()).toEqual(HEADER);
  });

  it("gives up waiting for a token after 15 seconds", async () => {
    vi.useFakeTimers();
    sdk.getLimitedUseToken.mockReturnValue(new Promise(() => {}));
    const { appCheckHeaders } = await appCheck();
    const result = appCheckHeaders();
    await vi.advanceTimersByTimeAsync(15_000);
    expect(await result).toEqual({});
  });

  it("sends no header and loads nothing when App Check isn't set up", async () => {
    vi.stubEnv("VITE_APP_CHECK_SITE_KEY", "");
    const off = await appCheck();
    expect(await off.appCheckHeaders()).toEqual({});
    vi.stubEnv("VITE_APP_CHECK_SITE_KEY", "site-key");
    const noFirebase = await appCheck(false);
    expect(await noFirebase.appCheckHeaders()).toEqual({});
    expect(sdk.initializeAppCheck).not.toHaveBeenCalled();
  });

  it("warming starts App Check ahead of the request, and spends no token", async () => {
    const { appCheckHeaders, warmAppCheck } = await appCheck();
    warmAppCheck();
    await vi.waitFor(() =>
      expect(sdk.initializeAppCheck).toHaveBeenCalledTimes(1),
    );
    expect(sdk.getLimitedUseToken).not.toHaveBeenCalled();
    expect(await appCheckHeaders()).toEqual(HEADER);
    expect(sdk.initializeAppCheck).toHaveBeenCalledTimes(1);
  });
});
