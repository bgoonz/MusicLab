import { describe, expect, it } from "vitest";
import { cleanProfile, matchesProfile, usernameProblem, type PublicProfile } from "./public-profiles";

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
    const clean = cleanProfile({ uid: "u", username: " Sam ", displayName: " Sam ", bio: "", instruments: ["Bass", "bass ", "", "Guitar"], level: "expert" as never, city: "", links: ["https://a.example/x", "http://b.example", "javascript:alert(1)"] });
    expect(clean.username).toBe("sam");
    expect(clean.instruments).toEqual(["bass", "guitar"]);
    expect(clean.level).toBeNull();
    expect(clean.links).toEqual(["https://a.example/x"]);
  });
});

describe("matchesProfile", () => {
  const profile: PublicProfile = { uid: "u", username: "sam", displayName: "Sam Rivera", bio: "Jazz bass in Brooklyn", instruments: ["bass"], level: null, city: "Brooklyn", links: [], createdAt: 0, updatedAt: 0 };
  it("matches every search word and the chosen instrument", () => {
    expect(matchesProfile(profile, "jazz brooklyn", "")).toBe(true);
    expect(matchesProfile(profile, "jazz piano", "")).toBe(false);
    expect(matchesProfile(profile, "", "guitar")).toBe(false);
  });
});
