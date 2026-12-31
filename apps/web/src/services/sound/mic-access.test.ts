import { describe, expect, it } from "vitest";
import {
  APP_MIC_SETTING,
  isMicBlocked,
  micBlockedNote,
  micBlockedText,
  micProblem,
  micProblemKind,
} from "./mic-access";

const domError = (name: string, message = "") =>
  Object.assign(new Error(message), { name });

describe("why the microphone didn't open", () => {
  it("names each getUserMedia failure", () => {
    expect(micProblemKind(domError("NotAllowedError"))).toBe("blocked");
    // Safari's name for a refusal in some frames.
    expect(micProblemKind(domError("SecurityError"))).toBe("blocked");
    expect(micProblemKind(domError("NotFoundError"))).toBe("missing");
    expect(micProblemKind(domError("NotReadableError"))).toBe("busy");
    // iOS while a phone call holds the microphone.
    expect(micProblemKind(domError("AbortError"))).toBe("busy");
    expect(micProblemKind(domError("OverconstrainedError"))).toBe(
      "unavailable",
    );
    expect(micProblemKind(domError("NotSupportedError"))).toBe("unsupported");
    expect(
      micProblemKind(
        domError(
          "InvalidStateError",
          "AudioSession category is not compatible with audio capture.",
        ),
      ),
    ).toBe("session");
    expect(micProblemKind(new Error("boom"))).toBe("other");
    expect(micProblemKind(null)).toBe("other");
    expect(micProblemKind("text")).toBe("other");
  });

  it("only a refusal counts as blocked (no point asking again)", () => {
    expect(isMicBlocked(domError("NotAllowedError"))).toBe(true);
    expect(isMicBlocked(domError("NotReadableError"))).toBe(false);
    expect(isMicBlocked(undefined)).toBe(false);
  });
});

describe("in the iPhone and iPad app", () => {
  it("sends a refusal to the phone's Settings, never to an address bar", () => {
    const text = micProblem(domError("NotAllowedError"), true).text;
    expect(text).toContain(APP_MIC_SETTING);
    expect(text).toMatch(/then try again\.$/);
    expect(text).not.toMatch(/address|browser|site settings|reload/i);
    expect(micBlockedText(true)).toBe(text);
  });

  it("says nothing about browsers in any message", () => {
    for (const name of [
      "NotAllowedError",
      "NotFoundError",
      "NotReadableError",
      "AbortError",
      "OverconstrainedError",
      "NotSupportedError",
      "InvalidStateError",
      "TypeError",
    ]) {
      const { text } = micProblem(domError(name), true);
      expect(text, name).not.toMatch(/browser|Safari|Chrome|Firefox|address/);
      expect(text.length, name).toBeGreaterThan(20);
    }
  });

  it("mentions a call when the microphone is busy", () => {
    expect(micProblem(domError("NotReadableError"), true).text).toMatch(/call/);
  });
});

describe("on the website", () => {
  it("points at the browser's site settings", () => {
    expect(micProblem(domError("NotAllowedError"), false).text).toMatch(
      /site settings/,
    );
    expect(micBlockedText(false)).not.toContain(APP_MIC_SETTING);
  });

  it("says what to do when the site has it and the computer keeps it from the browser", () => {
    for (const text of [micBlockedText(false), micBlockedNote(false)])
      expect(text).toMatch(/already allowed there.*device's own settings/);
  });

  it("suggests another browser when there's no microphone API", () => {
    expect(micProblem(domError("NotSupportedError"), false).text).toMatch(
      /Safari, Chrome or Firefox/,
    );
  });

  it("keeps an unknown error's own words, and says what to do", () => {
    const problem = micProblem(new Error("Device exploded"), false);
    expect(problem.kind).toBe("other");
    expect(problem.text).toContain("(Device exploded)");
    expect(problem.text).toMatch(/reload the page/);
  });
});

describe("every message says what happened and what to do", () => {
  const cases: [string, string?][] = [
    ["NotAllowedError"],
    ["SecurityError"],
    ["NotFoundError"],
    ["NotReadableError"],
    ["AbortError"],
    ["OverconstrainedError", "deviceId"],
    ["NotSupportedError"],
    [
      "InvalidStateError",
      "AudioSession category is not compatible with audio capture.",
    ],
    ["TypeError", "Something odd"],
    ["", ""],
  ];
  for (const native of [true, false]) {
    for (const [name, message] of cases) {
      it(`${name || "a bare error"} ${native ? "in the app" : "on the website"}`, () => {
        const { text } = micProblem(domError(name, message), native);
        expect(text).toMatch(/try again|reload|Settings/);
        expect(text).not.toMatch(/^Couldn't open the microphone/);
        if (native) expect(text).not.toMatch(/browser|address|site settings/);
      });
    }
  }

  it("keeps the browser's words for an unexpected failure, in brackets", () => {
    expect(micProblem(new Error("Something odd."), true).text).toContain(
      "(Something odd)",
    );
  });

  it("tells the app's musicians to restart the app when the sound setting was wrong", () => {
    const text = micProblem(
      domError(
        "InvalidStateError",
        "AudioSession category is not compatible with audio capture.",
      ),
      true,
    ).text;
    expect(text).toMatch(/playback only/);
    expect(text).toMatch(/open it again/);
  });
});
