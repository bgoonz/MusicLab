import type { FreeStatus } from "@practice-lab/protocol";
import { describe, expect, it } from "vitest";
import {
  availability,
  blockedBy,
  canRun,
  defaultPayer,
  lookupAt,
  payWithFor,
  payerFor,
  type Payer,
  type RequestKind,
} from "./ai-payer";

const none = { key: false, free: false, credits: false };

interface Account {
  key?: boolean;
  guest?: boolean;
  /** Free builds, fixes and lesson or planner requests left. */
  left?: [builds: number, fixes: number, assists: number];
  credits?: boolean;
  paused?: boolean;
  budgetOpen?: boolean;
  /** What the month's shared pool would pay for. */
  pool?: "open" | "fixes";
}

const status = (a: Account): FreeStatus =>
  ({
    remaining: a.left?.[0] ?? 0,
    repairsRemaining: a.left?.[1] ?? 0,
    assists: { remaining: a.left?.[2] ?? 0 },
    budgetOpen: a.budgetOpen ?? true,
    paused: a.paused ?? false,
    credits: { ready: a.credits ?? false },
  }) as FreeStatus;

const canOf = (a: Account) =>
  availability({
    key: a.key ?? false,
    guest: a.guest ?? false,
    free: status(a),
    pool: a.pool ? { open: a.pool === "open", fixes: true } : null,
  });

/** What a request does: "key", the purse it names, "either" (free fix, then credits), or "no" (refused here). */
function pays(a: Account, saved: Payer | null, kind: RequestKind) {
  const can = canOf(a);
  const payer = payerFor(kind, saved, can, true);
  if (!canRun(kind, payer, can)) return "no";
  if (payer === "key") return "key";
  return payWithFor(kind, payer, can) ?? "either";
}
const row = (a: Account, saved: Payer | null) =>
  (["build", "fix", "assist"] as const)
    .map((kind) => pays(a, saved, kind))
    .join(" ");

describe("defaultPayer", () => {
  it("prefers a key, then free, then credits, else key", () => {
    expect(defaultPayer({ key: true, free: true, credits: true })).toBe("key");
    expect(defaultPayer({ ...none, free: true, credits: true })).toBe("free");
    expect(defaultPayer({ ...none, credits: true })).toBe("credits");
    expect(defaultPayer(none)).toBe("key");
  });
});

