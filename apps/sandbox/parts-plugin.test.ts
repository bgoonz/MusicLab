import { runInNewContext } from "node:vm";
import { expect, it } from "vitest";
import {
  PART_NAMES,
  partsAskedFor,
  sandboxAddress,
} from "../../packages/sdk/src/source";
import { runtimeScript } from "./parts-plugin";

const FILES = Object.fromEntries(
  PART_NAMES.map((name) => [name, [`/${name}.js`, "/shared.js"]]),
);

/** The files run.html (or warm.html) asks for at this address, and what it runs. */
function asked(hash: string, run = true) {
  const added: { src?: string; href?: string }[] = [];
  runInNewContext(
    runtimeScript(
      { split: ["/run.js", "/beside.js"], whole: "/run-whole.js" },
      FILES,
      run,
    ),
    {
      location: { hash },
      document: {
        createElement: () => ({}),
        addEventListener: (_loaded: string, then: () => void) => then(),
        head: { appendChild: (element: object) => added.push(element) },
      },
    },
  );
  return {
    runs: added.flatMap((one) => one.src ?? []),
    asks: added.flatMap((one) => one.href ?? []),
  };
}

it("loads the split runtime and the named parts' files, each once, for a template", () => {
  const { hash } = new URL(
    sandboxAddress("https://s.test/run", "lab.pdf; lab.charts"),
  );
  const names = partsAskedFor(hash);
  expect(names.length).toBeLessThan(PART_NAMES.length);
  const { runs, asks } = asked(hash);
  expect(runs).toEqual(["/run.js"]);
  expect(asks.sort()).toEqual(
    [
      "/run.js",
      "/beside.js",
      "/shared.js",
      ...names.map((name) => `/${name}.js`),
    ].sort(),
  );
});

it("loads the one file with the whole SDK whenever the SDK would want every part", () => {
  for (const hash of ["", "#x", "#parts", "#parts=pdf,nope", "#parts=pdf x"]) {
    expect(partsAskedFor(hash)).toEqual([...PART_NAMES]);
    expect(asked(hash)).toEqual({
      runs: ["/run-whole.js"],
      asks: ["/run-whole.js"],
    });
  }
});

it("downloads the same in warm.html and runs nothing", () => {
  expect(asked("", false)).toEqual({ runs: [], asks: ["/run-whole.js"] });
  const { runs, asks } = asked("#parts=pdf", false);
  expect(runs).toEqual([]);
  expect(asks).toEqual(["/run.js", "/beside.js", "/pdf.js", "/shared.js"]);
});
