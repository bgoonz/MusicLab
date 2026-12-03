import {
  GoogleAuthProvider,
  browserPopupRedirectResolver,
  deleteUser,
  onAuthStateChanged,
  reauthenticateWithPopup,
  signInWithPopup,
  signOut,
  type Auth,
  type PopupRedirectResolver,
  type User,
} from "firebase/auth";

/**
 * Who is using the app. Signed out, everyone is a local guest with a stable random id (their
 * tools stay on the device). With Firebase configured, signing in with Google switches the app to
 * the account's cloud storage. IDs are opaque and never an email address.
 */
export interface AppUser {
  id: string;
  name: string;
  email?: string;
  photoUrl?: string;
  isGuest: boolean;
}

export interface AuthService {
  /** The current user: the local guest while signed out. */
  currentUser(): AppUser;
  /** Resolves once the initial sign-in state is known. */
  readonly ready: Promise<void>;
  /** Whether `ready` has resolved. */
  isReady(): boolean;
  /** Whether signing in is possible (Firebase configured). */
  readonly canSignIn: boolean;
  onChange(listener: (user: AppUser) => void): () => void;
  signIn(): Promise<void>;
  signOut(): Promise<void>;
  /** Delete the signed-in account itself (its data is deleted first by the caller). */
  deleteAccount(): Promise<void>;
  /** A short-lived token proving who's signed in (for the free-builds API), or null when signed out. */
  idToken(): Promise<string | null>;
}

const GUEST_KEY = "practice-lab:guest-id";

/** The device's guest identity, created on first use. */
export function guestUser(): AppUser {
  let id = localStorage.getItem(GUEST_KEY);
  if (!id) {
    id = `guest-${crypto.randomUUID()}`;
    localStorage.setItem(GUEST_KEY, id);
  }
  return { id, name: "Guest", isGuest: true };
}

/** No accounts: always the local guest. */
export class LocalAuthService implements AuthService {
  readonly #user = guestUser();
  readonly ready = Promise.resolve();
  readonly canSignIn = false;

  isReady() {
    return true;
  }
  currentUser() {
    return this.#user;
  }
  onChange() {
    return () => {};
  }
  async signIn() {
    throw new Error("Accounts aren't set up for this app.");
  }
  async signOut() {}
  async deleteAccount() {
    throw new Error("There's no account to delete.");
  }
  async idToken() {
    return null;
  }
}

function toAppUser(user: User): AppUser {
  return {
    id: user.uid,
    name: user.displayName || user.email?.split("@")[0] || "You",
    email: user.email ?? undefined,
    photoUrl: user.photoURL ?? undefined,
    isGuest: false,
  };
}

/**
 * Browsers that only open a popup while the click that asked for it is fresh: phones, Safari and iOS.
 * Firebase sets up the sign-in popup ahead of time on these (its own rule, `_shouldInitProactively`).
 */
export function opensPopupsOnlyOnClick(userAgent: string): boolean {
  const ua = userAgent.toLowerCase();
  const mobile = /iphone|ipad|ipod|android|mobile|blackberry|iemobile|windows phone|silk|opera mini/.test(ua);
  const safari = ua.includes("safari/") && !/chrome|crios|chromium|android|edg|fxios|opr/.test(ua);
  return mobile || safari;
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
 * Auth is created with initializeAuth() and no popup resolver (services/firebase.ts), so restoring
 * who's signed in reads the device's storage and nothing else: no Google iframe, scripts or
 * project-config request on a visit. The popup's resolver is passed in when signing in. On phones
 * and Safari, which block a popup that opens long after the tap, the popup is set up in the
 * background at the first tap or key press while signed out, instead of at startup.
 */
export class FirebaseAuthService implements AuthService {
  readonly canSignIn = true;
  readonly ready: Promise<void>;
  #ready = false;
  #user: AppUser = guestUser();
  #listeners = new Set<(user: AppUser) => void>();
  #popupReady: Promise<unknown> | null = null;

  constructor(private readonly auth: Auth) {
    let resolveReady!: () => void;
    this.ready = new Promise((resolve) => { resolveReady = resolve; });
    onAuthStateChanged(auth, (user) => {
      this.#user = user ? toAppUser(user) : guestUser();
      this.#ready = true;
      resolveReady();
      for (const listener of this.#listeners) listener(this.#user);
    });
    if (typeof window !== "undefined" && opensPopupsOnlyOnClick(navigator.userAgent)) {
      const early = () => {
        window.removeEventListener("pointerdown", early, true);
        window.removeEventListener("keydown", early, true);
        if (this.#user.isGuest) this.preparePopup();
      };
      window.addEventListener("pointerdown", early, { capture: true, passive: true });
      window.addEventListener("keydown", early, { capture: true, passive: true });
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
    return () => { this.#listeners.delete(listener); };
  }

  async signIn() {
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: "select_account" });
    await signInWithPopup(this.auth, provider, sharedPopupResolver());
  }

  async signOut() {
    await signOut(this.auth);
  }

  async idToken() {
    return (await this.auth.currentUser?.getIdToken()) ?? null;
  }

  async deleteAccount() {
    const user = this.auth.currentUser;
    if (!user) throw new Error("You're not signed in.");
    try {
      await deleteUser(user);
    } catch (error) {
      // Google asks for a fresh sign-in before an account can be deleted.
      if ((error as { code?: string }).code !== "auth/requires-recent-login") throw error;
      await reauthenticateWithPopup(user, new GoogleAuthProvider(), sharedPopupResolver());
      await deleteUser(user);
    }
  }
}
