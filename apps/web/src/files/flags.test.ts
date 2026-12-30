import { afterEach, describe, expect, it, vi } from "vitest";
import { DRIVE_RECORDS, driveHere, wantsDrive } from "./flags";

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

  it("never happens in the phone apps", () => {
    holding('{"ana":{"id":"connection-ana"}}');
    expect(driveHere(true)).toBe(false);
    for (const guest of [true, false])
      for (const connecting of [true, false])
        expect(wantsDrive({ guest, connecting }, true)).toBe(false);
  });
});
