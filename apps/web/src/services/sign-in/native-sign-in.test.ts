import { beforeEach, describe, expect, it, vi } from "vitest";

/** The app's sign-in (firebase-auth.ts with IS_NATIVE), with Firebase and the native plugin faked. */
const sdk = vi.hoisted(() => ({
  signInWithCredential: vi.fn(),
  reauthenticateWithCredential: vi.fn(async () => ({})),
  revokeAccessToken: vi.fn(async () => {}),
  deleteUser: vi.fn(async () => {}),
  updateProfile: vi.fn(async () => {}),
  signInWithPopup: vi.fn(),
  nativeCredential: vi.fn(),
}));

vi.mock("../../platform", () => ({ IS_NATIVE: true }));
vi.mock("../analytics/funnel", () => ({ reportFunnel: vi.fn() }));
vi.mock("../account/welcome-email", () => ({ requestWelcomeEmail: vi.fn() }));
vi.mock("./native-sign-in", () => ({ nativeCredential: sdk.nativeCredential }));
vi.mock("firebase/auth", () => ({
  GoogleAuthProvider: class {
    setCustomParameters() {}
  },
  browserLocalPersistence: {},
  browserSessionPersistence: {},
  browserPopupRedirectResolver: class {},
  indexedDBLocalPersistence: {},
  initializeAuth: vi.fn(() => ({})),
  connectAuthEmulator: vi.fn(),
  createUserWithEmailAndPassword: vi.fn(),
  signInWithEmailAndPassword: vi.fn(),
  getAdditionalUserInfo: (result: { isNewUser?: boolean }) => ({
    isNewUser: Boolean(result.isNewUser),
  }),
  onAuthStateChanged: vi.fn(),
  reauthenticateWithPopup: vi.fn(),
  signOut: vi.fn(async () => {}),
  signInWithCredential: sdk.signInWithCredential,
  reauthenticateWithCredential: sdk.reauthenticateWithCredential,
  revokeAccessToken: sdk.revokeAccessToken,
  deleteUser: sdk.deleteUser,
  updateProfile: sdk.updateProfile,
  signInWithPopup: sdk.signInWithPopup,
}));

const store = new Map<string, string>();
vi.stubGlobal("localStorage", {
  getItem: (key: string) => store.get(key) ?? null,
  setItem: (key: string, value: string) => void store.set(key, value),
  removeItem: (key: string) => void store.delete(key),
});

const { FirebaseAuthService, accountMethod } = await import("./firebase-auth");
const { setSignInChooser, chooseSignInMethod } =
  await import("./sign-in-method");
const { appleDisplayName, randomNonce, sha256Hex } =
  await vi.importActual<typeof import("./native-sign-in")>("./native-sign-in");

function fakeUser(
  providerId: string,
  lastSignIn = "Mon, 01 Jan 2024 00:00:00 GMT",
) {
  return {
    uid: "u1",
    displayName: null as string | null,
    email: "x@privaterelay.appleid.com",
    photoURL: null,
    providerData: [{ providerId }],
    metadata: {
      creationTime: "Mon, 01 Jan 2024 00:00:00 GMT",
      lastSignInTime: lastSignIn,
    },
    getIdToken: async () => "token",
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  setSignInChooser(null);
});

