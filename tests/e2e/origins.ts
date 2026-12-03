/**
 * Where the e2e tests run the app and the sandbox. The defaults are the dev servers' own ports, so
 * `npx playwright test` reuses a running `npm run dev`. To run beside another session's servers, pick
 * spare ports: `E2E_APP_PORT=5273 E2E_SANDBOX_PORT=5274 npx playwright test`. playwright.config.ts
 * then starts its own pair there, with the sandbox built into its own folder (dist-e2e-<port>), so the
 * shared dev servers and their build are left alone.
 */
export const APP_PORT = Number(process.env.E2E_APP_PORT ?? 5173);
export const SANDBOX_PORT = Number(process.env.E2E_SANDBOX_PORT ?? 5174);

/** The app on localhost and the sandbox on 127.0.0.1: different sites, as in production. */
export const APP_ORIGIN = `http://localhost:${APP_PORT}`;
export const SANDBOX_ORIGIN = `http://127.0.0.1:${SANDBOX_PORT}`;

/** True when the tests run on ports other than the dev servers' own. */
export const SPARE_PORTS = APP_PORT !== 5173 || SANDBOX_PORT !== 5174;
