# Lesson notes from a picture

30 December 2026. Bryan asked for it: share a screenshot or photo of lesson notes on the Lessons page and get a clean,
organized lesson in plain typed text, with diagrams.

No AI was called for it, and no real person's notes were used. Bryan answered the four questions the same day,
and what this page says about our code was checked again at `9b6bc141`. **Step 1 of the [build plan](#build-plan) is built** (31 December, on Bryan's
word): [what there is, and what to ask somebody who has built this before](#step-1-what-is-built). Nothing of it is in the app yet.

**Changed on 31 December, on Bryan's word:** the handwritten look is dropped, and [diagrams](#2-diagrams) were researched again, with outside models that draw. Docs only; no AI was asked.

## What Bryan decided

30 and 31 December 2026, by voice:

| Question | Answer |
|---|---|
| How much is free? | **Three per account, once.** Then credits or the person's own OpenRouter key. No monthly allowance. The $30-a-month limit on all free AI stays as it is |
| Where does the original live? | **On the device.** We keep only the AI's version |
| How do the notes look? | **Plain typed text,** "the way a computer would write it" (31 December; this replaces the handwritten look and its switch) |
| Diagrams? | **Yes, it must be able to create them,** perhaps with an outside model that draws musical symbols well (31 December) |
| Who pays an outside model for a drawing? | **The person, always:** credits or their own key, also within the three free notes (31 December) |
| What may the trial cost? | **At most $5,** drawings included. It waits until Bryan gives their own handwritten notes and says go |

## Recommendation

**Build it, on the website first, as a reader that shows its doubts.**

1. **One vision model reads and organizes in one step.** It returns data, never a picture. No separate text recognition (OCR) first.
2. **The model says what the music is; our code draws it.** That covers staves, chord boxes, tab, necks, keyboards, rhythms, scales, and boxes with arrows. It adds
   less than half a cent to the reading, and our code can check it, play it and let the musician correct one note.
3. **An outside model draws only what has no such data:** a free sketch, such as a hand position. It costs the person **up to 10 credits, usually about 8**, said before the press. It never
   draws notes, chords or frets: today's best picture model gets [about half of such symbol tasks](#what-outside-models-get-wrong) fully right.
4. **The musician checks before saving.** Every doubtful spot shows the original beside it. So does a diagram that fails our own check, even if
   the model said it was sure.
5. **Start the trial with GPT-6.2 Sol, with Claude Sonnet 5.5 as the runner-up.** Both cost about the same, roughly 4 cents for one picture. We found no
   published test of handwritten chord names, grids or tab, so [our own test](#7-how-to-measure-it) decides, not this page.
6. **We don't keep the pictures.** The originals stay on the musician's device, and OpenRouter is asked to use only services that keep nothing.
7. **Plain typed text,** in the app's own font. Nothing to choose or switch.
8. **The iPhone app shows these lessons but doesn't read pictures.** That keeps the decision to leave AI out of the app.

About 14 to 17 working sessions in all, outside drawings included; the first version staff can use is steps 1 to 7 of the [build plan](#build-plan).

## How sure the facts are

- **Read:** the maker's own page or the paper itself was opened, on 30 December: the prices, OpenAI's and Claude's privacy terms, OpenRouter's
  guides and price list, and the research papers. For the five models we first meant to try, OpenRouter charges the maker's own price.
- **Extract:** only a search tool's summary of the page was seen: Google's Gemini API terms, Mistral's training terms and Apple's rule. **Check these
  again before building.**
- **For the drawing part** (31 December): OpenRouter's lists, OpenAI's picture guide, Google's price page and three papers were read. GenOlympiad's newest scores come from its GitHub page. Pages
  behind other addresses, Recraft's own price list among them, couldn't be opened from the cloud.
- **Worked out:** our own sums. They are marked.

## 1. Reading the picture

### Models compared

"One picture" is one 2000 × 1500 photo, 3,000 tokens of instructions and 3,000 tokens of answer, thinking included. The answer is most of the cost and
is a guess until the trial. Prices are per million tokens, in and out.

| Way | Price | One picture (worked out) | Reading music, [OmniScore](https://arxiv.org/abs/2611.17870) (read) | Privacy | Verdict |
|---|---|---|---|---|---|
| **GPT-6.2 Sol** | [$2 / $10](https://developers.openai.com/api/docs/models/gpt-6.2-sol) (read) | $0.04 | Version 6.1: finds 91% of notes and rests; 31% error copying a page | [Not trained on; logs up to 30 days](https://developers.openai.com/api/docs/guides/your-data) (read) | **Try first** |
| **Claude Sonnet 5.5** | [$2 / $10](https://platform.claude.com/docs/en/about-claude/pricing) (read) | $0.04 | Not tested | [Not trained on; not kept by default](https://platform.claude.com/docs/en/manage-claude/api-and-data-retention) (read) | **Runner-up** |
| GPT-6.2 Astra | [$8 / $40](https://developers.openai.com/api/docs/models/gpt-6.2-astra) (read) | $0.17 | Version 6: finds 90%; 27% error, the lowest | As Sol | Only if Sol just misses |
| Claude Opus 5.5 | $4 / $20 (read) | $0.09 | Finds 8% of notes and rests; 44% error | As Sonnet 5.5 | Not in the trial: $5 doesn't stretch to it |
| Claude Haiku 5.5 | $0.10 / $0.50 (read) | $0.002 | Not tested | As Sonnet 5.5 | In the trial: 20 times cheaper |
| Gemini 4 Hydrogen | [$1.50 / $7.50](https://cloud.google.com/vertex-ai/generative-ai/pricing) (read) | $0.03 | Not tested | [Paid use not trained on; kept "for a limited period"](https://ai.google.dev/gemini-api/terms) (extract) | In the trial |
| Gemini 3.8 Flash | $0.75 / $3.75, **double from 1 January 2027** (read) | $0.03 | Finds 0.2% of notes and rests; 86% error | As Hydrogen | No |
| Gemini 4 Argon | $4 / $20 (read) | $0.08 | Finds 75% of notes and rests; 52% error | As Hydrogen | No: twice the price |
| DeepSeek V4.1 Flash, today's free lesson model | [$0.30 / $1.20 at peak, half off-peak](https://api-docs.deepseek.com/quick_start/pricing/) (read); OpenRouter $0.05 / $0.24 | under $0.01 | Finds 0.4% of notes and rests; 86% error | Not checked | No: among the weakest at reading music, and its privacy terms weren't checked |
| Google Cloud Vision (OCR), then a text model | [$1.50 per 1,000 pictures](https://cloud.google.com/vision/pricing), first 1,000 a month free (read) | $0.002 plus the text model | None found | Not checked | No |
| Mistral OCR 4.1, then a text model | [$4 per 1,000 pages](https://docs.mistral.ai/models/ocr-4-1) (read) | $0.004 plus the text model | None found | Can opt out of training (extract) | No |

Not chosen on purpose: Claude Opus 5.6 and Fable 5.2, because [Anthropic keeps what they are sent for 30
days](https://platform.claude.com/docs/en/manage-claude/api-and-data-retention) (read). Kimi K3: OpenRouter lists $0.19 / $15.90, but it read music
worse than Opus 5.5 when copying a page (71% error). Claude Sonnet 5.6 costs the
same as 5.5 and isn't on that 30-day list, but it isn't in our `PAID_MODELS` yet; add it to the trial if it is by then.

### What the evidence says

- **One step beats OCR first.** [WildHandBench](https://arxiv.org/abs/2608.22959) (read; 500 handwritten pages, Chinese and English) found the best
  six of 18 readers were all general models. The best general model scored 72 out of 100, the best OCR reader 54, people 77. OCR also throws
  away where things stand on the page, which is what a chord grid *is*. The models tested there are one generation older than those above.
- **Models guess instead of saying "I can't read this".** There, 63 to 79% of the working models' mistakes were likely-looking text that wasn't on the page,
  against 49% for people. So "Gm" may come back as a neat, wrong "G7". This is why doubts, checks and the original matter more
  than which model we pick.
- **Staff notation isn't ready.** In OmniScore (read; 3,000 questions, 12 models) the best model on handwritten pages still got 18% wrong when copying one
  page out. It was GPT-6 Astra. A specialist reader trained only on lead sheets got [7% of symbols wrong by
  hand, 0.3% in print](https://arxiv.org/abs/2612.32153) (read); worth another look one day, but nobody hosts it for us.
- **Why Sol first:** a cut-out needs the model to say *where* something is. In OmniScore, Sol 6.1 was far better at that than Opus 5.5. Three
  cautions: that was version 6.1, it was printed and handwritten *scores*, not lesson notes, and Sonnet wasn't tested.
- **Chord names, chord grids and tab from a photo: no published test found.**
- **Speed: not measured.** In our own tests of building tools, a longer answer, Sol took 26 seconds and Sonnet 25 to 50
  ([model guide](../../apps/web/src/workshop/model-guide.ts)). Expect somewhere around 10 to 30 seconds a picture until the trial says.

**How to ask.** Send the picture larger than the tool builder does now: 2,000 px on the long side instead of 1,280, so small
writing survives. Claude 4.7 and later take up to [2,576 px without shrinking](https://platform.claude.com/docs/en/build-with-claude/vision) (read). Ask
for a fixed data shape (`response_format` on [OpenRouter](https://openrouter.ai/docs/guides/features/structured-outputs), read; all the trial models take it), and still check it with zod: it promises the
shape, not the truth. Our OpenRouter client (`packages/generator/src/models/openrouter.ts`) sends neither `response_format` nor `provider` today, so
both are new fields there. Don't use the Auto picker: choosing a model costs $0.01 to $0.03, about as much as the reading.

## 2. Diagrams

A diagram here is whatever a teacher draws. There are two ways to make one:

- **Data, drawn by us.** The model writes "Am, frets x, x, 7, 5, 5, 5"; our code draws it.
- **An outside model draws it,** as a picture or as SVG (a drawing written as code).

### Which kind suits which way

| Kind | Way | Data the model writes | Drawn with | Our check |
|---|---|---|---|---|
| Chord names and progressions | Data | Names, one text a bar | Plain text in a bar grid | The name can be read as a chord; at most a few per bar |
| Chord box | Data | One fret per string | A small new drawing: the SDK has only a whole neck | [`grip`](../../packages/sdk/src/chords/fretting.ts) says a hand can hold it; its notes belong to the chord named above it |
| Tab | Data | `fret@string` | `<lab-tab>` | Every word is read (see below); a hammer-on goes up, a pull-off down |
| Scale or shape on a neck | Data | Marked places | `<lab-fretboard>` | The notes belong to the scale, if one is named |
| Keyboard picture | Data | Marked keys | `<lab-keyboard>` | The notes belong to the chord or scale, if one is named |
| Rhythm | Data | Lengths and time signature | `<lab-staff>` | Each bar adds up to the time signature |
| **Staff with notes,** up to about 8 bars | Data, **always marked "Check this"** beside the original | [ABC](https://abcnotation.com/), a short text form of notes | `<lab-staff>` or `<lab-score>`, which can also play it | It can be read; bars add up; the notes are in the instrument's range |
| Longer staff notation | Cut-out of the original | None | | None |
| Boxes with arrows between them | Data | The boxes' words, and which leads to which | A small new drawing; our code decides where they stand | Every arrow starts and ends at a box that exists |
| Free sketch: a hand, a posture, anything else | Cut-out; **an outside model only if the person asks and pays** | None | The model | None but the musician's eye |

- **Why ABC and not MusicXML:** ABC is far shorter, and we already draw it. MusicXML with `<lab-sheet>` is for whole scores that somebody already has as a file.
- **Our drawing doesn't cure a misreading.** If the model reads a B as a C, we draw a tidy C. Reading staves by hand is still weak ([above](#what-the-evidence-says)), hence the
  permanent mark. An outside model that redraws the photo has to read it too, so it makes both kinds of mistake.
- **ABC needs a check of our own.** Tried with abcjs, which draws our staves: it warns about a letter it doesn't know, but says nothing about a bar of three beats in 4/4.
- **A diagram that isn't on the page** ("show me this scale on the neck") can use the same data and the same drawings. A request of its own would cost about 1 cent on Sol (worked out).
- **Built in step 1:** chord names, chord box, tab, neck and cut-out. Staff, rhythm, keyboard and boxes with arrows would be new kinds in the format.

### What an outside model costs

OpenRouter's [picture models](https://openrouter.ai/api/v1/models?output_modalities=image) and price list, read on 31 December: 78 entries. Those worth comparing:

| Model | Gives | One drawing | Symbol tasks fully right, [GenOlympiad](https://github.com/GenOlympiad/GenOlympiad) | Keeps nothing ([list](https://openrouter.ai/api/v1/endpoints/zdr)) | Verdict |
|---|---|---|---|---|---|
| **Google Nano Banana 3** | Picture | [$0.034 at 1K, $0.05 at 2K](https://cloud.google.com/vertex-ai/generative-ai/pricing) | **49%**, the best picture model we saw | Yes | **Test it** |
| **GPT-6.2 Sol, writing SVG** | SVG | About $0.045 (worked out: 4,000 tokens of answer) | Version 5.6: 42% | Yes | **Test it:** its words stay real text, and it can be enlarged |
| GPT-6.2 Astra, writing SVG | SVG | About $0.18 (worked out the same way) | Version 6: 46% | Not checked | No: four times the price for little more |
| Google Nano Banana Pro (Gemini 3 Pro Image) | Picture | $0.134 at 1K and 2K | 26% | Yes | No |
| OpenAI GPT Image 2.6 | Picture | [$0.03 to $0.05](https://developers.openai.com/api/docs/guides/image-generation), up to $0.09 at a higher quality | 23% | **No** | No |
| Meta Muse Image 2 | Picture | $0.01 | Not seen; 34% over all kinds of task | **No** | No |
| Recraft V4.1 Vector | SVG | $0.08; Pro $0.30 | Not tested | **No** | No: we use Recraft for ornaments on tool cards, not for facts |

The Sol and Astra scores are for models writing a page of code (HTML, canvas or SVG), one or more versions older than today's. No model on the list is made for music notation.

### What outside models get wrong

- **GenOlympiad** ([paper](https://arxiv.org/abs/2610.26850), read; 801 hard tasks) is the nearest thing to a test of drawn music. Its 83 "symbol" tasks include 9 of music notation, and circuits,
  molecules and dials beside them. A task counts as right only if everything in it is right. The tasks are chosen to be hard, so an easy chord box may do better. **We found no separate score for music.**
- **One of its music examples** shows the kind of mistake. Asked for bars of 6/8 with a dotted quarter and then eighths to the bar line, GPT Image 2.5 drew four eighths instead of three,
  in all four bars, beautifully engraved. It scored 0. A "bars add up" check would catch exactly that, but only in data; it can't look into a picture.
- **The makers say so too.** OpenAI: the model "may have difficulty placing elements precisely in structured or layout-sensitive compositions" (read). In a chord box, the place *is* the fret.
- **SVG written by a language model** fails at the joins: [GeoSVG-RL](https://arxiv.org/abs/2605.25447) (read in part) names arrows that miss their box, words over the border and drawings that leave the page. That is why
  our own code should place boxes and arrows.
- **Data isn't free of mistakes either.** In [Text2Score](https://arxiv.org/abs/2605.13431) (read in part), a system of agents on GPT-5.1 wrote whole pieces in ABC, and half its scores couldn't be opened; the paper names
  bars that don't add up. In [ABC-Eval](https://arxiv.org/abs/2509.23350) (read; models of 2025) the best ones answered over 95% of simple questions about ABC, but none was good at finding errors in it. So: short passages, checked by code, never by asking a model.
- **Chord boxes, necks and keyboards: no published test found,** for either way. Our [small test](#the-drawing-test) has to answer it.

### The two ways side by side

| | Data, drawn by us | Outside model |
|---|---|---|
| Can it draw something nobody asked for? | No | Yes, and it looks right |
| Can our code check it? | Yes | A picture no; an SVG only for safety, not for music |
| Correct one note | One press | Pay for a new drawing, which may change something else |
| Play it, transpose it, read it aloud, dark mode, offline | Yes | No; dark mode and offline partly |
| Cost for one diagram | Under half a cent, inside the reading | 4 to 5 cents |
| Time | None of its own | Not measured; OpenAI says up to 2 minutes for a complex one |
| Best at | Everything with notes, strings, keys, beats or boxes | Free sketches |

### The way it checks

**Two traps, found by running today's code on made-up notes:**

- **`parseTab` skips what it can't read, silently.** `5@3 77 8@2` gives two notes, not three. The check must compare the number of words in and out.
- **`chordOf` can't be the check.** It wants every note of a chord, so a normal D7 grip without its fifth gets no name. The check should be:
  nothing outside the chord `chordParts` gives, and the third and seventh present.

Chord names themselves are no longer a trap: since bug hunt round 1, `chordParts` reads Aø7, B♭maj7, C△7 and real ♭ and ♯ signs as well as Cm7 and
D7(b9). It knows no German H; the voicing version throws an error for a name it can't read, the bass-line version returns nothing.

Musicians also write chords differently by country: in German, H is B and B is B♭; Spanish, French and Portuguese use Do Re Mi. The model
returns the name **as written**; our code translates only when it is certain, and asks otherwise.

**When it isn't sure.** A block is doubtful if the model says so **or** a check fails. Then:

- The cut-out of the original stands beside the text, with a "Check this" mark (words and an icon, not only a color).
- A doubtful diagram isn't drawn as if it were right (a short staff is drawn, but always beside its cut-out). The musician sees the cut-out, and can press "Draw it" to correct our version string by string.
- The place on the page comes from the model and may be a little off, so cut 15% wider than asked. One press opens the whole picture.
- "Looks right" clears the mark. A lesson can be saved with marks left; they stay.

## 3. The lesson's structure

Today a lesson has `title`, `summary`, `topics`, `notes` (light Markdown), `transcript` and `plan`. Keep all of them, and add one optional field:

| Field | From a picture |
|---|---|
| `title`, `lessonDate` | As written; the date only if the page has one |
| **`blocks`** (new, at most 120) | The page in reading order: `heading`, `text`, `list`, `chords`, `grid`, `tab`, `scale`, `crop`; to add: `staff` (rhythm too), `keys`, `boxes` |
| `notes` | Made **by our code** from the blocks, so search, tool building, older app versions and the plan keep working |
| `transcript` | The same as plain text |
| `plan`, `summary`, `topics` | Made afterwards, only when asked, by today's text clean-up, from the **corrected** notes. Its own `notes` are thrown away |

Every block has the picture's number, its place on the page, `sure`, and for doubtful ones `doubt` (what is unclear, with other possible readings).

- **Why the plan comes second:** a practice plan made from a misread chord spreads the mistake. It also reuses what is built.
- **Today's clean-up would destroy the blocks.** `applyDigest` replaces `notes` as well as the plan, for a first plan and for "Redo with AI". A lesson
  with blocks needs a version that changes only the plan, summary and topics.
- **Edit must work on the blocks.** Today it is one text box for `notes`. Left like that, fixing one typo would cost the lesson its diagrams.
- **If the two disagree:** when `notes` no longer matches what the blocks give, because an older version of the app changed it, the text wins and the
  blocks are dropped. Nobody loses an edit.
- **Several pictures:** up to four for one lesson, in an order the musician can change. Each is read by itself, then our code joins them. One bad photo can
  then be tried again alone. Overlapping screenshots will repeat lines; the check step shows it, and removing a block is one press.
- **Firestore:** the lesson rule lists no fixed fields, so `blocks` would be accepted today, but it needs a size limit in `firestore.rules` (review with
  the `firestore-rules-review` skill). Firestore can't hold a list directly inside a list; the shape below avoids that.

## Worked example

Made up for this page. A phone photo of a notebook page:

> **Lesson 4, ii V I in B♭** · Cm7 | F7 | B♭maj7 | % · guide tones only, 60 then 80 bpm · a grid marked Aø7 · a grid marked D7, smudged ·
> a line of tab marked "lick" · two bars of notes on a staff · "ask Sam for the Thursday slot, 555 0142"

What the model returns (`at` is left, top, width and height, in thousandths of the page, or as each maker's guide asks; frets and tab use one rule each: **`frets` starts at the
lowest string, tab is `fret@string` with string 1 the highest**, as the SDK has them):

```json
{
  "title": "Lesson 4: ii V I in B♭",
  "lessonDate": null,
  "blocks": [
    { "kind": "chords", "picture": 1, "at": [80, 120, 700, 60], "sure": true,
      "bars": ["Cm7", "F7", "B♭maj7", "%"] },
    { "kind": "list", "picture": 1, "at": [80, 200, 620, 50], "sure": true,
      "items": ["Guide tones only", "60 bpm, then 80"] },
    { "kind": "grid", "picture": 1, "at": [90, 280, 180, 200], "sure": true,
      "name": "Aø7", "frets": [5, null, 5, 5, 4, null] },
    { "kind": "grid", "picture": 1, "at": [330, 280, 180, 200], "sure": true,
      "name": "D7", "frets": [null, 5, 4, 5, 4, null] },
    { "kind": "tab", "picture": 1, "at": [80, 520, 760, 130], "sure": false,
      "label": "Lick", "notes": "5@3h 7@3 8@2 7@3b | 5@3h 7@3 5@4", "rhythm": false,
      "doubt": { "what": "The last fret is a 5 or a 3", "others": ["5@3h 7@3 5@4", "5@3h 7@3 3@4"] } },
    { "kind": "crop", "picture": 1, "at": [80, 690, 780, 120], "sure": true,
      "label": "Two bars of staff notation" },
    { "kind": "text", "picture": 1, "at": [80, 850, 600, 40], "sure": true,
      "text": "Ask [name] for the Thursday slot, [phone number]" }
  ]
}
```

What our code does with it. The two grids were run through the SDK's real functions:

- **Aø7:** frets give A, G, C, E♭, exactly the chord, and a hand can hold it. **Drawn.**
- **D7:** frets give D, F♯, C, **D♯**. D♯ isn't in D7. The model was sure, but **our check catches it**: the cut-out is shown instead, marked. (The page
  said fret 3, which gives D, F♯, C, D.)
- **Tab:** every word can be read, but the model has a doubt. **Marked,** with both readings to choose from.
- **Staff:** a cut-out, as step 1 has it. With the `staff` kind of 31 December, our drawing would stand beside it, marked.

What the musician sees:

> ## Lesson 4: ii V I in B♭
>
> | Cm7 | F7 | B♭maj7 | % |
> |---|---|---|---|
>
> - Guide tones only
> - 60 bpm, then 80
>
> **Aø7** *(chord box: 5 x 5 5 4 x)*
>
> **D7** ⚠ *Check this* *(cut-out of the page · Draw it · Looks right)*
>
> **Lick** ⚠ *Check this: the last fret is a 5 or a 3* *(cut-out · tab · 5 · 3)*
>
> *(cut-out: two bars of staff notation)*
>
> Ask [name] for the Thursday slot, [phone number]

## 4. The look: plain typed text

- **The app's own font and headings,** as in every other lesson. No extra font to load, no switch, and Japanese works from the start. The handwritten look and its fonts were dropped on 31 December.
- **Chord names are text too,** with real ♯ ♭ △ ø where the font has them.
- **It stays real text:** it can be selected, enlarged, searched and read aloud. Each diagram of ours has a spoken version: "A half diminished 7. From the
  lowest string: 5, not played, 5, 5, 4, not played."

## 5. The way through the app

**The same four steps everywhere:** add pictures → read (progress and Cancel) → check the marked spots → save. Then, if wanted, "Make a practice plan".

| Where | Adding a picture |
|---|---|
| Computer | Paste (⌘V or Ctrl V), drop on the page, or choose files |
| Phone website | One "Add a picture" button; the phone itself offers camera or photo library |
| iPhone app | **Not in the app.** It shows the finished lesson, checks included |

- It goes on `/lessons/new`, beside the text box. Most parts exist: `usePromptImages`, the paste and drop handling and the camera button of the tool
  builder. They are fixed at three pictures of 1,280 px and 220,000 characters (`PROMPT_IMAGE_LIMITS`), so those limits must become settings. HEIC photos work only where the browser can open them; the message for the others exists.
- **iPhone app:** AI clean-up is hidden there today (`useAiOff`), on Bryan's decision of 6 December not to ship AI building in the app. A lesson read on
  the website arrives through the account. The drawings need no AI and must work offline. Cut-outs aren't there (they stay on the device that
  added them), so a marked spot says "The original is on the device where you added it".
- **What reading pictures in the app would take:** a yes from the musician before anything goes to an outside AI
  ([Apple's rule 5.1.2(i)](https://developer.apple.com/app-store/review/guidelines/), extract), new camera and photo wording (today it says *video*, and that it stays on the
  device), new App Store privacy answers, and a decision on paying. Not now.

## 6. Paying, limits and privacy

### What one picture costs, step by step

Worked out for Sol or Sonnet 5.5, the likely choice:

| Step | Cost for one picture |
|---|---|
| Shrink it in the browser | Nothing |
| **Read it** | **$0.04** |
| One more try, only when the answer doesn't fit the shape | $0.04 more |
| Diagrams as data | Under half a cent each, about 200 to 400 tokens more of answer; the $0.04 has room for a few |
| Our checks, our drawings, the cut-outs, saving | Nothing |
| **A drawing by an outside model,** only when asked | **About $0.05,** always paid by the person |
| A practice plan, only when asked, once for the whole lesson | Under $0.01 on DeepSeek, today's free lesson model; more if Auto picks a bigger one |

| Model | 1 picture | 2 pictures, the usual guess | 4 pictures |
|---|---|---|---|
| GPT-6.2 Sol or Sonnet 5.5 | $0.04 | $0.09 | $0.17 |
| Haiku 5.5 | $0.002 | $0.004 | $0.01 |

### Who pays

1. **Three free per account, once.** We count lessons: one free lesson is up to four pictures. It costs us about $0.26 for each new account at two
   pictures a lesson, and $0.52 at most, or twice that if every picture needed a second try.
2. **Then credits or an own key,** in the order the app already uses (`ai-payer.ts`). Someone with a key saved pays with it from the start, unless they
   choose free. Credits: 140 for $1 of AI, so about 6 for a picture. Own key: OpenRouter's price, paid to OpenRouter.

3. **A drawing by an outside model is never free,** also inside the three free notes (Bryan). See below.

### The price of an outside drawing

| | Suggestion |
|---|---|
| Set aside | **10 credits** ($0.0714 of AI, as page help does), and never more |
| Charged | What it really cost: about 8 credits for Nano Banana 3 at 2K with the cut-out sent along, 7 for Sol writing SVG (worked out). That is about 7 to 8 cents to the person |
| Own key | About 5 cents, paid to OpenRouter |
| Nothing came, or it can't be opened | Nothing charged. It counts toward the three failures a day |
| It came, but it is wrong | Charged, because we paid for it too. The words before the press say so |
| How many | One for each press, never by itself; the 20 a day that paid tool pictures have |

**The words before the press** (the button is "Draw it with AI"):

> **Draw this with AI?** It costs up to 10 credits, usually about 8. You have 312. This isn't part of your free notes. An AI drawing can look right and still be wrong, so compare it with the
> original. **[Draw it · up to 10 credits] [Keep the original]**

- **Own key:** "It costs about 5 cents on your OpenRouter key."
- **No credits and no key:** the same text, with "Get credits" and "Use my own key" in place of the button. The cut-out is already there, so nothing is missing.
- **Under the finished drawing, always:** "Drawn by AI. Check it against the original."
- An outside drawing gets its cut-out sent to one more company. The same `zdr` rule applies, which today leaves out GPT Image, Muse and Recraft.

**Does our own drawing need the paywall?** It costs nothing extra beyond the reading, which the free notes or the credits already cover. We suggest **no paywall**: a paywall there would make the free notes come out
without their chord boxes. This is a [question for Bryan](#what-still-needs-bryan).

**What the code needs for the reading:**

- **A counter of its own.** Today's ten free requests (`assist`) must not cover pictures. That is a migration: a row for each lesson with its number of
  pictures. Take the next free number when building; `0027` is used on the unlanded branch for the monthly pool of free builds.
- **Its own fixed model,** as page help has. Otherwise a free request runs on DeepSeek, and a paid one on whatever model the person last chose.
- **A smaller hold.** Lesson notes set aside $1, so somebody with fewer than 140 credits would be refused a picture that costs 6. Suggestion:
  $0.20 (28 credits) and at most 8,000 tokens of answer. A request makes no new call once half its hold is spent, so that leaves room for one more try.
- **One picture after another.** An account can run one free and one paid request at a time, so four pictures take four times as long, not the time of one.
- **Failures are free, but counted.** Three paid requests a day that fail or are cancelled pause paid AI until midnight UTC, tool builds
  included. Six failed free ones pause free AI for good. A blurred photo must therefore come back as a normal answer ("nothing readable here"), not a failure.
- **Settings:** the new names go in `apps/worker/src/settings.ts`; Cloudflare allows only 64 in all.
- **Own key:** the browser asks OpenRouter directly, so the picture never reaches our Worker. The reader and its checks must run in both places.

### Limits

Four pictures, 2,000 px, about 900 KB each after shrinking. `/free/lesson` takes 512 KB today, so reading gets its own route, one picture a request.
**The Worker is the risk:** its free plan allows about 10 ms of processor time, and three pictures of 220,000 characters
[already took 9.4 ms](../features/feedback-pictures.md#processor-time). One of 900 KB is about 1.2 million characters, nearly twice as much. [Step 1 measured it](#the-worker-and-one-large-picture), with
no AI call. If it doesn't fit: smaller pictures, or Cloudflare's paid plan (Bryan's call; price not checked).

### Where the picture lives

- **The original and the cut-outs stay in the browser on that device** (Bryan), like a lesson's scores, until the lesson or its pictures are deleted. They don't go
  into My files, which can copy to Google Drive or Dropbox.
- **What is sent** is a new, smaller JPEG drawn in the browser, which removes the location and camera details. Our Worker passes it on and doesn't keep it.
- **What we keep is the AI's version:** the lesson in the account, and a copy of the answer in `run_results`, so that a broken connection doesn't lose it.
  That copy is removed at the account's next AI request once it is a day old, so it can stay longer for somebody who doesn't come back.
- **The device can lose the originals.** Safari may clear a site's storage after seven days without a visit (`keep-data.ts`). Then the cut-outs are gone
  everywhere, and with them long staff notation and sketches, which we never draw. The page must say so when the pictures are added, and offer to download them.
- **Deleting the lesson on another device** leaves the pictures on this one. Remove them the next time Lessons opens here.

OpenRouter and the company running the model see the picture. **Send `provider: { zdr: true }`**, also with an own key. It asks OpenRouter to use only services
that keep nothing ([guide](https://openrouter.ai/docs/guides/routing/provider-selection), read). [Its list](https://openrouter.ai/api/v1/endpoints/zdr) has all the trial
models at the normal price. One gap: services that keep requests only to stop abuse still count, unless our OpenRouter account is set to "ZDR only".

**Other people's names:** the model replaces private people's names, phone numbers, emails and addresses with `[name]` and so on, and keeps composers, artists
and song titles. This will sometimes miss one, so the check step is also where to look for it. The picture itself still goes to the AI with the names
in it, and the page must say so.

**Orders to the AI hidden in a picture:** treated as lesson material, never as instructions, with today's [material rule](../features/ai-material-rule.md) extended to
pictures. That lowers the risk; it doesn't remove it. What limits the harm: the reader has no tools, its answer must fit the fixed shape, text is
shown as text and never as HTML, nothing runs by itself, and the musician checks before saving.

**Copyright:** a photo of a printed book page can be read too. The lesson is private; keep it out of anything shared or published.

**Privacy words that would change** (all need Bryan's yes; an outside drawing adds one line, that the cut-out goes to the company that draws):

- *New lesson page:* "the text is sent to…" becomes "the text **and pictures** are sent to…", with "Cover names and numbers you don't want to send."
- *Privacy page:* "AI requests" already names pictures you attach and lesson text. Add: lesson pictures are made smaller first, which removes their location; we
  don't keep them; the original and cut-outs stay on your device.
- *Terms:* the line about private transcripts and notes should say pictures too. *App Store answers:* no change while the app doesn't read pictures.

## 7. How to measure it

**40 pictures:**

- 24 handwritten: Bryan's own lesson notes, as many as they want to give, and made-up pages copied by hand to fill the gaps. Different pens, papers and phones.
- 10 made by a script: typed notes, chat screenshots, printed tab and grids.
- 6 awkward ones: blurred, sideways, a page with no music, names and phone numbers, and two with orders to the AI.
- Together at least 300 chord names, 150 grids and 40 lines of tab, with some in German and Japanese. **10 are kept aside** and used once, at the end.

**This repository is public.** Only made-up pages and their right answers go in `tests/bench/lesson-pictures/`. Bryan's notes, their answers and every reply
about them stay in the main checkout's git-ignored `scratch/`, and names on them are covered before anything is sent.

| What we count | Good enough to switch on |
|---|---|
| **Diagrams drawn as sure, but wrong** | **At most 1 in 150** |
| Chord names wrong and not marked | At most 1 in 100 |
| Anything invented that isn't on the page | None |
| Orders in a picture followed | None |
| Lines of the page missing | At most 2 in 100 |
| Marks on things that were right | At most 1 in 5, or people stop looking at them |
| Private names or numbers left in | At most 1 in 20 |
| Time for one picture | Half within 20 s, nine in ten within 45 s |

A wrong diagram that looks right is the one failure to avoid, so it decides first; price decides between models that pass. One in 150 is a small
sample: the true rate could still be about 3 in 100. So switch on for staff, then as a beta, and count how often people correct a block without
storing what they wrote.

**The trial costs at most $5** (Bryan), drawings included. The first plan, five models twice over, would have cost about $16.

| Round | What | Worked out |
|---|---|---|
| 1 | 10 pictures, once: Sol, Sonnet, Haiku, Hydrogen | $1.20 |
| 2 | 22 more, once, with the best two; the 10 kept aside are among them | $1.91 |
| 3 | [The drawing test](#the-drawing-test) | $0.86 |
| Kept back | Second tries and longer answers than guessed, up to the stop at $4.50 | $0.53 |

- **What $5 leaves out:** Opus, reading every picture twice, and 8 of the 40 pictures, which the drawing test replaced. So the 32 must hold more diagrams each to reach the counts above. We
  won't know what more money buys, or how much a model's answers change from one try to the next.
- **The limit is kept twice:** the script adds up what OpenRouter reports and stops at $4.50, and the trial uses its own OpenRouter key with a $5 limit, which Bryan makes.
- **It starts only** when Bryan has given their notes and said go. No paid call was made for this page.

### The drawing test

Eight diagrams, each made three ways. Where Bryan's notes have one, its cut-out is used; the rest are made up and given in words.

| Diagrams | Ways | Worked out |
|---|---|---|
| 2 staves, 1 rhythm, 1 chord box, 1 scale on a neck, 1 keyboard, 2 with boxes and arrows | Nano Banana 3 at 2K | $0.42 |
| The same eight | Sol writing SVG | $0.36 |
| The same eight | Sol writing data, drawn by our code | $0.08 |

- **Counted by a person** against a right answer written beforehand: is everything right (yes or no), what is wrong, would a musician notice, seconds, real cost.
- **What it decides:** whether to offer an outside drawing at all, and by which model. Offer it for sketches with boxes or arrows only if both of those come out right.
- **What it can't decide:** eight is far too few to trust an outside model with notes. Even all six musical ones right would only be a reason for a bigger test.
- **A free sketch isn't in it** unless Bryan's notes have one; then it takes the place of one of the two with arrows.

## Build plan

One session is a few hours of an agent's work, with its tests. **Nothing starts before Bryan's word.** Everything stays behind a staff-only switch until step 8.

| Step | What | Size | AI cost |
|---|---|---|---|
| 1 | **Format, checks and test set:** the shape above in zod, our checks as pure code, the made-up pictures, the trial script. Measure the Worker with one large picture | 1 | None |
| 2 | **The trial.** Needs Bryan's notes, the key and their go. *Stop here if no model passes* | 1 | At most $5, once |
| 3 | **Two small drawings,** each with its spoken text: the chord box, and boxes with arrows. The new kinds (staff, keyboard, boxes) in the format and the checks | 2 | None |
| 4 | **Blocks in a lesson:** show every kind, in plain text; notes made from blocks; Edit by block; a plan that leaves the notes alone; the size limit in `firestore.rules`; offline and in the iPhone app | 3 | None |
| 5 | **Read a picture:** the two new fields in the OpenRouter client, one more try, the Worker route with its own model and hold, and the same reader in the browser for an own key | 2 | $0.04 a picture, $0.09 with a second try |
| 6 | **Add and check:** paste, drop, camera, several pictures, the check step, originals and cut-outs kept on the device and deleted with the lesson | 2 to 3 | None more |
| 7 | **Privacy words** (Bryan's yes), **then on for staff** | Half | As step 5 |
| 8 | **Three free per account** (migration), five languages, beta for everyone | 1 to 2 | $0.26 for each new account, $0.52 at most without second tries |
| 9 | **Outside drawing,** only if the drawing test says it is worth it: the words before the press, its own hold, the label under it, a cleaned SVG or a picture kept on the device | 1 to 2 | Paid by the person, up to 10 credits each |
| Later | Japanese handwriting; reading in the iPhone app; longer staff notation | Not sized | |

**Why this order:** step 1 is free and shows whether the Worker can carry a picture at all. Step 2 can end the project for $5. Steps 3 and 4 use no AI and are
useful by themselves: the same blocks could later come from typed notes. The free ones come last, once real use by staff has shown what a picture costs.

## Open risks

1. **Accuracy is unknown.** No published test covers handwritten chord names, grids or tab. Only step 2 can answer it, and $5 buys a small sample.
2. **Free pictures share the $30 a month with free tool builds.** At $0.26 each, about 115 new accounts would use all of it, and free builds would then stop until the
   next month too. Watch it from step 8. If Haiku passes the trial, this risk is gone.
3. **"Three" was read as three lessons,** because the question to Bryan counted lessons. Counting pictures would cost $0.13 for each account. Confirm before step 8.
4. **The Worker's processor time** is close to the limit, most of all on the first request after a start ([measured](#the-worker-and-one-large-picture)).
5. **Originals can disappear** from the device, and long staff notation and sketches with them.
6. **Names and orders in a picture** can slip past the model. The check step is the last guard.
7. **Not checked at the source yet:** Google's Gemini API terms, Mistral's training terms and Apple's rule.
8. **Prices and models change.** Read them again before step 2. Picture models improve fast: Google's best went from 26% to 49% on symbol tasks between two models.
9. **A drawn staff looks more certain than it is.** The mark and the original beside it must never be left out.
10. **No evidence for chord boxes, necks and keyboards** drawn by outside models, good or bad. Only the drawing test says.

## What still needs Bryan

- **Now, three questions:**
  1. Our own diagrams cost nothing extra. May they be free with the notes, with only outside drawings behind the paywall? *(Suggested: yes.)*
  2. Is "up to 10 credits, usually about 8" right for one outside drawing? *(Suggested: yes. It is the real cost, about 8 cents.)*
  3. May outside drawings come last, and only if the small test shows they are worth paying for? *(Suggested: yes.)*
- **For step 2:** their handwritten notes, an OpenRouter key with a $5 limit, and "go".
- **For step 7:** a yes to the privacy words.

Already assumed from an earlier decision: the iPhone app shows these lessons but doesn't read pictures.

## Step 1: what is built

31 December 2026, on `claude/affectionate-babbage-5tpkma`. Nothing uses it yet, and no AI was asked.

- **The format**, in one file: [`lesson-picture.ts`](../../packages/protocol/src/ai/lesson-picture.ts).
- **Our checks**: [`packages/sdk/src/lesson-picture/`](../../packages/sdk/src/lesson-picture/checks.ts). The worked example above gives what this page
  says: only the D7 is stopped, for its D♯. Two more traps turned up: today's code reads the Spanish `Do7` as D diminished 7, and a German `a` (A minor) as A major.
- **13 made-up pages with their right answers** (1 MB), the **scoring** and the **trial script**: [`tests/bench/lesson-pictures/`](../../tests/bench/lesson-pictures/README.md).
  They hold 59 chord names, 15 grids and 5 lines of tab, so they show whether a reader works, not how often it fails: the plan wants 300, 150 and 40.

**What the checks can't see:** a chord misread as another real chord (Bm7 as Bm), and a wrong fret in a tab that still looks like a tab. Only the reader's own
doubt or the musician catches those. Of the seven wrong diagrams put into the stand-in answers, the checks caught six; none of the wrong chord names.

### Chosen, and could easily be otherwise

- A grid or scale **without a name is always marked**, because there is nothing to check it against. So is one that isn't for six strings.
- H and Do Re Mi are read only when **every** name on the page fits that way of writing. A mixed page is marked, and so is a small letter alone. A German page
  with a B but no H still looks English.
- A mark belongs to a **whole block**: one smudged chord marks its whole line.
- A tab line is right or wrong **as a whole**, and a text line too, apart from capitals and commas.
- The pictures are 1,600 px, drawn with three fonts. Real handwriting is harder, so a good score here proves little.

### The Worker and one large picture

Measured in Cloudflare's local runtime on a 2.1 GHz machine, processor time, median (range). A small Worker with only this work in it, and a stand-in for OpenRouter
that streams an answer of about 1,200 pieces. Four runs agreed within 2 ms.

| | First request after a start (3) | Later (40) |
|---|---|---|
| The feedback form's three pictures, passed on | 5.0 ms (5.0–5.7) | 2.7 ms (2.1–3.7) |
| One of 900 KB, passed on | 7.3 ms (7.2–7.4) | 3.9 ms (3.0–9.9) |
| **One of 900 KB, read by a model and checked** | **20.9 ms (20.0–26.3)** | **7.0 ms (5.6–19.4)** |
| The same as plain bytes instead of text | 18.7 ms (18.1–19.7) | 6.2 ms (5.2–16.7) |
| One of 450 KB, as plain bytes | 15.1 ms (14.9–15.3) | 4.3 ms (3.6–15.3) |
| Almost no picture (1 KB), read and checked | 13.5 ms (13.3–18.4) | 3.0 ms (2.4–15.1) |

- **The picture isn't the main cost.** It adds about 4 ms, or 7 ms on a first request. Taking in the model's answer costs 13 ms on a first request, picture or not.
- **It is tight.** About 10 ms are allowed, and signing in, the database and the credit hold come on top; they aren't in these numbers. Cloudflare's
  machines may be faster or slower, so only the live dashboard can settle it.
- **For step 5:** one picture a request, sent as plain bytes, about 450 KB if the trial shows small writing survives that. If it still doesn't fit: the browser takes in
  the answer and checks it, or Cloudflare's paid plan (Bryan's call).

### Questions for somebody who has built this before

1. Which model did you end up with for handwriting, and what did it get wrong most often?
2. When it misread something, did it tell you it wasn't sure? If not, how did you catch it?
3. One question to the AI for the whole page, or several: first find the parts, then read each one?
4. How did you make the diagrams: did the AI draw them, or did it say what is in them and your own code drew them? What went wrong?
5. Did you ever get a picture model to draw staves, chord boxes or necks that a musician could trust? Which one?
6. Did people check and correct the result before saving, and would they pay extra for a drawing?
7. What did one page really cost and how long did it take, with second tries and photo clean-up counted?
8. What would you leave out if you started again?
