import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * The parts of the interaction standard (docs/interaction-standard.md) that can be read from a tool's
 * file. Each check counts offenders; a template may have none, unless it is listed in EXCEPTIONS below.
 *
 * - settings: extra settings are one closed section named "Settings". "Advanced", "Options",
 *   "Practice options" and the like are counted wherever they are a whole label: a <summary>, a button,
 *   a heading, an aria-label, or a string in the script (a summary made in code).
 * - labels: the words the standard replaces (its Words table and answer wording): "Wrong" for
 *   "Not quite", "Customize with AI" for "Customize", "my library" for "Your tools"...
 * - transports: one Start per tool. Every <lab-play-button> counts, and so does every hand-written
 *   button named Start, Play, Stop, Pause, Resume, Record or Listen (a separate Stop is a second one).
 * - startToNext: Start never becomes Next ("Next" is its own button); counts a script that writes
 *   "Next" into a start or play button.
 */

type Check = "settings" | "labels" | "transports" | "startToNext";
type Counts = Record<Check, number>;

/** Whole labels that name the extra settings something other than "Settings". */
const SETTINGS_NAMES = new Set([
  "advanced",
  "advanced settings",
  "advanced options",
  "options",
  "more options",
  "practice options",
  "more settings",
  "extra settings",
  "other settings",
]);

/** Whole labels the Words table and the answer rule replace (say → not). */
const BANNED_LABELS = new Set([
  "wrong", // answers: "Not quite. It's X."
  "incorrect",
  "change with ai", // Customize
  "customize with ai",
  "add a copy to my library", // Add to your tools
  "my library", // Your tools
  "your library",
  "link with settings", // Share
  "share to community", // Publish
]);

/** Names of a hand-written start/stop button. */
const TRANSPORT_NAMES = new Set([
  "start",
  "stop",
  "play",
  "pause",
  "resume",
  "record",
  "listen",
  "start listening",
  "stop listening",
  "start attempt",
  "start the take",
  "start drone",
  "stop drone",
]);

/**
 * Today's offenders (17 December 2026, U0). Each number may only go down: the test fails when a file
 * has more, and also when it has fewer, so whoever fixes one lowers its number here (and deletes the
 * line at 0). U3 empties the list, apart from named cases with a reason.
 */
const EXCEPTIONS: Record<string, Partial<Counts>> = {
  "chord-change-minute.html": { settings: 1, transports: 2 }, // Start, and "Stop listening" for Check my chord
  "chord-play-along.html": { settings: 1 },
  "chromatic-tuner.html": { settings: 2, transports: 2 }, // Tuner and Drone: one Start per mode
  "fretboard-shapes.html": { settings: 2, labels: 1, transports: 2 }, // no Start; "Play" hears a shape, "Listen" is the mic
  "gap-click-ramp.html": { settings: 1, transports: 3 }, // three drills; a second, hidden <lab-play-button>
  "groove-pads.html": { settings: 1 },
  "interval-ear.html": { settings: 5, transports: 5, startToNext: 3 }, // four modes; Start turns into Next
  "key-signature-reader.html": { settings: 1 },
  "keyboard-shapes.html": { settings: 1, labels: 1 },
  "looper.html": { settings: 1, transports: 2 }, // ▶ Play / ■ Stop beside the pedal: keeps its pedal (standard, Keys)
  "note-reader.html": { settings: 4 },
  "polyrhythm-trainer.html": { settings: 1 },
  "practice-randomizer.html": { settings: 1 },
  "rhythm-reading.html": { settings: 1, transports: 2 }, // Play, and "Start the take"
  "sight-reading-listen.html": { settings: 1, transports: 3 }, // Tunes and Wait for me: Start each, and a Stop
  "sing-back.html": { settings: 1 },
  "staff-writer.html": { settings: 1 },
  "theory-calculator.html": { settings: 1 },
  "trade-fours.html": { settings: 1 },
  "video-loop-practice.html": { settings: 2 },
  "vocal-warm-ups.html": { settings: 1 },
};

