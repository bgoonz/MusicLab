# Reusability audit

Read-only pass on 4 December 2026. Nothing here was changed in code. Several sessions are already
editing the looper, takes, the fretboard, the Worker, the workshop, and the practice page. Start
these only after those files are free, and re-read the microphone section first: the interface-input
work is already in `apps/web/src/sandbox/looper.ts` and `takes.ts`.

The copies below are places where two bugs can drift apart. One-line helpers (short ids, empty
states, the shared `error` class) are left as they are.

## Already one implementation

These look repeated until you see the shared piece. Leave them.

- Guest and account storage for routines, sessions, the calendar, excerpts, videos, and playlists
  goes through `IndexedDbRecords` and `FirestoreRecords` (`apps/web/src/services/records.ts`,
  `firestore.ts`).
- Tool builds, lesson cleanup, and the planner all go through `ToolGenerator`
  (`apps/web/src/services/generation.ts`). The browser, the local server, and the free Worker call
  the same functions in `@practice-lab/generator`.
- Newline-delimited JSON from those three is read once, in `postStream`.
- Markers on a file and markers on a video share `markerMethods` (`packages/sdk/src/markers.ts`).
- YouTube, TikTok, and Facebook players share `createLoopPlayer` (`apps/sandbox/src/players/loop.ts`).
  Instagram stays separate because that site does not expose play, pause, or seek.
- Confirmations use `useConfirm`. Feedback and the About form both use `ContactForm`.
- The community catalog is one interface with a Firestore implementation and a device implementation.

## Do these when the files are free

### 1. One raw microphone, and one way to load a worklet

The host asks for an unprocessed microphone in five places, with the same three constraints
(`echoCancellation`, `noiseSuppression`, and `autoGainControl` all false):

- `apps/web/src/sandbox/input.ts` (pitch and onset)
- `apps/web/src/sandbox/takes.ts` (`browserTakeEnv`)
- `apps/web/src/sandbox/looper.ts` (`listInputs` and `openMic` — two copies in one file)
- `apps/web/src/audio/AudioPracticePage.tsx`
- `apps/web/src/live/useCall.ts` (adds stereo and 48 kHz on top of the same three)

The sentence "This browser can't use the microphone here." is copied with them. The looper's
`openMic` path already uses a lowercase "this", so the two copies in that file have drifted.

`input.ts` and `looper.ts` also both turn a worklet source string into a blob URL, call
`audioWorklet.addModule`, and revoke the URL in `finally`. The processors stay different. Share
the load, not the processor source.

Put a small host helper next to the sandbox audio code: open the raw mic, explain a missing
`getUserMedia`, stop the tracks, and add a worklet module. Live lessons should call it and then
add `channelCount` and `sampleRate`. The comment that matters stays with the helper: echo
cancellation and noise suppression remove the notes the tools are trying to hear.

### 2. One peak function, and one WAV writer

Loudness bars are computed three times:

- `waveformPeaks` in `apps/web/src/services/takes.ts` (several channels, the louder sample wins,
  no rounding). The media panel, the `/audio` page, and take recording all call it.
- `layerPeaks` in `apps/web/src/sandbox/looper.ts` (one channel, rounded to three decimals).
- `trimPeaks` in `apps/web/src/sandbox/takes.ts` slices off the count-in and then buckets again
  with the same round-to-three-decimals loop.

WAV headers are written twice, byte for byte through the `data` chunk:

- `encodeWav` in `packages/sdk/src/wav.ts` (any channel count; `lab.render` uses it).
- `encodeWav` in `apps/web/src/sandbox/looper.ts` (mono only).

The host must not import `@practice-lab/sdk` itself. That barrel pulls in Tone. `wav.ts` imports
nothing. Export it the way `./analysis` and `./calibration` are already exported, and have the
looper pass a one-channel buffer. Keep the SDK function as the one that clips to −1…1 and writes
16-bit PCM.

Peaks can live beside that, or stay in `services/takes.ts` if the looper is allowed to import it.
Callers that round to three decimals should keep rounding: stored take peaks and looper waveforms
are already in that shape. New takes only; old stored peaks do not need a migration.

### 3. Lessons should use the generic record stores

`LessonRecord` has `id`, `ownerId`, and `updatedAt`, which is what `OwnedRecord` is.
`IndexedDbLessonRepository` (`apps/web/src/services/lessons.ts`) and `FirestoreLessonRepository`
(`apps/web/src/services/firestore.ts`) repeat `list`, `get`, `save`, and `remove` from
`IndexedDbRecords` and `FirestoreRecords`. The only lesson-specific part of storage is
`sortLessons` (newest lesson date first).

Make `LessonRecord` extend `OwnedRecord`, store it with the generic repositories, and sort in
`list`. Leave `applyDigest`, plan items, and the lesson page alone. `firestore.ts` and
`records.ts` were both dirty in the working tree on 4 December; wait until that settles.

Progress, tools, and community stay on their own repositories. Progress is a JSON blob per tool,
tools have versions, and community is public. Those are different shapes.

### 4. One markdown split, with a link policy per caller

Three parsers each split paragraphs, lists, `**bold**`, and `[label](url)`:

| Caller                    | File                                  | Extra rules                                                                                                 |
| ------------------------- | ------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| Page copy (`messages.ts`) | `apps/web/src/app/rich-text.ts`       | Emphasis, `` `code` ``, in-app paths and `http`/`https`. `javascript:` stays text.                          |
| Page help                 | `apps/web/src/help/Answer.tsx`        | `[[show:N]]` buttons. Only a path on this site becomes a link, because a community tool can plant the text. |
| Admin chat                | `apps/web/src/admin/answer-blocks.ts` | Headings and fenced code. Inline bold, code, and links already go through `Text` in `RichText.tsx`.         |

