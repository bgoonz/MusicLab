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
  `time` would sound early. Merged into `main` as `a2e16ec1`, not deployed yet (it goes out with the next
  sandbox deploy). Full Playwright on the branch: 1098 passed, 7 skipped, 2 failed that passed alone on reruns
  (computer-keys' octave shift before any key is held, 4 of 4; the tab riff trainer's palette, 3 of 3).
  [Resume file](../../archive/resume/done/songs-and-sound/press-sound-now.md).
- **Found, not changed:**
  - The routine's "time's up" chime (`PlayRoutinePage.tsx` `chime()`) makes its context from a timer, with no
    tap. The app's web view lets it play; iPhone Safari may keep it suspended (silent). Check on a phone first.
  - Transposing or focusing a file in the media panel rewires the playing graph at once
    (`sandbox/mediaGraph.ts` `set()`): a small tick and about 20 ms of gap. A 20–30 ms crossfade would remove
    it, if Bryan hears it as a problem.
  - A tool's own button or pad that calls `lab.sound.drum(name)` or `note(p)` with no time still waits 0.1 s.
    Fixing that for AI-made tools means documenting `pressTime` in the reference: a product decision.
- **Pass 2 (Bryan: more skills, no bloat, usable outside Claude, read only when needed):**
  - **Searched:** Firebase's official skills, Cloudflare's, Capawesome's Capacitor skills, Vercel's React rules,
    Microsoft's Playwright CLI skill, WCAG audit skills and an ABC-notation skill. Each was checked against the code.
  - **Kept one:** `firestore-rules-review`, from Google's `firebase-security-rules-auditor` (Apache 2.0). On
    `firestore.rules` it found real gaps, not fixed yet:
    - `posts` store `username` and `displayName` from the writer, unchecked against their `publicProfiles`
      doc, and Discover and the post page show them: a post can claim someone else's name.
    - A comment's `name` is free text.
    - `sharedRoutines` and their `recaps` have no `keys().hasOnly`, and a recap doesn't check that its routine exists.
  - **Dropped:**
    - **Cloudflare:** the Worker already follows it (constant-time signature checks, Web Crypto). Its one
      catch: `wrangler.toml` has no `[observability]`, so there are no stored Worker logs, only `wrangler tail`.
      That is Bryan's call.
    - **Capacitor, React rules, Playwright CLI, WCAG:** generic or Next.js-shaped, or the repo's docs already
      cover them.
    - **ABC notation:** plays through the speakers, against the silent-test rule.
  - **Folded and retired:** `sound-design` became `web-audio/references/sound-design.md`, read only when a
    sound is designed. `ai-music` went to [retired skills](../../archive/retired-skills/README.md): unused.
  - **Shared and kept small:** each skill in `.claude/skills/` is linked from `.agents/skills/` (Codex, Cursor,
    Gemini CLI, Copilot). Descriptions, the only part in every session's context, are cut to 300
    characters or less (health-check's was 640). The Sunburst block moved out of `AGENTS.md` into its skill.
    `scripts/coordination.test.ts` checks the name, description length and link of every skill.
- **Already right, checked:** one engine and its lint rule, Stop's queue and music bus, envelopes (no
  exponential ramp to 0, a set before each ramp), live gain changes through `setTargetAtTime`, the soft
  clippers, contexts closed on the way out, the live lesson's look-ahead metronome, iPhone audio sessions, no
  raw Web Audio in any template, worklets guarding a missing input.
