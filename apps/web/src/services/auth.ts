import { GoogleAuthProvider, onAuthStateChanged, signInWithPopup, signOut, type Auth, type User } from "firebase/auth";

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
  /** Whether signing in is possible (Firebase configured). */
  readonly canSignIn: boolean;
  onChange(listener: (user: AppUser) => void): () => void;
  signIn(): Promise<void>;
  signOut(): Promise<void>;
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

/** Firebase Auth with Google sign-in; the local guest while signed out. */
export class FirebaseAuthService implements AuthService {
  readonly canSignIn = true;
  readonly ready: Promise<void>;
  #user: AppUser = guestUser();
  #listeners = new Set<(user: AppUser) => void>();

  constructor(private readonly auth: Auth) {
    let resolveReady!: () => void;
    this.ready = new Promise((resolve) => { resolveReady = resolve; });
    onAuthStateChanged(auth, (user) => {
      this.#user = user ? toAppUser(user) : guestUser();
      resolveReady();
      for (const listener of this.#listeners) listener(this.#user);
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
    await signInWithPopup(this.auth, provider);
  }

  async signOut() {
    await signOut(this.auth);
  }
}
