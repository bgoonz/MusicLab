import type { FirebaseApp } from "firebase/app";
import type { AppCheck } from "firebase/app-check";

/**
 * Firebase App Check (decision 15): proves requests come from this app on a real browser, so the
 * free AI and paid credits can't be scripted from elsewhere. On only when the build has
 * VITE_APP_CHECK_SITE_KEY (a reCAPTCHA Enterprise key registered in the Firebase console); the
 * Worker requires it once APP_CHECK is "true".
 */
let appCheck: Promise<AppCheck | null> | null = null;

export function startAppCheck(app: FirebaseApp) {
  const siteKey = import.meta.env.VITE_APP_CHECK_SITE_KEY as string | undefined;
  if (!siteKey || appCheck) return;
  appCheck = import("firebase/app-check")
    .then(({ initializeAppCheck, ReCaptchaEnterpriseProvider }) =>
      initializeAppCheck(app, { provider: new ReCaptchaEnterpriseProvider(siteKey), isTokenAutoRefreshEnabled: true }))
    .catch(() => null);
}

/** The App Check header for a request to the Worker, or nothing when App Check is off or fails. */
export async function appCheckHeaders(): Promise<Record<string, string>> {
  const instance = appCheck ? await appCheck : null;
  if (!instance) return {};
  try {
    const { getToken } = await import("firebase/app-check");
    const { token } = await getToken(instance, false);
    return { "X-Firebase-AppCheck": token };
  } catch {
    return {};
  }
}
