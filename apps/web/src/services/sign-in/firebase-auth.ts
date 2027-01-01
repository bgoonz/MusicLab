import { withRetry } from "@practice-lab/protocol";
import type { FirebaseApp } from "firebase/app";
import {
  GoogleAuthProvider,
  browserLocalPersistence,
  browserPopupRedirectResolver,
  browserSessionPersistence,
  connectAuthEmulator,
  createUserWithEmailAndPassword,
  deleteUser,
  getAdditionalUserInfo,
  indexedDBLocalPersistence,
  initializeAuth,
  onAuthStateChanged,
  reauthenticateWithCredential,
  reauthenticateWithPopup,
  revokeAccessToken,
  signInWithCredential,
  signInWithCustomToken,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type Auth,
  type PopupRedirectResolver,
  type User,
  type UserCredential,
} from "firebase/auth";
import { IS_NATIVE } from "../../platform";
import {
  guestUser,
  opensPopupsOnlyOnClick,
  type AppUser,
  type HandoffResult,
  type LoadedAuth,
} from "./auth";
import { customTokenUid } from "./sign-in-handoff";
import { reportFunnel } from "../analytics/funnel";
import {
  chooseSignInMethod,
  signInCancelled,
  type SignInMethod,
  AppleAccountError,
} from "./sign-in-method";
import { requestWelcomeEmail } from "../account/welcome-email";
import { forgetLastOpened } from "../tools/recent";

/** The app's sign-in (native-sign-in.ts). The website build never loads it (its chunk is emitted but nothing imports it). */
const nativeSignIn = () => import("./native-sign-in");

/** How an account signs in, from its first provider: Apple or Google (the website has only Google). */
export function accountMethod(providerIds: readonly string[]): SignInMethod {
  return providerIds.some((id) => id === "apple.com") ? "apple" : "google";
}

/**
 * Firebase Auth and Google sign-in, in their own chunk: loaded by DeferredAuthService (auth.ts) at
 * startup only on a device that was signed in, otherwise at the first tap or when sign-in is needed.
 */
export function startFirebaseAuth(app: FirebaseApp, emulators: string | null) {
  // getAuth() would also set up the sign-in popup, which loads Google's iframe and scripts on every
  // visit. The same storage, without the popup: sign-in passes it in when someone signs in.
  const auth = initializeAuth(app, {
    persistence: [
      indexedDBLocalPersistence,
      browserLocalPersistence,
      browserSessionPersistence,
    ],
  });
  if (emulators)
    connectAuthEmulator(auth, `http://${emulators}:9099`, {
      disableWarnings: true,
    });
  return {
    service: new FirebaseAuthService(auth),
    /** The live-lesson browser tests only (emulators): sign in as a made-up person. */
    async testSignIn(email: string) {
      const password = "emulator-only";
      await signInWithEmailAndPassword(auth, email, password).catch(() =>
        createUserWithEmailAndPassword(auth, email, password),
      );
    },
  };
}

/** Firebase's "recent sign-in" window is about 5 minutes; 1 leaves 4 for the deleting itself. */
export const RECENT_SIGN_IN_MS = 60_000;

/** Whether a sign-in at `lastSignInTime` (Firebase's metadata string) is recent enough to delete the account. */
export function signedInRecently(
  lastSignInTime: string | undefined,
  now: number,
): boolean {
  const at = lastSignInTime ? Date.parse(lastSignInTime) : NaN;
  return Number.isFinite(at) && now - at >= 0 && now - at < RECENT_SIGN_IN_MS;
}

function toAppUser(user: User): AppUser {
  return {
    id: user.uid,
    name: user.displayName || user.email?.split("@")[0] || "You",
    email: user.email ?? undefined,
    photoUrl: user.photoURL ?? undefined,
    isGuest: false,
    returning: returningSignIn(
      user.metadata.creationTime,
      user.metadata.lastSignInTime,
      Date.now(),
    ),
  };
}

/** How long after making an account someone counts as coming back, even if they never signed out. */
export const RETURNING_AFTER_MS = 24 * 60 * 60 * 1000;

/**
 * Whether the person has come back: this sign-in came after the one that created the account
 * (Firebase's metadata strings), or the account is at least a day old (people who stay signed in).
 */
export function returningSignIn(
  creationTime: string | undefined,
  lastSignInTime: string | undefined,
  now?: number,
): boolean {
  const created = creationTime ? Date.parse(creationTime) : NaN;
  const last = lastSignInTime ? Date.parse(lastSignInTime) : NaN;
  if (!Number.isFinite(created)) return false;
  if (now !== undefined && now - created >= RETURNING_AFTER_MS) return true;
  // Both are second-precision; the first sign-in records the same second (or one later) for both.
  return Number.isFinite(last) && last - created > 1_000;
}

type Resolver = { _initialize?: (auth: Auth) => Promise<unknown> };
let popupResolver: PopupRedirectResolver | null = null;
let sharedResolver: Resolver | null = null;

