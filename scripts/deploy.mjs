// Builds and publishes the live site from deploy.json:
//   node scripts/deploy.mjs app       the app on Firebase Hosting (needs `firebase login`)
//   node scripts/deploy.mjs sandbox   the sandbox and sounds on Cloudflare Pages (needs `npx wrangler login`)
import { execSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const root = join(import.meta.dirname, "..");
const config = JSON.parse(readFileSync(join(root, "deploy.json"), "utf8"));
const which = process.argv[2];
const run = (command) => {
  console.log(`\n> ${command}`);
  execSync(command, { cwd: root, stdio: "inherit" });
};

if (which === "app") {
  run("node scripts/build-prod.mjs app");
  run(`npx firebase deploy --only hosting --project ${config.firebaseProject}`);
} else if (which === "sandbox") {
  run("node scripts/build-prod.mjs sandbox");
  run(`npx --yes wrangler@4 pages deploy apps/sandbox/dist-prod --project-name ${config.pagesProject} --branch main --commit-dirty=true`);
} else {
  console.error("Usage: node scripts/deploy.mjs app|sandbox");
  process.exit(1);
}
