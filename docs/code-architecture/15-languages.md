# 15. Languages

The website's own sentences are written in English and shown in the musician's language. Tool HTML, the SDK's controls inside a tool, and anything the musician typed are not part of this system. A metronome a person built still says whatever the model wrote.

The plan and the batch status live in [docs/plans/product/i18n.md](../plans/product/i18n.md). This chapter is the mechanism.

## The languages

`LANGUAGES` in `packages/protocol/src/user-settings.ts`:

| Code | Language | Catalog | `lang` |
|---|---|---|---|
| `en` | English | None. The source text is the key | `en` |
| `es` | Spanish | `apps/web/src/i18n/locales/es.ts` | `es` |
| `pt` | Portuguese (Brazil) | `locales/pt.ts` | `pt-BR` |
| `fr` | French | `locales/fr.ts` | `fr` |
| `de` | German | `locales/de.ts` | `de` |
| `ja` | Japanese | `locales/ja.ts` | `ja` |

The setting is `auto` or one of those codes (`LANGUAGE_CHOICES`). `auto` follows the browser's or the phone's language list, and uses English when none of them match.

## How a string gets translated

English in the source is the lookup key. There is no `en.ts`.

```ts
t("Save");                              // the word in the current language
t("Saved {name}", { name });            // {name} is filled in after lookup
tn(count, "{count} tool", "{count} tools");
msg("Library");                         // marks a constant; show it later with t()
localize(messages);                     // every string in a messages object
```

`t`, `tn`, `msg` and `localize` live in `apps/web/src/i18n/index.ts`. The pure functions (no browser APIs) live in `i18n/translate.ts`, so tests and `scripts/i18n.ts` can run them in Node.

A missing catalog entry shows the English. A catalog that fails to load leaves the page in English rather than blank. Each catalog is its own chunk, loaded only when that language is selected.

`localize` walks a `messages.ts` object, translates the strings, and leaves functions alone (those functions call `t` or `tn` themselves). Markup inside a string — `**bold**`, `` `code` ``, `[label](/path)` — is drawn by `<Text>` / `<RichText>`. A translation has to keep the same links, the same code spans and the same bold markers. `i18n/check.ts` rejects one that does not.

## Where the choice is stored

| Place | What it decides |
|---|---|
| `localStorage["practice-lab:language"]` | This device, before the account's settings have loaded |
| `UserSettings` | The account's choice, once settings load |
| `document.documentElement.lang` | Set to the language's tag when the catalog is applied |
| Cookie `firebase-language-override` | Written for Hosting. `firebase.json` has no `i18n` block, so Hosting still serves the English pre-rendered HTML |

The pre-rendered pages are English (`og:locale` is `en_US`). After React boots, `setLanguage` swaps the strings it can see. A musician who has JavaScript off, or a crawler that does not run it, reads English.

Dates and money use `intlLocale()`: the browser's own tag when it is already in this language (`en-GB`, `es-MX`), otherwise the language's tag (`pt-BR`). English money stays the `$4.99` form the pages have always used. Other languages use `Intl` with USD.

The phone follows the same code. The webview's language list is the phone's. The iOS project declares the supported languages so the store listing and the system can offer them. The in-app switch is still Settings.

## What is wrapped, and what is not

A sentence is translated when someone put it inside `t()`, `tn()` or `msg()`. Raw JSX stays English, and the catalog test does not see it. `scripts/i18n.ts status` prints how many wrapped strings each catalog still lacks.

Left in English on purpose:

- The admin dashboard.
- Terms and Privacy body text. A note that the legal text is English may be translated.
- The brand name Practice Lab.
- Note names, chord symbols, and anything else that is music notation rather than a sentence.
- Tool files, template HTML, and the SDK's own labels inside the sandbox. Those are a separate pass. They are not in `locales/*.ts`.
- Email that the Worker sends (the welcome email, the admin alert).

## Changing a sentence

1. Write or edit the English inside `t()` / `tn()` / `msg()`, or in the page's `messages.ts` if the page already has one.
2. Add or update the line in each `locales/*.ts` file. `npx tsx scripts/i18n.ts todo` lists what is missing and where it is used. `apply` writes a JSON file of translations back into the catalogs.
3. `apps/web/src/i18n/catalogs.test.ts` fails when a wrapped string has no entry, when a catalog has a leftover entry, or when a translation drops a placeholder or a link.

Do not build the key by concatenating translated pieces. The English sentence is the key, and word order differs by language. Put the whole sentence in one call, with `{placeholders}` for the values.

## Adding a language

Add the code to `LANGUAGES` and `LANGUAGE_TAGS`, add `locales/<code>.ts`, and teach `scripts/i18n.ts` about the file (it derives the path from the language list). Then fill the catalog. A half-filled catalog is allowed: missing keys show English. Shipping a language in the phone's declared list is a native-project change as well as a catalog change.
