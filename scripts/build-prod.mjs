// Builds the live site from deploy.json:
//   node scripts/build-prod.mjs [app|sandbox]   (both when no argument is given)
//   node scripts/build-prod.mjs native          the iOS and Android app's web bundle (apps/web/dist-native),
//                                               never part of "all" (docs/plans/phone-apps/capacitor-app.md)
// The sandbox build gets the production origins and a Cloudflare Pages _headers file; the app
// build gets the sandbox origin, the site URL (for canonical links and the sitemap) and the
// optional feedback form and analytics token. Neither build needs the API server.
import { execSync } from "node:child_process";
import { readFileSync, unlinkSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { cloudflareHeadersFile } from "../apps/sandbox/headers.mjs";
import { copyOfflineSandbox } from "./release/assets/offline-sandbox.mjs";
import { appOnlyCodeIn } from "./release/website-bundle.mjs";

const root = join(import.meta.dirname, "..");
// DEPLOY_CONFIG points at another settings file, e.g. to try a production build locally.
const config = JSON.parse(
  readFileSync(process.env.DEPLOY_CONFIG ?? join(root, "deploy.json"), "utf8"),
);
const which = process.argv[2] ?? "all";

/** @param {string} command @param {Record<string, string>} env */
function run(command, env) {
  console.log(`\n> ${command}`);
  execSync(command, {
    cwd: root,
    stdio: "inherit",
    env: { ...process.env, ...env },
  });
}

if (which === "all" || which === "sandbox") {
  const origins = {
    sandboxOrigin: config.sandboxOrigin,
    appOrigins: config.appOrigins,
  };
  // --bypass-lock: the dev watcher (npm run dev) may be building dist/ at the same time; this writes dist-prod/.
  run("pnpm --filter @practice-lab/sandbox run build --bypass-lock", {
    SANDBOX_ORIGIN: origins.sandboxOrigin,
    APP_ORIGINS: origins.appOrigins.join(","),
    SANDBOX_OUT_DIR: "dist-prod",
  });
  writeFileSync(
    join(root, "apps/sandbox/dist-prod/_headers"),
    cloudflareHeadersFile(origins),
  );
  console.log(
    `Sandbox built for ${origins.sandboxOrigin}, embeddable by ${origins.appOrigins.join(", ")}`,
  );
}

/**
 * The live site needs the Firebase web config (apps/web/.env.local, or the environment), or it is
 * built with accounts switched off and nobody can sign in (this shipped once, 4 December 2026, from
 * a folder without the file). Only the names are checked; the values are never printed.
 */
function requireFirebaseConfig() {
  const names = [
    "VITE_FIREBASE_API_KEY",
    "VITE_FIREBASE_PROJECT_ID",
    "VITE_FIREBASE_APP_ID",
  ];
  let file = "";
  try {
    file = readFileSync(join(root, "apps/web/.env.local"), "utf8");
  } catch {
    // no file: the environment may still carry them
  }
  const defined = (name) =>
    Boolean(process.env[name]) ||
    new RegExp(`^\\s*${name}\\s*=\\s*\\S`, "m").test(file);
  const missing = names.filter((name) => !defined(name));
  if (missing.length) {
    console.error(
      `\nRefusing to build the live site: ${missing.join(", ")} not set. Copy apps/web/.env.local into this folder (a worktree has none), then build again.`,
    );
    process.exit(1);
  }
}

/** The environment both the website and the app are built with. */
function webEnv() {
  return {
    VITE_SANDBOX_ORIGIN: config.sandboxOrigin,
    VITE_SITE_URL: config.siteUrl,
    // The live site has no API server: generation uses each person's own OpenRouter key.
    VITE_API: "off",
    VITE_FORMSPREE_FORM: config.formspreeForm ?? "",
    // The free-builds Worker (apps/worker); empty means no free builds on this deployment.
    VITE_FREE_API: config.freeApi ?? "",
    VITE_CF_ANALYTICS_TOKEN: config.cloudflareAnalyticsToken ?? "",
    ...(config.firebaseMeasurementId
      ? { VITE_FIREBASE_MEASUREMENT_ID: config.firebaseMeasurementId }
      : {}),
    // Firebase App Check's reCAPTCHA Enterprise site key (public). The Worker needs its tokens on
    // checkout and paid requests once APP_CHECK is "true" in apps/worker/wrangler.toml.
    ...(config.appCheckSiteKey
      ? { VITE_APP_CHECK_SITE_KEY: config.appCheckSiteKey }
      : {}),
  };
}

function gitCommit() {
  try {
    return execSync("git rev-parse --short HEAD", { cwd: root })
      .toString()
      .trim();
  } catch {
    return ""; // not a git checkout
  }
}

if (which === "all" || which === "app") {
  requireFirebaseConfig();
  run("pnpm --filter @practice-lab/web run build", webEnv());
  // The website carries none of the app's native code (scripts/release/website-bundle.mjs).
  const appOnly = appOnlyCodeIn(join(root, "apps/web/dist"));
  if (appOnly.length)
    throw new Error(
      `The website's build carries app-only code: ${appOnly.map((f) => `${f.plugin} in ${f.file}`).join(", ")}`,
    );
  // Render the public pages in headless Chromium so search engines get their text without
  // JavaScript, and write the shells firebase.json serves (shell.html, app.html, 404.html).
  run(
    `pnpm exec tsx apps/web/prerender-snapshots.ts apps/web/dist ${JSON.stringify(config.siteUrl)}`,
    { VITE_SANDBOX_ORIGIN: config.sandboxOrigin },
  );
  // Read by the admin dashboard and by the reload banner. `change` is the newest commit the
  // admin change log would show (handoff notes skipped), written by the changelog Vite plugin.
  const commit = gitCommit();
  let change = "";
  const changeFile = join(root, "apps/web/dist/latest-change.json");
  try {
    const latest = JSON.parse(readFileSync(changeFile, "utf8"));
    if (latest && typeof latest.subject === "string")
      change = latest.subject.slice(0, 180);
    unlinkSync(changeFile);
  } catch {
    // The build had no git history.
  }
  writeFileSync(
    join(root, "apps/web/dist/deploy-meta.json"),
    JSON.stringify({
      deployedAt: new Date().toISOString(),
      commit,
      ...(change ? { change } : {}),
    }),
  );
  console.log(
    change
      ? `Latest change: ${change}`
      : "No latest change recorded for the reload banner.",
  );
  console.log(`App built for ${config.siteUrl}`);
}

/**
 * The iOS and Android app's web bundle: the same app with VITE_TARGET=native, which leaves out the AI
 * builder, every AI feature, billing and Admin (apps/web/src/platform.ts). No pre-rendered pages (the app
 * has one index.html) and no deploy-meta.json (the app checks app-versions.json on the live site
 * instead). Analytics stays off: the app's privacy labels say no usage data is collected.
 * That includes the website's Cloudflare beacon, which this build clears.
 * `npx cap sync` in apps/mobile copies the result into the iOS and Android projects.
 */
if (which === "native") {
  requireFirebaseConfig();
  const {
    VITE_FIREBASE_MEASUREMENT_ID: _analytics,
    VITE_APP_CHECK_SITE_KEY: _recaptcha,
    ...env
  } = webEnv();
  // A Firebase measurement ID from the environment or .env.local would still switch analytics on.
  run("pnpm --filter @practice-lab/web run build", {
    ...env,
    VITE_TARGET: "native",
    WEB_OUT_DIR: "dist-native",
    VITE_FIREBASE_MEASUREMENT_ID: "",
    // The website token in deploy.json must not reach the app bundle.
    VITE_CF_ANALYTICS_TOKEN: "",
    // Google sign-in in the app: the project's iOS OAuth client (public; services/sign-in/native-sign-in.ts).
    VITE_GOOGLE_IOS_CLIENT_ID: config.googleIosClientId ?? "",
    // The sandbox inside the app, used when offline (apps/web/src/sandbox/offline-sandbox.ts).
    VITE_OFFLINE_SANDBOX_ORIGINS: JSON.stringify(config.offlineSandboxOrigins),
    // Shown in the app's Settings → About, so anyone can tell which build is installed.
    VITE_APP_BUILD: gitCommit(),
    VITE_APP_BUILT_AT: new Date().toISOString(),
  });
  const out = join(root, "apps/web/dist-native");
  try {
    unlinkSync(join(out, "latest-change.json"));
  } catch {
    // The build had no git history.
  }
  writeFileSync(
    join(out, "app-build.json"),
    JSON.stringify({ builtAt: new Date().toISOString(), commit: gitCommit() }),
  );
  // The sandbox inside the app, for templates and saved tools with no network (docs/plans/phone-apps/mobile-offline.md).
  // Its code doesn't depend on its own origin, so one build serves both platforms' origins.
  const appOrigins = config.appOrigins.filter(
    (/** @type {string} */ origin) =>
      origin === "capacitor://localhost" || origin === "https://localhost",
  );
  run("pnpm --filter @practice-lab/sandbox run build --bypass-lock", {
    SANDBOX_ORIGIN: config.offlineSandboxOrigins.ios,
    APP_ORIGINS: appOrigins.join(","),
    SANDBOX_OUT_DIR: "dist-offline",
  });
  const offline = copyOfflineSandbox({
    from: join(root, "apps/sandbox/dist-offline"),
    to: join(out, "offline-sandbox"),
    origins: config.offlineSandboxOrigins,
    appOrigins,
  });
  // Bryan's limit is 100 MB; stop well before it (docs/plans/phone-apps/mobile-offline.md).
  if (offline.bytes > 60e6)
    throw new Error(
      `The offline sandbox is ${(offline.bytes / 1e6).toFixed(1)} MB: more than the 60 MB this app allows.`,
    );
  console.log(
    `Offline sandbox: ${offline.files} files, ${(offline.bytes / 1e6).toFixed(1)} MB (keep it well under 100 MB)`,
  );
  console.log(`App bundle built in apps/web/dist-native for ${config.siteUrl}`);
}
