# Practice Lab templates: standardization inventory (static read, 17 Dec 2026)

Scope: the 26 files `templates/*.html` (all of them; no `.test.ts`). Line numbers are in the named file. Nothing was run; everything is read from source. "SDK element" = a `<lab-…>` element from `packages/sdk/src/ui/elements`. Several files hold more than one tool behind a switch (Tuner/Drone, Shapes/Find notes, Silent bars/Offbeats/Tempo switch, Intervals/Chords/Scales/Progressions, Notes/Intervals/Scales/Chords, Tunes/Wait for me, Online video/My recording). Control counts below add all modes of a file together, because hidden panels are in the same markup.

## 0. Facts that apply to every template

- No template has an `<h1>` (grep). The page heading comes from the host (manifest title). 11 templates have `<h2>` headings inside, none repeat the title.
- Global keys (`packages/sdk/src/ui/keys.ts:1-12,86-108`): **K** and **Space** press the first visible `lab-play-button button` or `button.lab-primary`; **1-9** press the n-th answer in the first visible `.lab-choices`; **?** lists keys. They skip a key the template already `preventDefault`ed. Only `looper.html:2120` registers its keys with the `?` list (`lab.keys.add`).
- `lab-play-button` is icon-only (play/stop icon); its words are only the aria-label/tooltip: default "Play"/"Stop", tooltip `"<label> (K)"` (`play-button.ts:73-94`).
- `lab-tempo` is fixed markup: "Slower" / "Faster" (shown − +), number "Tempo in BPM", range "Tempo", button **"Tap tempo"** (`tempo.ts:25-34`). The label cannot be changed by attribute. Three templates re-set it to the same text (`groove-pads.html:437`, `gap-click-ramp.html:613`, `rhythm-reading.html:1211`; no-ops).
- Phones: `panel.ts:30-31,187` moves every `[data-lab-settings]`, every `.lab-settings` grid and `<details id="advanced">` into one slide-in sheet titled **"Settings"** (button in `apps/web/src/sandbox/ToolFrame.tsx:1240` also "Settings"). So on a phone every "Advanced" and also always-visible `.lab-settings` grids (22 templates have a `.lab-settings` class) all become "Settings"; on desktop the same nodes keep their own names. No template uses `data-lab-inline` (opt-out).
- `confirm()` / `alert()` / `prompt()`: zero uses in templates.
- "More options": the words appear nowhere in templates or SDK UI (`looper.html:951` has `id="more-options"` but its summary says "Advanced").

## 1. Per-template table (one block per file)

Format: T = transport, Tm = tempo, S = settings, F = feedback, K = keys, M = mic, E = first state, N = names, D = destructive/saving.

### chord-change-minute  (title "Chord-Change Minute"; id same; h2: none)
- T: hand-written `#start` "Start", text becomes "Stop" (`:302`, `:722`); sits in the first card, before the content. No pause/skip/reset. "Undo" is a "−1" button (`:338`, tooltip "Undo the last change (Backspace or Z)"). "Check my chord" x2 (`:386,:403`), "Stop listening" (`:411`). Tap pad "Tap after each clean change (Space)" (`:334`).
- Tm: SDK `lab-tempo` (30-200, default 60) but inside Advanced and only used for the optional "Pace click" (`:443-446`).
- S: always visible: Instrument, Time (2 selects, `:352-368`) plus 2 chord text fields; Advanced (`:424` "Advanced"): Common pairs, Pace click, tempo, weakest button (1 select, 1 checkbox, 1 tempo, 1 button).
- F: verdict string `"${count} changes between A and B in …"` (`:845`); no right/wrong.
- K: Backspace/Z undo while running; Space taps while running, left alone when stopped (`:782-808`, tested in `space-key.test.ts`). K starts.
- M: only on the per-chord "Check my chord" buttons (`:969`); denial: error message put in feedback via `endCheck`.
- E: "Press Start, then change and tap" (`:305`); chords C and G prefilled; "Pace click" off (`:444`), so Start with defaults runs a silent minute.
- D: Undo −1 only; nothing else destructive.

### chord-play-along  (title "Chord Play-Along")
- T: SDK `lab-play-button` (`:494`, count-in 1), default Play/Stop; before the chord chart. "Stop looping" text button (`:638`); chord shape "◀ ▶ Hear it" (`:648-653`).
- Tm: SDK `lab-tempo` 40-280, default 70 (`:496`), visible; "Practice speed" and "Tempo increase per pass" ("Add each pass", `:695`) in Advanced.
- S: visible: chords textarea + Examples select (2) ; Advanced (`:668` "Advanced") holds 7 checkboxes, 3 numbers, 13 selects, 4 `lab-slider`s in 6 headed groups (Loop the hard part / Speed and keys / Reading the chart / Chord shapes / Improvise / The band).
- F: none.
- K: ArrowLeft/ArrowRight jump bar while running and not looping (`:2049-2067`). Space/K start (global).
- M: none.
- E: "Ready" (`:485`), default chart "C G Am F"; Play makes the band play after 1-bar count-in.
- D: none.

### chromatic-tuner  (title "Tuner and Drone"; file "chromatic-tuner")
- T: Tuner: hand-written `#listen` "Start listening"/"Stop listening" (`:401`, `:872`) (the SDK `lab-tuner` has its own "Start listening" button, hidden by CSS `:73-75`). "Play A4" button (`:404`; label from reference). Drone: `lab-play-button play-label="Start drone" stop-label="Stop drone"` (`:498`).
- Tm: none.
- S: Tuner always visible: Instrument, Hold a note (select+checkbox), 5 selects/4 checkboxes across both modes; Advanced x2 (`:446`, `:571` "Advanced"): tuner side 3 `lab-slider`, 1 select, 6 buttons; drone side 5 selects, 4 sliders. Drone also has "Long-tone timer", "Measure my notes".
- F: "Held in tune", "Best: –" (`:440-441`), "Held 0.0 s"; no right/wrong.
- K: none of its own (global).
- M: on "Start listening" (`:858`) and, in Drone, when "Measure my notes" is on while playing (`:1215`). Denied: "Microphone off." only (the app explains where to turn it on; `:863-865`, `:1221-1223`), other errors show the message.
- E: "Press play to start the drone." (`:503`) / "Press Start, then hold a note…" (`:550`). Drone Play sounds A. Tuner does nothing until mic.
- D: "Reset best hold" (`:489`, handler `:986`): resets immediately, announces "Best hold reset." No confirm, no undo.

