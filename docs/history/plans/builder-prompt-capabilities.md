# Builder prompt: does the AI know every capability, and how they combine?

**Finished.** The capability descriptions and the drift test are on `main`. The later [prompt pilot](../../proposals/reduce-ai-token-spend.md#pilot-results-10-december) settled the prompt itself.

**Scope of the measurements.** This audit measured the full-template prompt. The capability descriptions and drift test are merged. The default now uses curated examples plus request-specific picks. See [the current prompt](../../code-architecture/08-ai-generation.md#the-prompt).

Bryan, 10 December: "look at the system prompt the ai gets to build tools that it's fully aware of all
capabilities and how they could be used together". Branch `claude/builder-prompt-capabilities-3bb9d8`.
No live AI builds were run.

## How the prompt is put together

- `packages/generator/src/prompt.ts` `buildSystemPrompt(sources)` makes one system prompt, the same for
  create, refine and repair (those differ only in the user message, `buildUserMessage`). It is sent first,
  with an OpenRouter cache breakpoint (`ttl: "1h"`).
- In order: a short intro; `packages/sdk/REFERENCE.md` verbatim in `<sdk_reference>`; `templates/README.md`
  verbatim in `<template_guide>`; "How to build a good tool" (about 15 bullets); the output format with
  `PERMISSIONS` and `CATEGORIES` from `@practice-lab/protocol`; then **every template's whole HTML** in
  `<examples>`, sorted by file name.
- The Worker bundles these at build time (`apps/worker/src/sources.ts`, `?raw` imports and a template glob
  filtered by `isTemplateAvailable`); the browser's own-key path and `apps/server` load the same files.
- **There is no trimming and no token budget** anywhere in the build path. (The admin chat has
  `ADMIN_CONTEXT_BUDGET_CHARS`; the builder doesn't.) So "the budget" is just the size of these files.

## Size

Measured with `buildSystemPrompt` on the files in this branch:

| Part | Before | After | Change |
|---|---:|---:|---:|
| REFERENCE.md | 136,493 | 141,116 | +4,623 |
| templates/README.md | 50,688 | 50,730 | +42 |
| Prompt guidance (`prompt.ts` text) | 7,524 | 7,735 | +211 |
| 51 templates | 1,339,407 | 1,339,407 | 0 |
| **System prompt** | **1,536,849** | **1,541,725** | **+4,876 (+0.32%)** |

Characters, not tokens. At roughly 3.5 characters a token for this mix of prose and code, the change is
about **1,400 tokens** on a prompt of about **440,000**. It is part of the cached prefix, so each build
pays it at the cache-read rate, and once per hour at the cache-write rate. Justification: it is the only
place the model learns how pieces fit together, and it is a third of a percent.

**The real lever is the templates: 87% of the prompt.** Every build sends all 51 template files
(the largest are 40–60 KB each: looper, theory calculator, tab riff trainer, staff writer). Worth a separate
look, not done here: check the actual `promptTokens` stored with recent builds' usage (the Workshop shows a
version's cost), whether every Auto candidate model's context window takes a ~440k-token prompt, and whether
a smaller set of examples (say 10–12 templates chosen to cover each capability once) builds as well.

## Coverage audit

The new test (below) builds the real `lab` object in Node and lists every member. Result against
REFERENCE.md as it was on `main`:

| Area | Status before | Now |
|---|---|---|
| Clock, count-ins, ranges, tempo maps, swing | present | present |
| Sound: notes, chords, sequences, drones, sampled instruments | present, **untrue detail**: said every sample is MuseScore's (the piano is Salamander) | fixed |
| Drum kit velocity layers | **missing**: velocity read as loudness only | added (sound section, table, play-along pattern) |
| Patterns, parts, band, music engine, charts | present | present |
| Theory: tonal, numerals, naming systems, tone rows, `chordsIn`, `chordTimeline` | present (numerals, rows in subsections) | present |
| Voicings | present | present |
| Notation: clefs, grand staff, `<lab-staff>`, `<lab-staff-input>`, `<lab-tab>` | present in sections, **unclear** in the capability table ("staff notation") | named in the table |
| Mic: pitch, onsets, level, calibration | present | present |
| Mic chord mode (`start({ chords: true })`, `onChordPitches`) | present in section, **not in the table** | in the table |
| Transcription: `transcribe` on takes, looper and media; `takes.listen` | present in sections, **not in the table** | own table row, used in two patterns |
| MIDI, tuning, analysis, scoring (`match`, `drift`) | present | present |
| Excerpt, video, media (markers, trainer, focus, mirror), takes, looper | present | present |
| Save/load, memory + `<lab-shelf>`, export, `toMidi`, `render.wav`, `pdf` | present | present |
| Settings, result, review, spaced, tally + `<lab-accuracy>` | present | present |
| View, announce, openLink | present in sections; announce and openLink **not in the table** | in the table |
| All 18 `<lab-*>` elements | present; note highway, lanes and slider **not in the controls row** | in the row |
| How capabilities combine | **missing**: a few scattered prompt bullets only | new "Combining capabilities" section |

Left out on purpose (the test's `UNDOCUMENTED` list, each with a reason): `lab.version`,
`lab.sound.unlock`, `lab.sound.effects` / `effectsReady` (the bus behind the documented `part.effects`),
`lab.voicings.STANDARD_TUNING`, `lab.music.arrangeBar`, and a part's `bus` / `stateAt`.

### Claims that were no longer true (fixed)

1. **Prompt:** "A tuner shows tenths of a cent; don't round them away". Tuners show whole cents since
   `f7656867` (5 December); REFERENCE and the chromatic tuner template already said so. Now: whole cents,
   let `<lab-tuner>` ease its needle.
2. **REFERENCE `<lab-sheet>` example** called `lab.log(...)`, which doesn't exist: a tool copying it throws,
   and runtime repair has to spend a request fixing it. Now writes to a status line.
3. **templates/README.md** wrote `lab.tally.pick` six times; `lab.tally` is a function, so a model copying
   it gets a TypeError. Now `lab.tally(saved).pick`.
4. **Sampled instruments** were all "from MuseScore's SoundFont"; the piano is now Salamander and the kit
   has velocity layers.

## What changed

- `packages/sdk/REFERENCE.md`: the capability table names the missing pieces (transcription, chord mode,
  clefs and grand staff, staff/tab input, note highway, lanes, slider, announce, openLink, drum layers); a new
  **Combining capabilities** section right after it with eight patterns: sing or play it back, sight-reading
  in time, play-along, quiz that remembers, call and response, learn from a recording, take it home or keep
  it, ready for routines. Each names the exact calls; the sections below it still hold the details.
- `packages/generator/src/prompt.ts`: the intro points at "Combining capabilities" ("most good tools join
  two or three"); the tuner line fixed.
- `templates/README.md`: `lab.tally(saved).pick`.
- **Drift check** `packages/sdk/src/reference-coverage.test.ts` (Node, Tone mocked, no audio, ~0.3 s):
  - every top-level `lab.*`, every member of each namespace (tonal's own exports excepted, as "All of tonal"
    is documented), and the methods of objects tools make (tally, memory shelf, band, part, PDF) are named
    in REFERENCE.md: in full (`lab.mic.onPitch`) or as a word in their own section;
  - every element the SDK registers appears as `<lab-…>` in REFERENCE.md;
  - every `lab.x` / `lab.x.y` written in REFERENCE.md, templates/README.md, `prompt.ts` and every template
    exists (this caught `lab.log` and `lab.tally.pick`);
  - the Combining section follows the capability table; the `UNDOCUMENTED` list holds only things that still
    exist and are still undocumented.
  Checked by breaking REFERENCE on purpose: a renamed `onChordPitches`, a renamed `<lab-note-highway>` and
  `lab.log` each fail it.
- `packages/generator/src/generator.test.ts`: the prompt points at both REFERENCE sections and no longer says
  "tenths of a cent".

## For the sessions changing the SDK now

**theory-hints** (a hints module) and **sight-reading** (listening helpers) will trip the new test when they
merge unless their APIs are in REFERENCE.md: in their section, and (if a new capability) a row in "What the
SDK gives you". The sight-reading helpers probably belong in the "Sight-reading in time" and "Sing or play
it back" patterns too. That is the test doing its job, not a flake.

## Proposed, not run: an A/B on real builds

Would tell whether the Combining section changes what gets built. Six requests that need two or more
capabilities (sing-back with a staff, a play-along with a count-in, a Roman numeral quiz that remembers,
call and response on guitar, chords from my MP3 into lanes, a sight-reading drill on MIDI), each built once
with `main`'s prompt and once with this branch's, on one model (say Opus 5.5 low), through
`npm run bench` (the real `generateTool` path). That is **12 builds**; the two prompts differ, so each
variant writes its own cache once and the other five builds of it read it. Price it from the stored
`usage.cost` of recent Opus builds: expect roughly 2 cache writes plus 12 cached builds plus output, and
compare first with `--dry` (no spend). Judge by: does each tool use the intended pieces, does it pass
validation first time, how many runtime repairs. Needs Bryan's OK (it spends from the capped keys).
