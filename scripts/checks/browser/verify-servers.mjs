// Called by Playwright after webServer startup, before opening any browsers.
export default async function verifyServers() {
  const {
    PL_E2E_ID: id,
    E2E_APP_PORT: app,
    E2E_SANDBOX_PORT: sandbox,
  } = process.env;
  if (!id) throw Error("Missing test server identity");
  await Promise.all(
    [
      ["app", "http://localhost:" + app + "/"],
      ["sandbox", "http://127.0.0.1:" + sandbox + "/run.html"],
    ].map(async ([role, url]) => {
      const response = await fetch(url, {
        redirect: "error",
        signal: AbortSignal.timeout(5000),
      });
      await response.body?.cancel();
      if (!response.ok || response.headers.get("x-pl-run") !== role + "-" + id)
        throw Error("Unexpected " + role + " server on " + url);
    }),
  );
}