### fretboard-shapes  (title "Fretboard Shapes"; two tools: Shapes / Find notes)
- T: no start. Hand-written "Play" (hear shape, `:404`), "Next" (`.lab-primary`, hidden until answered, `:405,:480`), "Show me" (`:479`), "Listen" (mic, `:473`; "Stop listening" `:2126`), "‹ Change the root" (`:394`), "60-second challenge" (`:408`) which becomes "Stop" (`:1494`). All after the answer buttons (below content).
- Tm: none.
- S: visible: mode (Notes/Intervals/Chords), Instrument, set, range (3 selects), chip picker, Name it/Find it switch; "Your intervals"/"Your strings" disclosure (lab-accuracy); Advanced x2 (`:417`, `:498` "Advanced"): shapes side 1 slider, 2 selects, 3 checkboxes; finder 1 select, 1 slider, 1 checkbox, string chips.
- F: right "Yes: X, notes." (`:1435`), "Yes, X." (`:2052`); wrong "It's X: notes." (`:1440`); announced to screen reader as "Correct"/"Wrong" (`:1468`) while visible text says "Yes"/"It's". Practice: wrong and right both wait for Next. Challenge: auto-advance right 350 ms, wrong 1600 ms (`:1478-1482`). Challenge result "New best: N in 60 seconds!" / "N in 60 seconds. Best: M." (`:1531-1532`). Score tile "Score 0 / 0", "Streak", "Best challenge".
- K: none of its own; 1-9 pick answers (global).
- M: "Listen" button, Find notes only (`:2136`). Denied: "<message> You can tap the fret instead." in red (`:2142`).
- E: readout "?" and "What note is this?" (`:388,:478`); whether a question is asked on load is unclear (apply() `:1668` builds roots, no `next()` call seen).
- D: none.

### gap-click-ramp  (title "Timing Trainer"; file "gap-click-ramp"; three drills)
- T: SDK `lab-play-button` (`:358`, count-in 1; a second hidden one `:484`), default Play/Stop, in the card after beats/state; tap pad "Tap the beat (Space)" (`:364`). Tempo-switch drill: hand-written "Start attempt" (`:531`), "Repeat tempo" (`:532`), "Clean" / "Needs work" (`:535-536`).
- Tm: SDK `lab-tempo` 30-220 (`:359`) in Silent bars; Offbeats uses a number input "Tempo (BPM)" 30-200 (`:493`); Tempo switch "Target tempo (BPM)" 50-185 (`:550`). Tap tempo only on the SDK one.
- S: visible: drill switch, lab-tempo, 5 number inputs, 3 selects; Advanced (`:378`): 4 `lab-slider`, 6 selects.
- F: "Clean at N BPM" / "Needs work at N BPM" (`:1426`); verdict/summary text; "Try again" appears only inside a hint sentence (`:1063`).
- K: Space taps only while running and not mic (`:845-860`); otherwise left to global.
- M: when "How you play the beat" is set to the microphone, or Play with it chosen (`:866-880`). Denied: select goes back to "tap", error text in verdict.
- E: "Press play. You get one bar of count-in." (`:357`), "Ready for count-in" (`:477`). Play with defaults: clicks with silent bars.
- D: none.

### groove-pads  (title "Groove Pads")
- T: `lab-play-button` (`:261`) default Play/Stop, first in card, before pads. "Tap the beat (Space)" (`:332`).
- Tm: `lab-tempo` 40-220 (`:262`).
- S: visible: `lab-slider` Swing, 2 selects (Load a groove; The band drops out), drum switch; Advanced (`:334`): "Export four bars" Save MIDI / Save audio (2 buttons, not settings).
- F: none.
- K: Space taps only while running (`:617-627`).
- M: none.
- E: pattern default "My saved pattern" (manifest); whether it is empty on first use is unclear from source.
- D: "Undo groove load" (`:301`) until a step is edited; no confirm for loading over a saved pattern.

### interval-ear  (title "Ear Trainer"; file "interval-ear"; 4 tools)
- T: Intervals/Chords/Scales: hand-written `#start` "Start" (`:400`), text becomes "Next" after the first question (`:979,:1298,:1657`), "Replay" (`:401`); stats row above, Start before the answers. No Stop. Progressions: "Play" (`#next`, `:619`) plus separate "Stop" (`:620`) that turns into "Resume" (`:2353-2357`, pauses the clock).
- Tm: no tempo control on screen; "Progressions: tempo" exists only as a manifest setting (`:25`).
- S: visible per mode 2-4 selects (Intervals: focus, direction, sound; Chords: set, mode, voicing; Scales: set + "Root drone" checkbox; Progressions: Genre) + a chip fieldset; "Your intervals/chords/scales" disclosure; Advanced x4 (`:441,:510,:583,:645` "Advanced") of 2 checkboxes / 2 checkboxes / 1 select / 3 selects.
- F: right "Correct!" (`:1013`), "Correct: <chord>." (`:1340`), "Correct: <root scale>." (`:1694`), "Correct: <loop> in <key>." (`:2312`); wrong "That was X. Tap your answer to hear the difference." Practice: wrong waits. Right waits unless checkbox "Go on to the next one after a right answer" (`:447`); delay 1500 ms intervals (`:1028`), 1800 ms chords (`:1351`); scales no timer found.
- K: only global 1-9, K/Space on Start.
- M: none.
- E: Start/Play required; Progressions prompt "Press Play, listen to the loop, and name it." (`:642`). Start with defaults asks a question (sound). Accuracy list empty text from `lab-accuracy`.
- D: none.

