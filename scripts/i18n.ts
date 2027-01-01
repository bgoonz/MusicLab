/**
 * The app's translation catalogs (docs/plans/product/i18n.md, apps/web/src/i18n):
 *
 *   npx tsx scripts/i18n.ts status            how many texts each language lacks or no longer uses
 *   npx tsx scripts/i18n.ts todo [file.json]  the texts any language lacks, with where each is used
 *   npx tsx scripts/i18n.ts apply file.json   writes translations into the catalogs and tidies them
 *
 * `todo` writes (or prints) { "<English>": { "at": "file:line", "one": "<singular>"?, "es": "", … } }.
 * Fill in the languages and pass the file to `apply`: a counted message takes an object of forms,
 * e.g. { "one": "{count} toma", "other": "{count} tomas" } (German one/other, Japanese a string).
 * `apply` rewrites every catalog in the code's order, grouped by the file that first uses each text,
 * and drops texts the code no longer uses (--keep-stale keeps them).
 */
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { LANGUAGES, type Language } from "@practice-lab/protocol";
import { checkCatalog } from "../apps/web/src/i18n/check.ts";
import { collectMessages, type Message } from "../apps/web/src/i18n/extract.ts";
import type { Catalog, PluralForms } from "../apps/web/src/i18n/translate.ts";

type Translated = Exclude<Language, "en">;
const TRANSLATED = LANGUAGES.filter((l): l is Translated => l !== "en");
const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const SRC = join(ROOT, "apps/web/src");
const catalogFile = (language: Translated) =>
  join(SRC, "i18n/locales", `${language}.ts`);

async function loadCatalog(
  language: Translated,
): Promise<Record<string, string | PluralForms>> {
  const url = `${pathToFileURL(catalogFile(language)).href}?at=${Date.now()}`;
  return { ...((await import(url)) as { default: Catalog }).default };
}

/** A JSON string, with invisible spaces (French typography's no-break spaces) written as escapes. */
const quote = (text: string) =>
  JSON.stringify(text).replace(
    /[\u00a0\u202f\u2009\u200b]/g,
    (ch) => `\\u${ch.charCodeAt(0).toString(16).padStart(4, "0")}`,
  );
const valueSource = (value: string | PluralForms) =>
  typeof value === "string"
    ? quote(value)
    : `{ ${Object.entries(value)
        .map(([form, text]) => `${form}: ${quote(text as string)}`)
        .join(", ")} }`;

/** A catalog's source: the header kept as it was, then each text under the file that first uses it. */
function catalogSource(
  previous: string,
  catalog: Record<string, string | PluralForms>,
  messages: ReadonlyMap<string, Message>,
  keepStale: boolean,
): string {
  const header = previous.slice(0, previous.indexOf("const catalog: Catalog"));
  const lines: string[] = [];
  let lastFile = "";
  for (const message of messages.values()) {
    if (!Object.hasOwn(catalog, message.key)) continue;
    const file = message.places[0]!.replace(/:\d+$/, "");
    if (file !== lastFile) {
      lines.push(`${lines.length ? "\n" : ""}  // ${file}`);
      lastFile = file;
    }
    lines.push(
      `  ${quote(message.key)}: ${valueSource(catalog[message.key]!)},`,
    );
  }
  if (keepStale) {
    const stale = Object.keys(catalog).filter((key) => !messages.has(key));
    if (stale.length) {
      lines.push("\n  // No longer used by the code");
      for (const key of stale)
        lines.push(`  ${quote(key)}: ${valueSource(catalog[key]!)},`);
    }
  }
  const body = lines.length ? `{\n${lines.join("\n")}\n}` : "{}";
  return `${header}const catalog: Catalog = ${body};\n\nexport default catalog;\n`;
}

const [command = "status", file, ...flags] = process.argv.slice(2);
const { messages, problems } = collectMessages(SRC);
if (problems.length) {
  console.error(
    `The code has text that can't be translated:\n${problems.join("\n")}`,
  );
  if (command !== "status") process.exit(1);
}

if (command === "status") {
  console.log(`${messages.size} texts in the code.`);
  for (const language of TRANSLATED) {
    const result = checkCatalog(
      language,
      await loadCatalog(language),
      messages,
    );
    console.log(
      `${language}: ${result.missing.length} missing, ${result.stale.length} unused, ${result.problems.length} problems`,
    );
    for (const problem of result.problems.slice(0, 10))
      console.log(`  ${problem}`);
  }
} else if (command === "todo") {
  const catalogs = Object.fromEntries(
    await Promise.all(
      TRANSLATED.map(async (l) => [l, await loadCatalog(l)] as const),
    ),
  ) as Record<Translated, Record<string, string | PluralForms>>;
  const todo: Record<string, Record<string, unknown>> = {};
  for (const message of messages.values()) {
    if (TRANSLATED.every((l) => Object.hasOwn(catalogs[l], message.key)))
      continue;
    todo[message.key] = {
      at: message.places[0],
      ...(message.one !== undefined ? { one: message.one } : {}),
      ...Object.fromEntries(
        TRANSLATED.map((l) => [l, catalogs[l][message.key] ?? ""]),
      ),
    };
  }
  const text = `${JSON.stringify(todo, null, 2)}\n`;
  if (file) {
    writeFileSync(file, text);
    console.log(
      `${Object.keys(todo).length} texts to translate, written to ${file}.`,
    );
  } else process.stdout.write(text);
} else if (command === "apply") {
  if (!file)
    throw new Error("Usage: npx tsx scripts/i18n.ts apply <file.json>");
  const incoming = JSON.parse(readFileSync(file, "utf8")) as Record<
    string,
    Partial<Record<Translated, string | PluralForms>>
  >;
  const unknown = Object.keys(incoming).filter((key) => !messages.has(key));
  if (unknown.length)
    console.warn(
      `Not in the code (skipped):\n${unknown.map((k) => `  ${k}`).join("\n")}`,
    );
  for (const language of TRANSLATED) {
    const catalog = await loadCatalog(language);
    for (const [key, values] of Object.entries(incoming)) {
      const value = values[language];
      if (!messages.has(key) || value === undefined || value === "") continue;
      catalog[key] = value;
    }
    const path = catalogFile(language);
    writeFileSync(
      path,
      catalogSource(
        readFileSync(path, "utf8"),
        catalog,
        messages,
        flags.includes("--keep-stale"),
      ),
    );
    const result = checkCatalog(language, catalog, messages);
    console.log(
      `${language}: ${result.missing.length} missing, ${result.stale.length} unused, ${result.problems.length} problems`,
    );
    for (const problem of result.problems) console.log(`  ${problem}`);
  }
} else {
  console.error(`Unknown command "${command}". Use status, todo or apply.`);
  process.exit(1);
}
