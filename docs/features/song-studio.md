# Song Studio

A tool for learning a song from a recording the musician has: `templates/song-studio.html`. Plan and research:
[docs/plans/song-studio.md](../plans/song-studio.md).

## What it does today

- **One press in.** Open a song opens the file chooser at once; Record yourself starts the microphone and ends in a
  written page; Saved recordings lists the musician's takes, loops and audio in My files. A YouTube link (its sound
  recorded from the tab, kept in memory only) is built but off: the `videoLink` feature waits for Bryan.
- **Listens by itself** (up to the first six minutes): beats and chords first, then every note, each shown as soon
  as it is ready. Either can fail without the other: a hummed tune with no chords is still written down, and chords
  alone still make a chart.
- **The written song**, three views of one score (`lab.notation.songScore`): **Lead sheet** (melody, chords above),
  **Chords** (a jazz chart over slashes), **Full score** (melody and bass in `<lab-sheet>`, to play and loop). Each
  saves as PDF; MusicXML and MIDI too. The first two are drawn by `lab.notation.songChart`
  (`packages/sdk/src/song/chart.ts`), the preview and the PDF from one drawing.
- **Fixes in one press:** Half tempo, Double tempo, Beats in a bar, Bar line earlier or later. A recording can't
  always say these, so the musician does, and the page is written again from the same notes.
- **Song map** (`lab.theory.songMap`): the chords under the playhead and the sections, each with its chord loop and
  numerals. Press a section to loop it. The player's Transpose moves the page and the names.
