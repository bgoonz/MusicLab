import type { SignInMethod } from "./sign-in-method";

/**
 * Who is using the app. Signed out, everyone is a local guest with a stable random id (their
 * tools stay on the device). With Firebase configured, signing in with Google switches the app to
 * the account's cloud storage. IDs are opaque and never an email address.
 *
 * Firebase Auth itself (about 80 KB) is in firebase-auth.ts, loaded by DeferredAuthService below.
 */
export interface AppUser {
  id: string;
  name: string;
  email?: string;
  photoUrl?: string;
  isGuest: boolean;
  /**
   * Signed in again after the sign-in that created the account (Firebase's lastSignInTime is later than
   * its creationTime), or the account is a day old. False on the first day's first sign-in.
   */
  returning?: boolean;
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
  /**
   * Sign in. The website signs in with Google. The app asks Apple or Google (sign-in-method.ts) unless
   * `method` says which. Throws with code `auth/user-cancelled` when the person closes it.
   */
  signIn(method?: SignInMethod): Promise<void>;
  signOut(): Promise<void>;
  /**
   * Make sure the sign-in is recent enough to delete the account, or for a sensitive admin action, asking
   * Google again (a popup) when it isn't. Call it first in the click that does it, before any other await: phones and Safari block a
   * popup that opens later. Throws when the person cancels or the popup is blocked.
   */
  confirmRecentSignIn(): Promise<void>;
  /**
   * Set up the sign-in popup ahead of a click that may need it, and learn when this browser signed in
   * (does nothing without accounts).
   */
  preparePopup(): void;
  /** Delete the signed-in account itself (its data is deleted first by the caller). */
  deleteAccount(): Promise<void>;
  /** A short-lived token proving who's signed in (for the free-builds API), or null when signed out. */
  idToken(): Promise<string | null>;
  /**
   * Sign in with a custom token from a sign-in link from the app (services/sign-in-handoff.ts): at once
   * when signed out, nothing when already that account, and only if `ask` says yes when signed in as
   * someone else. Absent where there are no accounts. `leaving` runs last thing before another account's
   * place is taken, while that account can still save.
   */
  signInWithHandoff?(
    customToken: string,
    ask: (current: AppUser) => boolean | Promise<boolean>,
    leaving?: (current: AppUser) => Promise<void>,
  ): Promise<HandoffResult>;
}

/** What a sign-in link did: signed in, was already that account, or the person chose to stay. */
export type HandoffResult = "signed_in" | "already" | "stayed";

const GUEST_KEY = "practice-lab:guest-id";
/** The guest's id when storage is blocked: the same for the whole page, so everything agrees on it. */
let pageGuestId: string | null = null;