The admin splitter is the closest to a shared block parser. Page help should keep refusing
off-site links, and page copy should keep allowing `http`/`https`. Pass that choice in. Keep
`[[show:N]]` in the help caller only, so a guide cannot grow a "Show me" button by accident.

`openableHref` (`rich-text.ts`) and `isSitePath` (`Answer.tsx`) are the two link checks. They
should stay two policies on one parser, so a third check does not appear the next time a chat
is added.

### 5. One JSON call to the Worker

`postStream` already covers builds, lessons, the planner, page help, and admin chat.
Ordinary JSON is still fetched by hand:

- `GET /free/credits` in both `apps/web/src/app/Credits.tsx` and `services/help.ts` (`fetchCredits`
  keeps only the balance and the credits-per-dollar rate; the credits page wants the whole body)
- `services/billing.ts` (checkout and refund)
- `services/publish-check.ts`
- `services/completion-codes.ts` (this file already has a private `post`)
- `services/admin-chat.ts` (the status `GET`)
- `admin/AdminPage.tsx` (`/free/help/stats`, `/free/budget`, `/free/upstream`)
- `live/useIceServers.ts` (`/free/turn`, twice)

`services/protected-requests.test.ts` checks that money-spending calls send `appCheckHeaders()`.
A helper has to keep that true: App Check on for generate, lesson, plan, help, checkout, refund,
moderate, practice start/finish, admin chat, and turn issuance; off for the public offer and for
reads that only need the ID token. `completion-codes.ts`'s `post` is the shape to grow, with the
streaming path left on `postStream`.

### 6. One local calendar day

`toDateKey` in `apps/web/src/services/calendar.ts` is the local `YYYY-MM-DD` (it subtracts the
timezone offset before `toISOString`). The same offset trick is copied in:

- `today()` in `apps/web/src/services/lessons.ts`
- a file-name date in `apps/web/src/live/LiveRoomPage.tsx`
- a table date in `apps/web/src/admin/AdminPage.tsx`
- `tests/e2e/calendar.spec.ts`

`today()` can be `toDateKey(new Date())`. A copied offset that gets the sign wrong moves a lesson
onto yesterday. `dayKey` in `services/analytics.ts` is UTC on purpose (the counter document is
`analytics/{day}`); leave that one.

### 7. One marker id

`newMarkerId` exists in `packages/sdk/src/markers.ts` (with a `Math.random` fallback where
`crypto.randomUUID` is missing) and again in `apps/web/src/sandbox/markerStore.ts` (crypto only).
Both mint `m` plus 10 characters. `MarkerIdSchema` in `packages/protocol/src/media.ts` is the
real rule (`1–40` of letters, digits, `_`, `-`). One function next to that schema, used by the
tool and the host, keeps a hand-added marker and a tool-added marker in the same shape.

### 8. One count-in on the tool side

`packages/sdk/src/takes.ts` and `packages/sdk/src/looper.ts` each schedule the same count-in:
clamp beats to 0–8, start 0.1 seconds from now, click once per beat, accent the first, and set
`at` to the downbeat after the clicks. A six-line helper in the SDK keeps a looper count-in and
a take count-in on the same beats. The looper's other `at` values (`"bar"`, `"loop"`, a clock
time) stay on the looper.

## Leave these as separate copies

**The local server and the Worker both stream newline-delimited JSON** (`streamRun` in
`apps/server/src/app.ts`, `respond` in `apps/worker/src/app.ts`, and a third loop on
`POST /free/admin/chat`). The Worker loop also holds credit, meters the model, and settles the
ledger. A shared stream helper would have to know about billing or grow a callback the admin
chat does not want. The client already has one reader.

**`/audio` and the media panel both draw a waveform, a loop, and a speed control.** They already
share `clampLoop`, `waveformPeaks`, and `formatTime` from `services/takes.ts`. The pages do
different jobs: `/audio` records takes against a file the person opened; `MediaPanel` is the
player a tool drives, with transpose, focus, a trainer, and markers. `preservePitch` is a
four-line copy (`MediaPanel.tsx` and `AudioPracticePage.tsx`) and can move with the microphone
helper. Merging the two panels would tangle tool commands with the take recorder.

**Workshop generation, lesson cleanup, and the planner** each check the model id, abort the
previous run, show "Starting…", and refresh the free-AI balance. The rest differs: versions and
automatic repair, a digest, or a calendar proposal. A shared preamble is optional. One hook that
also saves tools would be the wrong seam.

**Click sounds** in `PlayRoutinePage.tsx`, `useSharedMetronome.ts`, `AudioPracticePage.tsx`, and
`sandbox/calibration.ts` are different beeps (length, pitch, and volume). `lab.sound.click` is
for tools. Leave the host beeps next to the feature that plays them.

**HTML escaping** is a one-line replace in `apps/web/prerender.ts` (attributes, so quotes too),
`scripts/social-images.ts` (SVG text), `library/standalone-document.ts` (element text), and
`escapeHtml` in the SDK (numeric character references inside a tool). A shared escape that
forgets quotes in a head tag, or escapes them inside SVG text, is worse than four lines.

**Short ids** (`lesson-` plus 12 characters, `routine-`, `post-`, room ids, and so on) differ in
prefix and length because the records differ. A `shortId(prefix, length)` helper saves little
and hides the one line that shows what a record's id looks like.

**Separate IndexedDB databases** for `/audio` takes, tool takes, and lesson recordings are
separate on purpose. Tool takes must not show up as `/audio` takes, and a recording is chunks
plus a header, not one blob.
