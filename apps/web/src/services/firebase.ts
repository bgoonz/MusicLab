import type { SessionResult } from "@practice-lab/protocol";
import {
  createPracticeMilestones,
  isMeasuredFile,
  landedDirectly,
} from "./analytics/practice-milestone";
import type { FirebaseApp, FirebaseOptions } from "firebase/app";
import { setAppCheckApp } from "./sign-in/app-check";
import type { Firestore } from "firebase/firestore";
import { connectFunnel } from "./analytics/funnel";
import { createGapClickMeasurement } from "./analytics/gap-click-measurement";
import { IS_NATIVE } from "../platform";

type FirestoreSdk = typeof import("firebase/firestore");

/**
 * Firestore's offline cache. The website keeps offline reads and shares writes between its tabs (the
 * multi-tab manager elects a leader tab through IndexedDB and a lease it renews every few seconds). The
 * app is one web view with one page, so it takes the single-tab cache instead (pass 3, C2): no leader
 * election or lease writes on WebKit's slow IndexedDB, and forceOwnership so a page reloaded after iOS
 * stopped the web view takes the cache over at once rather than finding it held by the page that died.
 */
export function localCacheFor(
  sdk: Pick<
    FirestoreSdk,
    | "persistentLocalCache"
    | "persistentMultipleTabManager"
    | "persistentSingleTabManager"
  >,
  native: boolean,
) {
  return sdk.persistentLocalCache({
    tabManager: native
      ? sdk.persistentSingleTabManager({ forceOwnership: true })
      : sdk.persistentMultipleTabManager(),
  });
}

/**
 * Firebase is used only when its web config is present (apps/web/.env.local). Without it the
 * app runs fully local, which is also how the automated tests run. The web config identifies the
 * project; it isn't a secret (access is controlled by Auth and firestore.rules).
 */
export function firebaseConfig(): FirebaseOptions | null {
  const env = import.meta.env;
  if (
    !env.VITE_FIREBASE_API_KEY ||
    !env.VITE_FIREBASE_PROJECT_ID ||
    !env.VITE_FIREBASE_APP_ID
  )
    return null;
  return {
    apiKey: env.VITE_FIREBASE_API_KEY,
    authDomain:
      env.VITE_FIREBASE_AUTH_DOMAIN ??
      `${env.VITE_FIREBASE_PROJECT_ID}.firebaseapp.com`,
    projectId: env.VITE_FIREBASE_PROJECT_ID,
    appId: env.VITE_FIREBASE_APP_ID,
    storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET,
    messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID,
    measurementId: env.VITE_FIREBASE_MEASUREMENT_ID || undefined,
  };
}

type StartedAuth = ReturnType<
  typeof import("./sign-in/firebase-auth").startFirebaseAuth
>;

export interface FirebaseHandles {
  config: FirebaseOptions;
  /** Firebase's core, imported and started with the first of its services that is needed: Auth, Firestore, App Check or Analytics. */
  loadApp: () => Promise<FirebaseApp>;
  /** Firebase Auth, imported and started on first call (see DeferredAuthService in auth.ts). */
  loadAuth: () => Promise<StartedAuth>;
  loadDb: () => Promise<Firestore>;
}

let handles: FirebaseHandles | null = null;

/**
 * F-5 (Bryan, 16 December 2026): set when an account signs out or is deleted here. Firestore can only
 * clear its offline cache (IndexedDB) before it starts, so the next start of the page clears it before
 * anything reads it: sign-out and deletion start the page again (account-cache.ts). Clearing it ends Firestore in
 * every other tab (`databaseEnded`). If it can't be cleared, the flag stays and a later start tries again.
 */
export const CLEAR_ACCOUNT_CACHE = "practice-lab:clear-account-cache";

export function markAccountCacheForClearing(
  storage: Pick<Storage, "setItem"> | undefined = globalThis.localStorage,
) {
  try {
    storage?.setItem(CLEAR_ACCOUNT_CACHE, "1");
  } catch {
    // Storage blocked: Firestore has no persistent cache to clear either.
  }
}

