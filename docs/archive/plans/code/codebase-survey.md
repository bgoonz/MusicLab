# Codebase survey: reuse, cleanup and performance (5 December 2026)

A pass over the whole monorepo from `main` at `c5fbbf0`. Safe changes were made on branch
`claude/keen-wilbur-ba956d`; bigger work is planned in:

- [Faster loading](../../../plans/code/performance-next.md)
- [Shared code still to fold together](../../../plans/code/code-reuse-2026-12-15.md)
- [Splitting the large modules](large-modules.md)

A shorter reusability audit (`reusability-audit.md`, 4 December) was not yet committed when this pass
ran. Its items 2 (the WAV writer half), 6, 7 and 8 are done here; the rest are carried into
[reuse-next.md](../../../plans/code/code-reuse-2026-12-15.md).

## How it was checked

- Exports and files nothing imports: a word search across `apps`, `packages`, `scripts`, `tests` and
  `templates`, then each hit read by hand.
- `tsc --noUnusedLocals --noUnusedParameters`.
- Repeated blocks: eight identical non-comment lines in two places.
- Bundle contents: a production Vite build with source maps, and `scripts/measure-home-js.mjs` with a
  stand-in Firebase config.

## Changed

| What                                                                                                                                                                                                 | Where                                           |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------- |
| Removed code nothing called: build-history list and removal helpers, post likes (replaced by ratings; `firestore.rules` is unchanged), `clearLatency`, `buildsLeft`, two unused names, two CSS rules | `services/`, `app/free-ai.tsx`, two CSS modules |
| One browser download (four copies). The data export and tool export now keep the object URL for a minute, not one second                                                                             | `apps/web/src/services/download.ts`             |
| One local calendar day                                                                                                                                                                               | `today()` and the live room use `toDateKey`     |
| One WAV writer: the looper uses the SDK's, exported as `@practice-lab/sdk/wav`. Output compared byte for byte                                                                                        | `sandbox/looper.ts`                             |
| One marker id, beside `MarkerIdSchema`                                                                                                                                                               | `packages/protocol/src/media.ts`                |
| One count-in for takes and the looper                                                                                                                                                                | `packages/sdk/src/count-in.ts`                  |
| One list of community tool cards for profile shelves and posts                                                                                                                                       | `profiles/CommunityToolCards.tsx`               |
| The templates list no longer pulls every practice page's copy into the first download: 332.2 → 327.0 KiB Brotli homepage JavaScript                                                                  | `library/practice-routes.ts`                    |

`packages/sdk` changed, so the next sandbox deploy carries the new count-in, marker and WAV code. Behaviour
is meant to be the same.

## Found and left alone

| Finding                                                                                                          | Why it stays                                                                                                                                               |
| ---------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| About 150 exports are used only inside their own file                                                            | Harmless, and dropping `export` is churn across files other sessions edit                                                                                  |
| `PAGE_HELP_PRIVACY_DRAFT` (`legal/messages.ts`) is unused                                                        | Waiting for the owner to approve the page-help sentence                                                                                                    |
| Unused CSS rules `.ai-advanced`, `.ai-advanced-body`, `.ai-quality`, `.key-button` (`workshop/AiBar.module.css`) | `AiBar.tsx` had uncommitted work in the main checkout. Delete once it lands                                                                                |
| `SECRET_PATTERNS` is written twice (`app/public-feedback.ts`, `apps/worker/src/feedback.ts`)                     | The Worker copy is a security gate and the Worker was being edited. See [reuse-next.md](reuse-next.md#5-one-list-of-secret-patterns) |
| Script activation is similar in `apps/sandbox/src/run.ts` and `packages/sdk/src/standalone.ts`                   | The sandbox boundary: two small copies are easier to review than a shared one                                                                              |
| Guest and account wiring repeats in `app/services.tsx`                                                           | Two explicit lists make a missing store easy to see                                                                                                        |
| Templates repeat score blocks and tap handlers                                                                   | A template is one self-contained file and also an example for the AI. See [reuse-next.md](../../../plans/code/code-reuse-2026-12-15.md#leave-these-as-they-are)        |
| `lab.takes.record` clicks the count-in before it rejects a bad take name                                         | Existing behaviour, kept as it was. A one-line fix: validate first                                                                                         |

## Housekeeping worth doing

- Turn on `noUnusedLocals` and `noUnusedParameters` in `tsconfig.json`. The tree passes both now; do it when
  no other branch has work half written. Minutes. Verify with `npm run typecheck`.
- `vitest` reports that `isolate: false` would save about a second. Not worth it unless tests start sharing
  nothing by design.
- The Vite config warns that `library/seo.ts` imports `./practice-routes` and `./site-meta` without file
  extensions, which a future Vite default will refuse. Add `.ts` to those imports. Minutes. Verify with
  `npm run build` and `scripts/build-prod.mjs`.
