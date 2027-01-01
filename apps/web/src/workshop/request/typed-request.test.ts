import { beforeEach, expect, it, vi } from "vitest";
import {
  keepForPayment,
  keepTyped,
  stillWaiting,
  typedBeforePaying,
  typedOn,
} from "./typed-request";

beforeEach(() => {
  const items = new Map<string, string>();
  vi.stubGlobal("sessionStorage", {
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => void items.set(key, value),
  });
});

const typed = { entry: "e1", path: "/new", prompt: "a scale quiz", lesson: "" };

it("builds what the box says now, not the request it was opened with", () => {
  expect(stillWaiting("a metronome", "a scale quiz")).toBe("a scale quiz");
  expect(stillWaiting("a metronome", "  ")).toBeNull();
  // Nothing was waiting: typing alone never starts a build.
  expect(stillWaiting(null, "a scale quiz")).toBeNull();
});

it("gives back what was typed on the same history entry only", () => {
  keepTyped(typed);
  expect(typedOn("e1")?.prompt).toBe("a scale quiz");
  expect(typedOn("e2")).toBeNull();
});

it("gives a request back after paying, on its own page", () => {
  keepTyped(typed);
  expect(typedBeforePaying("/new")).toBeNull();
  keepForPayment("/t/x/edit");
  expect(typedBeforePaying("/new")).toBeNull();
  keepForPayment("/new");
  expect(typedBeforePaying("/t/x/edit")).toBeNull();
  expect(typedBeforePaying("/new")?.prompt).toBe("a scale quiz");
  // The box, drawn with it, notes it again: from then on it is ordinary typing.
  keepTyped({ ...typed, entry: "e2" });
  expect(typedBeforePaying("/new")).toBeNull();
});

it("keeps an empty box out of it, and manages without storage", () => {
  keepTyped({ ...typed, prompt: "" });
  keepForPayment("/new");
  expect(typedBeforePaying("/new")).toBeNull();
  vi.stubGlobal("sessionStorage", undefined);
  keepTyped(typed);
  expect(typedOn("e1")).toBeNull();
});