describe("sign-in in the app", () => {
  it("asks Apple or Google, then signs the web SDK in with the native token", async () => {
    const user = fakeUser("apple.com");
    sdk.nativeCredential.mockResolvedValue({
      credential: "apple-credential",
      authorizationCode: "code-1",
      displayName: "Ada Lovelace",
    });
    sdk.signInWithCredential.mockResolvedValue({ user, isNewUser: true });
    const chooser = vi.fn(async () => "apple" as const);
    setSignInChooser(chooser);
    const service = new FirebaseAuthService({ currentUser: user } as never);

    await service.signIn();

    expect(chooser).toHaveBeenCalledOnce();
    expect(sdk.nativeCredential).toHaveBeenCalledWith("apple");
    expect(sdk.signInWithCredential).toHaveBeenCalledWith(
      expect.anything(),
      "apple-credential",
    );
    // Apple shares the name once: it's kept on the account.
    expect(sdk.updateProfile).toHaveBeenCalledWith(user, {
      displayName: "Ada Lovelace",
    });
    expect(sdk.signInWithPopup).not.toHaveBeenCalled();
  });

  it("skips the choice when the caller names the method", async () => {
    const user = fakeUser("google.com");
    user.displayName = "Ada";
    sdk.nativeCredential.mockResolvedValue({ credential: "google-credential" });
    sdk.signInWithCredential.mockResolvedValue({ user });
    const chooser = vi.fn(async () => "apple" as const);
    setSignInChooser(chooser);
    const service = new FirebaseAuthService({ currentUser: user } as never);

    await service.signIn("google");

    expect(chooser).not.toHaveBeenCalled();
    expect(sdk.nativeCredential).toHaveBeenCalledWith("google");
    expect(sdk.updateProfile).not.toHaveBeenCalled();
  });

  it("closing the choice is a cancel, which says nothing", async () => {
    setSignInChooser(async () => null);
    const service = new FirebaseAuthService({ currentUser: null } as never);
    await expect(service.signIn()).rejects.toMatchObject({
      code: "auth/user-cancelled",
    });
    expect(sdk.nativeCredential).not.toHaveBeenCalled();
  });

  it("deleting an Apple account signs in with Apple again and revokes it", async () => {
    // Signed in just now: a Google account wouldn't ask again, an Apple one still does.
    const user = fakeUser("apple.com", new Date().toUTCString());
    sdk.nativeCredential.mockResolvedValue({
      credential: "apple-again",
      authorizationCode: "fresh-code",
    });
    const service = new FirebaseAuthService({ currentUser: user } as never);

    await service.confirmRecentSignIn();
    await service.deleteAccount();

    expect(sdk.nativeCredential).toHaveBeenCalledWith("apple");
    expect(sdk.reauthenticateWithCredential).toHaveBeenCalledWith(
      user,
      "apple-again",
    );
    expect(sdk.revokeAccessToken).toHaveBeenCalledWith(
      expect.anything(),
      "fresh-code",
    );
    expect(sdk.deleteUser).toHaveBeenCalledWith(user);
  });

  it("a revoke that fails doesn't stop the deletion", async () => {
    const user = fakeUser("apple.com");
    sdk.nativeCredential.mockResolvedValue({
      credential: "c",
      authorizationCode: "code",
    });
    sdk.revokeAccessToken.mockRejectedValueOnce(new Error("no Apple key"));
    const service = new FirebaseAuthService({ currentUser: user } as never);
    await service.confirmRecentSignIn();
    await service.deleteAccount();
    expect(sdk.deleteUser).toHaveBeenCalledWith(user);
  });

  it("a Google account signed in recently deletes without asking again", async () => {
    const user = fakeUser("google.com", new Date().toUTCString());
    const service = new FirebaseAuthService({ currentUser: user } as never);
    await service.confirmRecentSignIn();
    await service.deleteAccount();
    expect(sdk.nativeCredential).not.toHaveBeenCalled();
    expect(sdk.revokeAccessToken).not.toHaveBeenCalled();
    expect(sdk.deleteUser).toHaveBeenCalledWith(user);
  });
});

describe("accountMethod", () => {
  it("is Apple when the account has an Apple sign-in, Google otherwise", () => {
    expect(accountMethod(["apple.com"])).toBe("apple");
    expect(accountMethod(["google.com", "apple.com"])).toBe("apple");
    expect(accountMethod(["google.com"])).toBe("google");
    expect(accountMethod([])).toBe("google");
  });
});

describe("chooseSignInMethod", () => {
  it("is Google on the website, where there's nothing to choose", async () => {
    await expect(chooseSignInMethod(false)).resolves.toBe("google");
  });

  it("in the app, waits for the choice sheet when it hasn't loaded yet", async () => {
    const answer = chooseSignInMethod(true);
    setSignInChooser(async () => "apple");
    await expect(answer).resolves.toBe("apple");
  });
});

describe("native sign-in helpers", () => {
  it("makes a fresh 64-character hex nonce each time", () => {
    const a = randomNonce();
    expect(a).toMatch(/^[0-9a-f]{64}$/);
    expect(randomNonce()).not.toBe(a);
  });

  it("hashes the nonce with SHA-256, as Apple's token carries it", async () => {
    await expect(sha256Hex("abc")).resolves.toBe(
      "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad",
    );
  });

  it("joins Apple's name parts, or gives nothing", () => {
    expect(appleDisplayName("Ada", "Lovelace")).toBe("Ada Lovelace");
    expect(appleDisplayName(" Ada ", undefined)).toBe("Ada");
    expect(appleDisplayName(undefined, undefined)).toBeUndefined();
    expect(appleDisplayName("", " ")).toBeUndefined();
  });
});
