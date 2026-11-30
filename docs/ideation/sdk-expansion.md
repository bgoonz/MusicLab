# Practice SDK expansion

The [Practice SDK](../../packages/sdk/REFERENCE.md) provides a musical clock, instrument and drum playback, theory functions, ABC notation rendering, interactive components, and per-tool JSON persistence. These proposals focus on capabilities that several built-in or generated tools could reuse.

## Timing, playback, and notation

1. **Musical ranges and loops.** Schedule, repeat, and jump to ranges by bar and beat, with optional count-in, repeat count, and tempo changes at loop boundaries. Chord Play-Along and sight-reading could share the same loop behavior.
2. **Backing tracks with independent parts.** Schedule chord, bass, drum, and click parts on the same clock. Give each part its own mute, solo, and volume controls, with changes that can land on a downbeat.
3. **Performance matching.** Compare expected events with timestamped taps or notes. Return early and late offsets, misses, extra inputs, and a summary per bar. Support configurable timing windows and latency offsets so different tools can score consistently.
4. **Interactive score rendering.** Extend ABC rendering with measure selection, note highlighting, and a playhead that follows the clock. Expose score positions so a tool can link a timing result to the relevant note or rest.
5. **Seeded exercise generation.** Add an optional seed to the random helpers so a tool can recreate an exact rhythm, melody, or quiz from a compact identifier. Useful for benchmarks, assignments, and sharing a specific exercise.
6. **Reusable musical patterns.** Provide reusable rhythm, drum, and comping patterns represented as beat-relative events. Let tools transpose a pattern, change its tempo, or use it in call-and-response with the same playback code.
7. **Instrument voicings.** Build on the existing theory helpers and fretboard component with playable guitar shapes, keyboard inversions, range constraints, and suggestions for nearby voicings across chord changes.

## Input, audio, and host integration

8. **Unified performance input.** Expose timestamped note and onset events through one interface for taps, MIDI, and microphone analysis. Let the host handle permission prompts and expose pitch confidence and cents deviation for mic-based drills. The [microphone and MIDI broker](../roadmap.md#phase-6--microphone-and-midi) already ships.
9. **User-selected audio.** Let the host open a local audio file and give tools a scoped playback handle with seek, loop, and pitch-preserving slowdown. Expose waveform peaks for a reusable region selector.
10. **Take capture and aligned playback.** Provide a host-managed recording session that can start at a scheduled count-in and play back against a reference at the same musical offset. Give tools control over take selection and annotations while keeping audio separate from their JSON state.
11. **Session results.** Add an optional structured result event alongside `lab.save()`. A tool could report duration, completed reps, and named measurements to a host practice history while keeping its preferences and drill-specific state in its existing storage.
12. **Configurable tool presets.** Let tools publish a validated settings schema for values like tempo, clef, difficulty, and progression. The host could save those values in a routine or teacher pack and pass them back when opening the tool.

## Suggested starting point

Start with **musical ranges and loops** and **performance matching**. Chord Play-Along and Rhythm Reading offer concrete places to try both with the current SDK inputs. **Configurable tool presets** would then let Today’s Practice reopen drills with the intended settings. Audio import and recording would involve new host capabilities.

## Aria-inspired SDK proposals

- **Score excerpts as drill inputs.** Explore a host-side MusicXML import that hands tools a selected passage as timed notes, rests, parts, measures, and written tempo changes. A student could reuse the same excerpt in sight-reading, rhythm, and play-along drills. Start with one part and an explicitly selected range. [Aria score import](https://github.com/hdi200/aria/blob/main/README.md#supported-files)
- **Tempo maps with a practice-speed multiplier.** Extend the clock so 70% playback scales every written tempo in a passage and tools can show the effective BPM at the current bar. Pair this with the proposed musical ranges to run repeatable ramps on excerpts that change tempo. [Aria practice playback state](https://github.com/hdi200/aria/blob/main/MuseReaderiOS/MuseReaderiOS/Models/ScoreReaderStatePlayback.swift)
- **Measure anchors for reusable score cues.** Extend interactive score rendering with measure identifiers that tools can use for annotations, loop boundaries, and feedback. Keep an anchor attached to its measure as the view resizes or reflows. [Aria annotation model](https://github.com/hdi200/aria/blob/main/MuseReaderiOS/MuseReaderiOS/Models/ScoreAnnotations.swift)

See [platform ideas](ideas.md) and [custom tool ideas](custom-tool-ideas.md) for the user-facing features these APIs could support.
