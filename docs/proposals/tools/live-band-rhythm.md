# Getting the rhythm right in a live band recording

**Research report for Practice Lab · Song Lab, now Song Studio · 19 December 2026**

## The recommendation

Give the musician a way to **hear the app count the band, correct the count where it goes wrong, then hear just the rhythm of their part**. The test is whether they can loop the right eight bars and play the part back from the page. A correct BPM and a plausible-looking score can both pass inspection while teaching the entrance a beat late.

The most useful first experiment takes one troublesome recording and two short listening passes.

1. **Check the band.** Overlay a soft click on the original, with a distinct sound on beat one. Start just before the suspect bar. If a fill fooled the tracker, mark the next real one. When two counts fit, audition the alternatives over the same audio. Keep the bars the player already checked.
2. **Check the part.** Play its written attacks on one dry sound against the same loop. If the click fits but the attacks miss, leave the bars alone. Let the player test a different subdivision or tap the figure once. Keep the original performance for comparison.

That second pass matters. A guitarist can hear a missing muted stroke even when there is no reliable pitch for it. A bassist can hear whether a pushed note belongs **before** the chord change. A drummer can spot a missing kick without reading the whole arrangement. A useful rhythm-only part can be ready before the pitches are trustworthy.

**Engineering priority.** First separate wrong bars from wrong attacks in the tests. Then add local correction and attack playback using the timing work already on the transcription branch. Compare the small Beat This! model with and without a continuity decoder on unfamiliar bands. Spend on neither a larger model nor automatic separation until that comparison shows what remains broken.

**Confidence.** Strong support for checking a variable tempo map by ear and keeping written rhythm separate from played time. Promising evidence for a better automatic beat proposal. The benefit of a two-pass interface, short taps and selective automatic switching on noisy phone recordings still needs a direct musician test. I found no credible public head-to-head test that establishes an end-to-end winner on that task.

