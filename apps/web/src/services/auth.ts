/**
 * Who is using the app. Today everyone is a local guest with a stable random id, so saved tools
 * already have an owner; Firebase Auth replaces this implementation later. IDs are opaque and
 * never an email address.
 */
export interface AppUser {
  id: string;
  name: string;
  isGuest: boolean;
}

export interface AuthService {
  currentUser(): AppUser;
}

const KEY = "practice-lab:guest-id";

export class LocalAuthService implements AuthService {
  readonly #user: AppUser;

  constructor() {
    let id = localStorage.getItem(KEY);
    if (!id) {
      id = `guest-${crypto.randomUUID()}`;
      localStorage.setItem(KEY, id);
    }
    this.#user = { id, name: "You", isGuest: true };
  }

  currentUser() {
    return this.#user;
  }
}
