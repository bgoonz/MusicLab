# Shared code still to fold together

[Completed work](../archive/archive-reuse-next.md)

## 6. One JSON request to the Worker

Move `services/publish-check.ts` onto `workerFetch` while preserving App Check and error behavior. Check `services/protected-requests.test.ts` and the Worker suite.

## 7. Repeated pieces in templates

Recounted 15 December in [code reuse](code-reuse-2026-12-15.md#leave-these-as-they-are). The counts below are from before template reduction. `<lab-score>` is now the notation element, and a space-bar start remains in four tools. Read that section before starting this.

- **Why:** ten templates repeat the score-panel style, six the score, streak and best-streak block, nine a
  space-bar tap handler.
- **Steps:** an SDK element (`<lab-score>`) and a tap helper, documented in `REFERENCE.md`, then templates one
  at a time.
- **Risk:** medium. `REFERENCE.md` and the templates are the AI's prompt, so output changes; a new element
  needs a sandbox deploy before templates that use it go live.
- **Verify:** `templates.test.ts`, `templates.spec.ts`, `npm run bench` (spends money: ask first).
  **Size:** several days.
