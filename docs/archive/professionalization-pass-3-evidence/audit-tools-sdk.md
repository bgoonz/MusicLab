# Audit: tools, SDK and frame (read-only, 12 December 2026)

Repository: `the worktree` (branch `claude/professionalization-part-3-fa9edb`, HEAD `01113582`).
Method: code read with grep/rg/sed only. Nothing was run, built or tested. **Every finding below is "static read; not verified at runtime".** Confidence is per finding (high / med / low). Line numbers are for the files as they are at HEAD.
Read first so as not to repeat: `professional-tool.md` (the bar, the daily five), `listening-bench.md` headings, `friction-review.md`, `session-handoff.md` "Testing" and "App, SDK and tools". Already known and NOT repeated: the clock runs on Tone's transport with default look-ahead; no master limiter (a soft clipper now exists, see Step 4); `lab.mic` takes the default input only; two Resets / mixed verbs / settings open by default / keyboard hints on phones as patterns; the video panel taller than the screen; Staff Reader chords too wide.

Templates (29 files, `templates/*.html`). Title and manifest version:
chord-change-minute "Chord-Change Minute" v7 · chord-play-along "Chord Play-Along" v4 · chord-voicing-lab "Chord Voicing Lab" v2 · chromatic-tuner "Chromatic Tuner" v3 · fretboard-shapes "Fretboard Shapes" v3 · gap-click-ramp "Timing Trainer" v4 · groove-pads "Groove Pads" v3 · interval-ear "Ear Trainer" v7 · intonation-drone "Intonation Drone" v7 · key-signature-reader "Key Signatures: Read and Write" v6 · keyboard-shapes "Keyboard Shapes" v3 · looper "Looper Pedal" v7 · note-reader "Staff Reader" v9 · polyrhythm-trainer "Polyrhythm Trainer" v5 · practice-randomizer "Random Chord Progression and Rhythm" v3 · rhythm-reading "Rhythm Reading" v4 · score-player "Score Player" v6 · sight-reading-listen "Play It as Written" v6 · sing-back "Sing-Back Intervals and Melodies" v2 · spaced-repetition-quiz "Spaced-Repetition Theory Quiz" v5 · staff-paper "Print Blank Staff Paper" v2 · staff-writer "Staff Writer" v4 · standard-metronome "Standard Metronome" v4 · tab-riff-trainer "Tab Riff Trainer" v7 · theory-calculator "Theory Calculator" v1 · trade-fours "Trade Fours" v5 · transcribe-helper "Transcribe by Ear" v5 · video-loop-practice "Video Loop Practice" v4 · vocal-warm-ups "Vocal Warm-Ups in Your Range" v2. (The old Tuner and Long Tones etc. are merged; there is no `lab.progress` in any template: progress and settings go through `lab.save` / `lab.load`.)

---------------------------------------------------------------------------------------------------

## STEP 2. The daily five and the signatures

### 2.1 Standard Metronome (`templates/standard-metronome.html`)

