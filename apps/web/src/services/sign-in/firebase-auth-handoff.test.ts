import { describe, expect, it, vi } from "vitest";

/** Sign-in links from the app on the website (firebase-auth.ts signInWithHandoff), Firebase faked. */
const sdk = vi.hoisted(() => ({
  signInWithCustomToken: vi.fn(async () => ({})),
  reauthenticateWithPopup: vi.fn(async () => ({})),
}));

vi.mock("../../platform", () => ({ IS_NATIVE: false }));
vi.mock("../analytics/funnel", () => ({ reportFunnel: vi.fn() }));
vi.mock("../account/welcome-email", () => ({ requestWelcomeEmail: vi.fn() }));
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
  reauthenticateWithPopup: sdk.reauthenticateWithPopup,
}));

const store = new Map<string, string>();
vi.stubGlobal("localStorage", {
  getItem: (key: string) => store.get(key) ?? null,
  setItem: (key: string, value: string) => void store.set(key, value),
  removeItem: (key: string) => void store.delete(key),
});

const { FirebaseAuthService } = await import("./firebase-auth");
const { AppleAccountError } = await import("./sign-in-method");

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

describe("a recent sign-in, on a browser a sign-in link signed in", () => {
  const linked = (providerId: string, signInProvider = "custom") => ({
    ...user("u1", "Ada"),
    metadata: { lastSignInTime: new Date().toUTCString() },
    providerData: [{ providerId }],
    getIdTokenResult: async () => ({
      authTime: new Date().toUTCString(),
      signInProvider,
    }),
  });

  it("asks a moment after the link, and not again once signed in", async () => {
    sdk.reauthenticateWithPopup.mockClear();
    const auth: { currentUser: unknown } = { currentUser: null };
    const service = new FirebaseAuthService(auth as never);
    await service.signInWithHandoff(customToken("u1"), () => true);
    auth.currentUser = linked("google.com");
    await service.confirmRecentSignIn();
    expect(sdk.reauthenticateWithPopup).toHaveBeenCalledTimes(1);
    await service.confirmRecentSignIn();
    expect(sdk.reauthenticateWithPopup).toHaveBeenCalledTimes(1);
  });

  it("knows it from the token after the page was loaded again", async () => {
    sdk.reauthenticateWithPopup.mockClear();
    const confirm = async (current: unknown) => {
      const service = new FirebaseAuthService({
        currentUser: current,
      } as never);
      service.preparePopup();
      await new Promise((resolve) => setTimeout(resolve, 0));
      await service.confirmRecentSignIn();
    };
    await confirm(linked("google.com", "google.com"));
    expect(sdk.reauthenticateWithPopup).not.toHaveBeenCalled();
    await confirm(linked("google.com"));
    expect(sdk.reauthenticateWithPopup).toHaveBeenCalledTimes(1);
  });

  it("goes by the link's age for an account that can't sign in again here", async () => {
    sdk.reauthenticateWithPopup.mockClear();
    const auth: { currentUser: unknown } = { currentUser: null };
    const service = new FirebaseAuthService(auth as never);
    await service.signInWithHandoff(customToken("u1"), () => true);
    auth.currentUser = linked("apple.com");
    await service.confirmRecentSignIn();
    expect(sdk.reauthenticateWithPopup).not.toHaveBeenCalled();
  });

  it("doesn't ask Google about an account made with Apple", async () => {
    sdk.reauthenticateWithPopup.mockClear();
    const service = new FirebaseAuthService({
      currentUser: {
        ...linked("apple.com"),
        metadata: { lastSignInTime: "Mon, 01 Jan 2024 00:00:00 GMT" },
      },
    } as never);
    await expect(service.confirmRecentSignIn()).rejects.toBeInstanceOf(
      AppleAccountError,
    );
    expect(sdk.reauthenticateWithPopup).not.toHaveBeenCalled();
  });
});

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
});