function accountCacheToClear(): boolean {
  try {
    return globalThis.localStorage?.getItem(CLEAR_ACCOUNT_CACHE) === "1";
  } catch {
    return false;
  }
}

/**
 * Clears Firestore's offline cache when the last account here signed out or was deleted. Call it with
 * an instance that hasn't started (just initialized). True when the cache was cleared or none was due.
 */
export async function clearAccountCacheIfDue(
  sdk: Pick<FirestoreSdk, "clearIndexedDbPersistence">,
  firestore: Firestore,
  due = accountCacheToClear(),
  storage: Pick<Storage, "removeItem"> | undefined = globalThis.localStorage,
): Promise<boolean> {
  if (!due) return true;
  try {
    await sdk.clearIndexedDbPersistence(firestore);
  } catch {
    // Keep the flag for the next start.
    return false;
  }
  try {
    storage?.removeItem(CLEAR_ACCOUNT_CACHE);
  } catch {
    /* cleared anyway */
  }
  return true;
}

let ended = false;
const endedListeners = new Set<() => void>();

/**
 * Whether another tab cleared the cache while this one had Firestore open. Firestore then ends here for good: every
 * read and save waits for ever, without an error, until the page is reloaded (app/banners/UpdateBanner.tsx offers it).
 */
export const databaseEnded = (): boolean => ended;

export function onDatabaseEnded(listener: () => void): () => void {
  endedListeners.add(listener);
  return () => void endedListeners.delete(listener);
}

/** How long sign-out waits for the account's last writes to reach Firestore. */
export const SETTLE_WRITES_MS = 3_000;

/**
 * Whether everything the signed-in account wrote has reached Firestore, waiting up to `ms` (Infinity: however long). A write
 * still queued (offline) lives in the cache, so the cache is kept for it: it is sent the next time this
 * account signs in here. True without Firebase (nothing to wait for).
 */
export async function accountWritesSettled(
  ms = SETTLE_WRITES_MS,
): Promise<boolean> {
  if (!handles) return true;
  const [firestore, sdk] = await Promise.all([
    handles.loadDb(),
    import("firebase/firestore"),
  ]);
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<false>((resolve) => {
    // setTimeout would take Infinity for 0.
    if (ms !== Infinity) timer = setTimeout(() => resolve(false), ms);
  });
  try {
    return await Promise.race([
      sdk.waitForPendingWrites(firestore).then(
        () => true,
        () => false,
      ),
      late,
    ]);
  } finally {
    clearTimeout(timer);
  }
}

/**
 * The live-lesson browser tests only: the Firebase emulators' host (for example "127.0.0.1"), so two
 * browsers can share a database without a real project or Google sign-in. Only on a page served
 * from this computer, so a build made with it set can never point the live site at the emulators.
 */
export function emulatorHost(): string | null {
  const host =
    (import.meta.env.VITE_FIREBASE_EMULATORS as string | undefined) || null;
  const local =
    typeof location !== "undefined" &&
    /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  return host && local ? host : null;
}

