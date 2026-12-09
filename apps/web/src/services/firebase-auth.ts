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
  reauthenticateWithPopup,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  type Auth,
  type PopupRedirectResolver,
  type User,
} from "firebase/auth";
import {
  guestUser,
  opensPopupsOnlyOnClick,
  type AppUser,
  type LoadedAuth,
} from "./auth";
import { reportFunnel } from "./funnel";
import { requestWelcomeEmail } from "./welcome-email";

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

/** Firebase's "recent sign-in" window is about 5 minutes; 4 leaves time for the deleting itself. */
export const RECENT_SIGN_IN_MS = 4 * 60_000;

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
 * Firebase Auth with Google sign-in; the local guest while signed out.
 *
 * Auth is created with initializeAuth() and no popup resolver (startFirebaseAuth), so restoring
 * who's signed in reads the device's storage and nothing else: no Google iframe, scripts or
 * project-config request on a visit. The popup's resolver is passed in when signing in. On phones
 * and Safari, which block a popup that opens long after the tap, the popup is set up in the
 * background at the first tap or key press while signed out, instead of at startup.
 */
export class FirebaseAuthService implements LoadedAuth {
  readonly canSignIn = true;
  readonly ready: Promise<void>;
  #ready = false;
  #user: AppUser = guestUser();
  #listeners = new Set<(user: AppUser) => void>();
  #popupReady: Promise<unknown> | null = null;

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
    if (this.#popupReady) return;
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

  async signIn() {
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: "select_account" });
    const result = await signInWithPopup(
      this.auth,
      provider,
      sharedPopupResolver(),
    );
    const isNewUser = Boolean(getAdditionalUserInfo(result)?.isNewUser);
    reportFunnel(isNewUser ? "sign_up" : "login", { method: "google" });
    // A new account: ask the Worker for the welcome email (sent once, never blocks sign-in).
    if (isNewUser) void requestWelcomeEmail(() => result.user.getIdToken());
  }

  async signOut() {
    await signOut(this.auth);
  }

  async idToken() {
    return (await this.auth.currentUser?.getIdToken()) ?? null;
  }

  async confirmRecentSignIn() {
    const user = this.auth.currentUser;
    if (!user) throw new Error("You're not signed in.");
    // Firebase refuses to delete an account signed in more than about 5 minutes ago.
    if (signedInRecently(user.metadata.lastSignInTime, Date.now())) return;
    // No await before this: the popup has to open within the click (phones and Safari).
    await reauthenticateWithPopup(
      user,
      new GoogleAuthProvider(),
      sharedPopupResolver(),
    );
  }

  async deleteAccount() {
    const user = this.auth.currentUser;
    if (!user) throw new Error("You're not signed in.");
    // The caller confirmed a recent sign-in (confirmRecentSignIn) before deleting anything.
    await deleteUser(user);
  }
}