// A change is paid like a build: the Worker has no separate count for it. Each result reads
// "build-or-change fix assist".
describe("who pays, row by row", () => {
  const table: [string, Account, Payer | null, string][] = [
    // Nobody has chosen: key, then free, then credits, for each kind on its own.
    [
      "everything",
      { key: true, left: [2, 0, 10], credits: true },
      null,
      "key key key",
    ],
    ["all free left", { left: [2, 0, 10] }, null, "free free free"],
    [
      "all free left, credits",
      { left: [2, 0, 10], credits: true },
      null,
      "free free free",
    ],
    // 10-1: bought credits with free fixes left over.
    [
      "builds gone, fixes left, credits",
      { left: [0, 4, 0], credits: true },
      null,
      "credits either credits",
    ],
    [
      "builds and fixes gone, credits",
      { left: [0, 0, 0], credits: true },
      null,
      "credits credits credits",
    ],
    // Builds used up with fixes left and no credits: sent, and the Worker says what is used up.
    ["builds gone, fixes left", { left: [0, 4, 0] }, null, "free free no"],
    // 10-6: free lesson and planner requests outlast the free builds.
    ["only assists left", { left: [0, 0, 10] }, null, "no no free"],
    [
      "only assists left, credits",
      { left: [0, 0, 10], credits: true },
      null,
      "credits credits free",
    ],
    [
      "assists gone, builds left, credits",
      { left: [1, 2, 0], credits: true },
      null,
      "free free credits",
    ],
    ["nothing", {}, null, "no no no"],
    // 10-2: paused free AI never stops credits.
    [
      "paused, credits",
      { left: [2, 4, 10], paused: true, credits: true },
      null,
      "credits credits credits",
    ],
    [
      "paused, no credits",
      { left: [2, 4, 10], paused: true },
      null,
      "no no no",
    ],
    [
      "paused, key",
      { left: [2, 4, 10], paused: true, key: true, credits: true },
      null,
      "key key key",
    ],
    [
      "shared budget spent, credits",
      { left: [2, 4, 10], budgetOpen: false, credits: true },
      null,
      "credits credits credits",
    ],
    [
      "signed out",
      { guest: true, left: [2, 4, 10], credits: true },
      null,
      "no no no",
    ],
    // The month's shared pool builds for anyone, never lesson notes or the planner.
    ["signed out, pool", { guest: true, pool: "open" }, null, "free free no"],
    [
      "signed out, free chosen, pool",
      { guest: true, pool: "open" },
      "free",
      "free free no",
    ],
    [
      "signed out, only the pool's fixes",
      { guest: true, pool: "fixes" },
      null,
      "free free no",
    ],
    [
      "signed out, pool, key",
      { guest: true, pool: "open", key: true },
      null,
      "key key key",
    ],
    ["everything used, pool", { pool: "open" }, null, "free free no"],
    // Their model and effort stay theirs; the Worker still asks the pool first and charges nothing if it pays.
    [
      "everything used, pool, credits",
      { pool: "open", credits: true },
      null,
      "credits credits credits",
    ],
    [
      "free chosen, everything used, pool, credits",
      { pool: "open", credits: true },
      "free",
      "credits credits credits",
    ],
    // Saved credits: always credits, or nothing.
    [
      "credits chosen, free left",
      { left: [2, 4, 10], credits: true, key: true },
      "credits",
      "credits credits credits",
    ],
    [
      "credits chosen, paused",
      { paused: true, credits: true },
      "credits",
      "credits credits credits",
    ],
    [
      "credits chosen, too few",
      { left: [2, 4, 10], key: true },
      "credits",
      "no no no",
    ],
    // Saved key: always the key, or nothing.
    [
      "key chosen",
      { key: true, left: [2, 4, 10], credits: true },
      "key",
      "key key key",
    ],
    [
      "key chosen, not added",
      { left: [2, 4, 10], credits: true },
      "key",
      "no no no",
    ],
    // Saved free: free first, then the default order (Bryan, 30 December).
    [
      "free chosen",
      { left: [2, 0, 10], credits: true, key: true },
      "free",
      "free free free",
    ],
    [
      "free chosen, builds gone",
      { left: [0, 4, 10], credits: true },
      "free",
      "credits either free",
    ],
    [
      "free chosen, builds gone, no credits",
      { left: [0, 4, 10] },
      "free",
      "free free free",
    ],
    // A free fix only covers a tool the free AI made. For any other the Worker says no, and the key pays
    // (services/ai/free-then-key.ts).
    [
      "free chosen, builds gone, credits, key",
      { left: [0, 4, 10], credits: true, key: true },
      "free",
      "key free free",
    ],
    [
      "free chosen, builds gone, key",
      { left: [0, 4, 10], key: true },
      "free",
      "key free free",
    ],
    [
      "free chosen, only assists",
      { left: [0, 0, 10], credits: true },
      "free",
      "credits credits free",
    ],
    [
      "free chosen, assists gone",
      { left: [2, 4, 0], credits: true },
      "free",
      "free free credits",
    ],
    [
      "free chosen, all gone",
      { credits: true },
      "free",
      "credits credits credits",
    ],
    ["free chosen, all gone, no credits", {}, "free", "no no no"],
    [
      "free chosen, paused",
      { left: [2, 4, 10], paused: true, credits: true },
      "free",
      "credits credits credits",
    ],
    [
      "free chosen, paused, no credits",
      { left: [2, 4, 10], paused: true },
      "free",
      "no no no",
    ],
    [
      "free chosen, shared budget spent",
      { left: [2, 4, 10], budgetOpen: false, credits: true },
      "free",
      "credits credits credits",
    ],
    [
      "free chosen, all gone, key",
      { credits: true, key: true },
      "free",
      "key key key",
    ],
  ];
  for (const [name, account, saved, expected] of table)
    it(`${name}${saved ? "" : " (not chosen)"}: ${expected}`, () => {
      expect(row(account, saved)).toBe(expected);
    });

  it("spends credits only when free AI and a key can't pay, or credits were chosen, whatever the account", () => {
    const yes = [false, true];
    for (const key of yes)
      for (const credits of yes)
        for (const paused of yes)
          for (const budgetOpen of yes)
            for (const builds of [0, 1])
              for (const fixes of [0, 1])
                for (const assists of [0, 1])
                  for (const kind of ["build", "fix", "assist"] as const) {
                    const account: Account = {
                      key,
                      credits,
                      paused,
                      budgetOpen,
                      left: [builds, fixes, assists],
                    };
                    const open = budgetOpen && !paused;
                    const free =
                      open &&
                      (kind === "assist"
                        ? assists > 0
                        : builds > 0 || (kind === "fix" && fixes > 0));
                    // Free first, and never stopped while credits could pay.
                    const chose = pays(account, "free", kind);
                    if (chose === "credits" || chose === "either")
                      expect(key, "a key comes first").toBe(false);
                    if (chose === "credits") expect(free).toBe(false);
                    if (credits || key) expect(chose).not.toBe("no");
                    if (free && !key)
                      expect(["free", "either"]).toContain(chose);
                    expect(["key", "no"]).toContain(pays(account, "key", kind));
                    expect(pays(account, "credits", kind)).toBe(
                      credits ? "credits" : "no",
                    );
                  }
  });
});

