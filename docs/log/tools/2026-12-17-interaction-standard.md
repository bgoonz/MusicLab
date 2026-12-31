# Interaction standard, U0 (17 December 2026)

Bryan / Mac, desktop app (Claude Opus 5.5, U0 interaction standard). Branch `claude/hopeful-bohr-8febe1`.

- **Asked:** U0 of [the intuitive app plan](../../archive/plans/tools-and-templates/intuitive-app.md): write the behaviour standard down and test
  what can be read from a template's file.
- **Changed:** [docs/interaction-standard.md](../../interaction-standard.md) now owns the standard (the plan points to
  it; the friction review's eight rules are marked replaced). Linked from the [design system](../../design-system.md)
  and the [docs index](../../README.md). [templates/README.md](../../../templates/README.md), which the AI builder's prompt
  includes, has its short form, and the prompt (`packages/generator/src/prompt.ts`) now says the settings section
  is named "Settings", not "the Advanced details".
- **Test:** `templates/interaction-standard.test.ts` counts four things per template: a settings section named
  "Advanced", "Options" or the like; banned words ("Wrong", "Customize with AI", "my library"...); more than one
  transport (`<lab-play-button>` plus hand-written Start/Play/Stop/Record/Listen buttons); Start turning into Next.
  21 templates are exceptions, each number exact so the list only shrinks: every one for "Advanced" (30 in all),
  eight for transports, fretboard and keyboard shapes for "Wrong", Ear Trainer for Start → Next. Adding an
  Advanced section to Standard Metronome fails it.
- **Words:** the table gains two rows, Settings and Correct / Not quite; Customize is Bryan's D3.
- **SDK reference:** a "How a tool behaves" section before "UI components" in `packages/sdk/REFERENCE.md`, part of
  the lean prompt's core (`CORE_SECTIONS`), once Song Studio 2 released the file.
- **Live:** merged as `e0974ded`, Worker `a6b3cd47`; the reference section in a second Worker deploy the same day.
- **Left:** U3 empties the exception list; U7 tests what needs a browser.