/** The device's guest identity, created on first use. */
export function guestUser(): AppUser {
  let id: string | null;
  try {
    id = localStorage.getItem(GUEST_KEY);
    if (!id) {
      id = `guest-${crypto.randomUUID()}`;
      localStorage.setItem(GUEST_KEY, id);
    }
  } catch {
    // Storage blocked (a privacy setting): the app still starts, as a guest for this page only.
    id = pageGuestId ??= `guest-${crypto.randomUUID()}`;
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
  async confirmRecentSignIn() {
    throw new Error("There's no account to delete.");
  }
  preparePopup() {}
  async deleteAccount() {
    throw new Error("There's no account to delete.");
  }
  async idToken() {
    return null;
  }
}

/**
 * Browsers that only open a popup while the click that asked for it is fresh: phones, Safari and iOS.
 * Firebase sets up the sign-in popup ahead of time on these (its own rule, `_shouldInitProactively`).
 */
export function opensPopupsOnlyOnClick(userAgent: string): boolean {
  const ua = userAgent.toLowerCase();
  const mobile =
    /iphone|ipad|ipod|android|mobile|blackberry|iemobile|windows phone|silk|opera mini/.test(
      ua,
    );
  const safari =
    ua.includes("safari/") &&
    !/chrome|crios|chromium|android|edg|fxios|opr/.test(ua);
  return mobile || safari;
}

/** Set while this device was last seen signed in ("1") or signed out ("0"). */
const SIGNED_IN_KEY = "practice-lab:signed-in";

/**
 * Whether Auth should load before the first render: when this device was signed in last time, or when
 * it is unknown (a returning device from before this flag). A device that has never opened the app
 * has no guest id yet, so it can't be signed in: it is marked signed out and skips Auth at startup.
 */
export function startsSignedIn(
  storage?: Pick<Storage, "getItem" | "setItem">,
): boolean {
  try {
    // Read inside the try: with storage blocked, even reaching localStorage throws.
    storage ??= localStorage;
    const known = storage.getItem(SIGNED_IN_KEY);
    if (known) return known === "1";
    if (storage.getItem(GUEST_KEY) !== null) return true;
    storage.setItem(SIGNED_IN_KEY, "0");
    return false;
  } catch {
    return true;
  }
}

function rememberSignedIn(user: AppUser) {
  try {
    localStorage.setItem(SIGNED_IN_KEY, user.isGuest ? "0" : "1");
  } catch {
    // Without storage, the next visit loads Auth at startup as before.
  }
}

/** What DeferredAuthService needs from the loaded Firebase Auth (firebase-auth.ts). */
export type LoadedAuth = AuthService;

/**
 * Firebase Auth, loaded only when needed. A device that was signed in loads it at once, and the app
 * waits for it before replacing the pre-rendered page (main.tsx), so a signed-in person never sees the
 * guest view first. Otherwise the visitor is the guest straight away, and Auth loads at the first tap
 * or key press (setting up the sign-in popup on phones and Safari, as before), or when anything asks
 * for it: signing in, an ID token, or a signed-in change seen in another tab once loaded.
 */
export class DeferredAuthService implements AuthService {
  readonly canSignIn = true;
  readonly ready: Promise<void>;
  #ready = false;
  #user: AppUser;
  #listeners = new Set<(user: AppUser) => void>();
  #loaded: Promise<LoadedAuth> | null = null;

  constructor(
    private readonly loader: () => Promise<LoadedAuth>,
    signedIn = startsSignedIn(),
  ) {
    this.#user = guestUser();
    if (signedIn) {
      this.ready = this.#start()
        .then(
          (auth) => auth.ready,
          () => {},
        )
        .then(() => {
          this.#ready = true;
        });
      return;
    }
    this.#ready = true;
    this.ready = Promise.resolve();
    if (typeof window === "undefined") return;
    const early = () => {
      window.removeEventListener("pointerdown", early, true);
      window.removeEventListener("keydown", early, true);
      void this.#start()
        .then(async (auth) => {
          await auth.ready;
          if (
            auth.currentUser().isGuest &&
            opensPopupsOnlyOnClick(navigator.userAgent)
          )
            auth.preparePopup();
        })
        .catch(() => {
          /* signing in tries again */
        });
    };
    window.addEventListener("pointerdown", early, {
      capture: true,
      passive: true,
    });
    window.addEventListener("keydown", early, { capture: true, passive: true });
  }

  #start(): Promise<LoadedAuth> {
    return (this.#loaded ??= this.loader()
      .then((auth) => {
        const update = (user: AppUser) => {
          rememberSignedIn(user);
          const changed = user.id !== this.#user.id;
          this.#user = user;
          if (changed) for (const listener of this.#listeners) listener(user);
        };
        void auth.ready.then(() => update(auth.currentUser()));
        auth.onChange(update);
        return auth;
      })
      .catch((error: unknown) => {
        this.#loaded = null;
        throw error;
      }));
  }

  /** The loaded Auth, once it knows who's signed in. */
  async #auth() {
    const auth = await this.#start();
    await auth.ready;
    return auth;
  }

  /** Load Auth now and wait until it knows who's signed in. */
  async start() {
    await this.#auth();
  }

  isReady() {
    return this.#ready;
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
    await (await this.#auth()).signIn(method);
  }

  async signOut() {
    await (await this.#auth()).signOut();
  }

  async confirmRecentSignIn() {
    // Loaded and ready for a signed-in person, so only microtasks run before the popup opens.
    await (await this.#auth()).confirmRecentSignIn();
  }

  preparePopup() {
    void this.#start()
      .then((auth) => auth.preparePopup())
      .catch(() => {});
  }

  async deleteAccount() {
    await (await this.#auth()).deleteAccount();
  }

  async idToken() {
    return (await this.#auth()).idToken();
  }

  async signInWithHandoff(
    customToken: string,
    ask: (current: AppUser) => boolean | Promise<boolean>,
    leaving?: (current: AppUser) => Promise<void>,
  ): Promise<HandoffResult> {
    const auth = await this.#auth();
    if (!auth.signInWithHandoff)
      throw new Error("Sign-in links aren't set up.");
    return auth.signInWithHandoff(customToken, ask, leaving);
  }
}
