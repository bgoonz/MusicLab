import { initializeApp, type FirebaseApp, type FirebaseOptions } from "firebase/app";
import { setAppCheckApp } from "./app-check";
import {
  browserLocalPersistence, browserSessionPersistence, connectAuthEmulator, createUserWithEmailAndPassword, indexedDBLocalPersistence,
  initializeAuth, signInWithEmailAndPassword, type Auth,
} from "firebase/auth";
import type { Firestore } from "firebase/firestore";
import { createGapClickMeasurement } from "./gap-click-measurement";

/**
 * Firebase is used only when its web config is present (apps/web/.env.local). Without it the
 * app runs fully local, which is also how the automated tests run. The web config identifies the
 * project; it isn't a secret (access is controlled by Auth and firestore.rules).
 */
export function firebaseConfig(): FirebaseOptions | null {
  const env = import.meta.env;
  if (!env.VITE_FIREBASE_API_KEY || !env.VITE_FIREBASE_PROJECT_ID || !env.VITE_FIREBASE_APP_ID) return null;
  return {
    apiKey: env.VITE_FIREBASE_API_KEY,
    authDomain: env.VITE_FIREBASE_AUTH_DOMAIN ?? `${env.VITE_FIREBASE_PROJECT_ID}.firebaseapp.com`,
    projectId: env.VITE_FIREBASE_PROJECT_ID,
    appId: env.VITE_FIREBASE_APP_ID,
    storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET,
    messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID,
    measurementId: env.VITE_FIREBASE_MEASUREMENT_ID || undefined,
  };
}

export interface FirebaseHandles {
  app: FirebaseApp;
  auth: Auth;
  loadDb: () => Promise<Firestore>;
}

let handles: FirebaseHandles | null = null;

/**
 * The live-lesson browser tests only: the Firebase emulators' host (for example "127.0.0.1"), so two
 * browsers can share a database without a real project or Google sign-in. Only on a page served
 * from this computer, so a build made with it set can never point the live site at the emulators.
 */
export function emulatorHost(): string | null {
  const host = (import.meta.env.VITE_FIREBASE_EMULATORS as string | undefined) || null;
  const local = typeof location !== "undefined" && /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  return host && local ? host : null;
}

export function connectFirebase(config: FirebaseOptions): FirebaseHandles {
  if (handles) return handles;
  const app = initializeApp(config);
  // App Check starts when a request to the Worker first needs a token (services/app-check.ts).
  setAppCheckApp(app);
  let db: Promise<Firestore> | undefined;
  const emulators = emulatorHost();
  const loadDb = () => db ??= import("firebase/firestore").then((sdk) => {
    const firestore = sdk.initializeFirestore(app, {
      // Preserve offline reads and shared writes across tabs.
      localCache: sdk.persistentLocalCache({ tabManager: sdk.persistentMultipleTabManager() }),
      ignoreUndefinedProperties: true,
    });
    if (emulators) sdk.connectFirestoreEmulator(firestore, emulators, 8080);
    return firestore;
  }).catch((error: unknown) => {
    db = undefined;
    throw error;
  });

  // getAuth() would also set up the sign-in popup, which loads Google's iframe and scripts on every
  // visit. The same storage, without the popup: sign-in passes it in when someone signs in (auth.ts).
  const auth = initializeAuth(app, { persistence: [indexedDBLocalPersistence, browserLocalPersistence, browserSessionPersistence] });
  if (emulators) {
    connectAuthEmulator(auth, `http://${emulators}:9099`, { disableWarnings: true });
    // The browser tests sign in as made-up people (the emulator has no Google accounts); the name
    // shown is the part of the address before the @.
    (window as unknown as { __testSignIn?: (email: string) => Promise<void> }).__testSignIn = async (email) => {
      const password = "emulator-only";
      await signInWithEmailAndPassword(auth, email, password).catch(() => createUserWithEmailAndPassword(auth, email, password));
    };
  }
  handles = { app, auth, loadDb };
  return handles;
}

const liveMeasurement = import.meta.env.PROD && typeof location !== "undefined" && !/^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);

/** Initialize once, either after startup or when a fast first interaction arrives before idle. */
async function loadGoogleAnalytics(app: FirebaseApp) {
  if (!liveMeasurement || !app.options.measurementId) return;
  try {
    const { initializeAnalytics, isSupported, logEvent } = await import("firebase/analytics");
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
  return googleAnalytics ??= loadGoogleAnalytics(app);
}

const measureGapClick = createGapClickMeasurement(
  liveMeasurement ? location.pathname : "",
  () => window.sessionStorage,
  (event, params) => {
    if (!handles) return;
    void startGoogleAnalytics(handles.app).then((google) => {
      if (google) google.logEvent(google.analytics, event, params);
    }).catch(() => { /* measurement is best effort */ });
  },
);

export function reportGapClickPractice(completed: 0 | 1) {
  if (handles?.app.options.measurementId) measureGapClick(completed);
}
