import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  DeferredAuthService,
  guestUser,
  opensPopupsOnlyOnClick,
  startsSignedIn,
  type AppUser,
} from "./auth";

describe("which browsers get the sign-in popup set up before the click", () => {
  const ua = {
    androidChrome:
      "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36",
    iphoneSafari:
      "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1",
    iphoneChrome:
      "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/131.0.6778.73 Mobile/15E148 Safari/604.1",
    macSafari:
      "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15",
    macChrome:
      "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
    windowsEdge:
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0",
    firefox:
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:133.0) Gecko/20100101 Firefox/133.0",
  };

  it("phones and Safari (which block a popup opened long after the tap)", () => {
    expect(opensPopupsOnlyOnClick(ua.androidChrome)).toBe(true);
    expect(opensPopupsOnlyOnClick(ua.iphoneSafari)).toBe(true);
    expect(opensPopupsOnlyOnClick(ua.iphoneChrome)).toBe(true);
    expect(opensPopupsOnlyOnClick(ua.macSafari)).toBe(true);
  });

  it("not desktop Chrome, Edge or Firefox", () => {
    expect(opensPopupsOnlyOnClick(ua.macChrome)).toBe(false);
    expect(opensPopupsOnlyOnClick(ua.windowsEdge)).toBe(false);
    expect(opensPopupsOnlyOnClick(ua.firefox)).toBe(false);
  });
});

const memory = (entries: Record<string, string> = {}) => {
  const map = new Map(Object.entries(entries));
  return {
    getItem: (key: string) => map.get(key) ?? null,
    setItem: (key: string, value: string) => void map.set(key, value),
    map,
  };
};

describe("loading Firebase Auth only when needed", () => {
  beforeEach(() => {
    vi.stubGlobal("localStorage", memory());
    vi.stubGlobal("window", new EventTarget());
  });
  afterEach(() => vi.unstubAllGlobals());

  it("loads Auth at startup on a device that was signed in, or from before the flag existed", () => {
    expect(startsSignedIn(memory({ "practice-lab:signed-in": "1" }))).toBe(
      true,
    );
    expect(startsSignedIn(memory({ "practice-lab:guest-id": "guest-1" }))).toBe(
      true,
    );
    expect(
      startsSignedIn(
        memory({
          "practice-lab:signed-in": "0",
          "practice-lab:guest-id": "guest-1",
        }),
      ),
    ).toBe(false);
  });

  it("marks a device that never opened the app as signed out", () => {
    const storage = memory();
    expect(startsSignedIn(storage)).toBe(false);
    expect(storage.map.get("practice-lab:signed-in")).toBe("0");
  });

  const fakeAuth = (user: AppUser) => {
    const listeners = new Set<(user: AppUser) => void>();
    let current = user;
    const auth = {
      canSignIn: true,
      ready: Promise.resolve(),
      isReady: () => true,
      currentUser: () => current,
      onChange: (listener: (user: AppUser) => void) => {
        listeners.add(listener);
        return () => listeners.delete(listener);
      },
      signIn: vi.fn(async () => {
        current = { id: "uid-1", name: "Ada", isGuest: false };
        for (const listener of listeners) listener(current);
      }),
      signOut: vi.fn(async () => {}),
      deleteAccount: vi.fn(async () => {}),
      confirmRecentSignIn: vi.fn(async () => {}),
      idToken: vi.fn(async () => (current.isGuest ? null : "token")),
      preparePopup: vi.fn(),
    };
    return auth;
  };
  const signedIn: AppUser = { id: "uid-1", name: "Ada", isGuest: false };

  it("waits for Auth before it's ready when the device was signed in", async () => {
    const load = vi.fn(async () => fakeAuth(signedIn));
    const service = new DeferredAuthService(load, true);
    expect(service.isReady()).toBe(false);
    await service.ready;
    expect(load).toHaveBeenCalledOnce();
    expect(service.currentUser()).toEqual(signedIn);
    expect(localStorage.getItem("practice-lab:signed-in")).toBe("1");
  });

  it("is the guest at once otherwise, and loads Auth to sign in", async () => {
    const auth = fakeAuth(guestUser());
    const load = vi.fn(async () => auth);
    const service = new DeferredAuthService(load, false);
    expect(service.isReady()).toBe(true);
    expect(service.currentUser().isGuest).toBe(true);
    expect(load).not.toHaveBeenCalled();

    const seen: AppUser[] = [];
    service.onChange((user) => seen.push(user));
    await service.signIn();
    expect(load).toHaveBeenCalledOnce();
    expect(auth.signIn).toHaveBeenCalledOnce();
    expect(service.currentUser()).toEqual(signedIn);
    expect(seen).toEqual([signedIn]);
    expect(await service.idToken()).toBe("token");
    expect(load).toHaveBeenCalledOnce();
  });

  it("loads Auth at the first tap and notices a sign-in from another tab", async () => {
    const load = vi.fn(async () => fakeAuth(signedIn));
    const service = new DeferredAuthService(load, false);
    const seen: AppUser[] = [];
    service.onChange((user) => seen.push(user));
    window.dispatchEvent(new Event("pointerdown"));
    await vi.waitFor(() => expect(seen).toEqual([signedIn]));
    window.dispatchEvent(new Event("pointerdown"));
    expect(load).toHaveBeenCalledOnce();
  });

  it("passes on a name that comes after the account, and nothing twice", async () => {
    let tell = (_: AppUser) => {};
    const auth = {
      ...fakeAuth({ ...signedIn, name: "xk2j4f9" }),
      onChange: (listener: (user: AppUser) => void) => {
        tell = listener;
        return () => {};
      },
    };
    const service = new DeferredAuthService(async () => auth, true);
    await service.ready;
    const seen: string[] = [];
    service.onChange((user) => seen.push(user.name));
    tell({ ...signedIn });
    tell({ ...signedIn });
    expect(seen).toEqual(["Ada"]);
    expect(service.currentUser().name).toBe("Ada");
  });

  it("tries again after Auth fails to load", async () => {
    const load = vi
      .fn()
      .mockRejectedValueOnce(new Error("offline"))
      .mockResolvedValue(fakeAuth(guestUser()));
    const service = new DeferredAuthService(load, false);
    await expect(service.signIn()).rejects.toThrow("offline");
    await service.signIn();
    expect(load).toHaveBeenCalledTimes(2);
  });
});

describe("with storage blocked (some privacy settings make localStorage throw)", () => {
  beforeEach(() => {
    Object.defineProperty(globalThis, "localStorage", {
      configurable: true,
      get() {
        throw new DOMException("The operation is insecure.", "SecurityError");
      },
    });
  });
  afterEach(() => {
    delete (globalThis as { localStorage?: unknown }).localStorage;
  });

  it("still starts: one guest for the whole page, and Auth loads at startup", () => {
    const guest = guestUser();
    expect(guest.isGuest).toBe(true);
    expect(guestUser().id).toBe(guest.id);
    expect(startsSignedIn()).toBe(true);
  });
});
