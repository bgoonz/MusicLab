# Template descriptions and badges in five languages (i18n second pass, group 1)

Bryan saw English left on the Templates page and inside tools after TestFlight 1.0.2 (40) added the Language
row. The second pass of the [i18n plan](../plans/i18n.md#second-pass-what-is-still-english-inventory-17-december)
started on `claude/i18n-pass2` with an inventory of what is still English on Library, Templates, Community and
the tool page, in eight groups. Tool titles, the brand and what people type stay English on purpose.

Group 1 is done on the branch: the 26 template descriptions (Templates cards, the tool page header, the Library
suggestion, and search, which now also matches the translated text), the category badges (TIME → ZEIT, TEMP,
TIEM, テンポ…) and the category line on tool cards, translated by hand in es, pt, fr, de and ja.
`i18n/shared.ts` reads the descriptions from `templates/*.html`, so the template files stay untouched, and
editing a description makes the catalog check ask for its translation again.

Checked: `npx vitest run apps/web/src/i18n` and `apps/web/src/library`, `npm run typecheck`, and a headless
Playwright look at `/templates` in fr-FR and de-DE. Not deployed; the phone app gets it with the next TestFlight
build Bryan asks for. Next is group 2, the tool-page chrome in `apps/web/src/sandbox/`
([resume file](../resume/i18n-pass2.md)).