export function connectFirebase(config: FirebaseOptions): FirebaseHandles {
  if (handles) return handles;
  let app: Promise<FirebaseApp> | undefined;
  const loadApp = () =>
    (app ??= import("firebase/app")
      .then(({ initializeApp }) => initializeApp(config))
      .catch((error: unknown) => {
        app = undefined;
        throw error;
      }));
  // App Check starts when a request to the Worker first needs a token (services/sign-in/app-check.ts).
  setAppCheckApp(loadApp);
  let db: Promise<Firestore> | undefined;
  const emulators = emulatorHost();
  const loadDb = () =>
    (db ??= Promise.all([loadApp(), import("firebase/firestore")])
      .then(([app, sdk]) => {
        const firestore = sdk.initializeFirestore(app, {
          localCache: localCacheFor(sdk, IS_NATIVE),
          ignoreUndefinedProperties: true,
        });
        if (emulators) sdk.connectFirestoreEmulator(firestore, emulators, 8080);
        // The last account here signed out or was deleted: its cached data goes before any read (F-5).
        return clearAccountCacheIfDue(sdk, firestore).then(() => firestore);
      })
      .catch((error: unknown) => {
        db = undefined;
        throw error;
      }));

  let auth: Promise<StartedAuth> | undefined;
  const loadAuth = () =>
    (auth ??= Promise.all([loadApp(), import("./sign-in/firebase-auth")])
      .then(([app, sdk]) => sdk.startFirebaseAuth(app, emulators))
      .catch((error: unknown) => {
        auth = undefined;
        throw error;
      }));
  // Only other tabs hear of a change in storage.
  globalThis.addEventListener?.("storage", (event) => {
    const { key } = event as StorageEvent;
    if (key !== CLEAR_ACCOUNT_CACHE || !db || ended) return;
    ended = true;
    for (const listener of endedListeners) listener();
  });
  const connected = { config, loadApp, loadAuth, loadDb };
  handles = connected;
  // Clear a signed-out account's cache now, not whenever a page first reads Firestore.
  if (accountCacheToClear()) void loadDb().catch(() => {});
  // The visit-to-purchase events (funnel.ts) go to Google Analytics on the live site only.
  if (liveMeasurement && config.measurementId) {
    connectFunnel((event, params) => {
      void startGoogleAnalytics(connected)
        .then((google) => {
          if (google)
            google.logEvent(google.analytics, event as string, params);
        })
        .catch(() => {
          /* measurement is best effort */
        });
    });
  }
  return connected;
}

const liveMeasurement =
  import.meta.env.PROD &&
  typeof location !== "undefined" &&
  !/^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);

/** Initialize once, either after startup or when a fast first interaction arrives before idle. */
async function loadGoogleAnalytics({ config, loadApp }: FirebaseHandles) {
  if (!liveMeasurement || !config.measurementId) return;
  try {
    const [app, { initializeAnalytics, isSupported, logEvent }] =
      await Promise.all([loadApp(), import("firebase/analytics")]);
    if (await isSupported()) {
      const analytics = initializeAnalytics(app, {
        config: {
          allow_google_signals: false,
          allow_ad_personalization_signals: false,
        },
      });
      return { analytics, logEvent };
    }
  } catch {
    // Analytics must never block practice, including when browser settings block it. The next event tries again.
    googleAnalytics = undefined;
  }
}

let googleAnalytics: ReturnType<typeof loadGoogleAnalytics> | undefined;
export function startGoogleAnalytics(firebase: FirebaseHandles) {
  return (googleAnalytics ??= loadGoogleAnalytics(firebase));
}

/** Investigations 01 and 05: begun / qualified first use of the measured practice pages (practice-milestone.ts). */
const practiceMilestones = createPracticeMilestones(
  () => window.sessionStorage,
  (event, params) => {
    if (!handles) return;
    void startGoogleAnalytics(handles)
      .then((google) => {
        if (google) google.logEvent(google.analytics, event, { ...params });
      })
      .catch(() => {
        /* measurement is best effort */
      });
  },
);

// From the build's config, not the connected app, so an open is recorded even before Firebase connects.
const practiceMeasured = () =>
  liveMeasurement && Boolean(firebaseConfig()?.measurementId);

/** A measured practice page opened (PracticePage); nothing when analytics is off for this site. */
export function reportPracticeOpen(file: string) {
  if (!practiceMeasured()) return;
  if (isMeasuredFile(file))
    practiceMilestones.open(file, landedDirectly(window.history.state));
}

/** A result from the shipped tool on a measured practice page. */
export function reportPracticeResult(
  file: string,
  result: SessionResult,
  templateVersion: number,
) {
  if (!practiceMeasured()) return;
  if (isMeasuredFile(file))
    practiceMilestones.result(file, result, templateVersion);
}

const measureGapClick = createGapClickMeasurement(
  liveMeasurement ? location.pathname : "",
  () => window.sessionStorage,
  (event, params) => {
    if (!handles) return;
    void startGoogleAnalytics(handles)
      .then((google) => {
        if (google) google.logEvent(google.analytics, event, params);
      })
      .catch(() => {
        /* measurement is best effort */
      });
  },
);

export function reportGapClickPractice(completed: 0 | 1) {
  if (handles?.config.measurementId) measureGapClick(completed);
}
