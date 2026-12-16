---
status: active
updated: 2026-12-16T16:01:13Z
session: Bryan / Mac, T3 (Claude Opus 5.5, website localization)
branch: claude/i18n
worktree: .claude/worktrees/i18n
---

# The website in the visitor's language

## Goal

Every musician-facing page shows in Spanish, Portuguese (Brazil), French, German or Japanese when the browser or Settings › Appearance › Language asks for it, including the pre-rendered public pages (Firebase Hosting i18n), merged and live. Plan, rules and glossary: [docs/plans/i18n.md](../plans/i18n.md).

## Next

Batch 2, the public pages: apply Codex's draft for `library/`, `guides/`, `legal/` and `tool/` from `.cache/i18n-codex-draft/` (`git apply`), add back its `i18n/shared.ts` and the `sharedMessages` call in `i18n/extract.ts` (it indexes the template titles, guides, tips and FAQ), review each file against the plan's rules, then `npx tsx scripts/i18n.ts todo todo.json`, translate, `apply`, test and commit.

## Done

- Foundation committed (`01dc12ef`): `t`/`tn`/`msg`/`localize`, catalogs, the catalog check, `scripts/i18n.ts`, the Language menu.
- Codex's merge of main (`8e9cbd05`, with Community A1 and the bug hunt) kept.
- Codex's uncommitted wrapping of 147 files reviewed: the app files redone where it glued words or translated protocol values (`send({ action: t("play") })`).
- About, Pricing, Start, free AI, AI options, key settings rewritten with whole sentences (`<Text>` markdown, `<Sentence>` for buttons).
- Batch 1 committed: the app shell, Settings, credits and billing, About, Pricing, Start, sign-in, feedback, AI options and keys, fully translated (583 texts).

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
