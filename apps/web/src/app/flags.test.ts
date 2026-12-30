import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { Flags } from "../services/community/moderation";

const database = vi.hoisted(() => ({
  say: (_flags: Record<string, boolean>) => {},
}));
vi.mock("../services/community/moderation", () => ({
  watchFlags: (_db: unknown, listener: (flags: Flags) => void) => {
    database.say = listener;
    return () => {};
  },
}));

type Said = Record<string, unknown> | null;
let page: typeof import("./flags");
let features: typeof import("./features");
/** What the plain request read; a failed one says nothing (services/public-docs.ts). */
let read: (data: Said) => void;
const loadDb = async () => ({}) as never;
const publicDocs = {
  watch: (_path: string, listener: (data: Said) => void) => {
    read = listener;
    return () => {};
  },
};

beforeEach(async () => {
  // A new page: the flags are kept outside React.
  vi.resetModules();
  page = await import("./flags");
  features = await import("./features");
});
afterEach(() => vi.unstubAllGlobals());

it("knows the flags once the plain request has them, signed out", () => {
  page.followFlags({ loadDb, publicDocs }, () => {});
  expect(features.featureNow("videoLink")).toBe(false);
  read({ flags: { other: true } });
  expect(features.featureNow("videoLink")).toBe(false);
  // Read again minutes later.
  read({ flags: { videoLink: true } });
  expect(features.featureNow("videoLink")).toBe(true);
});

it("knows them once the database has them, signed in", async () => {
  page.followFlags({ loadDb, publicDocs: null }, () => {});
  await vi.waitFor(() => {
    database.say({ videoLink: true });
    expect(features.featureNow("videoLink")).toBe(true);
  });
  database.say({});
  expect(features.featureNow("videoLink")).toBe(false);
});

it("keeps what it knew while someone signs in", () => {
  const stop = page.followFlags({ loadDb, publicDocs }, () => {});
  read({ flags: { videoLink: true } });
  stop();
  page.followFlags({ loadDb, publicDocs: null }, () => {});
  expect(features.featureNow("videoLink")).toBe(true);
});
