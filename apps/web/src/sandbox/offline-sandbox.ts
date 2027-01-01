/**
 * Which sandbox runs a tool (docs/plans/phone-apps/mobile-offline.md). The iOS and Android apps carry a copy of the
 * sandbox, served by their native code from an origin of its own, so templates and saved tools run with no
 * network. Online they use the live sandbox, which is newer. The website has no copy and always uses the
 * live one.
 */

export type Platform = "ios" | "android" | "web";

/** How long the apps wait for the live sandbox before restarting the tool on their own copy. */
export const LIVE_SANDBOX_TIMEOUT_MS = 8_000;

/**
 * The bundled sandbox's origin for this platform, from deploy.json's offlineSandboxOrigins (set only in
 * the app's build, and by the offline browser test as "web"). Null when there is none.
 */
export function offlineSandboxOrigin(
  raw: string | undefined,
  platform: Platform,
): string | null {
  if (!raw) return null;
  try {
    const origins = JSON.parse(raw) as Record<string, unknown>;
    const origin = origins[platform];
    return typeof origin === "string" && origin ? origin : null;
  } catch {
    return null;
  }
}

/** The platform the page runs on: Capacitor puts its global on the page in the apps. */
export function currentPlatform(
  scope: { Capacitor?: { getPlatform?: () => string } } = globalThis as never,
): Platform {
  const platform = scope.Capacitor?.getPlatform?.();
  return platform === "ios" || platform === "android" ? platform : "web";
}

/** The offline browser test's stand-in for the app's copy (tests/e2e/offline/offline.spec.ts). Development only. */
export const TEST_OFFLINE_SANDBOX_KEY = "practice-lab:test-offline-sandbox";

function testOrigin(): string | null {
  if (!import.meta.env.DEV) return null;
  try {
    return localStorage.getItem(TEST_OFFLINE_SANDBOX_KEY);
  } catch {
    return null;
  }
}

export const OFFLINE_SANDBOX_ORIGIN: string | null =
  testOrigin() ??
  offlineSandboxOrigin(
    import.meta.env.VITE_OFFLINE_SANDBOX_ORIGINS as string | undefined,
    currentPlatform(),
  );

/**
 * The page that runs a tool on a sandbox origin (S-8 of professionalization pass 3). The live sandbox on
 * Cloudflare Pages answers `run.html` with a redirect to `/run`, one round trip more per tool, so an https
 * sandbox gets `/run`. The apps' bundled copies (their native code serves files by name) and the local
 * sandbox (http, which the tests address as run.html) keep `run.html`, which every sandbox still serves.
 */
export function sandboxPage(
  origin: string,
  offline: string | null = OFFLINE_SANDBOX_ORIGIN,
): string {
  let https = false;
  try {
    https = new URL(origin).protocol === "https:";
  } catch {
    // Not an address: the plain page name.
  }
  return https && origin !== offline ? "/run" : "/run.html";
}

/**
 * The live sandbox unless there's a copy and either the device is offline or the live sandbox already
 * failed to start (Wi-Fi with no internet, which iOS still calls online).
 */
export function chooseSandboxOrigin({
  live,
  offline,
  online,
  liveFailed,
}: {
  live: string;
  offline: string | null;
  online: boolean;
  liveFailed: boolean;
}): string {
  if (!offline) return live;
  return !online || liveFailed ? offline : live;
}

/**
 * Whether the live sandbox already failed to start in this session (M-7 of professionalization pass 3).
 * Without it, every tool opened on Wi-Fi with no internet waited LIVE_SANDBOX_TIMEOUT_MS before moving to
 * the app's copy, each time. Kept for the page's life (the app is one page); the device going offline and
 * back, which is when the live sandbox may be reachable again, clears it (`forgetLiveSandboxFailureWhenOnline`).
 */
let liveFailedThisSession = false;

export function liveSandboxFailedThisSession(): boolean {
  return liveFailedThisSession;
}

export function rememberLiveSandboxFailed(): void {
  liveFailedThisSession = true;
}

/** Forgets the failure. For the `online` event, and for tests. */
export function forgetLiveSandboxFailure(): void {
  liveFailedThisSession = false;
}

/** Clears the remembered failure when the device comes back online. Once, from the app's page. */
export function forgetLiveSandboxFailureWhenOnline(
  target: Pick<EventTarget, "addEventListener"> | undefined = globalThis.window,
): void {
  target?.addEventListener("online", forgetLiveSandboxFailure);
}
if (OFFLINE_SANDBOX_ORIGIN) forgetLiveSandboxFailureWhenOnline();
