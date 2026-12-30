import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  cleanProfile,
  matchesProfile,
  publicLinkHost,
  renameProblem,
  stampProblem,
  threadComments,
  usernameProblem,
  youtubeId,
  type PublicProfile,
} from "./public-profiles";

describe("usernameProblem", () => {
  it("accepts simple names and rejects bad shapes and reserved words", () => {
    expect(usernameProblem("sam-plays-bass")).toBeNull();
    expect(usernameProblem("ab")).toMatch(/3–24/);
    expect(usernameProblem("-sam")).toMatch(/3–24/);
    expect(usernameProblem("sam--x")).toMatch(/3–24/);
    expect(usernameProblem("Sam")).toMatch(/3–24/);
    expect(usernameProblem("admin")).toMatch(/reserved/);
  });
});

describe("cleanProfile", () => {
  it("trims, lowercases and de-duplicates instruments, and keeps only https links", () => {
    const clean = cleanProfile({
      uid: "u",
      username: " Sam ",
      displayName: " Sam ",
      bio: "",
      instruments: ["Bass", "bass ", "", "Guitar"],
      level: "expert" as never,
      city: "",
      links: ["https://a.example/x", "http://b.example", "javascript:alert(1)"],
    });
    expect(clean.username).toBe("sam");
    expect(clean.instruments).toEqual(["bass", "guitar"]);
    expect(clean.level).toBeNull();
    expect(clean.links).toEqual(["https://a.example/x"]);
  });

  it("shows a hostname only for https links", () => {
    expect(publicLinkHost("https://www.example.com/a")).toBe("example.com");
    expect(publicLinkHost("javascript:alert(1)")).toBeNull();
    expect(publicLinkHost("https://user:secret@example.com")).toBeNull();
    expect(publicLinkHost("not a url")).toBeNull();
  });
});

describe("matchesProfile", () => {
  const profile: PublicProfile = {
    uid: "u",
    username: "sam",
    displayName: "Sam Rivera",
    bio: "Jazz bass in Brooklyn",
    instruments: ["bass"],
    level: null,
    city: "Brooklyn",
    links: [],
    createdAt: 0,
    updatedAt: 0,
  };
  it("matches every search word and the chosen instrument", () => {
    expect(matchesProfile(profile, "jazz brooklyn", "")).toBe(true);
    expect(matchesProfile(profile, "jazz piano", "")).toBe(false);
    expect(matchesProfile(profile, "", "guitar")).toBe(false);
  });
});

describe("posts", () => {
  it("reads YouTube links in their usual shapes", () => {
    expect(youtubeId("https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=10")).toBe(
      "dQw4w9WgXcQ",
    );
    expect(youtubeId("https://youtu.be/dQw4w9WgXcQ")).toBe("dQw4w9WgXcQ");
    expect(youtubeId("https://example.com/video")).toBeNull();
    expect(
      youtubeId("https://music.youtube.com/watch?v=dQw4w9WgXcQ&si=x"),
    ).toBe("dQw4w9WgXcQ");
    expect(
      youtubeId("https://youtube.com/shorts/dQw4w9WgXcQ?feature=share"),
    ).toBe("dQw4w9WgXcQ");
    // Only YouTube's own hosts, not any address that contains "youtube.com/watch".
    expect(
      youtubeId("https://evil.example/youtube.com/watch?v=dQw4w9WgXcQ"),
    ).toBeNull();
    // A bare id is not a link.
    expect(youtubeId("dQw4w9WgXcQ")).toBeNull();
  });
  it("threads replies under their comment, one level", () => {
    const c = (id: string, parentId: string | null, createdAt: number) => ({
      id,
      uid: "u",
      name: "n",
      text: id,
      parentId,
      createdAt,
    });
    const threads = threadComments([
      c("r1", "a", 3),
      c("a", null, 1),
      c("b", null, 2),
      c("orphan", "gone", 4),
    ]);
    expect(
      threads.map((t) => [t.comment.id, t.replies.map((r) => r.id)]),
    ).toEqual([
      ["a", ["r1"]],
      ["b", []],
      ["orphan", []],
    ]);
  });
});

describe("stampProblem (B-3)", () => {
  const day = 24 * 60 * 60 * 1000;
  const now = Date.UTC(2026, 11, 16);
  it("lets a first name, an unused free change, and a name taken 30 days ago through", () => {
    expect(stampProblem(null, true, now)).toBeNull();
    expect(stampProblem({ at: now - day, free: true }, false, now)).toBeNull();
    expect(
      stampProblem({ at: now - 30 * day, free: false }, true, now),
    ).toBeNull();
  });
  it("makes a deleted profile, made again, wait out the 30 days like a rename", () => {
    const stamp = { at: now - 29 * day, free: false };
    expect(stampProblem(stamp, true, now)).toMatch(
      /make your profile again on/,
    );
    expect(stampProblem(stamp, false, now)).toMatch(/change it again on/);
  });
});

describe("renameProblem", () => {
  const day = 24 * 60 * 60 * 1000;
  const now = Date.UTC(2026, 11, 1);
  it("lets the first name change, and keeping a name, through", () => {
    expect(renameProblem(null, "sam", now)).toBeNull();
    expect(renameProblem({ username: "sam" }, "sam-bass", now)).toBeNull();
    expect(
      renameProblem(
        { username: "sam", usernameChangedAt: now - day },
        "sam",
        now,
      ),
    ).toBeNull();
  });
  it("waits 30 days between changes", () => {
    expect(
      renameProblem(
        { username: "sam", usernameChangedAt: now - 29 * day },
        "sam-bass",
        now,
      ),
    ).toMatch(/change it again on/);
    expect(
      renameProblem(
        { username: "sam", usernameChangedAt: now - 30 * day },
        "sam-bass",
        now,
      ),
    ).toBeNull();
  });
});

describe("recentPosts", () => {
  // The emulator answers without indexes; the live database refuses the query.
  it("has the index its query needs", () => {
    const { indexes } = JSON.parse(
      readFileSync(
        new URL("../../../../../firestore.indexes.json", import.meta.url),
        "utf8",
      ),
    ) as { indexes: unknown[] };
    expect(indexes).toContainEqual({
      collectionGroup: "posts",
      queryScope: "COLLECTION",
      fields: [
        { fieldPath: "status", order: "ASCENDING" },
        { fieldPath: "createdAt", order: "DESCENDING" },
      ],
    });
  });
});

describe("deleting an account", () => {
  // As above: only the live database refuses a collection-group query without its index.
  it("has the indexes that find its comments and recaps", () => {
    const { fieldOverrides } = JSON.parse(
      readFileSync(
        new URL("../../../../../firestore.indexes.json", import.meta.url),
        "utf8",
      ),
    ) as {
      fieldOverrides: {
        collectionGroup: string;
        fieldPath: string;
        indexes: unknown[];
      }[];
    };
    for (const group of ["comments", "recaps"])
      expect(
        fieldOverrides.find(
          (f) => f.collectionGroup === group && f.fieldPath === "uid",
        )?.indexes,
      ).toContainEqual({ order: "ASCENDING", queryScope: "COLLECTION_GROUP" });
  });
});
