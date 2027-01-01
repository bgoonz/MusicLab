import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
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
/** What the plain request read; a failed one says nothing (services/firestore/public-docs.ts). */
let read: (data: Said) => void;
const loadDb = async () => ({}) as never;
const publicDocs = {
  watch: (_path: string, listener: (data: Said) => void) => {
    read = listener;
    return () => {};
  },
};

async function openPage() {
  vi.resetModules();
  page = await import("./flags");
  features = await import("./features");
}

beforeEach(async () => {
  // A new page: the flags are kept outside React.
  await openPage();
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

describe("the flags as last read on this device", () => {
  let stored: Map<string, string>;
  beforeEach(async () => {
    stored = new Map();
    vi.stubGlobal("localStorage", {
      getItem: (key: string) => stored.get(key) ?? null,
      setItem: (key: string, value: string) => void stored.set(key, value),
      removeItem: (key: string) => void stored.delete(key),
    });
    await openPage();
    page.followFlags({ loadDb, publicDocs }, () => {});
    read({ flags: { videoLink: true } });
    await openPage();
  });

  it("are known as the next page starts, before anything is read", () => {
    expect(features.featureNow("videoLink")).toBe(true);
  });

  it("give way to the real answer, there and on the page after", async () => {
    page.followFlags({ loadDb, publicDocs }, () => {});
    // Another flag on, this one no longer named.
    read({ flags: { help: true } });
    expect(features.featureNow("videoLink")).toBe(false);
    await openPage();
    expect(features.featureNow("videoLink")).toBe(false);
    expect(features.featureNow("help")).toBe(true);
    // No flags at all.
    page.followFlags({ loadDb, publicDocs }, () => {});
    read(null);
    expect(features.featureNow("help")).toBe(false);
    await openPage();
    expect(features.featureNow("help")).toBe(false);
  });

  it("are forgotten when the real answer can't be kept", async () => {
    vi.stubGlobal("localStorage", {
      ...localStorage,
      setItem: () => {
        throw new Error("full");
      },
    });
    page.followFlags({ loadDb, publicDocs }, () => {});
    read({ flags: {} });
    await openPage();
    expect(features.featureNow("videoLink")).toBe(false);
  });

  it("count only when they are on or off", async () => {
    for (const odd of ["not json", "[true]", '{"videoLink":"yes"}']) {
      for (const key of stored.keys()) stored.set(key, odd);
      await openPage();
      expect(features.featureNow("videoLink"), odd).toBe(false);
    }
  });
});

it("doesn't call a flag off before the flags have ever been read here", async () => {
  expect(page.flagsKnown()).toBe(false);
  page.followFlags({ loadDb, publicDocs }, () => {});
  expect(page.flagsKnown()).toBe(false);
  read(null);
  expect(page.flagsKnown()).toBe(true);

  const stored = new Map([["practice-lab:last-flags", "{}"]]);
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => stored.get(key) ?? null,
  });
  await openPage();
  expect(page.flagsKnown()).toBe(true);
});