/**
 * Firebase's browser popup resolver, as a class whose every instance is the same one. Firebase makes
 * its own instance from the class it's given (`new`), so this one can be set up before the click and
 * the click then uses it, iframe loaded. Made on first use: the class doesn't exist outside a browser.
 */
function sharedPopupResolver(): PopupRedirectResolver {
  if (!popupResolver) {
    const Base = browserPopupRedirectResolver as unknown as new () => Resolver;
    popupResolver = class extends Base {
      constructor() {
        super();
        return (sharedResolver ??= this);
      }
    } as unknown as PopupRedirectResolver;
  }
  return popupResolver;
}

/**
 * Firebase Auth with Google sign-in (and Sign in with Apple in the app); the local guest while signed out.
 *
 * Auth is created with initializeAuth() and no popup resolver (startFirebaseAuth), so restoring
 * who's signed in reads the device's storage and nothing else: no Google iframe, scripts or
 * project-config request on a visit. The popup's resolver is passed in when signing in. On phones
 * and Safari, which block a popup that opens long after the tap, the popup is set up in the
 * background at the first tap or key press while signed out, instead of at startup.
 *
 * In the app there is no popup: the app's plugin shows Apple's or Google's sign-in sheet and the web
 * SDK signs in with the ID token it returns (native-sign-in.ts, docs/plans/phone-apps/capacitor-app.md#sign-in).
 */
export class FirebaseAuthService implements LoadedAuth {
  readonly canSignIn = true;
  readonly ready: Promise<void>;
  #ready = false;
  #user: AppUser = guestUser();
  #listeners = new Set<(user: AppUser) => void>();
  #popupReady: Promise<unknown> | null = null;
  /** Apple's one-time code from the latest Apple sign-in in the app, for revoking it on deletion. */
  #appleCode: string | undefined;
  /**
   * When this browser's own sign-in was made. The account's lastSignInTime may be another device's. `link`: by a
   * sign-in link from the app, where nobody signed in, so it is never a recent one.
   */
  #signedInHere: { uid: string; at: string; link?: boolean } | undefined;

  constructor(private readonly auth: Auth) {
    let resolveReady!: () => void;
    this.ready = new Promise((resolve) => {
      resolveReady = resolve;
    });
    onAuthStateChanged(auth, (user) => {
      this.#user = user ? toAppUser(user) : guestUser();
      this.#ready = true;
      resolveReady();
      for (const listener of this.#listeners) listener(this.#user);
    });
    if (
      !IS_NATIVE &&
      typeof window !== "undefined" &&
      opensPopupsOnlyOnClick(navigator.userAgent)
    ) {
      const early = () => {
        window.removeEventListener("pointerdown", early, true);
        window.removeEventListener("keydown", early, true);
        if (this.#user.isGuest) this.preparePopup();
      };
      window.addEventListener("pointerdown", early, {
        capture: true,
        passive: true,
      });
      window.addEventListener("keydown", early, {
        capture: true,
        passive: true,
      });
    }
  }

  isReady() {
    return this.#ready;
  }

  /**
   * Load the sign-in popup's helper iframe (Google's scripts) ahead of the click. Uses the resolver's
   * internal set-up method, the one Firebase calls at startup; if a Firebase update renames it, this
   * does nothing and the popup sets itself up on the click as before.
   */
  preparePopup() {
    const user = this.auth.currentUser;
    if (user && this.#signedInHere?.uid !== user.uid)
      void user
        .getIdTokenResult()
        .then(({ authTime, signInProvider }) => {
          // Not over a sign-in made again meanwhile.
          if (this.#signedInHere?.uid !== user.uid)
            this.#signedInHere = {
              uid: user.uid,
              at: authTime,
              link: signInProvider === "custom",
            };
        })
        .catch(() => {});
    if (IS_NATIVE || this.#popupReady) return;
    const Resolver = sharedPopupResolver() as unknown as new () => Resolver;
    const resolver = new Resolver();
    if (typeof resolver._initialize !== "function") return;
    this.#popupReady = resolver._initialize(this.auth).catch(() => {
      this.#popupReady = null;
    });
  }

  currentUser() {
    return this.#user;
  }

  onChange(listener: (user: AppUser) => void) {
    this.#listeners.add(listener);
    return () => {
      this.#listeners.delete(listener);
    };
  }

  async signIn(method?: SignInMethod) {
    if (IS_NATIVE) return this.#signInNative(method);
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: "select_account" });
    const result = await signInWithPopup(
      this.auth,
      provider,
      sharedPopupResolver(),
    );
    this.#signedIn(result, "google");
  }

