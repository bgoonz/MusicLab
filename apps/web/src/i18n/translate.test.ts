import { describe, expect, it } from "vitest";
import { checkCatalog } from "./check";
import { extractMessages } from "./extract";
import {
  format,
  matchLanguage,
  translate,
  translatePlural,
  type Catalog,
} from "./translate";

describe("translate", () => {
  const es: Catalog = {
    Library: "Biblioteca",
    "Saved {name}": "Se guardó {name}",
    "{count} tools": {
      one: "{count} herramienta",
      other: "{count} herramientas",
    },
  };

  it("keeps a context apart and shows English without it", () => {
    const fr: Catalog = { Play: "S'exercer", "player\u0004Play": "Lecture" };
    expect(translate(fr, "Play")).toBe("S'exercer");
    expect(translate(fr, "player\u0004Play")).toBe("Lecture");
    expect(translate({}, "player\u0004Play")).toBe("Play");
    expect(
      translatePlural(
        "en",
        {},
        2,
        "band\u0004{count} bar",
        "band\u0004{count} bars",
      ),
    ).toBe("2 bars");
  });

  it("looks the English up and falls back to it", () => {
    expect(translate(es, "Library")).toBe("Biblioteca");
    expect(translate(es, "Settings")).toBe("Settings");
    expect(translate(es, "Saved {name}", { name: "Scales" })).toBe(
      "Se guardó Scales",
    );
    expect(translate({}, "Saved {name}", { name: "Scales" })).toBe(
      "Saved Scales",
    );
  });

  it("leaves braces that aren't placeholders, and placeholders without a value, as written", () => {
    expect(format("lab.play({ note })", { note: "C4" })).toBe(
      "lab.play({ note })",
    );
    expect(format("{a} and {b}", { a: 1 })).toBe("1 and {b}");
    expect(format("{a}", undefined)).toBe("{a}");
    // Only own values: "constructor" isn't a value.
    expect(format("{constructor}", {})).toBe("{constructor}");
  });

  it("counts in each language's own plural rules", () => {
    const n = (
      lang: "en" | "es" | "fr" | "ja",
      catalog: Catalog,
      count: number,
    ) => translatePlural(lang, catalog, count, "{count} tool", "{count} tools");
    expect(n("en", {}, 1)).toBe("1 tool");
    expect(n("en", {}, 0)).toBe("0 tools");
    expect(n("es", es, 1)).toBe("1 herramienta");
    expect(n("es", es, 5)).toBe("5 herramientas");
    // French counts 0 as singular.
    const fr: Catalog = {
      "{count} tools": { one: "{count} outil", other: "{count} outils" },
    };
    expect(n("fr", fr, 0)).toBe("0 outil");
    // Japanese has one form; a plain string serves every count.
    expect(n("ja", { "{count} tools": "{count} 個のツール" }, 3)).toBe(
      "3 個のツール",
    );
    // Not translated yet: the English forms.
    expect(n("es", {}, 1)).toBe("1 tool");
  });

  it("picks the first of the browser's languages the app has", () => {
    expect(matchLanguage(["es-MX", "en-US"])).toBe("es");
    expect(matchLanguage(["zh-CN", "pt-PT", "en"])).toBe("pt");
    expect(matchLanguage(["en-GB", "de-DE"])).toBe("en");
    expect(matchLanguage(["ko-KR"])).toBe("en");
    expect(matchLanguage([])).toBe("en");
    expect(matchLanguage(["JA_jp"])).toBe("ja");
  });
});

describe("finding the text to translate", () => {
  const code = `
    import { t, tn, msg as mark } from "../i18n";
    const NAV = [{ label: mark("Library") }];
    export function A({ open, count }) {
      const other = (t) => t.title;
      return (
        <p title={t("Don't stop")} aria-label={t(open ? "Close menu" : "Open menu")}>
          {t(\`Plain\`)} {t(NAV[0].label)} {tn(count, "{count} take", "{count} takes")}
        </p>
      );
    }`;

  it("reads t, tn and msg calls, renamed imports and both sides of ?:", () => {
    const { found, problems } = extractMessages(code, "x.tsx");
    expect(problems).toEqual([]);
    expect(found.map((f) => f.key)).toEqual([
      "Library",
      "Don't stop",
      "Close menu",
      "Open menu",
      "Plain",
      "{count} takes",
    ]);
    expect(found.find((f) => f.key === "{count} takes")?.one).toBe(
      "{count} take",
    );
  });

  it("ignores files that don't import them, and refuses text it can't read", () => {
    expect(
      extractMessages(`const t = (x) => x; t("Nope");`, "y.ts").found,
    ).toEqual([]);
    const { problems } = extractMessages(
      `import { t, msg } from "./i18n"; t(\`Hi \${name}\`); msg(label);`,
      "z.ts",
    );
    expect(problems).toHaveLength(2);
  });
});

describe("checking a catalog", () => {
  const messages = new Map([
    [
      "Read the [guides](/guides).",
      { key: "Read the [guides](/guides).", places: [] },
    ],
    ["Saved {name}", { key: "Saved {name}", places: [] }],
    [
      "{count} takes",
      { key: "{count} takes", one: "{count} take", places: [] },
    ],
    ["Use `lab.sound`", { key: "Use `lab.sound`", places: [] }],
  ]);

  it("passes a faithful translation", () => {
    const catalog: Catalog = {
      "Read the [guides](/guides).": "Lee las [guías](/guides).",
      "Saved {name}": "Se guardó {name}",
      "{count} takes": { one: "{count} toma", other: "{count} tomas" },
      "Use `lab.sound`": "Usa `lab.sound`",
    };
    expect(checkCatalog("es", catalog, messages)).toEqual({
      missing: [],
      stale: [],
      problems: [],
    });
  });

  it("catches lost placeholders, changed links and code, missing forms, and leftovers", () => {
    const catalog: Catalog = {
      "Read the [guides](/guides).": "Lee las [guías](/guias).",
      "Saved {name}": "Guardado",
      "{count} takes": { other: "{count} tomas" },
      "Use `lab.sound`": "Usa `lab.sonido`",
      Old: "Viejo",
    };
    const result = checkCatalog("es", catalog, messages);
    expect(result.missing).toEqual([]);
    expect(result.stale).toEqual(["Old"]);
    expect(result.problems).toHaveLength(4);
  });
});
