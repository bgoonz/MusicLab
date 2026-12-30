/**
 * Whether the account has signed in on this page, rather than being signed in when it opened: then Google Drive is
 * offered, once (FilesSync.tsx). The code that offers it may only start loading at that moment, so it stays true until
 * somebody asks.
 */
export class JustSignedIn {
  #guestWasHere = false;

  /** Who is signed in now. `ready`: it is known, so nobody means a guest. */
  see(uid: string | null, ready: boolean) {
    if (uid === null && ready) this.#guestWasHere = true;
  }

  /** True once for each time somebody signs in here. */
  take(uid: string | null): boolean {
    const fresh = this.#guestWasHere && uid !== null;
    if (fresh) this.#guestWasHere = false;
    return fresh;
  }
}
