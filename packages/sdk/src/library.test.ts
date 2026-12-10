import { describe, expect, it } from "vitest";
import { createLibrary } from "./library";

const base = new URL("https://sandbox.example/scores/");
const files = [
  {
    id: "a",
    file: "musicxml/a.mxl",
    format: "musicxml",
    title: "A",
    composer: "X",
    instrument: "voice",
    level: "easy",
  },
  {
    id: "b",
    file: "tab/b.txt",
    format: "text-tab",
    title: "B",
    composer: "Y",
    instrument: "guitar",
    level: "hard",
  },
  {
    id: "evil",
    file: "../run.html",
    format: "abc",
    title: "Evil",
    composer: "Z",
    instrument: "melody",
    level: "easy",
  },
];
const fake = (routes: Record<string, () => Response>) =>
  (async (url: string | URL) => {
    const route = routes[String(url)];
    if (!route) throw new TypeError("network");
    return route();
  }) as typeof fetch;

describe("lab.library", () => {
  it("lists files, filtered by format, instrument and level, and skips paths outside the library", async () => {
    const library = createLibrary(
      base,
      fake({ [`${base}manifest.json`]: () => Response.json({ files }) })
    );
    expect((await library.list()).map((e) => e.id)).toEqual(["a", "b"]);
    expect(
      (await library.list({ format: "text-tab" })).map((e) => e.id)
    ).toEqual(["b"]);
    expect(
      (
        await library.list({ instrument: ["voice", "piano"], level: "easy" })
      ).map((e) => e.id)
    ).toEqual(["a"]);
  });

  it("gives [] when the library can't be reached, and tries again later", async () => {
    let up = false;
    const library = createLibrary(base, (async (url: string | URL) => {
      if (!up) throw new TypeError("offline");
      return String(url).endsWith("manifest.json")
        ? Response.json({ files })
        : new Response("x");
    }) as typeof fetch);
    expect(await library.list()).toEqual([]);
    up = true;
    expect(await library.list()).toHaveLength(2);
  });

  it("opens a file by entry or id as a named File, and credits it", async () => {
    const library = createLibrary(
      base,
      fake({
        [`${base}manifest.json`]: () => Response.json({ files }),
        [`${base}tab/b.txt`]: () => new Response("e|-0-|"),
      })
    );
    const file = await library.open("b");
    expect(file.name).toBe("b.txt");
    expect(await file.text()).toBe("e|-0-|");
    await expect(library.open("nope")).rejects.toThrow("isn't in the library");
    expect(library.url((await library.list())[0]!)).toBe(
      `${base}musicxml/a.mxl`
    );
  });
});
