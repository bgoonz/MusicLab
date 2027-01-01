# Template round 4: state on 20 December 2026 UTC

Branch `claude/template-refactor-511756`, worktree `.claude/worktrees/fervent-sanderson-6df882`.
`main` at `f7aa7357` is merged in (`52873094`). **Nothing from this branch is live.** Work stopped because
Bryan was at 98% usage and switching accounts. The code is committed and whole, but the phone layouts below are
WIP: 14 phone-fit tests fail.

## Bryan's feedback, word for word (19 December, dictated)

> This chat is for template refactor and trimming again.
>
>
> Okay, for the standard metronome, it's still doing the thing where the page blinks. I hate that. I want that removed from every view possible. Also, they should have some more features that are not hidden under the settings, but generally there. Uh, like, for example, um, Hmm. Uh... I don't know. Uh, for... For the metronome, I think research competitors, right? Find the best metronomes out there and implement those features. Definitely get rid of the flashing thing, make it very easy to use. once again, research competitors. All right, moving on. Timing trainer. I think we should remove this one from the templates altogether. Um, I don't think that's really necessary. Uh, chord play along for chord play along, um, I want there to be like a selector to add the next chord, so rather than having to type in the chord symbols and know the kind of nomenclature for them, you should be able to pick like the root note, the quality, and like extensions. And so you should be able to input the chords that way, but it should be very, like, easy and usable. Um... For groove pads, you should add a setting that lets you choose the number of bars. Um, So you should be able to choose the number of bars in the selection, but other than that, it's good. Um, Loop of passage, I want this to stay in the SDK and in the like YouTube library feature, but I want to lose it from the templates. Uh, looper pedal I want to keep as is, score player, um, I want to do some evaluation on, like, the UI here just isn't good. It should start with just open a score. Um, and your scores. Your scores can include some of the presets, but it shouldn't be the full list, and then they should be able to, like, actually get rid of the your scores, you should be able to click, uh, try a sample, and that should show you a list. Um, of the samples and then the rest of it should just be a place for the musician to click and upload their scores and then it should display their scores. Uh, let's see. When you open one, Um, Let's try hitting, uh, play should not be at the top. It should be near the score itself. Um. Also, the controls are a little too complicated and a little too compact. It should be more intuitive and easier to use. Um, let's move on. Polyrhythm trainer is good, but for all, All of these that, um, require listening to the user clapping or playing their instrument, it should do a test 1st to test the microphone or the headphones, and it shouldn't rely on a human at all, because a human is fallible and might not tap at the right time or, um, sink it correctly. So it, the, regardless of its headphones or just the microphone of the computer or phone, it should have an automatic way to calibrate, and it should do it in the very beginning. It should default to calibrating. Um, other than that, polyrhythm trainer is good. Uh, Rhythm Reader is good. Uh, You should be able to, um, I think for rhythm reader, the settings should be, um, just displayed. They shouldn't be collapsed. Trade force. Um, is good. I think we should keep trade fors, um, I think we shouldn't have multiple modes, like, answer with your own or echo the notes. It should just be Echo of the notes. Answer with your own. Uh Actually, on 2nd thought, let's keep that. Yeah, let's keep that. I think for ones that have very simple settings, the settings should be at the top, but we want it to fit on a single page on mobile. So use that as kind of your litmus test for what settings should be shown and hidden. But for all of these, I want to make them much more explicit and easier to use and intuitive than for ear trainer, um, Intervals is good, chords is good, scales is good. Progressions is weird in the sense that like if you pick jazz... It doesn't really sound like jazz. So I think that's more of a problem of the selection of chord progressions. I think do some online research about the kind of chord progressions and the style of music that's played for each of these styles. You can reduce the list, but get each of them right. Um, then for technique, chord change is, this is good for beginners, but I think we should keep this kind of functionality in the SDK so that users can create one, but I think we should remove this from the templates. Tabriff Trainer. If I pick my own tab, um, I should be able to upload a file much more easily. When I pick my own tab, I can click on, yeah, so this one doesn't work at all, actually. If I like click the notes on the fretboard, it should start creating my tab and it should keep increasing the length as long as I want to. And so I should basically just be able to click the notes and then there should be, I don't think there should be playback. It should just create the, uh, let's see, what happens when I pick start? Um... Okay, so that rhythm does make sense. When I clicked stop, it didn't stop playing right away. It should kill the audio as soon as a user press stops on any tool. Also, yeah, I should be able to take a phrase and I should be able to click on the front board to write my own phrase and it should keep expanding the tab, and I should be able to click on, let's say I have a 0 on the, um, on the A string, right? I should be able to click that and set the length of the note, right? And there should be a clear interface for kind of the rhythm of it, but please don't overcomplicate it on that. Um. For tuner and drone, I think this is good. Let's leave it as is. Uh, vocal warm-ups in your range is good. It's a little too complicated. Can we can we make it a lot more simple while trying to retain most of the functionality? Now, for sight reading, this is good. Um, we should also be able to choose between um, site reading, uh, Hmm. How does this work? So I think we should lose the keyboard because, oh. This is good, but I don't think I want the, uh, keyboard there at all, because you, uh, or I don't know, if this takes into account the rhythm that you play at, lose the keyboard, because the user is not going to be able to play on the keyboard in time. Realistically, if this is just checking that you play the right notes in sequence, then leave the keyboard in. All right, that was played as written. Um, staff reader. That is good. Let's leave it. I think for all of these, I want to think through the settings and remove some. Like, if they're kind of redundant or they don't add that much value and they just add to the confusion, get rid of them, make everything as intuitive as possible. frontboard shapes, let's leave it as it is right now. Key signatures, this is a good one. Let's keep it simple. I think for keyboard shapes, let's lose up one entirely. Of course, for everything that we're losing from the templates, I want to keep them in the SDK so people can create tools that use these. I just don't necessarily want them. Also, for print blank staff paper, um, Let's see, do I want to keep this? Yeah, let's keep it. Um, Random chord progression and rhythm. I want to lose this template entirely. Um, then... Staff writer, I want to lose entirely. And theory, calculator, I want to keep, but I want to do an audit of how accurate and useful this is. So 1st of all, do an audit for accuracy, and then do a 2nd audit for like any functionality that's here, would it actually be useful? Also, like maybe in you have a keyboard mode and a guitar mode and a base mode. Um, so it's not just the keyboard. Um, Uh, And yeah, I think this one is just a little complicated. So if you can find a way to make all of these generally more user-friendly, that would be really awesome.
>
>
>  Make sure to take into account all of this feedback... if some of this feedback is like cross-applicable from one tool to the next tool that you're working on, keep it all in account. So like, even if I gave you guidance that is specific to a tool, if it can be generalized to the tool you're working on, I would say keep it, nothing ridiculous, use your best judgment.

