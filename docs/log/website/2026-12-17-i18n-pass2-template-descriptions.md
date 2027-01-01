# Template descriptions and badges in five languages (i18n second pass, group 1)

Bryan saw English left on the Templates page and inside tools after TestFlight 1.0.2 (40) added the Language
row. The second pass of the [i18n plan](../../plans/product/i18n.md#second-pass-what-is-still-english-inventory-17-december)
started on `claude/i18n-pass2` with an inventory of what is still English on Library, Templates, Community and
the tool page, in eight groups. Tool titles, the brand and what people type stay English on purpose.

Group 1 is done on the branch: the 26 template descriptions (Templates cards, the tool page header, the Library
suggestion, and search, which now also matches the translated text), the category badges (TIME → ZEIT, TEMP,
TIEM, テンポ…) and the category line on tool cards, translated by hand in es, pt, fr, de and ja.
`i18n/shared.ts` reads the descriptions from `templates/*.html`, so the template files stay untouched, and
editing a description makes the catalog check ask for its translation again.

Checked: `npm run checks` on the merge `0d3e2246` (all four passed) and the 15 specs `e2e:changed` picks
(209 passed; `community.spec.ts:308` failed, and it fails about 1 run in 3 on main before the merge too, so it is
an older flaky test). It went live with U3 stage B's release (app, sandbox and Worker at `9af795d5`, rollback row
`df7b0c23`, golden path 21/21). A headless look at the live `/templates` in fr-FR and de-DE shows the
translated badges and descriptions once the app has started; the pre-rendered HTML is still English until
pages are pre-rendered per language (plan step 3). The phone app gets it with the next TestFlight build Bryan
asks for. Next is group 2, the tool-page chrome in `apps/web/src/sandbox/`
([resume file](../../archive/resume/i18n-pass2.md)).
