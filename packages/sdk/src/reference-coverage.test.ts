// The AI builder learns the SDK only from REFERENCE.md (packages/generator/src/prompt/prompt.ts puts it in the system
// prompt). These checks keep the two in step: every part of `lab` a tool can call is mentioned there, every
// <lab-*> element is shown, and every `lab.x.y` the reference, the template guide or the prompt names exists.
// Add the docs when you add an API; when something is deliberately left out, add it to UNDOCUMENTED with why.
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it, vi } from "vitest";
import {
  SDK_ELEMENTS,
  SDK_NAMESPACES,
} from "../../generator/src/checks/sdk-names";

/** A stand-in for anything: every property, call and `new` gives another one. */
function anything(): any {
  const store: Record<PropertyKey, unknown> = {};
  return new Proxy(function () {}, {
    get: (_target, key) =>
      key === "then"
        ? undefined
        : key === Symbol.iterator
          ? function* () {}
          : key === Symbol.toPrimitive
            ? () => 0
            : key in store
              ? store[key]
              : (store[key] = anything()),
    set: (_target, key, value) => ((store[key] = value), true),
    apply: () => anything(),
    construct: () => anything(),
  });
}

// No audio in Node: Tone becomes a stand-in. Nothing here plays; we only list what `lab` has.
vi.mock(
  "tone",
  () =>
    new Proxy(
      {},
      {
        has: () => true,
        get: (_target, key) =>
          key === "then" ? undefined : key === "__esModule" ? true : anything(),
      },
    ),
);

/** Deliberately not in REFERENCE.md: tools don't need them. Each entry says why. */
const UNDOCUMENTED: Record<string, string> = {
  "lab.version":
    "the SDK version string; tools declare sdkVersion in the manifest instead",
  "lab.carried":
    "saved progress of built-in templates merged into another; an AI-built tool never has any",
  "lab.canOpenTool":
    "built-in templates opening their partner (Staff Reader and Writer); an AI-built tool can't",
  "lab.openTool":
    "built-in templates opening their partner (Staff Reader and Writer); an AI-built tool can't",
  "lab.sound.unlock": "the SDK resumes audio on every press itself",
  "lab.media.canHearParts":
    "MuScriptor on a developer's computer only, while its licence is asked about (services/transcription); false on the live site",
  "lab.media.canHearPiano":
    "Song Studio's own: a piano alone written by the app's notes service, which takes songs from no AI-built tool",
  "lab.media.canCarryOn":
    "Song Studio on its own page only: the app finishes its song after the page is left; false for an AI-built tool",
  "lab.media.carryOn":
    "Song Studio on its own page only: the app finishes its song after the page is left; does nothing for an AI-built tool",
  "lab.media.showStoredSongs":
    "Song Studio's own: Settings' list of separated songs, beside its warning that they take a lot of room",
  "lab.media.partModels":
    "the note models a developer's computer offers for each part (services/transcription --trial); empty on the live site",
  "lab.media.notesBy":
    "the credit Song Studio shows for the note models; nothing where canHearParts is false",
  "lab.sound.pressTime":
    "internal: <lab-keyboard> and <lab-fretboard> play a press at it; tools time sound with the clock's time",
  "lab.sound.effects":
    "the effects bus behind part.effects / band.effects, which are documented",
  "lab.sound.effectsReady":
    "as lab.sound.effects; part.effectsReady() is documented",
  "lab.voicings.STANDARD_TUNING":
    "a constant guitar() uses by default; tunings are documented as strings",
  "lab.music.arrangeBar":
    "one bar of lab.music.arrange, for the engine's own streaming",
  "lab.timing.setPresenter":
    "internal: the SDK wires its own measuring dialog to lab.timing.measure()",
  "lab.timing.onMeasureRequest":
    "the SDK answers the app's Measure button itself by opening the dialog",
  "lab.timing.unreported":
    "internal: lab.mic takes it off microphone times itself",
  "lab.looper.counted":
    "internal: the built-in Looper tells the app how a count-in was drawn, for the Looper sound report",
  "part.bus": "internal: which effects bus a part plays through",
  "part.stateAt":
    "internal: the mute/solo state lab.parts schedules on the downbeat",
};

/** Namespaces whose members aren't listed one by one: the manifest fields, and tonal's own API. */
const MEMBERS_NOT_CHECKED = new Set(["tool"]);

const root = fileURLToPath(new URL("../../../", import.meta.url));
const read = (path: string) => readFileSync(root + path, "utf8");
const reference = read("packages/sdk/REFERENCE.md");

