// Builds and publishes the live site from deploy.json:
//   node scripts/deploy.mjs app       the app on Firebase Hosting (needs `firebase login`)
//   node scripts/deploy.mjs sandbox   the sandbox and sounds on Cloudflare Pages (needs `npx wrangler login`)
//   node scripts/deploy.mjs worker    the free-builds API on Cloudflare Workers (needs `npx wrangler login`)
//   node scripts/deploy.mjs rules     the Firestore security rules and indexes (needs `firebase login`)
// The app and rules deploys first compile the security rules (a dry run that releases nothing) and stop
// if they don't compile, since a broken rules file once went unnoticed for a whole merge.
import { execSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const root = join(import.meta.dirname, "..");
const config = JSON.parse(readFileSync(join(root, "deploy.json"), "utf8"));
const which = process.argv[2];

// The names end up in shell commands, so accept only what the providers allow: lowercase letters,
// digits and dashes.
const NAME = /^[a-z0-9][a-z0-9-]{0,62}$/;
for (const key of ["firebaseProject", "pagesProject"]) {
  if (!NAME.test(String(config[key] ?? ""))) {
    console.error(`deploy.json: "${key}" must be lowercase letters, digits and dashes.`);
    process.exit(1);
  }
}
const run = (command, cwd = root) => {
  console.log(`\n> ${command}`);
  execSync(command, { cwd, stdio: "inherit" });
};

const checkRules = () => run(`npx firebase deploy --only firestore:rules --dry-run --project ${config.firebaseProject}`);

if (which === "app") {
  checkRules();
  run("node scripts/build-prod.mjs app");
  run(`npx firebase deploy --only hosting --project ${config.firebaseProject}`);
} else if (which === "rules") {
  checkRules();
  run(`npx firebase deploy --only firestore:rules,firestore:indexes --project ${config.firebaseProject}`);
} else if (which === "sandbox") {
  run("node scripts/build-prod.mjs sandbox");
  // Wrangler refuses to run from a workspace root, so it runs in the sandbox app's folder.
  run(`npx --yes wrangler@4 pages deploy dist-prod --project-name ${config.pagesProject} --branch main --commit-dirty=true`, join(root, "apps/sandbox"));
} else if (which === "worker") {
  // Database changes first, then the code that uses them. wrangler.toml runs the Vite build.
  run("npx --yes wrangler@4 d1 migrations apply practice-lab-free --remote", join(root, "apps/worker"));
  run("npx --yes wrangler@4 deploy", join(root, "apps/worker"));
} else {
  console.error("Usage: node scripts/deploy.mjs app|rules|sandbox|worker");
  process.exit(1);
}
