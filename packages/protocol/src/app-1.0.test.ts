import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  HostToSandboxSchema,
  REQUEST_METHODS,
  SandboxToHostSchema,
} from "./index";

/**
 * The first public phone app, 1.0 (29), can't be changed once it is on phones, and it has no version check:
 * it never reads app-versions.json, so it can't be told to update. It loads the live sandbox. These checks
 * replay what it sends the sandbox (one message of every kind and every input event, written from the host
 * code and schemas it was built from, main eaed28b4; not a capture from a phone) and the messages it
 * understands back. A change that fails here breaks every 1.0 app still installed.
 *
 * The guidance (docs/plans/phone-apps/capacitor-app.md#old-app-versions-in-the-wild): host↔sandbox messages only grow. This fixture
 * changes only when Bryan decides 1.0 is old enough to drop, judged by how few people still run it.
 */
const fixture = JSON.parse(
  readFileSync(new URL("./fixtures/app-1.0.json", import.meta.url), "utf8"),
) as {
  hostToSandbox: unknown[];
  sandboxToHostTypes: string[];
  requestMethods: string[];
};

const RULE =
  "1.0 (29) sends this and can never be told to update (docs/plans/phone-apps/capacitor-app.md#old-app-versions-in-the-wild)";

/**
 * Sandbox → host messages and request methods added after 1.0. A 1.0 app drops a message type it doesn't
 * know, and a request with a method it doesn't know is never answered, so a tool must still work without
 * them. Add a new one here only with a line saying why that is so.
 */
const ADDED_AFTER_1_0 = {
  // Only counted by the website; a 1.0 app drops it, and the tool shows its own message as before.
  sandboxToHostTypes: [
    "sound-failed",
    // A measured output offset for the app to keep. A 1.0 app drops it; the tool already uses the
    // measurement and keeps it until it is closed (sdk/src/timing/timing.ts).
    "output-offset",
    // B2 (E-12): only shown by newer apps; a 1.0 app drops it, and the synth stand-in plays as before.
    "samples-failed",
  ] as string[],
  // Chord charts (Task 11): a host that answers it says so in init (`mediaAnalyze`), so the SDK never
  // asks a 1.0 app, and Loop a Passage falls back to media.transcribe there.
  // The passage picker's file (lab.reading.pickPassage): only asked of a host whose init says `pickPassage`.
  // lab.files.pick (My files, 20 December 2026): only asked of a host whose init says `myFiles`; elsewhere
  // the SDK opens the browser's own chooser in the tool, as before.
  // "Open in" in My files (30 December 2026): only the answer to a message a 1.0 app never sends.
  // Song Studio going on after its page is left (31 December 2026): only asked of a host whose init says `mediaCarryOn`.
  requestMethods: [
    "media.analyze",
    "excerpt.open",
    "file.pick",
    "media.carry-on",
    "file.opened",
  ] as string[],
};

describe("the 1.0 phone app and today's sandbox", () => {
  it("covers every message the app can send, and every input event", () => {
    const types = new Set(
      fixture.hostToSandbox.map(
        (message) => (message as { type: string }).type,
      ),
    );
    const known = HostToSandboxSchema.options.map(
      (option) => option.shape.type.value,
    );
    // A message type added after 1.0 isn't sent by 1.0, so only check 1.0's are all here.
    for (const type of types) expect(known).toContain(type);
    expect(types.size).toBeGreaterThanOrEqual(8);
    const events = fixture.hostToSandbox
      .filter((message) => (message as { type: string }).type === "input")
      .map((message) => (message as { event: { kind: string } }).event.kind);
    expect(new Set(events).size).toBe(17);
  });

  it.each(
    fixture.hostToSandbox.map((message, index) => [
      `${index}: ${(message as { type: string }).type}${(message as { event?: { kind: string } }).event ? ` ${(message as { event: { kind: string } }).event.kind}` : ""}`,
      message,
    ]),
  )("the sandbox still accepts %s", (_name, message) => {
    const parsed = HostToSandboxSchema.safeParse(message);
    expect(
      parsed.success,
      `${RULE}: ${parsed.success ? "" : JSON.stringify(parsed.error.issues)}`,
    ).toBe(true);
  });

  it("the sandbox still speaks every message a 1.0 app waits for", () => {
    const types = SandboxToHostSchema.options.map(
      (option) => option.shape.type.value as string,
    );
    for (const type of fixture.sandboxToHostTypes)
      expect(types, `${type}: ${RULE}`).toContain(type);
    for (const method of fixture.requestMethods)
      expect(
        REQUEST_METHODS as readonly string[],
        `${method}: ${RULE}`,
      ).toContain(method);
  });

  it("lists what was added after 1.0, which a 1.0 app ignores", () => {
    const types = SandboxToHostSchema.options.map(
      (option) => option.shape.type.value as string,
    );
    expect(
      types.filter((type) => !fixture.sandboxToHostTypes.includes(type)),
      "a new sandbox → host message: add it to ADDED_AFTER_1_0 with why a 1.0 app can do without it",
    ).toEqual(ADDED_AFTER_1_0.sandboxToHostTypes);
    expect(
      REQUEST_METHODS.filter(
        (method) => !fixture.requestMethods.includes(method),
      ),
      "a new request method: add it to ADDED_AFTER_1_0 with why a tool still works when a 1.0 app doesn't answer",
    ).toEqual(ADDED_AFTER_1_0.requestMethods);
  });
});
