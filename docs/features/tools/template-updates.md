# Template updates for saved copies

Someone who changed a template (Customize, Change with AI, or an edit by hand) has their own copy in
Your tools. When the template improves, their copy doesn't change by itself. Built 9 December 2026
(Bryan noticed it with Polyrhythm Trainer).

## What the musician sees

On the page of a saved copy (`/t/<id>`) whose template has a higher version than the copy was made
from, a bar says "<Template> has improved since you saved this copy" with **Update to the latest
version** and **Not now**.

- **Not now** hides it for that copy until the template's next version (localStorage
  `practice-lab:template-update-dismissed`, `{ toolId: templateVersion }`, per browser).
- **Update** asks first, since the copy may hold the musician's own changes:
  - **Update and keep my old copy** (the main button): the copy as it was is saved as a new tool,
    "<title> (old copy)", with the same saved settings; then the copy becomes the latest template.
  - **Update without keeping it**: just the update.
  - Either way the updated copy keeps its id and title, so its settings and saved progress
    (`lab.save`) and `lab.memory` items stay with it. The page reloads it and the bar goes.
- Copies of Community tools, imports and your own builds get no bar.

## How it works

- `ToolRecord.basedOnVersion`: the template's manifest `version` when the copy was made, set in
  `useToolVersions.save` for a new tool whose `basedOn` is a template id. An update writes the new
  number; other saves keep it. Export, import and moving a guest's tools carry it.
- **Copies saved before 9 December have no `basedOnVersion`.** No data was migrated: they count as
  behind when the template's version is above 1, so each is offered the update once (Not now settles
  it); a template still at version 1 has never changed and offers nothing.
- The logic is `apps/web/src/library/templates/template-update.ts` (`isBehind`, `updateOffer`,
  `updateToLatest`), the bar `apps/web/src/tool/templates/TemplateUpdateBar.tsx`.
- **Template authors raise the manifest `version`** when a change is worth offering
  ([templates/README.md](../../../templates/README.md#improving-a-template)). A change without a bump
  reaches only new copies.
- Firestore's tool rules have no field allowlist, so the new field needed no rules change.

## Tests

`apps/web/src/library/templates/template-update.test.ts` (the version comparison and the offer),
`apps/web/src/services/tools/tools.test.ts` (the field survives saves and is replaced by an update),
`tests/e2e/library/template-update.spec.ts` (the bar, Not now, and an update that keeps the old copy).

## Not done

- Not shown in the Workshop (`/t/<id>/edit`) or on the library cards, only on the tool page.
- Community copies could get the same offer when their author republishes (`versionCount` is there
  to compare); not built.
