import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import {
  DISMISSED_KEY,
  appVersionLabel,
  compareVersions,
  decideUpdate,
  dismissNote,
  dismissedNote,
  feedbackAppLine,
  fetchAppVersions,
  platformVersions,
  storeUrl,
} from "./app-versions";

const root = new URL("../../../../../", import.meta.url);
const read = (path: string) => readFileSync(new URL(path, root), "utf8");

const STORE = "https://apps.apple.com/app/practice-lab-music/id123456789";
const PLAY =
  "https://play.google.com/store/apps/details?id=com.practicelabmusic.app";
const file = (ios: unknown, android: unknown = ios) => ({ ios, android });

describe("comparing app versions", () => {
  it("compares part by part as numbers", () => {
    expect(compareVersions("1.0", "1.0.0")).toBe(0);
    expect(compareVersions("1.0.10", "1.0.9")).toBe(1);
    expect(compareVersions("1.0.9", "1.0.10")).toBe(-1);
    expect(compareVersions("1.1", "1.0.5")).toBe(1);
    expect(compareVersions("2", "1.99.99")).toBe(1);
    expect(compareVersions("1.0", "1.0.1")).toBe(-1);
  });

  it("can't compare what isn't dot-separated whole numbers", () => {
    for (const bad of [
      "",
      "1.",
      ".1",
      "1..0",
      "v1.0",
      "1.0-beta",
      "1.0 ",
      "1e3",
      "-1",
      "1.0.0.0.0",
      "1234567",
      null,
      undefined,
      1,
      {},
    ]) {
      expect(compareVersions(bad, "1.0"), String(bad)).toBeNull();
      expect(compareVersions("1.0", bad), String(bad)).toBeNull();
    }
  });
});

describe("what the app shows", () => {
  it("shows nothing when the app is at or above latest", () => {
    expect(
      decideUpdate("1.0", file({ minimum: "1.0", latest: "1.0" }), "ios"),
    ).toEqual({ kind: "none" });
    expect(
      decideUpdate("1.2", file({ minimum: "1.0", latest: "1.1" }), "ios"),
    ).toEqual({ kind: "none" });
  });

  it("shows a note below latest, with the store link when it is the store's", () => {
    expect(
      decideUpdate(
        "1.0",
        file({ minimum: "1.0", latest: "1.0.1", url: STORE }),
        "ios",
      ),
    ).toEqual({ kind: "note", latest: "1.0.1", url: STORE });
    expect(
      decideUpdate("1.0", file({ minimum: "1.0", latest: "1.0.1" }), "ios"),
    ).toEqual({ kind: "note", latest: "1.0.1" });
  });

  it("blocks below minimum", () => {
    expect(
      decideUpdate(
        "1.0",
        file({ minimum: "1.0.1", latest: "1.0.2", url: STORE }),
        "ios",
      ),
    ).toEqual({ kind: "block", url: STORE });
    expect(
      decideUpdate(
        "1.0.9",
        file({ minimum: "1.0.10", latest: "1.0.10", url: PLAY }),
        "android",
      ),
    ).toEqual({ kind: "block", url: PLAY });
  });

  it("reads only its own platform", () => {
    const versions = {
      ios: { minimum: "1.0", latest: "1.0" },
      android: { minimum: "2.0", latest: "2.0" },
    };
    expect(decideUpdate("1.0", versions, "ios")).toEqual({ kind: "none" });
    expect(decideUpdate("1.0", versions, "android").kind).toBe("block");
  });

  it("shows nothing for a file it can't trust", () => {
    const running = "1.0";
    for (const bad of [
      null,
      undefined,
      "<!doctype html><title>404</title>",
      [],
      42,
      {},
      { android: { minimum: "9.0", latest: "9.0" } }, // no iOS entry
      file(null),
      file("1.0"),
      file({ minimum: "1.0" }),
      file({ latest: "2.0" }),
      file({ minimum: "2.0", latest: "1.0" }), // minimum above latest
      file({ minimum: "x", latest: "2.0" }),
      file({ minimum: 2, latest: 3 }),
    ])
      expect(decideUpdate(running, bad, "ios"), JSON.stringify(bad)).toEqual({
        kind: "none",
      });
  });

  it("shows nothing when the app can't say its own version", () => {
    const blocking = file({ minimum: "9.0", latest: "9.0" });
    for (const running of ["", "1.2 (57)", null, undefined])
      expect(decideUpdate(running, blocking, "ios")).toEqual({ kind: "none" });
  });

  it("accepts only that platform's own store as the link", () => {
    expect(storeUrl(STORE, "ios")).toBe(STORE);
    expect(storeUrl(PLAY, "android")).toBe(PLAY);
    for (const bad of [
      PLAY,
      "http://apps.apple.com/app/id1",
      "https://apps.apple.com.evil.example/app",
      "https://evil.example/?https://apps.apple.com/",
      "https://user@apps.apple.com/app",
      "https://apps.apple.com:8443/app",
      "itms-apps://apps.apple.com/app/id1",
      "javascript:alert(1)",
      "",
      42,
    ])
      expect(storeUrl(bad, "ios"), String(bad)).toBeUndefined();
    expect(storeUrl(STORE, "android")).toBeUndefined();
    // A bad link doesn't spoil the rest: the screen still shows, without the button.
    expect(
      decideUpdate(
        "1.0",
        file({ minimum: "2.0", latest: "2.0", url: "https://evil.example" }),
        "ios",
      ),
    ).toEqual({ kind: "block" });
  });
});

