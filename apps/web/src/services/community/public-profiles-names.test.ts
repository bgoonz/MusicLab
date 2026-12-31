import type { Firestore } from "firebase/firestore";
import { beforeEach, describe, expect, it, vi } from "vitest";

/** The database: each document by its path. */
const data = vi.hoisted(() => new Map<string, Record<string, unknown>>());
const fails = vi.hoisted(() => ({
  get: null as unknown,
  list: null as unknown,
}));
vi.mock("firebase/firestore", async (original) => {
  type Ref = { path: string };
  const snapshot = ({ path }: Ref) => ({
    exists: () => data.has(path),
    data: () => data.get(path),
  });
  return {
    ...(await original<object>()),
    collection: (_db: unknown, ...parts: string[]) => ({
      path: parts.join("/"),
    }),
    doc: (from: Partial<Ref>, ...parts: string[]) => ({
      path: [...(from.path ? [from.path] : []), ...parts].join("/"),
    }),
    where: (field: string, _op: string, value: unknown) => ({ field, value }),
    query: (from: Ref, ...where: { field: string; value: unknown }[]) => ({
      ...from,
      where,
    }),
    getDoc: async (ref: Ref) => {
      if (fails.get) throw fails.get;
      return snapshot(ref);
    },
    getDocs: async (
      from: Ref & { where: { field: string; value: unknown }[] },
    ) => {
      if (fails.list) throw fails.list;
      return {
        metadata: { fromCache: false },
        docs: [...data]
          .filter(
            ([path, fields]) =>
              path.startsWith(`${from.path}/`) &&
              from.where.every((w) => fields[w.field] === w.value),
          )
          .map(([, fields]) => ({ data: () => fields })),
      };
    },
    runTransaction: (_db: unknown, work: (tx: unknown) => unknown) =>
      work({
        get: async (ref: Ref) => snapshot(ref),
        set: (ref: Ref, fields: Record<string, unknown>) =>
          data.set(ref.path, fields),
        delete: (ref: Ref) => data.delete(ref.path),
      }),
    writeBatch: () => ({
      update: (ref: Ref, fields: object) =>
        data.set(ref.path, { ...data.get(ref.path), ...fields }),
      commit: async () => {},
    }),
  };
});

import {
  ProfileGoneError,
  ProfileProblem,
  getPost,
  savePost,
  saveProfile,
  type Post,
} from "./public-profiles";

const db = {} as Firestore;
const profile = (username: string, displayName = "Sam") => ({
  uid: "sam",
  username,
  displayName,
  bio: "",
  instruments: [],
  level: null,
  city: "",
  links: [],
});

beforeEach(() => {
  data.clear();
  fails.get = fails.list = null;
});

describe("saving a profile", () => {
  it("puts its new names on the posts already written, and on nobody else's", async () => {
    await saveProfile(db, profile("old-sam"));
    const names = { username: "old-sam", displayName: "Sam" };
    data.set("posts/p1", { id: "p1", uid: "sam", ...names, title: "One" });
    data.set("posts/p2", { id: "p2", uid: "sam", ...names, status: "draft" });
    data.set("posts/p3", { id: "p3", uid: "kim", username: "kim" });
    await saveProfile(db, profile("new-sam", "Sam R"));
    expect(data.get("posts/p1")).toMatchObject({
      username: "new-sam",
      displayName: "Sam R",
      title: "One",
    });
    expect(data.get("posts/p2")).toMatchObject({ username: "new-sam" });
    expect(data.get("posts/p3")).toMatchObject({ username: "kim" });
  });

  it("is saved when the posts can't be reached, and they get the names at the next save", async () => {
    await saveProfile(db, profile("old-sam"));
    data.set("posts/p1", { id: "p1", uid: "sam", username: "old-sam" });
    fails.list = new Error("unavailable");
    expect((await saveProfile(db, profile("new-sam"))).username).toBe(
      "new-sam",
    );
    fails.list = null;
    await saveProfile(db, profile("new-sam"));
    expect(data.get("posts/p1")).toMatchObject({ username: "new-sam" });
  });

  it("says a taken name, and the wait for a new one, in words to show as they are", async () => {
    data.set("usernames/kim", { uid: "kim" });
    const taken = await saveProfile(db, profile("kim")).catch((e) => e);
    expect(taken).toBeInstanceOf(ProfileProblem);
    expect(taken.message).toMatch(/@kim is taken/);
    await saveProfile(db, profile("sam-one"));
    await saveProfile(db, profile("sam-two"));
    const early = await saveProfile(db, profile("sam-three")).catch((e) => e);
    expect(early).toBeInstanceOf(ProfileProblem);
  });
});

describe("saving over what another page changed", () => {
  it("changes only what was edited on the profile", async () => {
    const opened = await saveProfile(db, profile("sam"));
    await saveProfile(db, { ...profile("sam"), bio: "Plays sax" }, opened);
    await saveProfile(db, { ...profile("sam"), city: "Lyon" }, opened);
    expect(data.get("publicProfiles/sam")).toMatchObject({
      bio: "Plays sax",
      city: "Lyon",
    });
  });

  it("doesn't make a deleted profile again", async () => {
    const opened = await saveProfile(db, profile("sam"));
    data.clear();
    await expect(
      saveProfile(db, profile("sam"), opened),
    ).rejects.toBeInstanceOf(ProfileGoneError);
    expect(data.size).toBe(0);
  });

  it("keeps a post that was changed or deleted since it was opened", async () => {
    await saveProfile(db, profile("sam"));
    const opened = {
      id: "p1",
      uid: "sam",
      title: "One",
      body: "First",
      youtube: "",
      toolIds: [],
      status: "draft",
      createdAt: 1,
      updatedAt: 1,
    } as unknown as Post;
    data.set("posts/p1", { ...opened });
    const mine = { ...opened, body: "Mine" };
    await savePost(db, mine, opened);
    expect(data.get("posts/p1")).toMatchObject({ body: "Mine" });

    const theirs = { ...opened, body: "Theirs", updatedAt: 2 };
    data.set("posts/p1", theirs);
    await expect(savePost(db, mine, opened)).rejects.toThrow(/changed/);
    expect(data.get("posts/p1")).toEqual(theirs);

    data.delete("posts/p1");
    await expect(savePost(db, mine, opened)).rejects.toThrow(/deleted/);
    expect(data.has("posts/p1")).toBe(false);
  });
});

describe("getPost", () => {
  it("has none to show for a post the rules refuse (deleted, or someone's draft)", async () => {
    fails.get = Object.assign(new Error("no"), { code: "permission-denied" });
    expect(await getPost(db, "gone")).toBeNull();
    fails.get = Object.assign(new Error("no"), { code: "unavailable" });
    await expect(getPost(db, "gone")).rejects.toThrow("no");
  });
});
