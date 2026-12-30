/**
 * The after-deploy check's rules, without a browser: what it may request (it runs against the live site),
 * how it reports, that a failure after a deploy never fails the deploy, and that its pages are real.
 * The browser side is tests/e2e/golden-path.spec.ts.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { practiceFile } from "../apps/web/src/library/practice-pages/practice-routes";
import { DAILY_FIVE } from "./daily-five";
import { checkAfterDeploy } from "./golden-path/after-deploy.mjs";
import { toneWav } from "./golden-path/drive";
import { SILENCE_SCRIPT } from "./golden-path/init";
import { allowRequest, isToolFrame } from "./golden-path/policy";
import {
  markdown,
  passed,
  resultLine,
  summary,
  type Run,
} from "./golden-path/report";

const targets = {
  site: "https://practicelabmusic.com",
  sandbox: "https://practice-lab-sandbox.pages.dev",
};
const allowed = (url: string, method = "GET", youtube = false) =>
  allowRequest({ url, method }, targets, { youtube });

describe("what the check may request", () => {
  it("reads the site and the sandbox", () => {
    expect(allowed("https://practicelabmusic.com/practice/x")).toBe(true);
    expect(allowed("https://practicelabmusic.com/sitemap.xml", "HEAD")).toBe(
      true,
    );
    expect(allowed("https://practice-lab-sandbox.pages.dev/run.html")).toBe(
      true,
    );
    expect(allowed("blob:https://practicelabmusic.com/1")).toBe(true);
    expect(allowed("data:text/plain,hi")).toBe(true);
  });

  it("writes nothing, and reaches no service", () => {
    for (const method of ["POST", "PUT", "PATCH", "DELETE"]) {
      expect(allowed("https://practicelabmusic.com/api", method)).toBe(false);
      expect(allowed("https://practice-lab-sandbox.pages.dev/x", method)).toBe(
        false,
      );
    }
    const { freeApi } = JSON.parse(
      readFileSync(join(import.meta.dirname, "../deploy.json"), "utf8"),
    );
    for (const url of [
      "https://firestore.googleapis.com/v1/projects/x/databases/(default)/documents",
      "https://identitytoolkit.googleapis.com/v1/accounts:signUp",
      "https://securetoken.googleapis.com/v1/token",
      "https://www.googletagmanager.com/gtag/js?id=G-X",
      "https://www.google-analytics.com/g/collect",
      "https://formspree.io/f/x",
      `${freeApi}/me`,
    ]) {
      expect(allowed(url), url).toBe(false);
      expect(allowed(url, "POST"), url).toBe(false);
      expect(allowed(url, "GET", true), url).toBe(false);
    }
  });

  it("lets YouTube's player work on the video page only", () => {
    const player = "https://www.youtube-nocookie.com/youtubei/v1/player";
    expect(allowed(player, "POST")).toBe(false);
    expect(allowed(player, "POST", true)).toBe(true);
    expect(
      allowed("https://rr1.googlevideo.com/videoplayback", "GET", true),
    ).toBe(true);
    expect(allowed("https://youtube.com.example.org/x", "GET", true)).toBe(
      false,
    );
    expect(allowed("https://notyoutube.com/x", "GET", true)).toBe(false);
    expect(allowed("http://www.youtube.com/x", "GET", true)).toBe(false);
  });
});

const run: Run = {
  site: targets.site,
  app: "abc1234",
  sandbox: "def5678",
  when: "2026-12-11 21:40 UTC",
  browsers: [
    {
      browser: "chromium",
      results: [
        {
          id: "metronome",
          name: "Standard Metronome",
          ok: true,
          readyMs: 1200,
          detail: "Play, heard it, Stop",
        },
      ],
    },
    { browser: "firefox", skipped: "not installed", results: [] },
  ],
};

describe("the report", () => {
  it("counts what ran and says what didn't", () => {
    expect(passed(run)).toBe(true);
    expect(summary(run)).toBe(
      "Golden path 2026-12-11 21:40 UTC: 1/1 passed (chromium), app abc1234, sandbox def5678. Not run: firefox.",
    );
    expect(markdown(run)).toContain("Passed.");
    expect(markdown(run)).toContain("Not run: not installed");
  });

  it("names a failure", () => {
    const failed: Run = structuredClone(run);
    failed.browsers[0]!.results[0] = {
      id: "metronome",
      name: "Standard Metronome",
      ok: false,
      readyMs: null,
      detail: "no sound after Play",
    };
    expect(passed(failed)).toBe(false);
    expect(summary(failed)).toContain(
      "0/1 passed (chromium), app abc1234, sandbox def5678. FAILED: Standard Metronome in chromium.",
    );
    expect(resultLine(failed.browsers[0]!.results[0]!)).toMatch(
      /^FAIL {2}Standard Metronome +never ready +no sound after Play$/,
    );
  });

  it("says what passed only on a second try or wasn't played", () => {
    const soft: Run = structuredClone(run);
    soft.browsers[0]!.results[0]!.retried = true;
    soft.browsers[0]!.results.push({
      id: "video-loop",
      name: "Video Loop Practice",
      ok: true,
      readyMs: 900,
      detail: "loaded the YouTube player",
      unchecked: true,
    });
    expect(passed(soft)).toBe(true);
    expect(summary(soft)).toContain(
      "2/2 passed (chromium), app abc1234, sandbox def5678. Only on the second try: Standard Metronome in chromium. Play not checked: Video Loop Practice in chromium.",
    );
  });

  it("never passes a run that was stopped", () => {
    const cut: Run = { ...run, unfinished: "stopped after 10 minutes" };
    expect(passed(cut)).toBe(false);
    expect(summary(cut)).toContain("NOT FINISHED: stopped after 10 minutes.");
    expect(markdown(cut)).toContain("NOT FINISHED.");
    expect(markdown(cut)).not.toContain("Passed.");
  });

  it("never passes when nothing ran", () => {
    expect(passed({ ...run, browsers: [run.browsers[1]!] })).toBe(false);
    expect(passed({ ...run, browsers: [] })).toBe(false);
  });
});

describe("after a deploy", () => {
  const quietLog = () => {
    const lines: string[] = [];
    return {
      lines,
      log: (line: string) => void lines.push(line),
      warn: (line: string) => void lines.push(line),
    };
  };
  const root = "/repo";

  it("checks app and sandbox deploys only", () => {
    const calls: string[][] = [];
    const go = (command: string, args: string[]) =>
      void calls.push([command, ...args]);
    for (const part of ["worker", "rules"])
      expect(
        checkAfterDeploy(part, { root, run: go, env: {}, log: quietLog() }),
      ).toBe("not-checked");
    expect(calls).toEqual([]);
    for (const part of ["app", "sandbox"])
      expect(
        checkAfterDeploy(part, { root, run: go, env: {}, log: quietLog() }),
      ).toBe("passed");
    expect(calls[0]).toEqual([
      process.execPath,
      "--import",
      "tsx",
      "scripts/golden-path.ts",
      "--after",
      "app",
    ]);
  });

  it("reports a failed check without throwing", () => {
    const log = quietLog();
    const fail = () => {
      throw new Error("Command failed");
    };
    expect(checkAfterDeploy("app", { root, run: fail, env: {}, log })).toBe(
      "failed",
    );
    expect(log.lines.join("\n")).toContain("Nothing was rolled back");
  });

  it("can be skipped", () => {
    const fail = () => {
      throw new Error("should not run");
    };
    expect(
      checkAfterDeploy("app", {
        root,
        run: fail,
        env: { GOLDEN_PATH: "0" },
        log: quietLog(),
      }),
    ).toBe("skipped");
  });
});

describe("WebKit's silence", () => {
  it("keeps a media element muted whatever its page asks", () => {
    class Media {
      #muted = false;
      #volume = 1;
      get muted() {
        return this.#muted;
      }
      set muted(value: boolean) {
        this.#muted = value;
      }
      get volume() {
        return this.#volume;
      }
      set volume(value: number) {
        this.#volume = value;
      }
      play() {
        return "playing";
      }
    }
    const heard: ((event: { target: unknown }) => void)[] = [];
    const page = {
      addEventListener: (_: string, listener: (typeof heard)[number]) =>
        void heard.push(listener),
    };
    new Function("window", "document", SILENCE_SCRIPT)(
      { HTMLMediaElement: Media },
      page,
    );

    const played = new Media();
    expect(played.play()).toBe("playing");
    const autoplayed = new Media();
    heard.forEach((listener) => listener({ target: autoplayed }));
    for (const element of [played, autoplayed]) {
      element.muted = false;
      element.volume = 1;
      expect([element.muted, element.volume]).toEqual([true, 0]);
    }
  });
});

describe("its pages", () => {
  it("are the public practice pages of real tools", () => {
    expect(new Set(DAILY_FIVE.map((p) => p.id)).size).toBe(DAILY_FIVE.length);
    for (const page of DAILY_FIVE) {
      expect(page.path, page.name).toMatch(/^\/practice\//);
      const [slug, query] = page.path.slice("/practice/".length).split("?");
      expect(practiceFile(slug!), page.name).toBeTruthy();
      // A page opened in one mode carries it as a settings link.
      if (query)
        expect(
          JSON.parse(
            Buffer.from(
              new URLSearchParams(query).get("settings")!,
              "base64url",
            ).toString(),
          ),
          page.name,
        ).toBeTypeOf("object");
    }
  });

  it("reads the tool's frame, not the hidden one Safari only downloads with", () => {
    const at = (path: string) =>
      isToolFrame({ url: () => targets.sandbox + path }, targets.sandbox);
    expect(at("/run#parts=theory")).toBe(true);
    expect(at("/run")).toBe(true);
    // apps/web/head-start.js: it comes first on the page, and stays empty.
    expect(at("/warm#parts=theory")).toBe(false);
  });

  it("opens a real WAV in Loop a Passage's My recording", () => {
    const wav = toneWav(1, 8000);
    expect(wav.toString("ascii", 0, 4)).toBe("RIFF");
    expect(wav.readUInt32LE(40)).toBe(16000);
    expect(wav.length).toBe(16044);
  });
});
