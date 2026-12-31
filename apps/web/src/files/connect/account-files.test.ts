import "fake-indexeddb/auto";
import { IDBFactory } from "fake-indexeddb";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  deleteAccountAndClear,
  signOutAndClear,
  type AccountCacheSteps,
} from "../../services/account/account-cache";
import {
  accountFiles,
  LOAD_LIMIT_MS,
  endDriveKey,
  whyNotDelete,
} from "./account-files";
import { FakeDirectory } from "../storage/fake-directory";
import { CLOUD_FLAG } from "../flags";
import { chooseFolder, resetFilesForTest } from "../storage/location";
import { DriveFiles } from "../sync/drive-files";
import { FakeDrive } from "../sync/fakes/fake-drive";
import { GoogleDrive } from "../sync/clouds/google-drive";
import { memoryLocks } from "../sync/sync-locks";

/**
 * Signing out and deleting an account, for someone who never had Google Drive on: the same files left in the
 * browser and the same calls as before My files could sync. "Before" is the code itself, copied word for word from
 * main at 2ecef760 (services/account-cache.ts), and run beside today's on a browser with the same things in it.
 */
type StepsBefore = Omit<AccountCacheSteps, "files">;
const before = {
  async signOutAndClear(
    uid: string,
    signOut: () => Promise<void>,
    steps: StepsBefore,
  ): Promise<"cleared" | "kept"> {
    const settled = await steps.settled().catch(() => false);
    await signOut();
    // What the account already has goes; a progress save still waiting to be sent stays.
    steps.forgetProgress(uid, false);
    // A write still waiting lives in Firestore's copy too: keep it, so it is sent at the next sign-in.
    if (!settled) return "kept";
    steps.markForClearing();
    steps.restart();
    return "cleared";
  },
  async deleteAccountAndClear(
    uid: string,
    deleteAccount: () => Promise<void>,
    steps: StepsBefore,
  ): Promise<void> {
    await deleteAccount();
    steps.forgetProgress(uid, true);
    steps.markForClearing();
    steps.restart("/");
  },
};

const storage = () => {
  const values = new Map<string, string>();
  return {
    values,
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => void values.set(key, value),
    removeItem: (key: string) => void values.delete(key),
  };
};

/** Every file with what is in it. */
async function contents(dir: FakeDirectory): Promise<string[]> {
  const found: string[] = [];
  for (const [name, entry] of dir.entries)
    if (entry instanceof FakeDirectory)
      found.push(...(await contents(entry)).map((file) => `${name}/${file}`));
    else found.push(`${name}=${await (await entry.getFile()).text()}`);
  return found.sort();
}
async function put(dir: FakeDirectory, path: string[], text: string) {
  let at = dir;
  for (const name of path.slice(0, -1))
    at = (await at.getDirectoryHandle(name, { create: true })) as FakeDirectory;
  const file = await at.getFileHandle(path.at(-1)!, { create: true });
  const out = await file.createWritable();
  await out.write(new Blob([text]));
  await out.close();
}

/** A browser in use: a folder on the computer with music, other files the site keeps, and settings. */
async function browser() {
  resetFilesForTest();
  vi.stubGlobal("indexedDB", new IDBFactory());
  const local = storage();
  const session = storage();
  vi.stubGlobal("localStorage", local);
  vi.stubGlobal("sessionStorage", session);
  const picked = new FakeDirectory("Practice Lab");
  await put(picked, ["Recordings", "Take.m4a"], "a take");
  await put(picked, ["Notes & data", "Set list.txt"], "Blue in Green");
  const hidden = new FakeDirectory("");
  await put(hidden, ["stems", "song.wav"], "six parts");
  vi.stubGlobal("showDirectoryPicker", async () => picked);
  await chooseFolder();
  local.setItem("practice-lab:theme", "dark");
  const calls: string[] = [];
  const steps: StepsBefore = {
    settled: async () => {
      calls.push("settled");
      return true;
    },
    forgetProgress: (uid, all) => void calls.push(`forget ${uid} ${all}`),
    markForClearing: () => void calls.push("mark"),
    restart: (to) => void calls.push(`restart ${to ?? "here"}`),
  };
  return {
    calls,
    steps,
    local,
    hidden,
    /** What someone would find there afterwards. */
    left: async () => ({
      picked: await contents(picked),
      hidden: await contents(hidden),
      local: Object.fromEntries(local.values),
      session: Object.fromEntries(session.values),
      databases: (await indexedDB.databases()).map(({ name }) => name).sort(),
    }),
  };
}
type Browser = Awaited<ReturnType<typeof browser>>;

