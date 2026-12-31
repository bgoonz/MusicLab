/**
 * One time only (Bryan's yes, 31 December 2026): feedback sent for credits by accounts that were deleted before the
 * Worker took the sender off such messages itself (`forgetSender`, reward-feedback.ts). It takes off the same things: the
 * account's ID and any email address, the page and the time of day. The words stay. It touches no other table.
 *
 *   npm run forget-old-feedback                         counts, changes nothing
 *   npm run forget-old-feedback -- --apply 7:1a2b3c4d   does exactly what a count found, or nothing
 *
 * It never prints an ID or a message. An account counts as deleted only when Firebase answered normally, said it knows the
 * owner's own account in that same answer, and left this one out, in two separate look-ups. It asks the project the live
 * Worker takes sign-ins from: in another one everybody would look deleted. Anything unexpected stops it all.
 * A name can't be looked up any more, so it says how many messages may hold one: a person reads those.
 */
import { execFileSync } from "node:child_process";
import { createHash, randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { withoutSender } from "../apps/worker/src/feedback/reward-feedback";

const ROOT = resolve(import.meta.dirname, "..");
const DAY_MS = 86_400_000;
/** Words people put before their name; only counted, never changed. */
const MAY_NAME =
  /\b(my name is|i am|i'm|this is|regards|cheers|thanks,|sincerely)\s|^\s*[-–—]\s*\p{Lu}/imu;

export interface Row {
  id: string;
  uid: string;
  message: string;
}

export interface Deps {
  /** Reads or writes the live D1; the rows of the last statement. */
  sql(command: string): Promise<Record<string, unknown>[]>;
  /** Firebase's `accounts:lookup`. */
  lookup(
    body: { localId: string[] } | { email: string[] },
  ): Promise<{ status: number; body: any }>;
  ownerEmail: string;
  say(line: string): void;
  newId?(): string;
}

const quoted = (text: string) => `'${text.replaceAll("'", "''")}'`;
const COUNT_SENT = "SELECT COUNT(*) AS n FROM reward_feedback WHERE uid <> ''";

async function known(
  deps: Deps,
  uids: string[],
  owner: string,
): Promise<Set<string>> {
  const { status, body } = await deps.lookup({ localId: [owner, ...uids] });
  if (status !== 200 || body?.error || !Array.isArray(body?.users))
    throw new Error(`Firebase didn't answer normally (${status}). Stopped.`);
  const found = new Set<string>(
    body.users.map((u: { localId: string }) => u.localId),
  );
  if (!found.has(owner))
    throw new Error("Firebase doesn't know the owner's account. Stopped.");
  return found;
}

/** Those of these accounts that no longer exist, by two look-ups that agree. */
export async function deletedOf(deps: Deps, uids: string[]) {
  const { status, body } = await deps.lookup({ email: [deps.ownerEmail] });
  const owner = body?.users?.[0]?.localId;
  if (status !== 200 || typeof owner !== "string")
    throw new Error("The owner's account can't be looked up. Stopped.");
  for (const uid of uids)
    if (!/^[A-Za-z0-9_-]{6,128}$/.test(uid))
      throw new Error("A message has an ID that isn't an account's. Stopped.");
  const gone: string[] = [];
  for (let i = 0; i < uids.length; i += 50) {
    const batch = uids.slice(i, i + 50);
    const found = await known(deps, batch, owner);
    for (const uid of batch) if (!found.has(uid)) gone.push(uid);
  }
  // Again, each by itself: one that turns up now was never deleted, so the first answer can't be trusted.
  for (const uid of gone)
    if ((await known(deps, [uid], owner)).has(uid))
      throw new Error("Two look-ups of an account disagree. Stopped.");
  return new Set(gone);
}

/** Counts; with `apply` (the count's own code) also does it. */
export async function run(deps: Deps, apply?: string) {
  const rows = (await deps.sql(
    "SELECT id, uid, message FROM reward_feedback WHERE uid <> '' ORDER BY id",
  )) as unknown as Row[];
  const gone = await deletedOf(deps, [...new Set(rows.map((r) => r.uid))]);
  const old = rows.filter((r) => gone.has(r.uid));
  const cleaned = old.map((r) => ({
    ...r,
    clean: withoutSender(r.message, { uid: r.uid }),
  }));
  const code = `${old.length}:${createHash("sha256")
    .update(JSON.stringify(old.map((r) => [r.id, r.uid, r.message])))
    .digest("hex")
    .slice(0, 8)}`;
  const names = old.filter((r) => MAY_NAME.test(r.message)).length;
  const count = {
    messages: rows.length,
    accounts: new Set(rows.map((r) => r.uid)).size,
    deletedAccounts: gone.size,
    old: old.length,
    withIdOrEmail: cleaned.filter((r) => r.clean !== r.message).length,
    mayHoldAName: names,
    code,
  };
  deps.say(
    `${count.messages} messages with an account's ID, from ${count.accounts} accounts. ${count.deletedAccounts} of those accounts no longer exist; they sent ${count.old} messages.`,
  );
  deps.say(
    `Of these ${count.old}, ${count.withIdOrEmail} have an ID or email address in their words, and ${names} may have a name.`,
  );
  if (apply === undefined) {
    deps.say(`Nothing was changed. To do it: --apply ${code}`);
    return count;
  }
  if (apply !== code)
    throw new Error(
      `This isn't what was counted before (now ${code}). Nothing was changed: count again.`,
    );
  if (!old.length) {
    deps.say("Nothing to do.");
    return count;
  }
  const newId = deps.newId ?? randomUUID;
  // As forgetSender. Each row only while it is still the one that was read.
  await deps.sql(
    cleaned
      .map(
        (r) =>
          `UPDATE reward_feedback SET id = ${quoted(newId())}, uid = '', message = ${quoted(r.clean)}, page = NULL, created_at = created_at - created_at % ${DAY_MS}, decided_at = NULL WHERE id = ${quoted(r.id)} AND uid = ${quoted(r.uid)};`,
      )
      .join("\n"),
  );
  const [left] = await deps.sql(COUNT_SENT);
  if (Number(left?.n) !== rows.length - old.length)
    throw new Error(
      `Done, but ${String(left?.n)} messages have an ID now, not ${rows.length - old.length}. Look before running it again.`,
    );
  deps.say(`Done: ${old.length} messages no longer lead to an account.`);
  return count;
}

/** The Firebase project of the live site, as the Worker and the deploys both name it. */
export function liveProject(wrangler: string, deploy: string): string {
  const worker = /^FIREBASE_PROJECT_ID\s*=\s*"([^"]+)"/m.exec(wrangler)?.[1];
  const site = (JSON.parse(deploy) as { firebaseProject?: string })
    .firebaseProject;
  if (!worker || worker !== site)
    throw new Error("The Worker and deploy.json name different projects.");
  return worker;
}

