import { describe, expect, it } from "vitest";
import { GIT_LOG_FORMAT, groupChanges, isHandoffNote, latestSiteChange, parseGitLog } from "./change-log";

const F = "\u001f";
const R = "\u001e";

describe("change log", () => {
  it("reads git log output, without trailers or email addresses", () => {
    expect(GIT_LOG_FORMAT).toContain("%h");
    const output = [
      `abc1234${F}2026-12-04T10:00:00-05:00${F}Add the admin chat${F}A chat on the admin page.\n\nCo-Authored-By: Claude <noreply@anthropic.com>\n${R}`,
      `\ndef5678${F}2026-12-03T09:00:00-05:00${F}Fix a bug reported by someone@example.com${F}${R}\n`,
    ].join("");
    expect(parseGitLog(output)).toEqual([
      { hash: "abc1234", date: "2026-12-04T10:00:00-05:00", subject: "Add the admin chat", body: "A chat on the admin page." },
      { hash: "def5678", date: "2026-12-03T09:00:00-05:00", subject: "Fix a bug reported by [email]", body: "" },
    ]);
  });

  it("groups by day, newest first, and marks what's new and recent", () => {
    const entries = [
      { hash: "a", date: "2026-11-01T12:00:00Z", subject: "Old", body: "" },
      { hash: "b", date: "2026-12-04T12:00:00Z", subject: "Newest", body: "" },
      { hash: "c", date: "2026-12-04T08:00:00Z", subject: "Earlier today", body: "" },
      { hash: "d", date: "2026-12-02T12:00:00Z", subject: "Seen", body: "" },
    ];
    const now = Date.parse("2026-12-04T18:00:00Z");
    const days = groupChanges(entries, { now, lastSeen: Date.parse("2026-12-03T00:00:00Z") });
    expect(days.map((d) => d.entries.map((e) => e.hash))).toEqual([["b", "c"], ["d"], ["a"]]);
    expect(days.map((d) => [d.newCount, d.recent])).toEqual([[2, true], [0, true], [0, false]]);
    expect(days[0]!.entries.map((e) => e.isNew)).toEqual([true, true]);
    // The first time, nothing is marked new.
    expect(groupChanges(entries, { now, lastSeen: null }).every((d) => d.newCount === 0)).toBe(true);
  });

  it("tells handoff notes apart", () => {
    expect(isHandoffNote({ hash: "", date: "", subject: "Handoff: claim the admin AI chat", body: "" })).toBe(true);
    expect(isHandoffNote({ hash: "", date: "", subject: "Add YouTube playlists", body: "" })).toBe(false);
    expect(isHandoffNote({ hash: "", date: "", subject: "session handoff", body: "" })).toBe(true);
    expect(isHandoffNote({ hash: "", date: "", subject: "Record the Basic Pitch work and its rollback.", body: "" })).toBe(true);
  });

  it("picks the newest change the admin log would show", () => {
    const entries = [
      { hash: "a", date: "2026-12-06T02:00:00Z", subject: "Handoff: record the deploy", body: "" },
      { hash: "b", date: "2026-12-06T01:00:00Z", subject: "Quiz chord progressions from several genres", body: "" },
    ];
    expect(latestSiteChange(entries)?.hash).toBe("b");
    expect(latestSiteChange([])).toBeNull();
  });
});
