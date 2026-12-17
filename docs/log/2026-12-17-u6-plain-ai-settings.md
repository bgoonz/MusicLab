# 17 December 2026: U6 Plain AI settings

Branch `claude/jovial-cannon-78539c`, not merged or deployed (Opus review first).

- One `ModelPicker` (`workshop/ModelPicker.tsx`) replaces `ModelSelect` + `ModelGuide` in Settings, the Workshop's Options and the planner. It shows the current choice (Auto unless chosen) and a "Choose a model" button that opens Auto plus the recommended list.
- Own key: the full OpenRouter list with a search box, prices, and "type an id". Credits: the short list, the full list behind "Show all models"; models outside the recommended list are greyed with "Needs your own key", because the Worker's `PAID_MODELS` silently swaps any other model for the first. Free: short list. Prices only with the person's own key.
- Settings: tool model in the AI section; one closed "Your own AI key" section holds the key, planner model and effort.
- `ModelGuide.tsx` helpers moved to `workshop/model-choices.ts`; guide tags go through `msg()` and are translated in all five languages. The long "bestFor/watchOut" texts and the tested-cost numbers are no longer shown.
- Tests: `ModelPicker.test.ts` (free, credits, key views), `plain-ai-settings.spec.ts`, and the model steps of `generate.spec.ts` / `ai-auto-model.spec.ts` now use the picker.
