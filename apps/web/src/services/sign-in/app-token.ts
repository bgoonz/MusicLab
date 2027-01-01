/**
 * The account's token, for work the app goes on with on no page of its own (a song finished after a reload). Waits
 * until the app has started and knows who is signed in; null for a guest.
 */
let started!: (idToken: () => Promise<string | null>) => void;
let now: (() => Promise<string | null>) | null = null;
const first = new Promise<() => Promise<string | null>>((resolve) => {
  started = resolve;
});

export function setAppToken(idToken: () => Promise<string | null>) {
  now = idToken;
  started(idToken);
}
export const appToken = async () => (now ?? (await first))();
