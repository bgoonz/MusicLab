import type { FirebaseApp } from "firebase/app";
import type { AppCheck } from "firebase/app-check";

/**
 * Firebase App Check (decision 15): proves requests come from this app on a real browser, so the
 * free AI and paid credits can't be scripted from elsewhere. On only when the build has
 * VITE_APP_CHECK_SITE_KEY (a reCAPTCHA Enterprise key registered in the Firebase console); the
 * Worker requires it once APP_CHECK is "true".
 *
 * It starts on demand, not at startup: reCAPTCHA is about 700 KiB of script and a second of a
 * phone's CPU, and only signed-in people spending free AI or credits need a token. Every request
 * that the Worker checks gets its header from appCheckHeaders(), which starts App Check the first
 * time and waits for it. Each request asks for its own limited-use token (good for five minutes, not an
 * ordinary one's hour, and never kept), so a copied token is soon worthless. Pages that lead to such a
 * request call warmAppCheck() so reCAPTCHA is loaded by the time someone presses the button. Only the Worker checks tokens; Firestore and Auth
 * don't enforce App Check (docs/features/credits.md), so they don't need it at startup either.
 */

let firebaseApp: FirebaseApp | null = null;
let starting: Promise<AppCheck | null> | null = null;

/** How long a request waits for a token before going without one (the Worker then says to reload). */
const TOKEN_TIMEOUT_MS = 15_000;
/** The pause before the one retry of a failed start or token. */
const RETRY_MS = 500;

const siteKey = () =>
  (import.meta.env.VITE_APP_CHECK_SITE_KEY as string | undefined) || undefined;
const pause = (ms: number) =>
  new Promise<void>((resolve) => setTimeout(resolve, ms));

/** Called by connectFirebase: remembers the app. Nothing is loaded until a token is needed. */
export function setAppCheckApp(app: FirebaseApp) {
  firebaseApp = app;
}

/**
 * Start App Check once; every caller shares the same start. A start that fails (offline, the chunk
 * or reCAPTCHA blocked) is forgotten, so the next call tries again.
 */
export function startAppCheck(): Promise<AppCheck | null> {
  const key = siteKey();
  if (!key || !firebaseApp) return Promise.resolve(null);
  if (!starting) {
    const app = firebaseApp;
    const attempt = import("firebase/app-check").then(
      ({ initializeAppCheck, ReCaptchaEnterpriseProvider }) =>
        initializeAppCheck(app, {
          provider: new ReCaptchaEnterpriseProvider(key),
          // Every request gets its own token, so there is no kept one to refresh.
          isTokenAutoRefreshEnabled: false,
        }),
    );
    starting = attempt;
    attempt.catch(() => {
      if (starting === attempt) starting = null;
    });
  }
  return starting;
}

async function token(instance: AppCheck): Promise<string> {
  const { getLimitedUseToken } = await import("firebase/app-check");
  return (await getLimitedUseToken(instance)).token;
}

/** Start App Check (and load reCAPTCHA) in the background, for a page that leads to a checked request. */
export function warmAppCheck(): void {
  void startAppCheck().catch(() => {});
}

async function headers(): Promise<Record<string, string>> {
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const instance = await startAppCheck();
      if (!instance) return {};
      return { "X-Firebase-AppCheck": await token(instance) };
    } catch {
      if (attempt === 0) await pause(RETRY_MS);
    }
  }
  return {};
}

/**
 * The App Check header for a request to the Worker, or nothing when App Check is off or can't get a
 * token (after one retry, or 15 seconds). The Worker answers a request without a valid token with
 * code "app_check" and a message to reload, so a failure here is never silent.
 */
export async function appCheckHeaders(): Promise<Record<string, string>> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<Record<string, string>>((resolve) => {
    timer = setTimeout(() => resolve({}), TOKEN_TIMEOUT_MS);
  });
  try {
    return await Promise.race([headers(), timeout]);
  } finally {
    clearTimeout(timer);
  }
}