const elements: string[] = [];
async function installForTest() {
  const noop = () => {};
  const g = globalThis as any;
  g.HTMLElement ??= class {};
  g.customElements = {
    define: (name: string) => elements.push(name),
    get: () => undefined,
  };
  g.window = globalThis;
  g.addEventListener = noop;
  g.document = anything();
  g.matchMedia = () => anything();
  const { installLab } = await import("./index");
  return installLab({
    manifest: {
      id: "coverage",
      version: 1,
      sdkVersion: "0",
      title: "Coverage",
      description: "Lists the SDK.",
      category: "Theory",
      permissions: ["microphone", "midi", "video", "media", "export", "record"],
      review: true,
      excerpt: true,
    } as any,
    request: async () => null,
    onInput: noop,
    // Every optional field filled in, so lab.excerpt has all it can have.
    excerpt: {
      title: "Coverage",
      part: "Guitar",
      clef: "treble",
      tempo: 96,
      tempoMarks: [{ start: 0, bpm: 96 }],
      measures: [
        {
          number: "1",
          start: 0,
          length: 4,
          meter: { beats: 4, unit: 4 },
          key: "G",
        },
      ],
      notes: [{ start: 0, length: 1, measure: 0, pitches: [67] }],
      tuning: [40, 45, 50, 55, 59, 64],
      capo: 0,
      transpose: 0,
    },
  }) as any;
}
const lab = await installForTest();
const tonal = new Set(Object.keys(await import("tonal")));

/** Own and inherited method names, without Object's. */
function membersOf(value: unknown): string[] {
  if (
    !value ||
    (typeof value !== "object" && typeof value !== "function") ||
    Array.isArray(value)
  )
    return [];
  const names = new Set(Object.keys(value));
  for (
    let proto = Object.getPrototypeOf(value);
    proto && proto !== Object.prototype && proto !== Function.prototype;
    proto = Object.getPrototypeOf(proto)
  )
    for (const name of Object.getOwnPropertyNames(proto))
      if (name !== "constructor") names.add(name);
  return [...names];
}

