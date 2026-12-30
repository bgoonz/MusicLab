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
let heard: boolean[];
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
  heard = [];
  page.onFlagsLoaded(() => heard.push(page.flagsLoaded()));
});
afterEach(() => vi.unstubAllGlobals());

it("knows the flags once the plain request has them, signed out", () => {
  page.followFlags({ loadDb, publicDocs }, () => {});
  expect(page.flagsLoaded()).toBe(false);
  expect(features.featureKnown("filesSync")).toBeNull();
  read({ flags: { other: true } });
  expect(features.featureKnown("filesSync")).toBe(false);
  // Read again minutes later.
  read({ flags: { filesSync: true } });
  expect(features.featureKnown("filesSync")).toBe(true);
  expect(heard).toEqual([true]);
});

it("knows them once the database has them, signed in, and not after an error", async () => {
  page.followFlags({ loadDb, publicDocs: null }, () => {});
  await vi.waitFor(() => {
    database.say({ other: true });
    expect(page.flagsLoaded()).toBe(true);
  });
  // Offline and after an error `watchFlags` gives no flags at all.
  database.say({});
  expect(features.featureKnown("filesSync")).toBeNull();
  expect(heard).toEqual([true, false]);
});

it("keeps what it knew while someone signs in, until the database fails", async () => {
  const stop = page.followFlags({ loadDb, publicDocs }, () => {});
  read({ flags: { filesSync: true } });
  stop();
  page.followFlags({ loadDb, publicDocs: null }, () => {});
  expect(features.featureKnown("filesSync")).toBe(true);
});
