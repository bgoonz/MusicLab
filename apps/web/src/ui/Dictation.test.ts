import { beforeEach, expect, it, vi } from "vitest";
import { find, mount } from "../testing/mini-react";

vi.mock("react", async (original) => ({
  ...(await original<typeof import("react")>()),
  ...(await import("../testing/mini-react")).hooks,
}));

import { MicButton } from "./Dictation";

/** The browser's recognizer, as far as the test drives it. */
class FakeRecognizer {
  onresult: ((event: unknown) => void) | null = null;
  onend: (() => void) | null = null;
  start() {
    heard = this;
  }
  stop() {
    this.onend?.();
  }
  abort() {
    this.onend?.();
  }
  say(...phrases: string[]) {
    this.onresult?.({ results: phrases.map((transcript) => [{ transcript }]) });
  }
}
let heard: FakeRecognizer;

/** A box with the mic beside it. */
let box: string;
const page = () => {
  const mic = mount(() =>
    MicButton({ value: box, onChange: (text) => (box = text) }),
  );
  const button = () => find(mic.result, (e) => e.type === "button")!.props;
  return {
    press: () => {
      (button().onClick as () => void)();
      mic.render();
    },
    render: mic.render,
    listening: () => button()["aria-pressed"],
  };
};

beforeEach(() => {
  box = "";
  vi.stubGlobal("navigator", { language: "en-US" });
  vi.stubGlobal("window", { webkitSpeechRecognition: FakeRecognizer });
});

it("adds the words as they are heard, corrections included", () => {
  box = "A drone.";
  const mic = page();
  mic.press();
  heard.say("in sea");
  mic.render();
  heard.say("in C");
  // Heard again before the page drew the last words.
  heard.say("in C", "and G");
  mic.render();
  expect(box).toBe("A drone. in C and G");
  expect(mic.listening()).toBe(true);
});

it("keeps what is typed while it listens", () => {
  const mic = page();
  mic.press();
  heard.say("a drone");
  mic.render();
  box = "a drone in D";
  mic.render();
  heard.say("a drone", "please");
  expect(box).toBe("a drone in D");
  mic.render();
  expect(mic.listening()).toBe(false);
});

it("doesn't put a sent question back in the box", () => {
  const mic = page();
  mic.press();
  heard.say("what is a tritone");
  mic.render();
  box = "";
  mic.render();
  heard.say("what is a tritone", "then");
  expect(box).toBe("");
});

it("listens again after it was stopped by typing", () => {
  const mic = page();
  mic.press();
  box = "typed";
  mic.render();
  mic.press();
  heard.say("and spoken");
  mic.render();
  expect(box).toBe("typed and spoken");
  expect(mic.listening()).toBe(true);
});
