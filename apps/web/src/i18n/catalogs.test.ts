import type { Language } from "@practice-lab/protocol";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { checkCatalog } from "./check";
import { collectMessages } from "./extract";
import type { Catalog } from "./translate";
import de from "./locales/de";
import es from "./locales/es";
import fr from "./locales/fr";
import ja from "./locales/ja";
import pt from "./locales/pt";

/**
 * Every text the app shows through t, tn or msg has a translation in each language, and every
 * translation keeps the text's {placeholders}, links and markup (docs/plans/product/i18n.md). When this fails
 * after you changed or added English, `npx tsx scripts/i18n.ts todo` lists what each language needs
 * and `apply` writes your translations into the catalogs.
 */

const SRC = fileURLToPath(new URL("..", import.meta.url));
const CATALOGS: Record<Exclude<Language, "en">, Catalog> = {
  es,
  pt,
  fr,
  de,
  ja,
};
const { messages, problems } = collectMessages(SRC);

const list = (items: string[], max = 25) =>
  items.length > max
    ? `${items.slice(0, max).join("\n")}\n…and ${items.length - max} more`
    : items.join("\n");

describe("translations", () => {
  it("the code writes every text it translates as plain English", () => {
    expect(problems, list(problems)).toEqual([]);
  });

  for (const [language, catalog] of Object.entries(CATALOGS)) {
    describe(language, () => {
      const result = checkCatalog(language as Language, catalog, messages);
      it("has every text the app shows", () => {
        expect(
          result.missing,
          `${result.missing.length} missing; run npx tsx scripts/i18n.ts todo\n${list(result.missing)}`,
        ).toEqual([]);
      });
      it("has nothing the app no longer shows", () => {
        expect(
          result.stale,
          `${result.stale.length} unused; npx tsx scripts/i18n.ts apply removes them\n${list(result.stale)}`,
        ).toEqual([]);
      });
      it("names the Customize with AI button in the guide as the button is named", () => {
        const [key] = [...messages.keys()].filter((text) =>
          text.includes("press **Customize with AI**"),
        );
        expect(catalog[key!]).toContain(`**${catalog["Customize with AI"]}**`);
      });
      it("keeps each text's placeholders, links and markup", () => {
        expect(result.problems, list(result.problems)).toEqual([]);
      });
    });
  }
});
