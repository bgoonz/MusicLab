import { LANGUAGES, type Language } from "@practice-lab/protocol";

/**
 * The pure part of the app's translations (docs/plans/product/i18n.md), shared by the app (i18n/index.ts), the
 * pre-render and the catalog checks. No browser APIs here.
 *
 * The English text in the code is the key: `t("Library")` looks "Library" up in the language's catalog
 * and falls back to the English when it isn't there.
 */

/** Values for a message's `{name}` placeholders. */
export type Values = Readonly<Record<string, string | number>>;

/** A counted message's forms, by the language's plural categories (Intl.PluralRules). */
export type PluralForms = Readonly<
  { other: string } & Partial<Record<Intl.LDMLPluralRule, string>>
>;

/**
 * One language's translations, keyed by the English text as written in the code. A counted message
 * (`tn`) is keyed by its English plural form and holds every form the language needs; a language
 * with one form (Japanese) may give a plain string.
 */
export type Catalog = Readonly<Record<string, string | PluralForms>>;

/** `{name}` in a message: a letter or underscore, then letters, digits and underscores. */
const PLACEHOLDER = /\{([A-Za-z_]\w*)\}/g;

/** Puts values into a message's `{name}` placeholders; a placeholder without a value stays as written. */
export function format(text: string, values?: Values): string {
  if (!values) return text;
  return text.replace(PLACEHOLDER, (whole, name: string) =>
    Object.prototype.hasOwnProperty.call(values, name)
      ? String(values[name])
      : whole,
  );
}

/** The placeholder names in a message, sorted (for the catalog checks). */
export function placeholders(text: string): string[] {
  return [...new Set([...text.matchAll(PLACEHOLDER)].map((m) => m[1]!))].sort();
}

/**
 * Separates a context from the English, gettext style: `t("player\u0004Play")` is its own catalog
 * entry, apart from a plain `t("Play")` that means something else; English shows only "Play".
 */
export const CONTEXT = "\u0004";

/** The English as shown: without a `context\u0004` prefix. */
export function shownEnglish(english: string): string {
  return english.slice(english.indexOf(CONTEXT) + 1);
}

/** The language a message is shown in: the catalog's text, else the English. */
export function translate(
  catalog: Catalog,
  english: string,
  values?: Values,
): string {
  const hit = Object.prototype.hasOwnProperty.call(catalog, english)
    ? catalog[english]
    : undefined;
  return format(typeof hit === "string" ? hit : shownEnglish(english), values);
}

const rules = new Map<Language, Intl.PluralRules>();

/** The plural category a count takes in a language ("one", "few", "other"…). */
export function pluralCategory(
  language: Language,
  count: number,
): Intl.LDMLPluralRule {
  let rule = rules.get(language);
  if (!rule) {
    rule = new Intl.PluralRules(language);
    rules.set(language, rule);
  }
  return rule.select(count);
}

/**
 * A counted message: `{count}` and any other values go in. English picks `one` for 1 and `other` for
 * everything else; a translation picks the form its language's rules ask for.
 */
export function translatePlural(
  language: Language,
  catalog: Catalog,
  count: number,
  one: string,
  other: string,
  values?: Values,
): string {
  const all = { count, ...values };
  const hit = Object.prototype.hasOwnProperty.call(catalog, other)
    ? catalog[other]
    : undefined;
  if (typeof hit === "string") return format(hit, all);
  if (hit)
    return format(hit[pluralCategory(language, count)] ?? hit.other, all);
  return format(shownEnglish(count === 1 ? one : other), all);
}

/**
 * The first of the browser's languages (navigator.languages, most wanted first) that the app is
 * written in, by its main part ("es-MX" → "es", "pt-PT" → "pt"); English when none is.
 */
export function matchLanguage(tags: readonly string[]): Language {
  for (const tag of tags) {
    const main = tag.trim().toLowerCase().split(/[-_]/)[0];
    const found = LANGUAGES.find((language) => language === main);
    if (found) return found;
  }
  return "en";
}

/** Each language's name in itself, for the Settings menu. */
export const LANGUAGE_NAMES: Readonly<Record<Language, string>> = {
  en: "English",
  es: "Español",
  pt: "Português (Brasil)",
  fr: "Français",
  de: "Deutsch",
  ja: "日本語",
};

/** The `lang` attribute for each language: the catalogs are Brazilian Portuguese. */
export const LANGUAGE_TAGS: Readonly<Record<Language, string>> = {
  en: "en",
  es: "es",
  pt: "pt-BR",
  fr: "fr",
  de: "de",
  ja: "ja",
};
