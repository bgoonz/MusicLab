/**
 * Where the user's own API key lives. It is encrypted with AES-GCM using a key the browser
 * generates and keeps as a *non-extractable* CryptoKey in IndexedDB. Page code can ask the
 * browser to decrypt, but the encryption key's bytes can never be read or exported.
 *
 * What this protects against: the API key sitting in plain text in localStorage, disk images,
 * profile backups or storage dumps, and any other origin, including the tool sandbox, which
 * runs on a separate origin and cannot reach this storage at all.
 *
 * What it can't protect against: code running on the app's own origin (an XSS bug or a
 * malicious browser extension) can still ask for a decrypt. The app must keep running no
 * third-party or user-provided scripts on its own origin; tools only ever run in the sandbox.
 */
export interface SecretStore {
  get(name: string): Promise<string | null>;
  set(name: string, value: string): Promise<void>;
  remove(name: string): Promise<void>;
}

const DB_NAME = "practice-lab-keys";
const STORE = "keys";
const KEY_ID = "secret-encryption-key";
const PREFIX = "practice-lab:secret:";

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function idb<T>(
  mode: IDBTransactionMode,
  run: (store: IDBObjectStore) => IDBRequest,
): Promise<T> {
  return openDb().then((db) =>
    new Promise<T>((resolve, reject) => {
      const request = run(db.transaction(STORE, mode).objectStore(STORE));
      request.onsuccess = () => resolve(request.result as T);
      request.onerror = () => reject(request.error);
    }).finally(() => db.close()),
  );
}

let cachedKey: Promise<CryptoKey> | null = null;

/** The browser-held encryption key, created on first use. */
function encryptionKey(): Promise<CryptoKey> {
  cachedKey ??= (async () => {
    const stored = () =>
      idb<CryptoKey | undefined>("readonly", (store) => store.get(KEY_ID));
    const existing = await stored();
    if (existing) return existing;
    const key = await crypto.subtle.generateKey(
      { name: "AES-GCM", length: 256 },
      false,
      ["encrypt", "decrypt"],
    );
    // Another tab may be making the first key at the same moment: the one stored first is used by both.
    try {
      await idb("readwrite", (store) => store.add(key, KEY_ID));
      return key;
    } catch (error) {
      const first = await stored();
      if (first) return first;
      throw error;
    }
  })().catch((error: unknown) => {
    // The browser's database didn't open this time: try again at the next use.
    cachedKey = null;
    throw error;
  });
  return cachedKey;
}

const toBase64 = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes));
const fromBase64 = (text: string) =>
  Uint8Array.from(atob(text), (c) => c.charCodeAt(0));

export class BrowserSecretStore implements SecretStore {
  async get(name: string) {
    const raw = localStorage.getItem(PREFIX + name);
    if (!raw) return null;
    let key: CryptoKey;
    try {
      key = await encryptionKey();
    } catch {
      // Can't be read now, which says nothing about the value: it stays for the next time.
      return null;
    }
    try {
      const { iv, data } = JSON.parse(raw) as { iv: string; data: string };
      const plain = await crypto.subtle.decrypt(
        { name: "AES-GCM", iv: fromBase64(iv) },
        key,
        fromBase64(data),
      );
      return new TextDecoder().decode(plain);
    } catch {
      // The encryption key is gone (site data partly cleared) or the value is corrupt: drop it.
      localStorage.removeItem(PREFIX + name);
      return null;
    }
  }

  async set(name: string, value: string) {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const data = new Uint8Array(
      await crypto.subtle.encrypt(
        { name: "AES-GCM", iv },
        await encryptionKey(),
        new TextEncoder().encode(value),
      ),
    );
    localStorage.setItem(
      PREFIX + name,
      JSON.stringify({ iv: toBase64(iv), data: toBase64(data) }),
    );
  }

  async remove(name: string) {
    localStorage.removeItem(PREFIX + name);
  }
}

/** "sk-or-v1-abcd…wxyz" → "sk-or-…wxyz", for showing which key is saved. */
export function maskKey(key: string) {
  return key.length <= 12 ? "••••" : `${key.slice(0, 6)}…${key.slice(-4)}`;
}