describe("payerFor", () => {
  it("keeps free chosen while the allowance is still loading", () => {
    const can = availability({ key: true, guest: false, free: null });
    expect(payerFor("build", "free", can, false)).toBe("free");
    expect(payerFor("build", "free", can, true)).toBe("key");
  });

  it("asks the free AI first when what is left couldn't be read, instead of moving to the key", () => {
    const unread = { guest: false, free: null, unread: true };
    const can = availability({ key: true, ...unread });
    expect(payerFor("build", "free", can, true)).toBe("free");
    expect(canRun("build", "free", can)).toBe(true);
    // With nothing to go on to, the page says it couldn't be checked.
    expect(availability({ key: false, ...unread }).build.free).toBe(false);
  });

  it("shows free, so the message says what is used up, while another kind is still free", () => {
    expect(payerFor("assist", null, canOf({ left: [1, 2, 0] }), true)).toBe(
      "free",
    );
    expect(payerFor("build", null, canOf({}), true)).toBe("key");
  });
});

describe("blockedBy", () => {
  const why = (
    kind: "build" | "assist",
    account: Account | null,
    saved: Payer | null = null,
  ) => {
    const free = account && status(account);
    const can = availability({ key: false, guest: false, free });
    return blockedBy(kind, {
      saved,
      payer: payerFor(kind, saved, can, true),
      free,
      failed: !account,
    });
  };

  it("says what is only out of reach for now, before asking for a key", () => {
    for (const saved of [null, "free"] as const) {
      expect(why("build", null, saved)).toBe("unread");
      expect(why("assist", null, saved)).toBe("unread");
      const spent = { left: [2, 0, 10] as [number, number, number] };
      expect(why("build", { ...spent, budgetOpen: false }, saved)).toBe(
        "budget",
      );
      expect(why("assist", { ...spent, paused: true }, saved)).toBe("paused");
    }
  });

  it("asks for a key once the allowance is used up, also with the shared budget spent", () => {
    expect(why("build", {})).toBe("key");
    expect(why("build", { budgetOpen: false })).toBe("key");
    // Another kind is still free: the message says which is used up.
    expect(why("build", { left: [0, 0, 5] })).toBe("used-up");
  });

  it("keeps to what was chosen: a key that isn't there, or credits that ran out", () => {
    expect(why("build", null, "key")).toBe("key");
    expect(why("build", { left: [2, 0, 0], paused: true }, "key")).toBe("key");
    expect(why("build", { left: [2, 0, 0] }, "credits")).toBe("credits");
  });

  it("says nothing while the allowance is still loading", () => {
    const loading = { payer: "free", free: null, failed: false } as const;
    expect(blockedBy("build", { saved: "free", ...loading })).toBeNull();
  });
});

describe("where a build left behind by a reload is collected", () => {
  const at = (
    sentTo: Parameters<typeof lookupAt>[0]["sentTo"],
    guest: boolean,
    server = false,
  ) => lookupAt({ sentTo, guest, hosted: true, server });

  it("asks the Worker for an account's, and for a visitor's from the month's pool", () => {
    expect(at("free", false)).toBe("hosted");
    expect(at("free", true)).toBe("hosted");
    expect(at("free", true, true)).toBe("hosted");
    // Before anything is known to be left: enough to go and look.
    expect(at(undefined, true)).toBe("hosted");
  });
  it("asks the computer's own server for what went there", () => {
    expect(at("server", false, true)).toBe("server");
    expect(at(undefined, true, true)).toBe("server");
    expect(at("server", true)).toBeNull();
  });
});
