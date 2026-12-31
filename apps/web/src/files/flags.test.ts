import { afterEach, describe, expect, it, vi } from "vitest";
import {
  DRIVE_RECORDS,
  driveHere,
  myFilesHere,
  noteTriesNew,
  triesNew,
  wantsDrive,
} from "./flags";

const holding = (record: string | null) =>
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => (key === DRIVE_RECORDS ? record : null),
  });
afterEach(() => vi.unstubAllGlobals());

describe("loading the Google Drive code", () => {
  const visitor = { guest: true, connecting: false };

  it("is for an account on the website, not for a visitor", () => {
    holding(null);
    expect(wantsDrive(visitor, false)).toBe(false);
    expect(wantsDrive({ guest: false, connecting: false }, false)).toBe(true);
    expect(wantsDrive({ guest: true, connecting: true }, false)).toBe(true);
  });

  it("is also for a visitor whose browser may hold an account's files", () => {
    holding('{"ana":{"id":"connection-ana"}}');
    expect(wantsDrive(visitor, false)).toBe(true);
  });

  it("is for an account in the iPhone app too, where the Worker decides", () => {
    holding(null);
    expect(driveHere(true, "ios")).toBe(true);
    expect(wantsDrive(visitor, true, "ios")).toBe(false);
    expect(wantsDrive({ guest: false, connecting: false }, true, "ios")).toBe(
      true,
    );
  });

  it("never happens in the Android app", () => {
    holding('{"ana":{"id":"connection-ana"}}');
    expect(driveHere(true, "android")).toBe(false);
    for (const guest of [true, false])
      for (const connecting of [true, false])
        expect(wantsDrive({ guest, connecting }, true, "android")).toBe(false);
  });
});

it("sends uploads the new way only in a browser that asked for it, until it says off", () => {
  const kept = new Map<string, string>();
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => kept.get(key) ?? null,
    setItem: (key: string, value: string) => kept.set(key, value),
    removeItem: (key: string) => kept.delete(key),
  });
  noteTriesNew("");
  expect(triesNew()).toBe(false);
  noteTriesNew("?try-new");
  noteTriesNew("?folder=recordings");
  expect(triesNew()).toBe(true);
  noteTriesNew("?try-new=off");
  expect(triesNew()).toBe(false);
});

describe("My files' entries", () => {
  const plugins = (...names: string[]) => ({
    Capacitor: { PluginHeaders: names.map((name) => ({ name })) },
  });

  it("are always there on the website, whatever the browser can do", () => {
    expect(myFilesHere(false, {})).toBe(true);
  });
  it("are there in an app build with the file library, and only there", () => {
    expect(myFilesHere(true, plugins("App", "FileLibrary"))).toBe(true);
    expect(myFilesHere(true, plugins("App"))).toBe(false);
    expect(myFilesHere(true, {})).toBe(false);
  });
});
