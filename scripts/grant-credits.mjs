#!/usr/bin/env node
/**
 * Add credits to an account by hand, e.g. the $5 (500 credits) reward for reporting a paid AI
 * limit (the "paid AI limit report" emails carry the account id):
 *
 *   node scripts/grant-credits.mjs <account-id> 500 "Reward: paid AI limit report"
 *
 * Writes a `grant` entry to the live ledger (D1), so it asks before running. Each grant gets a
 * unique ref from the account, amount and today's date, so running the same line twice in a day
 * adds the credits once. Granted credits can be spent but aren't refundable (credits.md).
 */
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { createInterface } from "node:readline/promises";

const [uid, creditsArg, ...noteParts] = process.argv.slice(2);
const credits = Number(creditsArg);
if (
  !uid ||
  !/^[A-Za-z0-9_-]{6,128}$/.test(uid) ||
  !Number.isInteger(credits) ||
  credits <= 0 ||
  credits > 5000
) {
  console.error(
    'Usage: node scripts/grant-credits.mjs <account-id> <credits, 1–5000> ["note"]',
  );
  process.exit(1);
}
// Credits per dollar of AI, from the packs in apps/worker/src/settings.ts: 500 credits = 3,571,429 millionths of a dollar.
const amountMicro = Math.round((credits * 3_571_429) / 500);
const note = (noteParts.join(" ") || "Grant").replace(/'/g, "''").slice(0, 300);
const day = new Date().toISOString().slice(0, 10);
const ref = `manual:${uid}:${credits}:${day}`;
const now = Date.now();
const id = randomUUID();

const sql = [
  `INSERT OR IGNORE INTO credit_accounts (uid, updated_at) VALUES ('${uid}', ${now});`,
  // Only add to the balance if this grant's ref is new, then record it.
  `UPDATE credit_accounts SET balance_micro = balance_micro + ${amountMicro}, updated_at = ${now} WHERE uid = '${uid}' AND NOT EXISTS (SELECT 1 FROM credit_entries WHERE kind = 'grant' AND ref = '${ref}');`,
  `INSERT OR IGNORE INTO credit_entries (id, uid, kind, amount_micro, balance_after_micro, ref, note, created_at) VALUES ('${id}', '${uid}', 'grant', ${amountMicro}, (SELECT balance_micro FROM credit_accounts WHERE uid = '${uid}'), '${ref}', '${note}', ${now});`,
].join(" ");

const rl = createInterface({ input: process.stdin, output: process.stdout });
const answer = await rl.question(
  `Add ${credits} credits to ${uid} on the LIVE ledger ("${noteParts.join(" ") || "Grant"}")? Type yes: `,
);
rl.close();
if (answer.trim().toLowerCase() !== "yes") process.exit(0);

execFileSync(
  "pnpm",
  [
    "exec",
    "wrangler",
    "d1",
    "execute",
    "practice-lab-free",
    "--remote",
    "--command",
    sql,
  ],
  { cwd: new URL("../apps/worker/", import.meta.url), stdio: "inherit" },
);
console.log(
  `Done. Check (in apps/worker): pnpm exec wrangler d1 execute practice-lab-free --remote --command "SELECT kind, amount_micro, note, created_at FROM credit_entries WHERE uid = '${uid}' ORDER BY created_at DESC LIMIT 3"`,
);
