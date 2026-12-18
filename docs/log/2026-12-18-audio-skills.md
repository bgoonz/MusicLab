# 18 December 2026: audio skills, and an audio review against them

Bryan asked for public Web Audio skills, mixed and cut down for this project, and then a review of the app
against them that changes only what actually improves.

- **Skills (`0bc9a40f`, main):** `.claude/skills/web-audio` (rules: which layer, context lifecycle, envelope
  rules with ids, timing, worklets, silent tests), `sound-design` (clicks, cues and chimes for practice, and
  "warmer"/"snappier" turned into parameters) and `ai-music` (ElevenLabs Music API, reference only: nothing
  uses it; spend and the key need Bryan). Sources: hamzabellouch `web-audio-api-synthesis`, dannyjpwilliams
  `ui-sound-design`, elevenlabs `music` (all MIT) and plyght `tonejs-skill`, about 190 KB cut to 13 KB.
  Their preview page, analyser script, Python, CLI, inpainting and finetune parts were left out.
- **Fixed (`claude/press-sound-now`):** `<lab-keyboard sound>` (mouse, MIDI, computer keys),
  `<lab-fretboard sound>` and `lab.sound.hold` started each note at `Tone.now()`, the audio clock plus Tone's
  0.1 s look-ahead, so every key sounded 0.1 s late on top of the speakers' delay. They now play at
  `lab.sound.pressTime()` (clock + 10 ms). `press-sound.spec.ts` measures it: 0.100 s before, about 0.01 s
  after. The no-time default of `lab.sound.note` stays, or tools that play inside a clock callback without its
  `time` would sound early. [Resume file](../resume/press-sound-now.md).
- **Found, not changed:**
  - The routine's "time's up" chime (`PlayRoutinePage.tsx` `chime()`) makes its context from a timer, with no
    tap. The app's web view lets it play; iPhone Safari may keep it suspended (silent). Check on a phone first.
  - Transposing or focusing a file in the media panel rewires the playing graph at once
    (`sandbox/mediaGraph.ts` `set()`): a small tick and about 20 ms of gap. A 20–30 ms crossfade would remove
    it, if Bryan hears it as a problem.
  - A tool's own button or pad that calls `lab.sound.drum(name)` or `note(p)` with no time still waits 0.1 s.
    Fixing that for AI-made tools means documenting `pressTime` in the reference: a product decision.
- **Already right, checked:** one engine and its lint rule, Stop's queue and music bus, envelopes (no
  exponential ramp to 0, a set before each ramp), live gain changes through `setTargetAtTime`, the soft
  clippers, contexts closed on the way out, the live lesson's look-ahead metronome, iPhone audio sessions, no
  raw Web Audio in any template, worklets guarding a missing input.
