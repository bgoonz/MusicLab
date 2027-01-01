---
status: done
updated: 2026-12-18T20:00:00Z
session: none (Grok's session ended; its branch is merged and live, tag archive/claude/i18n)
branch: start a new one from main
worktree: none (removed 16 Dec)
---

# The website in the visitor's language

## Goal

Every musician-facing page shows in Spanish, Portuguese (Brazil), French, German or Japanese when the browser or Settings › Appearance › Language asks for it, including the pre-rendered public pages (Firebase Hosting i18n), merged and live. Plan, rules and glossary: [docs/plans/i18n.md](../../plans/product/i18n.md).

## Next

Nothing: the Guides were translated on `claude/i18n-pass3` (18 December, commit `da66235a`); the rest of the
translation work continues in [i18n-pass2.md](i18n-pass2.md).

## Done

- Batch 1 committed (`b5524cba`): the app shell, Settings, credits, About, Pricing and Start, in five languages.
- Library and tool UI wrapped with whole sentences (uncommitted). Counts use `tn`. Saved-copy titles and import labels use `{placeholders}`.
- Practice-page copy, site titles and the about FAQ translated. `npx tsx scripts/i18n.ts status` reports 0 missing in every language.
- Terms and Privacy stay English. A translated note says the English text is binding. The privacy policy names the `firebase-language-override` cookie and is dated 16 December 2026.
- Guides are still unwrapped. In-tool button names inside practice instructions stay English, because the tools are a later pass.

## Tried

- Codex's local Qwen translations (`.cache/translate/out.jsonl`): below the bar (wrong verbs, missing accents). Not used; translations are written by hand.
- Wrapping fragments around links or counts (`{n} {n === 1 ? t("tool") : t("tools")}`): other languages can't reorder them. Use one string with markdown, `tn`, or `<Sentence>`.

## Files

- `apps/web/src/i18n/` (runtime, catalogs, check), `scripts/i18n.ts`, `docs/plans/i18n.md`.
- Codex's draft for the other 93 files: one patch per file in `.cache/i18n-codex-draft/` (git-ignored, this worktree only), plus its `shared.ts`. Apply a file's patch with `git apply`, then review it against the rules in the plan before translating; redo files where it glued words or wrapped protocol values.

## Leave alone

- Admin pages, the 25 templates, the SDK (second pass).
- Sound and score credits on the About page stay English on purpose.

## Needs a person

- none

## Verify

- `npx vitest run apps/web/src/i18n` passes (no missing, unused or broken translations).
- A Spanish browser (Playwright `locale: "es-ES"`) shows the sidebar, Settings and About in Spanish, with `<html lang="es">`.
