# Named setups

A setup is a named copy of one tool's saved settings and state ("Étude 3 · 7/8 at 100"), listed on the
Library and opened with one press. Rank 3 of Bryan's practice improvements plan (19 December), task 3.1
of the [professional tool plan](../../plans/product/professional-tool.md). Built 19 December 2026.

## How it works

- **Save:** ⋯ › **Save setup** on any tool page: a template's practice page (`/practice/:slug`) or
  `/templates/:file`, or one of yours at `/t/:id`. Community tools have none yet. One press saves at once
  (interaction rule 9) as "<tool> 1", "<tool> 2"…, with Undo.
- **Open:** the Library's **Your setups** section lists every setup, newest first, with the tool's name
  and when it was saved. The section is there only once a setup exists, so the home layout is unchanged
  for everyone else. A card opens `…?setup=<id>` on the tool's own page (a template's practice page where
  it has one, `setupToolPath`).
- **In a setup:** a notice above the tool says "Setup" with the name in a field (Enter or leaving it
  keeps a new name) and **Open the tool without it**. ⋯ › Save setup there makes a new setup from this one.
- **Remove:** the × on a Library card, at once, with Undo (state and record come back).

## Where it is kept

| What | Where |
|---|---|
| The record (`id`, `name`, `tool`, `toolTitle`, `settings`, dates) | `users/{uid}/setups/{setup-<32 hex>}`, or IndexedDB `practice-lab-setups` for a guest |
| The tool's state in the setup | the progress store under `setup:<id>` (what `lab.save` writes), not under the tool's own key |
| Recordings, files, `lab.memory` | unchanged: on this device, where the tool keeps them. A setup copies none of them. Takes made inside a setup are owned by `setup:<id>` |

Saving copies whatever the tool has saved at that moment into the new key. The tool then runs with
`storageKey = setup:<id>` (`ToolFrame`), so its saves and Reset touch only that setup. Two setups and the
tool by itself never share state; `tests/e2e/tool-page/settings/setups.spec.ts` checks this with a counter tool.

A setup saved while a shared settings link was open keeps those settings in `settings`, and the tool starts
from them until it first saves inside the setup; then `settings` is cleared (`setupProgress`).

Account: the guest's setups move into the account on "Move to your account" (state moves with the rest of
the progress); export, import and Delete all tools / Delete account include them. A setup of a saved tool
that is gone or in Recently deleted isn't listed.

## Privacy and sharing

Setups start private. The Firestore rule is owner-only, `hasOnly` fields, capped sizes, and a setup can't
change its tool or creation date. Checked on 19 December before any sharing:

- The bar's **Share** link drops `?setup=`, so a link never names a setup. Anyone opening a setup address
  that isn't theirs gets the tool by itself and "That setup isn't in your Library any more".
- No analytics sends page addresses: the GA events send fixed paths only (`practice-milestone.ts`,
  `gap-click-measurement.ts`), so a setup id never leaves the device that way.
- A setup's name is the musician's own text. A future shared setup would disclose: the name, the tool
  (template file or the owner's tool id), and the saved state JSON, which for some tools holds scores, best
  tempos, review items or typed text. It must never include recordings, `lab.memory` files or device files.
  Sharing would need its own world-readable copy (like `sharedRoutines`) written on an explicit press, with
  the state filtered to the tool's declared settings, not the raw `lab.save` JSON. Not built.

## Not done (follow-ups)

- A teacher sending a named setup (needs the share design above and Bryan's OK).
- Setups in routines and Continue; renaming from the Library card.
- `lab.openTool` (a template's partner template) is off inside a setup, as for any tool with its own key.
