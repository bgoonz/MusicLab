import { describe, expect, it } from "vitest";
import { GLOSSARY } from "../../guides/glossary";
import { FOOT_NAV, MAIN_NAV, MORE_NAV, TOOLS_NAV } from "../nav";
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
    const library = tipFor("/", off)!;
    expect(library.body).not.toMatch(/\bAI\b/);
    expect(library.steps.some((s) => s.ai)).toBe(false);
    for (const pattern of TIP_PATTERNS) {
      const tip = tipFor(pattern.replace(/:\w+/g, "x"), off);
      if (!tip) continue;
      expect(tip.body, tip.id).not.toMatch(/\bAI\b/);
      expect(
        tip.pairs.some((p) => p.ai),
        tip.id,
      ).toBe(false);
    }
  });
  it("leaves out account-only links for guests", () => {
    const lessons = tipFor("/lessons", { aiOff: false, signedIn: false })!;
    expect(lessons.pairs.map((p) => p.to)).not.toContain("/live");
    expect(tipFor("/lessons", on)!.pairs.map((p) => p.to)).toContain("/live");
  });
  it("links only to pages that exist", () => {
    const known =
      /^\/(|new|calendar|lessons(\/new)?|videos|live|audio|community|discover|profile|posts\/new|settings(#\w+)?|guides|start)$/;
    for (const pattern of TIP_PATTERNS) {
      for (const pair of tipFor(pattern.replace(/:\w+/g, "x"), on)?.pairs ?? [])
        expect(pair.to, pattern).toMatch(known);
    }
  });
});

describe("in the phone apps", () => {
  const app = {
    aiOff: true,
    signedIn: true,
    app: true,
    hidden: [
      "/new",
      "/admin",
      "/live",
      "/discover",
      "/u",
      "/profile",
      "/posts",
    ],
  };
  const websiteOnly =
    /customize|publish(?!ed)|live lesson|transcript|your browser|import|build a new/i;

  it("no tip or path names what only the website has", () => {
    for (const pattern of TIP_PATTERNS) {
      if (app.hidden.some((path) => pattern.startsWith(path))) continue;
      const tip = tipFor(pattern.replace(/:\w+/g, "x"), app);
      if (!tip) continue;
      const said = [
        tip.title,
        tip.body,
        ...tip.steps.map((step) => step.text),
        ...tip.pairs.map((pair) => pair.why),
      ];
      for (const text of said) expect(text, pattern).not.toMatch(websiteOnly);
    }
    for (const { steps } of workflowsFor(app))
      for (const { text } of steps) expect(text).not.toMatch(websiteOnly);
  });
});

describe("workflowsFor", () => {
  it("drops AI workflows and steps with No AI on", () => {
    const ids = workflowsFor(off).map((w) => w.id);
    expect(ids).not.toContain("make");
    expect(
      workflowsFor(off)
        .flatMap((w) => w.steps)
        .some((s) => s.ai),
    ).toBe(false);
    expect(workflowsFor(on).map((w) => w.id)).toContain("make");
  });
  it("shows only what works without the beta features until they're on", () => {
    const without = workflowsFor({ ...on, beta: [] });
    const betaPages = MORE_NAV.filter((item) => item.beta).map((i) => i.to);
    const links = without.flatMap((w) => w.steps.map((s) => s.to));
    expect(
      links.filter((to) => betaPages.some((page) => to.startsWith(page))),
    ).toEqual([]);
    expect(without.map((w) => w.id)).toEqual(["daily", "make", "teach"]);
    const daily = without[0]!.steps.map((s) => s.label);
    expect(daily).toEqual(["Templates", "Your tools", "Play"]);
    // With all of them: the calendar's way, and none of the steps that stand in for it.
    const steps = workflowsFor(on).flatMap((w) => w.steps);
    expect(steps.some((s) => s.without)).toBe(false);
    expect(steps.some((s) => s.to === "/calendar")).toBe(true);
  });
  it("flags workflows that need an account for guests", () => {
    expect(
      workflowsFor({ aiOff: false, signedIn: false }).find(
        (w) => w.id === "teach",
      )?.needsAccount,
    ).toBe(true);
    expect(
      workflowsFor(on).find((w) => w.id === "teach")?.needsAccount,
    ).toBeFalsy();
  });
});

describe("help wording matches the sidebar", () => {
  const sidebarName = new Map(
    [...MAIN_NAV, TOOLS_NAV, ...MORE_NAV, ...FOOT_NAV].map((item) => [
      item.to,
      item.label,
    ]),
  );
  const samplePath = (pattern: string) => pattern.replace(/:[A-Za-z]+/g, "x1");

  // A link named after a sidebar page goes to that page (action links such as "Build a tool" are fine).
  const pageOf = new Map([...sidebarName].map(([to, label]) => [label, to]));

  it("every tip link named after a page goes to that page", () => {
    const wrong: string[] = [];
    for (const pattern of TIP_PATTERNS) {
      for (const context of [on, off]) {
        for (const pair of tipFor(samplePath(pattern), context)?.pairs ?? []) {
          const page = pageOf.get(pair.label);
          if (page && pair.to.split("#")[0] !== page)
            wrong.push(
              `${pattern}: "${pair.label}" links ${pair.to}, not ${page}`,
            );
        }
      }
    }
    expect(wrong).toEqual([]);
  });

  it("Guides steps that name a page use the sidebar's name for it", () => {
    const wrong = workflowsFor(on)
      .flatMap((w) => w.steps)
      .filter(
        (step) =>
          pageOf.has(step.label) &&
          step.to.split("#")[0] !== pageOf.get(step.label),
      )
      .map((step) => `"${step.label}" links ${step.to}`);
    expect(wrong).toEqual([]);
  });

  it("the glossary has the core terms once each", () => {
    const terms = GLOSSARY.map((g) => g.term);
    expect(terms).toEqual(
      expect.arrayContaining([
        "Tool",
        "Template",
        "Routine",
        "Drill",
        "Session",
      ]),
    );
    expect(new Set(terms).size).toBe(terms.length);
  });
});

describe("page help's sidebar", () => {
  it("matches the real sidebar", async () => {
    const { SIDEBAR } = await import("@practice-lab/protocol");
    const plain = (items: readonly { to: string; label: string }[]) =>
      items.map(({ to, label }) => ({ to, label }));
    expect(plain(SIDEBAR.main)).toEqual(plain(MAIN_NAV));
    expect(plain(SIDEBAR.more)).toEqual(plain(MORE_NAV));
    expect(plain(SIDEBAR.foot)).toEqual(plain(FOOT_NAV));
  });
});

describe("page help's hidden pages", () => {
  it("match the unfinished features' pages", async () => {
    const { HELP_HIDDEN_PATHS } = await import("@practice-lab/protocol");
    const { UNFINISHED } = await import("../features");
    expect([...HELP_HIDDEN_PATHS].sort()).toEqual(
      Object.values(UNFINISHED).flat().sort(),
    );
  });

  it("lists every unfinished feature as a flag the admin page can toggle", async () => {
    const { FEATURE_FLAGS, UNFINISHED } = await import("../features");
    expect(FEATURE_FLAGS.map((flag) => flag.name).sort()).toEqual(
      Object.keys(UNFINISHED).sort(),
    );
  });
});
