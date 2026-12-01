import { describe, expect, it } from "vitest";
import { TIP_PATTERNS, tipFor, workflowsFor } from "./tour";

const on = { aiOff: false, signedIn: true };
const off = { aiOff: true, signedIn: true };

describe("tipFor", () => {
  it("matches pages, most specific first", () => {
    expect(tipFor("/", on)?.id).toBe("library");
    expect(tipFor("/lessons/new", on)?.id).toBe("new-lesson");
    expect(tipFor("/lessons/abc", on)?.id).toBe("lesson");
    expect(tipFor("/routines/r1/play", on)?.id).toBe("play-routine");
    expect(tipFor("/routines/r1", on)?.id).toBe("routine");
    expect(tipFor("/t/x1/edit", on)?.id).toBe("workshop-edit");
    expect(tipFor("/calendar/", on)?.id).toBe("calendar");
    expect(tipFor("/admin", on)).toBeNull();
    expect(tipFor("/nowhere/at/all", on)).toBeNull();
  });
  it("leaves out AI with No AI on", () => {
    expect(tipFor("/new", off)).toBeNull();
    expect(tipFor("/history", off)).toBeNull();
    const library = tipFor("/", off)!;
    expect(library.body).not.toMatch(/\bAI\b/);
    expect(library.steps.some((s) => s.ai)).toBe(false);
    for (const pattern of TIP_PATTERNS) {
      const tip = tipFor(pattern.replace(/:\w+/g, "x"), off);
      if (!tip) continue;
      expect(tip.body, tip.id).not.toMatch(/\bAI\b/);
      expect(tip.pairs.some((p) => p.ai), tip.id).toBe(false);
    }
  });
  it("leaves out account-only links for guests", () => {
    const lessons = tipFor("/lessons", { aiOff: false, signedIn: false })!;
    expect(lessons.pairs.map((p) => p.to)).not.toContain("/live");
    expect(tipFor("/lessons", on)!.pairs.map((p) => p.to)).toContain("/live");
  });
  it("links only to pages that exist", () => {
    const known = /^\/(|new|history|calendar|repertoire|lessons(\/new)?|live|audio|community|discover|profile|posts\/new|settings(#\w+)?|guides|start)$/;
    for (const pattern of TIP_PATTERNS) {
      for (const pair of tipFor(pattern.replace(/:\w+/g, "x"), on)?.pairs ?? []) expect(pair.to, pattern).toMatch(known);
    }
  });
});

describe("workflowsFor", () => {
  it("drops AI workflows and steps with No AI on", () => {
    const ids = workflowsFor(off).map((w) => w.id);
    expect(ids).not.toContain("make");
    expect(workflowsFor(off).flatMap((w) => w.steps).some((s) => s.ai)).toBe(false);
    expect(workflowsFor(on).map((w) => w.id)).toContain("make");
  });
  it("flags workflows that need an account for guests", () => {
    expect(workflowsFor({ aiOff: false, signedIn: false }).find((w) => w.id === "teach")?.needsAccount).toBe(true);
    expect(workflowsFor(on).find((w) => w.id === "teach")?.needsAccount).toBeFalsy();
  });
});
