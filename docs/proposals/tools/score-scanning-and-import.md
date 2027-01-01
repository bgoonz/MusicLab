# Getting written music into Practice Lab

Researched 29 December 2026. Nothing built, installed or measured. This answers rows A32 (photo of a score) and
A34 (MuseScore files) of the [Aria plan](../../plans/songs-and-scores/aria-sheet-music.md), and sections 4 and 6 of
[Notation and scores](../sdk/sdk-notation-and-scores.md).

**Checked** means read in the code or at the source. **Reported** means someone's claim, usually a maker testing
their own work. **Estimate** means worked out here.

## Short answer

1. **Fix the dead end now.** Score Player tells someone with a PDF or photo to get MusicXML, but not how. Say how.
2. **Show PDFs.** A plain page viewer in My files is small, certain to work and has no recognition errors.
3. **Open MIDI files properly.** Most of the parts exist. Only one tool reads MIDI today, and only one line of it.
4. **Run one scan trial on the Mac, with [homr](https://github.com/liebharc/homr).** It is the only open reader
   found that trains on phone photos and publishes a score on them. Its licence now allows closed-source apps.
   Build scanning only if the trial passes.
5. **Don't import MuseScore files.** Keep the export instructions. The one browser converter stopped in January 2023.
6. **Don't use a general AI model to read scores.** The best one tested still got about a quarter wrong.

If scanning is built, plan on the Modal server the app already uses, not a reader inside the phone.

## Decisions for Bryan

| ID | Question | Recommendation | Cost and effort |
|---|---|---|---|
| SC1 | Build a read-only PDF viewer, opened from My files? | **Yes** | S on the website, S more on iPhone. Free. |
| SC2 | Let Score Player and the passage picker open MIDI files, all tracks? | **Yes**, after SC1 | M. Free. |
| SC3 | Run the local scan trial (A32) with homr, and copista as the on-device comparison? | **Yes** | S, plus about an hour of your time taking photos. Free. |
| SC4 | Add Flat's paid scanner to the trial as a yardstick? | **Yes, once** | $9.99 for 30 pages. You make the account. |
| SC5 | Import MuseScore's own files (A34)? | **No** | Saves about M, plus upkeep for each MuseScore version. |

Whether to build scanning is not asked yet. The trial decides what that question looks like.

## What exists today

All Checked in the code on this branch.

| Way in | Reads | Where |
|---|---|---|
| Score Player | MusicXML (`.musicxml`, `.xml`, `.mxl`), every part | [score-player.html](../../../templates/score-player.html) |
| Passage picker (`lab.excerpt`) | MusicXML, Guitar Pro 3 to 8, text tab. One part goes to the tool | [read-score.ts](../../../apps/web/src/excerpts/read-score.ts) |
| Play It as Written | MusicXML, **MIDI** and ABC, as one melody line | [reading/index.ts](../../../packages/sdk/src/reading/index.ts) |
| My files | Keeps PDF, MIDI and score files, and offers them to tools that accept them | [layout.ts](../../../apps/web/src/files/layout.ts), [file-pick.ts](../../../packages/protocol/src/storage/file-pick.ts) |

Four details matter below.

- **A PDF already opens on the website**, but only as "Open in a new tab"
  ([FileList.tsx](../../../apps/web/src/files/FileList.tsx)). In the iPhone app the row offers Share, not a view.
- **Score Player already plays the other parts.** It has a switch per part. "Play with the band" from an imported
  file therefore needs `lab.excerpt.parts[]` only for other tools, not for Score Player.
- **Opening a `.mscz` file explains itself:** "In MuseScore, choose File, Export, MusicXML." That is the right message.
- **There is no note editor**, by decision ([Score Player plan](../../plans/songs-and-scores/score-player.md)). So a wrong note in a scan
  can't be fixed inside Practice Lab. This raises the bar for scanning: a result has to be nearly right as it comes.

[`lab.pdf`](../../../packages/sdk/src/score/pdf.ts) writes PDFs. It cannot read them.

## 1. Reading a photo or PDF into notes

The technical name is optical music recognition (OMR). The usual score is an **error rate** (OMR-NED): the share of
symbols you would have to change. Lower is better, and 0 % is perfect. It depends heavily on the test, so only
compare numbers inside one test.

### No open reader has an independent phone-photo score

This is the most important finding. The published figures use clean pages or flatbed scans.

- homr has a [photo set](https://github.com/liebharc/sheet-music-photos): 119 scanned pages and 31 JPEG photos. Only 7
  pages have an answer checked by a person. The rest are compared with homr's own reading of the clean page.
- homr's training log lists 4.9 % under "SMP", which appears to be that set. If so, it mostly shows how much a photo
  changes homr's answer. It does not show how correct the answer is.
- Copisteria publishes no phone figure. It trains on drawn pages with added blur, warp and noise.

### Two makers disagree about who is better

Both sides tested both programs, and each won its own test (Reported):

| Test | homr | copista-28m | Tested by |
|---|---|---|---|
| Polish piano scans | 48.3 % (version 0.7) | **31.5 %** | Copisteria's maker |
| Polish piano scans | **21.8 %** (newer model) | 26.4 % | homr's maker |
| Sheet Music Benchmark, about 681 pages | **12.3 %** | 16.8 % | homr's maker |
| Song scans, 55 pages | 42.3 % (version 0.7) | **16.9 %** | Copisteria's maker |

The homr versions differ, and the makers prepare the files differently. homr's maker also says that its missing beams
counted against it; beams have since been added. The fair reading is that these two lead the open field, and that
only our own photos can choose between them.

### The options

| Option | Error rate (Reported) | Size | Runs on | Licence: code / model | Kept up? |
|---|---|---|---|---|---|
| **homr** | See above. Trains on phone photos | About 145 MB zipped (Estimate) | Server or computer, Python | AGPL-3.0 with an app exception / CC BY-SA 4.0 | Yes, 19 Dec 2026 |
| **Copisteria**, copista-28m | 5.8 to 31.5 % over five sets | 123 MB | Server or computer, Python | Apache-2.0 / Apache-2.0 | Yes, 6 Dec 2026 |
| **Copisteria**, copista-2m | 8.7 to 34.3 % over the same sets | 16 MB | As above; small enough for a phone | Apache-2.0 / Apache-2.0 | Yes |
| **ScoreScanner** (copista-2m in Swift) | 3.6 % on 75 clean drawn pages, notes only, own scorer | 16 MB notes, 58 MB with text | iPhone, Mac, Android build | **GPL-3.0** / Apache-2.0 for notes | Yes, 20 Dec 2026 |
| **Audiveris** 5.11 | 28.8 to 66.9 % | 78 to 87 MB installer | Desktop, Java | AGPL-3.0 | Yes, release July 2026 |
| **oemer** | 38 % and 77 % on the same small set, by two scorers | Not checked | Computer, Python | MIT | Last change April 2025 |
| **SMT** | 76 % on the first ten benchmark pages | 44 to 86 MB stored | Computer, Python | MIT / MIT | Yes, Sept 2026 |
| **Transcoda** (May 2026) | 42 to 55 %; piano only | 59 million parameters | Computer with GPU | Code not checked / CC BY 4.0 | New |
| **Flat API** | None published | Nothing to download | Flat's servers | Paid service | Yes |

Sources for the figures are the makers' own pages, listed at the end. The oemer and SMT rows come from homr's
maker. Legato 2 publishes better results than Legato but is not released, so it is not an option.

**Not usable as they are.** ScoreScanner's Swift code is GPL-3.0. Putting it in the app would mean offering the app
under the GPL, and App Store terms are widely seen as clashing with it. Its author could grant another licence, but
that needs a request. Running it privately on the Mac for a trial is fine.

**Licence detail on homr (Checked, not legal advice).** Its app permission covers the code in `homr/`. The app must
credit homr on a credits screen, and any changes to homr's code must be published. The model needs credit
too, and changed models must carry the same licence. homr's own FAQ is candid that two things are open: whether
training-data licences carry over to a model, and the non-commercial terms of ImageNet, used for its starting weights.
Practice Lab sells credits, so that second point deserves a look before launch.

### General AI models

OmniScore-Bench (November 2026) tested twelve on reading scores. Error rates:

| Model | Excerpt | Single page | Several pages |
|---|---|---|---|
| GPT-6 Astra | 23.5 % | 26.8 % | 50.6 % |
| GPT-6.1 Sol | 28.0 % | 30.5 % | 55.2 % |
| Claude Opus 5.5 | 46.3 % | 43.5 % | 39.9 % |
| Gemini 4 Argon | 46.2 % | 52.0 % | 88.3 % |

These pages differ from the table above, so the numbers can't be ranked against homr. But one wrong symbol in four is
unusable without an editor. It is also dear: GPT-6 Astra lists at $50 per million output tokens on OpenRouter. A page
of MusicXML at 10,000 to 20,000 tokens would cost about $0.50 to $1.00 (Estimate). Flat is cheaper and made for it.

### Paid services

- **Flat** (Checked, prices today): 30 pages for $9.99, 300 for $49.99, 3,000 for $300. That is 33 to 10 cents a
  page. Packs don't expire. One account may serve all your users, and output may be reused commercially.
  A page takes about 30 seconds. Files are deleted after 30 days, or at once on request. No handwriting, no guitar tab.
- **Soundslice** sells scanning to people, not as an API that we found: 2 pages a month free, 100 pages for $5 a month.
- **PlayScore 2** works on the device and exports MusicXML. Its FAQ limits those files to non-commercial use.

A December 2024 Scoring Notes review tried six commercial apps on three printed pieces, both photographed and as PDFs.
Simple trumpet music photographed well. A dense conductor's score failed from a photo in most of them. No app won.
Expect the same: single lines and plain piano first, dense scores last.

### Where it would run

| Place | Verdict |
|---|---|
| **Modal server** | **Best first build.** [services/transcription](../../../services/transcription/README.md) already has the shape: a signed ticket, a T4 GPU job, nothing kept. homr runs there unchanged. |
| **Inside the browser or app** | Later, if at all. copista-2m is 16 MB, plus a 14.8 MB engine before compression ([ONNX Runtime Web](https://www.npmjs.com/package/onnxruntime-web)). But roughly 200 KB of Python around the model would need rewriting in TypeScript. That is **L**, with a new copy to keep in step. |
| **Native iPhone** | Only with a different licence for ScoreScanner. It would also leave out the website. |

Server cost: at the T4 rate in [human-tasks](../../human-tasks.md), $0.00015 a second, a job of 30 to 60 seconds costs
about half a cent to one cent (Estimate; homr publishes no timing). It would share the $20 Modal limit with
song separation, so it needs its own daily cap.

### The trial

**Question:** can a phone photo of printed music become something you would practise from, without fixing it?

**Pages.** Print six scores from the [bundled library](../../../apps/sandbox/public/scores/CREDITS.md). They are free to
use, and their exact MusicXML is in the repo, so every answer is known. Use only the Mutopia pieces: homr trained on the
OpenScore songs, so those would flatter it. Choose two fiddle or cello lines, the voice and guitar *Stille Nacht*,
Bach's Minuet in A minor and one Invention for piano, and the Mozart quartet as the dense page. Then add two old printed public-domain pages, since
old engraving is harder. Their first eight bars must be typed into MuseScore by hand as the answer.

**Photos.** Bryan takes three of each with an iPhone: flat in daylight, at an angle in lamplight, and curved as if in a
bound book. That is 24 photos. Also save each clean page as a PDF, to separate photo trouble from reading trouble.

**Programs.** homr's current `main`, copista-28m, and ScoreScanner's Mac command line (which shows what a phone could
do). With SC4, also Flat, on the 24 photos only.

**Measure, over the first eight bars of each:**

1. Notes with both the right pitch and the right length, as a share of all the notes. Extra notes count as errors.
2. Whether the number of bars and staves is right.
3. Whether Score Player opens the file, plays it in time and loops the bars.
4. Seconds taken and peak memory.
5. Bryan's verdict after playing along: "I'd practise from this", yes or no.

**Go** if, on the flat and angled photos, one program gets at least 95 % of notes right on the single lines and 90 % on
the two piano pieces, gets the bar count right on those pages, and Bryan says yes to four in five of them.
**Narrow** if only the single lines pass: propose "scan a melody" and nothing else.
**Stop** if the single lines fail. Keep the PDF viewer and point people to other scanners.
**Phone route** only if copista-2m comes within 3 points of the best program.

These limits are a judgement: at 95 %, an eight-bar tune of 40 notes has two wrong.

**Out of scope:** guitar tab, handwriting, chord names, lyrics, and highlighting bars on the original photo.
The highlighting is a good follow-up. ScoreScanner gives a box per bar and homr gives rough note positions.

**Cost:** one session of setup and scoring, about 350 MB of model downloads, Bryan's hour, and no money without SC4.
Use only the pages above, never copyrighted books. Nothing is uploaded unless SC4 is approved.

## 2. MuseScore files

**Recommendation: no.**

- **The format moves.** The MuseScore handbook says its own format "has never been forward compatible": older programs
  can't read newer files. The released 4.7.8 writes format 4.70 and the development version already writes 4.80. MuseScore
  keeps separate readers for 1.14, 2.06, 3.02, 4.00, 4.10, 4.60 and 4.80. We would be signing up for that work.
- **The browser converter is old.** [webmscore](https://www.npmjs.com/package/webmscore) is MuseScore's own engine
  in browser form and can write MusicXML. Its last release was 24 January 2023, built on MuseScore 4.0. Files from today's
  4.7 are newer than it knows. No maintained fork turned up.
- **It is heavy and GPL.** The engine is 9.2 MB (3.0 MB compressed), plus a 4.1 MB data file. MuseScore's engine is GPL.
  Shipping it in a closed app raises the same problem as ScoreScanner.
- **Writing our own reader** is M for simple files and never finished for the rest: repeats, voices and transposing
  instruments are exactly where it would go wrong quietly.
- **The gain is small.** Anyone with a `.mscz` file can open it in MuseScore, which is free, and export in three clicks.

A server running MuseScore itself would read every version, but that is a service to maintain in order to save those
three clicks. Reconsider only if people actually ask. The A34 local conversion trial can be closed without running it:
the date of the converter already answers it.

## 3. PDF viewer first?

**Recommendation: yes.** It is not a small version of scanning. It answers a different need: "my music is a PDF and I
want it beside my practice." It also gives any later scan something to be checked against.

What it gives alone: the page on the stand with the screen kept awake, big tap areas to turn pages, a remembered
page, and a metronome that keeps running. What it can't give: playback, looping, following or marking. Say so on
the page, or people will expect Score Player.

forScore and Newzik already do full PDF libraries with annotations. Don't chase them. No drawing, setlists or cropping
in the first version.

| Where | Use | Why |
|---|---|---|
| Website | [pdf.js](https://github.com/mozilla/pdf.js) 6.5.438, legacy build | Apache-2.0, very active. About **550 KB** compressed (156 KB + 394 KB), loaded only when a PDF opens. |
| iPhone app | Apple's PDFKit in a small plugin | Built into iOS, no download. The app supports iOS 16, while pdf.js lists Safari 18 and later. |

Details for the builder (Checked):

- Many library scans use JBIG2 or JPEG 2000 pictures inside the PDF. pdf.js loads extra decoders for those (about 100 and
  220 KB). The site's security policy does not list WebAssembly, so ship the package's plain-JavaScript fallbacks (about
  130 and 340 KB) or decide on that rule separately. Test with a real old scan.
- pdf.js can run scripts inside PDFs. Leave scripting off and draw pages only, with no forms or live links.
- Draw only the current page and its neighbours. A 200-page book at full size would exhaust a phone.
- Do it in the app, not in a sandboxed tool. The files live there, and tools have no route to the library.

## 4. MIDI files and several parts

What is left is smaller than the docs suggest.

**Already there:** a MIDI reader ([reading/midi.ts](../../../packages/sdk/src/reading/midi.ts)), a score builder that
splits piano notes into two hands ([song/score.ts](../../../packages/sdk/src/song/score.ts)), and a MusicXML writer for
several parts ([song/musicxml.ts](../../../packages/sdk/src/song/musicxml.ts)). Nine pieces in the bundled library
exist as both MIDI and MusicXML, which gives ready-made tests.

**Missing:**

1. The reader keeps one track, one note at a time, on a sixteenth-note grid, so triplets come out wrong. It takes only
   the first tempo, meter and key. A full reader should return every track, with chords, triplets and changes.
2. Score Player and the passage picker don't accept `.mid`.
3. `SongScore` holds one meter and one tempo for the whole song. A piece that changes meter needs that widened, or a
   clear "this file changes meter, which can't be shown yet".
4. `lab.excerpt` still carries one part. Adding `parts[]` lets a tool play the others while you play yours.
5. The clock takes a meter that is "best changed while stopped". Following changes mid-piece is separate clock work.

**The honest limit.** MIDI records keys pressed, not notation. Files exported from a notation program will look good.
Files played live will look messy. Offer a tidy file as a score, and when most notes sit off the grid say so: "This
was played live, so the written rhythm is a guess." MusicXML stays the first recommendation.

**Order:** items 1 to 3 as SC2. Leave item 4 until one named tool needs it, since Score Player already covers playing along.
Finger numbers drawn on the score stay a separate small item.

## 5. Copyright

Practical notes, not legal advice.

**The law is less relaxed than people expect.** US law gives the owner of the music the right to copy it and to adapt it.
We found no general exception for copying a book you own. A personal copy leans on fair use, which is judged case by
case. PlayScore tells its users the same: scanning could break the law "just as it would if you photocopied" the page.

**What others do:**

| Product | Where files go | Who carries the responsibility |
|---|---|---|
| PlayScore 2 | Stay on the device | Site-wide notice that capturing copyrighted music without permission is illegal |
| forScore | Device and your own iCloud; it hosts none of it | The user |
| Flat | Its servers, 30 days | The user is "solely responsible" for clearing rights and covers Flat's claims. Notice address for owners |
| Soundslice | Its servers, in your account | User may not post infringing work. Takedown process; repeat infringers lose accounts |

So the normal pattern is: allow it, say plainly whose responsibility it is, and don't share the result by default.

**What Practice Lab should do:**

1. Keep PDFs, photos and scans on the device. Tool files already stay there
   ([Tool memory](../../features/tools/tool-memory.md)), and My files is a folder on the device.
2. If a server reads the page, hold it in memory for the job only. Never keep it, never train on it.
3. Before the first scan, one line: "Only scan music you have the right to copy." The terms already say "Only add content
   you have the right to use" ([messages.ts](../../../apps/web/src/legal/messages.ts)). Name sheet music there.
4. **No sharing of scans or PDFs** between people, in the Community, lessons or links. This is the step that turns a
   private copy into distribution. If it is ever wanted, first set up a takedown address and register an agent with the US
   Copyright Office ($6), and take advice.
5. Never match a scan to a commercial score or offer someone else's scan of the same page.

## Build plan

| Step | Work and files | Test | Size | Needs |
|---|---|---|---|---|
| 1 | Better words for a PDF or photo in `cantOpen` in [score-player.html](../../../templates/score-player.html): say that scanning apps such as Soundslice or PlayScore 2 can make MusicXML from a page | `tests/e2e/tools/scores/score-player.spec.ts` | S (hours) | Nothing |
| 2 | Website PDF page: new lazy `apps/web/src/files/PdfPage.tsx`, opened from `FileList.tsx`. Page turns by tap, swipe, arrow keys and pedals that send them. Fit to width, last page remembered, [screen kept awake](../../../apps/web/src/sandbox/tool-view/wake-lock.ts) | Browser spec: normal, scanned, 200-page, locked and broken PDFs | S | SC1 |
| 3 | iPhone: PDFKit plugin beside `FileLibraryPlugin.swift` | iOS 16 simulator, then Bryan's phone | S | Step 2, an app release |
| 4 | Metronome on the PDF page | Same spec; follow the [audio gotchas](../../gotchas/README.md) | S | Step 2 |
| 5 | Scan trial above. Report goes back to row A32 | The go and stop limits | S | SC3, Bryan's photos |
| 6 | Full MIDI reader in `packages/sdk/src/reading/`, all tracks, triplets, changes. Keep `parseMidi` working for Play It as Written | Unit tests against the library's MIDI and MusicXML pairs | M with step 7 | SC2 |
| 7 | MIDI to MusicXML for Score Player; `.mid` in the passage picker and `read-score.ts` | Unit tests, Score Player and [excerpt](../../../tests/e2e/tools/scores/excerpts.spec.ts) specs | with step 6 | Step 6 |
| 8 | Only after "Go": `services/scan` on Modal, Worker tickets, daily caps, camera button in Score Player, original beside the result | Trial pages as a benchmark; cap and failure tests | M to L | Step 5 and a new yes |

Step 8 also needs a new camera sentence in the app's `Info.plist`. Today's says the camera is used only for video, and that
the video stays on the device. The privacy page and App Store answers need the same change.

**Only Bryan can:** take the photos, judge the results, buy Flat pages, and check on a real iPhone.

## Costs and risks

- **Money:** steps 1 to 7 cost nothing to run. The trial is free, or $9.99 with Flat. A homr service is about a cent a
  page (Estimate). The same volume through Flat is 10 to 33 cents.
- **Licences:** pdf.js is clean. homr is workable with credit and an unmodified copy. GPL engines are not for the app.
- **Privacy:** a scan service is the first feature here to upload a picture of someone's page. A photo can catch a room or
  a person, so crop first and delete straight after. iOS's document scanner does the crop on the device.
- **Upkeep:** homr's model changed several times in 2026. Pin a version and rerun the trial pages before updating.
- **Trust:** a wrong note is learned. Always label a scan "Read by computer, check against your page" and show the page.

## Still not known

| Question | Smallest test |
|---|---|
| Real accuracy on phone photos, for any program | The trial above. Free. |
| homr's time and memory on a T4 GPU | After "Go": 20 pages on Modal, under 50 cents (Estimate). Stop if a page takes over 60 s. |
| Whether homr's ImageNet starting weights matter for a site that sells credits | Before launch, ask a lawyer. homr's maker asks people not to email licence questions. |
| pdf.js on Safari older than 18 | Open three PDFs in an iOS 16 simulator's browser. If it fails, keep "Open in a new tab" there. |
| How many people have MIDI or MuseScore files | Count, without names, the file endings Score Player refuses, for a month. |

## Sources

All read 29 December 2026.

- homr: [readme](https://github.com/liebharc/homr),
  [benchmarks](https://github.com/liebharc/homr/blob/main/Benchmark.md),
  [app permission](https://github.com/liebharc/homr/blob/main/LICENSE_EXCEPTION.md),
  [licence questions](https://github.com/liebharc/homr/blob/main/LICENSE_FAQ.md),
  [training log](https://github.com/liebharc/homr/blob/main/Training.md),
  [changelog](https://github.com/liebharc/homr/blob/main/Changelog.md),
  [photo set](https://github.com/liebharc/sheet-music-photos)
- Copisteria: [readme and figures](https://github.com/kobimusic/copisteria),
  [small model](https://huggingface.co/kobimusic/copista-2m), [large model](https://huggingface.co/kobimusic/copista-28m)
- [ScoreScanner](https://github.com/hdi200/ScoreScanner) and its
  [own test](https://github.com/hdi200/ScoreScanner/blob/main/tools/eval/README.md)
- [Audiveris](https://github.com/Audiveris/audiveris), [oemer](https://github.com/BreezeWhite/oemer),
  [SMT](https://github.com/antoniorv6/SMT), [Transcoda paper](https://arxiv.org/abs/2605.10835),
  [Legato](https://github.com/guang-yng/legato)
- AI models: [OmniScore-Bench](https://arxiv.org/abs/2611.17870),
  [OpenRouter price list](https://openrouter.ai/api/v1/models)
- Flat: [prices](https://flat.io/developers/docs/api/omr/faq/credits),
  [commercial use and data](https://flat.io/developers/docs/api/omr/faq/legal),
  [limits](https://flat.io/developers/docs/api/omr/faq/limits),
  [quality](https://flat.io/developers/docs/api/omr/faq/quality),
  [terms, sections 10.6, 10.7 and 12](https://help.flat.io/en/policies/terms-of-service-individual)
- Soundslice: [scanner](https://www.soundslice.com/sheet-music-scanner), [plans](https://www.soundslice.com/plans),
  [terms](https://www.soundslice.com/terms/)
- [PlayScore FAQ](https://www.playscore.co/faq/), [forScore privacy](https://forscore.co/privacy/),
  [Scoring Notes review, 10 December 2024](https://www.scoringnotes.com/reviews/scanning-the-current-omr-landscape/)
- MuseScore: [handbook on file versions](https://handbook.musescore.org/3/basics/opensaveexportprint),
  [format number in the code](https://github.com/musescore/MuseScore/blob/main/src/engraving/types/constants.h),
  [webmscore changes](https://cdn.jsdelivr.net/npm/webmscore@1.2.1/CHANGELOG.md)
- pdf.js: [supported browsers](https://github.com/mozilla/pdf.js/wiki/Frequently-Asked-Questions),
  [package](https://www.npmjs.com/package/pdfjs-dist) (sizes measured from the published files)
- [US copyright law, sections 106 and 107](https://www.copyright.gov/title17/92chap1.html),
  [Copyright Office fees](https://www.copyright.gov/about/fees.html),
  [agent directory](https://www.copyright.gov/dmca-directory/)
