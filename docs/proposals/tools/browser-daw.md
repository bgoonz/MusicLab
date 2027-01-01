# A browser DAW in Practice Lab

Research from 4 December 2026. The question was whether an open-source, browser-based DAW exists
that can be used commercially, and, if so, which one belongs inside Practice Lab and where.

**Recommendation:** do not embed a DAW. The only project worth borrowing from is
[Waveform Playlist](https://github.com/naomiaro/waveform-playlist) (MIT), and only as a reference
for a small host-owned timeline on top of the saved audio library
([media and recording, item 3](../sdk/sdk-media-and-recording.md#3-a-saved-audio-library-roadmap-phase-16)).
[openDAW](https://opendaw.studio) is the one real open-source browser DAW. Its AGPL licence and its
own audio engine make it a poor fit for this app. A paid commercial licence from its author would
still leave it as a separate studio, not a practice tool.

This is a reading of public licences and repositories, not legal advice. Recheck the licence file
before depending on any of these projects.

## What "commercial use" means

Two different things get called commercial use, and the licences treat them differently.

**Making music with the program.** Selling recordings, teaching with the app, or charging for
Practice Lab does not, by itself, put the music under the program's licence. The GPL and AGPL both
say the output is covered only when the output itself is a covered work. A take, a loop, or a mix
is the musician's.

**Shipping the program inside a product.** Practice Lab is a closed, paid site. Copying a DAW into
it, or running a modified copy for visitors, is distribution or public network use. That is where
the licence matters:

| Licence  | Making music with it | Putting it in a closed app or a closed site                                    |
| -------- | -------------------- | ------------------------------------------------------------------------------ |
| MIT      | Allowed              | Allowed, if the copyright and licence notice stay with the code                |
| GPL-2.0  | Allowed              | The combined work has to be released under the GPL                             |
| AGPL-3.0 | Allowed              | Same copyleft, and it also applies when users reach the program over a network |

A permissive licence still does not cover bundled pieces that keep their own terms. AudioMass's
MP3 encoder is LGPL. NyxMix's noise model is BSD. openDAW's Matchering-based mastering tool is
GPL-3.0 and is left out of openDAW's commercial licence.

## What is actually a browser DAW

Checked 4 December 2026.

### openDAW — the only full one

[openDAW](https://github.com/andremichelle/openDAW) (about 2,500 stars, TypeScript, created
February 2025, last push the day of this research) is a browser DAW: arrangement, instruments,
effects, recording, and [WebCLAP](https://github.com/andremichelle/openDAW) plugins. The hosted
app is [opendaw.studio](https://opendaw.studio). No account, no ads.

It is dual-licensed, as stated in the [open-source manual](https://opendaw.studio/manuals/open-source)
and the repository README:

- **AGPL-3.0-or-later.** Use, modify, and distribute it, including over a network, as long as the
  combined work is released under AGPL-compatible terms. Running it privately has no extra duty.
- **A commercial licence** for closed-source software or a closed SaaS product. Request it from
  openDAW's maintainer (contact on [opendaw.org](https://opendaw.org)) with the company, the product, and the expected volume.

The Matchering mastering port (GPL-3.0, by Sergree) is part of the studio only, not the SDK, and
the commercial licence does not cover it.

### Waveform Playlist — a mature MIT editor library

[naomiaro/waveform-playlist](https://github.com/naomiaro/waveform-playlist) (about 1,700 stars,
started 2013, MIT) is a multitrack Web Audio editor and player on Tone.js. It draws waveforms,
moves and trims clips, records, runs Tone.js effects, exports WAV, and loads MIDI for piano-roll
display and SoundFont or PolySynth playback. Trim and split do not yet edit the notes inside a
MIDI clip. It is published as packages (`@waveform-playlist/*`, and a web-component layer), so a
host draws its own controls around it. It is an editor library, not a finished studio.

### Toneflix Studio — a new MIT engine

[toneflix/studio](https://github.com/toneflix/studio) (MIT, copyright 2026 Toneflix, repository
created 1 November 2026) is meant to drop into another web app: movable clips, a mixer, recording
onto the timeline, a piano roll, a step sequencer, and Web Audio Module plugins. The project page
([toneflix.github.io/studio](https://toneflix.github.io/studio)) calls project exchange with
desktop DAWs a roadmap item, and the README says the timeline, waveforms, playback, and recording
are in, and the project is early. On the day of this research the repository had no community to
speak of. Fine to watch. Too new to bet the product on.

### AudioMass — an MIT waveform editor

[pkalogiros/AudioMass](https://github.com/pkalogiros/AudioMass) (hosted at
[audiomass.co](https://audiomass.co)) is a single-file browser editor: record, cut, paste, effects,
and mixdown, with no backend. The original code on the `production` branch is MIT (copyright
2018–present Pantelis Kalogiros). Bundled libraries keep their own licences; the about page names
the MP3 encoder as LGPL. An older GitHub issue records that the repository once had no licence
and that the author wanted integration into other products more than a cloned, ad-filled copy of
the editor itself. The licence file now grants that integration. It is closer to Audacity than to
a sequencer.

### NyxMix — a new MIT Audition-style editor

[Open-Cosmic-Software/nyxmix](https://github.com/Open-Cosmic-Software/nyxmix) (version 0.1.0,
October 2026) is a browser multitrack editor aimed at restoration, spectral repair, and loudness,
with a UI plus REST and MCP. The `LICENSE` file is MIT (copyright 2026 Open Cosmic Software).
The bundled RNNoise model `models/sh.rnnn` ("somnolent-hogwash", Gregor Richards) is BSD. GitHub's
detected licence field said "Other" in search; the file itself is the MIT text. A handful of
stars. An audio-repair editor, not a practice studio.

### Wavacity — Audacity in the browser, GPL-2.0

[Wavacity](https://wavacity.com) ([ahilss/wavacity](https://github.com/ahilss/wavacity)) is Audacity
compiled to WebAssembly. GPL-2.0, same as Audacity; `lib-src` may use other GPL-compatible
licences; the docs are CC BY 3.0. It edits, applies effects, and handles more than one track. It
does not load VST plugins. The GPL covers the program when it is distributed, which includes
serving the compiled app to visitors. Music made with it stays the musician's.

### GridSound — public, and no longer fully open

[gridsound/daw](https://github.com/gridsound/daw) (about 1,900 stars, AGPL-3.0 on the public
repository, usable at [daw.gridsound.com](https://daw.gridsound.com)) looks like the older browser
DAW. The README calls it "half open-source". In February 2025 the author confirmed, on
[issue 103](https://github.com/gridsound/daw/issues/103), that `daw-core`, `gs-api-client`,
`gs-components`, and `samples` had been made private, and wrote that the rest would be made
private too. The public tree cannot be built into the whole application. Fine to try as a website.
A poor base for a product.

### Too small, or not a browser DAW

- [esschillinger/daw-web](https://github.com/esschillinger/daw-web): MIT, a personal multitrack
  mixer with a single star. Nothing to build on.
- [Helio](https://github.com/helio-fm/helio-sequencer) (helio.fm): GPL-3.0 sequencer for desktop
  and mobile, not a web app.
- BandLab, Amped Studio, Soundtrap, Soundation, and Audiotool are browser studios a musician can
  produce in. They are closed source, so there is no code to take.

## Why a DAW fights this app

Practice Lab already has an audio product, and it is a practice tool rather than a studio. The
constraints that matter are in [the overview](../../code-architecture/01-overview.md) and
[the practice SDK](../../code-architecture/05-practice-sdk.md):

- **Tools are untrusted.** A tool is one HTML file in a locked iframe. It cannot fetch, cannot
  touch storage, and cannot open the microphone. It asks the host. A DAW inside the tool would put
  a second, large, trusted-looking app in the one place the app treats as hostile.
- **One audio engine.** `new AudioContext()` is a lint error. The clock, samples, parts, drones,
  and the click share the SDK's Tone.js context so a time from one API means the same thing in the
  others. openDAW, Wavacity, and GridSound each bring their own engine. Waveform Playlist is the
  exception in spirit, because it is already Tone.js, and it still expects to own playback unless
  it is adapted onto the SDK context.
- **The host keeps the sound.** `lab.media` plays the musician's file in `MediaPanel`. `lab.takes`
  and `lab.looper` record in the app, behind `"record"`, and only after a press inside the tool.
  Files are not uploaded. A timeline has to live on that same side of the boundary.
- **The useful pieces already exist, unfinished as a library.** `/audio` (roadmap phase 16, behind
  the `audio` flag) opens a local file, draws a waveform, loops A–B, slows down with pitch kept,
  and records takes lined up with the reference. Markers and named loops ship on `lab.media`. The
  looper records layers, can save a WAV, and can keep a layer as a take; the loop itself goes away
  when the tool closes. The decided next step is a saved audio library, so a recording is added
  once and every tool picks it from the host. A DAW would skip that and replace it.

openDAW's commercial licence would remove the AGPL duty for a closed site. It would not remove the
second engine, the sandbox problem, or the size of a studio (the repository is on the order of a
few hundred megabytes) beside a drill.

## Approaches

### 1. A host timeline, and tools only ask

The same split as `lab.media` and `lab.looper`. The musician arranges on a Practice Lab page. A
tool can ask to play an arrangement, seek, or mute a lane, and it hears state back. It never
receives the audio graph, the files, or a second `AudioContext`. This is the approach that matches
the app.

### 2. Build the small version, and read Waveform Playlist while doing it

The first cut is a few lanes, not a studio:

1. The reference recording, the file already opened on `/audio`.
2. Takes as lanes under it. The app already stores each take with a start offset and the measured
   mic latency.
3. Saved looper layers as further lanes. A WAV saved from the looper, or a layer kept as a take,
   can land here and still be there tomorrow.
4. The markers and A–B loops already saved, drawn on the same ruler.

Waveform Playlist is useful for how it draws peaks, moves clips, and mixes to a buffer. Those
ideas can go into the existing media panel. Taking the whole library is the larger job, because it
expects to own playback, and the "one audio engine" rule is there so the click, the band, and a
recording stay on one clock.

### 3. Leave openDAW as a separate studio, if a studio is ever wanted

A paid licence would allow shipping it closed-source, on its own route, still outside the tool
iframe. The Matchering tool stays out. That is a production feature. It does not help someone run
a drill, and it should not be started instead of the audio library.

Toneflix Studio is the MIT project shaped like approach 1. Revisit it if it is still maintained
and the timeline work starts. Until then it is a prototype.

## Where a timeline earns its place

It helps wherever a musician already has to hear two things at once and line them up.

- **Retry against a recording.** `/audio` already counts in, records a take, and switches between
  the reference and the take at the same point. Lanes would keep the reference underneath on
  listen-back, and would let the musician move among several attempts without leaving the passage.
- **A loop that survives the tool.** The looper can keep a layer as a take or a WAV. A timeline is
  where those layers come back lined up with the click, and a drill can play them through the same
  kind of controls `lab.looper` already has.
- **A lesson left behind.** A teacher leaves a play-along. The student records on a second lane and
  hears both. The file still never enters the tool.
- **A band that can be scrubbed.** `lab.band` plays live. Capturing one pass onto a lane gives a
  fixed backing to slow down, loop, and practice against, using the speed and A–B controls already
  on the media player.

It would not earn a place inside the Workshop, inside an AI-generated tool, or as a general place
to produce songs. Those want a real DAW, and that DAW wants to own the audio. Tools stay drills.
The timeline is a way to hear the drill against something the musician recorded.

## What this does not propose

(`/audio` was retired after this was written: [retired pages](../../archive/retired-pages/README.md).)

- No dependency on openDAW, GridSound, Wavacity, AudioMass, NyxMix, or Toneflix.
- No DAW route, no plugin host, and no second audio engine.
- No change to the decision that `/audio` stays behind the `audio` flag until the saved audio
  library exists. This research is a reason to build that library with a few lanes, not a reason
  to replace it.
