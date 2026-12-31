import type { Firestore } from "firebase/firestore";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const record = vi.hoisted(() => ({ now: null as { status: string } | null }));
vi.mock("./moderation", () => ({ myModeration: async () => record.now }));

import { explainError } from "../../app/load-state";
import { explainedWrite } from "./public-write";

const refused = Object.assign(new Error("no"), { code: "permission-denied" });
const why = (error: unknown = refused) =>
  explainedWrite({ db: {} as Firestore, uid: "sam" }, () =>
    Promise.reject(error),
  ).catch((e: unknown) => e);
/** Our own site answers with its time, this far from the device's. */
const siteTime = (ms: number | null) =>
  vi.stubGlobal("fetch", async () => ({
    headers: {
      get: () => (ms === null ? null : new Date(Date.now() + ms).toUTCString()),
    },
  }));

beforeEach(() => {
  record.now = null;
  vi.stubGlobal("location", { origin: "https://site.example" });
  siteTime(0);
});
afterEach(() => vi.unstubAllGlobals());

it("a refusal with this device's clock wrong says so", async () => {
  siteTime(-3_600_000);
  const error = await why();
  expect(error).toMatchObject({ code: "clock-wrong" });
  expect(explainError(error)).toMatch(/clock is wrong/);
});

it("any other refusal isn't called private", async () => {
  expect(explainError(await why())).toMatch(/wasn't accepted/);
  siteTime(null);
  expect(await why()).toMatchObject({ code: "not-accepted" });
});

it("an account that may not publish is told that", async () => {
  record.now = { status: "banned" };
  expect(explainError(await why())).toMatch(/can't publish/);
});

it("leaves other failures as they are", async () => {
  const lost = Object.assign(new Error("lost"), { code: "unavailable" });
  expect(await why(lost)).toBe(lost);
});
