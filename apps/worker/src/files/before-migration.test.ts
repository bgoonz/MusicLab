import { afterEach, beforeEach, expect, it, vi } from "vitest";
import worker from "../index";
import { d1 } from "../test-d1";

vi.mock("../accounts/auth", async (original) => ({
  ...(await original<typeof import("../accounts/auth")>()),
  firebaseVerifier: () => async () => ({ uid: "u-ana" }),
}));

/**
 * The Worker before migration 0026 has made the connection's tables (cloud.ts). Every deploy runs migrations first,
 * so this is only for one that goes wrong: whatever isn't about Google Drive must go on as if nothing was missing.
 */
const SETTINGS = {
  APP_ORIGINS: "https://practicelabmusic.com",
  FIREBASE_PROJECT_ID: "test",
};

async function database(tables: boolean) {
  const db = d1();
  if (!tables)
    for (const table of ["cloud_starts", "cloud_connections"])
      await db.prepare(`DROP TABLE ${table}`).run();
  return db;
}

/** One request and what it leaves running, which must never fail the request. */
async function answerTo(tables: boolean) {
  const later: Promise<unknown>[] = [];
  const context = {
    waitUntil: (work: Promise<unknown>) => void later.push(work),
  };
  const request = new Request("https://worker/free/credits/refund", {
    method: "POST",
    headers: {
      Origin: "https://practicelabmusic.com",
      Authorization: "Bearer ana",
    },
    body: JSON.stringify({ reason: "account_deleted" }),
  });
  const env = {
    DB: await database(tables),
    ...SETTINGS,
    OPENROUTER_API_KEY: "test",
  };
  const response = await worker.fetch(request, env as never, context as never);
  const left = await Promise.allSettled(later);
  return {
    status: response.status,
    body: await response.text(),
    left: left.map(({ status }) => status),
  };
}

beforeEach(() => {
  vi.stubGlobal("fetch", async () => {
    throw new Error("no network in tests");
  });
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it("answers a deleted account's refund the same, and says in the log what stayed", async () => {
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  const usual = await answerTo(true);
  expect(log).not.toHaveBeenCalled();
  expect(await answerTo(false)).toEqual(usual);
  expect(usual.left.length).toBeGreaterThan(0);
  expect(usual.left).not.toContain("rejected");
  expect(log).toHaveBeenCalledWith(
    "a deleted account's cloud connections stayed",
  );
});

it("runs the daily job to its end", async () => {
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  const later: Promise<unknown>[] = [];
  await worker.scheduled(
    {},
    { ...SETTINGS, DB: await database(false) } as never,
    { waitUntil: (work: Promise<unknown>) => void later.push(work) } as never,
  );
  const left = await Promise.allSettled(later);
  expect(left.every(({ status }) => status === "fulfilled")).toBe(true);
  expect(log).toHaveBeenCalledWith("cloud sweep failed", expect.any(Error));
});
