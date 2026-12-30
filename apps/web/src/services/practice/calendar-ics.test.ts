import { describe, expect, it } from "vitest";
import { emptyWeek, withDay, type CalendarWeek } from "./calendar";
import {
  buildPracticeIcs,
  escapeText,
  eventUid,
  foldLine,
  practiceEvents,
} from "./calendar-ics";
import type { RoutineRecord } from "./routines";

const routine = (id: string, title: string, ...minutes: number[]) =>
  ({
    id,
    title,
    drills: minutes.map((m, i) => ({ id: `${id}-${i}`, minutes: m })),
  }) as unknown as RoutineRecord;

const warmUp = routine("r1", "Warm-up", 2, 3, 5);
const scales = routine("r2", "Scales, slow; then fast", 15);
const byId = new Map([warmUp, scales].map((r) => [r.id, r]));
const NOW = new Date("2026-12-05T15:30:00.123Z");

/** Week 2026-W49 (Monday 30 November): Monday two routines with a note, Tuesday rest, Wednesday a deleted routine. */
function week(): CalendarWeek {
  let w = emptyWeek("2026-W49", "u");
  w = withDay(w, "2026-11-30", (d) => ({
    ...d,
    slots: [{ routineId: "r1" }, { routineId: "r2" }],
    note: "Lesson at 5\nBring the book",
  }));
  w = withDay(w, "2026-12-01", (d) => ({
    ...d,
    slots: [{ routineId: "r1" }],
    rest: true,
  }));
  w = withDay(w, "2026-12-02", (d) => ({
    ...d,
    slots: [{ routineId: "gone" }],
  }));
  w = withDay(w, "2026-12-06", (d) => ({ ...d, slots: [{ routineId: "r1" }] }));
  return w;
}

describe("practice calendar file", () => {
  it("makes one event per planned day, skipping rest, empty and deleted-only days", () => {
    const events = practiceEvents(
      [
        { start: "2026-11-30", week: week() },
        { start: "2026-12-07", week: null },
      ],
      byId,
    );
    expect(
      events.map((e) => [
        e.date,
        e.routines.map((r) => r.id),
        e.minutes,
        e.note,
      ]),
    ).toEqual([
      ["2026-11-30", ["r1", "r2"], 25, "Lesson at 5\nBring the book"],
      ["2026-12-06", ["r1"], 10, ""],
    ]);
  });

  it("writes floating local start times, durations, summaries, notes and stable uids", () => {
    const events = practiceEvents(
      [{ start: "2026-11-30", week: week() }],
      byId,
    );
    const text = buildPracticeIcs(events, { startTime: "7:05", now: NOW });
    expect(text.endsWith("\r\n")).toBe(true);
    expect(text.split("\r\n").slice(0, 6)).toEqual([
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//Practice Lab//Practice calendar//EN",
      "CALSCALE:GREGORIAN",
      "METHOD:PUBLISH",
      "X-WR-CALNAME:Practice Lab",
    ]);
    const unfolded = text.replace(/\r\n /g, "");
    expect(unfolded).toContain(
      [
        "BEGIN:VEVENT",
        "UID:practice-lab-2026-11-30-r1-r2@practicelabmusic.com",
        "DTSTAMP:20261205T153000Z",
        "DTSTART:20261130T070500",
        "DURATION:PT25M",
        "SUMMARY:Warm-up\\, Scales\\, slow\\; then fast",
        "DESCRIPTION:Lesson at 5\\nBring the book",
        "END:VEVENT",
      ].join("\r\n"),
    );
    expect(unfolded).toContain(
      "DTSTART:20261206T070500\r\nDURATION:PT10M\r\nSUMMARY:Warm-up\r\nEND:VEVENT",
    );
    // Floating time: no Z on the start and no time zone anywhere.
    expect(text).not.toMatch(/DTSTART[^\r]*Z/);
    expect(text).not.toContain("TZID");
    expect(text.trimEnd().endsWith("END:VCALENDAR")).toBe(true);
    expect(eventUid(events[0]!)).toBe(
      "practice-lab-2026-11-30-r1-r2@practicelabmusic.com",
    );
  });

  it("starts at 9:00 by default, and on a time it can't read", () => {
    const events = practiceEvents(
      [{ start: "2026-11-30", week: week() }],
      byId,
    );
    expect(buildPracticeIcs(events, { now: NOW })).toContain(
      "DTSTART:20261130T090000",
    );
    expect(
      buildPracticeIcs(events, { startTime: "25:99", now: NOW }),
    ).toContain("DTSTART:20261130T090000");
  });

  it("has no events when nothing is planned", () => {
    expect(buildPracticeIcs([], { now: NOW })).toBe(
      "BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:-//Practice Lab//Practice calendar//EN\r\nCALSCALE:GREGORIAN\r\nMETHOD:PUBLISH\r\nX-WR-CALNAME:Practice Lab\r\nEND:VCALENDAR\r\n",
    );
  });

  it("escapes text values", () => {
    expect(escapeText("a\\b;c,d\ne\r\nf")).toBe("a\\\\b\\;c\\,d\\ne\\nf");
  });

  it("folds long lines at 75 octets without splitting a character", () => {
    const line = `DESCRIPTION:${"x".repeat(200)}`;
    const folded = foldLine(line);
    const parts = folded.split("\r\n");
    expect(parts[0]).toHaveLength(75);
    expect(
      parts.slice(1).every((p) => p.startsWith(" ") && p.length <= 75),
    ).toBe(true);
    expect(folded.replace(/\r\n /g, "")).toBe(line);
    expect(foldLine("SUMMARY:short")).toBe("SUMMARY:short");

    // Multi-byte characters: each physical line stays within 75 octets and every character survives.
    const accented = `SUMMARY:${"é♪".repeat(40)}`;
    const lines = foldLine(accented).split("\r\n");
    const encoder = new TextEncoder();
    expect(lines.every((p) => encoder.encode(p).length <= 75)).toBe(true);
    expect(lines.length).toBeGreaterThan(1);
    expect(foldLine(accented).replace(/\r\n /g, "")).toBe(accented);
  });

  it("folds long summaries in the file", () => {
    const long = routine("r3", "A very long routine name ".repeat(6).trim(), 5);
    const text = buildPracticeIcs(
      [{ date: "2026-12-07", routines: [long], minutes: 5, note: "" }],
      { now: NOW },
    );
    expect(
      text.split("\r\n").every((l) => new TextEncoder().encode(l).length <= 75),
    ).toBe(true);
    expect(text.replace(/\r\n /g, "")).toContain(`SUMMARY:${long.title}`);
  });
});