Later the same day: "Sing-Back Intervals and Melodies Can we also get rid of this one?" (Done: off the list,
its functions stay in the SDK.)

"Timing trainer" is `gap-click-ramp`, "Loop of passage" `video-loop-practice`, "chord change"
`chord-change-minute`, "Random chord progression and rhythm" `practice-randomizer`.

## Done per tool

| Tool | What changed |
|---|---|
| Standard Metronome | No flashing anywhere. On the page: pattern, swing, click sound, Go silent, count-in, stop after, speed up. From research on other metronomes |
| Chord Play-Along | Press a note to add the next chord, then its kind, extension and bass note. Type still takes a chart. Band, Show and Loop bars on the page |
| Groove Pads | 1, 2 or 4 bars, one shown at a time, with Follow. Copying a bar and export are in Settings |
| Score Player | Opens on Open a score, Try a sample (a list) and Your scores. Play sits under the music; fewer controls |
| Polyrhythm Trainer, Rhythm Reader | Settings on the page. The automatic sound check runs first when they listen |
| Trade Fours | Three ways kept; every setting at the top; one card says whose turn it is |
| Ear Trainer | Progressions redone: seven styles, each with its own band and five or six progressions |
| Tab Riff Trainer | Write my own works from the fretboard and keeps growing; click a note to set its length; Open a file; Stop is immediate |
| Vocal Warm-Ups | One simple screen, most functions kept |
| Play It as Written | On-screen keys only where order alone is judged, not rhythm |
| Staff Reader, Key Signatures | Kept, with redundant settings removed |
| Theory Calculator | Accuracy and usefulness audits done ([audit](../../investigations/theory-calculator-audit.md)); keyboard, guitar, bass and staff |
| Tuner and Drone, Fretboard Shapes, Staff Paper, Looper | Left as they are |
| Off the list (7) | Timing Trainer, Loop a Passage, Chord Changes, Keyboard Shapes, Random Chord Progression and Rhythm, Staff Writer, Sing-Back. `UNLISTED_TEMPLATES` in `templates/catalog-status.ts`; links, routines, the SDK and the AI builder still use them; copies in `docs/archive/retired-templates/` |
| Every tool that listens | The app plays chirps and measures the delay by itself (`apps/web/src/sandbox/sound-check.ts`); nobody taps |
| Every tool | Stop ends queued and ringing notes at once (`packages/sdk/src/clock.ts`, `samples.ts`) |

