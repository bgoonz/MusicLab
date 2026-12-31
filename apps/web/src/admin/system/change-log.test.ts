import { describe, expect, it } from "vitest";
import {
  GIT_LOG_FORMAT,
  addSeenChanges,
  groupChanges,
  isHandoffNote,
  latestSiteChange,
  linkFor,
  pageOf,
  parseGitLog,
  readSeenChanges,
} from "./change-log";

const F = "\u001f";
const R = "\u001e";

describe("change log", () => {
  it("reads git log output, without trailers or email addresses", () => {
    expect(GIT_LOG_FORMAT).toContain("%h");
    // As `git log --name-only` prints it: each record mark, its fields, then the changed files.
    const output = [
      `${R}abc1234${F}2026-12-04T10:00:00-05:00${F}Add the admin chat${F}A chat on the admin page.\n\nCo-Authored-By: Claude <noreply@anthropic.com>\n${F}\n\napps/web/src/admin/AdminChat.tsx\ndocs/session-handoff.md\n`,
      `\n${R}def5678${F}2026-12-03T09:00:00-05:00${F}Fix a bug reported by someone@example.com${F}${F}\n\napps/web/src/app/Sidebar.tsx\n`,
    ].join("");
    expect(parseGitLog(output)).toEqual([
      {
        hash: "abc1234",
        date: "2026-12-04T10:00:00-05:00",
        subject: "Add the admin chat",
        body: "A chat on the admin page.",
        link: "/admin",
      },
      {
        hash: "def5678",
        date: "2026-12-03T09:00:00-05:00",
        subject: "Fix a bug reported by [email]",
        body: "",
      },
    ]);
  });

  it("links a change to the one page it's about", () => {
    expect(pageOf("templates/gap-click-ramp.html")).toBe(
      "/practice/metronome-with-silent-bars",
    );
    expect(pageOf("templates/not-a-practice-page.html")).toBe(
      "/templates/not-a-practice-page",
    );
    expect(pageOf("apps/web/src/community/CommunityPage.module.css")).toBe(
      "/community",
    );
    expect(pageOf("apps/web/src/community/CommunityToolPage.tsx")).toBeNull();
    expect(pageOf("docs/rollback.md")).toBe("");
    expect(pageOf("tests/e2e/community.spec.ts")).toBe("");
    // Notes and tests don't count; one page links.
    expect(
      linkFor("", [
        "apps/web/src/app/SettingsPage.tsx",
        "apps/web/src/app/SettingsPage.messages.ts",
        "docs/rollback.md",
      ]),
    ).toBe("/settings");
    // Two pages, or shared code, have no single place.
    expect(
      linkFor("", [
        "apps/web/src/app/SettingsPage.tsx",
        "apps/web/src/community/CommunityPage.tsx",
      ]),
    ).toBeUndefined();
    expect(
      linkFor("", [
        "apps/web/src/app/SettingsPage.tsx",
        "apps/web/src/app/Sidebar.tsx",
      ]),
    ).toBeUndefined();
    expect(linkFor("", ["docs/session-handoff.md"])).toBeUndefined();
    // The commit can name its page, and that line isn't shown in the details.
    expect(
      linkFor("Shorter sidebar.\n\nLink: /settings#beta", [
        "apps/web/src/app/Sidebar.tsx",
      ]),
    ).toBe("/settings#beta");
    const [entry] = parseGitLog(
      `${R}a1${F}2026-12-04T10:00:00Z${F}Beta features${F}Shorter sidebar.\n\nLink: /settings#beta\n${F}\napps/web/src/app/Sidebar.tsx\n`,
    );
    expect(entry).toMatchObject({
      body: "Shorter sidebar.",
      link: "/settings#beta",
    });
  });

  it("groups by day, newest first, and marks what's new and recent", () => {
    const entries = [
      { hash: "a", date: "2026-11-01T12:00:00Z", subject: "Old", body: "" },
      { hash: "b", date: "2026-12-04T12:00:00Z", subject: "Newest", body: "" },
      {
        hash: "c",
        date: "2026-12-04T08:00:00Z",
        subject: "Earlier today",
        body: "",
      },
      { hash: "d", date: "2026-12-02T12:00:00Z", subject: "Seen", body: "" },
    ];
    const now = Date.parse("2026-12-04T18:00:00Z");
    const days = groupChanges(entries, {
      now,
      lastSeen: Date.parse("2026-12-03T00:00:00Z"),
    });
    expect(days.map((d) => d.entries.map((e) => e.hash))).toEqual([
      ["b", "c"],
      ["d"],
      ["a"],
    ]);
    expect(days.map((d) => [d.newCount, d.recent])).toEqual([
      [2, true],
      [0, true],
      [0, false],
    ]);
    expect(days[0]!.entries.map((e) => e.isNew)).toEqual([true, true]);
    // The first time, nothing is marked new.
    expect(
      groupChanges(entries, { now, lastSeen: null }).every(
        (d) => d.newCount === 0,
      ),
    ).toBe(true);
  });

  it("marks work that landed since, however old its commits are", () => {
    const change = (hash: string, date: string) => ({
      hash,
      date,
      subject: hash,
      body: "",
    });
    const first = [change("aaaaaaa1", "2026-12-04T12:00:00Z")];
    const late = change("bbbbbbb1", "2026-12-01T12:00:00Z");
    const newOnes = (stored: string | null, ...entries: typeof first) =>
      groupChanges(entries, {
        now: Date.parse("2026-12-05T00:00:00Z"),
        lastSeen: readSeenChanges(stored),
      })
        .flatMap((day) => day.entries)
        .filter((entry) => entry.isNew)
        .map((entry) => entry.hash);
    expect(newOnes(null, ...first)).toEqual([]);
    const seen = addSeenChanges(null, first);
    expect(newOnes(seen, ...first, late)).toEqual(["bbbbbbb1"]);
    // git's short hashes grow with the project.
    expect(newOnes(seen, change("aaaaaaa12", first[0]!.date))).toEqual([]);
    // An older build opened afterwards forgets nothing.
    const both = addSeenChanges(seen, [...first, late]);
    expect(newOnes(addSeenChanges(both, first), ...first, late)).toEqual([]);
    // The newest commit's time, as it was kept before.
    const before = String(Date.parse("2026-12-03T00:00:00Z"));
    expect(newOnes(before, ...first, late)).toEqual(["aaaaaaa1"]);
    expect(addSeenChanges(before, first)).toBe("aaaaaaa");
  });

  it("tells notes apart by the files a commit changed, not its subject", () => {
    const entry = (subject: string, ...files: string[]) =>
      parseGitLog(
        `${R}abc${F}2026-12-16T10:00:00Z${F}${subject}${F}${F}\n\n${files.join("\n")}\n`,
      )[0]!;
    // Only notes: status, log, gotchas, plans, the rollback table, root Markdown, settings and hooks.
    expect(
      isHandoffNote(entry("Status: template quality done", "docs/status.md")),
    ).toBe(true);
    expect(
      isHandoffNote(
        entry("Log the deploy", "docs/log/2026-12-16-x.md", "docs/rollback.md"),
      ),
    ).toBe(true);
    expect(
      isHandoffNote(
        entry(
          "Rules",
          "CLAUDE.md",
          "AGENTS.md",
          ".claude/settings.json",
          ".githooks/pre-commit",
        ),
      ),
    ).toBe(true);
    // Any site file makes it a change, whatever the subject says.
    expect(
      isHandoffNote(
        entry(
          "Handoff: and a fix",
          "docs/status.md",
          "apps/web/src/app/Sidebar.tsx",
        ),
      ),
    ).toBe(false);
    expect(
      isHandoffNote(
        entry("Add YouTube playlists", "apps/web/src/videos/VideosPage.tsx"),
      ),
    ).toBe(false);
    // Markdown inside the code (the SDK reference) isn't a note.
    expect(
      isHandoffNote(entry("Document lab.timing", "packages/sdk/REFERENCE.md")),
    ).toBe(false);
    // No file list: not a note.
    expect(
      isHandoffNote({ hash: "", date: "", subject: "Handoff: x", body: "" }),
    ).toBe(false);
  });

  it("picks the newest change the admin log would show", () => {
    const entries = [
      {
        hash: "a",
        date: "2026-12-06T02:00:00Z",
        subject: "Handoff: record the deploy",
        body: "",
        notesOnly: true,
      },
      {
        hash: "b",
        date: "2026-12-06T01:00:00Z",
        subject: "Quiz chord progressions from several genres",
        body: "",
      },
    ];
    expect(latestSiteChange(entries)?.hash).toBe("b");
    expect(latestSiteChange([])).toBeNull();
  });
});