describe("fetching the file", () => {
  const URL_ = "https://practicelabmusic.com/app-versions.json";
  const answer = (status: number, body: string) =>
    vi.fn(async () => new Response(body, { status }));

  it("asks the live site without any cached copy and reads the JSON", async () => {
    const fetchImpl = answer(
      200,
      JSON.stringify(file({ minimum: "1.0", latest: "1.0" })),
    );
    expect(await fetchAppVersions(URL_, fetchImpl)).toEqual(
      file({ minimum: "1.0", latest: "1.0" }),
    );
    expect(fetchImpl).toHaveBeenCalledWith(
      URL_,
      expect.objectContaining({ cache: "no-store", credentials: "omit" }),
    );
  });

  it("gives null for every failure, and never throws", async () => {
    expect(await fetchAppVersions(URL_, answer(404, "{}"))).toBeNull();
    expect(await fetchAppVersions(URL_, answer(500, "{}"))).toBeNull();
    expect(await fetchAppVersions(URL_, answer(204, ""))).toBeNull();
    expect(
      await fetchAppVersions(URL_, answer(200, "<!doctype html><p>Not found")),
    ).toBeNull();
    expect(await fetchAppVersions(URL_, answer(200, '{"ios": {'))).toBeNull();
    const offline = vi.fn(async () => {
      throw new TypeError("Load failed");
    });
    expect(await fetchAppVersions(URL_, offline)).toBeNull();
  });

  it("gives up after the timeout", async () => {
    vi.useFakeTimers();
    try {
      let signal: AbortSignal | undefined;
      const slow = vi.fn(
        (_url: unknown, init?: RequestInit) =>
          new Promise<Response>(() => {
            signal = init?.signal ?? undefined;
          }),
      );
      const result = fetchAppVersions(URL_, slow as typeof fetch, 5000);
      await vi.advanceTimersByTimeAsync(4999);
      expect(signal?.aborted).toBe(false);
      await vi.advanceTimersByTimeAsync(1);
      expect(await result).toBeNull();
      expect(signal?.aborted).toBe(true);
    } finally {
      vi.useRealTimers();
    }
  });

  it("asks nothing without an https address (local development)", async () => {
    const fetchImpl = answer(200, "{}");
    expect(await fetchAppVersions("", fetchImpl)).toBeNull();
    expect(await fetchAppVersions("/app-versions.json", fetchImpl)).toBeNull();
    expect(fetchImpl).not.toHaveBeenCalled();
  });
});

