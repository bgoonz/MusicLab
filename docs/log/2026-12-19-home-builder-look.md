# Home builder: shorter copy and the mockup's look (19 December 2026)

Branch `claude/desktop-homepage-copy-c1cd02`. Bryan's desktop pass on the website's home, then his mockup.

- **Copy.** The section is "Build"; the box's label is "Build your own music tool" (where "Need something
  specific? Describe it, and AI builds the tool." was). The "Add a picture" row and its paste hint became a
  camera button in the box's bottom-right corner (`PictureCamera` in `workshop/PromptPictures.tsx`); paste and
  drop still work. The workshop's AI bar keeps the old row. The guest "Sign in to get free AI tool builds, or
  add your own key" line is gone from home (Build already asks to sign in); signed-in people keep the
  free-builds count.
- **Look** (Bryan's generated mockup): a taller box (168px), a 34px "Build" heading, the build card raised
  with a soft shadow and a sunken box, a marigold Build tool button, a marigold glow behind the top of home,
  and the first-visit card dark with a marigold corner glow and icon tile. Home only; the sidebar is unchanged.
- **Rule change** (Bryan's OK): `docs/design-system.md` now lets marigold fill a page's one bright button,
  with `--highlight-ink` text (about 11:1). It still never colours text.
- Claims released with Bryan's OK: `LibraryPage.tsx` (Codex startup, its change merged in `82665112`) and the
  five locale files (Cursor polyrhythm, merged).
- Bryan asked whether the design system constrains more than it helps. Answer given: tokens, components and
  contrast rules help; purely visual "never" rules would be better as defaults. Not changed yet.