async function main(args: string[]) {
  const at = args.indexOf("--apply");
  if (args.length && (at !== 0 || args.length !== 2))
    throw new Error("Only --apply <code from a count> is understood.");
  const { liveTransport } = await import("./tool");
  const live = await liveTransport();
  const rules = readFileSync(join(ROOT, "firestore.rules"), "utf8");
  const ownerEmail = /request\.auth\.token\.email == '([^']+)'/.exec(
    rules,
  )?.[1];
  if (!ownerEmail) throw new Error("No owner in firestore.rules.");
  const project = liveProject(
    readFileSync(join(ROOT, "apps/worker/wrangler.toml"), "utf8"),
    readFileSync(join(ROOT, "deploy.json"), "utf8"),
  );
  await run(
    {
      ownerEmail,
      say: (line) => console.log(line),
      lookup: (body) =>
        live.auth("POST", `/v1/projects/${project}/accounts:lookup`, body),
      async sql(command) {
        let out: string;
        try {
          out = execFileSync(
            "pnpm",
            [
              ...["exec", "wrangler", "d1", "execute", "practice-lab-free"],
              ...["--remote", "--json", "--command", command],
            ],
            {
              cwd: join(ROOT, "apps/worker"),
              encoding: "utf8",
              stdio: ["ignore", "pipe", "ignore"],
              maxBuffer: 64 * 1024 * 1024,
            },
          );
        } catch {
          // Its own message has the command in it, with IDs and words.
          throw new Error("The database didn't answer. Stopped.");
        }
        const results = JSON.parse(out) as {
          success: boolean;
          results: Record<string, unknown>[];
        }[];
        if (!results.length || results.some((r) => !r.success))
          throw new Error("The database refused. Stopped.");
        return results.at(-1)!.results;
      },
    },
    at === 0 ? args[1] : undefined,
  );
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  main(process.argv.slice(2)).catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : "Stopped.");
    process.exitCode = 1;
  });
