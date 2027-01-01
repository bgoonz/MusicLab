// How many settings the live Worker has. Cloudflare allows 64 per Worker on our plan, plain ones and secrets
// together, and refuses the deploy past that: on 29 December 2026 it refused 67, after the database changes had
// already gone out. scripts/release/worker-settings.test.ts holds the count to MOST_SETTINGS in `npm run checks`, and
// scripts/deploy.mjs asks again before it touches the database.
//   node scripts/release/worker-settings.mjs     prints the count
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

/** Cloudflare's own limit. */
export const CLOUDFLARE_LIMIT = 64;
/** Ours, a little lower, so there is time to make room. */
export const MOST_SETTINGS = 60;

/** Given to `wrangler deploy` by scripts/deploy.mjs, so not in wrangler.toml. */
export const DEPLOY_SETTINGS = ["DEPLOY_COMMIT"];

/**
 * The Worker's secrets, by name only: their values are in Cloudflare and never here. A new secret goes in this list
 * before Bryan sets it (scripts/release/worker-settings.test.ts compares it with what the Worker's code reads).
 */
export const SECRETS = [
  "OPENROUTER_API_KEY",
  "OPENROUTER_PAID_KEY",
  "OPENROUTER_MANAGEMENT_KEY",
  "STAFF_UIDS",
  "GITHUB_TOKEN",
  "STRIPE_SECRET_KEY",
  "STRIPE_WEBHOOK_SECRET",
  "PRACTICE_CODE_SECRET",
  "STEMS_URL",
  "STEMS_SECRET",
  "ALERT_TO",
  "ALERT_FROM",
  "RESEND_API_KEY",
  "WELCOME_REPLY_TO",
  "SIGN_IN_HANDOFF_KEY",
  "GOOGLE_DRIVE_CLIENT_SECRET",
  "CLOUD_TOKEN_KEY",
  // Set on 30 December 2026; read only with POOL_LIVE "true" (docs/plans/ai-and-money/monthly-build-pool.md).
  "CLAUDE_API_KEY",
  "DROPBOX_APP_SECRET",
];
/**
 * Not set (the names Bryan listed on 29 December 2026, and Dropbox's of 30 December, are the ones above), and counted
 * already, so there is room on the day they are: the relay for live lessons.
 */
export const COMING_SECRETS = ["TURN_KEY_ID", "TURN_KEY_API_TOKEN"];

/** The names under [vars] in wrangler.toml, repeats included. */
export function varNames(toml) {
  const lines = toml.split(/\r?\n/);
  const start = lines.findIndex((line) => /^\s*\[vars\]/.test(line));
  if (start < 0) return [];
  const rest = lines.slice(start + 1);
  const end = rest.findIndex((line) => /^\s*\[/.test(line));
  return (end < 0 ? rest : rest.slice(0, end)).flatMap((line) => {
    const name = /^\s*["']?([A-Za-z_][\w-]*)["']?\s*=/.exec(line)?.[1];
    return name ? [name] : [];
  });
}

/** @param {string} toml wrangler.toml's text */
export function countSettings(toml) {
  const plain = varNames(toml);
  const names = new Set([
    ...plain,
    ...DEPLOY_SETTINGS,
    ...SECRETS,
    ...COMING_SECRETS,
  ]);
  const total = names.size;
  return {
    total,
    plain: plain.length,
    ok: total <= MOST_SETTINGS,
    text:
      `the Worker has ${total} settings (${plain.length} in wrangler.toml, ${DEPLOY_SETTINGS.length} from the deploy, ` +
      `${SECRETS.length} secrets, ${COMING_SECRETS.length} secrets to come); we allow ${MOST_SETTINGS}, Cloudflare ${CLOUDFLARE_LIMIT}`,
  };
}

/** @param {string} root the repository */
export const readSettingsCount = (root) =>
  countSettings(readFileSync(join(root, "apps/worker/wrangler.toml"), "utf8"));

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const count = readSettingsCount(join(import.meta.dirname, "../.."));
  console.log(count.text);
  process.exit(count.ok ? 0 : 1);
}
