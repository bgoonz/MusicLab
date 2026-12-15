import type { Language } from "@practice-lab/protocol";
import type { Message } from "./extract";
import { placeholders, type Catalog, type PluralForms } from "./translate";

/**
 * What the catalog check (catalogs.test.ts) and scripts/i18n.ts look for in one language's catalog:
 * text the code has that the catalog lacks, entries the code no longer uses, and translations that
 * would break the page (a lost {placeholder}, a changed link, broken bold or code markup).
 */

/** Link targets, code spans and the number of bold markers: a translation keeps all three as written. */
function markup(text: string) {
  return {
    links: [...text.matchAll(/\]\(([^)\s]+)\)/g)].map((m) => m[1]!).sort(),
    code: [...text.matchAll(/`([^`]+)`/g)].map((m) => m[1]!).sort(),
    bold: (text.match(/\*\*/g) ?? []).length,
  };
}

const same = (a: readonly string[], b: readonly string[]) =>
  a.length === b.length && a.every((item, i) => item === b[i]);

function compare(english: string, translated: string, where: string): string[] {
  const problems: string[] = [];
  if (!translated.trim()) return [`${where}: the translation is empty`];
  const want = markup(english);
  const got = markup(translated);
  if (!same(want.links, got.links))
    problems.push(`${where}: links must stay [text](${want.links.join(", ")})`);
  if (!same(want.code, got.code))
    problems.push(
      `${where}: \`code\` must stay as written (${want.code.join(", ")})`,
    );
  if (want.bold !== got.bold)
    problems.push(`${where}: **bold** markers don't match`);
  return problems;
}

/** The plural forms a language's counted messages need; "many" (exact millions) may fall back to "other". */
export function neededForms(language: Language): Intl.LDMLPluralRule[] {
  return new Intl.PluralRules(language)
    .resolvedOptions()
    .pluralCategories.filter((form) => form !== "many");
}

export function checkCatalog(
  language: Language,
  catalog: Catalog,
  messages: ReadonlyMap<string, Message>,
): { missing: string[]; stale: string[]; problems: string[] } {
  const missing: string[] = [];
  const problems: string[] = [];
  const allowed = new Set(
    new Intl.PluralRules(language).resolvedOptions().pluralCategories,
  );
  for (const message of messages.values()) {
    const where = `${language} "${message.key.slice(0, 60)}"`;
    if (!Object.hasOwn(catalog, message.key)) {
      missing.push(message.key);
      continue;
    }
    const value = catalog[message.key]!;
    if (message.one === undefined) {
      if (typeof value !== "string") {
        problems.push(`${where}: plain text needs a string, not plural forms`);
        continue;
      }
      if (!same(placeholders(message.key), placeholders(value)))
        problems.push(
          `${where}: placeholders must be {${placeholders(message.key).join("}, {")}}`,
        );
      problems.push(...compare(message.key, value, where));
      continue;
    }
    // A counted message.
    const englishNames = new Set([
      ...placeholders(message.one),
      ...placeholders(message.key),
    ]);
    const forms: [string, string][] =
      typeof value === "string"
        ? [["other", value]]
        : Object.entries(value as PluralForms).filter(
            (entry): entry is [string, string] => typeof entry[1] === "string",
          );
    if (typeof value === "string" && neededForms(language).length > 1)
      problems.push(
        `${where}: needs the forms ${neededForms(language).join(", ")}`,
      );
    if (typeof value !== "string")
      for (const form of neededForms(language))
        if (!(form in value))
          problems.push(`${where}: missing the "${form}" form`);
    for (const [form, text] of forms) {
      if (!allowed.has(form as Intl.LDMLPluralRule))
        problems.push(`${where}: ${language} has no "${form}" form`);
      const extra = placeholders(text).filter(
        (name) => !englishNames.has(name),
      );
      if (extra.length)
        problems.push(`${where} (${form}): unknown {${extra.join("}, {")}}`);
      if (
        form === "other" &&
        !same(placeholders(message.key), placeholders(text))
      )
        problems.push(
          `${where} (other): placeholders must be {${placeholders(message.key).join("}, {")}}`,
        );
      problems.push(
        ...compare(
          form === "one" ? message.one : message.key,
          text,
          `${where} (${form})`,
        ),
      );
    }
  }
  const stale = Object.keys(catalog).filter((key) => !messages.has(key));
  return { missing, stale, problems };
}