**a. Controls and defaults.** Time signature select (1/4 to 12/8, line 134-147); Subdivision select; five-dot `<lab-beats editable>` (tap a dot: normal > accent > silent, `beats.ts` `nextBeatLevel`); `<lab-tempo clock>` (− / + with hold-repeat, number box, slider, "Tap tempo"); `<lab-play-button clock count-in="0">`; a `Settings` `<details>` (closed): accent first beat, grouping (5/8, 7/8), Pattern (11 presets plus "My pattern"), Swing (Straight / Light / Full), a 16-step "Your pattern" editor (accent/normal/soft/silent, "Save as my pattern"), Click sound (Beep, Wood, Woodblock, Claves, Rim), Flash (Off / First beat / Every beat), Count-in (None, 1, 2 bars), Speed trainer (step, every N bars, up to). Default on open: 100 BPM, 4/4, quarter notes, first beat accented, flash on every beat, no count-in, beep click. First press of Play: audio unlocks, then the first click lands about 50 ms later (`transport.start("+0.05")`, `clock.ts:405`) with status "Bar 1".
**b. Logic.**
- Session counter is never reset: `let startBpm..., reached..., sessionBars = 0;` (line 540-542); the `start` handler resets `startBpm` and `reached` only (872-876). On the second Play the result says e.g. "9 bars of 4/4 at 120 BPM" where 9 includes the first run at another tempo. Stop `report()` fires `if (sessionBars) report();` (959). Conf med-high.
- Count-in clicks ignore the chosen click sound and the bar's pattern: the clock plays them itself with `sound.click(time, { accent: info.beat === 0 })` (`clock.ts:397`), so with Woodblock or Claves chosen the count-in is the default "beep". Conf high.
- Count-in is counted in the first meter in simple beats (`ticksPerBeat`): in 7/8 or 5/8 with groupings it counts the clock beats (eighths), not the 2+2+3 groups. Conf low (not traced further).
- Mid-play meter, subdivision and pattern changes are held to the next downbeat (`held`, 536-607): well handled. Swing change applies at once (766-773), fine.
- Tempo: clamped 20-400 by the clock (`clock.ts:49`) and 20-400 in the tool; NaN ignored (`clock.ts:272`); typing 100.5 rounds to 101 (`tempo.ts:100`); no fractional tempo. Speed trainer stops at `top`, `trainerTempo` clamps (501-504). After a trainer run the tempo snaps back to the start tempo (961-963): by design, but surprising to anyone who wanted to keep the new tempo.
- Tab hidden: the click is scheduled in Tone's transport (worker ticker), so it survives; the flash is a `setTimeout` (866) and the dots use Tone `Draw` (rAF) so they freeze while hidden and catch up on return. Conf med (platform behaviour).
- Fast double press: `clock.start` sets `running = true` before awaiting `sound.unlock()` (`clock.ts:368-378`). A Play, Stop, Play within the unlock await could run `scheduleRange()` and the count-in repeat twice (the second call sees `transport.state === "stopped"` until the +0.05 s start). Conf low.
- Mic: not used. Sample load: Woodblock/Claves/Rim need the drum kit (`useSound`, 691-694, about 619 KB); until loaded the synth "wood" stands in (`sound.ts:752-790`), so the first beats of a fresh page can sound different from the later ones.
- Saved but not restored/applied: all of `preferences()` (670-687) is restored (705-762). The tempo is saved only when stopped, 400 ms after the last change (838-845), so a tempo changed while playing is saved at Stop (965). OK.
**c. Musical.**
- Meters: 1/4, 2/4, 3/4, 4/4, 5/4, 6/4, 3/8, 5/8, 6/8, 7/8, 9/8, 12/8. 6/8, 9/8, 12/8 are compound: the clock beat is a dotted quarter and the tool says "BPM counts dotted quarter notes" (`meterPlan` 281-309; line 153 text). 5/8 and 7/8: the clock beat is an eighth and groupings 2+3, 3+2, 2+2+3, 3+2+2, 2+3+2 are offered. Good.
- Missing meters: 2/2 (cut time), 4/2, 7/4, 8/4, 10/8, 11/8, 15/8 (`SIGNATURES`, 265-278). Cut time and 7/4 are the common gaps. Conf high.
- Subdivisions: beats, eighths, triplets, sixteenths in simple meters; dotted-quarters/eighths/sixteenths in compound; groups/eighths/sixteenths in odd (`subdivisionsFor` 322-343). Quintuplets/septuplets absent.
- Swing: Straight / Light (0.5) / Full triplet: the off-step is delayed by `swing/(3*per)` beat (372), a correct triplet feel at full; only in simple time with even splits.
- Accent pattern editing: present (dots and 16-step editor). Soft level = 0.35 volume (544).
- Tap tempo (`tempo.ts:143-153`): last 8 taps, 2.5 s forget window, mean of gaps, shows from the third tap, no outlier rejection, rounded to integer. Because the window is 2.5 s, any tempo below 24 BPM cannot be tapped (the tool allows 20). Conf high.
- Count-in 0/1/2 bars (select 217-223). Tempo range 20-400. Tempo names (Allegro etc.): absent (`rg -i "allegro|andante|adagio"` finds none in templates or SDK).
**d. Rivals (Pro Metronome, Soundbrenner, Metronome Beats).** Tap tempo: present (basic, above). Subdivisions: present. Accent pattern editing: present (line 183-197). Tempo trainer / auto speed-up: present (225-251). Saved presets / setlists: absent (only one "My pattern" slot, `custom`, 538); a per-tool setup list is planned (professional-tool 3.1). Gap/mute-bars: absent here (lives in Timing Trainer; line 252-255 points to it). Visual beat readable from 2 m: partial (dots 18-34 px, `lab-beats` styles.ts:326-335; whole-card flash 14%/26% accent, 86-91; no big full-screen beat or large display mode yet, plan 2.7). Tempo names: absent. Pedal/headset control: absent (Media Session not used anywhere). Vibration: absent. Conf high.
**e. Accessibility.** Dots are `<button>`s in a `role="group"` with a label (`beats.ts` 100-108), keyboard reachable, with `:focus-visible` outline (styles.ts:337). Beat position has no text alternative except `#status` ("Bar N") which is `role="status"` and rewritten every bar (158, 937-942): a screen reader announces each bar, noisy at high tempo (the SDK's own `announce` doc says not to do this). Conf med. The flash is colour/luminance only, 14%/26% accent tint; default "Every beat" and `prefers-reduced-motion` is not consulted by the tool (`rg reduced-motion standard-metronome.html` is empty; global.css only zeroes CSS animation durations, not this class toggle). At 400 BPM in 4/4 that is 6.7 flashes a second. Conf low-med. Tempo number has `aria-label="Tempo in BPM"`; slider has `aria-valuetext`.
**f. Phone fit.** Mostly fluid: `.meter-row select {flex: 0 1 11rem; min-width: 0}`. Pattern step buttons are 2.25rem (36 px, line 102-107) and wrap; on `pointer: coarse` the SDK lifts every `button` to 44x44 (`styles.ts:630`), so only desktop is under 44. The count-in digit in dots is 11 px (`styles.ts:339`). No fixed widths over 320. Conf med.
**g. Wording.** Button "Play" (default `lab-play-button` label) and "Stop"; vocabulary target is Start/Stop (plan "One vocabulary"). The first line under the dots, "BPM counts quarter notes", is jargon-light. Instructions string is long (manifest line 9) but sits behind help, not before the first control.

### 2.2 Chromatic Tuner (`templates/chromatic-tuner.html`, element `packages/sdk/src/ui/elements/tuner.ts`)

**a.** Buttons "Start listening" (primary, 151) and "Play A4" (154); Instrument select (all of `lab.tuning.instruments`, 24 entries in the manifest incl. guitar tunings, bass, uke, strings, B♭/E♭/F winds); "Hold a note" checkbox with Target note select (E2 to C6) and a held-timer card; `Advanced`: A4 slider 415-466 Hz, "In tune within" 1-25 cents, "Hold: breaks it forgives" 0.1-1 s, "Reset best hold". Default: Chromatic, 440, tolerance 10, hold off. First press of "Start listening": `lab.mic.start()` (browser prompt), button becomes "Stop listening" (376-394); the element's own Start is hidden by CSS (53-55).
**b. Logic.**
- "Breaks the hold forgives" is only applied to silence, not to out-of-tune readings: `} else if (holdStart !== null) { finishHold(); }` (419-421). A single reading outside tolerance ends the hold at once; the grace (`graceMs`, 429) is used only by the 100 ms interval (431-434) when no reading arrives. Conf med.
- "Best" is updated by any hold, even a 0.1 s blip: `if (held > best) { best = held; showBest();` (453-458); the 2 s floor guards only the `holds.push` and the announce. Conf high. It is also saved (`lab.save`) each time.
- Loads 963 KB of "strings" samples on open for a button the player may never press: `lab.sound.load("strings");` (494; `ms-basic/strings` is 962,621 bytes). Conf high.
- `lab.save` on every `input` event of the A4/tolerance/grace sliders (489-492, 484-488) with no debounce, and the frame allows 10 requests a second (`controller.ts:215`, 850-853): a slider drag past 10 events a second rejects with "Too many requests. Try again in a moment." and the promise is not caught (unhandled rejection). The last value may not be saved. Conf med.
- Mic refused: the message is put in `#tuning` and announced (382-386); the page also shows `MicBlocked` (see Step 4). Device unplugged: the app stops the mic with "The microphone was disconnected." (`input.ts:292-294`) and the button flips back via `onChange`. Hidden tab: the pitch worklet keeps running; `setInterval` timers throttle. Hold state is finished on `mic.onChange(false)` (390-393).
- Reference A4 restored and applied (`apply()` sets `lab.tuning.set` and the element's `reference`, 314-330).
**c. Musical.**
- Names are sharps-only: `LETTERS = ["C","C#","D","D#","E","F","F#","G","G#","A","A#","B"]` (`tuning.ts:53-65`) and `noteName` returns `` `${LETTERS[pc]}${octave}` `` for "letter" (160). The tuner shows `C#4`, `A#3` (ASCII "#", set by `tuner.ts:318` `.textContent = note`; the target list converts to ♯ but the readout does not). A B♭ clarinet, an E♭-tuned guitar or a player in a flat key reads "A#" for B♭. `key` is ignored for the letter system. Conf high.
- Reference pitch: A4 slider 415-466 in 1 Hz steps, Advanced. No presets (432, 442, 415 baroque, 392). Partial. Temperaments (equal, just, pythagorean) exist in the element (`tuner.ts` 187-194) but the Chromatic Tuner exposes none. Partial.
- Transposition: `WRITTEN_ABOVE = { C: 0, Bb: 2, Eb: 9, F: 7 }` (230): correct semitone offsets. Target note is written pitch (92-96).
- Cents maths: `centsFromNote(this.#follower.hz, midi, tuning)`; displayed whole cents with true minus (`formatCents`); `inTune` uses unrounded cents vs tolerance (149) while the number shown is rounded, so "In tune" can show with "+10¢" at tolerance 10 or "+11¢" is in tune (rounding). Conf low.
- Needle damping: 3-point median plus one-pole 250 ms filter, snap on a new note, hold-note hysteresis of 8 cents (`tuner-follow.ts` 12-14, 85-95). Present. Pitch must reach clarity 0.85 (`input.ts:356`).
**d. Rivals (TonalEnergy, Peterson/Strobo, insTuner).** Reference pitch: partial (slider). Transposition: present. Strobe / fine view: absent (only the 60 px bar scale and 4-30 s history strip, `tuner.ts:64-71`). Needle damping: present. Note history: present (history strip, default 8 s in this tool, `history="8"`). Temperaments: partial (supported, not exposed). Input level meter: absent in the tool; the app has `LevelMeter.tsx` in settings only. Input choice: absent (`getUserMedia({ audio: rawAudio() })`, `input.ts:260`, default device). Tuning by ear (reference tone): present (Play A4 / open strings, 462-475). Sustained tone length 1.6 s only.
**e. Accessibility.** The needle `.lab-tuner-scale` is `aria-hidden`; the note name, cents and the "Sharp: bring it down / Flat: bring it up / In tune" status are plain text with no `aria-live` or `role="status"` (`tuner.ts:60-63`, 320-324), so a screen reader gets no running readout; only the history strip has an `aria-label` refreshed once a second (275-286) and the hold record is announced. In-tune is not colour alone (text status and ¢ number): good. Buttons and selects are native: keyboard fine. Conf med-high.
**f. Phone fit.** CSS shrinks the note to 2.75rem and the scale to 40 px (109-146); `.hold-row` forced `nowrap` on phones (134-137) with `label { min-width: 0 }`. Hold target select might crush; not measured. History labels, "−50/0/+50" ticks are small.
**g. Wording.** Verb "Start listening" / "Stop listening" (differs from Start/Stop vocabulary). "Hold a note" and "Breaks the hold forgives" are fine; "In tune within ... ¢" mixes symbol and word.

### 2.3 Intonation Drone (`templates/intonation-drone.html`)

**a.** `<lab-play-button play-label="Start drone" stop-label="Stop drone">` (237-241); Note select (12 names), Octave 2-4, Add (root, fifth, major/minor third, octave, major/minor chord), "Long-tone timer" checkbox, "Measure my notes" checkbox (mic) with a "Drone" toggle, tuner and a per-note map table; Advanced: Tone (3 plain + 9 instruments), Volume 5-100%, hold 2-30 s, A4 415-466, Tuning (just / equal / Pythagorean), Move through the keys (fifths, fourths, half step, random) every 10-120 s, Instrument (C/B♭/E♭/F), Note names (letter, fixed do, movable do). Default: A3 220 Hz, triangle tone, 50%, no measuring. First press: drone starts at once (`start()`, 573-593); if "Measure" is on it asks for the mic first.
**b. Logic.**
- "Move through the keys" and the long-tone ring run on `requestAnimationFrame` (`tick`, 613-614), which does not run in a hidden tab or with the phone locked: the drone sounds on but the key never moves and the breathe/hold cycle stops; on return they jump. Conf med-high.
- Prompt says "Press play to start the drone." (242, 684) while the button reads "Start drone" / "Start": verb mismatch.
- `lab.save` is only called from change events (fine), but `volume` has `input` (live) and `change` (save) so OK.
- Stop with measuring: `micOn(false)` is not awaited (line ~602-606), fine. If the mic drops (unplug), the handler sets `$("play").playing = false` then calls `stop()` (706-711); if the play button's setter also emits a `toggle`, `stop()` could run twice and call `report()` twice. Conf low (not traced).
- Retune while sounding glides 0.12 s via `setPitch` and rebuilds the drones when the voice count changes (`retune`, 640-651). Good.
- Restore: `hold`, `reference`, `step`, `stepEvery`, `transpose`, `names` restored; `wave` and `volume` only from `saved` not from a routine preset (by design).
**c. Musical.** Pure ratios from the root at the chosen reference: just third 5/4, minor third 6/5, fifth 3/2; Pythagorean 81/64, 32/27; equal uses `lab.tuning.frequency` (`RATIOS`, 414-417). Correct. Drone root names are a fixed spelling list `C C# D Eb E F F# G Ab A Bb B` (424-437): no G♭, D♭, C♯ vs D♭ choice (the tuner's key maps C♯ to D♭, 441, but the orb says C♯). The map table and the tuner use `lab.tuning.name` (732, 777) which is sharps-only, so a B♭ drone shows "B♭" in the orb and "A#" in the table (tuning.ts:53-65). "Instrument: B♭ ..." changes only the tuner/map display; the orb still shows the concert note, so a trumpet player hears concert A and sees "A" while their written note is B. Conf med. Tolerance for "in tune" in the map is a hard 5 cents (771, 833), unrelated to the tuner's 10.
**d. Rivals (Tonal Energy drone, iDrone, Tanpura apps).** Root + fifth/third/octave/chords: present. Tuning systems: present. Instrument timbres: present. Per-voice volume: partial (added notes fixed at 0.6 of root, 599). Tanpura / pulse / fade-in: absent. Hold last note after stop: absent. Reference pitch: present. Cycle through keys: present (rAF problem above).
**e. Accessibility.** The orb ring is a CSS conic gradient with no text alternative of its progress, but "Hold… 3 / Breathe" is text in `#phase` (not live); `#last` is `role="status"`; measuring results are announced (`lab.announce`, 735). Native controls: keyboard fine. Conf med.
**f. Phone.** `.orb` is fixed 200x200 (fits 320). Settings grid uses `lab-settings` auto columns.
**g. Wording.** "Beating", "pure", "Pythagorean", "Fixed do" are jargon for a beginner but are in the manifest/Advanced. First instruction on screen is one line.

### 2.4 Chord Play-Along (`templates/chord-play-along.html`)

**a.** `<lab-play-button clock count-in="1">`; `<lab-tempo clock min=40 max=280>`; one text box for chords or a chart (`| Dm7 | G7 |`, `[A]` sections, `|: :|` repeats, `1.`/`2.` endings, `%`, `3/4`); Examples select (progressions, charts, vamps); a bar grid (each bar a button; click first and last bar of a hard spot to loop); `Advanced`: loop from/to/times through/tempo add per pass/up to; practice speed 50-100%; Through the keys (4th, half step, whole step, minor 3rd, random); bars per chord; scale display (keyboard, fretboard, pentatonic); the band (groove, comping, bass line, chord sound, bass sound, drum volume, play chords / drums / click). Default: "C G Am F", 90 BPM, pop groove, sustained comping, root bass, 1 bar count-in, no loop. First press: one bar count-in with the next chord shown ("First: C", 1127-1137), then the band.
**b. Logic.**
- Count-in is fixed at one bar: `count-in="1"` on the button (329) and no manifest or Advanced setting for it. Conf high.
- Tempo `change` calls `persist()` with no debounce (1360-1363): holding − or + fires about 25 changes a second (`tempo.ts` hold-to-repeat, 125) and dragging the slider fires one per step; with the 10 requests/second cap the saves are rejected with "Too many requests" (`controller.ts:850-852`) and nothing catches the promise (`lab.save` at 1265). Conf med.
- Clicking a bar or editing Loop from/to while playing runs `clock.setRange()`, which "restarts from the count-in" (`clock.ts:441-447`; 1072-1085). A player trying to tighten a loop mid-song loses their place. Conf high.
- Groove with a different meter picked while playing waits for the end of the bar (`grooveWaiting`, 1019-1030): good.
- Key change on the downbeat of each new time round (`keyShift`, `onBeat` 724-731): chart re-parsed per shift and cached. Random order is reset at each Play.
- Unknown chord symbols are reported ("Not recognized: ..." 787) for plain lists; inside a chart the parser error is shown. Empty box gives "Type some chords" and a one-bar N.C.
- Bass/chords/drums mute lands on the next downbeat. Speed max is 100% (no >100).
- Sample race: the band uses sampled piano, electric bass and drums (about 1.7 + 1.2 + 0.6 MB). Play can start before they arrive and the synth stand-ins play until they do (`sound.ts:437-442`, `samples.ts:133-136`); no "loading" cue. Conf med.
- Hidden tab: transport keeps time; grid highlight (Draw) freezes. 
**c. Musical.** Transposition for key cycling uses `transposeChord` (`patterns.ts:88-103`): `Interval.fromSemitones` spells black-key roots as flats (+1 is the minor 2nd, +6 is a diminished 5th: C goes to D♭, G♭ not F♯) then `Note.simplify`. Acceptable but it never produces F♯/C♯ keys; B♭/E♭ transposing-instrument parts (concert to written) are not offered, only cycling. Conf med. Swing is per groove (0 or 0.5 at 8n, 666-675). Compound feels (6/8, 12/8) only through the "3/4" meter token and grooves; no 6/8 in FEEL (`FEEL` has beats 3 or 4 only). Odd meters in a chart: a `5/4` token sets the meter map.
**d. Rivals (iReal Pro, Band-in-a-Box).** Transposing a chart to a fixed key (e.g. +2 for B♭): absent (only cycling; the text can be edited by hand). Chart editing: partial (a text box; the bar grid is read-only except for loop picking). Key cycling: present. Tempo ramp: present (per loop pass). Count-in: partial (fixed 1 bar). Loop a section: present. Mixer per instrument: partial (drum volume slider only, chords/bass/drums mute; no bass or piano volume). Saved songs list: absent (`progression` single string saved). Import of iReal charts: absent. Chord display from 2 m: 2.75rem on phone, `--lab-readout-size` larger on desktop, "Next:" shown: good.
**e. Accessibility.** The chord readout is explicitly `aria-live="off"` (318) and the bar grid container has an `aria-label` on a plain div; the current bar is a CSS class only (no `aria-current`, 1190); cells are real `<button>`s with chord text. So keyboard users can operate everything but nothing announces the chord changes (arguably right for music). Errors are `role="status"`. Conf med.
**f. Phone.** `#progression:not(:focus)` collapses to one line (`max-height: 46px; white-space: nowrap; overflow: hidden`, 289-292): a long chart hides until tapped; `.grid` 4 columns with `minmax(0,1fr)`; fixed `font-size` on the 4-col grid cells not checked. Conf low-med.
**g. Wording.** "Play" / "Stop"; "Times through", "Add each pass", "Up to" are clear enough. The first screen has the chord box and Examples before Play in the DOM order of the card (Play sits above, good).

### 2.5 Video Loop Practice (`templates/video-loop-practice.html` plus `apps/web/src/sandbox/VideoPanel.tsx`)

**a.** Video link box (auto-loads on paste); "Search YouTube" with a search term box (opens YouTube in a new tab through `lab.openLink`, or shows a copyable link); the app draws the player and its passage, repeat, speed and marker controls under the video; the tool owns "Clean rep (+1)", Undo, "Reset count", a rep goal (default 10) and a speed ladder (YouTube only: 0.5 / 0.6 / 0.75 / 0.85 / 1x, `SPEEDS` 305), "Saved passages" list; Advanced: start, end, pause between repeats (default 1 s), rep goal, starting speed, clean reps per step (default 3), search site (YouTube/TikTok), "Looking for". Default: nothing loaded; message "Paste a video's link to start." First press: none; the transport is the player's. Clean rep is disabled until a video loads (558).
**b. Logic.**
- Ladder climbs only on clean reps, one rung per N reps, never down; speeds above 1x absent. Reset of reps does not reset rung (not traced).
- Space bar counts a clean rep (756-765) while the SDK's global Space shortcut starts/stops the tool's main button: the tool listens on `document` first so it wins when `loaded`; when not loaded Space falls to the SDK.
- Echo-back of the player's range is guarded by `lastRange` (539): good (known).
- Non-controllable sites (Instagram, some TikTok): message tells the player to use the site's own controls and count by hand (535).
- The video player needs the network; offline there is nothing. Local files live in Transcribe by Ear.
**c. Musical.** Pitch is YouTube's own rate handling (preserved by YouTube's player; not under our control). No transposition, no key detection.
**d. Rivals (Amazing Slow Downer, Transcribe!, YouTube loop sites).** Pitch-preserving slow-down for local audio files: present, but in Transcribe by Ear (`MediaPanel.tsx:247`, `el.preservesPitch = true`). A/B markers saved per recording: present (`markerStore.ts:8-12`, `localStorage` key "practice-lab:markers", keyed by file name + size + rounded duration or by site + id, last 200 recordings; device-local, not synced). Nudge (fine +/- 0.1 s): absent (the panel seeks +/-5 s with arrow keys only, `MediaPanel.tsx:608-612`). Auto speed-up per pass: present (ladder here and "Speed up each pass" in Transcribe). Keyboard/pedal control: partial (Space = clean rep; K/Space start/stop do not reach the YouTube player). Playback speed above 1x: absent. Count-in before a repeat: absent (a pause gap only).
**e. Accessibility.** `#message role="status"`, `#site aria-live="polite"` (chips), `aria-keyshortcuts="Space"` on Clean rep. The player is a cross-origin iframe, not under the tool's control. Conf med.
**f. Phone.** The video panel measures the frame and stacks (known). Search row and ladder chips flex; no fixed widths found.
**g. Wording.** No single start/stop verb (the player's own). "Clean rep (+1)", "Mark start / Mark end" are clear; the instruction string in the manifest (line 9) runs several sentences, but it is help text.

### 2.6 Transcribe by Ear (`templates/transcribe-helper.html`, `MediaPanel.tsx`, `mediaGraph.ts`)

**a.** The app's panel opens a local audio/video file (`offer`, drag and drop at `MediaPanel.tsx:501`); the tool draws a 64 px waveform canvas (drag to choose a passage, click to move), markers (named, saved with the recording), a keyboard that lights found notes, Play/Stop (primary "Play"), loop speed 25-100% default 75%, "Speed up each pass" (from/to/step), pause between repeats, Hear Full/Bass/Middle/Treble, Transpose -12..+12, "Guess the notes", "Find the chords" (up to 90 s). First press: Play loops the passage at 75% after the gap.
**b. Logic.**
- Saved data is capped by dropping the oldest recordings beyond 25 (`save()` 46-51) to stay under 100 KB: notes written for older recordings are lost silently. Conf high (design; user-visible only as a loss).
- `trainer()` clamps speed 0.25-2 and step 0.01-0.5 (38-44): good.
- The waveform drag is pointer only (`pointerdown/move/up`, `touch-action: none`); keyboard alternative is markers + the host panel (`ArrowLeft/Right` +/- 5 s).
- The pitch shifter is a two-voice delay-line "Jungle" (`mediaGraph.ts` 29-75): audible warble on sustained notes at +/- several semitones. Conf low (not heard).
- File not remembered across reloads: the tool never receives the file; the app opens a fresh picker each time (markers do survive by key).
**c. Musical.** Transpose in whole semitones only (no cents), no key labels or detected key; chord names follow Transpose.
**d. Rivals (Transcribe!, Amazing Slow Downer, Capo).** Pitch-preserving slow-down: present (`preservesPitch`). A/B markers per recording: present (device-local). Nudge: absent. Auto speed-up per pass: present. Pitch shift: present. EQ focus: present (3 bands). Waveform zoom: absent (fixed 64 px, whole file). Chord guess: present (labelled a first guess). Keyboard/pedal: partial. Export of loops: absent. Spectrum view: absent.
**e. Accessibility.** The waveform wrapper is `role="img"` (257); `#status`, `#chord-status` are `role="status"`; chord changes `role="group" aria-label`. Marker list is real buttons.
**f. Phone.** Dedicated phone block "once a recording is open" (113). Waveform 64 px tall (small as a touch target for drag). 
**g. Wording.** "Play" and "Stop"; "Guess the notes" / "Find the chords" are clear. First sentence of the manifest instructions is long (about 40 words before the first control in the help text).

### 2.7 Looper Pedal (`templates/looper.html`, app side `apps/web/src/sandbox/looper.ts`, `LooperPanel.tsx`)

**a.** One big pedal (aria-label "Record", `data-state`), mode chips (With a click / Free / By sound), tempo number + "Tap tempo", loop length 1/2/4/8/Other bars, "Round to whole bars", transport (Play, Stop, Undo, Redo, Click), per-layer Mute / Volume / Delete with waveform canvases, Half speed, Reverse, "Show the notes", Save as WAV, "Keep as takes", Clear; sources Mic / MIDI / audio file, input device and channel picker, "Check input" meter, Measure timing; Advanced: count-in, headphones, beats per bar (2-7), overdub length, free-loop start, "loop louder", "take the loop out of overdubs", "phone's own echo cancelling", trim. Default: click mode, 2 bars, 90 BPM, count-in on, click on. First press of the pedal: asks for the microphone, one-bar count-in, records, closes the loop by itself and stops; the status line and a "Keys: Space the big button, Enter play/pause" hint (834) explain.
**b. Logic.** The pedal ends a recording on `pointerdown` (known). Pause keeps position (`pausedAt`). Not deeply read (2,813 lines): I did not trace overdub alignment, undo stacks or the free-loop quiet timer. Layers are in memory; "Keep as takes" stores to IndexedDB (limits: 60 takes, 300 MB total, 25 MB each, 10 min, `protocol/takes.ts:11-21`); a reload loses unsaved layers. Conf med (from the manifest/UI, not traced). Tempo 40-240 only; beats per bar 2-7 only (no compound grouping).
**c. Musical.** Round to whole bars is the quantise (one level only); no per-note quantise. Count-in one bar or none (no 2-bar). Half speed halves speed and drops an octave (assumed tape style, not traced). Click honours the user's latency measure via `lab.mic.calibrate` and the output latency (`looper.ts:2542-2555, 2651-2653`).
**d. Rivals (Boss RC, Loopy Pro, Ableton Looper).** Undo/redo: present (823-824). Per-layer volume: present (2273). Save/export: partial (mixed WAV and "keep as takes"; no per-layer stems, no project). Quantise: partial. Count-in: present. Overdub feedback / decay: absent. Multi-track sync of stored loops across sessions: absent. MIDI/foot control: absent in the web tool (Space/Enter only; the proposals list foot-pedal actions as not built). Reverse and half-speed: present (better than basic pedals).
**e. Accessibility.** Pedal button has aria-label; `.beats` and the ring are `aria-hidden` (738, 746); the status line is the text readout (`#status`; `rg` finds 5 live/announce uses). Keys documented in the page. Reduced-motion media query present (253).
**f. Phone.** Many `min-width: 0` and a 44 px rule (591, 633), a bug-hunt note at 630. Fixed widths of 110-190 px for chips and small canvases only. Layer canvases are `width=480 height=72` attributes (2272) scaled by CSS.
**g. Wording.** Verbs: "Record", "Overdub", "Play", "Stop" (pedal says Record/Overdub). "By sound: starts and stops with me", "Free: starts when I play, stops after 5 s of quiet" are the longest labels.

### 2.8 Timing Trainer (`templates/gap-click-ramp.html`, the former gap-click-ramp, offbeat ladder, tempo switch)

**a.** A drill switch (Silent bars / Offbeats / Tempo switch) and per drill: Silent bars: editable beat dots, tempo (40-220), Play, a "Tap the beat (Space)" pad (disabled until playing), verdict, per-beat early/late chart; Advanced: clicks on/off bars, speed-up per cycle, up to, beats in bar 2-7, subdivide, count-in, click sound, "tap or microphone". Defaults: 80 BPM, 2 bars clicks, 2 bars silent, count-in 1 bar, tap. First press of Play: one bar of count-in ("Press play. You get one bar of count-in.", 348), clicks, silence, and the return click, then a verdict "You were rushing by about N ms a beat, and were X ms late when the click came back".
**b. Logic.** Taps are collected with `lab.clock.inputTime()` (785) = `currentTime - (outputLatency || baseLatency || 0)` (`clock.ts:562-568`). Safari has no `outputLatency` (WebKit), so on iPhone/iPad the tap time ignores the real output delay and a Bluetooth headset gives early/late bias of 100-250 ms; there is no manual offset for the tap path. Mic mode uses the app's calibrated latency (`mic.ts:76-98`) but this tool has no "Measure" button (only Looper, Rhythm Reading, Polyrhythm have one). Conf med. Changing "clicks on / silent" bars while playing resets the measuring cycle (`input` handler, 776-780): sensible. Taps while stopped are ignored (786); Space only taps while running (794-806). Modes are three old tools run inside one page with a `lab` wrapper per mode (1372-1440); `start(name)`/`choose(name)` (1538, 1709) switch; not traced for leftover timers, but each mode is given its own timer functions (`setTimeout, setInterval...` params, 556-563) which suggests they are cleared on mode change.
**c. Musical.** Tempo 40-220 only for Silent bars, 40-200 offbeats, 55-185 for Tempo switch: no slow practice below 40. Meter 2-7 simple beats only, no compound (6/8). Offbeat drill uses & / e / a positions (sixteenth feel). Tempo switch: three shuffled tempos spread 5-20 BPM around a target. Count-in 0-2 bars. Verdict maths use `lab.score.drift`.
**d. Rivals (Soundbrenner/Pro Metronome gap click, Tempo Perfect).** Gap-click bars: present (the point of the tool). Measured verdict in ms: present (rare). Count-in: present. Randomised mute: absent (fixed cycle). Latency calibration for taps: absent. Result history over time: partial (this-session summary line only).
**e. Accessibility.** The tap pad is a real `<button>`; verdict `role="status"`; the early/late chart is `aria-hidden` with per-bar `title` (tooltip only), so the numeric verdict text is the alternative. Beat dots as in the metronome.
**f. Phone.** `#drill-switch` is `flex-wrap: nowrap` and 3 buttons; the offbeat division grid is `width: min(100%, 320px)`, 4 columns (216-218). Fine.
**g. Wording.** Pad text "Tap the beat (Space)" is shown on touch phones too (gap-click-ramp.html:355, 718), as are `rhythm-reading.html:502`, `trade-fours.html:294`, `groove-pads.html:314`. Known pattern 10; still present. "Press play." (348) vs a button labelled "Play" with an icon.

### 2.9 Play It as Written (`templates/sight-reading-listen.html`, 2,989 lines)

**a.** A mode switch (Tunes / Wait for me); Tunes: tune select (about 8 folk tunes), Next tune, `<lab-score>`, Start (primary) / Stop, "Hear it"; Wait for me: passage (five-finger, Ode to Joy, a little chorale in G), hand (right/left/both), mode (wait / play in time), tempo, "play the other hand for me", show-the-keys hint; input: microphone, MIDI keyboard, keys on screen; Advanced: timing (with beat / own pace), speed 40-150%, pass mark 50-100%, pitch tolerance (50/35/25 cents), "any octave counts", metronome, from/to bar, "Your own scores" (excerpt file import). Default: Tunes, Ode to Joy, mic, 100%, pass 85%, 50 cents. First press of Start: asks for the microphone, count-in bar, then notes turn green/amber/red.
**b. Logic.** Not traced in depth. Observations: "your tuning was N cents sharp; allowed for" (line 1578-1580) applies an automatic tuning offset. Mic refused: the error box `role="status"` shows the app's wording. With the manifest permissions `["microphone","midi"]` the tool has no `record` and no way to re-listen to the attempt.
**c. Musical.** No transposing-instrument setting: `rg -n "transpos|Bb|lab.tuning"` in this file finds only prose (the file never sets `lab.tuning`), so a B♭ clarinet or E♭ sax player reading written C is matched against concert pitch and marked wrong (the Chromatic Tuner has the setting; this tool does not). Conf med. "Any octave counts" and "another octave counts" options exist (helps voices, low brass). Pitch tolerance down to 25 cents. Built-in material is a handful of beginner tunes plus the user's own excerpt from a score file; no sight-reading generator in this tool (that is Staff Reader / Random tools).
**d. Rivals (Tonestro, Piano Marvel, Yousician, SmartMusic).** Listening and per-note colour: present. Wait mode: present. Own scores: present (excerpt). Transposition: absent. Tempo-slow: present (speed 40%). Accompaniment: partial (other hand). Progress history / levels: partial (best/pass counters per tune, `lab.save` ×9). Count-in: present. Recording the attempt: absent.
**e. Accessibility.** Feedback `role="status"`, `lab.announce` 8 uses; colours green/amber/red are on the notes plus text results; per-note status as text is not exposed (the score is SVG). Conf low-med.
**f. Phone.** Dedicated 520 px rules; the mode switch becomes a "play-copy" on phones (`display: grid` toggles at lines 36-80).
**g. Wording.** "Start" / "Stop"; "Hear it", "Next tune", "Try again" fine. Title "Play It as Written" is a phrase a musician understands.

### 2.10 Tab Riff Trainer (`templates/tab-riff-trainer.html`, `<lab-tab>`, `<lab-note-highway>`, `<lab-fretboard>`)

**a.** Riff select (about 8 originals), "open your own Guitar Pro / MusicXML / text tab", "My own tab" editor (tap the tab, type fret numbers, technique letters H P S B V X M N), Instrument (Guitar, Guitar drop D, Bass), Grid (quarter, eighth, sixteenth, triplet), bars +/-, name and "Save to my riffs"; Start (primary, later "Done" in edit mode), loop (tap a bar, tap another), speed trainer, "Play the riff" on/off. Default: A minor pentatonic box 1, 70 BPM. First press of Start: count-in, then notes fall onto the fretboard while the riff plays.
**b. Logic.** The tool never listens (`rg lab.mic|lab.midi` finds nothing): it is a player/practice display, not a judge. Not traced further; riffs saved with the tool (1365). Fretboard offset `fret + capo()` (1500, 1589).
**c. Musical.** Capo: only from an imported score: `capo: fromScore.capo` (681) and `tab.setAttribute("capo", ...)` (782); no capo control in the UI. Tunings: guitar standard, drop D (`dropd: "D2 A2 D3 G3 B3 E4"`, 670) and bass; no DADGAD, open G/D, half-step-down, 7-string, 5-string bass, or free tuning editor. Tempo 40-240. Triplet grid exists.
**d. Rivals (Guitar Pro, Songsterr, Ultimate Guitar tab player).** Tab view with playhead: present. Loop bars: present. Speed trainer: present. Tuning/capo editor: absent/partial. Tempo below 40%: n/a. Listening and scoring: absent. Export: absent (save to my riffs only).
**e. Accessibility.** `<lab-tab tabindex="0">` with focus ring (61-67), buttons with aria-labels and titles (402-410, 475); the tab is drawn SVG; a text form of the riff exists in "My own tab" field (the `custom` text setting).
**f. Phone.** 0.65rem (10.4 px) fret labels in `.neck-wrap lab-fretboard .lab-fret span` (275); `.riff` is a single column with `minmax(0,1fr)`; `style="min-height: 44px"` on the name input (line ~371).
**g. Wording.** "Start" and "Done"; "Save to my riffs"; "fret@string (string 1 is the highest)" is jargon but in the help of the text setting.

---------------------------------------------------------------------------------------------------

## STEP 3. Other templates (lighter pass; not deep-read unless stated)

All 29 templates call `lab.save` and `lab.load` (verified with rg for both in every file); none uses `lab.progress` (that name does not exist in the SDK). So no template "loses everything on reload"; what differs is what is saved (settings only, bests, spaced-repetition memory, or the user's own content). The ones that do NOT persist their working content: staff-paper (settings only), theory-calculator (saves one object), Chord Voicing Lab (settings), Looper layers (in memory until "Keep as takes").

1. **Chord-Change Minute** v7: primary "Start" then "Stop listening" (mic); Check buttons; timer; saves bests/settings (6 saves). 700 ms await between rounds (`:647`). Stop exists once started (fixes the friction-review item).
2. **Chord Voicing Lab** v2: `lab-play-button` (Play/Stop), "Hear it"; no result-heavy flow; saves settings (1 save). No Stop text of its own (uses the play button).
3. **Fretboard Shapes** v3: two tools in one (Shapes / Find notes); Play, Next, "Name it", "Find it", "Listen", "Show me"; saves via `lab.save(...).catch(() => {})` (swallows save errors); 2,558 lines, not deep-read.
4. **Groove Pads** v3: `lab-play-button clock` (Play/Stop), hidden "Tap the beat (Space)" button (314), "Save MIDI", "Save audio" (export); saves patterns. Not deep-read.
5. **Ear Trainer** v7: four modes (Intervals, Chords, Scales, Progressions); "Start" and "Replay" and "Play"; `auto` next after right answers only (1028: 1500 ms; 1338: 1800 ms). A wrong answer waits for Next. 6 saves, 19 settings.
6. **Key Signatures: Read and Write** v6: "Name the key", "Write the signature", "Challenge", "Check", "Next", "Show me", "Next key"; auto-next after a right answer only (1110). Challenge replaces feedback when it ends (same pattern as Staff Reader).
7. **Keyboard Shapes** v3: Check, Next, "Use a MIDI keyboard" (permission `midi`; Safari has no Web MIDI, message at `input.ts:380-386`); saves via `.catch(() => {})`.
8. **Staff Reader** v9 (4,520 lines): four readers (Notes, Intervals, Scales, Chords), "Race", "Start listening", "Challenge", Next, "Hear it"; auto-next 1400-1600 ms after a RIGHT answer only (2213, 3058, 3966); in Challenge a wrong answer is shown for 1600 ms then auto-advances (2276) and the last answer of a 20-question run is replaced by the result after 700 ms (2274-2275, 2299-2306): the last wrong answer disappears before it can be read. Phone 11 px text at 255.
9. **Polyrhythm Trainer** v5: `lab-play-button` (Play/Stop), two tap buttons "High voice (F)" / "Low voice (J)" (letters shown on phones), "Measure mic timing" (the latency measure); 6 saves; 11 px text at 240. Default listen-first guide.
10. **Random Chord Progression and Rhythm** v3: "Play" (becomes "Stop", 690), Roll, New chords, New rhythm; saves lock settings.
11. **Rhythm Reading** v4: "Start the take" (becomes "Stop", 1105), "New rhythm", pad "Tap the rhythm (Space)", "Measure mic timing", "Hear your timing"; ABC notation; early/late timeline with 0.62rem labels (`.tl-ms`, line 170, under 12 px).
12. **Score Player** v6: `<lab-sheet controls picker wait>`; the only button in the template is "Try a sample score"; the sheet draws its own transport; saves `last` and layout with `.catch(() => {})`. Needs the user's own MusicXML; first screen empty without a score (a sample is offered). Not deep-read.
13. **Sing-Back Intervals and Melodies** v2: "Start", "Done", "Hear it again", "Skip", "Hear me", "Melody, then me"; no Stop for the microphone other than the app's listening pill (no `lab.mic.stop` call in the file); `record` permission; 5 saves.
14. **Spaced-Repetition Theory Quiz** v5: "Start session" / "End session", "Hear it"; save is debounced 1.5 s (434) so a close within 1.5 s loses the last answers. Conf med.
15. **Print Blank Staff Paper** v2: "Save PDF" (export), size buttons; saves options only when not a routine preset (`if (!lab.settings.preset) lab.save`); `.glyph-source` is a 320 px off-screen element (not a layout risk).
16. **Staff Writer** v4: Check, Next, "Show me", "Start over", "Hear mine", "Hear the answer", Challenge, "Read notes instead"; 700 ms auto-next after a right answer in a challenge (1153); the last wrong answer of a limited challenge is overwritten by the verdict in the same tick (1148-1150 then 1297-1299). 
17. **Theory Calculator** v1: "Play together" / "Play one by one" (one-shot), Clear; modes Interval/Chord/Scale/Numeral; a reference tool; 1 save.
18. **Trade Fours** v5: play button labelled Start/Stop (`play-label="Start"`, 283-284), "Tap the rhythm", "Play the notes", pad "Tap (space)" lowercase (294); mic optional; the mic stops with Stop (830). 
19. **Vocal Warm-Ups** v2: "Start" (becomes "Stop", 615 and "Stop listening", 728), "Next ›", "Find my range", "Use this range"; 3 saves of range; timers are `setTimeout` per scheduled note (494) cleared on Stop.

### Table 1: start / stop / next verbs (as written in the file)

| Template | Start | Stop once started | Next / other |
|---|---|---|---|
| Standard Metronome | Play (lab-play-button default) | Stop | Tap tempo |
| Chromatic Tuner | Start listening | Stop listening | Play A4 / Play open strings |
| Intonation Drone | Start drone (Start when measuring) | Stop drone (Stop) | |
| Chord Play-Along | Play | Stop | |
| Video Loop Practice | (player: Load ... video) | player's own | Clean rep (+1), Undo, Reset count |
| Transcribe by Ear | Play | Stop | Guess the notes, Find the chords |
| Looper Pedal | Record (pedal), Play | Stop | Overdub, Undo, Redo, Clear |
| Timing Trainer | Play | Stop | Tap the beat (Space) |
| Play It as Written | Start | Stop | Hear it, Next tune |
| Tab Riff Trainer | Start | Done (edit) / Stop | Save to my riffs |
| Chord-Change Minute | Start | Stop listening | Check |
| Chord Voicing Lab | Play | Stop | Hear it |
| Fretboard Shapes | Play | none seen | Next, Show me |
| Groove Pads | Play | Stop | Tap the beat (Space) |
| Ear Trainer | Start / Play | Stop (2 uses) | Replay |
| Key Signatures | Name the key / Challenge | Challenge toggles | Next, Next key |
| Keyboard Shapes | Play | none | Check, Next |
| Staff Reader | Start listening / Race / Challenge | Stop | Next |
| Polyrhythm Trainer | Play | Stop | Measure mic timing |
| Random Chord Progression and Rhythm | Play | Stop | Roll, New chords |
| Rhythm Reading | Start the take | Stop | New rhythm |
| Score Player | (sheet transport) | (sheet transport) | Try a sample score |
| Sing-Back | Start | none (Done) | Skip, Hear it again |
| Spaced-Repetition Quiz | Start session | End session | Hear it |
| Staff Paper | Save PDF | n/a | |
| Staff Writer | Check | Challenge toggles | Next, Show me |
| Theory Calculator | Play together / Play one by one | n/a | |
| Trade Fours | Start | Stop | Tap (space) |
| Vocal Warm-Ups | Start | Stop / Stop listening | Next › |

Verbs in use: Play, Start, Start listening, Start drone, Start the take, Start session, Record, Roll, Check, Hear it, Replay, Done, End session. The plan's target "Start/Stop, Next, Tap tempo, Tap the beat" is met only by Looper(Stop), Tab Riff, Play It as Written, Trade Fours, Sing-Back (Start).

### Table 2: what is saved

| Group | Templates | Saved with lab.save | Lost on reload |
|---|---|---|---|
| Settings and bests | Metronome, Tuner (+best hold), Drone, Chord Play-Along (chart text, tempo, band), Timing Trainer (all 3 drills), Trade Fours, Polyrhythm, Rhythm Reading, Chord-Change Minute, Vocal Warm-Ups (range), Tab Riff (custom riffs), Looper (preferences), Play It as Written | yes | Metronome run counters, Tuner session "seconds in tune", Looper layers (unless "Keep as takes"), Timing Trainer session chart |
| Content the user made | Transcribe (notes per recording, last 25 files), Video Loop (passages), Staff Writer, Score Player (last score id + layout), Tab Riff, Looper takes (IndexedDB) | yes | The audio/video file itself is never kept (reopen it each time); markers live in localStorage by file key |
| Quizzes and memory | Ear Trainer, Key Signatures, Staff Reader, Staff Writer, Keyboard Shapes, Fretboard Shapes, Spaced-Repetition Quiz | yes (cards, bests, levels) | current question |
| Reference tools | Theory Calculator, Chord Voicing Lab, Staff Paper | settings only | working content |

---------------------------------------------------------------------------------------------------

## STEP 4. SDK and frame

### 4.1 Audio engine

- **Scheduling.** Tone.js Transport on a Tone Context created with `latencyHint: "interactive"` (`sound-recovery.ts:69`); beats are `transport.scheduleRepeat` callbacks (`clock.ts:117-129`) handed the audio `time`; sounds more than 0.15 s ahead are held in a cancelable queue and reach Web Audio about 0.1 s before they are due (`cancelable.ts`; handoff note). Timer source is Tone's default ticker, a worker (`lab-standalone.js` shows a worker timer; not verified in the module build). No AudioWorklet drives the clock (`rg audioWorklet` in the SDK: none; worklets only in the mic (`raw-mic.ts:46`, `input.ts:253`) and the looper path).
- **Suspended / interrupted.** Handled: `audio-session.ts:96` listens for `statechange` and resumes on "interrupted"/"suspended"; `sound-recovery.ts` replaces a context that won't resume and the clock `rebind()` carries tempo/meter/callbacks over and restarts a playing clock from the top (`clock.ts:624-659`); `index.ts:735-753` resumes on every pointer/key and on `visibilitychange`/`pageshow`; the app shows an "Interrupted" note when the phone took the sound (`Interrupted.tsx`, native only).
- **Sample-rate change / output-device change.** Absent: `rg devicechange` finds it only in the live-lesson hook (`live/useCall.ts:408`), none in the SDK or sandbox. Plugging in Bluetooth headphones mid-play changes `outputLatency` but nothing re-reads it except `inputTime()`; no `AudioContext.setSinkId`/`sinkchange` use. Conf med-high.
- **Visual sync.** `info.ui(update)` is `draw.schedule(update, time)` (`clock.ts:184-186`): the visual fires at the audio time, not time plus `outputLatency`, so on a Bluetooth or USB output with 100-250 ms of latency the flash/dot leads the click. `outputLatency` is used only for tap input (`clock.ts:562-568`), mic timing (`input/time.ts:22,48`) and the looper (`looper.ts:2542-2555, 2651`). Conf med.
- **Limiter.** Not a limiter/compressor: a soft clipper (tanh curve, knee 0.8, ceiling 0.995) sits after the master volume (`sound.ts:215-260`, comment about Improv Jam reaching 1.37). Click, band and drone all play through the master (`master()` 286-293) so the sum is rounded off, not limited: a loud sum is distorted rather than turned down. Present (clipper), limiter absent.
- **Latency calibration.** The musician can run "Measure" in Looper, Rhythm Reading and Polyrhythm Trainer (the app's `MicTiming.tsx`, `calibration.ts`, `lab.mic.calibrate`); the result (`inputLatencyMs`) is subtracted from every mic pitch/onset time (`mic.ts` 76-98) so any tool using `lab.mic` benefits. Tap/key input paths (Timing Trainer, Trade Fours, Rhythm Reading taps) use `inputTime()` only (output latency, 0 on Safari) with no manual offset.

### 4.2 Microphone

- **Constraints, exact:** `export const RAW_AUDIO = Object.freeze({ echoCancellation: false, noiseSuppression: false, autoGainControl: false });` (`apps/web/src/services/raw-mic.ts:8-12`), used as `devices.getUserMedia({ audio: rawAudio() })` for tools (`sandbox/input.ts:260`) and with `deviceId`/`channelCount` for record inputs (`record-input.ts:75, 101`). Good: all three off. The looper deliberately can turn the system's echo cancelling on (`looper.html` "system" setting; `protocol/looper.ts:98`).
- **Device choice.** Tuner/`lab.mic` and Tuner-like tools: default device only (`input.ts:260`, no `deviceId`). Looper and takes: a device and channel picker (`RecordInputPicker.tsx`, `listRecordInputs` `record-input.ts:170-200`).
- **Sample rate.** Uses the context's rate: `new AudioContext({ latencyHint: "interactive" })` (`input.ts:274`) with `context.sampleRate` into `detectPitch`; chord spectrum uses `fftSize` 16384 above 60 kHz else 8192 (299). No explicit rate constraint, so Bluetooth headsets that drop the phone to 8-16 kHz (HFP) reduce pitch range silently. Conf low.
- **Unplugged:** `track.addEventListener("ended")` stops the mic with "The microphone was disconnected." (`input.ts:292-294`); no auto-resume.
- **Level:** `level` events (RMS x4, `input.ts` 351) shown in `LevelMeter.tsx` under settings (Bryan: meters live in settings).
- **Permission denied:** `MicBlocked.tsx` plus `micBlockedText` (`mic-access.ts:58-62`): "Microphone access was blocked. To turn it back on, open the site settings (the icon left of the address) and allow the microphone, then try again." Native: a button opens Settings. Good. "No microphone was found", "in use by another app" texts exist (`mic-access.ts` 64-83).
- **Pitch gate:** clarity must be 0.85 (`input.ts:356`), hard-coded.
- The simulator note and mic tests are documented (handoff).

### 4.3 MIDI

- Web MIDI via `navigator.requestMIDIAccess()` for all inputs, hot-plug attach on `statechange` (`input.ts:377-426`), device names reported (`midi-inputs`), `generation` guards for stop during the prompt.
- Messages: only note on/off are parsed (`analysis.ts:253-262`: `if (data.length < 3) return null; ... if (status !== 0x90 && status !== 0x80) return null;`). Sustain pedal (CC 64), pitch bend, program change, mod wheel and 2-byte messages are dropped; velocity is passed (0-1). Note-offs from channel-wide "all notes off" (CC 123) are not handled, so a held-note set can stick. Conf med-high.
- Browsers: Chrome, Edge (desktop and Android). Where absent, the page throws: "This browser doesn't support MIDI keyboards. Try Chrome or Edge." (`input.ts:380-384`). On iPhone and iPad every browser is WebKit, so the advice is wrong there; in the iPhone app it says MIDI "doesn't work in the app yet" (`input.ts:381-383`). The tool sees a rejected `lab.midi.start()` with that message. Conf high.

### 4.4 Samples

- Loading: on demand per instrument or kit (`library.load(name)`, `sound.ts:441,736,773,959,1051`), whole instrument at once, with the synth stand-in sounding until the buffers decode (`synthVoice(STAND_IN[name])`, 442). A failed fetch is swallowed: `.catch(() => null)` (`samples.ts:136, 169, 202, 232`) and the buffer cache entry is deleted on failure (`samples.ts:269`) so a later call retries. The musician is never told; the tool keeps the stand-in. A decode error behaves the same. Conf high.
- MP3 lead-in is trimmed (`samples.ts:41-52`).
- Headers (`apps/sandbox/headers.mjs`): `/sounds/*` `Cache-Control: public, max-age=604800` (155), `/assets/*` immutable one year (152-154), `run.html` `no-store` (document headers). No service worker and no `stale-while-revalidate` for sounds, so a sample is re-validated after 7 days and the web app has no offline mode (the iOS/Android apps bundle the sandbox, `offline-sandbox.ts`).
- Total bytes a first Play needs (estimate from `stat` byte counts on disk, MP3, `apps/sandbox/public/sounds/ms-basic`; add about 23 KB for `manifest.json` and a few KB of grooves/comping): piano 1,722,520; electric-bass 1,215,024; drums 619,159; strings 962,621; cello 628,251; organ 888,699; grooves 36,559; comping 10,053; bass-phrases 169,861.

| Tool | First Play loads (estimate) |
|---|---|
| Standard Metronome (beep) | about 0 (synth); Woodblock/Claves/Rim about 0.62 MB drums |
| Chromatic Tuner | about 0.96 MB strings at page open, before any press (line 494) |
| Intonation Drone (triangle) | about 0; Strings/Organ/Cello about 0.9-1.0 / 0.9 / 0.6 MB |
| Chord Play-Along (default pop, roots) | about 3.6 MB: piano 1.72 + electric bass 1.22 + drums 0.62 + grooves/comping 0.05; walking bass adds 0.17 |
| Video Loop Practice | none (player is YouTube's) |
| Transcribe by Ear | none (user's file); Guess/Find chords add a Basic Pitch model (`apps/web/public/models`, size not measured) |
| Looper | click only; the loop uses the user's recording |
| Timing Trainer | beep: 0; sampled sounds 0.62 MB drums |
| Play It as Written | piano sample for "Hear it" and the accompaniment (about 1.7 MB) |
| Tab Riff Trainer | a guitar or bass sample set, not measured (electric-guitar about 1.5 MB on disk by `du`) |

### 4.5 Persistence

- `lab.save` / `lab.load` (`index.ts:615-627`): JSON, at most 100,000 bytes (`LIMITS.stateBytes`, `protocol/manifest.ts:42`), request `storage.save` to the app. Guest: `localStorage` under `practice-lab:progress:<toolId>` (`services/progress.ts:15-28`); signed in: Firestore with a device copy and background sync (`offline-progress.ts`, doc comment 1-10). `setItem` is not wrapped (`progress.ts:27-29`), so a full or blocked store makes `lab.save` reject ("Storage failed." from `controller.ts:1196-1200`); most templates do not catch it.
- Markers: `localStorage` "practice-lab:markers", 200 recordings (`markerStore.ts:11-12`), on this device only. Takes: IndexedDB, device only, 60 takes, 300 MB total, 25 MB each, 10 min (`protocol/takes.ts:11-21`). No `navigator.storage.persist()` or `estimate()` anywhere (`rg storage.persist` empty), so Safari's 7-day cap on script-written storage for sites not added to the Home Screen and low-disk eviction can delete takes and guest progress. Conf high that nothing requests persistence; the Safari rule itself is platform knowledge.
- Synced for signed-in users: tool progress (Firestore), tools, routines, sessions, profile settings (`firestore.ts`). Silently not synced: takes, markers, Looper layers, the audio files, the tuner/looper input choice.
- Request budget: every tool-to-app request shares 10 a second (`controller.ts:215, 594-600, 850-853`), including `lab.save`.

### 4.6 Protocol robustness

- Origin/identity: the sandbox accepts messages only from `window.parent` and an allowed origin, and after `init` only the first host origin (`run.ts` 328-335). The page accepts only the iframe's `contentWindow` as source and requires `event.origin === "null"` (the sandbox is opaque), halting with "The sandbox is not isolated" otherwise (`controller.ts:625-646`). Messages are Zod-checked both ways (`HostToSandboxSchema`, `SandboxToHostSchema`); malformed ones are counted and ignored (648-660).
- Unknown message types fall through the switch: ignored. Version skew: `ready` carries `sdkVersion`; the app answers `init` with the tool; older apps with newer templates are guarded by "From an app older than 10 December 2026 there's no brightness" style optional fields (`mic.ts:90-92`). `protocol/app-1.0.test.ts` and a frozen fixture exist.
- Floods: tool-to-page budget 300 messages a second, 10 requests a second (`controller.ts:215-218, 602-620`); lifecycle messages (`ready`, `loaded`, `pong`) bypass the budget; console 60/s (`run.ts:119-128`); results throttled to one per 250 ms (`run.ts:263-274`).
- Timeouts: default request 10 s; `input.start` 60 s; `latency.calibrate` 60 s; `file.export`, `takes`, `looper` 600 s (`request-timeouts.ts`). Responses for unknown ids are dropped.
- No "ready": boot timeout 15 s then status "unavailable" (`controller.ts:273, 296-305`), on the website with a developer message: ``The sandbox at ${sandboxOrigin} did not start. Is it running (npm run dev)?`` shown in the failure box (`ToolFrame.tsx:625-626` sets it, the box renders near line 1175). Conf high.
- Watchdog: ping every 1 s; no pong for 4 s halts the tool ("The tool stopped responding for over 4 seconds and was stopped", `controller.ts:272, 566-590`); host-busy time is forgiven (574-581). A tool that blocks its own thread over 4 s (a large decode in the frame) is killed. Conf med.

### 4.7 Error surfaces

- Load throw: `activateScripts` is wrapped (`run.ts:308-312`) and sends `{type:"error", source:"load"}`; `loaded` is sent regardless. Later throws and unhandled rejections are forwarded as `error` events (`run.ts:131-155`). On the page these only count `tool_error` and feed `noteToolError` for the AI helper (`ToolFrame.tsx:600-621`); the musician sees nothing unless the tool halts. The failure screen with "Restart tool" exists only for `unresponsive`, `navigated`, `unavailable` (`FAILURE_TITLES`, 160-164; 1175-1190). A tool that throws at load or later and leaves a half-built screen has no message and no reload button other than the tool bar's Reset (which clears saved progress and asks first). Conf high.
- Sound that did not start is counted (`sound_not_started`) and the app tells the tool; the musician-visible cue is not traced.

### 4.8 Web platform features

| Feature | Status | Evidence |
|---|---|---|
| Web app manifest, installable | partial | `apps/web/public/site.webmanifest` (name, 192/512 icons, `display: standalone`, theme colours; no `id`, `scope`, `shortcuts`, maskable icons or screenshots); linked at `index.html:11` |
| Service worker / offline | absent on the web | `rg serviceWorker` empty; the native apps bundle the sandbox (`offline-sandbox.ts`) |
| Media Session (headset/lock-screen controls) | absent | `rg mediaSession` empty |
| Screen Wake Lock | present for tools and the live room | `sandbox/wake-lock.ts` (Wake Lock API, native hook for the iPhone app), used in `ToolFrame.tsx:285`, `LiveRoomPage.tsx:308` |
| AudioWorklet | partial | only the mic (`raw-mic.ts:46`, `input.ts:253`) and looper; the clock/click is the Tone transport |
| `navigator.audioSession` | present | `sdk/audio-session.ts` (type set for playback / play-and-record; resume on interruption), `services/audio-session.ts` |
| Web Share | partial | `PageShare.tsx:150,195` only (page share; not for scores/loops) |
| File System Access / drag-and-drop file open | partial | drop on the media panel (`MediaPanel.tsx:501`) and `<input type="file">` pickers; no `showOpenFilePicker`/`showSaveFilePicker` |
| Clipboard | partial | `writeText` in a few places (video tool copy, settings link) |
| Fullscreen | present | `full-page.tsx:44-49` |
| Vibration | absent | `rg vibrate` empty (proposal "haptics" not built) |
| Gamepad / HID / Bluetooth pedals | absent | rg empty; Permissions-Policy in `headers.mjs` blocks `hid`, `bluetooth`, `usb`, `serial` in the sandbox; pedals that send keys work through Space/K/1-9 (`ui/keys.ts`, `page-keys.ts`) |
| Keyboard shortcut help overlay | absent | shortcuts exist (K, Space, 1-9, piano keys) but only `aria-keyshortcuts` on the play button and one-off hints in tools |
| `prefers-reduced-motion` | partial | `global.css:1675,1914` and a few modules; the SDK stylesheet covers four transitions (`styles.ts:236,519,548,835`); the metronome flash and beat dots are not covered |
| `prefers-contrast`, `forced-colors` | absent | `rg` empty in app, SDK and templates |
| Print styles | absent | `rg "@media print"` empty (Staff Paper makes a PDF through `lab.pdf` instead) |
| Page Visibility | partial | audio resume on `visibilitychange` (`index.ts:753`); wake lock re-request on return; tool UI timers using rAF stall (Drone) |
| MIDI | partial | Chromium only, notes only (4.3) |
| Speech/other | n/a | `SpeechRecognition` only in the live room (`useTranscriber.ts`) |

---------------------------------------------------------------------------------------------------

## CONSOLIDATED FINDINGS

Format: ID, `file:line`, quoted evidence, confidence. All "static read; not verified at runtime".

### Bug
- **B1** `templates/chromatic-tuner.html:419-421` `} else if (holdStart !== null) { finishHold(); }`: the "Breaks the hold forgives" grace applies only to silence; one out-of-tolerance reading ends the hold. Conf med.
- **B2** `templates/chromatic-tuner.html:453-454` `if (held > best) { best = held; showBest();`: "Best" takes a 0.1 s blip (the 2 s floor guards only the record list) and saves it. Conf high.
- **B3** `templates/standard-metronome.html:540-542` `let startBpm = lab.clock.bpm, reached = startBpm, sessionBars = 0;` with the start handler (872-876) resetting only two of the three: result text mixes runs at different tempos. Conf med-high.
- **B4** `packages/sdk/src/clock.ts:397` `if (info.countingIn) sound.click(time, { accent: info.beat === 0 });`: the count-in ignores the tool's chosen click sound (Metronome, Timing Trainer, Chord Play-Along). Conf high.
- **B5** `templates/chord-play-along.html:1360-1363` and `templates/chromatic-tuner.html:489-492`: `lab.save` per tempo/slider event with no debounce versus `const MAX_REQUESTS_PER_SECOND = 10;` (`controller.ts:215`, 850-852): "Too many requests", uncaught rejection, last value may be unsaved. Conf med.
- **B6** `templates/intonation-drone.html:613-614` `function tick(now) { frame = requestAnimationFrame(tick);`: "Move through the keys" and the long-tone cycle stop in a hidden tab or locked phone while the drone keeps sounding. Conf med-high.
- **B7** `templates/staff-writer.html:1149-1151` then `1297-1299`: the last wrong answer's explanation is replaced in the same tick by the challenge verdict; same pattern `templates/note-reader.html:2274-2275` + `2299-2306` (700 ms). Conf high.
- **B8** `templates/chord-play-along.html:1072-1085` + `packages/sdk/src/clock.ts:441-447` `if (running) { clock.stop(); void clock.start(lastStart); }`: clicking a bar or editing a loop box mid-song restarts from the count-in. Conf high.
- **B9** `templates/spaced-repetition-quiz.html:434` `saveTimer = setTimeout(() => lab.save(preferences()), 1500);`: closing the tab within 1.5 s of an answer loses it. Conf med.
- **B10** `packages/sdk/src/clock.ts:367-379` `running = true; try { await sound.unlock();`: Play-Stop-Play inside the unlock await may schedule the range and count-in twice. Conf low.

### Musical correctness
- **M1** `packages/sdk/src/tuning.ts:53-65,160` sharps-only `LETTERS` (`"C#","D#","F#","G#","A#"`), shown with ASCII `#` (`tuner.ts:318`): a B♭ or E♭ player sees A# / D#; drone map and tuner disagree with the orb's "B♭". Conf high.
- **M2** `templates/sight-reading-listen.html` (no `transpos` anywhere in the file; manifest line 17 inputs only): no transposing-instrument option, a B♭/E♭ player is graded against concert pitch. Conf med.
- **M3** `templates/standard-metronome.html:265-278` `SIGNATURES` has no 2/2, 4/2, 7/4, 8/4, 10/8, 11/8, 15/8. Conf high.
- **M4** `packages/sdk/src/ui/elements/tempo.ts:145-152` tap tempo: mean of up to 8 taps in a 2.5 s window, no outlier rejection, integer result, shown from the third tap; tempos under 24 BPM cannot be tapped. Conf high.
- **M5** `packages/sdk/src/clock.ts:184-186` `ui: (update) => { draw.schedule(update, time); }`: visuals fire at the scheduled time, not plus `outputLatency`; Bluetooth output makes flash and dots lead the sound. Conf med.
- **M6** `packages/sdk/src/clock.ts:562-568` `context.outputLatency || context.baseLatency || 0`: Safari has no `outputLatency`, so tap scoring (Timing Trainer, Trade Fours, Rhythm Reading taps) ignores real output delay, with no manual offset. Conf med.
- **M7** `templates/intonation-drone.html:424-437` fixed enharmonic spellings (C# but Eb) and a concert-pitch orb under the "Instrument: B♭" setting. Conf med.
- **M8** `packages/sdk/src/patterns.ts:93-98` transposition uses `Interval.fromSemitones` (flat-side spelling: black-key roots become D♭, G♭, never F♯) for key cycling; no concert-to-written transpose of a chart. Conf med.
- **M9** `templates/tab-riff-trainer.html:681,782` capo only via imported score; tunings guitar, drop D, bass only (355-359). Conf high.
- **M10** `templates/gap-click-ramp.html` manifest: tempo 40-220 (clock allows 20-400), meter 2-7 simple beats, no compound meter. Conf high.

### Risk
- **R1** `apps/web/src/sandbox/controller.ts:300-303` ``did not start. Is it running (npm run dev)?`` is the text a musician sees after a 15 s boot failure on the website. Conf high.
- **R2** `apps/web/src/sandbox/ToolFrame.tsx:617-620` runtime errors only `count("tool_error")`; the failure screen with "Restart tool" is shown only for halted tools (`FAILURE_TITLES` 160, `setFailure` 625-626). A tool that throws and half-renders has no message. Conf high.
- **R3** no `devicechange`/`sinkchange` handling in the SDK or sandbox (`rg devicechange` finds only `live/useCall.ts:408`): Bluetooth headphones connected mid-play change latency unnoticed. Conf med-high.
- **R4** `rg "storage.persist|storage.estimate"` empty; takes (IndexedDB) and guest progress (localStorage, `progress.ts:15-28`) can be evicted by the browser. Conf high (nothing requests persistence).
- **R5** `apps/web/src/services/progress.ts:27-29` `localStorage.setItem(PREFIX + toolId, JSON.stringify(data));` unguarded; most templates call `lab.save(...)` without catch. Conf med.
- **R6** `apps/web/src/sandbox/input.ts:380-384` "Try Chrome or Edge." shown to iPhone/iPad users, where every browser is WebKit and has no Web MIDI. Conf high.
- **R7** `packages/sdk/src/input/analysis.ts:253-262` MIDI parser keeps only note on/off: sustain pedal, pitch bend, CC 123 all-notes-off and 2-byte messages are dropped. Conf med-high.
- **R8** `packages/sdk/src/samples.ts:136` `.catch(() => null)` and `sound.ts:442` `return synthVoice(STAND_IN[name], bus);`: a 404 or slow sample silently plays a synth stand-in; no cue. Conf high.
- **R9** `apps/web/src/sandbox/controller.ts:272` `watchdog: { intervalMs: 1_000, timeoutMs: 4_000 }`: a tool blocking its thread over 4 s is halted. Conf med.
- **R10** `templates/standard-metronome.html:158,937-942` `role="status"` text rewritten every bar ("Bar N"): screen-reader chatter; and `flash` default "beat" (manifest line 36) with no `prefers-reduced-motion` check, up to 6.7 flashes a second at 400 BPM. Conf med / low.
- **R11** `templates/chromatic-tuner.html` has no live region for note/cents/status (`tuner.ts:60-63, 320-324`): a screen reader gets no running readout. Conf med-high.
- **R12** `apps/sandbox/headers.mjs:155` sounds `max-age=604800`, no service worker: first-time web users download megabytes with no offline fallback (the apps bundle them). Conf med.

### Friction
- **F1** `templates/chromatic-tuner.html:494` `lab.sound.load("strings");` downloads 962,621 bytes on page open although Play A4 is optional. Conf high.
- **F2** `templates/chord-play-along.html:329` `count-in="1"` fixed, no setting. Conf high.
- **F3** `templates/intonation-drone.html:242,684` "Press play to start the drone." beside a button labelled "Start drone"/"Start"; `templates/gap-click-ramp.html:348` "Press play." Conf high.
- **F4** `templates/gap-click-ramp.html:355`, `rhythm-reading.html:502`, `trade-fours.html:294`, `groove-pads.html:314`: "(Space)" in a tap button on touch phones (known pattern 10, still present). Conf med.
- **F5** Verb spread (Table 1): Play, Start, Start listening, Start drone, Start the take, Start session, Record, Roll. Conf high.
- **F6** `templates/chord-play-along.html:289-292` the chart box collapses to one non-wrapping line on phones until focused. Conf low-med.
- **F7** `templates/chromatic-tuner.html:489-492` `reference` slider is the only way to set 432/442: no presets. Conf med.
- **F8** `templates/transcribe-helper.html:46-51` notes for recordings beyond the newest 25 are silently dropped to stay under 100 KB. Conf high.
- **F9** `templates/standard-metronome.html:961-963` after a speed-trainer run the tempo is put back to the start tempo. Conf med.
- **F10** `templates/staff-reader` Challenge: wrong answers auto-advance after 1.6 s (`note-reader.html:2276`). By design for a timed race; conf med.

### Missing versus rivals
- **X1** Metronome: tempo names, saved presets / setlists, big full-screen beat, Media Session / headset control, vibration (`rg mediaSession`, `vibrate` empty). Conf high.
- **X2** Tuner: strobe/fine view, input choice (`input.ts:260`), temperament picker (supported at `tuner.ts:187-194`), level meter in the tool, reference presets. Conf high.
- **X3** Play-along: transpose a chart to a fixed key, per-instrument volume (only drum volume, `chord-play-along.html` "Drum volume"), chart song list, iReal import, count-in choice. Conf high.
- **X4** Loop-a-passage: nudge +/-0.1 s (host panel seeks 5 s, `MediaPanel.tsx:608-612`), waveform zoom, speeds above 1x, keyboard/pedal control of YouTube. Conf med-high.
- **X5** Looper: overdub feedback/decay, stems export, quantise beyond whole bars, foot-pedal input. Conf med.
- **X6** Tab Riff: capo and tuning editor, listening/scoring. Conf high.
- **X7** Play It as Written: transposition, recording the attempt, built-in sight-reading generator. Conf med.
- **X8** Platform: service worker/offline on the web, installable-app polish (maskable icons, shortcuts), keyboard shortcut help, `forced-colors`/`prefers-contrast`, print styles. Conf high.

### Polish
- **P1** Small text: `templates/polyrhythm-trainer.html:240`, `note-reader.html:255`, `tab-riff-trainer.html:223`, `rhythm-reading.html:314,420,431`, `sight-reading-listen.html:386` use `font-size: 11px`; `rhythm-reading.html:170` 0.62rem, `tab-riff-trainer.html:275` 0.65rem, SDK beat count-in 11px (`styles.ts:339`), tab marks 7-10px (`styles.ts:491-501`). Conf high.
- **P2** Desktop tap targets under 44 px: metronome pattern steps 36 px (`standard-metronome.html:102-107`), editable beat dots 26/34 px (`styles.ts:334-335`); touch phones lift every button to 44 (`styles.ts:630`). Conf high.
- **P3** `templates/chord-play-along.html:~318-321` the bar grid has an `aria-label` on a plain div and the current bar is only a class (`1190`, no `aria-current`). Conf med.
- **P4** `templates/gap-click-ramp.html` early/late chart is `aria-hidden` with `title` tooltips only. Conf med.
- **P5** `templates/intonation-drone.html:771,833` "in tune" threshold fixed at 5 cents, unrelated to the tuner's tolerance. Conf med.
- **P6** `apps/sandbox/run.html:5` and `apps/web/index.html:5` viewport meta lacks `viewport-fit=cover`. Conf low-med.
- **P7** `templates/chromatic-tuner.html` readout "In tune" can read with "+11¢" or "+10¢": `inTune` uses unrounded cents (`tuner.ts:149`), the shown number is rounded (142). Conf low.

---------------------------------------------------------------------------------------------------

## Looked at and found fine

- Origin and source checks on both sides of the frame, Zod validation, rate limits, boot and ping watchdog, request timeouts sized for prompts (`run.ts:328-335`, `controller.ts:625-660`, `request-timeouts.ts`).
- Mic constraints: all of echoCancellation, noiseSuppression, autoGainControl are false for tools, takes, the audio page and live music mode (`raw-mic.ts:8-12`). Mic refused, missing and busy messages are plain and give the next step (`mic-access.ts:58-90`, `MicBlocked.tsx`).
- AudioContext interruption/resume/replace logic and the clock `rebind()` (`sound-recovery.ts`, `clock.ts:624-659`); `navigator.audioSession` playback/play-and-record switching.
- Clock: BPM clamped 20-400, NaN ignored, practice speed 0.25-2 separate from written tempo, tempo ramps and tempo maps land on beat boundaries (`clock.ts:46-50, 266-330, 207-251`); Stop cancels queued sound, tempo-range restore, draw cancel (`clock.ts:410-431`).
- Metronome compound/odd meters, groupings, soft-level steps, held-bar changes, trainer maths (`standard-metronome.html:265-343, 500-504, 887-917`).
- Tuner: damping, hold-note hysteresis, true-minus whole cents, B♭/E♭/F written-pitch offsets, target in written pitch, A4 reference applied to both display and reference tone.
- Drone ratios (5/4, 6/5, 3/2, Pythagorean 81/64 and 32/27) and glide retune.
- Auto-advance after wrong answers: only right answers advance on a timer in Ear Trainer, Key Signatures, Staff Reader (practice mode) and Staff Writer; wrong answers wait for Next (friction-review item 6 is fixed outside Challenge mode).
- Stop exists after start in Chord-Change Minute (`Stop listening`), Note-style tuners, Rhythm Reading ("Stop", 1105), Random Chord Progression and Rhythm ("Stop", 690), Vocal Warm-Ups ("Stop", 615).
- Master soft clipper stops hard clipping of summed band/click/drone (`sound.ts:215-260, 286-293`).
- Keyboard: Space/K start-stop and 1-9 answers reach every tool even from page focus (`ui/keys.ts`, `page-keys.ts`); beat dots, bar cells and tab are real buttons or focusable with a visible `:focus-visible` outline (`styles.ts:99`).
- Wake lock for playing/listening tools and the live room, with re-request on return (`wake-lock.ts`).
- Pitch-preserving local-file slow-down (`MediaPanel.tsx:247`), markers saved per recording (`markerStore.ts`), per-layer volume/undo/redo in the Looper.

## Not covered

- Nothing was run: no timing, audio, layout or accessibility measurement; "not verified at runtime" applies to every item.
- Not deep-read: Looper overdub/undo/free-loop timers and its 2,600-line app side (`looper.ts`, `looper-dsp.ts`), Play It as Written's matching and Wait mode (about 2,000 lines), Tab Riff Trainer's editor and speed trainer, Staff Reader (4,520 lines), Fretboard Shapes (2,558), Ear Trainer (2,703), Key Signatures, Polyrhythm, Rhythm Reading, Trade Fours, Sing-Back, Groove Pads, Score Player and the `<lab-sheet>` / OSMD path, Chord Voicing Lab, Theory Calculator. Step 3 lines for these come from manifests, button text and greps.
- Not read: `docs/features/looper-flow.md`, `sound-review-round-1.md`, `practice-time.md`, the two bug-hunt documents and `packages/sdk/REFERENCE.md` beyond a few greps; findings that duplicate them may exist (the "known" list above was taken from the plan, friction review and handoff only).
- Bluetooth/Safari/iOS behaviours (`outputLatency` absent in WebKit, Safari 7-day storage rule, MIDI absence, rAF throttling in hidden tabs) are platform knowledge, not checked in a browser.
- The Tone.js ticker type (worker vs timeout) for the production bundle, the sandbox `dist` output, `firebase.json` hosting headers for the web app (only the sandbox `headers.mjs` was read), the Basic Pitch model size, the 4 MB figure for first-Play bytes (estimate from disk file sizes, MP3, not transfer sizes with HTTP compression).
- Native iOS/Android plugins (`apps/mobile`), live lessons, community pages, admin pages.