- **Settings:** title, composer, what was playing, which lines, chord names (C△7 or Cmaj7), paper.
- **Not yet:** separated tracks (Bryan chose a server model; [E27](../human-tasks.md#e27)), lyrics.

Any failure leaves the player working: the tool shows the app's sentence and nothing else stops.

## How accurate

Measured on eight synthetic band songs with known answers (`tests/bench/song/`); figures and history are in the
[plan's findings](../plans/song-studio.md#findings-analysis-on-the-song-bench-16-december-2026). Run
`npx tsx tests/bench/song/report.ts` (add `--notes` through `scripts/heavy.sh` for the score), and
`npx tsx scripts/chord-accuracy.ts --engine features` for the older set of 12 real-instrument recordings.

The written score is measured by a round trip (score, audio, transcription, the same score?) in
`tests/bench/roundtrip/`: `npx tsx tests/bench/roundtrip/report.ts` (silent; seconds once cached). On 17 December,
notes written exactly right (pitch, place and length): 53 % on exact performances, 55 % on human-like ones, and
67 % on written tunes held out from tuning. The pitches of single lines are heard right 96 % of the time. The
misses are nearly all half or double tempo, or a bar line off by beats, which is what the one-press fixes are for.
`learn.ts` fits the weights in `rhythm.ts` from written tunes.

## Tests

`packages/sdk/src/song/*.test.ts`, `tests/bench/roundtrip.test.ts`, `tests/bench/song.test.ts`, `tests/e2e/song-studio.spec.ts`.

## Stems (live 17 December 2026)

With `lab.media.offer({ stems: true })` the player gets an **Instruments** section, closed by default. When the
Worker's public offer says stems are set up (`STEMS_URL` and `STEMS_SECRET`; [E27](../human-tasks.md#e27)) and the
song is audio of at most six and a half minutes, it offers to separate the song: the musician reads that the song
is sent to the separation service and deleted there, and what it costs, and presses the button. **One press does
it** (Bryan, 17 December; [interaction standard](../interaction-standard.md#every-page) rule 9): a press on a
built-in template's own button (Song Studio's Separate the instruments, on its own page) sends the song at once.
The app checks the press was real (`controller.ts` `#pressedInTool`, as for the file chooser); that says a press
happened in the tool, not on which button, so community, AI-built and edited tools (and the Workshop's
`/edit` page) get the player's own button instead (`ToolFrame.tsx`, only where `openTool` is given). The app takes a ticket (`POST /free/stems/ticket`, App Check), posts the file straight to the
service and gets four parts back, kept in the browser's private files under the song's name, size and length, so
the next visit uploads nothing (and works signed out or offline). Until then nothing about stems shows anywhere.

**Who pays** (Bryan, 17 December 2026, [plan](../plans/song-studio.md#decided-stems-behind-credits-bryan-17-december-2026)):

| Who | Free songs | Then |
| --- | --- | --- |
| Signed out | 5 per browser (a random id in localStorage) and per network (IPv4 address or IPv6 /56, 30 days); all signed-out visitors together 30 a day | "Sign in for 10 more" |
| Account | 10, once | 5 cents of credit a song (50,000 micro, a ledger hold `stems:<ticket>`), shown on the button: "Separate for 5 cents" |
| Everyone | 2,000 free songs a month together; 20 songs a day per account, free or paid | Paid songs still go when the free pool is empty |

- `POST /free/stems/status` says what the next song costs (`free` with how many left, `credits` with the price and
  the balance, or `none` with the sentence why); the player shows it beside the button and passes it to the tool as
  `lab.media.stems.message`. The ticket request says what the musician saw (`expect: "credits"` only after the
  price was on screen); the Worker uses a free song first either way and answers 409 `stems_price` rather than
  charge someone who saw "free".
- Each ticket is a row in `stems_uses` (migration 0022: kind visitor/free/paid, hashed browser id and network, never
  the address). The service reports how each spent ticket ended to `POST /stems/settle` (HMAC of the body with
  the stems secret, within 10 minutes; the first report per ticket is kept): separated charges a paid song; not
  separated gives the free try or the credit back. Only the service's report does that, never the browser. A
  repeated report settles a paid hold again from the kept outcome (the ledger charges once), so a charge that failed
  half-way is made on the service's retry. A ticket with no report gives the person's own free try back after 10
  minutes (it was never used, or the report was lost; a paid hold expires uncharged after 15).
- The brakes count every ticket given, whatever came of it: the account's 20 a day, the visitors' 30 a day and
  the monthly pool. So failing on purpose doesn't run the GPU for free, and if the service's reports ever stop
  arriving (an old service, a changed Worker address) the cost stays bounded. The service logs a report the Worker
  refuses. Deploy the service before the Worker when both change.
- The ticket request carries the price the musician saw (`expect: "credits", price`); a higher price today is
  refused (409 `stems_price`), not charged.
- Only a built-in template can start a separation from a press in it, at most one per song the musician opened
  (a song already separated isn't sent again), with the price on the player and in the tool before it. Any
  other tool gets the player's own button, so it can't upload a song or spend credit on a press of its own.
- The limits are Worker settings (`STEMS_VISITOR_FREE`, `STEMS_VISITOR_DAILY`, `STEMS_ACCOUNT_FREE`,
  `STEMS_PRICE_MICRO`, `STEMS_PER_DAY`, `STEMS_MONTHLY_MAX`; `apps/worker/src/config.ts`).

- Code: `apps/web/src/sandbox/stems.ts` (ticket, upload, zip, keeping, mixing), `MediaPanel.tsx` (Instruments),
  `media-transcribe.ts` (one stem for `analyze` and `transcribe`), `apps/worker/src/stems.ts` (who pays),
  `services/stems/app.py`. Tests: `apps/worker/src/app.test.ts` ("Song Studio stems"), `stems.test.ts`,
  `services/stems/test_ticket.py`, and `tests/e2e/song-studio.spec.ts` (one press on the template's page, the
  player's button on `/edit`; they run only with `E2E_FREE_API=https://free.test`, since the test app has no
  Worker address otherwise).
- Playing: the parts at their levels are mixed into one WAV that the player's own element plays; all at full is
  the original file again.
- For tools: `lab.media.stems`, `separate()`, `setStems()`, `transcribe({ stem })`, `analyze({ stem })`;
  `lab.notation.songScore(..., { melodyNotes, bassNotes, drums })`.
- Song Studio writes the melody from the vocals (from the other instruments when nobody sings), the bass from the
  bass, and a drum part from the drums. Chords stay on the whole mix (no gain measured without drums).
- Older phone apps: every field is optional on the wire; they have no stems and behave as before.

**The service** ([E27](../human-tasks.md#e27), [log](../log/2026-12-17-e27-stems.md)). Demucs htdemucs on one T4 GPU
at Modal, app `practice-lab-stems` in Bryan's workspace `bryan-guner`, at
`https://bryan-guner--practice-lab-stems-stems-web.us-east.modal.run/separate` (also `stemsOrigin` in `deploy.json`
and the site's CSP `connect-src`). It scales to zero, waits 30 s after a song for the next one, runs at most two
GPUs, refuses songs over 6.5 min (2 s leeway) or 60 MB, takes each ticket once and keeps nothing. A small CPU
front door (`stems_web`) checks everything first: the ticket's signature and expiry, that it hasn't been spent (a
shared `modal.Dict`, `practice-lab-stems-spent`), the size, that the file is audio and its length (ffprobe). Only then
does it call the GPU (`Stems.run`), so a fake ticket, junk or a song too long never wakes a GPU (checked live: after
five such requests the only container running had no GPU). Big WAVs on slow connections can pass the 150 s limit
(a 58 MB WAV took 128 s from this Mac); the front door then answers "Separating took too long" at 135 s.

- Measured 17 Dec: a 36 s song about 25 s in the app; a 30 s song 15 s warm; a 6.5 min song 121 s from cold
  (Modal's web limit is 150 s); cold start about 11 s. The parts line up with the song to the sample.
- Cost: about half a cent for a short song, about 2 cents for a typical 3 to 4 minute one (GPU time plus the 30 s
  wait); at most about 3 cents for the longest. Modal's Starter plan gives $30 credit a month and the account's spend
  limit is $20 a month, so the service can never cost more than $20 a month out of pocket. `STEMS_MONTHLY_MAX`
  (2,000 free songs) at 2 cents is about $40, inside credit plus limit. Paid songs (5 cents against about 2 of GPU)
  add to Modal's bill too: raise the $20 limit before paid use grows, or separating stops for everyone when it is
  reached.
- Change it: edit `services/stems/app.py`, `modal deploy services/stems/app.py` (the CLI is `~/.local/bin/modal`;
  see [setup](../setup.md#stems-service-modal)). Cost: `modal billing report --for today --show-resources`.
- Turn it off for everyone: `npx wrangler secret delete STEMS_URL` in `apps/worker` (the Worker then offers no stems);
  `modal app stop practice-lab-stems` stops the service itself.
- The shared secret is in Modal (secret `stems`), the Worker (`STEMS_SECRET`) and the Mac's Keychain
  (`practice-lab-stems-secret`), so it can be set again without anyone reading it.
