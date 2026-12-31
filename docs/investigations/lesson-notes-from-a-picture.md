# Lesson notes from a picture

30 December 2026. Bryan asked for it: share a screenshot or photo of lesson notes on the Lessons page and get a clean,
organized lesson, with diagrams only where they can be right, and perhaps a tidy handwritten look.

**The steps to build it are in [the plan](../plans/lesson-notes-from-a-picture.md)**, put off on 31 December. Where the two differ, the plan is newer.

Research only. Nothing is built, no AI was called for it, and no real person's notes were used. Read against `23e84ac3`; the live site
(`68edb964`) has lesson fixes that weren't on GitHub, so check small details of the lesson code before building.

## Recommendation

**Build it, on the website first, as a reader that shows its doubts.**

1. **One vision model reads and organizes in one step.** It returns data, never a picture. No separate text recognition (OCR) first.
2. **Our code draws and checks the diagrams.** Chord names, chord grids and tab first, then scales on a neck. Staff notation stays a cut-out of the
   original: no model we found numbers for reads it well enough.
3. **The musician checks before saving.** Every doubtful spot shows the original beside it. So does a diagram that fails our own check, even if
   the model said it was sure.
4. **Start the trial with GPT-6.2 Sol, with Claude Sonnet 5.5 as the runner-up.** Both cost about the same, roughly 4 cents for one picture. We found no
   published test of handwritten chord names, grids or tab, so [our own test](#7-how-to-measure-it) decides, not this page.
5. **We don't keep the pictures.** The originals stay on the musician's device, and OpenRouter is asked to use only services that keep nothing.
6. **Handwritten look: yes,** in the free font Shantell Sans, with a plain-text switch.
7. **The iPhone app shows these lessons but doesn't read pictures.** That keeps the decision to leave AI out of the app.

About 9 to 13 working sessions in all; the first useful version is steps 1 to 6 of the [build plan](#build-plan).

## How sure the facts are

- **Read:** the maker's own page or the paper itself was opened, on 30 December: the prices, OpenAI's and Claude's privacy terms, OpenRouter's
  guides and price list, the research papers and the font files. For all five models in the trial, OpenRouter charges the maker's own price.
- **Extract:** only a search tool's summary of the page was seen: Google's Gemini API terms, Mistral's training terms and Apple's rule. **Check these
  again before building.**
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
| Claude Opus 5.5 | $4 / $20 (read) | $0.09 | Finds 8% of notes and rests; 44% error | As Sonnet 5.5 | Trial only, to see what more money buys |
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
for a fixed data shape (`response_format` on [OpenRouter](https://openrouter.ai/docs/guides/features/structured-outputs), read; all five trial models take it), and still check it with zod: it promises the
shape, not the truth. Don't use the Auto picker: choosing a model costs $0.01 to $0.03, about as much as the reading.

## 2. Diagrams

| Kind | Draw it? | With | Our check |
|---|---|---|---|
| Chord names and progressions | **First version** | `chart-font.ts`, the handwritten chord letters of the printed chart | The name can be read as a chord; at most a few per bar |
| Chord grid | **First version** | A small new drawing: the SDK has no chord box, only a whole neck | One fret per string; [`grip`](../../packages/sdk/src/chords/fretting.ts) says a hand can hold it; its notes belong to the chord named above it |
| Tab | **First version** | `<lab-tab>` | Every word is read (see below); strings and frets exist; a hammer-on goes up, a pull-off down |
| Scale on a neck | **Second version** | `<lab-fretboard>` | The marked notes belong to the scale, if one is named |
| Rhythm | Only where note lengths are written out | `<lab-staff>` or `<lab-tab rhythm>` | Each bar adds up to the time signature |
| Short staff notation | **Cut-out only** | The original | None: a wrong note looks as tidy as a right one |
| Anything else (arrows, drawings) | Cut-out only | The original | None |

**Two traps, found by running today's code on made-up notes:**

- **`parseTab` skips what it can't read, silently.** `5@3 77 8@2` gives two notes, not three. The check must compare the number of words in and out.
- **Chord names need a translation first.** `chordParts` reads Cm7, C-7, C°7 and D7(b9), but not Aø7, B♭maj7, C△7 or anything with a real ♭ or ♯.
  `chart-font.ts` already understands those, so share its reading. `chordOf` wants every note of a chord, so a normal D7 grip
  without its fifth gets no name. The check should be: nothing outside the chord, and the third and seventh present.

Musicians also write chords differently by country: in German, H is B and B is B♭; Spanish, French and Portuguese use Do Re Mi. The model
returns the name **as written**; our code translates only when it is certain, and asks otherwise.

**When it isn't sure.** A block is doubtful if the model says so **or** a check fails. Then:

- The cut-out of the original stands beside the text, with a "Check this" mark (words and an icon, not only a color).
- A doubtful diagram isn't drawn as if it were right. The musician sees the cut-out, and can press "Draw it" to correct our version string by string.
- The place on the page comes from the model and may be a little off, so cut 15% wider than asked. One press opens the whole picture.
- "Looks right" clears the mark. A lesson can be saved with marks left; they stay.

## 3. The lesson's structure

Today a lesson has `title`, `summary`, `topics`, `notes` (light Markdown), `transcript` and `plan`. Keep all of them, and add one optional field:

| Field | From a picture |
|---|---|
| `title`, `lessonDate` | As written; the date only if the page has one |
| **`blocks`** (new, at most 120) | The page in reading order: `heading`, `text`, `list`, `chords`, `grid`, `tab`, `scale`, `crop` |
| `notes` | Made **by our code** from the blocks, so search, tool building, older app versions and the plan keep working |
| `transcript` | The same as plain text, so "Redo with AI" works |
| `plan`, `summary`, `topics` | Made afterwards, only when asked, by today's text clean-up, from the **corrected** notes |

Every block has the picture's number, its place on the page, `sure`, and for doubtful ones `doubt` (what is unclear, with other possible readings).

- **Why the plan comes second:** a practice plan made from a misread chord spreads the mistake. It also reuses what is built.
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
- **Staff:** cut-out, as always.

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

## 4. The clean handwritten look

**Shantell Sans** for headings and text. Its even, open letters read well on a phone, it has several weights, and one weight is 46 KB. The
files of 12 fonts were opened and checked:

| Font | Licence | Accents (de, es, fr, pt) | Japanese | Signs |
|---|---|---|---|---|
| **Shantell Sans** | OFL 1.1 | Yes | No | △ → ø ° yes; ♯ ♭ ♮ no |
| Patrick Hand, Kalam, Caveat | OFL 1.1 | Yes | No | ♯ ♭ ♮ △ → no |
| **Klee One** | OFL 1.1 | Yes | Yes, 1.84 MB | ø yes; ♯ ♭ ♮ △ → no |
| Yomogi, Zen Kurenaido | OFL 1.1 | Not compared further | Yes, 1.3 to 1.5 MB | ♯ ♭ ♮ no |

- **No handwritten font we checked has ♯ ♭ ♮.** Chord names use the drawn signs we already have from Petaluma Script (`chart-glyphs.ts`, OFL 1.1). In ordinary text
  those three signs come from the app's usual font.
- **Japanese:** Klee One, cut into small files that load only for the characters used. Until then Japanese shows in the plain font, which is fine.
- **Numbers in chord boxes and tab stay in the plain font.** A 1 that looks like a 7 is a wrong note.
- **Plain text switch** on every such lesson, remembered. Plain from the start when the device asks for more contrast. Text at least 17 px, no slant.
- **It stays real text:** it can be selected, enlarged, searched and read aloud. Each diagram has a spoken version: "A half diminished 7. From the
  lowest string: 5, not played, 5, 5, 4, not played."

## 5. The way through the app

**The same four steps everywhere:** add pictures → read (progress and Cancel) → check the marked spots → save. Then, if wanted, "Make a practice plan".

| Where | Adding a picture |
|---|---|
| Computer | Paste (⌘V or Ctrl V), drop on the page, or choose files |
| Phone website | One "Add a picture" button; the phone itself offers camera or photo library |
| iPhone app | **Not in the app.** It shows the finished lesson, checks included |

- It goes on `/lessons/new`, beside the text box. Most parts exist: `usePromptImages`, the paste and drop handling and the camera button of the tool
  builder. HEIC photos work only where the browser can open them; the message for the others exists.
- **iPhone app:** AI clean-up is hidden there today (`useAiOff`), on Bryan's decision of 6 December not to ship AI building in the app. A lesson read on
  the website arrives through the account. The drawings need no AI and must work offline. Cut-outs aren't there (they stay on the device that
  added them), so a marked spot says "The original is on the device where you added it".
- **What reading pictures in the app would take:** a yes from the musician before anything goes to an outside AI
  ([Apple's rule 5.1.2(i)](https://developer.apple.com/app-store/review/guidelines/), extract), new camera and photo wording (today it says *video*, and that it stays on the
  device), new App Store privacy answers, and a decision on paying. Not now.

## 6. Paying, limits and privacy

**One lesson** (worked out, first try; a second try doubles it):

| | 1 picture | 2 pictures, the usual guess | 4 pictures |
|---|---|---|---|
| GPT-6.2 Sol or Sonnet 5.5 | $0.04 | $0.09 | $0.17 |
| Haiku 5.5 | $0.002 | $0.004 | $0.01 |

- **Credits:** 140 for $1 of AI, so about 12 credits for two pictures. **Own key:** the musician pays OpenRouter directly.
- **Free:** the $30 a month for everybody would be gone after about 340 such lessons, and free tool builds with it. Today's ten free AI requests must
  **not** simply cover pictures. Suggestion: **two free picture lessons per account**, up to four pictures in all, and at most **$5 a month**
  of the $30. That needs a new counter in the database (a small migration). If Haiku passes the test, free could be far more generous.
- **Failures** stay free, as now.

**Limits:** four pictures, 2,000 px, about 900 KB each after shrinking. `/free/lesson` takes 512 KB today and must allow one picture per request. **The Worker is
the risk:** its free plan allows about 10 ms of processor time, and three pictures of 220,000 characters
[already took 9.4 ms](../features/feedback-pictures.md#processor-time). One larger picture per request may not fit, so step 1 measures it. If it doesn't: smaller pictures, or
Cloudflare's paid plan (Bryan's call; price not checked).

**Where the picture lives:** drawn again as a new JPEG in the browser, which removes the location and camera details. Then sent, read, and not kept by our
Worker. Originals and cut-outs stay in the browser on that device, like a lesson's scores, until the lesson or its pictures are deleted. OpenRouter and the
company running the model see the picture. **Send `provider: { zdr: true }`**, which asks OpenRouter to use only services that keep nothing
([guide](https://openrouter.ai/docs/guides/routing/provider-selection), read). [Its list](https://openrouter.ai/api/v1/endpoints/zdr) has all five trial models at the
normal price. One gap: services that keep requests only to stop abuse still count, unless our OpenRouter account is set to "ZDR only".

**Other people's names:** the model replaces private people's names, phone numbers, emails and addresses with `[name]` and so on, and keeps composers, artists
and song titles. This will sometimes miss one, so the check step is also where to look for it. The picture itself still goes to the AI with the names
in it, and the page must say so.

**Orders to the AI hidden in a picture:** treated as lesson material, never as instructions, with today's [material rule](../features/ai-material-rule.md) extended to
pictures. That lowers the risk; it doesn't remove it. What limits the harm: the reader has no tools, its answer must fit the fixed shape, text is
shown as text and never as HTML, nothing runs by itself, and the musician checks before saving.

**Copyright:** a photo of a printed book page can be read too. The lesson is private; keep it out of anything shared or published.

**Privacy words that would change** (all need Bryan's yes):

- *New lesson page:* "the text is sent to…" becomes "the text **and pictures** are sent to…", with "Cover names and numbers you don't want to send."
- *Privacy page:* "AI requests" already names pictures you attach and lesson text. Add: lesson pictures are made smaller first, which removes their location; we
  don't keep them; the original and cut-outs stay on your device.
- *Terms:* the line about private transcripts and notes should say pictures too. *App Store answers:* no change while the app doesn't read pictures.

## 7. How to measure it

**40 pictures made for this**, in `tests/bench/lesson-pictures/`, each with its right answer in the format above:

- 24 handwritten by Bryan and two or three people who agree to it, copying pages we give them, so there are no real notes. Different pens, papers and phones.
- 10 made by a script: typed notes, chat screenshots, printed tab and grids.
- 6 awkward ones: blurred, sideways, a page with no music, names and phone numbers, and two with orders to the AI.
- Together at least 300 chord names, 150 grids and 40 lines of tab, with some in German and Japanese. **10 are kept aside** and used once, at the end.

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

**Cost of the trial:** at most $5 in all (Bryan, 31 December). That means fewer pictures and models than above: 20 pages and four models, about $2.55
expected. [How](../plans/lesson-notes-from-a-picture.md#step-1-the-trial-2-sessions-at-most-5).

## Build plan

One session is a few hours of an agent's work, with its tests. Everything stays behind a staff-only switch until step 7.

| Step | What | Size |
|---|---|---|
| 1 | **Test set and trial:** the format, the checks above as pure code, 20 pictures. Measure the Worker with one large picture. *Stop here if no model passes.* | 2 sessions, at most $5, and about an hour of handwriting |
| 2 | **Chord box:** one small drawing with its spoken text; share the chord-name reading of `chart-font.ts` | 1 |
| 3 | **Show blocks in a lesson:** all kinds, notes made from blocks, the size limit in `firestore.rules`, offline and in the iPhone app | 2 |
| 4 | **Read a picture:** prompt, shape, one retry, Worker route, credits and own key | 2 |
| 5 | **Add and check:** paste, drop, camera, several pictures, the check step, cut-outs kept on the device | 2 to 3 |
| 6 | **Privacy words, then on for staff** | Half |
| 7 | **Free allowance** (migration), five languages, beta for everyone | 1 to 2 |
| 8 | **Handwritten look** with the plain switch; Japanese later | 1 |
| Later | Scales on a neck; reading in the iPhone app; printed staff notation | Not sized |

Step 3 is useful by itself: the same blocks could later come from typed notes.

## Questions for Bryan

1. **May the trial spend AI money, and will you write out about ten pages by hand?** Answered 31 December: at most $5 in all, and not now.
2. **How much is free?** Suggestion: two picture lessons per account and at most $5 a month in all, then credits or an own key. Look again if Haiku passes.
3. **Should originals stay only on the device that added them?** Suggestion: yes. It is the most private and costs nothing. The price: on another device the
   cut-outs are missing.
4. **Handwritten look on from the start for these lessons?** Suggestion: yes, with the plain switch in sight.

Already assumed from your earlier decision: the iPhone app shows these lessons but doesn't read pictures.