/** The text of every section (## or ###) whose heading names `name` (e.g. "lab.tally", "<lab-score>"). */
function sectionsAbout(name: string): string {
  const pattern = new RegExp(escape(name) + "\\b");
  const matching = (sections: string[]) =>
    sections.filter((section) => pattern.test(section.split("\n", 1)[0]!));
  // A ## section with its ### subsections, and any ### section on its own.
  return [
    ...matching(reference.split(/^(?=## )/m)),
    ...matching(reference.split(/^(?=#{2,3} )/m)),
  ].join("\n");
}
const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const word = (name: string) => new RegExp(`\\b${escape(name)}\\b`);

/**
 * Every property name `member in value` is true for, as a tool would use it, without the ones every object
 * or function has (the AI builder's check allows those anyway).
 */
function allMembers(value: unknown): string[] {
  const names = new Set<string>();
  for (
    let object: unknown = value;
    object && object !== Object.prototype && object !== Function.prototype;
    object = Object.getPrototypeOf(object)
  )
    for (const name of Object.getOwnPropertyNames(object))
      if (name !== "constructor") names.add(name);
  return [...names];
}

function renderNames(names: {
  namespaces: Record<string, string[] | "*">;
  elements: string[];
}) {
  return `// Generated from the SDK by packages/sdk/src/reference-coverage.test.ts; don't edit by hand.
// After an SDK change: UPDATE_SDK_NAMES=1 npx vitest run packages/sdk/src/reference-coverage.test.ts
// then npx prettier --write packages/generator/src/checks/sdk-names.ts

/** Every \`lab.x\` a tool can use, with the members each has ("*": members not checked). */
export const SDK_NAMESPACES: Readonly<Record<string, readonly string[] | "*">> = ${JSON.stringify(names.namespaces, null, 2)};

/** Every <lab-*> element the SDK defines. */
export const SDK_ELEMENTS: readonly string[] = ${JSON.stringify(names.elements, null, 2)};
`;
}

/** `member` of `lab.<space>` is documented if named in full anywhere, or as a word in its own section. */
function documented(
  space: string,
  member: string,
  section = sectionsAbout(`lab.${space}`),
) {
  return (
    word(`lab.${space}.${member}`).test(reference) || word(member).test(section)
  );
}

describe("REFERENCE.md covers the SDK the AI builds with", () => {
  it("names every top-level lab API", () => {
    const missing = Object.keys(lab).filter(
      (key) =>
        !word(`lab.${key}`).test(reference) && !UNDOCUMENTED[`lab.${key}`],
    );
    expect(
      missing,
      "add these to packages/sdk/REFERENCE.md (or UNDOCUMENTED with a reason)",
    ).toEqual([]);
  });

  it("names every member of each lab namespace", () => {
    const missing: string[] = [];
    for (const [space, value] of Object.entries(lab)) {
      if (MEMBERS_NOT_CHECKED.has(space)) continue;
      for (const member of membersOf(value)) {
        if (space === "theory" && tonal.has(member)) continue; // "All of tonal" is documented as such
        if (space === "review" && /^\d+$/.test(member)) continue; // the items themselves
        const name = `lab.${space}.${member}`;
        if (!documented(space, member) && !UNDOCUMENTED[name])
          missing.push(name);
      }
    }
    expect(
      missing,
      "add these to packages/sdk/REFERENCE.md (or UNDOCUMENTED with a reason)",
    ).toEqual([]);
  });

  it("names the methods of the objects tools make (tally, shelf, band, part, PDF)", () => {
    const made: [string, string, unknown][] = [
      ["tally", "lab.tally", lab.tally()],
      ["shelf", "lab.memory", lab.memory("coverage")],
      ["band", "lab.parts", lab.band({ chords: ["C"] })],
      ["part", "lab.parts", lab.parts.create("coverage")],
      ["pdf", "lab.pdf", lab.pdf()],
    ];
    const missing: string[] = [];
    for (const [label, heading, made_] of made) {
      const section = sectionsAbout(heading);
      for (const member of membersOf(made_))
        if (!word(member).test(section) && !UNDOCUMENTED[`${label}.${member}`])
          missing.push(`${label}.${member}`);
    }
    expect(missing).toEqual([]);
  });

  it("says how capabilities combine, right after the list of them", () => {
    const list = reference.indexOf("## What the SDK gives you");
    const combining = reference.indexOf("## Combining capabilities");
    expect(list).toBeGreaterThan(-1);
    expect(combining).toBeGreaterThan(list);
    expect(reference.slice(list + 1, combining)).not.toMatch(/^## /m);
  });

  it("shows every <lab-*> element", () => {
    expect(elements.length).toBeGreaterThan(10);
    const missing = elements.filter(
      (name) => !new RegExp(`<${escape(name)}[\\s>]`).test(reference),
    );
    expect(
      missing,
      "add these elements to the UI components table in REFERENCE.md",
    ).toEqual([]);
  });

  it("names nothing that doesn't exist (reference, template guide, prompt, templates)", () => {
    const templates = readdirSync(root + "templates")
      .filter((file) => file.endsWith(".html"))
      .map((file) => `templates/${file}`);
    const files = [
      "packages/sdk/REFERENCE.md",
      "templates/README.md",
      "packages/generator/src/prompt/prompt.ts",
      ...templates,
    ];
    const wrong: string[] = [];
    for (const file of files) {
      for (const [, space, member] of read(file).matchAll(
        /\blab\.([A-Za-z]+)(?:\.([A-Za-z_]\w*))?/g,
      )) {
        if (!(space! in lab)) wrong.push(`${file}: lab.${space}`);
        else if (
          member &&
          !MEMBERS_NOT_CHECKED.has(space!) &&
          !(member in Object(lab[space!]))
        )
          wrong.push(`${file}: lab.${space}.${member}`);
      }
    }
    expect(
      [...new Set(wrong)],
      "these don't exist in the SDK: fix the text or the API",
    ).toEqual([]);
  });

  // The AI builder checks every lab.x.y and <lab-*> in a generated tool against this list
  // (packages/generator/src/checks/sdk-check.ts), so a made-up name goes back to the model before anyone sees
  // the tool. After an SDK change, regenerate it:
  //   UPDATE_SDK_NAMES=1 npx vitest run packages/sdk/src/reference-coverage.test.ts
  //   npx prettier --write packages/generator/src/checks/sdk-names.ts
  it("keeps the AI builder's list of SDK names current", () => {
    const namespaces: Record<string, string[] | "*"> = {};
    for (const space of Object.keys(lab).sort()) {
      const value = lab[space];
      const checkable =
        !MEMBERS_NOT_CHECKED.has(space) &&
        value !== null &&
        ((typeof value === "object" && !Array.isArray(value)) ||
          typeof value === "function");
      namespaces[space] = checkable ? allMembers(value).sort() : "*";
    }
    const current = { namespaces, elements: [...new Set(elements)].sort() };
    if (process.env.UPDATE_SDK_NAMES) {
      writeFileSync(
        root + "packages/generator/src/checks/sdk-names.ts",
        renderNames(current),
      );
      return;
    }
    expect(
      { namespaces: SDK_NAMESPACES, elements: SDK_ELEMENTS },
      "the SDK changed: regenerate packages/generator/src/checks/sdk-names.ts (see the comment above this test)",
    ).toEqual(current);
  });

  it("keeps UNDOCUMENTED to things that still exist and are still undocumented", () => {
    for (const name of Object.keys(UNDOCUMENTED).filter((n) =>
      n.startsWith("lab."),
    )) {
      const [, space, member] = name.split(".");
      if (member) {
        expect(
          member in Object(lab[space!]),
          `${name} is gone: remove it from UNDOCUMENTED`,
        ).toBe(true);
        expect(
          documented(space!, member),
          `${name} is documented now: remove it from UNDOCUMENTED`,
        ).toBe(false);
      } else expect(space! in lab, `${name} is gone`).toBe(true);
    }
  });
});