describe("dismissing the note", () => {
  it("remembers the dismissed latest, and survives blocked storage", () => {
    const store = new Map<string, string>();
    const storage = {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => void store.set(key, value),
    };
    expect(dismissedNote(storage)).toBe("");
    dismissNote("1.0.1", storage);
    expect(store.get(DISMISSED_KEY)).toBe("1.0.1");
    expect(dismissedNote(storage)).toBe("1.0.1");
    const blocked = {
      getItem: () => {
        throw new Error("SecurityError");
      },
      setItem: () => {
        throw new Error("QuotaExceededError");
      },
    };
    expect(dismissedNote(blocked)).toBe("");
    expect(() => dismissNote("1.0.1", blocked)).not.toThrow();
    expect(dismissedNote(undefined)).toBe("");
  });
});

describe("the committed app-versions.json", () => {
  const committed = JSON.parse(read("apps/web/public/app-versions.json")) as {
    ios: unknown;
    android: unknown;
  };

  it.each(["ios", "android"] as const)(
    "has a readable %s entry with minimum at or below latest",
    (platform) => {
      const entry = platformVersions(committed, platform);
      expect(
        entry,
        `${platform}: unreadable, or minimum above latest`,
      ).not.toBeNull();
      // A url that isn't the store's would be dropped silently on the phone: refuse it here.
      const raw = committed[platform] as { url?: unknown };
      if (raw.url !== undefined) expect(entry!.url).toBe(raw.url);
    },
  );

  it("lets the 1.0 apps run (raise it only when an update is live in the store)", () => {
    // 1.0 (29) never reads this file, but the first app that does may still be a 1.0.x. Raising minimum
    // above it locks out every phone that hasn't updated.
    for (const platform of ["ios", "android"] as const)
      expect(decideUpdate("1.0", committed, platform).kind).not.toBe("block");
  });

  it("is served to the apps across origins and never from a cache", () => {
    const hosting = JSON.parse(read("firebase.json")).hosting as {
      headers: { source: string; headers: { key: string; value: string }[] }[];
      rewrites: { source: string }[];
    };
    const rule = hosting.headers.find(
      (entry) => entry.source === "/app-versions.json",
    );
    const header = (key: string) =>
      rule?.headers.find((entry) => entry.key === key)?.value;
    // The app's page is capacitor://localhost (iOS) or https://localhost (Android): two origins.
    expect(header("Access-Control-Allow-Origin")).toBe("*");
    expect(header("Cache-Control")).toMatch(/no-cache|no-store/);
    // A static file wins over rewrites on Hosting, but no rewrite should even claim the address.
    for (const rewrite of hosting.rewrites)
      expect(rewrite.source).not.toMatch(/app-versions|^\*\*$|^\/\*\*$/);
  });
});

describe("the version line in Settings and feedback", () => {
  it("names the app, its version and its build", () => {
    expect(
      appVersionLabel({
        name: "Practice Lab Music",
        version: "1.0",
        build: "57",
      }),
    ).toBe("Practice Lab Music 1.0 (57)");
    // No separate build, or no name from the phone: still a useful line.
    expect(appVersionLabel({ name: "", version: "1.0.1", build: "" })).toBe(
      "Practice Lab Music 1.0.1",
    );
    expect(appVersionLabel({ version: "1.0", build: "1.0" })).toBe(
      "Practice Lab Music 1.0",
    );
  });

  it("adds the platform for a feedback email", () => {
    expect(
      feedbackAppLine({
        name: "Practice Lab Music",
        version: "1.0.1",
        build: "31",
        platform: "ios",
      }),
    ).toBe("Practice Lab Music 1.0.1 (31), iOS");
    expect(
      feedbackAppLine({ version: "1.0", build: "5", platform: "android" }),
    ).toBe("Practice Lab Music 1.0 (5), Android");
  });
});
