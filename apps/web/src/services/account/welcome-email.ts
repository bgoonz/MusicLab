/**
 * Asks the Worker to send the welcome email (POST /free/welcome), right after a sign-in that made a
 * new account. The Worker decides and sends it at most once per account
 * (apps/worker/src/accounts/welcome-email.ts). Fire and forget: any failure is ignored, sign-in carries on.
 */
export async function requestWelcomeEmail(
  idToken: () => Promise<string>,
): Promise<void> {
  try {
    // Loaded here, not with the sign-in chunk: only new accounts need it.
    const [{ FREE_API }, { workerFetch }] = await Promise.all([
      import("../ai/builds/generation"),
      import("../worker-request"),
    ]);
    if (!FREE_API) return;
    await workerFetch("/free/welcome", {
      idToken: await idToken(),
      appCheck: false,
      body: {},
      // The Worker claims the account's one email before it sends it, so a repeat can't send two.
      retry: "quiet",
    });
  } catch {
    // Offline or the Worker is down: no welcome email, nothing else changes.
  }
}
