import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";

/**
 * Space in tools that handle it themselves (template polish, 15 December 2026): held down it acts once,
 * and on a focused control, a <summary> included, it is left to that control, as the SDK's own Space
 * shortcut does (packages/sdk/src/ui/keys.ts). Each template's keydown listener is cut out of the file and
 * run with stand-ins for what it reads.
 */
function listener(
  file: string,
  head: string,
  scope: Record<string, unknown>,
): (event: unknown) => void {
  const source = readFileSync(new URL(`./${file}`, import.meta.url), "utf8");
  const at = source.indexOf(head);
  if (at < 0) throw new Error(`${head} not found in ${file}`);
  const start = at + head.length;
  // The listener runs from its "(event) =>" to the bracket that closes addEventListener's call.
  let depth = 1;
  let end = start - 1;
  while (depth > 0 && end + 1 < source.length) {
    const char = source[++end];
    if (char === "(") depth++;
    else if (char === ")") depth--;
  }
  if (depth) throw new Error(`Unclosed key listener in ${file}`);
  const names = Object.keys(scope);
  return new Function(...names, `return ${source.slice(start, end)};`)(
    ...names.map((name) => scope[name]),
  ) as (event: unknown) => void;
}

/** An element whose closest() finds `tag` in a selector list, as a focused <tag> would. */
const focused = (tag: string | null) => ({
  closest: (selector: string) =>
    tag &&
    selector
      .split(",")
      .map((part) => part.trim())
      .some((part) => part === tag || part.startsWith(`${tag}[`))
      ? {}
      : null,
});

function press(
  handler: (event: unknown) => void,
  { key = " ", repeat = false, on = null as string | null } = {},
) {
  let prevented = false;
  handler({
    key,
    code: key === " " ? "Space" : `Key${key.toUpperCase()}`,
    repeat,
    metaKey: false,
    ctrlKey: false,
    altKey: false,
    target: focused(on),
    preventDefault: () => (prevented = true),
  });
  return prevented;
}

const DOCUMENT_KEYDOWN = 'document.addEventListener("keydown", ';

describe("Score Player: Space plays and stops", () => {
  const setup = (playing: boolean) => {
    const sheet = { info: {}, playing, play: vi.fn(), stop: vi.fn() };
    return {
      sheet,
      handler: listener("score-player.html", DOCUMENT_KEYDOWN, { sheet }),
    };
  };

  it("plays on a press, and stops on the next", () => {
    const stopped = setup(false);
    expect(press(stopped.handler)).toBe(true);
    expect(stopped.sheet.play).toHaveBeenCalledOnce();
    const playing = setup(true);
    press(playing.handler);
    expect(playing.sheet.stop).toHaveBeenCalledOnce();
  });

  it("acts once while Space is held down", () => {
    const { sheet, handler } = setup(false);
    expect(press(handler, { repeat: true })).toBe(true);
    expect(sheet.play).not.toHaveBeenCalled();
    expect(sheet.stop).not.toHaveBeenCalled();
  });

  for (const tag of ["summary", "button", "select", "a"])
    it(`leaves Space to a focused ${tag}`, () => {
      const { sheet, handler } = setup(false);
      expect(press(handler, { on: tag })).toBe(false);
      expect(sheet.play).not.toHaveBeenCalled();
    });
});

describe("Random Chord Progression: Space plays, R rolls", () => {
  const setup = () => {
    const scope = { bump: vi.fn(), togglePlay: vi.fn() };
    return {
      ...scope,
      handler: listener("practice-randomizer.html", DOCUMENT_KEYDOWN, scope),
    };
  };

  it("plays on Space and rolls on R", () => {
    const { togglePlay, bump, handler } = setup();
    expect(press(handler)).toBe(true);
    expect(togglePlay).toHaveBeenCalledOnce();
    press(handler, { key: "r" });
    expect(bump).toHaveBeenCalledWith("all");
  });

  it("leaves Space to a focused Advanced summary", () => {
    const { togglePlay, handler } = setup();
    expect(press(handler, { on: "summary" })).toBe(false);
    expect(togglePlay).not.toHaveBeenCalled();
  });
});

describe("Tab Riff Trainer: Space on the tab starts and stops", () => {
  const setup = (running: boolean) => {
    const start = { click: vi.fn() };
    const lab = { clock: { running, stop: vi.fn() } };
    return {
      start,
      lab,
      handler: listener(
        "tab-riff-trainer.html",
        'tab.addEventListener("keydown", ',
        { lab, $: () => start },
      ),
    };
  };

  it("starts on a press, and stops while playing", () => {
    const stopped = setup(false);
    expect(press(stopped.handler)).toBe(true);
    expect(stopped.start.click).toHaveBeenCalledOnce();
    const running = setup(true);
    press(running.handler);
    expect(running.lab.clock.stop).toHaveBeenCalledOnce();
  });

  it("acts once while Space is held down", () => {
    const { start, lab, handler } = setup(false);
    expect(press(handler, { repeat: true })).toBe(true);
    expect(start.click).not.toHaveBeenCalled();
    expect(lab.clock.stop).not.toHaveBeenCalled();
  });
});
