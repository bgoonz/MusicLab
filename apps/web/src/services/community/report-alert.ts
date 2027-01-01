/**
 * Asks the Worker to email the people who run Practice Lab about a report just filed
 * (POST /free/report-alert, apps/worker/src/community/report-alert.ts), so it's looked at within a day
 * (App Review 1.2, 4.7.1). The report itself is already in Firestore. Fire and forget: any failure
 * is ignored, and the admin page still lists the report.
 */
export async function requestReportAlert(
  idToken: () => Promise<string | null>,
  publishedId: string,
  reason: string,
): Promise<void> {
  try {
    const [{ FREE_API }, { workerFetch }] = await Promise.all([
      import("../ai/builds/generation"),
      import("../worker-request"),
    ]);
    const token = FREE_API ? await idToken() : null;
    if (!token) return;
    await workerFetch("/free/report-alert", {
      idToken: token,
      appCheck: false,
      body: { publishedId, reason },
    });
  } catch {
    // Offline, over the limit, or the Worker is down: the report is filed all the same.
  }
}