### key-signature-reader  (title "Key Signatures: Read and Write"; 2 tools)
- T: no Start. Read: answer buttons then "Hear the key" (`:425`) and "Next" (`:426`); Write: "Check" (`.lab-primary`, `:521`), "Show me" (`:522`), "Next key" (`:523`). "Challenge" (`:392`) -> "Stop challenge" (`:1147`) -> after challenge the Next button reads "Practice" (`:1211`).
- Tm: none.
- S: visible 6 selects + 2 `lab-slider` (Most sharps or flats) across the two tools; "Your key signatures" disclosure; Advanced (`:472` "Advanced"): 2 selects, 4 checkboxes (Include C major…, Play the key's scale after each answer, "Go on by itself after a right answer", "Ask the ones I miss more often").
- F: "Right: X." (`:1080`, `:1465`); Write wrong "Not quite." fallback (`:1475`) after e.g. "The right signs, in the wrong order."; challenge "Time! N right out of M in 60 seconds. A new best!" (`:1207`) / "N of 20 right in S seconds." Right auto-advance only if checkbox: 1400 ms (`:1110`). Challenge: 500 ms right, 2000 ms wrong (`:1173`).
- K: letters a-g pick a tonic, "#" or "-" sharpen/flatten the last pick, Enter (`:774-815`); global 1-9.
- M: none.
- E: asks a question at once (`next()` after load, `:1271,:1515`).
- D: none.

### keyboard-shapes  (title "Keyboard Shapes")
- T: no Start. "Play" (`:238`), "Clear keys" (`:239`, clears the keys the user pressed, immediately), "Check" (`.lab-primary`, hidden, `:240`), "Next" (`.lab-primary`, hidden, `:241`), "60-second challenge" (`:242`) -> "Stop" (`:1185`).
- Tm: none.
- S: visible: mode switch (Intervals/Scales/Chords), Name it/Build it switch, "Which ones" select, chips; "Your chords" disclosure; Advanced (`:253`): 3 checkboxes, 3 selects, "Use a MIDI keyboard" button.
- F: right "Yes: X, notes." (`:1025`); wrong "It's X: notes." (`:1032`) or build wrong "Not quite: …" (`:1112`); announced "Correct"/"Wrong" (`:1155`). Practice: both wait. Challenge: 350 ms right / 1600 ms wrong (`:1169-1173`).
- K: computer-piano keys (A S D F… via `lab-keyboard`, `computer-keys.ts`) ; K plays C instead of Start when a lab-keyboard is on screen (`keys.ts:6`).
- M: none (optional MIDI keyboard).
- E: readout "?" / "Name the chord"; question on load unclear.
- D: "Clear keys" no confirm.

### looper  (title "Looper Pedal"; file "looper"; uses zero SDK elements)
- T: all hand-written, no `lab-play-button`. Big pedal button "Record" / Overdub (`:736`, shows "Space"), then below: "▶ Play" which becomes "❚❚ Pause" (`:821`, `:2577`), separate "■ Stop" (`:822`), "Undo", "Redo" (`:823-824`), "Click" toggle. Transport after the pedal and the tempo/length rows.
- Tm: own number "Tempo" 40-240 (`:771-774`) + own "Tap tempo" button (`:779`), own tap algorithm (6 taps, 2 s reset, `:2055-2070`) instead of `ui/tap-tempo.ts` (8 taps, 3.3 s).
- S: visible: loop mode (3 radio), tempo, loop length (4 radios + "Other"), "Round to whole bars", Half speed, Reverse, Show the notes, Loop volume slider (own `<input type=range>` `:860`). Disclosures: "Input: Microphone" (`:879`: 6 buttons, 2 selects) and "Advanced" (`:952`, id more-options: 3 checkboxes, 1 number, 5 selects, 2 buttons).
- F: status messages only ("Paused…", "Keep tapping…", "Tempo N BPM.").
- K: Space = pedal, Enter = play/pause, Z undo, Shift+Z redo, T tap tempo, C click, 1-8 mute layer (`:2253-2287`). The only template that lists keys for `?`.
- M: asked on the first Record press when permission unknown (`:1875`) or the "Allow microphone" button (`:897`). Denied: "The microphone is blocked. Turn it back on in the settings (in the app: Settings › Practice Lab › Microphone; …)" (`:1390`).
- E: "Ready to record" (`:732`); Record with defaults starts a count-in click then records (sound).
- D: "Clear" (`:870` immediate, `:2139`), per-layer "Delete" (`:2300,:2321`, immediate), "Undo"/"Redo" for layer edits, "Save as WAV", "Keep as takes". No confirm.

### note-reader  (title "Staff Reader"; file "note-reader"; 4 tools: Notes/Intervals/Scales/Chords)
- T: no Start. Notes: "Start listening"/"Stop listening" (mic, `:654`, `:1494`), "Race" (`:599`); others "Hear it" (`:752`) and "Next" (`.lab-primary`, `:753`); "Challenge" (`:726`) -> "Stop challenge" -> "Practice". Below the keyboard/choices.
- Tm: none.
- S: visible 9 selects, 4 checkboxes, 14 buttons across modes; 4 "Advanced" (`:657,:796,:933,:1084`: 4 selects+1 checkbox+1 button / 2 selects+1 slider+4 checkboxes+1 button / 3+1+5+1 / 1 slider+2 selects+5 checkboxes) and 3 "Your intervals/…" progress disclosures.
- F: "Right: <what>." (`:2191,:3029,:3941`); wrong "It's N: spelled." (`:3941`), "X is a Y (n letter names, m half steps)." (`:2194`); challenge "Time! N right out of M in 60 seconds. A new best!" (`:2311`). Auto-advance right after checkbox "Go on by itself after a right answer" (`:832`): 1400 ms intervals (`:2213`), 1400 scales (`:3058`), 1600 chords (`:3966`). Challenge: 500 ms right; wrong 1600 / 1800 / 2200 ms (`:2276,:3121,:4031`).
- K: Enter = Next when answered and not in challenge (`:1986-2000`, `:2838`, `:3745`); 1-9 pick answers in a row (`:1990`); global.
- M: "Start listening" (when Answer with = microphone). Denied: "<message> Choose Keys on screen under Advanced instead." (`:1505`).
- E: question shown at once (`next()` on load `:2400`): staff note + "Find this note on the keyboard." (`:643`).
- D: none.

### polyrhythm-trainer  (title "Polyrhythm Trainer")
- T: `lab-play-button` (`:349`, count-in 1) default Play/Stop, top card, before content; pads "High voice (F)" / "Low voice (J)" (`:394-395`).
- Tm: `lab-tempo` 30-160 (`:350`), visible.
- S: visible: Polyrhythm, You play (2 selects); Advanced (`:410`): 1 select, 3 checkboxes (incl. "Speed up when clean (+4 BPM after 4 cycles of 90 or more)"), "Measure mic timing (speakers on)" button.
- F: `#last`, `#session` text ("That was the high voice's note…"); no right/wrong words.
- K: F = high voice, J = low voice, Space taps only while running and only when one voice is yours (`:900-923`).
- M: when "How you play" = microphone, or Play with it chosen (`:772`, `:1059`). Denied: select returns to tap, message in `#error`.
- E: "Press play. You get one bar of count-in." (`:400`); Play makes 3:2 clicks.
- D: none.

### practice-randomizer  (title "Random Chord Progression and Rhythm")
- T: hand-written "Play" `.lab-primary` (`:224`) text becomes "Stop" (`:685,:697`); "Roll" (`:225`), "New chords" (`:235`), "New rhythm" (`:248`). Top, before content.
- Tm: own number input "Tempo (BPM)" 40-200 (`:277-278`). No tap.
- S: visible `.lab-settings` card: Key, Mode, Chords (selects) + Tempo number (`:255-280`); Advanced (`:284`): 3 selects, 1 number, 1 checkbox ("I'll play it (click only)").
- F: none.
- K: R = roll, Space = play/stop except on a button/link/summary (`:741-755`), with `event.key === " "` (not `code`).
- M: none.
- E: rolls a progression at once (`roll("all")` `:738`).
- D: none; re-roll replaces the previous roll with no undo.

### rhythm-reading  (title "Rhythm Reading")
- T: `lab-play-button` (`:468`) default Play/Stop (practice mode) plus hand-written "Start the take" `.lab-primary` that becomes "Stop" (`:474`, `:1140-1160`) in one-take mode; "New rhythm" (`:484`), "Hear your timing" (`:511`). Top.
- Tm: `lab-tempo` 50-140 (`:477`).
- S: visible: Passage number, "Reading time (s)" (2 numbers); Advanced (`:538`): 4 selects (Mode, Level, How you play, Practice speed) + "Measure mic timing (speakers on)".
- F: "Hits", "Missed", "Avg error", "Score" tiles (`:525-532`), "Clean run: N ms average, … Score N." (`:940`), "Best clean average: –".
- K: Space, F or J tap, always (no running check; shows "Press Play first." when stopped, `:1048-1062`); so Space does not reach the global Start shortcut here. Not covered by `space-key.test.ts`.
- M: when "How you play" = microphone (`:1085`). Denied: back to tap, message in `#phase`.
- E: "Press play and tap along. The first bar is a warm-up." (`:507`).
- D: none.

### score-player  (title "Score Player")
- T: only the SDK `lab-sheet` (`controls picker wait`, `:61`), which has its own text button "Play" -> "Stop" (`sheet.ts:568,:426`); "Try a sample score" (`:65`).
- Tm: lab-sheet "Speed" range 25-200 % + "Speed up each pass" (inside "Practice options" disclosure, `sheet.ts:581`). No BPM control.
- S: no `<details>` of its own; the shared `lab-sheet` holds a "Practice options" disclosure (Bars from-to, Loop, Speed up each pass, Speed, Count-in, Click, Wait for me (MIDI), Show, parts).
- F: none.
- K: Space plays/stops once, ignores when a control has focus (`:361-372`); tested in `space-shortcuts.test.ts`.
- M: none (MIDI permission).
- E: empty player + "No file to hand? Try a sample score" (`:63-65`); nothing plays.
- D: `lab-shelf` (shared) Delete asks inline "Delete “name”?" then "Delete" (`shelf.ts:278-281`).

### sight-reading-listen  (title "Play It as Written"; 2 tools: Tunes / Wait for me)
- T: Tunes: hand-written `#start` "Start" (`.lab-primary`, `:636`) -> "Stop" (beat timing) or "Done" (own pace) while listening (`:1462-1467`) -> "Try again" after a miss (`:1662`); "Hear it" (`:637`), "Next tune" (`:623`), under the score. Wait: "Start" (`:754`) / "Stop" (`:755`) / "Start over" (`:756`) / "Resume" (`:2692`) / "Hear it" (`:757`), above the content.
- Tm: `lab-tempo` 40-160 only in Wait for me (`:784`); Tunes uses a "Speed" select (`:670`).
- S: visible Tune select, Next tune; Wait: Passage, Hand, Mode + tempo; disclosures: "Settings and your own scores" (`:652`, Tunes: 6 selects, 2 checkboxes, 3 numbers, 1 button) and "Advanced" (`:815`, Wait: 1 select, 4 checkboxes).
- F: "Well played: N%. …" (`:1653`), tile "Missed"/"Right" (`:1695,:1702`), "Wrong note (…)" (`:2356`), tile "Wrong notes" (`:809`), "Score N: a of b notes right" (`:2621`), "Done. Press Start to go again." (`:2456`); "Try again" is a button label (`:1662`). Instructions text line 14 says "Try again".
- K: none of its own.
- M: on Start when "How you play" = microphone (`:1437`), and in Wait via `connectInput` (`:2196`). Denied: "<message> Choose Keys on screen in Settings to try it without." (`:1442`).
- E: Tunes "Read it through, then press Start." (`:634`); Wait "Press Start." (`:788`).
- D: `lab-shelf` shared Delete-with-inline-confirm.

### sing-back  (title "Sing-Back Intervals and Melodies")
- T: hand-written "Start" (`#next`, `.lab-primary`, `:238`) whose text becomes "Next" (`:679`), "Done" (`:239`), "Hear it again" (`:240`), "Skip" (`:241`); at top. The only template with "Skip". No Stop.
- Tm: none.
- S: visible: Sing back select, level label; Advanced (`:274`): 3 selects, 3 checkboxes ("Move the level up and down with me", "I'm playing an instrument", "Record my singing"), "Hear me", "Melody, then me".
- F: "In tune: …" / "N of M in tune (…)" (`:955`), prompt "Nice" (`:960`) or "Hear it again, or press Next"; "Not quite: …" (`:953`). Tiles "In tune", "Average off", "Streak", "Best level".
- K: none of its own.
- M: on every Start/Next press (`:663`). Denied: announces "<message> You can still listen and sing along." and prompt "Microphone off: sing it back, then press Next" (`:753`).
- E: "Press Start to hear the first one." (`:247`).
- D: none.

### song-studio  (title "Song Studio")
- T: "Open a song" (`.lab-primary`, `:79`), "Record" (`:80`), "Listen again" (`:90`), "Cancel" (`:91`), "Play the whole song" (`:109`), "Separate the instruments" (`:119`), "Write the score" (`:138`); lab-sheet has its own Play/Stop.
- Tm: none (read-out "Tempo"). 
- S: none visible; no disclosure. Only paper/score controls; 3 checkboxes (stems).
- F: none.
- K: none.
- M: "Record" button (permission "media").
- E: only "Open a song" card; nothing plays.
- D: "Cancel" for analysis; no destructive actions.

### staff-paper  (title "Print Blank Staff Paper")
- T: "Save PDF" (`:248`). No audio. 
- Tm: none. 
- S: all visible: 6 selects, 2 checkboxes, 2 numbers, 3 size buttons (Small/Medium/Large); no disclosure.
- F: status line only. K: none. M: none. E: preview page shown at once.
- D: none.

### staff-writer  (title "Staff Writer"; 4 modes Note/Interval/Scale/Chord)
- T: no Start. "Check" (`.lab-primary`, `:301`), "Next" (`.lab-primary`, hidden, `:302`), "Show me" (`:303`), "Start over" (`:304`, restores the given notes), "Hear mine" (`:305`), "Hear the answer" (`:306`), "Challenge" (`:307`).
- Tm: none.
- S: visible: Clef + per-mode selects/checkboxes (6 selects, 3 checkboxes), "Your accuracy" disclosure; Advanced (`:393`): 3 selects, 1 button.
- F: "Right: X." (`:963,:991,:1033,:1066`), wrong "Not quite: …" (`:972,:996,:1079,:1090`); challenge "Time's up: N right of M." / "Challenge done: N of M right in M:SS." (`:1299-1300`), "A new best!" or "Your best: …". Right in challenge advances after 700 ms (`:1153`); wrong waits (no timer seen).
- K: Enter checks, then goes Next (`:1328-1337`).
- M: none.
- E: question at once (`next()` `:1402`).
- D: "Start over" resets the entry immediately.

### standard-metronome  (title "Standard Metronome")
- T: `lab-play-button` (`:199`, count-in 0), default Play/Stop, below dots and tempo.
- Tm: `lab-tempo clock` 20-400 default 70 (`:196`), visible. ArrowUp/Down ±1, Shift ±5 (`:984-996`). Only template with that.
- S: visible: Time signature, Subdivision (2 selects) + dots; disclosure named **"Settings"** (`:205`, id advanced): 2 checkboxes, 8 selects, 3 `lab-slider`, 1 button.
- F: "Time's up: N minutes." (`:1168`).
- K: ArrowUp/Down tempo; Space/K global.
- M: none. E: Play with defaults clicks 4/4 at 70 BPM.
- D: "Save as my pattern" (`:238`) overwrites, no confirm.

### tab-riff-trainer  (title "Tab Riff Trainer")
- T: hand-written "Start" -> "Stop" (`:313`, `:1645`); "Practice"/"Edit" switch; "Play the whole riff" (`:507`); editor "Done" (`:430`), "Undo" (`:485`), "Clear" (`:484`), "Save to my riffs" (`:381`), "Delete" (`:382`).
- Tm: `lab-tempo` 40-240 (no `clock`, `:330`), visible, plus Speed up as a checkbox with 3 own number inputs (`:534-569`).
- S: visible 5 selects, 5 checkboxes, 4 numbers; one disclosure "Edit as text" (`:385`, not settings). Narrow screens: JS builds its own `<summary>Advanced</summary>` and moves the option rows into it (`:582-602`); wide screens show them inline.
- F: none.
- K: Space on the tab start/stops (`:1261`); digits 0-9 fret, arrows move, H P S B V X M N techniques, Delete clears, Ctrl+Z undo (`:1260-1300`, hint `:494`).
- M: none.
- E: a riff is preselected; Start plays it.
- D: "Delete" a saved riff needs a second tap within 4 s, text "Tap again to delete" (`:1345-1353`); "Clear" and "Undo" immediate. Only template with a two-tap confirm.

### theory-calculator  (title "Theory Calculator")
- T: "Play together" `.lab-primary` (`:361`), "Play one by one" (`:362`), "Clear" (`:363`).
- Tm: none. S: visible 11 selects, 9 buttons, 1 number, 1 checkbox; Advanced (`:553`): 1 select, 1 checkbox; two more folds ("More about these notes", "Piano keys, or type them").
- F/K/M: none. E: shows a live calculation at once (default chord build visible `:462`). D: "Clear" immediate.

### trade-fours  (title "Trade Fours")
- T: `lab-play-button play-label="Start" stop-label="Stop"` (`:293`, count-in 1), top. Pad "Tap" (or "Tap (space)", `:308`, `:850`). "Hear your take" (`:361`).
- Tm: `lab-tempo` 50-200 (`:300`).
- S: visible: Mode, **Difficulty**, Passage length, You play, Starting note (5 selects); Advanced (`:364`): Band, Bandmate plays (2 selects).
- F: "Got it" / "Close" / "Have another go" (`:722-726`).
- K: Space taps always, no running check (`:833-846`), so Space does not start here; K does.
- M: when "You play" = microphone or on Start (`:899-916`). Denied: message in `#detail` + announce, select returns to tap.
- E: "Ready / Press Start" (`:303-304`).
- D: none.

### video-loop-practice  (title "Loop a Passage"; file "video-loop-practice"; 2 tools)
- T: Online video: "Search YouTube" (`:540`), "Clean rep (+1)" (`:560`), "Undo" (`:561`), "Reset count" (`:562`), "Save passage" (`:581`); the video player supplies play. My recording: "Record yourself" / "Open a recording" (`:659-662`), "Open another", "Play" -> "Stop" (`:698`, `:1718`), "Add marker" (`:700`), "Find the chords" (`:725`), "Cancel" (`:726`), "Guess the notes" (`:754`).
- Tm: none (Speed lives in the player; "Speed up to (%)" numbers).
- S: visible 3 numbers etc.; "Saved passages" disclosure (`:571`), Advanced x2 (`:586` online: 5 numbers, 3 selects; `:767` recording: 2 numbers).
- F: "Passes heard: N", "Passage 0:10 – end." messages.
- K: Space = clean rep (online, `:1316`) but plays/stops (recording, `:1959`); `[` `]` loop ends, arrows seek 2 s, `,` `.` 0.1 s, M marker, 1-9 phrase, `-` `=` speed (`:800-822`, hint `:786`).
- M: "Record yourself" button (media/record).
- E: "Paste a video's link to start." (`:546`) / "Open a recording".
- D: saved passage "✕" deletes immediately (`:1402-1409`); "Reset count" and "Undo" immediate, no confirm.

### vocal-warm-ups  (title "Vocal Warm-Ups in Your Range")
- T: hand-written "Start" -> "Stop" (`:242`, `:615-620`), "‹ Back" (`:243`), "Next ›" (`:244`) in the card; "Find my range" -> "Stop listening" (`:301`, `:729`), "Use this range" (`:305`).
- Tm: `lab-slider` "Tempo" 60-160 (`:266`), not `lab-tempo`; no tap.
- S: all visible, no disclosure: Exercise, How you sing it, Voice, Lowest/Highest comfortable note (5 selects) + 1 slider.
- F: "Done: up to X major and back down. Nice warm-up." (`:605`).
- K: none. 
- M: only "Find my range" (`:732`). Denied: error message in `#find-status`.
- E: "Press Start to begin at the bottom of your range." (`:229`).
- D: none.

## 2. Concept tables (variant -> tools -> count), most variants first

Counts are by template file. "mode" counts a file once even if it appears in several modes.

### 2.1 Start / stop / play control (11 distinct patterns)
| Variant | Templates | n |
|---|---|---|
| `lab-play-button`, default "Play"/"Stop" (icon only) | chord-play-along, gap-click-ramp, groove-pads, polyrhythm-trainer, rhythm-reading, standard-metronome | 6 |
| text "Start" <-> "Stop" | chord-change-minute, tab-riff-trainer, vocal-warm-ups (sight-reading-listen Wait mode: Start/Stop/Resume/Start over) | 4 |
| text "Play" <-> "Stop" | practice-randomizer, video-loop-practice (recording), lab-sheet in score-player and song-studio | 4 |
| "Start" then it becomes "Next" (no Stop) | interval-ear (3 tools), sing-back | 2 |
| `lab-play-button` with "Start"/"Stop" labels | trade-fours | 1 |
| `lab-play-button` "Start drone"/"Stop drone" | chromatic-tuner (drone) | 1 |
| "Start listening" <-> "Stop listening" | chromatic-tuner (tuner), note-reader (mic), fretboard-shapes "Listen"/"Stop listening" | 3 |
| "Play" + separate "Stop" that becomes "Resume" | interval-ear Progressions | 1 |
| "Play"<->"Pause" plus separate "Stop" | looper | 1 |
| "Start the take" <-> "Stop" (next to a lab-play-button) | rhythm-reading | 1 |
| "Start" -> "Stop"/"Done" -> "Try again" | sight-reading-listen Tunes | 1 |
| no start; asks at once, buttons only answer | key-signature-reader, keyboard-shapes, note-reader, staff-writer, fretboard-shapes | 5 |
| no transport at all | staff-paper, theory-calculator (Play together/one by one), song-studio ("Open a song") | 3 |

Transport placement: before the content (top card): chord-change-minute, chord-play-along (after readout), groove-pads, polyrhythm, rhythm-reading, trade-fours, tab-riff, vocal-warm-ups, sing-back, interval-ear, practice-randomizer, tuner. After the content: standard-metronome (below beats and tempo), gap-click-ramp (below beats), fretboard/keyboard-shapes/key-sig/note-reader/staff-writer (below the answers), sight-reading Tunes (below score), looper (below pedal), video-loop (below waveform).

### 2.2 Challenge button
| Variant | Templates | n |
|---|---|---|
| "Challenge" -> "Stop challenge" -> "Practice" | key-signature-reader, note-reader | 2 |
| "60-second challenge" -> "Stop" | fretboard-shapes, keyboard-shapes | 2 |
| "Challenge" (Advanced select decides length) | staff-writer (button), key-sig/note-reader/staff-writer (select "Challenge") | 1 |

### 2.3 Tempo control
| Variant | Templates | n |
|---|---|---|
| SDK `lab-tempo` (− / number BPM / slider / "Tap tempo") | chord-change-minute (in Advanced), chord-play-along, gap-click-ramp, groove-pads, polyrhythm-trainer, rhythm-reading, sight-reading-listen (Wait only), standard-metronome, tab-riff-trainer, trade-fours | 10 |
| plain number input | practice-randomizer "Tempo (BPM)" 40-200, looper "Tempo" 40-240 (+ own "Tap tempo"), gap-click-ramp Offbeats "Tempo (BPM)", Tempo switch "Target tempo (BPM)" | 3 (+1 mixed) |
| `lab-slider` "Tempo" | vocal-warm-ups | 1 |
| "Speed" select / % range | sight-reading Tunes, video-loop, lab-sheet (score-player, song-studio) | 4 |
| no tempo UI (setting only) | interval-ear Progressions | 1 |
Ranges across lab-tempo users: 20-400, 30-160, 30-200, 30-220, 40-160, 40-220, 40-240, 40-280, 50-140, 50-200 (10 different ranges for 10 uses). Default values 60 or 70.
Tap tempo: SDK button "Tap tempo" (10) vs looper own (1); no others.

### 2.4 Disclosure name for extra settings
| Variant | Templates | n |
|---|---|---|
| "Advanced" | chord-change-minute, chord-play-along, chromatic-tuner x2, fretboard-shapes x2, gap-click-ramp, groove-pads, interval-ear x4, key-sig, keyboard-shapes, looper, note-reader x4, polyrhythm, practice-randomizer, rhythm-reading, sight-reading-listen (Wait), sing-back, staff-writer, tab-riff (built in JS on narrow screens only), theory-calculator, trade-fours, video-loop x2 | 21 files |
| "Settings" | standard-metronome | 1 |
| "Settings and your own scores" | sight-reading-listen Tunes | 1 |
| "Practice options" (SDK lab-sheet) | score-player, song-studio | 2 |
| "Input: Microphone" + "Advanced" | looper | 1 |
| none (everything visible) | staff-paper, vocal-warm-ups, song-studio, score-player (only lab-sheet's own) | 4 |
| Phone sheet title for all of them | "Settings" (panel.ts) | all |
Progress disclosures use six different names: "Your intervals" (fretboard, interval-ear, note-reader), "Your chords" (interval-ear, keyboard-shapes), "Your scales", "Your strings", "Your key signatures", "Your accuracy" (staff-writer).

### 2.5 Right / wrong / finished words
| Concept | Variants (templates) |
|---|---|
| Right | "Correct!"/"Correct: X." (interval-ear); "Right: X." (key-signature-reader, note-reader, staff-writer); "Yes: X"/"Yes, X." (fretboard-shapes, keyboard-shapes); "Clean at N BPM" (gap-click-ramp); "Clean run:" (rhythm-reading); "Got it" (trade-fours); "Nice" (sing-back); "Well played: N%" (sight-reading-listen). 8 variants / 10 files |
| Wrong | "That was X. Tap your answer to hear the difference." (interval-ear); "It's X: notes." (fretboard-shapes, keyboard-shapes, note-reader chords); "X is a Y (…)" (note-reader intervals); "Not quite: …" (staff-writer, keyboard-shapes build, sing-back); "Not quite." (key-sig write); "Needs work at N BPM" (gap); "Close"/"Have another go" (trade-fours); "Wrong note (…)" (sight-reading). Visible words differ from the screen-reader announce "Correct"/"Wrong" in shapes templates. |
| Try again | only sight-reading-listen (button label `:1662`, plus hint text) |
| Finished | "Time! N right out of M in 60 seconds." (key-sig, note-reader); "Time's up: N right of M." / "Challenge done: …" (staff-writer); "N in 60 seconds. Best: M." / "New best: N in 60 seconds!" (fretboard-shapes, keyboard-shapes); "Time's up: N minutes." (metronome); "Done: up to X major…" (vocal-warm-ups); "Done. Press Start to go again." (sight-reading Wait) |
| Score | "Score 0 / 0" (fretboard-shapes, interval-ear, key-sig, note-reader, staff-writer); "In tune 0 / 0" (sing-back); "Score N" (rhythm-reading, sight-reading) |
| Best | "Best challenge" (shapes), "Best streak" (interval-ear, key-sig, note-reader), "Best" (staff-writer, note-reader), "Best level" (sing-back), "Best for this pair", "Best hold", "Best full pass", "Best clean average", "Best race" |

### 2.6 Wrong answer: waits or auto-advances
| Variant | Templates |
|---|---|
| Practice: right waits unless "Go on…" box; wrong always waits | interval-ear, key-sig, note-reader |
| Practice: both wait for Next, no box | fretboard-shapes, keyboard-shapes, staff-writer |
| Challenge, right/wrong ms | fretboard-shapes 350/1600; keyboard-shapes 350/1600; key-sig 500/2000; note-reader 500/1600 (intervals), 500/1800 (scales), 500/2200 (chords); staff-writer 700/waits |
| "Go on…" delay | interval-ear 1500 (intervals), 1800 (chords); key-sig 1400; note-reader 1400 (intervals, scales), 1600 (chords); staff-writer none |
| Checkbox label | "Go on to the next one after a right answer" (interval-ear), "Go on by itself after a right answer" (key-sig, note-reader) |
| Weighting checkbox | "Ask the ones I miss more often" (interval-ear, key-sig, note-reader); "Ask the strings I miss more often" (fretboard-shapes) |

### 2.7 Keys other than K, Space, 1-9
| Key use | Templates |
|---|---|
| Space = tap, only while running | chord-change-minute, groove-pads, polyrhythm (+F/J), gap-click-ramp |
| Space = tap always (swallows Start) | rhythm-reading (+F/J), trade-fours |
| Space = play/stop (own handler) | score-player (once, skips controls), practice-randomizer (`key === " "`), tab-riff-trainer (only on the tab) |
| Space = clean rep / play | video-loop-practice (mode dependent) |
| Space = Record pedal | looper |
| Enter | looper play/pause; note-reader Next; staff-writer Check then Next; key-sig; video-loop link/search fields |
| Arrows | standard-metronome Up/Down tempo; chord-play-along Left/Right bar; video-loop Left/Right 2 s; tab-riff move |
| Letters | looper Z/T/C; chord-change-minute Backspace/Z undo; practice-randomizer R; key-sig a-g, #, -; tab-riff H P S B V X M N; video-loop [ ] , . M - =; computer piano A-' (any lab-keyboard page) |
| Only global keys | fretboard-shapes, interval-ear, keyboard-shapes (piano keys), sight-reading-listen, sing-back, song-studio, staff-paper, theory-calculator, vocal-warm-ups |

### 2.8 Microphone request
| When | Templates |
|---|---|
| On the main Start/Next press | sing-back (every press), sight-reading-listen (Start), looper (first Record, + "Allow microphone") |
| On choosing "mic" in an input select (and on Play) | gap-click-ramp, polyrhythm-trainer, rhythm-reading, trade-fours |
| Own listen button | chromatic-tuner "Start listening", note-reader "Start listening", fretboard-shapes "Listen", vocal-warm-ups "Find my range", chord-change-minute "Check my chord" |
| Checkbox | chromatic-tuner drone "Measure my notes" |
Denied text: "Microphone off." (tuner); "<msg> You can tap the fret instead." (fretboard); "<msg> Choose Keys on screen under Advanced instead." (note-reader); "<msg> Choose Keys on screen in Settings to try it without." (sight-reading); "<msg> You can still listen and sing along." + "Microphone off: sing it back, then press Next" (sing-back); select reverts to "tap" with raw message (gap, polyrhythm, rhythm-reading, trade-fours); raw message (vocal, chord-change); long "The microphone is blocked. Turn it back on…" (looper). The raw `error.message` text is from the app, not these files (unclear what it says).
Mic label words: "Start listening", "Listen", "Allow microphone", "Find my range", "Check my chord", "Microphone" (select option), "Microphone (instrument or voice)" (note-reader).

### 2.9 Names of the same concept
| Concept | Variants |
|---|---|
| Key / tonic / root | "Key" (practice-randomizer, theory-calculator, song-studio, key-sig), "Tonic" (note-reader scales, theory-calculator scale), "Root" (note-reader chords, theory-calculator chord, fretboard-shapes and keyboard-shapes step label), "Starting note" (trade-fours), "Notes to start from" (staff-writer), "Note" (tuner drone) |
| Level / difficulty | "Level" (rhythm-reading, sing-back "Level"/"Start at level"), "Difficulty" (trade-fours), "Chords" level select (practice-randomizer), "Keys"/"Which ones" (others) |
| Speed-up | "Speed trainer" (standard-metronome), "Speed up when clean" (polyrhythm), "Speed up each cycle by" (gap-click-ramp), "Tempo increase per pass"/"Add each pass" (chord-play-along), "Speed up each pass" (video-loop, lab-sheet), "Speed up" + "every … loops" (tab-riff-trainer), "Speed-up per pass (%)" (video-loop) |
| Loop / repeat / section | "Loop the hard part"/"Loop these bars"/"Times through" (chord-play-along), "Loop"/"Loop the bars" (score-player, sheet), "Loop"/"Loop start"/"Loop end"/"Passage"/"Passes"/"Pause between repeats" (video-loop), "Loop length" (looper), "Sections: press one to loop it" (song-studio), "Repeat tempo" (gap-click-ramp) |
| Volume / level | "Volume" (tuner slider), "Bass volume"/"Chords volume"/"Drums volume" (chord-play-along), "Loop volume" + layer "Volume" (looper), "Input level" (looper), "Level" is also difficulty |
| Count-in | "Count-in" select (chord-play-along, gap-click-ramp, standard-metronome, sheet checkbox), "Count in one bar" (looper), "With the beat (count-in)" (sight-reading) |
| Hear again | "Replay" (interval-ear), "Hear it" (note-reader, sight-reading, chord-play-along shapes), "Hear it again" (sing-back), "Hear the key", "Hear mine"/"Hear the answer", "Listen again" (song-studio), "Hear your take"/"Hear your timing" |
| Next question | "Next" (shapes, key-sig, note-reader, staff-writer, vocal "Next ›"), "Next key", "Next tune", "New rhythm", "New chords", "Start attempt" |
| Record | "Record" (looper pedal, song-studio), "Record yourself" (video-loop), "Record my singing" (sing-back) |
| Manifest title vs file | differs for 10 of 26: gap-click-ramp = "Timing Trainer"; interval-ear = "Ear Trainer"; note-reader = "Staff Reader"; sight-reading-listen = "Play It as Written"; video-loop-practice = "Loop a Passage"; chromatic-tuner = "Tuner and Drone"; looper = "Looper Pedal"; practice-randomizer = "Random Chord Progression and Rhythm"; staff-paper = "Print Blank Staff Paper"; key-signature-reader = "Key Signatures: Read and Write". All 26 `id` equal the file name. |

### 2.10 Destructive / saving
| Behaviour | Templates |
|---|---|
| Shared inline confirm "Delete “name”?" (`lab-shelf`) | score-player, sight-reading-listen |
| Two-tap "Tap again to delete" (4 s) | tab-riff-trainer (delete riff) |
| Immediate, nothing | looper Clear and layer Delete, video-loop "✕" saved passage and "Reset count", chromatic-tuner "Reset best hold", keyboard-shapes "Clear keys", theory-calculator "Clear", staff-writer "Start over", standard-metronome "Save as my pattern" (overwrite), tab-riff "Clear" |
| Undo offered | looper (Undo/Redo), tab-riff (Undo, Ctrl+Z), video-loop (Undo last rep), chord-change-minute (−1), groove-pads ("Undo groove load") |
| `confirm()` anywhere | 0 templates |
Saving of progress is silent autosave (`lab.save`); explicit "Save" wording: "Save MIDI", "Save audio", "Save as WAV", "Save PDF", "Save as MusicXML", "Save as MIDI", "Save the chord chart" vs "Copy chart" (video-loop), "Save passage", "Save to my riffs", "Save as my pattern", "Keep as takes".

## 3. SDK elements (`packages/sdk/src/ui/elements`) and who uses them
Static markup plus `document.createElement("lab-…")`; elements made with a computed tag name would not be found.
| Element | Templates | n |
|---|---|---|
| lab-tempo | chord-change-minute, chord-play-along, gap-click-ramp, groove-pads, polyrhythm, rhythm-reading, sight-reading-listen, standard-metronome, tab-riff, trade-fours | 10 |
| lab-slider | chord-play-along, chromatic-tuner, fretboard-shapes, gap-click-ramp, groove-pads, key-sig, note-reader, standard-metronome, vocal-warm-ups | 9 |
| lab-keyboard | note-reader, practice-randomizer, score-player, sight-reading-listen, video-loop-practice, chord-change-minute*, chord-play-along*, keyboard-shapes* (*created in JS) | 8 |
| lab-play-button | chord-play-along, chromatic-tuner, gap-click-ramp, groove-pads, polyrhythm, rhythm-reading, standard-metronome, trade-fours | 8 |
| lab-accuracy | fretboard-shapes, interval-ear, key-sig, keyboard-shapes, note-reader, staff-writer | 6 |
| lab-timing | gap-click-ramp, groove-pads, polyrhythm, rhythm-reading, sight-reading-listen, trade-fours | 6 |
| lab-staff | key-sig, note-reader, rhythm-reading, sing-back, staff-writer | 5 |
| lab-fretboard | fretboard-shapes, tab-riff-trainer, chord-change-minute*, chord-play-along* | 4 |
| lab-staff-input | key-sig, staff-writer, theory-calculator | 3 |
| lab-beats | gap-click-ramp, standard-metronome | 2 |
| lab-score | rhythm-reading, sight-reading-listen | 2 |
| lab-note-highway | sight-reading-listen, tab-riff-trainer | 2 |
| lab-lanes | song-studio, video-loop-practice | 2 |
| lab-sheet | score-player, song-studio | 2 |
| lab-shelf | score-player, sight-reading-listen | 2 |
| lab-pads, lab-tuner, lab-pitch-trace, lab-tab | groove-pads; chromatic-tuner; sing-back; tab-riff-trainer | 1 each |
All 19 defined elements are used by at least one template. Zero shared elements: looper, staff-paper. Not an element at all (exists only as a class or repeated markup): the segmented mode switch (`lab-segmented` class in 16 templates), the Score/Streak/Best stats row (hand-written in 7: fretboard-shapes, interval-ear, key-sig, keyboard-shapes, note-reader, staff-writer, sing-back), the Advanced `<details>` (hand-written in 21), the "Stop to change these." lock note (7: chord-change-minute, fretboard-shapes, key-sig, keyboard-shapes, note-reader, sight-reading-listen, staff-writer), the Challenge flow.

Hand-written where a shared element already does the job:
- Start/Stop as own button instead of `lab-play-button`: chord-change-minute, tab-riff-trainer, vocal-warm-ups, practice-randomizer, looper (Play/Pause/Stop), video-loop (recording Play), interval-ear, sing-back, sight-reading-listen, rhythm-reading's "Start the take" (10 templates).
- Tempo as own number or slider instead of `lab-tempo`: practice-randomizer, looper (with own tap-tempo algorithm: 6 taps/2 s vs `tap-tempo.ts` 8 taps/3.3 s), vocal-warm-ups, gap-click-ramp Offbeats and Tempo switch drills (4 places).
- Own `<input type=range>` instead of `lab-slider`: looper (`:860`, per-layer `:2300`), lab-sheet's Speed (inside the SDK element).
- Own "Start listening" button while `lab-tuner` has one built in: chromatic-tuner (hides the built-in with CSS `:73-75`, `:244-246`).
- Own accuracy: sing-back "In tune"/"Average off" tiles, no `lab-accuracy`.

## 4. Things not checked
- Nothing run: no browser, no tests; the first-state and "Start with nothing touched" claims are from markup and handlers, not observation. Unclear: whether fretboard-shapes and keyboard-shapes ask a question on load, whether groove-pads' default "My saved pattern" is empty on first use, theory-calculator and staff-paper details (read only at outline level).
- The words in `error.message` for a refused microphone (come from the app/protocol, `apps/web/src/sandbox/MicBlocked.tsx`, not read).
- Host chrome (headings, Settings button, library names in `apps/web`) beyond `ToolFrame.tsx:1240`; mobile apps; translations.
- Behaviour of `lab-timing`, `lab-keyboard`, `lab-score` internals (their own buttons/labels), `lab-sheet` beyond the bar markup, `lab-shelf` beyond the delete confirm.
- Hidden-mode DOM in multi-tool files: control counts mix all modes; which controls show in which mode was not separated.
- Per-template `.test.ts` files and `catalog-status.ts` (names there), template README table.
- Elements created with a variable tag name, and strings built far from their use (feedback wording was found by pattern search, so a variant outside my word list may be missed).
