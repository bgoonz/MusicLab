import type { Language, LanguageChoice } from "@practice-lab/protocol";
import { useSyncExternalStore } from "react";
import { IS_NATIVE } from "../platform";
import {
  LANGUAGE_TAGS,
  matchLanguage,
  translate,
  translatePlural,
  type Catalog,
  type Values,
} from "./translate";

/**
 * The app's words in the musician's language (docs/plans/product/i18n.md).
 *
 * Text to translate is always written in English inside one of three calls, so the catalog check
 * (catalogs.test.ts) can find it:
 * - `t("Save")`, `t("Saved {name}", { name })`: the text in the current language;
 * - `tn(count, "{count} tool", "{count} tools")`: a counted message;
 * - `msg("Library")`: marks text kept in a constant (a menu, a table of labels); show it with `t(label)`.
 * Each language's catalog (locales/*.ts) maps the English to its translation; anything missing shows
 * in English. Text with links or bold uses the page-text markup of rich-text.ts, shown with <Text>.
 */

export type { Values } from "./translate";
export { LANGUAGE_NAMES, LANGUAGE_TAGS } from "./translate";

/** The choice saved on this device, read before the settings load. */
const CHOICE_KEY = "practice-lab:language";
/** Firebase Hosting reads it to serve the pre-rendered pages in the chosen language (firebase.json i18n). */
const HOSTING_COOKIE = "firebase-language-override";

let language: Language = "en";
let languageRequest = 0;
let catalog: Catalog = {};
const listeners = new Set<() => void>();

/** Each translation is its own chunk, loaded only by those who read it. */
const loaders = import.meta.glob<{ default: Catalog }>("./locales/*.ts");

/** The text in the current language. */
export function t(english: string, values?: Values): string {
  return translate(catalog, english, values);
}

/** A counted message in the current language; `{count}` is filled in. */
export function tn(
  count: number,
  one: string,
  other: string,
  values?: Values,
): string {
  return translatePlural(language, catalog, count, one, other, values);
}

/** Marks English text kept in a constant for translation; show it with `t(text)` where it's drawn. */
export function msg<T extends string>(english: T): T {
  return english;
}

const localized = new WeakMap<object, { language: Language; value: unknown }>();

function translateDeep(value: unknown): unknown {
  if (typeof value === "string") return t(value);
  if (Array.isArray(value)) return value.map(translateDeep);
  if (value && Object.getPrototypeOf(value) === Object.prototype)
    return Object.fromEntries(
      Object.entries(value).map(([key, item]) => [key, translateDeep(item)]),
    );
  return value;
}

/**
 * A feature's words (its `messages.ts`, every text marked with msg) in the current language: each
 * string translated, functions kept (they call t or tn themselves). Read it where the words are drawn.
 */
export function localize<T extends object>(messages: T): T {
  const known = localized.get(messages);
  if (known?.language === language) return known.value as T;
  const value = translateDeep(messages) as T;
  localized.set(messages, { language, value });
  return value;
}

export function currentLanguage(): Language {
  return language;
}

/** The first of the browser's (or phone's) languages that the app has; English when none. */
export function browserLanguage(): Language {
  const nav = typeof navigator === "undefined" ? undefined : navigator;
  return matchLanguage(
    nav?.languages?.length ? nav.languages : [nav?.language ?? "en"],
  );
}

/** The language a choice means: "auto" follows the browser. */
export function resolveChoice(choice: LanguageChoice): Language {
  return choice === "auto" ? browserLanguage() : choice;
}

function savedChoice(): Language | null {
  try {
    const saved = localStorage.getItem(CHOICE_KEY);
    return saved && Object.hasOwn(LANGUAGE_TAGS, saved)
      ? (saved as Language)
      : null;
  } catch {
    return null;
  }
}

/** The language to start in, before the settings load: this device's saved choice, else the browser's. */
export function startingLanguage(): Language {
  return savedChoice() ?? browserLanguage();
}

/**
 * Remembers the choice on this device, so the next visit starts in it, and tells the website's hosting
 * which pre-rendered pages to send ("auto" leaves that to the browser's languages).
 */
export function rememberChoice(choice: LanguageChoice): void {
  try {
    if (choice === "auto") localStorage.removeItem(CHOICE_KEY);
    else localStorage.setItem(CHOICE_KEY, choice);
  } catch {
    /* private browsing: the choice still follows the account */
  }
  if (IS_NATIVE || typeof document === "undefined") return;
  const secure = location.protocol === "https:" ? "; Secure" : "";
  try {
    document.cookie =
      choice === "auto"
        ? `${HOSTING_COOKIE}=; Path=/; Max-Age=0; SameSite=Lax${secure}`
        : `${HOSTING_COOKIE}=${choice}; Path=/; Max-Age=31536000; SameSite=Lax${secure}`;
  } catch {
    // Browsers can disallow cookies while still allowing a language choice.
  }
}

/**
 * Switches the app to a language once its catalog is here (English needs none). A catalog that can't
 * load leaves the app in English rather than stuck; after a deploy, chunk recovery reloads the page.
 */
export async function setLanguage(next: Language): Promise<void> {
  const request = ++languageRequest;
  let nextCatalog: Catalog = {};
  if (next !== "en") {
    try {
      nextCatalog = (await loaders[`./locales/${next}.ts`]?.())?.default ?? {};
    } catch {
      next = "en";
    }
  }
  // A later choice may have won while this chunk was in flight.
  if (request !== languageRequest) return;
  language = next;
  catalog = nextCatalog;
  if (typeof document !== "undefined")
    document.documentElement.lang = LANGUAGE_TAGS[next];
  listeners.forEach((listener) => listener());
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

/** The current language, redrawing when it changes. */
export function useLanguage(): Language {
  return useSyncExternalStore(subscribe, currentLanguage, currentLanguage);
}

/** Whether the app has this browser's language ("pt-PT", "ko"). */
export const matchesApp = (tag: string) =>
  Object.hasOwn(LANGUAGE_TAGS, tag.toLowerCase().split(/[-_]/)[0]!);

/**
 * The locale for dates, numbers and lists: the browser's own tag when it is in the app's language
 * ("en-GB", "es-MX"), else the language's ("pt-BR"), so a date reads like the words around it.
 */
export function intlLocale(): string {
  const nav = typeof navigator === "undefined" ? undefined : navigator;
  const own = (nav?.languages ?? []).find(
    (tag) => tag.toLowerCase().split(/[-_]/)[0] === language,
  );
  return own ?? LANGUAGE_TAGS[language];
}

/**
 * Dollars from cents, as the page has always written them in English ("$4.99") and in the language's
 * own way otherwise ("4,99 US$").
 */
export function money(cents: number): string {
  if (language === "en") return `$${(cents / 100).toFixed(2)}`;
  return new Intl.NumberFormat(intlLocale(), {
    style: "currency",
    currency: "USD",
  }).format(cents / 100);
}
