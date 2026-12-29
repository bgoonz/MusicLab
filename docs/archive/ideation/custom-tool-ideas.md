# Practice Lab custom tool ideas

> **Sorted by area (2 December 2026):** open items from this doc are in [proposals](../../proposals/README.md) (templates, community and teaching), with current status. This doc is kept as written.

New exercises and upgrades to [existing templates](../../../templates/README.md).

1. **Loop the hard part.** Select two bars in Chord Play-Along, get a count-in, and repeat the transition. Start at 60 BPM, raise the tempo after a set of clean reps, and then put the bars back in context. An “again” button repeats at the same tempo.
2. **Follow the music by ear.** Hear a short phrase, tap back its rhythm, then find the notes on the on-screen keyboard or fretboard. Offer a slower replay and a first-note hint. A chord version could ask where a progression wants to resolve.
3. **Play your instrument and get feedback.** Play a short line on a MIDI keyboard and see which notes landed early or late. Sing against the drone and see whether you tend to settle sharp or flat. Both experiences could build on the [microphone and MIDI work](../records/roadmap.md#phase-6--microphone-and-midi).
4. **The band drops out.** Build a groove with Groove Pads, then mute the whole band for a few bars while you keep playing. Hear how closely you line up when it returns. Progress to subtler cues by leaving only the bass or the hi-hat in the mix.
5. **Trade fours.** Alternate four bars with a virtual bandmate. Hear a short drum fill or melodic idea, then answer it over the same groove. Starter prompts could ask you to echo the rhythm, change the ending, or leave space before your answer.
6. **Take it through the keys.** Enter a progression once and practice it in keys you select. Choose whether the next key appears ahead of time and whether chord symbols or Roman numerals guide you. A pianist could work a ii–V–I around the circle of fifths without rewriting it.
7. **One-take sight-reading.** Generate a fresh four- or eight-bar passage for a selected clef, range, and rhythm level. Show a brief scan period, count in, and keep the beat moving through mistakes. Afterward, let the player isolate a difficult measure and try a new passage at the same level.
8. **Hear your timing.** Extend Rhythm Reading with a replay that layers your taps over the target rhythm. See and hear whether you rush after rests or drag on syncopated notes, then retry that fragment at a slower tempo.
9. **Chord voicing lab.** Pick an instrument and a progression, then try different ways to play the same changes. A guitarist could find shapes within five frets, while a pianist could hear how nearby inversions make the top line move smoothly.
10. **Practice with your own audio.** Open a local recording, mark a section, and loop it with pitch-preserving slowdown. Save the loop points and a note for next time. This would work for a teacher’s demo, a rehearsal recording, or a reference track the musician already has.
11. **Record, listen, retry.** Record two short takes with the same backing track and count-in. Switch between them at the same point and add a note like “cleaner entrance in the second take.” This gives players a way to judge phrasing and tone alongside timing and pitch feedback.

**Suggested starting point.** Add section loops to Chord Play-Along as a drill that musicians can include in Today’s Practice.

## Aria-inspired tool proposals

- **Practice at a percentage of the written tempo.** Add 50%, 70%, 85%, and original-speed presets to score-based drills. Show the resulting BPM, remember the speed for each piece, and put count-in and click controls next to it. [Aria practice panel](https://github.com/hdi200/aria/blob/main/MuseReaderiOS/MuseReaderiOS/Views/ScoreReaderPracticePanel.swift)
- **Ramp a section to performance tempo.** Extend Loop the hard part with a start speed, target speed, and estimated time to target. Keep repeating at the target until the player stops. [Aria tempo ramp](https://github.com/hdi200/aria/blob/main/MuseReaderiOS/MuseReaderiOS/Views/ScoreReaderTempoRampSheet.swift)
- **Play your part with the ensemble.** For Chord Play-Along, let a player solo the bass to hear its line, then mute it and take over while the other parts continue. A later score-based version could do the same with imported parts. [Aria mixer](https://github.com/hdi200/aria/blob/main/MuseReaderiOS/MuseReaderiOS/Views/ScoreReaderMixerPanel.swift)

## Community starters inspired by musictheory.net

Seed the community catalog with starter tools that musicians can launch as-is or remix in the Workshop. Use Practice Lab’s own interface, question banks, and explanations. Give each starter a clear practice goal and a few settings that teachers and learners can change.

## Modify and discover tools

- **Modify from every open tool.** Add a Modify action wherever a tool can be opened: built-in,
  personal, published, or configured from a shared link. The Workshop starts from the open version
  and asks for the change. On save, offer **Replace this copy** or **Keep both**. Published tools are
  forked first; changes never overwrite the community publisher's version.
- **Infer the category.** Have AI suggest a category from what the tool teaches and does. Show the
  suggestion during creation or modification and let the user correct it. Use the resulting category
  consistently in personal and community libraries.
- **Community library page.** Create a dedicated catalog with search and filters for category, skill
  goal, instrument, difficulty, and recency/popularity. Each entry should state what it helps the
  musician practice and provide direct open and remix actions. Support publish, preview, unpublish,
  reporting, moderation, and takedown.
- **Conversational tool finder.** Let musicians describe what they want to improve and return
  relevant published tools with a short explanation of each match. Use a separate, lower-cost
  OpenRouter model for this discovery assistant than for tool creation; keep that model configurable
  independently so discovery traffic does not incur creation-model costs.
- **Creation default.** Start new tool generation at medium reasoning effort. Keep the setting
  adjustable and preserve a user's saved preference.

### Exercises

| Starter family        | Modes to offer                                                                                               | Practice Lab starting point                                                                                 |
| --------------------- | ------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------- |
| Staff recognition     | Name a written note, key signature, interval, scale, or chord.                                               | Use Note Reader for the note mode and add prompts for the other four.                                       |
| Staff construction    | Place a note, fill in a key signature, or build an interval, scale, or chord.                                | Start with keyboard or accidental controls that update the staff.                                           |
| Keyboard recognition  | Name a highlighted note, find a named note on the keys, or identify a highlighted interval, scale, or chord. | Extend Keyboard Note Finder with both prompt directions and multi-note questions.                           |
| Fretboard recognition | Identify a marked note, interval, scale, or chord shape.                                                     | Extend Fretboard Finder with multi-position questions and configurable string and fret ranges.              |
| Ear training          | Match a heard note on the keyboard, name a note by ear, or identify a heard interval, scale, or chord.       | Adapt the existing interval, scale, and chord quizzes. For single notes, offer an optional reference pitch. |

[Source exercise catalog](https://www.musictheory.net/exercises)

### Calculators and utilities

| Community starter     | What it does                                                                                                                         |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| Accidental helper     | Given a note spelling and key signature, show whether the staff needs a sharp, flat, natural, or no accidental.                      |
| Interval builder      | Choose a starting note, interval, and key to see and hear the resulting pair.                                                        |
| Scale builder         | Choose a tonic and scale type to get the spelled scale, staff view, and playback.                                                    |
| Chord builder         | Choose a root, chord quality, and key to get the notes, with block and arpeggiated playback.                                         |
| Roman numeral decoder | Enter a key and an analysis symbol such as ii⁶ to get the chord spelling and hear it in context.                                     |
| Twelve-tone matrix    | Enter a tone row and generate a matrix with labeled transformations and playable rows.                                               |
| Tap-to-tempo          | Tap a steady pulse to estimate BPM, then open a Practice Lab metronome at that speed. Build on the SDK’s existing tap-tempo control. |
| Printable staff paper | Choose page size, staves per page, and optional clefs or barlines, then print or save the sheet.                                     |
| Quick piano           | Open a playable on-screen keyboard for checking pitches and trying a phrase or chord. Reuse the SDK keyboard component.              |

[Source tool catalog](https://www.musictheory.net/tools)

### Teacher workflows

- **Share a configured drill.** Let teachers choose settings such as clef, pitch range, answer choices, and question count, then share a link that opens the preset. Build on the teacher-to-student practice pack proposal.
- **Check an exercise result.** Give students a shareable completion code so a teacher can check the exercise, settings, and recorded result. Decide what the code can verify before using it for scored assignments.

[Source teacher tools](https://www.musictheory.net/exercises#teachers)

**First community batch.** Publish staff note recognition, keyboard note finding in both directions, and interval ear training using the existing templates. Add staff construction and the Roman numeral decoder next to give learners a way to apply what they recognize.

See [platform ideas](ideas.md) and [SDK expansion](sdk-expansion.md).