  /** The app: ask Apple or Google (unless the caller chose), then sign the web SDK in with the token. */
  async #signInNative(method?: SignInMethod) {
    const chosen = method ?? (await chooseSignInMethod());
    if (!chosen) throw signInCancelled();
    const got = await (await nativeSignIn()).nativeCredential(chosen);
    const result = await signInWithCredential(this.auth, got.credential);
    if (chosen === "apple") this.#appleCode = got.authorizationCode;
    // Apple shares the name only the first time, and its token has none: keep it on the account.
    if (got.displayName && !result.user.displayName) {
      await updateProfile(result.user, {
        displayName: got.displayName,
      }).catch(() => {});
      this.#user = toAppUser(result.user);
      for (const listener of this.#listeners) listener(this.#user);
    }
    this.#signedIn(result, chosen);
  }

  #signedIn(result: UserCredential, method: SignInMethod) {
    const isNewUser = Boolean(getAdditionalUserInfo(result)?.isNewUser);
    reportFunnel(isNewUser ? "sign_up" : "login", { method });
    // A new account: ask the Worker for the welcome email (sent once, never blocks sign-in).
    if (isNewUser) void requestWelcomeEmail(() => result.user.getIdToken());
  }

  /**
   * A sign-in link from the app (services/sign-in/sign-in-handoff.ts, docs/plans/phone-apps/app-to-web-sign-in.md). The
   * account already here is never replaced without a yes from `ask`.
   */
  async signInWithHandoff(
    customToken: string,
    ask: (current: AppUser) => boolean | Promise<boolean>,
  ): Promise<HandoffResult> {
    await this.ready;
    const current = this.auth.currentUser;
    const uid = customTokenUid(customToken);
    if (current) {
      if (current.uid === uid) return "already";
      if (!(await ask(this.#user))) return "stayed";
    }
    this.#appleCode = undefined;
    await signInWithCustomToken(this.auth, customToken);
    if (uid)
      this.#signedInHere = {
        uid,
        at: new Date().toUTCString(),
        link: true,
      };
    return "signed_in";
  }

  async signOut() {
    this.#appleCode = undefined;
    await signOut(this.auth);
    // The app's home-screen shortcut to the last tool goes with the account (M13).
    forgetLastOpened();
  }

  async idToken() {
    const user = this.auth.currentUser;
    // Firebase refreshes the token about once an hour, and doesn't try again itself.
    return user ? withRetry("once", () => user.getIdToken()) : null;
  }

  async confirmRecentSignIn() {
    const user = this.auth.currentUser;
    if (!user) throw new Error("You're not signed in.");
    if (IS_NATIVE) return this.#confirmNative(user);
    // Firebase refuses to delete an account signed in more than about 5 minutes ago.
    if (this.#recent(user)) return;
    // Google can't confirm an account made with Apple, and the website can't ask Apple.
    if (!user.providerData.some((p) => p.providerId === "google.com"))
      throw new AppleAccountError();
    // No await before this: the popup has to open within the click (phones and Safari).
    await reauthenticateWithPopup(
      user,
      new GoogleAuthProvider(),
      sharedPopupResolver(),
    );
    this.#signedInHere = { uid: user.uid, at: new Date().toUTCString() };
  }

  #recent(user: User) {
    // The rules and the Worker refuse an admin's change from a sign-in link's session, however new. An account
    // without Google can't sign in again on the website, so for deleting it the link's own age still counts.
    if (
      this.#signedInHere?.uid === user.uid &&
      this.#signedInHere.link &&
      user.providerData.some((p) => p.providerId === "google.com")
    )
      return false;
    return signedInRecently(
      this.#signedInHere?.uid === user.uid
        ? this.#signedInHere.at
        : user.metadata.lastSignInTime,
      Date.now(),
    );
  }

  /**
   * The app: sign in again with the account's own provider. An Apple account always asks (Apple's sheet
   * is one tap), because deleting it revokes the Apple sign-in with a fresh one-time code.
   */
  async #confirmNative(user: User) {
    const method = accountMethod(user.providerData.map((p) => p.providerId));
    if (method === "google" && this.#recent(user)) return;
    const got = await (await nativeSignIn()).nativeCredential(method);
    await reauthenticateWithCredential(user, got.credential);
    this.#signedInHere = { uid: user.uid, at: new Date().toUTCString() };
    if (method === "apple") this.#appleCode = got.authorizationCode;
  }

  async deleteAccount() {
    const user = this.auth.currentUser;
    if (!user) throw new Error("You're not signed in.");
    // The caller confirmed a recent sign-in (confirmRecentSignIn) before deleting anything.
    // Apple asks apps to revoke Sign in with Apple when the account goes (App Review 5.1.1(v)). It needs
    // the Apple key in Firebase's Apple provider; a failure doesn't stop the deletion.
    const appleCode = this.#appleCode;
    this.#appleCode = undefined;
    if (appleCode)
      await revokeAccessToken(this.auth, appleCode).catch(() => {});
    await deleteUser(user);
    // Nothing of the account stays on the phone's home screen (M13, App Review 5.1.1(v)).
    forgetLastOpened();
  }
}