/** Lower case, without arrows, play/stop symbols, a trailing colon or ellipsis. */
function norm(label: string): string {
  return label
    .replace(/[▶▸■❚◀‹›…:]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

/** Every label a musician may read: text in the markup, label attributes, and whole strings in scripts. */
function labels(html: string): string[] {
  const found: string[] = [];
  const scripts = [...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/g)];
  for (const [, code] of scripts)
    for (const m of code!.matchAll(/(["'`])((?:(?!\1)[^\\\n$]|\\.)*)\1/g)) {
      const before = code!.slice(0, m.index).trimEnd().at(-1);
      const key =
        (before === "{" || before === ",") &&
        /^\s*:/.test(code!.slice(m.index + m[0].length));
      // Words a musician reads start with a capital; lower-case strings are a tool's own names
      // ("wrong" as a verdict) and object keys are not words at all.
      if (!key && /^[A-Z]/.test(m[2]!)) found.push(m[2]!);
    }
  const markup = html.replace(/<(script|style)\b[\s\S]*?<\/\1>/g, "");
  for (const [, text] of markup.matchAll(/>([^<]+)</g)) found.push(text!);
  for (const [, , value] of markup.matchAll(
    /\b(aria-label|title|play-label|stop-label|label)="([^"]*)"/g,
  ))
    found.push(value!);
  return found.map(norm).filter(Boolean);
}

/** The labels of the hand-written buttons in the markup. */
function buttons(html: string): string[] {
  const markup = html.replace(/<(script|style)\b[\s\S]*?<\/\1>/g, "");
  return [...markup.matchAll(/<button\b[^>]*>([\s\S]*?)<\/button>/g)].map(
    ([, inner]) => norm(inner!.replace(/<[^>]*>/g, " ")),
  );
}

function readStandard(html: string): {
  counts: Counts;
  found: Record<Check, string[]>;
} {
  const all = labels(html);
  const found: Record<Check, string[]> = {
    settings: all.filter((l) => SETTINGS_NAMES.has(l)),
    labels: all.filter((l) => BANNED_LABELS.has(l)),
    transports: [
      ...[...html.matchAll(/<lab-play-button\b/g)].map(
        () => "<lab-play-button>",
      ),
      ...buttons(html).filter((b) => TRANSPORT_NAMES.has(b)),
    ],
    startToNext: [
      ...html.matchAll(
        /\b\w*(?:start|play)\w*\b["'`)\]]*\.textContent\s*=\s*["'`]Next\b/gi,
      ),
    ].map(([m]) => m),
  };
  const counts = Object.fromEntries(
    Object.entries(found).map(([k, v]) => [k, v.length]),
  ) as Counts;
  return { counts, found };
}

const CHECKS: Check[] = ["settings", "labels", "transports", "startToNext"];
const WHY: Record<Check, string> = {
  settings: 'name the extra settings section "Settings"',
  labels: "use the words in the standard's Words table",
  transports: "one Start button per tool, which becomes Stop in the same spot",
  startToNext: "Start never becomes Next: show a separate Next button",
};

const dir = import.meta.dirname;
const templates = readdirSync(dir).filter((f) => f.endsWith(".html"));

describe("the interaction standard, read from each template", () => {
  it("reads a clean tool as clean", () => {
    expect(
      readStandard(`<lab-play-button></lab-play-button>
        <details id="advanced"><summary>Settings</summary>
          <label><span class="lab-label">Sound</span><select><option>Click</option></select></label>
        </details>
        <button class="lab-primary" id="next" hidden>Next</button>
        <script>lab.announce(ok ? "Correct" : "Not quite");</script>`).counts,
    ).toEqual({ settings: 0, labels: 0, transports: 1, startToNext: 0 });
  });

  it("finds each kind of offender", () => {
    const { found } = readStandard(`
      <details><summary>Advanced</summary></details>
      <button id="start">Start</button><button>■ Stop</button>
      <lab-play-button></lab-play-button>
      <script>
        const s = { "options": [], label: "Practice options" };
        const more = Object.assign(document.createElement("summary"), { textContent: "Options" });
        lab.announce(right ? "Correct" : "Wrong");
        $("start").textContent = "Next";
      </script>`);
    expect(found.settings.sort()).toEqual([
      "advanced",
      "options",
      "practice options",
    ]);
    expect(found.labels).toEqual(["wrong"]);
    expect(found.transports).toEqual(["<lab-play-button>", "start", "stop"]);
    expect(found.startToNext).toHaveLength(1);
  });

  const clean = templates.filter((f) => !EXCEPTIONS[f]);
  it("fails a clean template given an Advanced section", () => {
    expect(clean.length).toBeGreaterThan(0);
    for (const file of clean) {
      const html = readFileSync(join(dir, file), "utf8");
      const broken = html.replace(
        /<\/body>|$/,
        '<details id="advanced"><summary>Advanced</summary></details>',
      );
      expect(readStandard(broken).counts.settings, file).toBe(1);
    }
  });

  it("lists exceptions only for templates that exist", () => {
    for (const file of Object.keys(EXCEPTIONS))
      expect(templates, `${file} in EXCEPTIONS`).toContain(file);
  });

  for (const file of templates)
    it(file, () => {
      const { counts, found } = readStandard(
        readFileSync(join(dir, file), "utf8"),
      );
      for (const check of CHECKS) {
        const listed = EXCEPTIONS[file]?.[check];
        const got = counts[check];
        // Without an exception a tool may have one Start (or none: Staff Paper), and nothing else.
        const allowed =
          listed ?? (check === "transports" ? Math.min(got, 1) : 0);
        expect(
          got,
          got > allowed
            ? `${file}: ${WHY[check]} (found ${found[check].join(", ")}; docs/interaction-standard.md)`
            : `${file} has fewer ${check} offenders than EXCEPTIONS allows: lower its number in templates/interaction-standard.test.ts`,
        ).toBe(allowed);
      }
    });
});