/** The Drive code as FilesSync starts it, with the Worker's side off (CLOUD_SYNC is ""). */
function driveCode(at: Browser, on: () => boolean) {
  return new DriveFiles({
    ask: async (path) => {
      at.calls.push(path);
      return Response.json({
        available: [],
        googleAccount: true,
        connections: [],
      });
    },
    on,
    root: async () => at.hidden,
    service: (_, tokens) =>
      new GoogleDrive(tokens, { fetch: new FakeDrive().fetch }),
    go: (url) => void at.calls.push(`go ${url}`),
    tab: () => null,
  });
}

const ana = { id: "ana", idToken: async () => "ana" };
const never = () => new Promise<never>(() => {});
const broken = async () => {
  throw new TypeError("Failed to fetch dynamically imported module");
};

beforeEach(() => {
  const locks = memoryLocks();
  vi.stubGlobal("navigator", {
    userAgent: "Chrome Mac",
    locks: {
      request: (name: string, _: object, work: () => Promise<unknown>) =>
        locks.hold(name, work),
    },
  });
  vi.stubGlobal("location", { pathname: "/" });
  // Only a real folder can be cloned into the browser's database.
  const clone = structuredClone;
  vi.stubGlobal("structuredClone", (value: { handle?: unknown }) =>
    value?.handle ? value : clone(value),
  );
  vi.spyOn(console, "warn").mockImplementation(() => {});
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const HAPPENS = {
  "signing out": {
    before: (at: Browser, done: () => Promise<void>) =>
      before.signOutAndClear("ana", done, at.steps),
    now: (
      at: Browser,
      done: () => Promise<void>,
      files: AccountCacheSteps["files"],
    ) => signOutAndClear("ana", done, { ...at.steps, files: files! }),
  },
  "deleting the account": {
    before: (at: Browser, done: () => Promise<void>) =>
      before.deleteAccountAndClear("ana", done, at.steps),
    now: (
      at: Browser,
      done: () => Promise<void>,
      files: AccountCacheSteps["files"],
    ) => deleteAccountAndClear("ana", done, { ...at.steps, files: files! }),
  },
};

describe.each(Object.entries(HAPPENS))(
  "%s, where Google Drive was never on",
  (_, does) => {
    /** What main's code leaves and calls, in the same browser. */
    async function asBefore(prepare = (_at: Browser) => {}) {
      const at = await browser();
      prepare(at);
      const answer = await does.before(at, async () => {
        at.calls.push("account");
      });
      return { answer, calls: at.calls, left: await at.left() };
    }

    it("does the same with no connection in the browser, and doesn't load the Drive code", async () => {
      const expected = await asBefore();
      expect(expected.left.picked).toHaveLength(2);
      const at = await browser();
      const load = vi.fn(never);
      expect(await whyNotDelete(load)).toBeNull();
      const answer = await does.now(
        at,
        async () => void at.calls.push("account"),
        accountFiles(load),
      );
      expect({ answer, calls: at.calls, left: await at.left() }).toEqual(
        expected,
      );
      expect(load).not.toHaveBeenCalled();
    });

    it.each([
      ["never", false],
      ["late", true],
    ])("does the same when the flags arrive %s", async (_when, arrives) => {
      const expected = await asBefore();
      const at = await browser();
      let on = false;
      const files = driveCode(at, () => on);
      await files.follow(ana);
      if (arrives) {
        on = true;
        await files.recheck();
      }
      // What the page asked before anyone pressed anything.
      expect(at.calls).toEqual(arrives ? ["/cloud/connections"] : []);
      at.calls.length = 0;
      expect(await whyNotDelete(async () => files)).toBeNull();
      const answer = await does.now(
        at,
        async () => {
          at.calls.push("account");
          // FilesSync hears that nobody is signed in any more.
          await files.follow(null);
        },
        accountFiles(async () => files),
      );
      expect({ answer, calls: at.calls, left: await at.left() }).toEqual(
        expected,
      );
    });

    it("does the same when the flags arrive in the middle of it", async () => {
      const expected = await asBefore();
      const at = await browser();
      let on = false;
      const files = driveCode(at, () => on);
      await files.follow(ana);
      const answer = await does.now(
        at,
        async () => {
          at.calls.push("account");
          on = true;
          await Promise.all([files.follow(null), files.recheck()]);
        },
        accountFiles(async () => files),
      );
      expect({ answer, calls: at.calls, left: await at.left() }).toEqual(
        expected,
      );
    });

    it.each(["on", "here"])(
      "does the same when an old flag says %s and the Drive code can't load",
      async (flag) => {
        const old = (at: Browser) => at.local.setItem(CLOUD_FLAG, flag);
        const expected = await asBefore(old);
        const at = await browser();
        old(at);
        const answer = await does.now(
          at,
          async () => void at.calls.push("account"),
          accountFiles(broken),
        );
        expect({ answer, calls: at.calls, left: await at.left() }).toEqual(
          expected,
        );
      },
    );

    it("doesn't wait for ever for Drive code that never comes", async () => {
      const at = await browser();
      at.local.setItem(CLOUD_FLAG, "on");
      vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
      const work = does.now(
        at,
        async () => void at.calls.push("account"),
        accountFiles(never),
      );
      await vi.advanceTimersByTimeAsync(2 * LOAD_LIMIT_MS);
      await work;
      expect(at.calls.at(-1)).toMatch(/^restart/);
    });
  },
);

describe("deleting the account, when an old flag is set", () => {
  it.each([
    ["can't load", broken],
    ["never comes", never],
  ])(
    "says so and deletes nothing when the Drive code %s",
    async (_how, load) => {
      const at = await browser();
      at.local.setItem(CLOUD_FLAG, "on");
      const found = await at.left();
      vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
      const asked = whyNotDelete(load);
      await vi.advanceTimersByTimeAsync(LOAD_LIMIT_MS);
      const stop = await asked;
      expect(stop?.message).toContain("Your account wasn't deleted");
      expect(at.calls).toEqual([]);
      expect(await at.left()).toEqual(found);
    },
  );
});

describe("the Settings page", () => {
  it("asks before anything of the account goes, and stops there", async () => {
    const { readFileSync } = await import("node:fs");
    const page = readFileSync(
      new URL("../../app/settings/SettingsPage.tsx", import.meta.url),
      "utf8",
    );
    const work = page.slice(page.indexOf("async function deleteAccount()"));
    const asks = work.indexOf("await whyNotDelete()");
    // Not being able to ask stops it as well.
    expect(work.slice(asks)).toMatch(/^[^;]*;\s*if \(!files\) return;/);
    const says = work.indexOf("if (files.stop)", asks);
    const stops = work.indexOf("return;", says);
    expect(asks).toBeGreaterThan(0);
    expect(stops).toBeGreaterThan(asks);
    expect(stops).toBeLessThan(work.indexOf("deleteAccountInOrder("));
    expect(work.slice(asks, stops)).toContain("showNotice(files.stop.message)");
  });

  it("drops the Drive key as a step that keeps the account when it fails", async () => {
    const { readFileSync } = await import("node:fs");
    const page = readFileSync(
      new URL("../../app/settings/SettingsPage.tsx", import.meta.url),
      "utf8",
    );
    const steps = page.indexOf("deleteData: [");
    const drops = page.indexOf("endDriveKey(", steps);
    expect(steps).toBeGreaterThan(0);
    expect(drops).toBeGreaterThan(steps);
    expect(drops).toBeLessThan(page.indexOf("requestRefund:", steps));
  });
});

describe("dropping the Drive key", () => {
  it("does nothing, and loads nothing, where Drive was never on", async () => {
    await browser();
    const load = vi.fn(never);
    await endDriveKey(false, load);
    expect(load).not.toHaveBeenCalled();
  });

  it("asks while Drive is on, or where this browser had it, and fails when it can't", async () => {
    const at = await browser();
    const endKey = vi.fn(async () => {});
    const load = async () => ({ endKey }) as never;
    await endDriveKey(true, load);
    at.local.setItem(CLOUD_FLAG, "here");
    await endDriveKey(false, load);
    expect(endKey).toHaveBeenCalledTimes(2);
    await expect(endDriveKey(true, broken)).rejects.toThrow();
  });
});
