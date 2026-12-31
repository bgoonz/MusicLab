# Translating inside the tools

Researched 29 December 2026. Nothing built. This answers the five questions in
[E29](../../human-tasks.md#e-decisions-one-sitting-each-530-minutes-product-and-risk) and finishes groups 7 and 8 of
the [language plan](../../plans/product/i18n.md#second-pass-what-is-still-english-inventory-17-december). Labels: **Checked**
(read in the code or on the source's own page), **Reported** (someone's claim), **Estimate** (working shown).

## Short answer

1. **Look before building.** Google Analytics already records each visitor's language and country. Ten minutes
   there says whether anyone would use this. Nothing in the repo records those numbers.
2. **If there are readers, translate one tool first:** Gap Click Ramp, in all five languages, with the SDK's own
   controls. It is one of three tools whose real use is already measured. Do the other 25 only if it gets used.
3. **Machine translation can do the words.** They are the cheap part: about 72,000 characters of English, so
   between $0 and about $10 for all five languages. The work is getting the words out of the code. Music words need
   a fixed word list and one musician per language to check it.
4. **Send the language and the words from the app to the tool.** Don't translate the finished page while it runs,
   and don't rely on the browser's translator.
5. **Tools the AI builds:** ask for the musician's language now. It is one sentence in the request and does not
   depend on any of the above.
6. **Pictures: that question is gone.** The cards became wordless engravings on 28 December.

### The five E29 questions

| E29 | Recommendation |
| --- | --- |
| 1. Translate the tools' buttons and settings? | **Later, in one small test first.** Check the numbers, then Gap Click Ramp only. |
| 2. AI-built tools in the musician's language? | **Yes, now.** Small, nearly free, and separate from question 1. |
| 3. Button names in instructions stay English for now? | **Yes, keep.** Switch each tool's instructions in the same release as its buttons, never before. |
| 4. Re-shoot the pictures per language? | **No. Close it.** Cards have no words now. Only link previews still show English screenshots. |
| 5. Developer guide stays English? | **Yes.** It teaches code whose names and reference are English. |

## Decisions for Bryan

| ID | Question | Recommendation | Cost and effort |
| --- | --- | --- | --- |
| TR1 | Read language and country in Google Analytics, and let the rule [below](#5-demand) decide? | Yes | 10 minutes, $0 |
| TR2 | If the rule says go: build the Gap Click Ramp test in all five languages? | Yes | M, $0 to $10 |
| TR3 | New AI-built tools use the musician's app language, unless the request asks for another? | Yes | S, about 1 cent or less a build |
| TR4 | Add one "Note names" choice to Settings (letters, German, do re mi), starting on letters for everyone? | Yes, with or without TR2 | S, $0 |
| TR5 | Close the pictures question and keep the developer guide in English? | Yes | None |

## What exists today

- **The site is translated; the tools are not.** Five languages (Spanish, Brazilian Portuguese, French, German,
  Japanese). The English sentence is the lookup key: `apps/web/src/i18n/translate.ts`, with one file per language
  in `apps/web/src/i18n/locales/`. A test fails if a text has no translation or loses a `{placeholder}`.
- **Tools never hear the language.** The app's opening message (`init` in `packages/protocol/src/messages.ts`) has
  no language field, and the frame's page says `lang="en"` (`apps/sandbox/run.html`).
- **Descriptions and "How to practice" are translated by the app**, not the tool (`apps/web/src/i18n/shared.ts`).
- **On phones, "How to use" is still English.** There the SDK draws it from the tool's own manifest
  (`apps/sandbox/src/run.ts`, `packages/sdk/src/ui/panel.ts`). The app already has the translation. It could put it
  in the copy of the manifest it sends, with no sandbox change.
- **Preset labels in routines are English too.** `apps/web/src/practice/SettingsForm.tsx` shows the manifest's
  labels as written.
- **Note names are mostly solved.** `packages/sdk/src/theory/note-names.ts` has 11 systems, including German, fixed do
  with Si or Ti, and Ut. Seven templates declare a "Note names" setting. There is no app-wide choice.
- **Musicians can already ask the AI for a language** in Settings, under their instructions for the AI, but nothing
  sends the app's language automatically (`aboutTheMusician` in `packages/protocol/src/user-settings.ts`).

## 1. What there is to translate

**Checked** by a read-only script on commit `02684f38`. Method: read each manifest as JSON; take text and readable
attributes (`aria-label`, `title`, `placeholder`, `label` and similar) from the HTML; parse the scripts with Babel
and keep strings that look like words for people. It drops comparisons, element lookups, CSS, code names and tunes
in ABC. A template string such as `Best: ${n} s` counts once, as `Best: {} s`.

| Part | Different texts | Characters |
| --- | --- | --- |
| Settings in the 26 manifests: labels, options, help, units (271 settings, 715 options) | 742 | 13,000 |
| Fixed words in the HTML | 1,131 | 18,900 |
| Words written by scripts | 1,515 | 36,700 |
| **All templates, repeats removed** | **2,872** | **62,000** |
| SDK controls and input messages | about 325 | 5,400 |
| Whole SDK, including theory explanations and instrument names | about 550 | 9,900 |
| **Total** | **about 3,400** | **about 72,000** |

- Settings are only about a fifth of it, so E29's "285 settings" (271 today) hides most of the job.
- **577 script texts have a value inside them**, and at least 58 places pick singular or plural by hand
  (`n === 1 ? "bar" : "bars"`). These need rewriting before anyone can translate them.
- Only 72 of the 2,872 texts are already in the site's translations.
- Accuracy: I read the output for four templates. It misses single lower-case words used as parts of sentences
  ("sharp", "early") and lets in a few that aren't shown. **Estimate:** right to about 10%.

Different texts per template, with those that have a value inside in brackets, then characters. Texts shared by
several templates count in each.

| Template | Texts | Characters | Template | Texts | Characters |
| --- | --- | --- | --- | --- | --- |
| Chord Change Minute | 63 (16) | 982 | Rhythm Reading | 84 (19) | 1,236 |
| Chord Play-Along | 196 (26) | 3,135 | Score Player | 88 (18) | 1,935 |
| Chromatic Tuner | 158 (15) | 2,591 | Sight-Reading Listen | 202 (60) | 4,163 |
| Fretboard Shapes | 140 (34) | 2,299 | Sing Back | 81 (22) | 1,503 |
| Gap Click Ramp | 138 (22) | 3,002 | Song Studio | 274 (43) | 7,474 |
| Groove Pads | 69 (12) | 928 | Staff Paper | 75 (9) | 1,017 |
| Interval Ear | 215 (17) | 3,020 | Staff Writer | 155 (26) | 2,494 |
| Key Signature Reader | 95 (23) | 1,698 | Standard Metronome | 110 (15) | 1,264 |
| Keyboard Shapes | 120 (27) | 1,717 | Tab Riff Trainer | 89 (13) | 1,493 |
| Looper | 236 (37) | 8,002 | Theory Calculator | 220 (46) | 3,310 |
| Note Reader | 240 (33) | 4,891 | Trade Fours | 70 (16) | 991 |
| Polyrhythm Trainer | 82 (21) | 1,527 | Video Loop Practice | 183 (52) | 5,127 |
| Practice Randomizer | 53 (7) | 676 | Vocal Warm-Ups | 50 (8) | 1,237 |

## 2. The plumbing

| Option | Good | Bad | Verdict |
| --- | --- | --- | --- |
| (a) Language field plus a dictionary per template | Clear and exact | 26 dictionaries to keep. Copies people made carry an old one or none | Use the field, not the 26 files |
| (b) The SDK looks words up by their English | Same method as the site. Copies work while their English is unchanged | One English word can mean two things | **Use, with a context marker** |
| (c) Translate the page's text as it changes | No template edits | Can't handle sentences with values, races with score updates, can touch the musician's own text and chord names | No |
| (d) The browser's translator | No work for us | Unreliable here, see below | No |

### Recommended design: (a) and (b) together

1. The app adds two optional fields to `init`: `lang` and `words`. `words` holds only the translations whose
   English appears in that tool or the SDK.
2. The SDK gets `lab.t("Bar {n}", { n })` and `lab.tn(count, "{count} bar", "{count} bars")`, the same rules as the
   site's `t` and `tn`. Without `words` they return the English.
3. A template opts in with a manifest flag. The SDK then translates its fixed HTML once, before its scripts run. It
   leaves alone anything marked `translate="no"`, and never watches for later changes.
4. Words live beside the site's language files, in one shared file per language for tools, loaded only when a tool
   opens. `scripts/i18n.ts` and its test learn to read templates.
5. The SDK sets the frame's `lang`, so a screen reader uses the right voice. WCAG 2.2 asks for this at level AA.

The app sends the words because the sandbox may only fetch sounds and scores (`apps/sandbox/headers.mjs`). It also
works offline, because the phone app carries its own files.

### The awkward cases

| Case | What happens |
| --- | --- |
| Old iPhone builds | They don't send `lang`, so tools stay English, as today. Fields may only be added, never changed (`packages/protocol/src/app-1.0.test.ts`). Don't guess from the phone's language: 1.0's own pages are English. |
| Phone offline with an older bundled sandbox | A new template calling `lab.t` would crash there. Ship `lab.t` in the SDK and a phone build before syncing templates that need it, or give each template a one-line fallback. |
| Copies people already saved | They keep their old code and stay English. New copies carry `lab.t` and follow the reader's language. |
| A copy changed by AI | New sentences have no translation and appear as written. Tell the AI to keep `lab.t` calls and write new words in the musician's language. |
| Tool files downloaded and opened alone | No app, so English. Fine for the test. |
| Practice history | `lab.result` stores missed items and measurement names as text. **Keep the stored text in English** and translate only when showing it. Otherwise changing language splits someone's history and breaks "bring back what I missed". |
| Code that reads the screen | Three places in templates use shown text in their logic or saved notes. Check each one when its template is done. |
| Button widths | See below. German and French are the ones to look at on a phone. |
| Screen readers | Labels and announcements need the same words as the screen. `aria-label` and `lab.announce` texts belong in the check. |

**How much longer?** **Checked** on the site's own translations. For English of 12 characters or fewer, the middle
case is 20 to 29% longer in Spanish, Portuguese, French and German, and one in ten doubles. Japanese is about 40%
shorter. The metronome's phone layout cuts long labels with "…", so test at 390 pixels wide.

### Can the browser do it?

- **Chrome's Translator API** works in desktop Chrome from 138 and on some Android phones from 161. It isn't in
  Safari, Firefox or Android WebView. A frame from another site needs `allow="translator"`, and the first use
  downloads a model. **Checked.** So it does nothing for iPhones.
- **Whole-page translation:** Safari was fixed to reach frames in March 2023, and Firefox this year (the 154 beta
  and 155). **Checked.** For Chrome I found only an unsourced article saying it often misses frames. **Reported.**
- **Our own site gets in the way.** Its pages are already in German with `lang="de"`, so a German browser has no
  reason to offer a translation of the English tool inside. **Estimate**, from how the pages are marked.
- It would also translate "B" and chord names with no music sense.

## 3. The words

### Price

All five languages means about 72,000 × 5 = 360,000 characters in.

| Way | Price today | For our words | Word list? |
| --- | --- | --- | --- |
| The coding session writes them, as it did for the site's 2,100 texts | No separate bill | **$0** | Yes, the glossary in the plan |
| Google Translate, standard | First 500,000 characters a month free, then $20 a million | **$0** (list price $7.20) | Yes |
| Google Translate, AI model | $10 a million in and $10 a million out | About $7.60 | Yes, and it can use the context |
| DeepL API | 1,000,000 characters once, free. Then about $26 a month. **Reported** | $0 if the free plan still fits | Yes |
| Claude Sonnet 5.5 through OpenRouter | $2 a million tokens in, $10 out | About $3 to $5. **Estimate:** 300,000 tokens in with notes, 260,000 out | Yes, in the request |

DeepL refused my reads of its own price and support pages, so check its price before choosing it.

**Recommendation: let the coding session or an AI model write them, not Google or DeepL.** Price doesn't decide it.
"Flat" alone gives a phrase translator nothing to go on. An AI model can be shown the template, the button's place
and the word list. Then have a second model translate each language back to English and list anything that changed
meaning.

### Traps to put in the word list

| English | The trap |
| --- | --- |
| B, B♭ | In German B natural is **H** and B♭ is **B**. Showing "B" to a German reader can mean the wrong note. |
| F♯, E♭ | German: Fis, Es. Not "F Kreuz". |
| C D E in text | Spanish, Portuguese and French use Do Re Mi (Dó Ré Mi, Do Ré Mi). |
| Japanese key names | C major is ハ長調, B major ロ長調, B♭ major 変ロ長調. These differ from chord symbols, which stay C, B♭. |
| Quarter and eighth note | British: crotchet, quaver. French **croche is an eighth**, though it looks like "crotchet". French noire, German Viertelnote, Spanish negra are quarters. |
| Bar or measure | One word in each language: compás, compasso, mesure, Takt, 小節. "Bar" must never become a pub or a metal bar. |
| Beat | Spanish pulso, Portuguese tempo, French temps, German Schlag. "Tempo" also means speed, so Portuguese needs care. |
| Count-in | The site already says Einzähler in German. Keep one word per language. |
| Sharp, flat | Two meanings: the signs ♯ ♭, and singing too high or too low. |
| Score | Points in several templates, and also sheet music. The plan's glossary has only the sheet music meaning. |
| Key | A key signature, a piano key or a computer key. |
| Bass | The site's plain "Bass" entry means the **clef**: Spanish "Fa". Reused for a bass guitar it would be wrong. |
| Natural, rest, time, range | All everyday words with a music meaning. |

Give each double meaning a context, as the site does with `player\u0004Play`. British spellings are not a sixth
language: keep American note lengths in English for now.

### Note names

Other music apps treat note names as their own choice, not as part of the language. **Checked:** Soundslice offers
letters, German, fixed do and movable do. MuseScore offers Standard, German, Full German, Solfeggio and French for
chord symbols, with Standard as the default. Nova Tuner has English, German and do re mi, and is sold in ten
languages.

**Recommendation (TR4):** one app setting that fills in the "Note names" setting the seven templates already have.
The app already passes tempo, clef and sound this way (`settingDefaultsFromPreferences`), so tools need no new
message.

- Start everyone on letters. Many guitarists in these countries read chord letters even if they say do re mi.
  Mention the choice beside the Language setting.
- **Chord symbols stay as letters in every language.** German is the hard case: a tuner showing H beside a chord
  called B needs a German speaker's opinion.
- The settings record is full: `firestore.rules` allows 20 fields and all 20 are used. Raise that first and deploy
  it before the app.
- Not every template offers every system. A choice the tool doesn't know falls back to its own default.

## 4. Tools the AI builds

**What changes in the prompt.** Add an optional `language` to the build request
(`packages/protocol/src/ai/generate.ts`). In `packages/generator/src/prompt/prompt.ts`, put one line in the musician's part,
after the shared part that is cached:

> Write every word the musician sees, including the manifest's title, description, instructions, setting labels and
> screen-reader labels, in German. If the request asks for another language, use that. Keep code, setting keys, option
> values, the category and chord symbols in English.

- For a change to an existing tool, say "keep the tool's own language". For a repair, "don't translate anything".
- Keep the shared part identical for everyone. A language in it would make a separate cache per language and cost
  more.
- The Worker uses the generator package, so this ships as app plus Worker. An older app sends nothing and behaves
  as now.
- Until the SDK controls are translated, a German tool will still have an English "Loading sounds…" and "Tap
  tempo". That is another reason to do SDK controls first in the test.

**Checking the language.** Take the visible text that publishing already collects for its safety check. Strip note
names, chord symbols and numbers. Compare common words against the six languages (Japanese is simple: look for
kana). If it is clearly the wrong language, show "This tool came out in English. Change it?" Don't rebuild by
itself, because that spends money. This finds the wrong language, not bad wording. Nobody can check the wording by
hand.

**Cost.** **Estimate:** an average template shows about 2,400 characters of words, about 600 tokens. Other
languages take up to twice as many, so 300 to 600 more tokens. At $10 to $20 a million that is $0.003 to $0.012,
against $0.29 to $0.87 per working tool in our own [test](../../plans/ai-and-money/ai-build-cost-and-speed.md). It may also fail
more often. Test that before calling it free.

**Community.** Save `language` in the manifest of each new tool, optional, with nothing meaning "not known". Then:

- Show a small label such as "Deutsch" on the card when it differs from the reader's language.
- Don't hide other languages. The Community is small, and an empty page is worse than a German metronome.
- "Customize" already lets anyone ask the AI for another language. That is enough. Don't machine-translate people's
  tools.
- Reports and moderation will arrive in more languages. The safety model reads them, but its instructions don't
  mention language. Add one line telling it to give its reason in English for the admin.

## 5. Demand

**What the repo knows: nothing by language or country.** The site's own daily counters have no language
(`apps/web/src/services/analytics/analytics.ts`). The iPhone app is offered in 174 countries, and no download figures by
country are written down. The one ad campaign targeted English speakers in the United States and is paused.

**What Google Analytics knows:** Language and Country are collected automatically. **Checked.** I can't see the
account.

**TR1, ten minutes for Bryan.** In Google Analytics, take the last 28 days. List active users by Language, then by
Country. Do the same for the event `practice_begin`. In App Store Connect, list downloads by territory.

| Users set to Spanish, Portuguese, French, German or Japanese, 28 days | Do |
| --- | --- |
| Under 20 | Stop. Do TR3 and TR4 only, and look again in three months. |
| 20 to 100 | Do the one-tool test. |
| Over 100, or over a tenth of all users | Do the test and plan the rest. |

These limits are my judgement, not a standard. Under 20 people, no test could tell us anything.

**The smallest test** is Gap Click Ramp plus the SDK controls. `practice_begin` and `practice_qualified` are
already sent for this tool, it works without a microphone, and it has a translated guide. All five languages cost
barely more than one. For four weeks, compare the share who qualify after beginning, by language, before and after.
With small numbers this is a hint, not proof. **Go on** if at least 10 people in the five languages begin it
and nobody reports wrong words. **Stop** if fewer than 5 do. In between, wait another four weeks.

Search is a separate limit: Google still indexes only English pages, so few new people arrive in other languages.
Translating tools helps people who are already here. It won't bring them.

## Build plan

Effort: S is a day or two, M about a week, L several weeks.

| # | Step | Files | Test | Effort | Needs |
| --- | --- | --- | --- | --- | --- |
| 0 | Read the numbers | None | The rule above | 10 min | Bryan |
| 1 | AI builds in the musician's language | `packages/protocol/src/ai/generate.ts`, `manifest.ts`; `packages/generator/src/prompt/prompt.ts`; `workshop/build/useGeneration.ts` | Prompt unit tests, cached part unchanged. Then 10 paid builds, about $3 to $9 | S | TR3, and Bryan's OK for the paid builds |
| 2 | Note names in Settings | `user-settings.ts`, `SettingsPage.tsx`, `firestore.rules` | Settings and rules tests; seven templates open with the choice | S | TR4 |
| 3 | `lang`, `words`, `lab.t`, `lab.tn`; SDK controls in five languages; phone "How to use" translated | `messages.ts`, `controller.ts`, `packages/sdk/src/ui/`, `apps/sandbox/src/run.ts`, `scripts/i18n.ts` | 1.0 replay test still passes; no `words` gives today's English | M | Step 0 says go |
| 4 | Gap Click Ramp in five languages, buttons and instructions together | Its template and tests | German and Japanese at 390 pixels; screen-reader labels; saved history unchanged | S | Step 3 |
| 5 | Speaker check: about 150 music words per language | The word list | One musician per language | 1 hour each | Bryan finds them |
| 6 | Four weeks of numbers | None | Go or stop, above | Wait | Step 4 live |
| 7 | The other 25, four or five a session, most used first. Song Studio and Looper last | `templates/*.html` | As step 4 | L | Step 6 says go |

One more automatic check in step 4: every button name quoted in the translated instructions must match that
button's translation. That keeps E29's question 3 true for good.

## Costs and risks

- **Money:** $0 to $10 for words, about $3 to $9 for the AI test, nothing each month. Don't add a translation
  service that runs for every visitor.
- **Upkeep is the real cost.** Every new or changed button needs five translations before the check passes. Today
  that is true of the site only. With all templates done, the list grows from about 2,100 texts to about 5,500.
- **A wrong music word is worse than English.** A German tuner that says B for the wrong note teaches a mistake.
- **AI learns from templates.** Wrapping words in `lab.t` changes the examples the builder copies. Teach the
  builder to write plain words, or strip the wrapping from its examples. Otherwise new tools will call `lab.t` with
  no translations.
- **Privacy and licences:** the text sent is our own interface, with no personal data. Reading Analytics needs no
  new collection.

## Still not known

| Question | Smallest test |
| --- | --- |
| Does anyone use the site in these languages? | TR1, ten minutes. |
| Does Chrome's page translation reach our sandboxed tool? | Open a tool in Chrome set to German, choose Translate, look at the buttons. Five minutes, free. It doesn't change the plan. |
| Do AI builds in German or Japanese fail more often? | Five prompts, each in German and Japanese, about $3 to $9. Go if at least 8 of 10 run and are in the right language. |
| Do German players want H with letter chord symbols? | Ask two German musicians with one picture of the tuner. |
| Is one word list right for Spain and Latin America? | Ask the Spanish checker about compás, pulso, corchea and bemol. |

## Sources

All read 29 December 2026.

- [Google Cloud Translation prices](https://cloud.google.com/translate/pricing),
  [glossaries](https://docs.cloud.google.com/translate/docs/advanced/glossary) and
  [languages](https://docs.cloud.google.com/translate/docs/languages)
- [DeepL glossaries](https://developers.deepl.com/docs/api-reference/glossaries); its prices only second-hand, from
  [eesel, 5 June 2026](https://www.eesel.ai/blog/deepl-pricing)
- [Claude Sonnet 5.5](https://openrouter.ai/anthropic/claude-sonnet-5.5) and [Opus
  5.5](https://openrouter.ai/anthropic/claude-opus-5.5) prices on OpenRouter
- [Chrome's Translator API](https://developer.chrome.com/docs/ai/translator-api), updated 2 December 2026, and
  [MDN's page](https://developer.mozilla.org/en-US/docs/Web/API/Translator)
- Page translation in frames: [Safari's 2023 fix](https://bugs.webkit.org/show_bug.cgi?id=253353), [a later Safari
  fix](https://bugs.webkit.org/show_bug.cgi?id=301981),
  [Firefox](https://bugzilla.mozilla.org/show_bug.cgi?id=1845783), [Chrome,
  unsourced](https://chrome-tips.pages.dev/chrome-translate-embedded-frames-fix/)
- Note names: [Soundslice](https://www.soundslice.com/help/en/player/advanced/226/showing-pitch-names),
  [MuseScore](https://handbook.musescore.org/text/chord-symbols), [Nova
  Tuner](https://apps.apple.com/us/app/nova-tuner/id1589542148), [key names by
  language](https://en.wikipedia.org/wiki/Key_signature_names_and_translations)
- [LilyPond's note lengths by
  language](https://lilypond.org/doc/v2.24/Documentation/music-glossary/duration-names-notes-and-rests)
- [Google Analytics language and country](https://support.google.com/analytics/answer/9143382)
- [WCAG 2.2, language of parts](https://www.w3.org/WAI/WCAG22/Understanding/language-of-parts.html)
