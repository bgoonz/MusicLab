# 17 December 2026: U6 Plain AI settings

Live in app `69506c5f` (branch `claude/jovial-cannon-78539c`, merged into main; golden path 21/21). Full Playwright suite: 1030 passed; failures were `templates.spec.ts:356` (known), flaky `u1-quick-fixes` Customize, and three U6 side effects fixed in the branch: `help.spec.ts:99` (key now in the closed section) and `iphone.spec.ts:86` (the model "?" is gone). `looper-overdub.spec.ts:469` passed alone.

- One `ModelPicker` (`workshop/ModelPicker.tsx`) replaces `ModelSelect` + `ModelGuide` in Settings, the Workshop's Options and the planner. It shows the current choice (Auto unless chosen) and a "Choose a model" button that opens Auto plus the recommended list.
- Own key: the full OpenRouter list with a search box, prices, and "type an id". Credits and free: Auto plus the short list only (the Worker's `PAID_MODELS` runs only those; a "Show all models" link for credits was built first and removed after review). Prices only with the person's own key.
- Settings: tool model in the AI section; one closed "Your own AI key" section holds the key, planner model and effort.
- `ModelGuide.tsx` helpers moved to `workshop/model-choices.ts`; guide tags go through `msg()` and are translated in all five languages. The long "bestFor/watchOut" texts and the tested-cost numbers are no longer shown.
- Tests: `ModelPicker.test.ts` (free, credits, key views), `plain-ai-settings.spec.ts`, and the model steps of `generate.spec.ts` / `ai-auto-model.spec.ts` now use the picker.

## Layout shift (built, pre-rendered site, `npm run test:layout-shift`, limit 0.1)

| Page | CLS |
| --- | --- |
| `/settings` (picker closed) | 0.0044 |
| `/new` (closed) | 0.0078 |
| `/settings#ai`, tool picker, "Your own AI key" section and planner picker opened | 0.0293 |
| `/new`, Options opened | 0.0078 |

The two open cases are new in `layout-shift.spec.ts`.
