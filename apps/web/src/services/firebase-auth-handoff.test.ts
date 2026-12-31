import { describe, expect, it, vi } from "vitest";

/** Sign-in links from the app on the website (firebase-auth.ts signInWithHandoff), Firebase faked. */
const sdk = vi.hoisted(() => ({
  signInWithCustomToken: vi.fn(async () => ({})),
  stopWaiting: vi.fn(),
  beforeAuthStateChanged: vi.fn(),
}));

vi.mock("../platform", () => ({ IS_NATIVE: false }));
vi.mock("./funnel", () => ({ reportFunnel: vi.fn() }));
vi.mock("./welcome-email", () => ({ requestWelcomeEmail: vi.fn() }));
vi.mock("firebase/auth", () => ({
  GoogleAuthProvider: class {},
  browserLocalPersistence: {},
  browserSessionPersistence: {},
  browserPopupRedirectResolver: class {},
  indexedDBLocalPersistence: {},
  initializeAuth: vi.fn(() => ({})),
  connectAuthEmulator: vi.fn(),
  // Firebase tells who is signed in once, at once.
  onAuthStateChanged: (
    auth: { currentUser: unknown },
    listener: (user: unknown) => void,
  ) => listener(auth.currentUser),
  signInWithCustomToken: sdk.signInWithCustomToken,
  beforeAuthStateChanged: sdk.beforeAuthStateChanged,
}));

const store = new Map<string, string>();
vi.stubGlobal("localStorage", {
  getItem: (key: string) => store.get(key) ?? null,
  setItem: (key: string, value: string) => void store.set(key, value),
  removeItem: (key: string) => void store.delete(key),
});

const { FirebaseAuthService } = await import("./firebase-auth");

function customToken(uid: string) {
  return `h.${btoa(JSON.stringify({ uid })).replace(/=+$/, "")}.s`;
}

function user(uid: string, displayName: string) {
  return {
    uid,
    displayName,
    email: null,
    photoURL: null,
    metadata: {},
    providerData: [],
  };
}

describe("FirebaseAuthService.signInWithHandoff", () => {
  it("signs a signed-out browser in without asking", async () => {
    sdk.signInWithCustomToken.mockClear();
    const auth = { currentUser: null };
    const service = new FirebaseAuthService(auth as never);
    const ask = vi.fn(() => true);
    expect(await service.signInWithHandoff(customToken("u1"), ask)).toBe(
      "signed_in",
    );
    expect(ask).not.toHaveBeenCalled();
    expect(sdk.signInWithCustomToken).toHaveBeenCalledWith(
      auth,
      customToken("u1"),
    );
  });

  it("does nothing when the browser is already that account", async () => {
    sdk.signInWithCustomToken.mockClear();
    const service = new FirebaseAuthService({
      currentUser: user("u1", "Ada"),
    } as never);
    const ask = vi.fn(() => true);
    expect(await service.signInWithHandoff(customToken("u1"), ask)).toBe(
      "already",
    );
    expect(ask).not.toHaveBeenCalled();
    expect(sdk.signInWithCustomToken).not.toHaveBeenCalled();
  });

  it("asks before switching from another account, and stays on a no", async () => {
    sdk.signInWithCustomToken.mockClear();
    const service = new FirebaseAuthService({
      currentUser: user("u2", "Grace"),
    } as never);
    const no = vi.fn(() => false);
    expect(await service.signInWithHandoff(customToken("u1"), no)).toBe(
      "stayed",
    );
    expect(no).toHaveBeenCalledWith(
      expect.objectContaining({ id: "u2", name: "Grace" }),
    );
    expect(sdk.signInWithCustomToken).not.toHaveBeenCalled();

    const yes = vi.fn(async () => true);
    expect(await service.signInWithHandoff(customToken("u1"), yes)).toBe(
      "signed_in",
    );
    expect(sdk.signInWithCustomToken).toHaveBeenCalledTimes(1);
  });

  it("lets the account that leaves finish before the other takes its place, and only then", async () => {
    let finish = async () => {};
    sdk.beforeAuthStateChanged.mockImplementation(
      (_auth: unknown, callback: () => Promise<void>) => {
        finish = callback;
        return sdk.stopWaiting;
      },
    );
    const leaving = vi.fn(async () => {});
    const service = new FirebaseAuthService({
      currentUser: user("u2", "Grace"),
    } as never);
    sdk.signInWithCustomToken.mockImplementationOnce(async () => {
      expect(leaving).not.toHaveBeenCalled();
      await finish();
      return {};
    });
    await service.signInWithHandoff(customToken("u1"), () => true, leaving);
    expect(leaving).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ id: "u2" }),
    );
    expect(sdk.stopWaiting).toHaveBeenCalledOnce();

    // A sign-in that fails leaves things as they were.
    sdk.signInWithCustomToken.mockRejectedValueOnce(new Error("offline"));
    await expect(
      service.signInWithHandoff(customToken("u1"), () => true, leaving),
    ).rejects.toThrow("offline");
    expect(leaving).toHaveBeenCalledOnce();
    expect(sdk.stopWaiting).toHaveBeenCalledTimes(2);
  });
});