Also done: docs, the five languages (0 missing, 0 unused), search text, guides, the daily five (Ear Trainer in
place of Loop a Passage), preview-picture selectors.

## Checked

- Typecheck clean; `vitest run apps/web/src templates packages/sdk/src/ui packages/protocol`: 2,025 passed,
  40 skipped. Both ran before `f7aa7357` was merged.
- Light screenshots at 393 × 659 and 1280 × 800 of the 14 changed tools were taken. The phone ones were looked at;
  the desktop ones were not.
- `phone-fit.spec.ts` was stopped part-way, with 14 failures so far.

## Not checked

Every other browser spec on the final layouts, including the new ones: `sound-check`, `stop-silence`,
`tab-riff-write`, the chord picker tests in `merge-chord-play-along`. Dark mode. Any real phone, microphone or
headphones. Preview pictures are still the old ones. No full suite.

## Left to do

1. Phone layouts (the tool has about 524 px). Past the first screen, in px: Standard Metronome 92,
   Chord Play-Along 11, Polyrhythm Trainer 78, Rhythm Reader 144, Tab Riff Trainer 144, Play It as Written 62
   (Wait for me 120), Key Signatures 28 (its grand staff test fails too), Staff Reader intervals 47, scales 32,
   chords 50. Also `note-reader keeps every desktop control on a phone` fails.
   - On the practice pages of Rhythm Reader, Tab Riff Trainer and Play It as Written, the page's Examples /
     Import / Paste tab bar (`apps/web/src/excerpts/ExcerptPicker.tsx`) takes 94 px above the tool. Idea, not
     started: put it under the tool on phones. Tab Riff has its own Open a file, so it may not need the bar.
   - Metronome: empty space around "BPM counts" and under Play. Polyrhythm: empty space under "Press play".
   - Chord Play-Along: the Show, extension and bass menus are cut off. Idea: "Bass: root", "Bass: D", and two equal
     columns for Band and Show. The bass wording is also in `merge-chord-play-along.spec.ts`.
2. Look at desktop and dark screenshots of every changed tool.
3. Run the changed specs (`git diff main...HEAD --name-only -- tests/e2e`), then fix what they find.
4. New preview pictures: `npx tsx scripts/template-images.ts`, then `npm run card-thumbs`; raise `PREVIEW_REVISION`.
5. Before release, merge `claude/your-tools-in-library` once it is on `main` (it changes the sidebar and Library).
   Song Studio transcription also changes `sheet.ts`, `sheet-timing.ts`, `index.ts` and `REFERENCE.md`.
6. Review the diff, merge, `npm run checks -- release`, rollback row, deploy sandbox, worker and app.
   The release order as last given by the main chat: card fix, page-reload fix, the Library change, then this.

To tell Bryan at release: the old ads landing page (Timing Trainer) is now `noindex`
([A5](../../human-tasks.md#a5)); tools off the list still open from old links.

## Exact next step

Start the two test servers, run
`npx playwright test -c .cache/t4/reuse.config.ts phone-fit` through `scripts/heavy.sh`, and fix item 1 one tool
at a time, starting with the metronome.

The helper files are only in this worktree (git-ignored): `.cache/t4/` (`reuse.config.ts`, `tools.shots.ts`,
`sheet.mjs`, `sandbox-build.sh`; pictures in `.cache/t4/new/`, the part-run log in `.cache/t4/phonefit.log`) and
`apps/web/node_modules/.t4-vite.config.ts`, which should be deleted at the end. Don't rerun `.cache/t4/cpa.py`: later
hand edits are in the template.

```sh
sh .cache/t4/sandbox-build.sh
SANDBOX_ORIGIN=http://127.0.0.1:5392 APP_ORIGINS=http://localhost:5391 SANDBOX_OUT_DIR=dist-e2e-5392 pnpm --filter @practice-lab/sandbox run serve
VITE_SANDBOX_ORIGIN=http://127.0.0.1:5392 VITE_FIREBASE_API_KEY= VITE_FIREBASE_PROJECT_ID= VITE_FIREBASE_APP_ID= pnpm --filter @practice-lab/web run dev --config node_modules/.t4-vite.config.ts --port 5391 --bypass-lock
WHO=x E2E_APP_PORT=5391 E2E_SANDBOX_PORT=5392 scripts/heavy.sh npx playwright test -c .cache/t4/reuse.config.ts phone-fit
```
