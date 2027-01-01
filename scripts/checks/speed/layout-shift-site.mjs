// The website as the live site serves it, for the layout-shift test (playwright.layout-shift.config.ts):
//   node scripts/checks/speed/layout-shift-site.mjs <app port> <sandbox origin>
//
// Builds the app (into its own folder, so the dev server's dist is left alone), pre-renders the public
// pages with apps/web/prerender-snapshots.ts, and serves the result the way the hosting does: a
// pre-rendered page when there is one, a file when it exists, otherwise the app shell. Without the
// pre-render the dev server can't show what a visitor sees first, which is where most of the live
// site's layout shift came from (docs/plans/layout-shift-e1.md).
//
// Runs fully local: no Firebase config (the community is kept on the test's device) and no catalog
// read (PRERENDER_FIREBASE_PROJECT is empty). The sandbox must already be serving at <sandbox origin>.
import { execFileSync } from "node:child_process";
import {
  createReadStream,
  existsSync,
  readFileSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { createServer } from "node:http";
import { extname, join, normalize, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const [portArg, sandboxOrigin] = process.argv.slice(2);
const port = Number(portArg);
if (!port || !sandboxOrigin) {
  console.error(
    "Usage: node scripts/checks/speed/layout-shift-site.mjs <app port> <sandbox origin>",
  );
  process.exit(1);
}
const root = fileURLToPath(new URL("../../..", import.meta.url));
const outDir = `dist-e2e-layout-shift-${port}`;
const dist = resolve(root, "apps/web", outDir);
const site = `http://localhost:${port}`;
const FREE_API = "http://127.0.0.1:9";

const run = (args, env = {}) =>
  execFileSync("pnpm", args, {
    cwd: root,
    stdio: "inherit",
    env: { ...process.env, ...env },
  });

// Variables set here win over apps/web/.env.local, so nothing reaches a live service. The Worker
// address goes nowhere; the test answers its price offer itself.
run(["--filter", "@practice-lab/web", "run", "build"], {
  WEB_OUT_DIR: outDir,
  VITE_SANDBOX_ORIGIN: sandboxOrigin,
  VITE_FIREBASE_API_KEY: "",
  VITE_FIREBASE_PROJECT_ID: "",
  VITE_FIREBASE_APP_ID: "",
  VITE_FIREBASE_MEASUREMENT_ID: "",
  VITE_APP_CHECK_SITE_KEY: "",
  VITE_SITE_URL: "",
  VITE_CF_ANALYTICS_TOKEN: "",
  VITE_API: "off",
  VITE_FREE_API: FREE_API,
  VITE_FORMSPREE_FORM: "test-form",
});
// A build with no site address writes no sitemap, and the pre-render takes hidden templates out of it.
if (!existsSync(join(dist, "sitemap.xml")))
  writeFileSync(join(dist, "sitemap.xml"), "");
run(["exec", "tsx", "apps/web/prerender-snapshots.ts", dist, site], {
  PRERENDER_FIREBASE_PROJECT: "",
  // Practice pages get their head start only when the build knows where tools run, as the live one does.
  VITE_SANDBOX_ORIGIN: sandboxOrigin,
});

const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript",
  ".css": "text/css",
  ".json": "application/json",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".webp": "image/webp",
  ".woff2": "font/woff2",
  ".txt": "text/plain",
  ".xml": "application/xml",
  ".webmanifest": "application/manifest+json",
};
// The live site's enforced policy (firebase.json), with this sandbox and Worker in place of the live ones.
const live = JSON.parse(readFileSync(join(root, "deploy.json"), "utf8"));
const policy = [
  ...readFileSync(join(root, "firebase.json"), "utf8").matchAll(
    /"key": "Content-Security-Policy",\s*"value": "([^"]+)"/g,
  ),
].map(([, value]) =>
  value
    .replaceAll(live.sandboxOrigin, sandboxOrigin)
    .replaceAll(live.freeApi, FREE_API),
);
if (policy.length !== 1 || !policy[0].includes(sandboxOrigin))
  throw new Error("firebase.json has no one enforced policy with the sandbox.");
const isFile = (path) => existsSync(path) && statSync(path).isFile();

createServer((request, response) => {
  const path = decodeURIComponent(
    new URL(request.url ?? "/", "http://x").pathname,
  );
  const file = normalize(join(dist, path));
  const page = join(file, "index.html");
  const found = !file.startsWith(dist)
    ? null
    : isFile(page)
      ? page
      : isFile(file)
        ? file
        : join(dist, "shell.html");
  response.writeHead(found ? 200 : 404, {
    "Content-Type": TYPES[extname(found ?? "")] ?? "application/octet-stream",
    "Content-Security-Policy": policy[0],
  });
  if (found) createReadStream(found).pipe(response);
  else response.end();
}).listen(port, "localhost", () =>
  console.log(`Built site at ${site} (from apps/web/${outDir})`),
);
