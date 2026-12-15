import type { SessionResult } from "@practice-lab/protocol";
import {
  createPracticeMilestones,
  isMeasuredFile,
  landedDirectly,
} from "./practice-milestone";
import {
  initializeApp,
  type FirebaseApp,
  type FirebaseOptions,
} from "firebase/app";
import { setAppCheckApp } from "./app-check";
import type { Firestore } from "firebase/firestore";
import { connectFunnel } from "./funnel";
import { createGapClickMeasurement } from "./gap-click-measurement";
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
  typeof import("./firebase-auth").startFirebaseAuth
>;

export interface FirebaseHandles {
  app: FirebaseApp;
  /** Firebase Auth, imported and started on first call (see DeferredAuthService in auth.ts). */
  loadAuth: () => Promise<StartedAuth>;
  loadDb: () => Promise<Firestore>;
}

let handles: FirebaseHandles | null = null;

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
  const app = initializeApp(config);
  // App Check starts when a request to the Worker first needs a token (services/app-check.ts).
  setAppCheckApp(app);
  let db: Promise<Firestore> | undefined;
  const emulators = emulatorHost();
  const loadDb = () =>
    (db ??= import("firebase/firestore")
      .then((sdk) => {
        const firestore = sdk.initializeFirestore(app, {
          localCache: localCacheFor(sdk, IS_NATIVE),
          ignoreUndefinedProperties: true,
        });
        if (emulators) sdk.connectFirestoreEmulator(firestore, emulators, 8080);
        return firestore;
      })
      .catch((error: unknown) => {
        db = undefined;
        throw error;
      }));

  let auth: Promise<StartedAuth> | undefined;
  const loadAuth = () =>
    (auth ??= import("./firebase-auth")
      .then((sdk) => sdk.startFirebaseAuth(app, emulators))
      .catch((error: unknown) => {
        auth = undefined;
        throw error;
      }));
  handles = { app, loadAuth, loadDb };
  // The visit-to-purchase events (funnel.ts) go to Google Analytics on the live site only.
  if (liveMeasurement && app.options.measurementId) {
    connectFunnel((event, params) => {
      void startGoogleAnalytics(app)
        .then((google) => {
          if (google)
            google.logEvent(google.analytics, event as string, params);
        })
        .catch(() => {
          /* measurement is best effort */
        });
    });
  }
  return handles;
}

const liveMeasurement =
  import.meta.env.PROD &&
  typeof location !== "undefined" &&
  !/^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);

/** Initialize once, either after startup or when a fast first interaction arrives before idle. */
async function loadGoogleAnalytics(app: FirebaseApp) {
  if (!liveMeasurement || !app.options.measurementId) return;
  try {
    const { initializeAnalytics, isSupported, logEvent } =
      await import("firebase/analytics");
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
    // Analytics must never block practice, including when browser settings block it.
  }
}

let googleAnalytics: ReturnType<typeof loadGoogleAnalytics> | undefined;
export function startGoogleAnalytics(app: FirebaseApp) {
  return (googleAnalytics ??= loadGoogleAnalytics(app));
}

/** Investigations 01 and 05: begun / qualified first use of the measured practice pages (practice-milestone.ts). */
const practiceMilestones = createPracticeMilestones(
  () => window.sessionStorage,
  (event, params) => {
    if (!handles) return;
    void startGoogleAnalytics(handles.app)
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
    void startGoogleAnalytics(handles.app)
      .then((google) => {
        if (google) google.logEvent(google.analytics, event, params);
      })
      .catch(() => {
        /* measurement is best effort */
      });
  },
);

export function reportGapClickPractice(completed: 0 | 1) {
  if (handles?.app.options.measurementId) measureGapClick(completed);
}