[Musicians' experience](#what-musicians-say-works) · [Branch audit](#what-the-active-branch-actually-shows) · [Research](#which-methods-are-worth-testing) · [Integration](#how-to-build-it-into-song-studio) · [Test plan](#how-to-tell-if-it-works)

## What musicians say works

These are accounts of particular recordings and workflows. I give more weight to a description of what someone tried, what they heard and how they corrected it than to a vote count or a manufacturer's claim. DAW users sometimes want to tighten a performance. For practice, borrow their way of locating beats and keep the recording intact.

| What someone actually tried | What Song Studio should borrow |
| --- | --- |
| A [REAPER user mapping live takes without a click](https://www.reddit.com/r/Reaper/comments/17ccviz/) plays through, marks beats, reviews the markers, then converts them to a tempo track. An [Ableton user working on acoustic drums](https://www.reddit.com/r/ableton/comments/16b812s/) starts much more sparsely, marking the one every two or four bars to catch drift while retaining the drummer's timing. | Start with sparse bar anchors. Offer a short run of taps only for a difficult stretch. The musician should never have to tap through a whole song just to fix a chorus. |
| A [Logic user with old clickless band sessions](https://www.reddit.com/r/Logic_Studio/comments/u7nrsm/) got measures starting on beat three. The suggested repair was to identify the downbeat explicitly and use a clear kick or composite reference. [A different band workflow](https://www.reddit.com/r/LogicPro/comments/1xd3gry/live_multi_track_band_recording_clickless_overdub/) keeps audio fixed while the project tempo follows the take. | Separate “these pulses are right, this is one” from “the pulse has slipped.” Relabeling beat three must not change playback speed or move audio. |
| A [drummer preparing backing tracks](https://www.reddit.com/r/ableton/comments/1qrm7e7/warping_backing_track_with_tempo_fluctuations/) described small changes upsetting distant sections once automatic warping created many markers. In the same discussion another user found a drum reference helpful. | Let a player hear and approve a bounded repair. Show which bars will change and support undo. Treat a drum track as evidence, with an easy way back to the mix. |
| A [guitarist practicing older rock with Moises](https://www.reddit.com/r/ableton/comments/13p2j37/) reported that its variable click followed the songs well enough to want the tempo map in Live. A [musician working on Al Jarreau's Blue Rondo](https://www.reddit.com/r/musicians/comments/1hp70r8/) heard a plausible opening count go wrong when the grouping changed. | An adaptive click is useful on its own. Make it possible to restart the count locally. Test an unchanged eighth-note rate across a change of meter. The second post describes a particular experience in 2024, not the current feature set. |
| A [drummer using Cubase for practice](https://forums.steinberg.net/t/adjusting-backing-track-to-grid-or-vice-versa/710567) confirmed that tempo detection worked, then immediately wanted a different grid subdivision. A [Dorico user importing swung MIDI](https://forums.steinberg.net/t/importing-swung-midi-data-to-dorico/968127) wanted ordinary swung eighths alongside literal triplets. | Finding the pulse and deciding what to print are distinct controls. A single song-wide swing switch cannot express that Dorico example reliably. |
| A [working method described in r/drums](https://www.reddit.com/r/drums/comments/1k9b15p/) starts with sections and bar counts, then the main groove and fills, using repeat signs to keep it legible. [Players discussing rhythmic dictation](https://www.reddit.com/r/jazztheory/comments/123tscs/) describe finding secure notes and subdividing the gaps. | Offer a countable outline early. Let repeated bars reinforce an uncertain pattern, while preserving exceptions and fills. Distinguish a verified repeat from a missing transcription. |

**Independent product tests back up the distinction.** In [MusicRadar's Klangio review](https://www.musicradar.com/music-tech/klang-io-promises-to-turn-audio-into-notated-transcriptions-lead-sheets-and-guitar-tabs-but-does-it-actually-work-klang-io-transcription-studio-review), more musical information helped with *Crazy*, yet a steady *Blue Monk* solo slipped by one beat partway through. Fixing the opening pickup could not repair the later error. In the [Songscription review](https://www.musicradar.com/music-tech/humans-will-be-doing-all-the-serious-music-transcription-for-the-foreseeable-future-songscription-review), an otherwise strong Elizabeth Cotten guitar result was displaced by two beats. Those are different problems. One needs a local repair, the other may need only a different bar origin. These reviews are case studies, not a vendor ranking.

**Existing tools demonstrate the interaction.** Logic supports [beat, downbeat and meter hints](https://support.apple.com/en-mide/guide/logicpro/lgcpb99c36d7/mac) and [protecting edited ranges from reanalysis](https://support.apple.com/en-lamr/guide/logicpro/lgcp644481aa/mac). Live's [tempo leader](https://www.ableton.com/en/live-manual/12/audio-clips-tempo-and-warping/) lets the session follow a clip. [ReaBeat](https://github.com/b451c/ReaBeat) implements bar- or beat-level tempo maps confined to an item. [SwingScribe](https://github.com/elkayem/swingscribe) combines a click check, local swing estimation and soloist delay. Its [before-and-after example](https://elkayem.github.io/swingscribe/) is a useful design reference supplied by its author. I did not find independent evidence for its accuracy on room recordings.

The opportunity is to make a correction travel all the way from the recorded sound to the count-in, loop, chord chart, individual part and exported files. The individual techniques already exist.

## What the active branch actually shows

I inspected `~/Developer/pl-transcription`, branch `claude/song-transcription`, at **`71f9a76b`**, with a follow-up review of **`3bb1a98f`** below. The comparison point on main was `0822a9e0`. The [existing plan](../../plans/songs-and-scores/song-studio-transcription.md) already calls for timing anchors, local swing and a shared time map. The following findings come from the implementation and saved reports at that snapshot. They are not a claim about what is deployed. No recordings were uploaded, no models were run and the reserved clips were left alone.

### A better beat detector can rescue one song and ruin another

I compared the 24 individual Basic Pitch rows in `tests/bench/guitarset/report.md`. The only change within each pair was the source of the beat hints. “Page” here means the share of reference notes matched by pitch and written position **after allowing the best whole-beat shift**. It is generous about bar placement and ignores extra notes and note ends.

| GuitarSet task | Mean page score, app → Beat This! final0 | Better / tied / worse | Median change | Largest changes in percentage points |
| --- | ---: | ---: | ---: | --- |
| 12 accompaniment clips | 41% → 47% | 3 / 5 / 4 | 0 | Bossa at 154 BPM gained 43. Singer-songwriter at 100 gained 28. |
| 12 solo clips | 30% → 29% | 1 / 6 / 5 | 0 | Jazz at 137 gained 89. Rock at 90 lost 59. Rock at 148 lost 35. |

Counts and medians are my calculations from the report's rounded per-clip percentages. The means are the report's own. The jazz solo moved from 4 to 93, the 90 BPM rock solo from 82 to 23. **Keep those two as a paired regression test.** A rule that always rejects the new tracker on solos would throw away the biggest rescue. A rule that always trusts it would destroy two usable readings. Preserve the current candidate and compare the *consequences* of each count.

There is a second reason to be careful. The [Beat This! paper, section 4.1](https://arxiv.org/html/2407.21658v1) explicitly includes GuitarSet accompaniment and discards its solos. The [checkpoint documentation](https://github.com/CPJKU/beat_this#inference) says `final0` and `small0` use the full training collection except GTZAN. The local **96/93** beat/downbeat F1 for final0 and **96/92** for small0 on accompaniment come from material in the training domain with direct overlap. The solos score **66/44** and **55/33**, respectively. The app scores **71/45** and **43/7**. All use ±70 ms.

Use the reserved GuitarSet clips to detect tuning to our own examples. Their accompaniment cannot establish generalization for these pretrained weights. Even the [solo takes](https://guitarset.weebly.com/) share the collection's musicians and musical material. For a cleaner within-corpus comparison, use the matching held-out fold for each eligible clip from the [published splits](https://github.com/CPJKU/beat_this_annotations), or a checkpoint trained without GuitarSet such as `hung0`, and disclose the changed training recipe. The decisive comparison needs unfamiliar bands.

### There are losses on both sides of the beat map

| Evidence in the worktree | Interpretation |
| --- | --- |
| GuitarSet raw pitch and attack F1 ranges from 58% for Basic Pitch to 91% for YourMT3+ at ±50 ms. With the app's beat evidence, those systems score 41% vs 29% on the accompaniment page and 30% vs 21% on solos. | The stronger raw result does not carry through. These are different metrics. In line mode Basic Pitch also gets a dedicated solo decoder, so this comparison cannot isolate the pitch model. |
| With Basic Pitch and true beat **hints**, the report gives 51% accompaniment and 52% solo. The branch handoff records 58% and 72% when those beats are passed as a **known grid**. | The writer can discard great timing information while searching for a simpler reading. Trusted user corrections need a stronger path than automatic hints. These figures describe an ideal input, not expected automatic performance. |
| In `tests/bench/guitarset/errors.md`, with known beats and Basic Pitch, 25.7% of 2,582 accompaniment reference notes fall into the writer-loss bucket and 5.3% into wrong tick. On 1,180 solo notes the corresponding figures are 0.8% and 16.7%. | Prioritize attack retention and grouping for comping, subdivision for solos. These are pooled note shares, unlike the per-clip means above. The loss bucket also contains nearby same-pitch mismatches and intentional reduction. Audit by ear before treating every loss as a bug. |
| For solos, 126 notes were labeled straight by the reference and placed on triplets. About 22% of solo reference placements were ambiguous by the bench's test. | Do not simply raise the triplet penalty. The reference rounds by style. It cannot tell us whether the player meant a triplet in a rock song. |
| In `tests/bench/realism/report.md`, the simulated phone band grade goes from 1 to 10 with timing fixes and reaches 50 with ideal separated sources. Only two pieces per grade. | Timing fixes matter, and source confusion still matters. These are rendered stress tests with ideal parts, not real phone recordings or measured Demucs performance. |

**The most consequential measurement flaw.** In `tests/bench/guitarset/bench.ts`, `pageMetrics` tries offsets from −8 to +8 beats and keeps the best. A part shifted two beats can get full credit. `truthTick` assumes triplet eighths for jazz and sixteenths elsewhere. The reference also changes how it counts a late eighth depending on the system's swing flag. Keep that measure for debugging. Add a fixed-origin score against an independently agreed count, with predefined acceptable spellings, before ranking products. Score a strum once for rhythm and separately for its string pitches. Otherwise one large chord carries more votes than a whole bass figure.

### Update from the branch during this review

Commit `3bb1a98f` adds page precision, estimates straight versus triplet feel per reference clip and compares partial strums. It addresses the earlier genre assumption. It still optimizes the whole-beat offset and uses the estimated swing flag when constructing matches. Keep the earlier per-clip comparison frozen and rerun it under the new reference before drawing conclusions about current absolute scores.

The update makes the **tradeoff between missing and extra strokes** visible. With known beats, admitting every partial chord in the Basic Pitch accompaniment raised recall from 60.3% to 70.4% but lowered precision from 52.5% to 40.6%. Page F1 fell from 56.1% to 51.5%. On YourMT3+ the same writer change raised F1 from 65.4% to 77.3%. A writer that helps one source can amplify the mistakes of another.

The in-progress `decoder-sweep.md` reported Basic Pitch raw note F1 of 57.6% at the current settings versus 83.4% at the best setting selected on these 24 guitar clips. That is a tuning result on raw notes. The next inexpensive check is a two-by-two comparison of current versus stricter decoding and current versus partial-strum writing. Hold beats fixed first, then repeat with estimated beats. Evaluate muted attacks and soft strokes separately before applying any stricter threshold to the whole band.

## Which methods are worth testing

### 1. Start with a reliable pulse proposal, then check continuity

A beat tracker answers “where could someone tap?” A bar tracker answers “which of those taps is one?” A rhythm writer answers “what did this player mean between the taps?” The published comparisons show why a single accuracy score is inadequate.

| Candidate and evidence | Decision for Song Studio |
| --- | --- |
| [Beat This!](https://arxiv.org/html/2407.21658v1), ISMIR 2024, table 2. On held-out GTZAN, small vs full gave 88.8 vs 89.1 beat F1 and 77.2 vs 78.3 downbeat F1. Correct-level downbeat continuity was 65.3 vs 67.3. The [authors](https://github.com/CPJKU/beat_this) list about 8.1 vs 78 MB per checkpoint. | Test small first and full as an offline comparator. These are Python checkpoint sizes. Browser transfer, memory, initialization and numerical parity need measurement. The authors describe MIT code and weights and flag training-material considerations. |
| [CASM paper](https://arxiv.org/html/2610.09318v1), table 1, and [implementation](https://github.com/zhanh-he/casm-beat-tracking). Using fixed Beat This activations on GTZAN, the authors report +0.7 points downbeat F1 but **+3.6 points correct-level downbeat continuity**. In the same comparison a standard restricted dynamic Bayesian network gained 6.2 continuity points while losing 0.9 downbeat F1 and 5.2 beat F1 on the difficult SMC set. | **Highest-priority new algorithm comparison.** CASM chooses a sequence of peaks and enforces regular spacing more strongly where one local pulse clearly wins. Compare it against simple peak selection on identical model output. This 2026 preprint does not establish the gain for small0, room sound or written parts. Check [license notices](https://github.com/zhanh-he/casm-beat-tracking/blob/main/LICENSE) before reuse. |
| [Independent jazz-trio repository](https://github.com/RobertTylman/MIR-Jazz-Beat-Tracking). On its reported split, fine-tuning raised beat F from .943 to .975 while downbeat F fell from .619 to .600 and correct-level downbeat continuity fell from .543 to .243. | A useful warning against optimizing pulse alone. This is a repository result, not an independently replicated trial. The [underlying collection](https://github.com/HuwCheston/Jazz-Trio-Database) uses automated processing. Verify the exact reference subset before treating it as human ground truth. |
| [SMC failure analysis](https://arxiv.org/abs/2605.12287) reports confidently wrong predictions, half/double errors and loss of continuity. A [madmom issue](https://github.com/CPJKU/madmom/issues/446) describes offbeat strums producing double tempo and wrong bar positions. A [Beat This maintainer](https://github.com/CPJKU/beat_this/issues/13) explains that 6/8 can be annotated with two pulses or six. | Rank several musically plausible counts. Raw peak height is a poor confidence display. Save the pulse unit and grouping explicitly. A 6/8 performance at dotted-quarter = 80 has a quarter-note MIDI tempo of 120 and 240 eighths per minute. All describe the same recording. |

The [mir_eval definitions](https://mir-eval.readthedocs.io/latest/api/beat.html) help interpret these results. F1 balances missed and extra events within a time window. CMLt counts the proportion tracked in correct continuous stretches at the correct metrical level. AMLt allows alternative levels or phase. A high AMLt with a poorer CMLt is a reason to audition another count. Neither metric guarantees the player lands on the right bar after a break.

**Other research worth following.** [Explore This!](https://ismir2026program.ismir.net/poster_320.html) explicitly groups a finer rhythmic pulse into competing beats and meters. Its authors report better continuity than prior systems without a Bayesian decoder, with stronger Bayesian systems still ahead on average. [Masked diffusion](https://arxiv.org/abs/2608.04624) addresses abrupt doubling and inconsistent downbeats through repeated prediction. Its [released models](https://github.com/fosfrancesco/md_beat_this) are research-only. [SheetSage2](https://arxiv.org/abs/2610.05336) is a relevant comparison for a coherent lead sheet, with the [model card](https://huggingface.co/m-a-p/SheetSage2) reporting stronger GTZAN downbeat F1 than Beat This alongside lower beat F1. The card lists CC BY-NC 4.0. Keep these as research references. A lead sheet also answers a narrower question than an individual guitar, bass or drum part.

### 2. Let people supply the musical count and let the audio refine it

[Driedger and colleagues, ISMIR 2019](https://archives.ismir.net/ismir2019/paper/000022.pdf), with [data and code](https://github.com/chordify/tapcorrect), provide the strongest direct evidence for an assisted mode. An experienced annotator tapped 41,011 beats on 101 recordings. Automatic correction moved about a quarter of the taps by at least 40 ms. Review still found 331 wrong taps across **54 recordings**. Three trained listeners preferred the fully corrected click in 89% of 303 comparisons.

Two details change the product decision. The listening test included manual cleanup and full-length tapping. It does not predict 89% success from four phone taps. And on one guitar passage the correction procedure pulled roughly 30 taps onto offbeat accents. A player who can hear the pulse should be able to reject snapping, keep their count, and check the repair against a click. The earlier [BeatRoot interactive system](https://eecs.qmul.ac.uk/~simond/pub/2001/icmc.pdf) also treats human correction as part of tracking.

Test three levels of assistance on the same failures. First identify which existing pulse is one. Next mark two ones a known number of bars apart. Finally tap through the disputed stretch. Record the gain per action and seconds of effort. Two ones with an unknown number of intervening bars do not establish a unique tempo.

### 3. Use the band as a reference without assuming every drum hit is a beat

[Drum-aware ensemble tracking](https://arxiv.org/abs/2106.08685) learned how much to rely on percussive and non-percussive components and improved on its baseline across four sets. [Beat Transformer](https://smcnus.comp.nus.edu.sg/archive/pdf/2022/2022_Beat%20Transformer.pdf) modeled relationships across instruments and time. The authors report improved demixed tracking and a four-point downbeat F-measure gain over a prior temporal convolution system on GTZAN. That four-point comparison includes architectural differences. It does not isolate the benefit of buying stems.

Even drum transcription can favor the mix. The [Stickler developer's comparison](https://github.com/niklastshiang/stickler) gives a fast mix model vs a mix/stem hybrid five-class macro-F1 of .718 vs .785 on MDB Drums, but .810 vs .783 on ENST drummer 3. Their own recordings were close and rankings changed after reference review. This is a developer benchmark with imperfect labels and possible training overlap. Its useful lesson is to test each kit class and the cost of the entire route.

Use the original mix first. Where stems already exist, compare drum pulse, bass movement and the mix. A kick can anticipate one, a snare can land late, a ride can imply subdivisions and the band can keep time through a silent beat. A bass entrance and a harmonic return can settle a downbeat the kit leaves open. Keep agreement across *distinct* cues separate from several correlated outputs of the same separator. During a solo break or applause, let the last plausible pulse coast briefly with falling confidence. Mark a longer unmetered stretch as free time.

### 4. Infer a readable figure without erasing the player's feel

[Friberg and Sundström's measurements](https://www.speech.kth.se/music/performance/Texts/ensemble_swing.htm) show different swing ratios for soloist and drummer. [Nelias and colleagues](https://www.nature.com/articles/s42005-022-00995-z) found that delaying a soloist's on-beat notes while keeping offbeats aligned can increase perceived swing. Here “downbeat” in the swing study can mean the first eighth of **each beat**, a different use from beat one of the bar.

That distinction rules out simply subtracting one delay from every solo note. Estimate the player's typical placement on the beat separately from the offbeat. Pool several comparable pairs, allow changes across sections, and fall back toward the shared count when evidence is thin. Use the estimate to choose notation. Retain what actually sounded.

[Nakamura and colleagues](https://arxiv.org/abs/1908.06969) found that learning repeated patterns within the piece improved rhythm transcription on popular vocal melody performances. Their [multiple-voice work](https://arxiv.org/abs/1701.08343) supports separate rhythmic readings for simultaneous voices in piano MIDI. A [2026 beat-conditioned quantization study](https://arxiv.org/abs/2604.22290) also separates known beats from the task of recovering note values. These are symbolic or piano results. They support experiments with a pattern preference and per-voice decoding, not automatic copying of one chorus over another.

**Worked example at 120 BPM.** One quarter lasts 500 ms. At the branch's 12 ticks per quarter, these three readings should coexist.

| Played positions within one beat | Evidence from the phrase | Printed positions | Performance playback |
| --- | --- | --- | --- |
| 0 and 320 ms | Repeated lopsided pairs, swing established | 0, 6 with a swing indication | 0, 320 ms |
| 0, 167 and 333 ms | A three-note run, all three attacks supported | 0, 4, 8 as an explicit triplet | 0, 167, 333 ms |
| 0, 125, 250 and 375 ms | Four equal attacks in a fill | 0, 3, 6, 9 | Original attacks |

An isolated late attack at 333 ms could be either a swung eighth or the last note of a triplet with a rest. Timing alone cannot decide. Use the surrounding phrase, other voices, recurring figures and a local override. Never swing an already explicit triplet a second time. A held note over one needs a tie, a new pick stroke on the same pitch needs another attack, and a silence should survive as a rest.

## How to build it into Song Studio

### First, listen for the kind of error

| What the musician hears | Likely cause | Smallest useful correction |
| --- | --- | --- |
| Click lines up, accent lands on three throughout | Bar origin | “This is one” on an existing beat. Change the accent and bar labels. |
| Every other click lines up | Wrong pulse level | Audition half or double, preserving the marked one. |
| Click slowly drifts from the band | Variable tempo or mistaken constant tempo | Mark two downbeats and their distance in bars. Refit intervening pulses from audio. |
| Click suddenly slips at a fill or rest | Missing or inserted beat, shortened bar, or meter change | Compare the last good one and the next secure one. Offer a local beat-count repair. If a real meter change is unsupported, split the passage for practice. |
| Click follows everyone except the soloist | Expressive placement or a wrong part | Leave the band alone. Hear the solo's attacks, then test a local feel or part choice. |
| Count and pitch sound right but the groove has holes | Merged attacks, missing muted notes or over-aggressive reduction | Audition attacks only, restore a strike or tap the missing figure. |
| Click and audio disagree by the same amount everywhere on one device | Possible playback latency, file offset or Bluetooth path | Compare a rendered click-plus-audio reference with live playback before changing the map. |
| No stable pulse in a cadenza, crowd noise or spoken intro | No reliable metrical interpretation | Offer a seconds-based loop, free-time region and a new start at the entrance. |

### Follow a repair through the existing code

These paths and symbols refer to the transcription worktree at the commit above. The proposals below are additions.

**1. Preserve the evidence that is currently thrown away.** In `apps/web/src/sandbox/chord-chart/chord-features.ts`, the host already computes spectral flux and per-frame chroma before averaging by beat. Retain compact, time-stamped evidence for the selected passage so a new grid can reaggregate harmony. Replacing only `analysis.beats` after averaging would leave chord evidence in old bins. Try separate low, mid and high onset strengths and compare with existing flux. Keep the audio and dense arrays host-side via `media-transcribe.ts`. Return compact candidate times and uncertainty ranges. Do not require an upload or a new download to fix a bar.

For the offline comparison, `tests/bench/guitarset/run_models.py` currently calls `File2Beats(..., dbn=False)` and stores event times. **CASM needs the framewise beat and downbeat scores.** The existing JSON cannot reproduce that experiment. Capture the [pre-peak output](https://github.com/CPJKU/beat_this/blob/main/beat_this/inference.py) once per version and recording, documenting frame rate, time origin, logits versus probabilities, resampling and chunk boundaries. Feed the identical arrays to both decoders. A list of peaks cannot recover a weak candidate already discarded.

**2. Choose one performance map before writing a part.** In `packages/sdk/src/song/score.ts`, `songScore` assembles pulse evidence from selected lines and any drum hits. The line layout omits ordinary bar hints. In `templates/song-studio.html`, `write()` passes meter, tempo and shift but does not supply the new `grid` option at this snapshot. A different layout can therefore change the inferred count. Compute a default map from the original band once, allow a player-approved revision, then reuse it in every view, even if a requested part is silent. Let the user check timing before pitched notes are ready.

Keep three forms of information separate.

- **Recording.** Individual events with source seconds, duration, strength, part, stable identity and provenance. Multiple events may share one printed position. Preserve the source seconds of loop edges and manual edits.
- **Count.** Ordered beat times, explicit unit, meter and grouping by region, bar origin, pickup, uncertain spans, accepted anchors and revision. Keep a strictly increasing seconds ↔ musical-position map. Preserve negative pickup positions and the exact time origin of a cropped passage.
- **Score.** Positions, durations, rests, ties, tuplets, swing indication, voices, chord symbols and links back to events. A user's tapped rhythm can be a practice layer without being asserted as an event the recording detector found.

`SongScore.timeOf` and `tickAt` provide the starting conversion. A linear map of beats cannot encode every attack of a rolled chord or make a written swing eighth equal its performed time. Use the map for the pulse, the chosen feel for reading the printed part and source timestamps for performance playback.

**3. Make the count correctable.** The current “bar here” handler converts a playhead position into a global beat shift. Tap tempo collapses taps to a median interval. Add local actions to Fix timing. While playing, record taps against the audio transport in source seconds. Account for speed changes, seeks and output latency. Split the tap sequence on a discontinuity. When paused, allow a precise anchor at the playhead, even if no existing beat is close. A tap provides a timing hint. A confirmed marker is fixed. Show a count-in and an immediate undo.

In `song/rhythm.ts`, `knownGrid` uses the median gap between downbeats, treats a gap of six as compound, and accepts a phase matching at least 60% of downbeats, with a fallback. This is useful for an inferred uniform grid. It cannot guarantee every manual lock. Separate model candidates from user requirements. Two confirmed anchors must be satisfied exactly or the app should report the conflict. Keep the preceding accepted section fixed. Continue up to the next lock, or preview to the end of the chosen range. Protect the next confirmed anchor and never silently renumber a protected section.

*Concrete test.* Assume bar 17 starts at 40.000 s and bar 21 at 48.400 s, in 4/4. There must be 16 quarter intervals, averaging 525 ms or about 114.3 BPM. If the detector supplies only 15 intervals, compare a missing pulse against the audio, including a silent pulse over the fill. Use the average as a constraint on the span, not as a demand for 16 identical gaps. If the band really played a two-beat bar, insistence on 16 will sound wrong. Let the musician correct the count or work in separate ranges. Do not affect bars 1–16.

**4. Compare counts over a phrase.** Reuse `readings`, `choose` and the dynamic programming in `read`. Keep a short list of distinct pulse levels and bar origins. Include the existing app reading, the optional model, a one-beat slip repair and plausible simple/compound alternatives. Retain both sides of a suspected change with context outside the loop. For each candidate, evaluate the following in order.

- Reject conflicts with confirmed anchors, non-increasing times and impossible loop boundaries.
- Reward agreement with reliable attacks, harmonic returns, bass and percussion across several bars. Cap each source's contribution. A dense hi-hat line should not outvote every other instrument by event count.
- Penalize abrupt period changes, inserted or deleted beats and change of grouping, with lower penalties at supported boundaries. Allow gradual acceleration. Avoid defining every loud event as a beat or every chord change as one.
- Use readable parts and repeated figures to break close ties. Preserve explicit evidence for syncopations and changes. Test the effect of removing each cue. Do not use a chord already snapped to one to prove that one is correct.

If candidates agree, show the count. If they disagree materially, highlight the first disputed bar and audition two counts from the same source position with identical loudness. Track how often the offered alternative is actually better. Avoid numerical confidence until calibrated against independent human decisions.

**5. Make rhythm a usable layer in its own right.** Extend the branch's raw-note strum detection in `song/reduce.ts`. Compare fresh spectral attacks, rearticulation of individual strings and time order with the current fixed 45 ms `moments` grouping. Test partial chords, ringing strings, repeated single notes, palm mutes and short arpeggios separately. Keep the onset of a likely muted stroke as an unpitched mark when the part is known. On a dense mix with uncertain attribution, label it for review or omit it from the instrument part. Never infer a guitar stroke solely from a coincident snare.

Use the new per-clip feel estimate to flag ambiguous examples for review. A whole-clip best fit still cannot decide which beat contains a real triplet inside swing. Measure false extra strokes and fingerpicking errors alongside recovered notes.

In `song/rhythm.ts`, the branch's `SWUNG` grids allow three positions but `tickOf` maps **every** two-thirds onset to a written half beat under swing. In `song/score.ts`, `drumPart` does a similar conversion. Feed the chosen rhythmic pattern into the conversion so only a *swung pair* maps that way. Store explicit tuplet identity through engraving, `sheet-timing.ts` and `song/musicxml.ts`. A global flag plus onset fraction loses the distinction. Test the three example beats above back to back on the same staff, including rests in the triplet.

Two further details matter on bands.

- `drumPart` groups kick, snare and hat at one printed tick into a set and keeps just the earliest time. In `toMidiSong`, every drum in that set inherits that time. Keep the individual hits underneath, including repeated hits of one class. A flam may read as one ornament and still need two attacks in performance MIDI.
- `harmony` can round a change near a bar line onto it. Preserve a measured change on the “and” of four separately from a simplified symbol on one. An early bass note alone does not prove an early chord change. Give a repeated ensemble anticipation more weight.

**6. Commit a repair once.** Rebuild the bar list, chord bins, all visible parts, cursor, count-in and export from the same accepted revision. Pin the same recording range across transposition, speed, layout and solo/mute. Keep taps and corrections keyed to source identity and seconds, separate from replaceable estimates. Ignore stale results when a separation finishes late. Invalidate future scheduled events on seek or loop reset. A model change should never delete the player's edits.

Keep the two MIDI modes on the branch. Check the real exported files with an independent reader. Confirm beat tempo changes, early pickups, simultaneous written attacks with different played times and meter. Avoid representing mixed meter as a single signature in either MIDI or MusicXML. Until all consumers support a sequence of signatures, permit separate practice passages and explain the export limit.

## How to tell if it works

### A fair test on real playing

Use the plan's 12 discovery passages, then a separate screening set of at least 24 eight-bar band passages. Group by artist, recording session and tune before splitting. No alternate takes, phone versions or bleed from a training recording in the test group. Preselect at least four examples of each of the following, with enough audio before and after to establish the count.

1. Rock or soul without a click, including a tempo push and a fill across one.
2. Funk, reggae or bossa with offbeat guitar, a missing kick on one and an anticipated bass.
3. Jazz with walking bass, ride or brushes, delayed solo, swung pairs and true triplets.
4. Compound time, a pickup, half-time or double-time feel, and at least one actual meter change.
5. A quiet intro, breakdown, fermata or drumless passage leading back to the band.
6. Rehearsal or audience phone sound with room echo, clipping, chatter, applause or clapping on two and four.

Also retain full-song tests with a later chorus, a silent bar and an altered repeat. Pair a few phone takes with board or multitrack recordings of the same performance for annotation. Evaluate only the phone signal on the phone task. Check recording offsets and clock drift before borrowing reference times. Include solo, speech and free-time controls.

[JazzSAMBA's synchronous sessions](https://pnlong.github.io/jazzsamba-demo/index.html) are a particularly useful starting point. The [dataset paper](https://arxiv.org/html/2609.34931v1) describes 26 songs with the band playing together, independently labeled synchronous takes, and bar, chord, section and soloist labels. Supply human-checked within-bar beats and target figures. [MDB Drums](https://musicinformatics.gatech.edu/project/mdb-drums-dataset-for-automatic-drum-transcription/) gives 23 real-world multitrack excerpts with hit labels. Use those to distinguish missed kit hits from wrong counts. Neither corpus establishes success on an audience phone. Check permissions, training overlap and the label source for each candidate before use.

Two musicians should independently mark bar one, subsequent beats, pulse unit, changes, target attacks, rests and acceptable alternate spellings. Reconcile disagreements by playing the click and the part back with the recording. Mark genuinely ambiguous cases. Do not force a written reference from whichever grid the software chose.

### Experiments in order

| Pass | Hold fixed | Change and inspect |
| --- | --- | --- |
| A. Diagnose | Existing cached detections, recording origin, layout and target part | Compare the current hint path, confirmed reference beats and confirmed beats plus reference attacks. Track how much loss remains after each intervention. Include the current partial-strum experiment as a separate variant. |
| B. Fix by ear | Same recordings and estimates | Compare automatic, one confirmed downbeat, two anchors with a bar count and a short tap run. Then try a tapped target figure with the band count frozen. Measure time and errors for each. |
| C. Improve the automatic count | Identical full-mix audio and note events | Compare existing analysis, small0 peaks, small0 with CASM, full model as a control, and a chooser that can retain the original. Report the best possible choice after seeing the answer separately from what the chooser actually selected. |
| D. Improve the written rhythm | Human-confirmed beat positions and the same attacks | Compare current grids with explicit swing pairs, tuplets and local player delay. Add a repeated-pattern preference last. Measure real fills erased as well as false subdivisions removed. |
| E. Test source separation | Same interval, instrument and writer | Compare original, existing real separated audio, reference multitracks and combined evidence. Measure pulse quality separately from target attack recovery. No new paid job is required for A–D. |

**Primary outcome.** Randomize anonymous versions. Can the musician count in, play the right part at 60% and full speed, and loop three times cleanly? Record the number playable on first open and after at most two small corrections in a minute. Time from open to usable loop, including inference and edits. Record extra actions separately, including how many taps. Report each failure, even when the system abstains.

**Diagnostics.** Report beat and downbeat precision/recall/F1 at ±70 ms alongside median and 95th-percentile absolute error. Include the opening seconds. Also count uninterrupted correct bars, first wrong bar, missing/extra beats, wrong pulse level, wrong grouping and recovery time. At 150 BPM a sixteenth lasts 100 ms, so an accepted 60 ms beat error can already move a note across a rounding boundary. Measure written attack precision and recall at the agreed bar and subdivision with **zero offset**, durations, rests, ties, false triplets and misplaced anticipations. Report both per-clip and pooled figures, the number improved/unchanged/worse, worst regression, uncertainty coverage and timing cost. Keep the forgiving shifted metric for diagnosis.

**Proposed release decision.** Use the [existing plan's gates](../../plans/songs-and-scores/song-studio-transcription.md) after expanding promising families to at least 12 independent held-out passages each. Require 10 of 12 playable within the edit allowance and either two more playable or 25% less median correction time than the strongest simpler baseline. Four clips per family are only a screen. Require no moved locked bars, no silent changes of accepted timing, and successful timing round trips through both MIDI modes, notation and loop playback. Verify desktop and phone startup, peak memory and stalls before choosing an optional browser model.

**Where to start tomorrow.** Put the 137 BPM jazz rescue, the 90 BPM rock regression and one unfamiliar phone-recorded band passage side by side. Add the fixed-origin metric. Have a player check an accented click and then the isolated written attacks. If the click fixes it, work on the map. If the click already fits, spend the next effort on the attacks or spelling. If the target cannot be distinguished in the mix even with a perfect count, that is the point to compare separation. This experiment identifies which change actually gives the musician a part they can practice.
