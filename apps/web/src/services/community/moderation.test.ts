import type { Firestore } from "firebase/firestore";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { FEATURE_FLAGS } from "../../app/features";
import { announcementLive } from "./announcement";
import {
  FLAG_NAME,
  budgetLevel,
  setFlags,
  setModeration,
  watchFlags,
} from "./moderation";

const sdk = vi.hoisted(() => ({
  setDoc: vi.fn(),
  getDoc: vi.fn(),
  onSnapshot: vi.fn(),
}));
vi.mock("firebase/firestore", async (original) => ({
  ...(await original<object>()),
  doc: () => ({}),
  ...sdk,
}));
beforeEach(() => vi.clearAllMocks());
const db = {} as Firestore;

describe("feature flags", () => {
  it("can save every flag the app reads", async () => {
    for (const { name } of FEATURE_FLAGS) expect(name).toMatch(FLAG_NAME);
    await setFlags(db, { videoLink: true, help: false });
    expect(sdk.setDoc.mock.calls[0]![1]).toMatchObject({
      flags: { videoLink: true, help: false },
    });
  });

  it("refuses a name it can't save, rather than saving the rest", async () => {
    await expect(setFlags(db, { help: true, "no.dots": true })).rejects.toThrow(
      "no.dots",
    );
    expect(sdk.setDoc).not.toHaveBeenCalled();
  });

  it("never takes flags it couldn't read for flags that are off", () => {
    const heard = vi.fn();
    const failed = vi.fn();
    watchFlags(db, heard, failed);
    const [, next, error] = sdk.onSnapshot.mock.calls[0]!;
    const answer = (data: object | undefined, fromCache: boolean) =>
      next({
        exists: () => data !== undefined,
        data: () => data,
        metadata: { fromCache },
      });
    // Offline with nothing kept: "missing", from the local cache alone.
    answer(undefined, true);
    error(new Error("unavailable"));
    expect(heard).not.toHaveBeenCalled();
    expect(failed).toHaveBeenCalledTimes(1);
    answer({ flags: { help: true } }, false);
    expect(heard).toHaveBeenLastCalledWith({ help: true });
    // The server itself says there are none.
    answer(undefined, false);
    expect(heard).toHaveBeenLastCalledWith({});
  });
});

describe("warning a publisher", () => {
  const record = (status: "warned" | "banned") => ({
    uid: "u1",
    status,
    note: "",
    name: "Cleo",
    at: 1,
    by: "admin@example.com",
  });
  const saved = (status: "warned" | "banned" | null) =>
    sdk.getDoc.mockResolvedValue({
      exists: () => status !== null,
      data: () => status && record(status),
    });

  it("never replaces a ban, which would lift it", async () => {
    saved("banned");
    await expect(setModeration(db, record("warned"))).rejects.toThrow(
      "Cleo is banned",
    );
    expect(sdk.setDoc).not.toHaveBeenCalled();
    await setModeration(db, record("banned"));
    saved("warned");
    await setModeration(db, record("warned"));
    saved(null);
    await setModeration(db, record("warned"));
    expect(sdk.setDoc).toHaveBeenCalledTimes(3);
  });
});

describe("announcementLive", () => {
  const base = {
    text: "Maintenance tonight",
    tone: "info" as const,
    until: null,
    updatedAt: 1,
  };
  it("shows an announcement with text and no end", () =>
    expect(announcementLive(base, 10)).toBe(true));
  it("hides one past its end time", () =>
    expect(announcementLive({ ...base, until: 5 }, 10)).toBe(false));
  it("hides empty text and no announcement", () => {
    expect(announcementLive({ ...base, text: "  " }, 10)).toBe(false);
    expect(announcementLive(null, 10)).toBe(false);
  });
});

describe("budgetLevel", () => {
  it("warns past 80% of the cap and is urgent past 95%", () => {
    expect(budgetLevel(5, 0, 10)).toBe("ok");
    expect(budgetLevel(7, 1, 10)).toBe("warning");
    expect(budgetLevel(9, 0.6, 10)).toBe("urgent");
    expect(budgetLevel(0, 0, 0)).toBe("urgent");
  });
});
